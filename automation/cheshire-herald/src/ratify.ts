/**
 * POST /ratify-and-publish — Sisyphus execution after local human pivot
 */

import { jsonResponse } from "./auth";
import type { HeraldEnv, PublishPlatform, SocialBatch } from "./env";
import { publishFacebook } from "./platforms/facebook";
import { publishLinkedIn } from "./platforms/linkedin";
import { publishX } from "./platforms/x";
import { batchContentHash } from "./content-hash";
import { getBatchById, transitionStatus } from "./staging";

const VALID_PLATFORMS: PublishPlatform[] = ["linkedin", "x", "facebook"];

export interface RatifyBody {
  batch_id: string;
  platforms: PublishPlatform[];
  /** SHA-256 of the exact text the human reviewed (from GET /staging/pending). */
  content_hash: string;
}

export interface RejectBody {
  batch_id: string;
}

function parseRatifyBody(body: unknown): RatifyBody | null {
  if (!body || typeof body !== "object") return null;
  const o = body as Record<string, unknown>;
  const batch_id = typeof o.batch_id === "string" ? o.batch_id.trim() : "";
  if (!batch_id) return null;
  const raw = o.platforms;
  if (!Array.isArray(raw)) return null;
  const platforms = raw.filter(
    (p): p is PublishPlatform =>
      typeof p === "string" && VALID_PLATFORMS.includes(p as PublishPlatform)
  );
  if (platforms.length === 0) return null;
  const content_hash = typeof o.content_hash === "string" ? o.content_hash.trim().toLowerCase() : "";
  if (!/^[0-9a-f]{64}$/.test(content_hash)) return null;
  return { batch_id, platforms, content_hash };
}

async function publishToPlatform(
  env: HeraldEnv,
  platform: PublishPlatform,
  batch: SocialBatch
): Promise<{ platform: string; ok: boolean; platform_id?: string; error?: string }> {
  switch (platform) {
    case "linkedin": {
      const r = await publishLinkedIn(env, batch.platforms.linkedin.text);
      return { platform, ...r };
    }
    case "x": {
      const r = await publishX(env, batch.platforms.x.text);
      return { platform, ...r };
    }
    case "facebook": {
      const r = await publishFacebook(env, batch.platforms.facebook.text);
      return { platform, ...r };
    }
    default:
      return { platform, ok: false, error: "unknown_platform" };
  }
}

export async function handleRatifyAndPublish(
  request: Request,
  env: HeraldEnv
): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const parsed = parseRatifyBody(body);
  if (!parsed) {
    return jsonResponse({ error: "batch_id, platforms and content_hash required" }, 400);
  }

  const batch = await getBatchById(env, parsed.batch_id);
  if (!batch) {
    return jsonResponse({ error: "batch_not_found" }, 404);
  }
  // FAILED is allowed so a partial failure can be retried; posts that already
  // went out are skipped below.
  if (batch.status !== "PENDING_HUMAN_PIVOT" && batch.status !== "FAILED") {
    return jsonResponse({ error: "invalid_status", status: batch.status }, 409);
  }

  // The approval covers only the text that was reviewed. A draft regenerated
  // under the same batch id has a different hash and is refused.
  const currentHash = await batchContentHash(batch);
  if (currentHash !== parsed.content_hash) {
    return jsonResponse({ error: "content_changed", batch_id: parsed.batch_id }, 409);
  }

  // Atomic claim: only one ratify per reviewed draft can publish at a time.
  const lock = env.BATCH_LOCK.get(env.BATCH_LOCK.idFromName(`${parsed.batch_id}:${currentHash}`));
  const claim = await lock.claim();
  if (!claim.ok) {
    return jsonResponse({ error: "already_in_progress_or_done", batch_id: parsed.batch_id }, 409);
  }

  let allOk = false;
  try {
    await transitionStatus(env, parsed.batch_id, "RATIFIED");

    const publish_results: SocialBatch["publish_results"] = { ...(batch.publish_results ?? {}) };
    const outcomes: Array<{ platform: string; ok: boolean; platform_id?: string; error?: string; skipped?: boolean }> = [];

    for (const platform of parsed.platforms) {
      const prior = claim.done[platform];
      if (prior?.ok) {
        outcomes.push({ platform, ...prior, skipped: true });
        continue;
      }
      const result = await publishToPlatform(env, platform, batch);
      const record = { ok: result.ok, platform_id: result.platform_id, error: result.error };
      await lock.record(platform, record);
      publish_results[platform] = record;
      outcomes.push(result);
    }

    allOk = outcomes.every((o) => o.ok);
    const finalStatus = allOk ? "PUBLISHED" : "FAILED";

    const updated = await transitionStatus(env, parsed.batch_id, finalStatus, {
      publish_results,
    });

    return jsonResponse({
      ok: allOk,
      batch_id: parsed.batch_id,
      status: updated?.status ?? finalStatus,
      results: outcomes,
      note: "instagram_and_tiktok_are_draft_only_in_v1",
    });
  } finally {
    // Keep the claim after a full publish so it can never run twice.
    // Release it otherwise so a retry can finish the remaining platforms.
    if (!allOk) await lock.release();
  }
}

export async function handleReject(request: Request, env: HeraldEnv): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const batch_id =
    body && typeof body === "object" && typeof (body as RejectBody).batch_id === "string"
      ? (body as RejectBody).batch_id.trim()
      : "";
  if (!batch_id) {
    return jsonResponse({ error: "batch_id required" }, 400);
  }

  const batch = await getBatchById(env, batch_id);
  if (!batch) {
    return jsonResponse({ error: "batch_not_found" }, 404);
  }
  if (batch.status !== "PENDING_HUMAN_PIVOT") {
    return jsonResponse({ error: "invalid_status", status: batch.status }, 409);
  }

  // Claim the same lock so a reject can't race a publish already under way.
  const lock = env.BATCH_LOCK.get(
    env.BATCH_LOCK.idFromName(`${batch_id}:${await batchContentHash(batch)}`)
  );
  const claim = await lock.claim();
  if (!claim.ok) {
    return jsonResponse({ error: "already_in_progress_or_done", batch_id }, 409);
  }

  const updated = await transitionStatus(env, batch_id, "REJECTED");
  return jsonResponse({ ok: true, batch_id, status: updated?.status });
}

export async function handlePending(env: HeraldEnv): Promise<Response> {
  const { getCurrentPending } = await import("./staging");
  const batch = await getCurrentPending(env);
  if (!batch) {
    return jsonResponse({ ok: true, pending: false, batch: null });
  }
  return jsonResponse({ ok: true, pending: true, batch, content_hash: await batchContentHash(batch) });
}

export async function handleBatchById(env: HeraldEnv, batchId: string): Promise<Response> {
  const batch = await getBatchById(env, batchId);
  if (!batch) {
    return jsonResponse({ error: "batch_not_found" }, 404);
  }
  return jsonResponse({ ok: true, batch, content_hash: await batchContentHash(batch) });
}

/** Manual cron trigger for local dev (Bearer required) */
export async function handleTriggerDraft(env: HeraldEnv): Promise<Response> {
  const { runWeeklyDraft } = await import("./cron-draft");
  const result = await runWeeklyDraft(env);
  return jsonResponse(result, result.ok ? 200 : 409);
}
