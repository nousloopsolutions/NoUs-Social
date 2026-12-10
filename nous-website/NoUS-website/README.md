# NoUS-website

Next.js 15 landing page application located in `nous-website/NoUS-website/` inside `nousloopsolutions/NoUs-Social`.

## Prerequisites

- **Node.js** (tested with Node v26; `@types/node` `^22`)
- **pnpm v9** (matches `pnpm-lock.yaml` `lockfileVersion: '9.0'`). If `pnpm` is not installed globally, prefix commands with `npx -y pnpm@9`.

## Install

```bash
cd nous-website/NoUS-website
pnpm install --frozen-lockfile
```

If `pnpm` is not installed globally:

```bash
npx -y pnpm@9 install --frozen-lockfile
```

## Scripts

Run from `nous-website/NoUS-website/`:

- **Development server** (`next dev`, default `http://localhost:3000`):
  ```bash
  pnpm dev
  ```
- **Production build** (`next build`):
  ```bash
  pnpm build
  ```
- **Production server** (`next start`, requires a prior `pnpm build`):
  ```bash
  pnpm start
  ```
  > Note: running `pnpm dev` modifies `.next/` and removes the production build manifest (`BUILD_ID`), so re-run `pnpm build` before `pnpm start`.

## Current lint & typecheck notes

- `pnpm lint` runs `eslint .`, which currently fails unless `eslint` is installed (`eslint` is not listed in `package.json` `devDependencies` on `main`).
- `next.config.mjs` sets `typescript.ignoreBuildErrors: true`, so `pnpm build` skips TypeScript type validation; running `./node_modules/.bin/tsc --noEmit` directly reports pre-existing type errors on `main`.
