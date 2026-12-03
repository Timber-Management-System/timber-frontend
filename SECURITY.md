# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Use **Security → Report a vulnerability** on this repository (private vulnerability reporting). Only the maintainers can see the report.

## Rules for contributors

- Never commit secrets: passwords, API keys, tokens or `.env.local`.
- Never download or run files linked in issues, comments or PRs from people outside the team, even if they look like a "fix".
- Don't add a new npm package without admin approval. Check its age, weekly downloads, maintainer and exact spelling first.
- Don't remove the security settings in `.npmrc` or `.github/workflows/`.
- Never commit editor or IDE folders (`.vscode/`, `.idea/`, `.devcontainer/`), program or script files (`.bat`, `.ps1`, `.sh`, `.exe`), or a file named `init`/`init.js`. The "Repo safety scan" check fails the pull request if it finds them.
- Package versions are changed only by an admin. Dependabot opens security-fix pull requests only; do not upgrade packages yourself.
- Turn on two-factor authentication (2FA) on your GitHub account.
