# Changelog

What each release of isaiahdavis.com changed. Versions follow
[semantic versioning](https://semver.org/); each one is a tag on `master`
([release process](docs/deployment/release-process.md)). Pull request numbers link the details.

## [1.9.0] - 2026-12-29

### Added

- The social preview tool, which stays off the live site, has an audience selector: local businesses by
  default, or employers and peers. The posts are edited in the CMS (#137).

### Changed

- Public pages show their main content sooner: smaller font files, styles sent with the page, and
  homepage card images that wait their turn. In CI, the homepage's Lighthouse performance score went
  from 82 to 99 (#138).
- The sign-in widget no longer loads on public pages. Invite and password reset links are passed on to
  the admin page (#138).
- CI fails when a page's Lighthouse performance score drops below 85, up from 70 (#138).

### Fixed

- Case study pages no longer scroll down by themselves when they load (#138).

## [1.8.1] - 2026-12-29

### Security

- Removed an unused lint plugin that pulled in a vulnerable `domutils`, and updated `semver`. Both are
  development tools; the site itself was not affected (#135).

## [1.8.0] - 2026-12-29

### Added

- A command catalog, and guides that link to each other, with a check that keeps the links working (#131).
- `npm run dev:cms:shared` edits shared content from the local site; a label on the local editor page
  says whether edits go to local files or to GitHub (#132).

### Changed

- No page says "open to work" or "available" unless the availability setting is "available". The
  About, Contact, Home and Links pages, the stories panel and the files for AI assistants are
  neutral (#133).
- The local editor uses `decap-server`, the maintained successor of the old helper. The CMS guides are
  rewritten and no longer suggest pushing to `master` (#132).

### Fixed

- A post without categories no longer stops the site from building (#132).

## [1.7.1] - 2026-12-28

### Fixed

- The footer no longer says both "Not taking new work" and "Open to work". It follows one setting, and
  mentions availability only when that setting is "available" (#129).

## [1.7.0] - 2026-12-23

### Added

- Articles state their level and who they are for; the blog list filters by both (#126).
- Articles list their own sections, and can carry a plain-words summary, a contrast demo, folded
  detail, questions, sources and a next step (#126).

### Changed

- The accessibility article is refreshed: corrected contrast ratios, a sourced figure for automated
  testing, a demo and a quiz (#127).

### Studio (not public yet)

- The inquiry function reports inquiries that were not filed and retries once on a connection error.
- Estimates give a range when the website type is not chosen and never charge package contents twice.
- Campaign tags travel from studio links to the inquiry form; nothing is stored on the device (#125).

## [1.6.4] - 2026-12-22

### Changed

- The "Page not found" page asks search engines not to list it, and no longer names itself as
  the canonical page (#119).
- The footer banner and the Links page status no longer depend on the time the site was built:
  they show "Heads down on projects" unless availability is switched on in the CMS (#123).
- Site scripts (cookie consent, menu, header) load as one cached file instead of being repeated
  in every page (#122). No visible change.

### Internal

- New checks on every pull request: design-token lint, public contract snapshot, build-output
  diff and screenshot comparison (#118); Markdown lint (#120).
- Removed 15 unused npm scripts (#121) and a duplicate breadcrumb template (#117).

## [1.6.3] - 2026-12-13

### Changed

- Custom Fades case study: told as my 2023 Next.js/React build (v1) and the 2025 Preact + Vite
  rebuild (v2), with what the first version taught me. Measured results are unchanged (#112).
- Engineering: a "More on GitHub" list of smaller personal projects: a React design system in
  Storybook, Apps Script automation in TypeScript and a TypeScript canvas spreadsheet (#112).
- About: skills now list React / Next.js and TypeScript (tsc + JSDoc) (#112).

## [1.6.2] - 2026-12-03

### Changed

- Résumé: each job and project shows its project image instead of a letter icon, on the page
  and in the printed résumé (#109).

## [1.6.1] - 2026-12-03

### Changed

- Development-only Social preview: the zoom and move sliders now move only the photo, while slide
  text and design stay in place (#106); every slide's text is editable, including photo and
  screenshot slides, and downloads include it (#107). No change for visitors.

## [1.6.0] - 2026-12-03

### Fixed

- Home page: Selected Work shows again (S&C Electric, IGA, Custom Fades). It had been empty since
  the case-study fields changed; the "Available for new work" card is no longer shown (#102).

### Added

- Footer: a Cookie settings button that opens the cookie preferences from any page (#103).
- Groundwork for the studio (hidden until launch): a three-step project builder for inquiries,
  goal-based services page and service list from the pricing sheet without prices (#100, #101),
  and an intake function that stays off until it is configured (#104).
- Content editors can choose which case studies appear on the home page ("Show on home page")
  (#102).

## [1.5.0] - 2026-12-02

### Added

- Analytics events for calls to action, moves between the portfolio and the studio, case study
  and service views, inquiries and résumé prints. They run only after a visitor accepts analytics
  cookies, and carry categories only: no names, addresses or messages (#96).
- Groundwork for the Isaiah Davis Designs studio pages, navigation item and home-page block. They
  stay off on the live site until the studio launches (#94, #96).

### Fixed

- Security: updated development tools with known vulnerabilities (cross-spawn, katex) (#97).
- Code-scanning findings: the local test server can no longer read files outside the site folder;
  the build runs without a shell; cookie clearing matches every analytics cookie pattern; the
  stories overlay and image gallery no longer insert text as HTML (#97).

### Changed

- Development tools: Stylelint 18, cssnano 9, postcss-cli 12 (#97).
- Development-only tools: the Instagram preview is now "Social preview" with studio branding, a
  campaign link builder, a grid planner and a content-mix meter (#92, #93); kitchen-sink page fixes
  (#91).

## [1.4.4] - 2026-12-01

### Fixed

- Cookie preferences: the Cookie Settings button no longer disappears after saving a choice in the
  preferences panel, so visitors can change their choice again without reloading (#88).

## [1.4.3] - 2026-11-30

### Changed

- IGA and Premier case studies no longer embed the former employers' design files (#85).

## [1.4.2] - 2026-11-30

### Changed

- S&C Electric Company case study: no embedded design files; describes the accessibility and
  consent work without stating the employer's compliance status; marketing automation described
  generally (#83).
- About page and accessibility post updated the same way (#83).

## [1.4.1] - 2026-11-30

### Added

- Release process guide with environments, pull request types, checks, hotfixes, rollback and
  verification; pull request templates; this changelog (#81).
- `npm run verify:production` and `npm run verify:develop`: read-only post-deploy checks (#81).

### Fixed

- The version tool keeps `package.json` formatted when it bumps the version.

## [1.4.0] - 2026-11-30

### Changed

- Text characters and emoji used as icons are inline SVG icons across the site, with no icon
  library (#77, #78).
- The S&C case study and About page describe the employer's platforms generically; Adobe product
  names removed from Premier and TOMS (#78, #80).

### Added

- Foundations for the Isaiah Davis Designs studio, not yet public: positioning settings,
  case-study audience fields with build checks, studio brand tokens, Storybook brand toggle (#78).
- Instagram preview (development only): profile-tile overlays and icon tabs (#77).

## [1.3.2] - 2026-11-29

### Fixed

- Analytics: the Tag Manager loader sent a malformed container ID, so no tags ran; the live site now
  uses the standard snippet, loaded only after consent (#74).

### Added

- The develop site uses its own Tag Manager container and a test Analytics property; previews load
  none (#75).

## [1.3.1] - 2026-11-29

### Fixed

- CSS and JavaScript addresses are versioned and revalidated, so returning visitors no longer keep
  stale copies (#72).
- Academic projects dated June to July 2015 (#72).

### Changed

- Instagram preview (development only): image-only cover first, then the text slide, then other
  project images (#72).

## [1.3.0] - 2026-11-29

### Added

- Project IDs (IDD-001 onwards) with short links such as isaiahdavis.com/001 (#69, #70).
- Instagram preview tool for the develop site (#68, #69).
- Fluid type scale for the site and Storybook; phone readability fixes (#66).

## [1.2.0] - 2026-11-28

### Added

- Résumé page, `/engineering/` page, and navigation Work · Writing · About · Résumé (#51, #52, #57).
- Playwright smoke tests, type checking and Lighthouse CI budgets (#54, #55, #56).
- Development toolbar with feedback capture on non-production sites (#42, #46, #50).
- Custom Fades case study (#33).

### Changed

- Portfolio claims aligned with verified experience (#33, #43, #48, #49).
- Manual WCAG 2.2 AA review and fixes (#58, #59).

### Fixed

- Non-production deploys kept out of search at build time (#29, #35).

## [1.0.0] - 2022-03-15

- First release of the site.

[1.4.3]: https://github.com/isaiahdaviscom/myportfolio/compare/v1.4.2...v1.4.3
[1.4.2]: https://github.com/isaiahdaviscom/myportfolio/compare/v1.4.1...v1.4.2
[1.4.1]: https://github.com/isaiahdaviscom/myportfolio/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/isaiahdaviscom/myportfolio/compare/v1.3.2...v1.4.0
[1.3.2]: https://github.com/isaiahdaviscom/myportfolio/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/isaiahdaviscom/myportfolio/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/isaiahdaviscom/myportfolio/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/isaiahdaviscom/myportfolio/compare/v1.0.0...v1.2.0
[1.0.0]: https://github.com/isaiahdaviscom/myportfolio/releases/tag/v1.0.0
