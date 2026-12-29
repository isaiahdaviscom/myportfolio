# Commands

Every command in this project, what it does, and when to use it. Run them from the project folder.

- **In a hurry?** Use [the ten you'll use most](#the-ten-youll-use-most).
- **Looking for a guide, not a command?** Start at the [documentation home](README.md).
- **⚠️** marks a command that deletes, publishes or stops something.

## The ten you'll use most

| I want to… | Command |
|---|---|
| Work on the site, with live reload | `node cli.js serve` |
| Start a blog post | `node cli.js new post my-title` |
| Start a case study | `node cli.js new project my-project` |
| Build exactly what goes live | `npm run build:prod` |
| Look at that build | `npm run serve`, then open `localhost:8080` |
| Check code style | `npm run lint` |
| Fix formatting | `npm run format` |
| Run the browser tests | `npm run test:e2e` (after `npm run build:prod`) |
| Check the live site after a release | `npm run verify:production` |
| Check the documentation | `npm run docs:check` |

## Recipes

### Make a change

```powershell
git switch develop
git pull
git switch -c fix/short-description
```

Edit, then run the [checks before you push](#checks-before-you-push). Stage files by name, not with
`git add .`, so a private file can't slip in:

```powershell
git add path/to/file
git commit
git push -u origin fix/short-description
gh pr create --base develop
```

Branch names, reviews and merging: [release process](deployment/release-process.md#8-making-a-change).

### Checks before you push

```powershell
npm run lint
npm run format:check
npm run typecheck
npm run test:unit
npm run build:prod
npm run test:contracts
npm run test:e2e
```

The contract and browser tests read the finished build, so `npm run build:prod` has to come first.

### Release to the live site

1. `node cli.js version bump patch` (or `minor`, `major`) on `develop`, then add a [changelog](../CHANGELOG.md) entry.
2. `npm run verify:develop`
3. `gh pr create --base master --head develop --template release.md`
4. Merge when every check passes. This publishes the site and costs 15 [Netlify credits](deployment/netlify-credits.md).
5. `npm run verify:production`, then tag the release.

Full steps: [releasing to production](deployment/release-process.md#9-releasing-to-production). If something
breaks: [rolling back](deployment/release-process.md#12-rolling-back).

### Something looks wrong

| Symptom | Try |
|---|---|
| Old styles or pages keep showing | `npm run clean:cache`, then build again |
| The build behaves oddly | `npm run clean:deep`, then `npm run build:prod` |
| Styles are right locally but wrong in the production build | `npm run build:prod`. Only the full pipeline makes `styles.min.css` |
| A contract test fails after a planned change | `npm run contracts:update`, then review the changed snapshot |
| Screenshots differ after a planned change | Add the `update-visual` label to the pull request ([how](development/deterministic-gates.md#visual-regression)) |
| "Port already in use" | Close the other server, or see [helper scripts](#helper-scripts) |

## Everyday work

| Command | What it does | Good to know |
|---|---|---|
| `node cli.js serve` | Site and styles together, rebuilt as you edit | `localhost:1313`. The easiest way to work |
| `npm run dev:full` | The same, plus the local editor | Adds the CMS proxy |
| `npm run dev:cms` | Site and editor, saving to your own files | For writing. No sign-in |
| `npm run dev:cms:shared` | Site and editor, saving to GitHub | Saving opens a public draft pull request ([how](content-management/cms-usage-guide.md#shared-content)) |
| `npm run hugo` | Site only, drafts included | |
| `npm run watch` | Rebuilds styles when CSS changes | Run beside `npm run hugo` |
| `npm run start` | Styles, then site | On Windows the site waits for the first part, which never ends. Use `node cli.js serve` |
| `npm run dev:netlify` | Site through Netlify's local server | Needs the Netlify CLI |
| `npm run cms:local` | Local editor's helper server | Edits save to your files |
| `npm run cms:admin` | Opens the local editor in your browser | The site must be running |
| `npm run workflow:full` | Site, styles and Storybook | |
| `npm run workflow:design` | Styles and Storybook | For components |

Guides: [getting started](getting-started/README.md), [CMS usage](content-management/cms-usage-guide.md),
[Storybook](../stories/README.md).

## Build and preview

| Command | What it does | Good to know |
|---|---|---|
| `npm run build:prod` | The full production build, into `public/` | What Netlify runs for the live site |
| `npm run build:dev` | Development build, drafts included | What the develop site uses |
| `npm run build` | The pipeline in its default mode | Development, unless `NODE_ENV` says otherwise |
| `npm run build:all` | CSS, then JavaScript, then Hugo | Simpler; skips the pipeline's extra steps |
| `npm run build:css` | Styles only, into `styles.css` | Doesn't make the production file |
| `npm run build:js` | JavaScript only | |
| `npm run build:hugo` | Pages only | |
| `npm run serve` | Shows the last build | `localhost:8080` |
| `npm run serve:prod` | Production build, then shows it | |
| `npm run storybook` | Component library | `localhost:6006` |
| `npm run storybook:build` | Builds Storybook to a folder | |
| `npm run storybook:serve` | Builds it, then shows it | `localhost:6007` |

Guide: [build optimization](deployment/build-optimization.md).

## Checks and tests

| Command | What it checks | Good to know |
|---|---|---|
| `npm run lint` | Styles, color tokens, JavaScript and Markdown | Runs the next four |
| `npm run lint:css` | CSS rules, including type sizes | |
| `npm run lint:tokens` | No new raw colors outside the token file | `-- --list` shows them, `-- --update` lowers the limit |
| `npm run lint:js` | JavaScript problems | |
| `npm run lint:md` | Markdown structure | |
| `npm run format:check` | Formatting, without changing files | |
| `npm run format` | Fixes formatting | Changes files |
| `npm run typecheck` | Types in the JavaScript | |
| `npm run test:unit` | Small, fast tests | |
| `npm run test:contracts` | Addresses, redirects and search data are unchanged | Needs `npm run build:prod` first |
| `npm run contracts:update` | Accepts a planned change to those | Rewrites the snapshot: review it |
| `npm run test:e2e` | The site in a real browser | Needs `npm run build:prod` first |
| `npm run build:diff` | Which built pages your commits change | Commit first; compares with `origin/develop` |
| `npm run lighthouse` | Speed, accessibility and SEO scores | Downloads its tool on first use |
| `npm run test:security` | Known problems in dependencies | |
| `npm run test:performance` | File sizes against limits | Builds first |
| `npm run docs:check` | Documentation links, and that this page is complete | |
| `npm run docs:build` | Rewrites the link sections in the docs | Run after editing the [map](docs-map.json) |
| `npm run test` | Lint, formatting and a build | Doesn't run the unit, contract or browser tests |

Useful options:

```powershell
npx playwright test --project=mobile
npx playwright test -g "footer"
npx playwright show-report
```

Guides: [deterministic gates](development/deterministic-gates.md),
[checks on pull requests](deployment/release-process.md#7-checks),
[manual accessibility review](accessibility/manual-wcag-review.md).

## Release and deploy

| Command | What it does | Good to know |
|---|---|---|
| `npm run verify:develop` | Checks the develop site | Read-only |
| `npm run verify:production` | Checks the live site | Read-only |
| `node scripts/verify-deploy.js preview <url>` | Checks a pull request's preview | Read-only |
| `node cli.js version` | Shows the version | |
| `node cli.js version bump patch` | Raises the version (`patch`, `minor` or `major`) | See [versioning](development/versioning.md) |
| `node cli.js version sync` | Copies the version into `hugo.toml` | |
| `npm run netlify:status` | Netlify site status | Needs the Netlify CLI |
| `npm run migrate` | Production build, no publishing | A dry run |
| ⚠️ `npm run migrate:deploy` | **Publishes your working copy to the live site** | Skips review, checks and tagging. Use a release pull request instead |
| `npm run deploy` | Only builds | Despite the name, it publishes nothing |

## Clean up

| Command | What it removes | Get it back with |
|---|---|---|
| `npm run clean` or `npm run clean:light` | Built CSS and JavaScript | Any build |
| `npm run clean:cache` | Caches and CSS reports | Any build |
| `npm run clean:deep` | All of `public/`, caches, built files | `npm run build:prod` |
| ⚠️ `npm run clean:nuclear` | All that, plus `node_modules` **and `package-lock.json`** | `git restore package-lock.json`, then `npm ci` |

## CSS tools

| Command | What it does | Good to know |
|---|---|---|
| `npm run css:audit` | Runs the analysis and the unused-class search | Start here |
| `npm run css:analyze` | Which classes the templates use | |
| `npm run css:report` | The same as `css:analyze` | |
| `npm run css:optimize` | Builds the styles, then analyzes them | |
| `npm run css:unused` | Classes nothing seems to use | Can be wrong about classes added by JavaScript |
| `npm run css:cleanup` | Shows what a cleanup would remove | A dry run |
| ⚠️ `npm run css:cleanup:actual` | Removes those classes from the CSS files | Keeps a backup copy. Run the browser tests after |

Guides: [CSS architecture](development/css-architecture.md),
[CSS optimization](development/css-optimization.md),
[unused CSS](development/unused-css-analysis.md).

## Data and feedback

| Command | What it does | Good to know |
|---|---|---|
| `npm run feedback:pull` | Downloads notes left with the Feedback button | Needs a Netlify token ([setup](development/feedback-pull.md)) |
| `npm run sync:services -- <csv file or address>` | Updates the services list from the spreadsheet | Never copies prices. Also runs on GitHub every Monday |

## The project tool: `node cli.js`

Shortcuts for the commands above. After `npm link`, the shorter `pf` works too.

| Command | What it does |
|---|---|
| `node cli.js help` | Lists everything |
| `node cli.js status` | Project and build overview |
| `node cli.js serve` | Site and styles. Add `--cms`, `--storybook` or `--no-css` |
| `node cli.js new post <name>` | New post, as a draft |
| `node cli.js new project <name>` | New case study |
| `node cli.js build --prod` | Production build |
| `node cli.js cms --open` | Local editor, opened in the browser |
| `node cli.js sitemap` | Preview of the sitemap |
| `node cli.js open` | Opens the local site |
| `node cli.js css audit` | CSS tools: `audit`, `analyze`, `report`, `unused`, `optimize`, `cleanup` |
| `node cli.js clean cache` | Clean up: `light`, `cache`, `deep`, ⚠️ `nuclear` |
| `node cli.js netlify status` | Netlify site status |
| ⚠️ `node cli.js migrate --deploy` | Publishes to the live site, like `migrate:deploy` |

Also there, and the same as their npm versions: `dev`, `prod` (or `production`), `watch`, `lint`, `format`,
`storybook` (or `story`), `storybook:build` (or `story:build`), `storybook:serve` (or `story:serve`),
`design`, `dev:cms`, `audit` and `perf`.

## Helper scripts

Rarely needed; most run behind the commands above.

| Script | What it does |
|---|---|
| ⚠️ `scripts/clear-cache.ps1` | Stops every running Hugo, then deletes Hugo's cache and `public/`. `-StartServer` starts it again |
| ⚠️ `scripts/port-manager.ps1` | Shows what uses the development ports, and can stop it |
| `scripts/start-devtools.ps1`, `scripts/start-devtools.sh` | Starts the site and Chrome's developer tools ([guide](getting-started/devtools-setup.md)) |
| `scripts/css-optimizer.js` | Older one-off CSS optimizer. The build pipeline replaces it |
| `scripts/concurrent.js` | Runs several commands at once |
| `scripts/serve.js` | The small web server behind `serve`: `node scripts/serve.js <folder> <port>` |
| `scripts/cms-shared.js` | What `npm run dev:cms:shared` runs |
| `scripts/build-pipeline.js`, `scripts/migrate-to-prod.js`, `scripts/clean-command.js` | Behind `build`, `migrate` and `clean` |
| `scripts/css-analyzer.js`, `scripts/css-cleanup.js`, `scripts/unused-css-detector.js` | Behind the CSS tools |
| `scripts/token-lint.js`, `scripts/contracts.js`, `scripts/build-diff.js`, `scripts/performance-test.js` | Behind the checks |
| `scripts/version-sync.js`, `scripts/verify-deploy.js` | Behind the release commands |
| `scripts/feedback-pull.js`, `scripts/sync-services.js`, `scripts/docs-map.js` | Behind `feedback:pull`, `sync:services` and the `docs:` commands |

## Git and GitHub

| I want to… | Command |
|---|---|
| See what changed | `git status`, then `git diff` |
| See recent work | `git log --oneline -10` |
| Unstage a file, keeping the edits | `git restore --staged <file>` |
| ⚠️ Throw away edits to a file | `git restore <file>` |
| List open pull requests | `gh pr list` |
| Watch a pull request's checks | `gh pr checks <number> --watch` |
| Open a pull request in the browser | `gh pr view <number> --web` |
| Re-render the comparison screenshots | `gh pr edit <number> --add-label update-visual` |
| See why a check failed | `gh run view <run id> --log-failed` |

## Local addresses

| Address | What's there |
|---|---|
| `localhost:1313` | The site while you work |
| `localhost:1313/admin/` | Local editor |
| `localhost:1313/social-preview/` | Instagram preview tool |
| `localhost:6006` | Storybook |
| `localhost:8080` | The last build, with `npm run serve` |

## Shortcodes for posts

Use these inside Markdown. Details: [shortcode reference](content-management/shortcodes.md).

| Shortcode | What readers see |
|---|---|
| `contrast-demo` | Two color pickers and a live readability score |
| `deeper` | Technical detail, folded away |
| `check` | A question with a hidden answer |
| `storybook-link` | A card linking to a component |

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Getting started](getting-started/README.md)

[Documentation home](README.md)

<!-- docs-map:end -->
