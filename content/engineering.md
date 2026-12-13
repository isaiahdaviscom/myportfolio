---
title: "Engineering"
heading: "How this site is built and checked"
description: "The architecture, quality gates, tests and release process behind this portfolio. Every statement links to the code or the CI run that shows it."
url: "/engineering/"
type: "engineering"
date: 2026-11-28
lastmod: 2026-11-28
limitations:
  - "**Manual accessibility review not finished.** Keyboard, visual and motion checks are done; the screen-reader pass is not ([review notes](https://github.com/isaiahdaviscom/myportfolio/blob/develop/docs/accessibility/manual-wcag-review.md)). Until it is, this site says *tested*, not *compliant*."
  - "**Largest Contentful Paint is slow on simulated mobile** (see the lab results). Image sizing and loading on the home and portfolio pages are the next performance work."
  - "**Type checking is not strict yet.** `tsc` checks the JavaScript with `strict: false`; inline scripts inside Hugo templates are not type-checked or linted."
  - "**Lab data only.** There is no field data (Core Web Vitals from real visitors) yet."
---

This portfolio is also a working sample. It is a static Hugo site with no runtime JavaScript framework, a token-driven design system, and automated checks on every pull request. The source is public: [github.com/isaiahdaviscom/myportfolio](https://github.com/isaiahdaviscom/myportfolio).

## Architecture

| Layer | What it is |
| --- | --- |
| Content | Markdown with front matter; facts reused across pages live in [`data/`](https://github.com/isaiahdaviscom/myportfolio/tree/develop/data), such as the résumé |
| Templates | Hugo partials, one per component ([`themes/myPortfolio/layouts/partials`](https://github.com/isaiahdaviscom/myportfolio/tree/develop/themes/myPortfolio/layouts/partials)) |
| Styles | Tailwind CSS v4 and PostCSS over design tokens ([`tokens.css`](https://github.com/isaiahdaviscom/myportfolio/blob/develop/src/css/theme/tokens.css)); PurgeCSS for production |
| Scripts | Vanilla JavaScript bundled by esbuild; no runtime dependencies ([`package.json`](https://github.com/isaiahdaviscom/myportfolio/blob/develop/package.json)) |
| Components | Documented in Storybook ([`stories/`](https://github.com/isaiahdaviscom/myportfolio/tree/develop/stories)) |
| Build | One pipeline for every environment ([`build-pipeline.js`](https://github.com/isaiahdaviscom/myportfolio/blob/develop/scripts/build-pipeline.js)) |
| Hosting | Netlify: production, a free branch deploy for `develop`, and a preview per pull request ([`netlify.toml`](https://github.com/isaiahdaviscom/myportfolio/blob/develop/netlify.toml)) |

Only a production build in Netlify's production context is public. Every other build writes a `noindex` header, swaps in a restrictive `robots.txt` and drops the sitemap, so previews never reach search results.

## Quality gates

Every pull request runs these checks, and changes are merged once they pass. (The branch has no protection rule yet, so this is practice rather than an enforced setting.)

| Check | Tool | Fails when | Source |
| --- | --- | --- | --- |
| Formatting | Prettier | any file is unformatted | [quality-gates.yml](https://github.com/isaiahdaviscom/myportfolio/blob/develop/.github/workflows/quality-gates.yml) |
| CSS and JavaScript lint | Stylelint, ESLint | a lint error | [quality-gates.yml](https://github.com/isaiahdaviscom/myportfolio/blob/develop/.github/workflows/quality-gates.yml) |
| Type check | TypeScript (`checkJs`, JSDoc) | a type error | [tsconfig.json](https://github.com/isaiahdaviscom/myportfolio/blob/develop/tsconfig.json) |
| Builds | Hugo, both environments | either build fails | [build-test.yml](https://github.com/isaiahdaviscom/myportfolio/blob/develop/.github/workflows/build-test.yml) |
| Bundle budget | shell | CSS over 100 KB gzipped, JS over 50 KB, or a bundle missing | [quality-gates.yml](https://github.com/isaiahdaviscom/myportfolio/blob/develop/.github/workflows/quality-gates.yml) |
| Accessibility | axe, pa11y (home page) | a violation | [quality-gates.yml](https://github.com/isaiahdaviscom/myportfolio/blob/develop/.github/workflows/quality-gates.yml) |
| Smoke tests | Playwright, desktop and mobile | a key page, navigation, keyboard path, form or print check fails | [smoke.spec.js](https://github.com/isaiahdaviscom/myportfolio/blob/develop/tests/e2e/smoke.spec.js) |
| Lab budgets | Lighthouse CI | accessibility under 95, best practices or SEO under 90, CLS over 0.1, performance under 70 | [lighthouserc.cjs](https://github.com/isaiahdaviscom/myportfolio/blob/develop/lighthouserc.cjs) |
| Code scanning | CodeQL | a new alert | [codeql-analysis.yml](https://github.com/isaiahdaviscom/myportfolio/blob/develop/.github/workflows/codeql-analysis.yml) |
| Dependencies | npm audit | reports moderate or higher advisories; does not fail the run | [quality-gates.yml](https://github.com/isaiahdaviscom/myportfolio/blob/develop/.github/workflows/quality-gates.yml) |

The Playwright and Lighthouse reports are saved with each CI run.

## Accessibility

- **Automated:** Lighthouse accessibility runs on five pages and axe and pa11y on the home page for every pull request, and Playwright checks the skip link, visible focus and accessible form errors.
- **Found and fixed by these checks:** white text on the light dark-mode accent (3.2:1, now 5.2:1 through a dedicated token), low-contrast footer text, a hidden mobile menu that was still in the Tab order, and invalid ARIA roles on cards.
- **Manual review in progress:** keyboard, zoom, text spacing, contrast themes, motion and target-size checks are done and four issues were fixed (a duplicate main landmark, focus lost after closing search, endless decorative animation, duplicate navigation names). The screen-reader pass is still to do ([review notes](https://github.com/isaiahdaviscom/myportfolio/blob/develop/docs/accessibility/manual-wcag-review.md)).

## Security and privacy

- **Headers:** a Content Security Policy, HSTS, frame and referrer policies ([`netlify.toml`](https://github.com/isaiahdaviscom/myportfolio/blob/develop/netlify.toml)).
- **Dependencies:** Dependabot opens monthly updates; `npm audit --audit-level=high` is kept at zero. When Lighthouse CI's own dependency tree carried high-severity advisories, it was run through `npx` at a pinned version instead of being added to the project.
- **CMS:** Decap CMS is pinned to a version with a Subresource Integrity hash, and sign-up is invite-only.
- **Analytics** load only after consent.

## Content integrity

Every number on this site needs a source and a method before it is published. Claims are tracked in a private register, and a local pre-push check blocks any push that would publish a claim the register has retired. Figures that couldn't be verified were removed rather than softened.

## Release process

1. A branch per change, then a pull request with all the checks above.
2. Merging to `develop` updates the development site, a free Netlify branch deploy with a feedback tool for reviewers.
3. A release pull request from `develop` to `master` publishes production. Production deploys are rationed on Netlify's free plan ([deployment notes](https://github.com/isaiahdaviscom/myportfolio/blob/develop/docs/deployment/netlify-credits.md)).

## Decisions

- **Hugo and vanilla JavaScript, not a framework.** The site is content with a few interactions. Static HTML with small scripts loads fast, has no runtime dependencies to patch, and anyone who knows HTML, CSS and JavaScript can maintain it.
- **Tests run against the production build.** Playwright and Lighthouse check what visitors get, not a development server.
- **Type checking without TypeScript source.** JSDoc and `checkJs` add type safety without changing the stack or the build.
- **One markup for the résumé.** The printable résumé and the [résumé page](/resume/) render from the same template, so they can't drift apart.

## More on GitHub

Smaller personal projects from 2022, each public:

- **React design system:** components documented in Storybook (MDX), with Chromatic visual-review CI that I set up ([source](https://github.com/isaiahdaviscom/design-system), [live Storybook](https://isaiahdaviscom.github.io/design-system/)).
- **Google Apps Script automation in TypeScript,** deployed by a GitHub Actions pipeline ([source](https://github.com/isaiahdaviscom/Google-App-Script)).
- **A spreadsheet UI in TypeScript** with an HTML canvas grid, built from my own mockup; unfinished ([source](https://github.com/isaiahdaviscom/Google-Sheets)).
