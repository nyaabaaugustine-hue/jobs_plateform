# Next.js Upgrade Plan (14 → 15/16) — clears the open Next advisories

Status: **DONE.** Implemented on branch `next-15-upgrade` in two steps:
checkpoint `5aa71b6` (Next 15.5.29 + React 19) then **Next 16.4.6**.
`npm audit --omit=dev` no longer lists `next` at all (critical count 0).
Everything below documents the migration as performed, including what
needed fixing.

## 0. What the migration actually required (execution notes)

1. **Async request APIs** (measured counts below, applied): route `params`
   in 12 API routes + my automated transform renamed the binding
   (`{ params }: { params: Promise<{X}> }` + `const params = await __p`);
   page `params` in 6 pages + `generateMetadata` in 3 (`jobs/[id]`,
   `jobs/[id]/layout`, `blog/[slug]`, `companies/[id]`); `searchParams`
   in `opportunities`; `headers()`/`cookies()` in `layout` + `auth-session`;
   `RootLayout` made async.
2. **Client components receiving `params`**: `/admin/jobs/[id]/edit`,
   `/employer/jobs/[id]/edit` unwrap with React 19 `use(params)`.
3. **React 19**: `react@19.3.1` + `react-dom@19.3.1`; `@types/react@19`.
4. **Next 16 renames/removals**: `middleware.ts` → **`proxy.ts`** +
   `export async function proxy` (output shows `Proxy (Middleware)`);
   `experimental.serverComponentsExternalPackages` → **`serverExternalPackages`**;
   `swcMinify` removed; `next lint` removed (`eslint` block out of
   next.config); `@next/bundle-analyzer@16.4.6`.
5. **Peer cleanup**: `@types/node@^26`, `next-themes@^0.4.6`, and
   **`legacy-peer-deps=true` removed from `.npmrc`** — clean `npm install`
   verified on Next 16.4.6 (`@neon/auth` `next>=16` peer now satisfied).
6. **Verification**: typecheck ✓, 22/22 tests ✓, production build ✓,
   `fault-drills.ps1` 10 PASS + 429 burst on a production `next start`,
   real-browser smoke (jobs feed, `/jobs/[id]`, `/companies/[id]`,
   `/opportunities?type=`, zero console errors).

### Superseded draft below (original Next 14 analysis kept for reference)

## 1. Why

Two remaining advisories can only be fixed on a newer Next major (no patched
14.x exists):

- `next <=16.3.0-preview.10` — GHSA-9g9p-9gw9-jx7f: DoS via Image Optimizer
  `remotePatterns` (self-hosted; note this app IS self-hosted on Render)
- GHSA-h25m-26qc-wcjf: DoS via RSC request deserialization

Mitigations already in place on Next 14 (not replacements for upgrading):
`remotePatterns` is locked to exactly two image hosts; per-request CSP nonce;
`frame-ancestors 'none'`; global rate limiting; strict `statement_timeout`;
deadline-wrapped outbound calls.

Secondary benefits: `@neon/auth@0.8.x` declares an optional `next >=16` peer
(currently silenced by `legacy-peer-deps=true` in `.npmrc`); React 19
enables the proper async-Server-Component types this app already works
around (`src/app/jobs/page.tsx` "React 18's JSX types" assertion).

## 2. Measured migration surface (from `git grep` on current tree)

### Next 15 (App Router + React 19), ~1 week

Route handlers (14 files) — `params` becomes `Promise<...>`, `await params`:

    src/app/api/admin/companies/[id]/route.ts
    src/app/api/admin/jobs/[id]/route.ts
    src/app/api/admin/site-contacts/[key]/route.ts
    src/app/api/admin/support/[id]/route.ts
    src/app/api/admin/users/[id]/route.ts
    src/app/api/applications/[id]/route.ts
    src/app/api/applications/[id]/resume/route.ts
    src/app/api/blog/[id]/route.ts
    src/app/api/candidate/resumes/[id]/route.ts
    src/app/api/candidate/resumes/[id]/download/route.ts
    src/app/api/job-inquiries/[id]/route.ts
    src/app/api/jobs/[id]/route.ts
    src/app/api/neon/storage/route.ts (check params shape)

Pages + layouts (15 files) — `searchParams` / `params` awaited:

    (re-generate list at migration time with:)
    git grep -l "searchParams" src/app
    git grep -lE "params\s*:\s*\{" src/app

`headers()` / `cookies()` async (3 files):

    src/middleware.ts (no change — middleware API is separate)
    (find rest with: git grep -lE "headers\(\)|cookies\(\)" src/app src/lib)

React 19 typing sweep: `@types/react@19`, `@types/react-dom@19`; the
`loadJobSearchContent as unknown as ComponentType` workaround can then be
deleted; verify `useSearchParams`/`useParams` usage in client components.

### Next 16 (further, ~1-2 days after 15 is green)

- `middleware.ts` → rename to `proxy.ts`, `middleware` → `proxy`
- `@neon/auth` peer now satisfied; drop `legacy-peer-deps=true`
- `next lint` removed; already skipped during builds
- Node 20 EOL alignment (this repo already targets Node 26)

## 3. Staged rollout

1. **Branch + codemod.** `npx @next/codemod@latest upgrade 15`, then
   `npm i next@15 react@19 react-dom@19 @types/react@19 @types/react-dom@19`.
   Commit codemod output separately from manual fixes.
2. **CI gate.** `npm run typecheck && npm test && npm run build`, plus
   `scripts/fault-drills.ps1` + `scripts/load-test.mjs` against a staging
   build. The drills hit auth/cron/headers/rate-limit behavior that Next 15
   caching changes could regress.
3. **Verify the four weakest seams manually** (no test coverage today):
   Neon Auth session resume (`src/hooks/use-auth-resume.ts`),
   `/api/auth/session` bridge, middleware CSP nonce injection into
   `<html nonce>`, and realtime `ws` subscriptions.
4. **Then** the Next 16 proxy rename and `legacy-peer-deps` removal.
5. **Re-run `npm audit --omit=dev`**; close advisory references in
   FAULT_TOLERANCE_PLAN.md §11.

## 4. Rollback

Migration is code-only; rollback = `git revert` of the migration commit +
`npm ci`. No database migration is tied to the upgrade.

## 5. What NOT to change in the same effort

Keep the fault-tolerance layer (outbox, cache-aside, deadlines, env
validation) untouched; it is version-agnostic. Keep **zod on v3** unless
Genkit ships zod-4 support (see `docs/` note in FAULT_TOLERANCE_PLAN.md §11).
