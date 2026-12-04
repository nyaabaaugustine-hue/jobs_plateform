# Secret Rotation — Auth0 history exposure (plan/100 item 35)

## Context
PRODUCTION_AUDIT.md §4.2 records that `AUTH0_CLIENT_SECRET` / `AUTH0_SECRET` were previously committed in tracked `render.yaml` history. The working tree is clean, but git history still contains the values and they must be treated as compromised.

## Required rotation (operator)
1. **Auth0**: rotate the application Client Secret in the Auth0 dashboard for the affected application/tenant. Update all deployed environments (Vercel, Render, any CI secrets) with the new secret.
2. **AUTH0_SECRET / session secrets**: generate a new random secret (`openssl rand -hex 32`) and update env stores; this invalidates existing sessions.
3. **Verify**: confirm sign-in/sign-up flows in staging, then production. Check Auth0 logs for unexpected activity during the exposure window.
4. **History scrubbing (optional, coordinated)**: if required by policy, rewrite history with `git filter-repo`/BFG to remove `render.yaml` secret values, then force-push and have all collaborators re-clone. Coordinate before rewriting shared history.
5. **Prevent recurrence**: enable `.githooks/pre-commit` (`git config core.hooksPath .githooks`), keep CI gitleaks job green, and never commit `.env*` or secret-bearing YAML.

## Evidence
- Audit reference: `PRODUCTION_AUDIT.md:220`
- CI secret scan: `.github/workflows/ci.yml` `secrets-scan` job (gitleaks-action v2)
- Pre-commit hook: `.githooks/pre-commit`
