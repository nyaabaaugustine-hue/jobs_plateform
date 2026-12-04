# Branch Protection (plan/100 item 48)

Configure these settings in GitHub repo settings (cannot be fully enforced from repo files alone):

## `main` / production branch
- Require pull request before merging.
- Require at least 1 approval (2 for security-sensitive paths).
- Require status checks to pass: `CI / typecheck · tests · build`, `CI / dependency audit`, `CI / secret scan`.
- Require branches to be up to date before merging.
- Require conversation resolution before merging.
- Disallow force pushes and deletions.
- Require CODEOWNERS review for paths in `.github/CODEOWNERS`.

## In-repo companions
- PR template: `.github/PULL_REQUEST_TEMPLATE.md`
- CODEOWNERS: `.github/CODEOWNERS`
- CI checks: `.github/workflows/ci.yml`
