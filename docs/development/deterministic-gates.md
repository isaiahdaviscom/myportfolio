# Deterministic gates

Three checks that give the same answer for the same change. Run them before asking anyone, person or
agent, to review.

## Design-token lint

Colours belong in `src/css/theme/tokens.css` and are used through `var(--…)`.
`scripts/token-lint.js` counts raw colours (hex, and `rgb()`/`hsl()` with literal numbers) in every
other file under `src/css/`. The counts are frozen in `tests/contracts/token-baseline.json`: a file
may go down, never up, and a new file starts at zero.

| Command | What it does |
| --- | --- |
| `npm run lint:tokens` | Fails if any file gained a raw colour (CI: Quality Gates) |
| `node scripts/token-lint.js --list` | Every raw colour with file and line |
| `node scripts/token-lint.js --update` | Locks in a lower count after you replace colours with tokens |

`theme/tokens.css` and `utilities/chroma.css` (Hugo's syntax-highlighting palette) are exempt.

## Public contract snapshot

`scripts/contracts.js` extracts what visitors, search engines and analytics rely on from a
production build:

- routes, redirects, sitemap and `robots.txt`;
- for each page: its canonical URL, robots rule, JSON-LD types and analytics events;
- the consent hooks between the cookie script and `analytics-events.js`.

`tests/contracts/contracts.test.js` compares that with `tests/contracts/public-contracts.json`, and
also fails if a private or development-only route (`/for/`, `/studio/`, `/social-preview/`,
`/kitchen-sink/`) appears in production.

| Command | What it does |
| --- | --- |
| `npm run test:contracts` | Clean production build of `HEAD`, then compare (commit first) |
| `npm run contracts:update` | Rewrite the snapshot after an intended change; commit it with the change |

CI runs the test against `public/` after `npm run build:prod` (E2E workflow). A snapshot change in a
pull request is the reviewer's cue to check that the contract change was meant.

## Build-output diff

`scripts/build-diff.js` builds two git refs with Hugo, each from a clean temporary worktree, and
lists the built files that differ. It ignores build-time stamps (`?v=…`, the `cache-bust` meta tag),
so an unchanged page compares equal.

| Command | What it does |
| --- | --- |
| `npm run build:diff` | `origin/develop` → `HEAD` |
| `node scripts/build-diff.js --ref <base> --head <ref>` | Any two refs |

On pull requests the E2E workflow writes the diff to the job summary. It is a report, not a gate:
it shows the blast radius of a change. A release bump changes every page because the footer shows
the version.
