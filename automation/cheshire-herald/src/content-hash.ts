/**
 * Content hash — binds a human approval to the exact text that was reviewed.
 *
 * The hash covers the batch id and every field that can be published
 * (LinkedIn, X, Facebook). It is always recomputed from stored text, never
 * read from a stored field, so a replaced draft can't reuse an old approval.
 */

import type { SocialBatch } from "./env";

export async function batchContentHash(batch: SocialBatch): Promise<string> {
  const reviewed = JSON.stringify({
    batch_id: batch.batch_id,
    linkedin: batch.platforms.linkedin.text,
    x: batch.platforms.x.text,
    facebook: batch.platforms.facebook.text,
  });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(reviewed));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
