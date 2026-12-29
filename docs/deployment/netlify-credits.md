# Deploying on the Netlify Free plan (credits)

Netlify's Free plan is credit-based. What costs credits decides how this repo deploys.

| Item | Cost | Notes |
| --- | --- | --- |
| Monthly allowance | **300 credits** | Hard limit, no auto-recharge. When it runs out, projects **pause** until the next cycle. |
| Production deploy | **15 credits** | At most ~20 per month if nothing else used credits. |
| Failed deploy / rollback to an earlier deploy | free | Rolling back is a safe way to test or undo. |
| Deploy previews (PRs) and branch deploys | **free** | Unlimited on the Free plan. |
| Bandwidth | 20 credits / GB | Keep pages and images light (already WebP, budgets in CI). |
| Compute (functions) | 10 credits / GB-hour | This site has no functions. |

Credits are per **team**, so every project on the account draws from the same 300.
Check **Team → Usage & billing** before a release (community reports in 2026 describe
Free-plan teams blocked by an "operational credits" banner despite showing credits left).

Sources: [Credit-based pricing plans](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/),
[How credits work](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/),
[Pro vs Free](https://www.netlify.com/pricing/pro-vs-free/).

## How the projects are set up (since 2026-11-28)

| Where | Branch | What a push costs |
| --- | --- | --- |
| **isaiahdavis.com**: isaiahdavis project, production | `master` | 15 credits per production deploy |
| **develop--isaiahdavis.netlify.app**: isaiahdavis project, branch deploy | `develop` | **free** |
| PR deploy previews | PR branches | free |

The develop site used to be a separate project (myportfolio-develop; its two test feedback
submissions were backed up and the project deleted on 2026-12-02) whose production branch was `develop`, so
every PR merge, Decap CMS publish and Dependabot merge into `develop` was a paid production
deploy. As a branch deploy of the isaiahdavis project it costs nothing, and the same
`netlify.toml` settings apply (`[context.develop]` builds Storybook; the build marks it
non-public: noindex headers, dev robots.txt, no sitemap).

Consequences of the move:

- Feedback-widget submissions from the develop site arrive in the **isaiahdavis** project's
  Forms tab.
- The develop admin signs in with the isaiahdavis project's Identity (invite-only, verified
  2026-11-28). The CMS still commits to `develop`.
- PR deploy previews now come from the isaiahdavis project. Under **Build & deploy →
  Branches and deploy contexts → Deploy Previews**, choose **Any pull request against your
  production branch / branch deploy branches** so PRs into `develop` get previews.

## What the repo does to save credits

- **Skips builds that change nothing on the site.** `[build].ignore` in `netlify.toml`
  exits early when a push touches none of the site's paths (docs, CI config, README).
  Manual redeploys of the same commit always build.
- **`[skip netlify]`** in a commit message skips that push's build entirely.
- **Dependabot** opens grouped npm updates **monthly** (GitHub Actions monthly too).
- **Auto publishing is on** (unlocked 29 November 2026): every merge to `master` goes live.
  Publishing an older deploy (a rollback) locks it again until you unlock it.

## Working rules

1. **`develop` is free now; `master` is not.** Merge to `develop` as often as you like.
2. **Release deliberately.** Merge `develop` → `master` only for a release (about twice a
   month leaves plenty of headroom). Test-and-rollback is fine: rollbacks are free.
3. **Check Usage & billing before a release**, given the reported credit glitches.
4. **Watch bandwidth on the live site.** Each GB served costs 20 credits; keep images
   optimised (WebP) and pages light.

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Environments, pull requests and releases](release-process.md)

[Documentation home](../README.md) · [Commands](../commands.md)

<!-- docs-map:end -->
