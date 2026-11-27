# Neon services: setup, wiring and proof

Last verified: 2026-11-25

## 1. Neon project and branch

| Item | Value |
| --- | --- |
| Org | `org-old-cherry-16031918` |
| Project | `chapelhill` / `summer-scene-32951316` |
| Branch | `production` / `br-gentle-mud-bearwwf3` |
| Region | AWS US East 2 |
| Postgres | 18 |

The linked project is recorded in `.neon`. The service policy lives in `neon.ts`
and declares Postgres, Neon Auth, Object Storage, Functions and Realtime. The
deployed function source is `hello.ts`.

## 2. Setup commands that worked

```bash
npm i -g neon@latest
neon me
neon link -y --org-id org-old-cherry-16031918 --project-id summer-scene-32951316

# The first `neon init -y` timed out while trying to install the Copilot plugin.
# Skip agent setup and let the CLI install skills/MCP instead:
neon init -y --no-agent-setup \
  --org-id org-old-cherry-16031918 \
  --project-id summer-scene-32951316 \
  --branch production \
  --services postgres,auth,object-storage,functions,realtime \
  --package-manager npm

neon config plan --env .env
neon deploy --env .env -y
npm run db:migrate
```

`neon deploy` applied the `hello` function and pulled 13 branch variables into
`.env`:

```text
Postgres        DATABASE_URL, DATABASE_URL_UNPOOLED
Branch          NEON_BRANCH, NEON_BRANCH_ID
Neon Auth       NEON_AUTH_BASE_URL, NEON_AUTH_JWKS_URL
Functions       NEON_FUNCTION_HOST_SUFFIX
Object Storage  AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION
Realtime        NEON_REALTIME_URL, NEON_REALTIME_SECRET
```

`.env.local` was refreshed from `.env`. This matters because Next.js gives
`.env.local` precedence; a stale placeholder `DATABASE_URL=` there would keep
the app on PGlite even after a successful `neon env pull`.

## 3. How each service is wired

### Postgres

- `src/db/index.ts` uses `postgres` when `DATABASE_URL` is set, otherwise PGlite.
- `src/db/schema.ts` holds the Drizzle schema (12 tables).
- `drizzle/0000_bitter_lady_bullseye.sql` is the generated migration.
- `npm run db:migrate` applies migrations and seeds demo data.
- App data/profile reads and writes now go to Postgres:
  - `GET /api/jobs` — public job feed and search
  - `GET /api/users/me` — profile for the verified Neon Auth user
  - `POST /api/users/sync` — create/update profile after registration
  - `GET /api/health/db` — connection and row-count health probe

Neon Auth is the browser identity provider. Its ID tokens (JWTs issued by the
Neon Auth server) are verified server-side with `jose` against the injected JWKS
before any Postgres profile is returned. This is now the only identity path in
the app.

### Neon Auth

- `src/lib/neon-auth.ts` verifies Neon Auth JWTs with `NEON_AUTH_JWKS_URL` and
  the issuer derived from `NEON_AUTH_BASE_URL`.
- `GET /api/neon/auth/verify` accepts a bearer token and returns `{ ok, sub,
  iat, exp }` on success; missing or invalid tokens return `401`.
- The browser signs in through the Better Auth client created lazily in
  `src/lib/auth-client.ts` (`getAuthClient()`), exposed via the
  `NeonAuthProvider` / `useNeonAuth()` context in
  `src/components/neon-auth-provider.tsx`.

**Proof limitation:** no valid Neon Auth bearer token was available in this
session. Missing-token and malformed-token paths returned `401`; a valid token
still needs to be supplied by the app owner to prove the success path.

### Object Storage

- `src/lib/neon-storage.ts` creates a `files-sdk` client with the `files-sdk/neon`
  adapter and the branch's AWS-standard env vars.
- `NEON_BUCKET_NAME` defaults to the `uploads` bucket declared in `neon.ts`.
- `src/app/api/neon/storage/route.ts` supports:
  - `POST` multipart upload (`file`, optional `key`)
  - `GET ?key=...` presigned download URL
  - `DELETE ?key=...` object deletion

### Functions

- `src/lib/neon-env.ts` uses `functionBaseUrl('hello')` from `@neon/env`, which
  builds `https://<NEON_BRANCH_ID>-<slug><NEON_FUNCTION_HOST_SUFFIX>`.
- `GET /api/neon/functions/hello` calls the deployed function server-side.
- Deployed URL:
  `https://br-gentle-mud-bearwwf3-hello.compute.c-9.us-east-2.aws.neon.tech/`

### Realtime

- `src/lib/neon-realtime.ts` creates a server-only `@neon/realtime/server` SDK
  with `NEON_REALTIME_URL`, `NEON_REALTIME_SECRET` and the database name from
  `DATABASE_URL`.
- The live query is deterministic:
  `SELECT id, title, slug, location, posted_at FROM jobs WHERE status = 'active' ORDER BY posted_at DESC LIMIT $1`.
- `GET /api/neon/realtime?limit=5` seals the query and returns the opaque
  capability, expiry and fingerprint. SQL and parameters never leave the server.
- `npm run realtime:check` proves the full path: seal the query, open a direct
  WebSocket subscription, wait for rows, then close cleanly.
- `NEXT_PUBLIC_NEON_REALTIME_URL` is available for future browser subscriptions;
  the secret is never exposed to the browser.

### Service status

`GET /api/services/status` reports which services have usable credentials and
the derived function URL without printing any secret values.

## 4. Environment placeholders

`.env.example` is the committed safe template. It includes every Neon-injected
variable plus app/AI settings. `.env` and `.env.local` remain
git-ignored and contain the real local values.

If credentials are rotated, run:

```bash
neon env pull --env .env
Copy-Item .env .env.local   # PowerShell; on POSIX: cp .env .env.local
```

## 5. Verification output

### Commands

```text
npm run typecheck        -> EXITCODE=0
npm run build            -> EXITCODE=0
npm run db:migrate       -> [db] seeded 24 users, 12 companies, 18 jobs, 36 applications.
npm run realtime:check   -> EXITCODE=0, status "live", 3 rows
```

### API smoke test (persistent dev server on http://localhost:9002)

```text
GET  /api/services/status            -> 200; all five services configured: true
GET  /api/health/db                   -> 200; {"driver":"postgres","counts":{"jobs":18,"companies":12,"users":24,"applications":36}}
GET  /api/jobs?limit=2                -> 200
GET  /api/jobs?q=engineer&limit=2     -> 200
GET  /api/users/me                    -> 401 {"error":"Unauthorized"}
POST /api/users/sync                 -> 401 {"error":"Unauthorized"}
GET  /api/neon/auth/verify (no token) -> 401
GET  /api/neon/auth/verify (bad token)-> 401
GET  /api/neon/functions/hello        -> 200; "Hello from Neon Functions"
GET  /api/neon/realtime?limit=3       -> 200; sealed capability (707 chars) + fingerprint
POST /api/neon/storage                -> 200; 25-byte text/plain object uploaded
GET  /api/neon/storage?key=...        -> 200; presigned URL returned
DELETE /api/neon/storage?key=...      -> 200; {"deleted":true}
```

### Realtime direct subscription

```json
{
  "ok": true,
  "status": "live",
  "rows": [
    { "id": "d17b2445-46f2-4ccd-be7e-1dd831967e1a", "title": "Senior Frontend Engineer", "location": "Accra" },
    { "id": "a4fb000d-db46-4fd5-8fd4-9740564f92c2", "title": "Backend Engineer (Node.js)", "location": "Kumasi" },
    { "id": "27b8f044-6749-4cae-ae17-af8e9198628e", "title": "Product Designer", "location": "Tema" }
  ]
}
```

## 6. Issues resolved during setup

1. **Copilot plugin timeout** — `neon init -y` tried to install the Copilot CLI
   plugin and timed out. Re-running with `--no-agent-setup` generated a valid
   `neon.ts`, `hello.ts` and the Neon skills/MCP setup.
2. **Invalid hand-written `neon.ts`** — backed up as `neon.ts.invalid.bak` and
   replaced by the CLI-generated policy.
3. **Stale `.env.local`** — copied the injected `.env` over it so Next.js used
   the real Neon database.
4. **Zod version conflict** — newer Neon packages pulled `zod@4` while Genkit's
   `zod-to-json-schema` needs the `zod/v3` subpath. Root Zod was upgraded to
   `^3.25.76`; `@neon/env` keeps its nested `zod@4`. Build now passes.
5. **Legacy Firestore TypeScript references** — provider context and legacy hooks
   were converted to compatibility shims; no Firestore imports remain.

## 7. Remaining work

- Supply a valid Neon Auth token and call `/api/neon/auth/verify` with it to
  prove the success path.
- Replace demo seed data with production data and add RLS policies before
  exposing admin APIs publicly.
- Add browser-side Realtime subscriptions to the jobs feed using
  `NEXT_PUBLIC_NEON_REALTIME_URL` and `/api/neon/realtime`.
