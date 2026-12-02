# Changelog

What each release of isaiahdavis.com changed. Versions follow
[semantic versioning](https://semver.org/); each one is a tag on `master`
([release process](docs/deployment/release-process.md)). Pull request numbers link the details.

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
