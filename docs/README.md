# Documentation home

Everything written down about this project, in one place. Each guide links to related guides and back
to this page.

**Looking for a command?** Go to the [command catalog](commands.md).

## Find it by task

| I want to… | Read |
|---|---|
| Run the site on my computer | [Getting started](getting-started/README.md) |
| Look up a command | [Commands](commands.md) |
| Write or edit a post | [CMS usage](content-management/cms-usage-guide.md) and the [shortcode reference](../themes/myPortfolio/layouts/shortcodes/REFERENCE_SHORTCODES.md) |
| Change how something looks | [CSS architecture](development/css-architecture.md) and [Storybook](../stories/README.md) |
| Get a change onto the live site | [Making a change](deployment/release-process.md#8-making-a-change), then [releasing](deployment/release-process.md#9-releasing-to-production) |
| Undo a release | [Rolling back](deployment/release-process.md#12-rolling-back) |
| Understand a failed check | [Checks](deployment/release-process.md#7-checks) and [deterministic gates](development/deterministic-gates.md) |
| Fix a deploy problem | [Troubleshooting](deployment/release-process.md#16-troubleshooting) |
| See what changed, and when | [Changelog](../CHANGELOG.md) |

## All documents

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

### Start here

- [Commands](commands.md): every command, what it does and when to use it
- [Getting started](getting-started/README.md): how the project is laid out and how to run it
- [Project tool setup](getting-started/cli-setup.md): using `node cli.js`, and the shorter `pf`
- [Chrome DevTools setup](getting-started/devtools-setup.md): editing styles live from the browser
- [Project README](../README.md): the front page on GitHub
- [Changelog](../CHANGELOG.md): what each release changed

### Releasing and hosting

- [Environments, pull requests and releases](deployment/release-process.md): how a change reaches the live site, and how to undo one
- [Deployment overview](deployment/README.md): which deployment guide to read
- [Netlify credits](deployment/netlify-credits.md): what each deploy costs
- [Build cleaning](deployment/build-optimization.md): when to clean before a build
- [Versioning](development/versioning.md): where the version lives and how to raise it
- [Search protection](development/seo-protection.md): how test sites stay out of Google

### Design and code

- [Development overview](development/README.md): which development guide to read
- [CSS architecture](development/css-architecture.md): how the styles are organized
- [CSS optimization](development/css-optimization.md): keeping the style files small
- [Unused CSS](development/unused-css-analysis.md): finding classes nothing uses
- [Storybook](../stories/README.md): the component library
- [Grid and card specification](../styleguide.md): a plain-text prompt for the grid and card styles
- [Theme](../themes/myPortfolio/README.md): what lives in the theme folder

### Quality checks

- [Deterministic gates](development/deterministic-gates.md): color, address, page-change and screenshot checks
- [Manual accessibility review](accessibility/manual-wcag-review.md): the checks a person has to do
- [CI/CD overview](ci-cd/README.md): which automation guide to read
- [Automation status](ci-cd/implementation-status.md): what runs on every pull request
- [Security policy](../SECURITY.md): how to report a problem

### Content and data

- [Content overview](content-management/README.md): which content guide to read
- [CMS usage](content-management/cms-usage-guide.md): writing and editing in the browser
- [CMS setup](content-management/cms-implementation.md): how the editor is wired in
- [Shortcode reference](../themes/myPortfolio/layouts/shortcodes/REFERENCE_SHORTCODES.md): folds, questions and demos for posts
- [Site feedback](development/feedback-pull.md): downloading notes left with the Feedback button
- [Studio intake script](../integrations/google-apps-script/README.md): how form entries reach Google Workspace

### Project and community

- [Project overview](project-management/README.md): where history and lessons are kept
- [Lessons learned](project-management/knowledge-base.md): what building this taught
- [Project journal](project-management/journal.md): early history, before the changelog
- [Community overview](community/README.md): contributing and conduct
- [Contributing](community/contributing.md): how to suggest or send a change
- [Code of conduct](community/code-of-conduct.md): how people are expected to behave

### Instructions for AI assistants

Read by coding assistants, and useful as short summaries of the project's rules.

- [Project guidelines](../.github/copilot-instructions.md): the rules that apply everywhere
- [Content rules](../.github/instructions/content.instructions.md): editing pages and posts
- [CSS rules](../.github/instructions/css.instructions.md): editing styles
- [Template rules](../.github/instructions/hugo-templates.instructions.md): editing Hugo templates
- [JavaScript rules](../.github/instructions/javascript.instructions.md): editing scripts
- [Skill: editorial design](../.github/skills/editorial-portfolio/SKILL.md): the site's visual direction
- [Skill: accessibility](../.github/skills/frontend-accessibility/SKILL.md): accessible components
- [Skill: Hugo development](../.github/skills/hugo-site-development/SKILL.md): building features
- [Skill: build verification](../.github/skills/site-build-verification/SKILL.md): proving a build works
- [Skill: writing skills](../.github/skills/skill-authoring/SKILL.md): adding another skill
- [Skill: usage reporting](../.github/skills/usage-reporting/SKILL.md): reporting assistant usage
- [Skill: Apple-style interaction](../.claude/skills/apple-ux-design/SKILL.md): motion and gesture guidance

### Older material

Kept for history. The commands and settings in these may no longer exist.

- [First Netlify deploy](deployment/netlify-quick-start.md): replaced by the release guide
- [GitHub and Netlify setup](deployment/github-integration.md): replaced by the release guide
- [Multi-environment strategy](deployment/multi-environment.md): replaced by the release guide
- [Advanced testing ideas](ci-cd/advanced-features.md): proposals, not all built
- [Future automation ideas](ci-cd/future-enhancements.md): proposals, not all built
- [Archived setup proposals](archive/setup-proposals/README.md): plans that were replaced or never built
- [Proposal: blue-green deploys](archive/setup-proposals/blue-green-setup.md): not built
- [Proposal: Lighthouse](archive/setup-proposals/lighthouse-setup.md): built differently
- [Proposal: Percy screenshots](archive/setup-proposals/percy-setup.md): Playwright is used instead
- [Proposal: Playwright](archive/setup-proposals/playwright-setup.md): built differently
- [Proposal: visitor speed tracking](archive/setup-proposals/rum-setup.md): not built

<!-- docs-map:end -->

## Keep it healthy

1. Add a new guide to [`docs-map.json`](docs-map.json) with a one-line summary and its related guides.
2. Add a new command to the [catalog](commands.md).
3. Run `npm run docs:build`. It writes the links and reports anything broken or missing.

The unit tests run the same check, so a pull request can't break a link or leave out a command.
