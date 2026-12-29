# Setup proposals (archived)

Early planning notes for tooling, kept for history. They are not instructions for this project.

| File | Status |
| --- | --- |
| [lighthouse-setup.md](lighthouse-setup.md) | Implemented differently. Current setup: `lighthouserc.cjs` and the `lighthouse` job in `.github/workflows/quality-gates.yml`. |
| [playwright-setup.md](playwright-setup.md) | Implemented differently. Current setup: `playwright.config.js` and `tests/e2e/`. |
| [percy-setup.md](percy-setup.md) | Not adopted. |
| [blue-green-setup.md](blue-green-setup.md) | Not adopted. Releases use Netlify branch deploys ([release process](../../deployment/release-process.md)). |
| [rum-setup.md](rum-setup.md) | Not adopted. |

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Proposal: blue-green deploys](blue-green-setup.md) · [Proposal: Lighthouse](lighthouse-setup.md) · [Proposal: Percy screenshots](percy-setup.md) · [Proposal: Playwright](playwright-setup.md) · [Proposal: visitor speed tracking](rum-setup.md)

[Documentation home](../../README.md) · [Commands](../../commands.md)

<!-- docs-map:end -->
