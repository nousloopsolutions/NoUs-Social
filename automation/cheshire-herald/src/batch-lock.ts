/**
 * BatchLock — one Durable Object per reviewed draft (batch id + content hash).
 *
 * KV can't claim a batch atomically, so two overlapping ratify requests could
 * both publish. A Durable Object runs one request's storage work at a time,
 * so claim() is a true check-and-set. It also keeps each platform's outcome,
 * so a retry after a partial failure skips platforms that already posted.
 */

import { DurableObject } from "cloudflare:workers";
import type { PlatformPublishResult } from "./env";

export interface ClaimResult {
  ok: boolean;
  done: Record<string, PlatformPublishResult>;
}

export class BatchLock extends DurableObject {
  async claim(): Promise<ClaimResult> {
    return this.ctx.blockConcurrencyWhile(async () => {
      const done = (await this.ctx.storage.get<Record<string, PlatformPublishResult>>("done")) ?? {};
      if (await this.ctx.storage.get<boolean>("held")) {
        return { ok: false, done };
      }
      await this.ctx.storage.put("held", true);
      return { ok: true, done };
    });
  }

  async record(platform: string, result: PlatformPublishResult): Promise<void> {
    const done = (await this.ctx.storage.get<Record<string, PlatformPublishResult>>("done")) ?? {};
    done[platform] = result;
    await this.ctx.storage.put("done", done);
  }

  async release(): Promise<void> {
    await this.ctx.storage.put("held", false);
  }
}
