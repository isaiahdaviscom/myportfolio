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

## How the projects are set up today

| Netlify project | Production branch | What a push costs |
| --- | --- | --- |
| **isaiahdavis** (isaiahdavis.com) | `master` | 15 credits per push to `master` |
| **myportfolio-develop** | `develop` | **15 credits per push to `develop`**, because it's that project's production branch |
| PR deploy previews | — | free |

The develop site is the expensive part: every PR merged into `develop`, every Decap CMS
publish (the CMS commits to `develop`) and every Dependabot merge is a paid production
deploy, on top of real releases.

## What the repo already does

- **Skips builds that change nothing on the site.** `[build].ignore` in `netlify.toml`
  exits early when a push touches none of the site's paths (docs, CI config, README).
  Manual redeploys of the same commit always build.
- **`[skip netlify]`** in a commit message skips that push's build entirely.
- **Dependabot** opens grouped npm updates **monthly** (GitHub Actions monthly too), so
  fewer merges.
- **Production publishing is locked** in the isaiahdavis project, so releases go live only
  when you publish them.

## Recommended working rules

1. **Batch work on `develop`.** Merge several PRs in one sitting, or merge them into an
   integration branch and merge that once. Each push to `develop` is one deploy.
2. **Use deploy previews to review**, not the develop site. Previews are free and run the
   same development build (dev toolbar, feedback, noindex).
3. **Release deliberately.** Merge `develop` → `master` only for a release (about twice a
   month leaves headroom). Test-and-rollback is fine: rollbacks are free.
4. **Keep docs-only changes cheap.** They are skipped automatically; add `[skip netlify]`
   for anything else that doesn't need a deploy.
5. **CMS edits:** the editorial workflow (draft → ready → publish) means only the final
   publish lands on `develop`. Publish several edits together.

## Bigger saving (needs a Netlify settings change)

Turn the develop site into a **free branch deploy** of the isaiahdavis project instead of
a separate project that deploys `develop` to production:

1. isaiahdavis → **Project configuration → Build & deploy → Branches and deploy contexts**
   → Branch deploys → **Let me add individual branches** → add `develop`.
   It then lives at `https://develop--isaiahdavis.netlify.app` (free, `CONTEXT=branch-deploy`).
2. In this repo, point the develop URLs at that address (`[context.develop]`
   `HUGO_BASEURL`, the Storybook URL params). The build already treats branch deploys as
   non-public (noindex headers, dev robots.txt, no sitemap).
3. In myportfolio-develop → **Build settings → Stop builds** (keep the project for its
   existing Forms submissions, or export them first).

Things to know before switching: feedback-widget submissions from the develop site would
then arrive in the **isaiahdavis** project's Forms, and the develop admin would sign in with
that project's Identity (invite-only, verified 2026-11-28).
