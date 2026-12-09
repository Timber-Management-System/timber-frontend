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
- Do not change `tsconfig.json`, `package.json`, `.npmrc`, `next.config.ts`, `eslint.config.mjs`, `scripts/` or `.github/` in a feature pull request. If a feature really needs it, say so in the PR and an admin reviews that file line by line. `tsconfig.json` only accepts the settings listed in `scripts/repo-safety.mjs`; TypeScript `plugins` run code inside your editor, so only `next` is allowed.

## Check your own machine

Run this before you push, and any time you pull a branch from someone else:

```bash
npm run safety          # the same checks the "Repo safety scan" runs on every pull request
npm run safety:clean    # deletes local-only .vscode / .idea / .devcontainer / .husky folders and reports a custom git hooks path
```

Open VS Code only after you have run it on a branch you did not write. VS Code asks "Do you trust the authors of this folder?": choose **No** (Restricted Mode) for any branch you have not read.

## If a pull request adds editor files or changes tsconfig

1. Do not open the branch in an editor. Reviewers read it on GitHub.
2. Close the pull request and ask the author to remove the files (`git rm -r --cached .vscode` and push).
3. Anyone who already pulled it runs `npm run safety:clean`, then `git checkout main && git pull`.
