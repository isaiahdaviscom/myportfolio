# Environments, pull requests and releases

The authoritative guide to how a change travels from a branch to **isaiahdavis.com**: the
environments, branch and pull-request rules, the checks, how to release, how to fix or undo a
release, and what to verify afterwards.

> **Last verified:** 30 November 2026 (release `v1.4.0`). If the setup changes, update this page in
> the same pull request. Older guides in this folder describe earlier setups; where they disagree,
> this page wins.

**On this page:** [At a glance](#1-at-a-glance) ·
[Environments](#2-environments) · [The flow](#3-the-flow) · [Definitions](#4-definitions) ·
[Branches and commits](#5-branches-and-commits) · [Pull requests](#6-pull-requests) ·
[Checks](#7-checks) · [Making a change](#8-making-a-change) · [Releasing](#9-releasing-to-production) ·
[Verifying](#10-verifying-a-deploy) · [Hotfixes](#11-hotfixes) · [Rolling back](#12-rolling-back) ·
[Other changes](#13-content-dependency-and-configuration-changes) · [Costs](#14-costs) ·
[Settings](#15-settings-reference) · [Troubleshooting](#16-troubleshooting) ·
[Known gaps](#17-known-gaps-and-recommendations) · [Related docs](#18-related-docs)

---

## 1. At a glance

| I want to… | Do this | Goes live? |
|---|---|---|
| Try a change | Branch from `develop`, push, open a pull request **into `develop`** | No: a private [deploy preview](#2-environments) |
| Share work in progress | Merge the pull request into `develop` | No: the [develop site](https://develop--isaiahdavis.netlify.app) |
| Publish to the live site | [Release](#9-releasing-to-production): version bump on `develop`, pull request **`develop` → `master`**, merge, tag | **Yes**, about 2 minutes after the merge |
| Fix the live site urgently | [Hotfix](#11-hotfixes): branch from `master`, pull request into `master`, then merge `master` back into `develop` | Yes |
| Undo a release | [Roll back](#12-rolling-back) in Netlify (free, instant), then revert in Git | Yes |

**Three rules:**

1. Nothing reaches `master` except a release pull request or a hotfix (a GitHub ruleset enforces this and the checks).
2. Every merge to `master` publishes the live site **and costs 15 Netlify credits** ([Costs](#14-costs)).
3. Every release gets a version number, a tag, a changelog entry and a [verification run](#10-verifying-a-deploy).

---

## 2. Environments

| | Local | Deploy preview | Develop | Other branch | **Production** |
|---|---|---|---|---|---|
| **Address** | `localhost:1313` | `deploy-preview-<PR>--isaiahdavis.netlify.app` | [develop--isaiahdavis.netlify.app](https://develop--isaiahdavis.netlify.app) | `<branch>--isaiahdavis.netlify.app` (only if branch deploys are on for it) | [isaiahdavis.com](https://isaiahdavis.com) |
| **Built from** | your working copy | the pull request's branch | `develop` | that branch | `master` |
| **Netlify context** | — | `deploy-preview` | `branch-deploy` (`[context.develop]`) | `branch-deploy` | `production` |
| **Build command** | `hugo server` / `npm run build:dev` | `npm run build:dev` | `npm run build:dev` + Storybook | `npm run build:dev` | `npm run build:prod` |
| **Draft pages** (`draft: true`) | shown | shown | shown | shown | **hidden** |
| **Search engines** | — | blocked (noindex header, dev `robots.txt`, no sitemap) | blocked | blocked | **indexed** (sitemap, production `robots.txt`) |
| **Development toolbar** (feedback, Storybook, social preview) | yes | yes | yes | yes | **no** |
| **Storybook** | `localhost:6006` | links to develop's | `/storybook/` | links to develop's | no |
| **Analytics** (after consent) | none | none | `GTM-N3DSBF6D` → test property | none | `GTM-W3VQVDR` → live property |
| **CMS** (`/admin/`) | local backend | — | commits to `develop` | — | also commits to `develop` (live after the next release) |
| **Cost per deploy** | free | free | free | free | **15 credits** |

How the build knows where it is: Netlify sets `CONTEXT` and the branch name; `scripts/build-pipeline.js`
turns them into the toolbar label (`develop · develop · f4ba9c3`, `deploy-preview · <branch> · <commit>`)
and writes the non-production `robots.txt` and `noindex` headers. `netlify.toml` holds the per-context
commands and environment variables.

**Develop** shows the development toolbar with the environment, branch and commit:

![Development toolbar on the develop site: "develop · develop · f4ba9c3", Storybook, Instagram preview, Design system, Feedback](images/devbar-develop.png)

**Production** has no toolbar; the footer shows the released version:

![Live site footer: © 2026 Isaiah Davis · version 1.4.0](images/footer-version.png)

<details>
<summary>Full-page comparison: develop and production</summary>

![Develop site home page with the development toolbar](images/env-develop.png)

![Production home page without the toolbar](images/env-production.png)

</details>

---

## 3. The flow

```mermaid
flowchart LR
  F["feat/… fix/… content/…<br/>branch from develop"] -- "pull request<br/>(deploy preview, CI)" --> D["develop<br/>develop--isaiahdavis.netlify.app"]
  DB["Dependabot<br/>monthly"] -- "pull request" --> D
  CMS["Decap CMS<br/>/admin/ (either site)"] -- "commit" --> D
  D -- "release pull request<br/>version bump, CI" --> M["master<br/>isaiahdavis.com"]
  M -- "tag vX.Y.Z" --> T(("release"))
  H["hotfix/… branch from master"] -- "pull request" --> M
  M -. "merge back" .-> D
```

```mermaid
sequenceDiagram
  autonumber
  participant You
  participant GitHub
  participant CI as GitHub Actions
  participant Netlify
  You->>GitHub: push branch, open PR into develop
  GitHub->>CI: run checks
  GitHub->>Netlify: build deploy preview (free)
  CI-->>GitHub: checks pass
  You->>GitHub: merge PR
  GitHub->>Netlify: build develop branch deploy (free)
  You->>GitHub: bump version on develop, open PR develop → master
  CI-->>GitHub: checks pass on the release PR
  You->>GitHub: merge release PR
  GitHub->>Netlify: production build and publish (15 credits)
  You->>GitHub: tag vX.Y.Z, changelog, GitHub release
  You->>Netlify: npm run verify:production
```

---

## 4. Definitions

| Term | Meaning here |
|---|---|
| **Production** | The live site, isaiahdavis.com, built from `master`. |
| **Develop site** | The shared, non-public preview of everything merged into `develop`. Sometimes called staging. |
| **Deploy preview** | A temporary build of one pull request's branch. Anyone with the link can open it; search engines can't index it. Older previews stay online until Netlify deletes them ([§17](#17-known-gaps-and-recommendations)). |
| **Branch deploy** | A build of a named branch (here `develop`) at a stable address. |
| **Deploy context** | Netlify's name for the kind of build: `production`, `deploy-preview`, `branch-deploy`. Settings in `netlify.toml` are grouped by context. |
| **Feature pull request** | A pull request from a short-lived branch into `develop`. |
| **Release pull request** | A pull request from `develop` into `master`. Merging it publishes the site. |
| **Hotfix** | An urgent fix branched from `master` and merged straight into it, then merged back into `develop`. |
| **Release** | A merge to `master` plus its tag (`vX.Y.Z`), changelog entry and verification. |
| **Tag** | An annotated Git tag `vMAJOR.MINOR.PATCH` on the release's merge commit in `master`. |
| **Semantic version** | `MAJOR.MINOR.PATCH`: patch for fixes and copy, minor for new features or sections, major for a redesign ([Versioning](../development/versioning.md)). |
| **Checks** | Automated jobs that must pass before a merge ([§7](#7-checks)). |
| **Rollback** | Publishing an earlier production deploy in Netlify. Free and instant; Git is unchanged. |
| **Revert** | A new commit that undoes an earlier one, so Git matches what is live. |
| **Draft** | A page with `draft: true`: built on every environment except production. |
| **Feature flag** | A setting that hides finished-but-unlaunched work in production, for example `studio.launched` in `data/site.yaml`. |
| **Credits** | Netlify's monthly allowance (300). A production deploy costs 15 ([Netlify credits](netlify-credits.md)). |

---

## 5. Branches and commits

**Long-lived branches**

| Branch | Purpose | Who writes to it |
|---|---|---|
| `master` | Exactly what is live. Default branch on GitHub. | Release and hotfix pull requests only |
| `develop` | Integration branch; the develop site. | Feature pull requests, Dependabot, the CMS, version bumps |
| `preview` | Kept for a possible protected preview environment (2024). No unique commits. | Nobody at present |

**Short-lived branches** start from the latest `develop` (hotfixes from `master`) and are deleted
after merging. Name them `type/short-description`:

| Prefix | For | Example |
|---|---|---|
| `feat/` | New feature or section | `feat/studio-foundations` |
| `fix/` | Bug fix | `fix/gtm-loader` |
| `content/` | Copy, case studies, posts | `content/evidence-phase1` |
| `chore/` | Tooling, dependencies, housekeeping | `chore/lighthouse-ci` |
| `docs/` | Documentation only | `docs/release-process` |
| `a11y/` | Accessibility work | `a11y/manual-review` |
| `hotfix/` | Urgent production fix from `master` | `hotfix/broken-contact-form` |

**Commit messages:** a short imperative summary line (under about 72 characters), a blank line, then
bullets saying *what* changed and *why*. Example from the history:

```text
Fix the Tag Manager loader; standard snippet on the live site

- The container ID and environment string were quoted twice, so Google served an
  empty container and no tags ran
- Live site: standard snippet without environment parameters
```

Add `[skip netlify]` to a commit message to skip that push's Netlify build (CI still runs).

---

## 6. Pull requests

### 6.1 Feature pull request (into `develop`)

GitHub fills the description from [`.github/pull_request_template.md`](../../.github/pull_request_template.md):
summary, why, how it was tested, screenshots, and a checklist (claims, accessibility, private files,
docs). Keep one topic per pull request; small ones review and roll back more easily.

![A feature pull request into develop on GitHub, with its description and commits](images/pr-feature.png)

### 6.2 Release pull request (`develop` → `master`)

Open it with the release template:
`https://github.com/isaiahdaviscom/myportfolio/compare/master...develop?template=release.md`
([`.github/PULL_REQUEST_TEMPLATE/release.md`](../../.github/PULL_REQUEST_TEMPLATE/release.md)).
Title: `Release X.Y.Z: <headline>`. The body lists what visitors will notice, what stays hidden
(drafts, feature flags), and the pre-release checks.

![Release pull request #79: develop into master, 7 commits, 22 checks](images/pr-release.png)

### 6.3 Merging

- **Merge method:** "Create a merge commit" for every pull request. The history then shows each
  pull request as one merge, and `master` stays a superset of `develop`, so the next release merges
  cleanly. Avoid squash and rebase merges on release pull requests.
- **Wait for green checks**, including the Netlify deploy preview (see the exception in [§7](#7-checks)).
- GitHub deletes the source branch after merging; `develop` is protected from deletion.

---

## 7. Checks

Every pull request into `develop` or `master`, and every push to them, runs:

| Check | Workflow | What it proves |
|---|---|---|
| **Build & Test** (development, production) | `.github/workflows/build-test.yml` | Both builds succeed; bundle budgets hold |
| **Code Quality Checks** | `quality-gates.yml` | Prettier, Stylelint (type scale), ESLint, `npm run typecheck` |
| **Accessibility Tests**, **Performance Budget**, **Security Checks** | `quality-gates.yml` | Automated accessibility, size budgets, audit |
| **e2e** | `e2e.yml` | Playwright smoke tests on the production build (pages, keyboard, forms, search, résumé, analytics consent) |
| **lighthouse** | `lighthouse.yml` | Lighthouse budgets on 5 pages (accessibility ≥ 95, best practices and SEO ≥ 90, CLS ≤ 0.1, performance ≥ 70); reports saved as artifacts |
| **CodeQL** (Analyze) | `codeql-analysis.yml` | Static security analysis |
| **netlify/isaiahdavis/deploy-preview** | Netlify | The preview built |
| **Header rules / Redirect rules / Pages changed** | Netlify | `netlify.toml` headers and redirects parsed; which pages changed |

![The Checks tab of release pull request #79, with Netlify checks and the workflow list](images/pr-checks.png)

**Local checks** before pushing: `npm run lint`, `npx prettier --check "**/*.{js,css,html,md,json,yml,yaml}"`,
`npm run typecheck`, `npm run build:prod`, then `npm run test:e2e`. The owner's machine also runs a
private pre-push check on public wording.

**Exception:** Netlify skips builds when a push changes nothing that affects the site (only docs, CI
or tests; see `[build].ignore` in `netlify.toml`). The deploy-preview check can then stay "pending"
forever; merge once the GitHub Actions checks pass.

---

## 8. Making a change

```powershell
git switch develop
git pull
git switch -c feat/short-description
# edit, then run the local checks (§7)
git add <files>
git commit
git push -u origin feat/short-description
gh pr create --base develop
```

1. Open the deploy preview from the pull request's Netlify check and review it, on a phone width too.
2. Use the development toolbar's **Feedback** button to note issues on the preview
   ([feedback pull](../development/feedback-pull.md) downloads them).
3. When the checks pass, merge (merge commit) and delete the branch.
4. The develop site rebuilds within a few minutes. Check it there.

---

## 9. Releasing to production

**Before you start**

- [ ] Everything to ship is merged into `develop` and looks right on the develop site.
- [ ] `npm run verify:develop` passes.
- [ ] Netlify **Team → Usage & billing** shows at least 15 credits left.
- [ ] Unfinished work is hidden: drafts stay `draft: true`; feature flags are off (`data/site.yaml`).
- [ ] No open pull request into `develop` should go in this release but hasn't merged yet.

**Steps**

1. **Choose the version** ([semantic versioning](#4-definitions)): patch for fixes and copy,
   minor for features, major for a redesign.
2. **Bump it on `develop`:**

   ```powershell
   git switch develop
   git pull
   node cli.js version bump minor
   git commit -am "Version X.Y.Z"
   git push
   ```

   `node cli.js version bump patch|minor|major` updates `package.json` and `hugo.toml`; the footer and the
   README badge read from them.
3. **Add a changelog entry** to [`CHANGELOG.md`](../../CHANGELOG.md) under the new version and date
   (same commit or a second one).
4. **Open the release pull request** with the [release template](#62-release-pull-request-develop--master):

   ```powershell
   gh pr create --base master --head develop --title "Release X.Y.Z: headline" --template release.md
   ```

5. **Wait for every check** on the release pull request.
6. **Merge** it (merge commit). Netlify builds and publishes production in about two minutes.
7. **Tag the release** on the merge commit and push the tag:

   ```powershell
   git fetch
   git tag -a vX.Y.Z origin/master -m "vX.Y.Z: headline; release PR #NN"
   git push origin vX.Y.Z
   ```

8. **Publish a GitHub release** from the tag with the changelog entry as notes:
   `gh release create vX.Y.Z --notes-file <notes.md>` (or GitHub → Releases → Draft a new release).
9. **Verify** ([§10](#10-verifying-a-deploy)). If anything is wrong, [roll back](#12-rolling-back) first and investigate after.

---

## 10. Verifying a deploy

Run the automated checks (read-only: no cookies accepted, no analytics loaded):

```powershell
npm run verify:production
npm run verify:develop
node scripts/verify-deploy.js preview https://deploy-preview-80--isaiahdavis.netlify.app
```

| Check | Production | Develop / preview |
|---|---|---|
| Home page loads | ✓ | ✓ |
| `noindex` header | absent | present |
| `robots.txt` | allows crawling | blocks crawling |
| Sitemap | published | absent |
| Development toolbar | absent | present |
| Footer version = `package.json` | ✓ | — |
| Tag Manager container | `GTM-W3VQVDR` | develop `GTM-N3DSBF6D`; previews none |
| CSS/JS addresses versioned (cache safety) | ✓ | ✓ |
| Development pages (`/social-preview/`, `/kitchen-sink/`) | 404 | — |
| Short link `/001` | 302 to the S&C case study | — |

**Then by hand (2 minutes):**

- [ ] Open the pages the release changed, on desktop and a phone width.
- [ ] Hard refresh once (Ctrl+Shift+R) if something looks stale.
- [ ] Contact form shows its validation (don't submit a real message unless testing delivery).
- [ ] After an analytics change: accept cookies in a private window and confirm the visit in
      Google Analytics **Realtime** ([analytics](#analytics-by-environment)).

### Analytics by environment

| Environment | Tag Manager | Analytics property | When it loads |
|---|---|---|---|
| Production | `GTM-W3VQVDR` (fires only on `isaiahdavis.com`) | `G-2K9X8DC55X` | After the visitor accepts analytics |
| Develop | `GTM-N3DSBF6D` | test property `G-V332NSFZ6B` | After accepting |
| Previews, other branches, local | none | none | never |

Change tags in Tag Manager in this order: ship any site code first, test with Tag Manager **Preview**
on the develop site, publish the develop container, then publish the live container.

---

## 11. Hotfixes

For a live problem that can't wait for the next release:

```powershell
git switch master
git pull
git switch -c hotfix/short-description
# fix, run the local checks
git push -u origin hotfix/short-description
gh pr create --base master --title "Hotfix X.Y.Z: what it fixes"
```

1. Bump the **patch** version in the hotfix branch and add a changelog line.
2. Merge into `master` when checks pass; tag `vX.Y.Z`; verify.
3. **Merge `master` back into `develop`** so the fix isn't lost in the next release:

   ```powershell
   git switch develop
   git pull
   git merge origin/master
   git push
   ```

If the fix is simply "go back to how it was", [roll back](#12-rolling-back) instead: it's faster and free.

---

## 12. Rolling back

**Fastest (free, no build):** Netlify → **isaiahdavis** → **Deploys** → open the last good
production deploy → **Publish deploy**. The live site switches immediately.

While an older deploy is published, Netlify **stops auto-publishing** new production builds until
you publish a newer one or click **Unlock to start auto publishing**. Remember to do that after the
fix ships.

Then make Git match:

```powershell
git switch -c fix/revert-release-x-y-z origin/develop
git revert -m 1 <merge commit of the bad pull request>
git push -u origin fix/revert-release-x-y-z
gh pr create --base develop
```

…and release the revert (or the real fix) normally.

Tags are never moved or deleted. If a release is withdrawn, the next release gets the next number
and the changelog says what happened.

---

## 13. Content, dependency and configuration changes

| Change | Route | Notes |
|---|---|---|
| **Posts and case studies in the CMS** | `/admin/` on any site → draft pull request → Publish merges into `develop` → normal release | The CMS backend is set to `develop` (`static/admin/config.yml`), so edits never bypass a release. Publishing merges without waiting for checks, so check the develop site afterwards. |
| **Dependabot updates** | Monthly pull requests into `develop` | Review each; major versions need testing. Grouped minor/patch updates are usually safe once checks pass. |
| **Netlify settings** (headers, redirects, build) | Edit `netlify.toml` in a feature pull request | The deploy preview's "Header rules" and "Redirect rules" checks parse it. |
| **Environment variables / secrets** | Netlify UI or your local environment only | Never in the repository. `npm run feedback:pull` reads `NETLIFY_AUTH_TOKEN` from your environment. |
| **Tag Manager / Analytics** | Tag Manager UI, in the order in [§10](#analytics-by-environment) | Container import files are kept privately, never committed. |
| **Unlaunched features** | Merge behind a draft or a flag in `data/site.yaml` | Releases can ship while the feature stays hidden. |
| **Private material** | Never committed | `private/` and job pages under `content/for/` are excluded from Git. |

---

## 14. Costs

| Action | Netlify credits |
|---|---|
| Merge to `master` (production deploy) | **15** of 300 per month |
| Rollback (publishing an earlier deploy) | free |
| Deploy previews, the develop site, failed deploys | free |
| Bandwidth | 20 per GB served |

About 20 releases a month is the ceiling if nothing else uses credits. Batch changes on `develop`
and release deliberately. Details: [Netlify credits](netlify-credits.md).

---

## 15. Settings reference

### Netlify (project **isaiahdavis**)

| Setting | Where | Value |
|---|---|---|
| Production branch | Project configuration → Build & deploy → Branches and deploy contexts | `master` |
| Branch deploys | same | `develop` |
| Deploy previews | same | Any pull request against the production branch or branch-deploy branches |
| Auto publishing | Deploys | On (unlocked since 29 November 2026) |
| Build settings | `netlify.toml` (overrides the UI) | `[build]`, `[context.*]` |
| Domains | Domain management | `isaiahdavis.com` (Netlify DNS) |
| Forms | Forms | `contact`, `cookie-consent-events`, `site-feedback` |
| Identity (CMS sign-in) | Identity | Invite only |
| Old deploy deletion | Project configuration → Developer settings → Automatic Deletion | Check the retention period ([§17](#17-known-gaps-and-recommendations)) |

### GitHub (`isaiahdaviscom/myportfolio`)

| Setting | Current | Recommended |
|---|---|---|
| Default branch | `master` | keep |
| Merge methods | merge, squash and rebase allowed; the `master` ruleset accepts merge commits only | keep |
| Delete branch on merge | on (30 November 2026) | keep |
| Ruleset **master: release pull requests only** | pull request required (no approvals), required checks: build-test (development, production), Code Quality Checks, Security Checks, Performance Budget, Accessibility Tests, e2e, lighthouse, Analyze (javascript); merge commits only; no force pushes or deletion | keep |
| Ruleset **develop: no force pushes or deletion** | blocks force pushes and deletion only; no required checks, so the CMS can publish and version bumps can be pushed | adding required checks would stop the CMS publishing until they pass |
| Dependabot | monthly, into `develop` (`.github/dependabot.yml`) | keep |

---

## 16. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Deploy-preview check stuck on "pending" | Netlify skipped the build (no site files changed) | Merge once Actions checks pass ([§7](#7-checks)) |
| Live site didn't change after the merge | Auto publishing locked after a rollback, or the build failed | Netlify → Deploys: publish the latest deploy / unlock auto publishing; read the build log |
| Page looks old after a release | Browser cache from before v1.3.1 | Hard refresh; CSS/JS are versioned now, so it shouldn't recur |
| Develop or preview appears in Google | `noindex` missing | `npm run verify:develop`; check `scripts/build-pipeline.js` and `netlify.toml` |
| Footer shows the wrong version | Version not bumped on `develop` before the release | Bump, release a patch |
| "Credits exhausted" banner / project paused | Monthly allowance used | Wait for the cycle or upgrade; avoid releases until then |
| CMS edit didn't appear on the develop site | CMS committed, Netlify still building | Wait; check Deploys |
| Lighthouse check fails | Budget regression | Open the saved report artifact on the workflow run |
| A retired figure or employer platform name reappears | Copy pasted from an old source | The owner's pre-push check blocks it; remove the text |

---

## 17. Known gaps and recommendations

| Gap | Risk | Recommendation | Owner |
|---|---|---|---|
| **Old deploy previews stay public** | Superseded content (for example retired figures) remains at old preview links | Set Netlify Automatic Deletion to a retention you're comfortable with; delete specific old preview deploys | You (Netlify) |
| **CMS publishing does not wait for checks** | A bad edit can land on `develop` before its checks finish | Look at the draft's preview before publishing and the develop site after; the release pull request is the safety net | You |
| **No release notes before v1.4.0** | History hard to follow | `CHANGELOG.md` now covers 1.2.0–1.4.0; keep it current each release | Both |
| **Deploy-preview check can stay pending** | Confusing merge status | Accept for docs-only changes ([§7](#7-checks)) | — |
| **Single maintainer, no reviewer** | Mistakes ship unreviewed | Rely on the checks and deploy-preview review; ask for a second pair of eyes on large releases | You |

---

## 18. Related docs

- [Netlify credits](netlify-credits.md): what costs credits and why the develop site is a branch deploy
- [Versioning](../development/versioning.md): semantic versioning and the version CLI
- [SEO protection](../development/seo-protection.md): how non-production builds stay out of search
- [Feedback pull](../development/feedback-pull.md): downloading development-toolbar feedback
- [Manual WCAG review](../accessibility/manual-wcag-review.md): the accessibility pass behind the checks
- [CMS usage](../content-management/cms-usage-guide.md): editing content through Decap CMS
- [Build optimization](build-optimization.md): cleaning and build performance
- [`CHANGELOG.md`](../../CHANGELOG.md): what each release changed
- `netlify.toml`, `scripts/build-pipeline.js`, `scripts/verify-deploy.js`, `.github/workflows/`: the setup itself

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Netlify credits](netlify-credits.md) · [Versioning](../development/versioning.md) · [Deterministic gates](../development/deterministic-gates.md) · [Changelog](../../CHANGELOG.md) · [Deployment overview](README.md) · [Search protection](../development/seo-protection.md) · [CI/CD overview](../ci-cd/README.md) · [CMS usage](../content-management/cms-usage-guide.md) · [Site feedback](../development/feedback-pull.md) · [Studio intake script](../../integrations/google-apps-script/README.md) · [Contributing](../community/contributing.md) · [First Netlify deploy](netlify-quick-start.md) · [GitHub and Netlify setup](github-integration.md) · [Multi-environment strategy](multi-environment.md)

[Documentation home](../README.md) · [Commands](../commands.md)

<!-- docs-map:end -->
