# Cheshire-Herald (Cloudflare Worker)

Weekly social content drafts via Workers AI, staged in `SOCIAL_STAGING` KV until local ratification.

## Quick start

```bash
cd cloudflare/workers/cheshire-herald
npm install
npx wrangler kv namespace create SOCIAL_STAGING
# Paste returned id into wrangler.toml [[kv_namespaces]]
npx wrangler secret put SOVEREIGN_SALT
npx wrangler secret put SCRUBBER_SECRET
npm run deploy
```

## Local review (Ghost-IP)

```bash
export HERALD_WORKER_URL=https://cheshire-herald.<your-subdomain>.workers.dev
export SOVEREIGN_SALT=...
python herald_client.py pending --open
python herald_client.py ratify --batch-id 2026-W22 --content-hash <hash printed by pending> --platforms linkedin,x,facebook
```

See [docs/plans/2026-05-29-cheshire-herald-cloudflare.md](docs/2026-05-29-cheshire-herald-cloudflare.md).

## Approval safety

- **Exact text:** `pending` prints a content hash of the reviewed LinkedIn, X and Facebook text. `ratify` must send that hash, and the worker refuses (`content_changed`) if the stored draft no longer matches it.
- **One publish at a time:** each reviewed draft gets a `BatchLock` Durable Object. Only one ratify can claim it, so overlapping requests can't post twice.
- **Safe retries:** each platform's outcome is kept in the lock. After a partial failure, a retry posts only to the platforms that didn't succeed.

Tests: `npx tsx --test test/ratify.test.ts`.
