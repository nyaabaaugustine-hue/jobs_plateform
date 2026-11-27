# Auth rules & Neon data policy

Last updated: 2026-11-27

One identity provider (Neon Auth), one database (Neon Postgres), one object store (Neon Object Storage). No browser storage is authoritative and no client-supplied role or id is trusted.

---

## 1. Identity chain

```
Neon Auth (Better Auth) ──JWT (JWKS)──▶ src/lib/neon-auth.ts
                                        │  verify issuer + signature
                                        ▼
                        getOrCreateUser(identity)  ──▶ Neon Postgres
                                        │             users / admin_roles
                                        ▼
                             AuthContext { user, role, isAdmin, capabilities }
```

- `src/lib/neon-auth.ts` — verifies the `Authorization: Bearer <JWT>` against `NEON_AUTH_JWKS_URL` and the issuer from `NEON_AUTH_BASE_URL`.
- `src/lib/auth-session.ts` — resolves the browser session for server components by forwarding the Neon Auth cookie to `/get-session`; falls back to the Bearer token when present.
- `src/db/users.ts` — maps the verified identity onto `users.auth_id`, claims seeded rows by email on first login, and **ignores any client-sent `role: 'admin'`**.
- `src/lib/authz.ts` — capability matrix and ownership rules; the only place that decides "allowed".

## 2. Role → capability matrix

| Capability | jobSeeker | employer | recruiter | hiringManager | admin |
| --- | :-: | :-: | :-: | :-: | :-: |
| `jobs:read`, `companies:read` | ✔ | ✔ | ✔ | ✔ | ✔ |
| `jobs:write`, `companies:write` | — | ✔ | — | ✔ | ✔ |
| `applications:apply` | ✔ | — | — | — | ✔ |
| `applications:read:own` | ✔ | — | — | — | ✔ |
| `applications:read:company`, `applications:review` | — | ✔ | ✔ | ✔ | ✔ |
| `saved-jobs:manage` | ✔ | ✔ | — | — | ✔ |
| `storage:write` | ✔ | ✔ | ✔ | ✔ | ✔ |
| `users:read:any`, `users:manage`, `platform:admin` | — | — | — | — | ✔ |

`admin` is granted by `users.role = 'admin'` **or** a row in `admin_roles`. It can never be self-assigned: `syncUser()` only accepts `jobSeeker | employer | recruiter | hiringManager`.

## 3. Route rules

| Surface | Rule | Enforcement |
| --- | --- | --- |
| `/admin/**`, `/hilladmin` | session **and** admin role | `src/middleware.ts` + `src/app/admin/layout.tsx`, `src/app/hilladmin/layout.tsx` (`redirect('/dashboard')` for non-admins) |
| `/employer/**` | session and `jobs:write` or `applications:review` | `src/middleware.ts` + `src/app/employer/layout.tsx` |
| `/dashboard/**` | any signed-in user | `src/middleware.ts` + `src/app/dashboard/layout.tsx` |
| `/login`, `/register` | public | — |
| Public catalogue (`/`, `/jobs`, `/companies`, `/blog`) | public read | — |

Middleware fails closed: no Neon Auth session cookie → `307 /login?next=<path>`; the login page honours `next` only for same-origin paths. Role checks happen again server-side, so a forged cookie cannot reach admin data.

## 4. API rules

| Endpoint | Auth | Authorisation |
| --- | --- | --- |
| `GET /api/jobs` | public | active jobs only |
| `GET /api/jobs/:idOrSlug` | public | active jobs only |
| `GET /api/applications` | required | own rows; `?scope=company` needs `applications:read:company` and is filtered by `users.company_id` (admin: all) |
| `POST /api/applications` | required | `applications:apply`; one application per user per job; active jobs only |
| `PATCH /api/applications/:id` | required | `applications:review` + company ownership (`applications.company_id = users.company_id` or `companies.employer_id = user.id`) or admin |
| `GET/POST/DELETE /api/saved-jobs` | required | `saved-jobs:manage`, always scoped to `user.id` |
| `POST/GET/DELETE /api/neon/storage` | required | `storage:write`; keys are namespaced `u/<userId>/...` and reads/deletes of foreign keys return `403`; 10 MB upload ceiling |
| `GET /api/users/me`, `POST /api/users/sync` | required | identity only, never a client-supplied user id |
| `GET /api/health/db` | public | connection + row counts, no personal data |
| `GET /api/neon/realtime`, `/api/neon/functions/hello`, `/api/services/status`, `/api/neon/auth/verify` | operator endpoints | read-only service metadata; secrets never returned |

Error shape: `401 {"error":"Unauthorized"}`, `403 {"error":"Forbidden"}`.

## 5. Storage rules

- Bucket: `NEON_BUCKET_NAME` (default `uploads`) in the branch's Object Storage.
- Keys: `u/<users.id>/<uuid>-<safe-filename>`; `safeObjectKey()` strips traversal and unsafe characters.
- Ownership is re-checked on every read/delete — the client cannot pass another user's key.
- Cache-Control is `private, max-age=3600` and downloads are presigned for one hour.

## 6. Data sources (current state)

**From Neon Postgres:**

| Flow | Source |
| --- | --- |
| Job feed / search | `GET /api/jobs` → `jobs` + `companies` |
| Job detail | `GET /api/jobs/:idOrSlug` → `jobs` + `companies` |
| Apply for a job | `POST /api/applications` → `applications` |
| My applications | `GET /api/applications` → `applications` + `jobs` + `companies` |
| Employer applicant list + status changes | `GET /api/applications?scope=company`, `PATCH /api/applications/:id` |
| Profile / role / admin grants | `users`, `admin_roles` via `/api/users/me`, `/api/users/sync` |
| Saved jobs | `/api/saved-jobs` → `saved_jobs` |
| Files (CVs, avatars, uploads) | Neon Object Storage via `/api/neon/storage` |
| Live job stream | `GET /api/neon/realtime` (sealed query on `jobs`) |

**Still rendering the bundled demo catalogue** (`src/lib/data.ts`) — these pages are presentational only and must be migrated to the endpoints above before launch: `about`, `blog` list/detail, `companies` list/detail, `browse-candidates`, `candidate-profile/[id]`, `dashboard` overview/widgets, `dashboard/posts`, `employer` overview/analytics/jobs/messages/settings, `admin/*` tables, `jobs` list page, `home` sections.

No page reads or writes `localStorage` for domain data any more (previously `job-applications`, `job-applicants-data`); the three remaining uses are unrelated UI preferences.

## 7. Operating the rules

Grant an administrator (Neon SQL editor):

```sql
update users set role = 'admin', updated_at = now() where lower(email) = lower('owner@example.com');
-- optional granular grant
insert into admin_roles (user_id, permissions) values (
  (select id from users where lower(email) = lower('owner@example.com')),
  array['users:manage','platform:admin']
) on conflict (user_id) do nothing;
```

Revoke: delete the `admin_roles` row and set `role` back to `jobSeeker`/`employer`.

The former one-click demo login (`admin@example.com` / `password`) has been removed from `/login`; privileged access now requires a real Neon Auth session whose database role is admin.

## 8. Verification (2026-11-27)

```text
GET  /admin                       -> 307 /login?next=%2Fadmin        (no session cookie)
GET  /dashboard/applications      -> 307 /login?next=%2Fdashboard%2Fapplications
GET  /api/applications            -> 401 {"error":"Unauthorized"}
GET  /api/saved-jobs              -> 401 {"error":"Unauthorized"}
GET  /api/neon/storage?key=...    -> 401 {"ok":false,"error":"Unauthorized"}
GET  /api/jobs?limit=1            -> 200 (18 rows in Neon)
GET  /api/jobs/<uuid>             -> 200 job + company from Neon
GET  /api/health/db               -> 200 postgres, jobs 18 / companies 12 / users 26
npm run typecheck                 -> exit 0
```

Not yet proven: a full interactive sign-in through Neon Auth (no test credentials), cross-account isolation for two real users, and the `PATCH /api/applications/:id` happy path with an employer token.

## 9. Recommended next steps

1. Add Postgres RLS policies keyed on `current_setting('app.user_id')` and set that per request from `AuthContext` — defence in depth behind the capability checks.
2. Replace the remaining demo-catalogue pages listed in §6 with server components that read the same Drizzle models.
3. Add a `requireCapability` wrapper (higher-order handler) to remove the repeated try/catch in every route.
4. Rate-limit `/api/applications` and `/api/neon/storage` per user, and add audit rows for admin mutations.
5. Cover the rules with integration tests: anonymous 401, wrong-role 403, owner 200, foreign-owner 403.

## 10. Deployment config for Vercel (2026-11-27)

A browser sign-in makes a cross-origin request to the branch's Managed Better Auth server. Two things must be configured or the UI only shows `Failed to fetch`:

1. **Trusted origin** — Managed Better Auth rejects unknown `Origin` headers with `INVALID_ORIGIN`. Add every origin where the app runs, including the protocol and no trailing slash:

   ```bash
   neon neon-auth domain add https://jobs-plateform.vercel.app
   neon neon-auth domain list
   ```

   Vercel preview hosts can use a wildcard such as `https://*.my-app-preview.vercel.app`. Do not add a broad `https://*.vercel.app` entry.

2. **Environment variables** — set these on the Vercel project for the relevant environments, then **redeploy** because `NEXT_PUBLIC_*` values are inlined at build time:

   | Variable | Needed for |
   | --- | --- |
   | `NEXT_PUBLIC_NEON_AUTH_URL` | Browser SDK base URL; no localhost fallback is allowed in a deployed build |
   | `NEON_AUTH_BASE_URL` | Server-side issuer checks and CSP `connect-src` |
   | `NEON_AUTH_JWKS_URL` | JWT signature verification |
   | `NEON_AUTH_COOKIE_SECRET` | Server-side cookie handling (secret) |
   | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Postgres profile/role reads (secrets) |
   | `NEXT_PUBLIC_APP_URL`, `APP_BASE_URL` | Same-origin redirects (`https://jobs-plateform.vercel.app`) |

`next.config.js` now adds both `NEXT_PUBLIC_NEON_AUTH_URL` and `NEON_AUTH_BASE_URL` to CSP `connect-src`, and `src/lib/auth-client.ts` fails with an explicit configuration message instead of silently targeting `localhost:9002`.
