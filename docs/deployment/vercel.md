# Deploying the frontend to Vercel

**For:** repo admins. You need admin rights on the GitHub repo and a Vercel account.

**What you get:** every pull request merged into `main` goes live on Vercel automatically, but only after CI passes. Nobody runs a deploy by hand.

```text
PR merged into main
  └─ CI run on main                          .github/workflows/ci.yml
       ├─ Lint & Build (lint, type check, build)
       └─ passed? ─ no ─► nothing is deployed
            └─ yes ─► Deploy to Vercel (last job of the same CI run)
                        calls .github/workflows/deploy-vercel.yml
                        1. Build   (no secrets)       vercel build --prod
                        2. Deploy  (production env)   vercel deploy --prebuilt --prod
                           └─► live at https://<project>.vercel.app
```

The Vercel project is **not** connected to GitHub. GitHub Actions does the deploys. This has three benefits:

- Nobody has to install the Vercel GitHub app on the organization.
- A deploy only happens after CI passes.
- The same pipeline can later deploy to another host, such as Hostinger.

Setup takes about 20 minutes and is done once.

---

## Step 1. Create the Vercel project from your computer

You need Node.js and a clone of this repo on `main`.

1. Sign up or sign in at <https://vercel.com>.
2. Open a terminal in the repo folder and run:
   ```bash
   npx vercel@68.2.0 login
   npx vercel@68.2.0 link
   ```
3. Answer the `link` questions:
   - **Set up "…\timber-frontend"?** Yes
   - **Which scope?** Your account, or your team
   - **Link to an existing project?** No
   - **Project name?** `timber-frontend`
   - **In which directory is your code?** `./`
   - **Modify the detected settings?** No. Vercel detects Next.js.
   - **Connect the GitHub repository?** (asked by some CLI versions) **No.**

`link` creates `.vercel/project.json`. You need it in step 4. It is git-ignored, so it will not be committed.

> `npx` uses the repo's `.npmrc`, so install scripts stay off. The version is pinned to the one the pipeline uses.

## Step 2. Check the project settings on Vercel

Open the project at **vercel.com → timber-frontend → Settings**.

1. **Build and Deployment**
   - **Framework Preset:** Next.js
   - **Node.js Version:** 24.x

   These must match the settings the pipeline writes. If you change them here, change the "Write the Vercel build settings" step in `deploy-vercel.yml` too.

2. **Git:** leave it **not connected**. Even if someone connects it later, `vercel.json` stops Vercel from deploying `main` by itself. Production still comes only from the pipeline.
3. **Environment Variables:** leave this empty. The pipeline builds the site on GitHub, so the build values live in GitHub. See step 5.

## Step 3. Create a Vercel token

1. Go to **vercel.com → your avatar → Account Settings → Tokens → Create Token**.
2. Fill in the form:
   - **Name:** `github-actions-timber-frontend`
   - **Scope:** the same account or team you chose in step 1
   - **Expiration:** 1 year. Put a reminder in your calendar to renew it.
3. Copy the token now. Vercel shows it only once.

> Treat the token like a password. It can deploy anything to your Vercel account. Never paste it into a file, a chat, an issue or a variable.

## Step 4. Add the token and project IDs to GitHub

Do this on GitHub, in **the repo → Settings**.

### 4a. Create the `production` environment and add the token

1. Go to **Environments → New environment**. Name it `production`, exactly like that.
2. Under **Deployment branches and tags**, choose **Selected branches and tags**. Click **Add deployment branch or tag rule** and enter `main`.
3. Under **Environment secrets**, click **Add environment secret**:
   - **Name:** `VERCEL_TOKEN`
   - **Value:** the token from step 3
4. Optional: tick **Required reviewers** and add the admins. Each deploy then waits until an admin clicks **Approve**. Leave it off if every merge should go live straight away.

Keep the token **only** in this environment, not under repository secrets. Pull-request branches cannot use the `production` environment, so they can never read the token.

### 4b. Add the project IDs as repository variables

Open `.vercel/project.json` from step 1. It looks like `{"projectId":"prj_…","orgId":"team_…"}`.

Go to **Secrets and variables → Actions → Variables tab → New repository variable** and add:

| Name                | Value                                       |
| ------------------- | ------------------------------------------- |
| `VERCEL_ORG_ID`     | the `orgId` from `.vercel/project.json`     |
| `VERCEL_PROJECT_ID` | the `projectId` from `.vercel/project.json` |

These are identifiers, not passwords. They are useless without the token.

## Step 5. Add the app settings (`NEXT_PUBLIC_*`) as repository variables

These go in the same **Variables** tab. The pipeline copies every repository variable whose name starts with `NEXT_PUBLIC_` into the build.

> Everything in a `NEXT_PUBLIC_` variable is sent to the browser and anyone can read it. Never put a password, key or token in one.

Only `NEXT_PUBLIC_USE_MOCK_API` is required. The pipeline stops with a clear error if it is missing. Every other setting falls back to a default when it is not set.

**Required while the backend is not live:**

| Name                       | Value  |
| -------------------------- | ------ |
| `NEXT_PUBLIC_USE_MOCK_API` | `true` |

**Recommended for the demo site:**

| Name                            | Value                                                |
| ------------------------------- | ---------------------------------------------------- |
| `NEXT_PUBLIC_APP_ENV`           | `production`                                         |
| `NEXT_PUBLIC_APP_URL`           | `https://timber-frontend.vercel.app`, or your domain |
| `NEXT_PUBLIC_DEFAULT_LOCALE`    | `en`                                                 |
| `NEXT_PUBLIC_SUPPORTED_LOCALES` | `en,si,ta`                                           |
| `NEXT_PUBLIC_TIMEZONE`          | `Asia/Colombo`                                       |
| `NEXT_PUBLIC_CURRENCY`          | `LKR`                                                |
| `NEXT_PUBLIC_DATE_FORMAT`       | `dd/MM/yyyy`                                         |

**When the backend goes live:**

| Name                       | Value                                                          |
| -------------------------- | -------------------------------------------------------------- |
| `NEXT_PUBLIC_API_URL`      | the backend's public URL, e.g. `https://api.example.lk/api/v1` |
| `NEXT_PUBLIC_USE_MOCK_API` | `false`                                                        |

`.env.example` lists every setting with a description.

## Step 6. Merge the pipeline pull request and watch the first deploy

1. Merge the pull request that adds `.github/workflows/deploy-vercel.yml`. The deploy job only runs on `main`, so this merge is its first real run.
2. Open the **Actions** tab:
   - The **CI** run for that merge runs **Lint & Build** first.
   - When it is green, the same run continues with **Deploy to Vercel**: first **Build for Vercel**, then **Deploy to production**.
3. When it is done, the run's **Summary** shows the commit and the deployment link. The link is also in the repo's **Deployments** list, on the right of the repo home page, under `production`.
4. Open the site and sign in with a demo account. They are listed in the README under "Demo sign-in". The password is `Timber@123` and the MFA code is `123456`.

A full run (CI, then build, then deploy) takes about 6–10 minutes.

---

## Everyday use

| You want to…                                                                          | Do this                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Put a change live                                                                     | Merge its pull request into `main`. CI, then Deploy to Vercel, runs by itself.                                                                                                                                                                                                                                                                                    |
| See which commit is live                                                              | **Actions → CI** (latest run on `main`) → the **Deploy to production** job summary lists the commit and the deployment URL. On **Vercel → Deployments**, each production deployment shows its commit and message too; the source says "CLI" because GitHub Actions uploads it.                                                                                    |
| Redeploy `main` without a code change (e.g. after changing a `NEXT_PUBLIC_` variable) | **Actions → Deploy to Vercel → Run workflow**, branch `main`. `NEXT_PUBLIC_` values are fixed at build time, so a change only shows after a redeploy.                                                                                                                                                                                                             |
| Undo a bad release quickly                                                            | **Vercel → Deployments**. Open the last good production deployment, then use **⋯ → Instant Rollback**. Then fix or revert the change on `main` with a normal pull request. After a rollback, Vercel stops making new deploys live by itself. When the fix is deployed, click **Undo Rollback**, or **Promote** the new deployment, so automatic updates continue. |
| Use your own domain                                                                   | **Vercel → Settings → Domains → Add**, then follow the DNS instructions. Update `NEXT_PUBLIC_APP_URL` and redeploy.                                                                                                                                                                                                                                               |
| Stop deploys for a while                                                              | **Actions → Deploy to Vercel → ⋯ → Disable workflow**. Enable it again later.                                                                                                                                                                                                                                                                                     |
| Renew the token                                                                       | Create a new token (step 3) and replace the `VERCEL_TOKEN` environment secret (step 4a). Then delete the old token on Vercel.                                                                                                                                                                                                                                     |

## Troubleshooting

| What you see                                                                                       | Cause and fix                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Deploy to Vercel** in the CI run shows _Skipped_                                                 | Lint & Build failed for that commit, so nothing was deployed on purpose. On pull requests the deploy job is always skipped. If several merges are waiting, only the newest one deploys. |
| _Add the repository variable VERCEL_ORG_ID …_ (or `VERCEL_PROJECT_ID`, `NEXT_PUBLIC_USE_MOCK_API`) | Do step 4b or step 5.                                                                                                                                                                   |
| _Add the VERCEL_TOKEN secret to the production environment_                                        | Do step 4a. Check the environment is named exactly `production`.                                                                                                                        |
| _The specified token is not valid_ / _Not authorized_                                              | The token expired or was deleted. Renew it (see Everyday use).                                                                                                                          |
| _Project not found_                                                                                | `VERCEL_PROJECT_ID` or `VERCEL_ORG_ID` is wrong, or the token belongs to a different account or team than the project.                                                                  |
| **Deploy to production** waits with _Waiting for review_                                           | Required reviewers are on (step 4a). An admin must click **Review deployments → Approve**.                                                                                              |
| _Branch "…" is not allowed to deploy to production_                                                | Correct behaviour: only `main` can deploy. Run the workflow from `main`.                                                                                                                |
| The site works but shows no data, or calls `localhost:8080`                                        | `NEXT_PUBLIC_USE_MOCK_API` is not `true`, or `NEXT_PUBLIC_API_URL` is wrong. Fix the variable and redeploy.                                                                             |
| The build fails with a Node.js version error                                                       | Vercel's **Node.js Version** (step 2) and `nodeVersion` in the workflow must both be `24.x`.                                                                                            |

## How the pipeline stays safe

The project follows the same rules as `ci.yml`.

**Supply chain**

- Every action is pinned to a full commit SHA.
- The Vercel CLI is pinned to an exact version and installed without install scripts.

**The Vercel token**

- It is stored only in the `production` environment, which only `main` can use.
- `ci.yml` calls `deploy-vercel.yml` with `secrets: inherit`. GitHub hands a called workflow only the secrets its caller passes on, the environment's token included. Without that line, the automatic deploy finds no token, though a manual run does.
- The build job, the only one that runs project code and dependencies, has no secrets.
- The deploy job, which has the token, never checks out or runs project code.

**Public repo**

- Anyone signed in to GitHub can download a public repo's workflow artifacts.
- So only the built site, which is public once deployed, is passed between jobs. Tokens never are.
- The built site includes the files its server functions read from `node_modules` and `.next`. Vercel's build does not copy these into `.vercel/output`, and `vercel deploy --prebuilt` uploads them from the working folder. The build job packs exactly the files listed in each function's `.vc-config.json` (`filePathMap`).
- The only `.env` file that can travel with them is `.env.production.local`. The build job writes it from the `NEXT_PUBLIC_*` repository variables, which end up in the browser anyway, so it never holds a secret.
- If a deploy fails, the job shows Vercel's error as an annotation. You can read the reason on the run page without the job log.

**Avoiding double deploys**

- `vercel.json` turns off Vercel's own deploys of `main`.
- Production therefore only comes from this pipeline, after CI.

**Upgrading the Vercel CLI**

- Pick a release at least 7 days old (`npm view vercel time`).
- Change `VERCEL_CLI_VERSION` in the workflow and the version in step 1.
- Test it with **Run workflow**.

## Notes for later

**Pull-request previews.** These are not set up. You can add them by connecting the Vercel project to GitHub (Settings → Git). The organization owner must approve the Vercel GitHub app for that.

- `vercel.json` keeps `main` deploys in this pipeline, so the Git connection would only build previews of pull-request branches, on Vercel's own servers.
- Do not add preview deploys to GitHub Actions. They would need the Vercel token in pull-request workflows.

**Vercel plan.** The Hobby plan is for personal, non-commercial use. Move the project to a Pro team before it serves the company's real users.

**Moving to Hostinger or another host.** The repository variables from step 5 can be reused, and so can the trigger: add a job to `ci.yml` that needs `build` and calls the new workflow, like the Vercel one. Other parts need new work:

- The host must run Node.js, because this app uses server rendering and middleware. Shared PHP hosting is not enough; use a Hostinger VPS or a Node.js hosting plan.
- Add a new workflow (e.g. `deploy-hostinger.yml`) with its own environment and secrets (such as an SSH key). It would build with `npm ci --ignore-scripts && npm run build`, copy the result to the server and restart the Node process.
- Changing `next.config.ts` (for example to `output: "standalone"`) needs admin approval first.
