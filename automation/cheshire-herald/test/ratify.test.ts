/**
 * Ratification safety tests (Codex review on NoUs-Social PR #7).
 * Run: npx tsx --test test/ratify.test.ts
 */

import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { batchContentHash } from "../src/content-hash";
import type { HeraldEnv, PlatformPublishResult, SocialBatch } from "../src/env";
import { handleRatifyAndPublish } from "../src/ratify";
import { saveBatch } from "../src/staging";

class MemoryKV {
  store = new Map<string, string>();
  async get(k: string) {
    return this.store.get(k) ?? null;
  }
  async put(k: string, v: string) {
    this.store.set(k, v);
  }
}

/** Models a Durable Object: claim's check-and-set runs before any await. */
class FakeLock {
  held = false;
  done: Record<string, PlatformPublishResult> = {};
  async claim() {
    if (this.held) return { ok: false, done: { ...this.done } };
    this.held = true;
    return { ok: true, done: { ...this.done } };
  }
  async record(p: string, r: PlatformPublishResult) {
    this.done[p] = r;
  }
  async release() {
    this.held = false;
  }
}

let env: HeraldEnv;
let linkedinPosts: string[];
let linkedinFailNext: boolean;

function makeBatch(text: string): SocialBatch {
  const d = { script_60s: "", visual_prompt: "", caption: "" };
  return {
    batch_id: "2026-W49",
    status: "PENDING_HUMAN_PIVOT",
    created_at_bucket: "2026-12-01T14:00:00.000Z",
    news_context: [],
    platforms: {
      linkedin: { text, char_limit: 3000 },
      x: { text: "x", char_limit: 280 },
      facebook: { text: "fb" },
      instagram: d,
      tiktok: d,
    },
    scrubbed: true,
  };
}

function ratify(hash: string, platforms = ["linkedin"]) {
  return handleRatifyAndPublish(
    new Request("https://h/ratify-and-publish", {
      method: "POST",
      body: JSON.stringify({ batch_id: "2026-W49", platforms, content_hash: hash }),
    }),
    env
  );
}

beforeEach(() => {
  linkedinPosts = [];
  linkedinFailNext = false;
  const locks = new Map<string, FakeLock>();
  env = {
    SOCIAL_STAGING: new MemoryKV(),
    LINKEDIN_ACCESS_TOKEN: "t",
    LINKEDIN_AUTHOR_URN: "urn:li:person:x",
    BATCH_LOCK: {
      idFromName: (n: string) => n,
      get: (id: string) => {
        if (!locks.has(id)) locks.set(id, new FakeLock());
        return locks.get(id);
      },
    },
  } as unknown as HeraldEnv;
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    await new Promise((r) => setTimeout(r, 5));
    if (linkedinFailNext) {
      linkedinFailNext = false;
      return new Response("", { status: 500 });
    }
    linkedinPosts.push(JSON.parse(String(init.body)).specificContent["com.linkedin.ugc.ShareContent"].shareCommentary.text);
    return new Response("{}", { status: 201, headers: { "x-restli-id": "p1" } });
  }) as typeof fetch;
});

test("concurrent ratify requests publish once", async () => {
  const batch = makeBatch("reviewed text");
  await saveBatch(env, batch);
  const hash = await batchContentHash(batch);
  const [a, b] = await Promise.all([ratify(hash), ratify(hash)]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(linkedinPosts.length, 1);
});

test("approval for an old draft can't publish a replacement", async () => {
  const oldBatch = makeBatch("reviewed text");
  const oldHash = await batchContentHash(oldBatch);
  await saveBatch(env, makeBatch("replacement text nobody reviewed"));
  const res = await ratify(oldHash);
  assert.equal(res.status, 409);
  assert.equal(((await res.json()) as { error: string }).error, "content_changed");
  assert.equal(linkedinPosts.length, 0);
});

test("missing content hash is refused", async () => {
  await saveBatch(env, makeBatch("reviewed text"));
  const res = await handleRatifyAndPublish(
    new Request("https://h/ratify-and-publish", {
      method: "POST",
      body: JSON.stringify({ batch_id: "2026-W49", platforms: ["linkedin"] }),
    }),
    env
  );
  assert.equal(res.status, 400);
});

test("retry after partial failure skips platforms that already posted", async () => {
  const batch = makeBatch("reviewed text");
  batch.platforms.x.text = "x";
  await saveBatch(env, batch);
  const hash = await batchContentHash(batch);
  env.X_BEARER_TOKEN = undefined; // X fails: credentials missing
  const first = await ratify(hash, ["linkedin", "x"]);
  assert.equal(first.status, 200);
  assert.equal(linkedinPosts.length, 1);
  const second = await ratify(hash, ["linkedin", "x"]);
  assert.equal(second.status, 200);
  assert.equal(linkedinPosts.length, 1, "LinkedIn must not post twice");
});
