# Manual WCAG 2.2 AA review

Automated checks (Lighthouse, axe, pa11y, Playwright) catch only part of WCAG. This
is the manual pass that has to happen before the site can say anything stronger than
"tested with automated tools". Record results in the tables; fix findings in their own
pull requests and link them here.

**Status:** not started. **Target:** WCAG 2.2 level AA. **Wording until it's done:**
"tested", never "compliant" or "conformant".

## Scope

| Page | URL | Why |
| --- | --- | --- |
| Home | `/` | First impression; hero, stats, services, blog cards |
| Work | `/portfolio/` | Card grid, filters |
| Case study | `/portfolio/sandc/` | Longest template: jump links, Figma embed, More Work |
| Engineering | `/engineering/` | Data tables |
| Résumé | `/resume/` | Print button, print output |
| Contact | `/contact/` | Form, validation, success state |
| Writing | `/posts/accessibility-is-a-design-constraint/` | Long-form article |
| Global | header, mobile menu, search, theme toggle, cookie banner, footer | On every page |

Test against the develop site (`develop--isaiahdavis.netlify.app`) or a local
production build, in both light and dark themes.

## Setup (Windows)

- **Screen reader:** NVDA (free) with Chrome or Edge; spot-check with Windows Narrator.
- **Keyboard only:** unplug or ignore the mouse for the keyboard section.
- **Zoom:** browser zoom 200% and 400%; window 1280 px wide (400% ≈ 320 CSS px).
- **Reduced motion:** Settings → Accessibility → Visual effects → Animation effects off.
- **Contrast themes:** Settings → Accessibility → Contrast themes (for example "Night sky").
- **Text spacing:** a bookmarklet or extension that applies the WCAG 1.4.12 spacing values.

## Checks

Mark each row Pass, Fail (with a note and an issue/PR link) or N/A.

### Keyboard and focus

| # | Check | WCAG | Result | Notes |
| --- | --- | --- | --- | --- |
| K1 | Every interactive element is reachable with Tab and works with Enter/Space | 2.1.1 |  |  |
| K2 | No keyboard trap: search, mobile menu, Figma embed, cookie banner, dialogs | 2.1.2 |  |  |
| K3 | Focus order follows the visual order | 2.4.3 |  |  |
| K4 | Focus is always visible | 2.4.7 |  |  |
| K5 | A focused element is never hidden behind the sticky header, cookie banner or dev toolbar | 2.4.11 (new in 2.2) |  |  |
| K6 | Skip link moves focus to the main content | 2.4.1 |  |  |
| K7 | Esc closes search, the mobile menu and any popup, and focus returns to the trigger | 2.1.1, 2.4.3 |  |  |

### Screen reader

| # | Check | WCAG | Result | Notes |
| --- | --- | --- | --- | --- |
| S1 | Page title and one `h1` per page; heading levels don't skip | 2.4.2, 1.3.1 |  |  |
| S2 | Landmarks: header, nav, main, footer announced; nav regions have distinct names | 1.3.1 |  |  |
| S3 | Links make sense out of context (no bare "Read more" without context) | 2.4.4 |  |  |
| S4 | Images: meaningful ones described; decorative ones silent | 1.1.1 |  |  |
| S5 | Current page announced in the menu (`aria-current`) | 1.3.1 |  |  |
| S6 | Contact form: labels read, required fields announced, errors announced and linked to fields | 1.3.1, 3.3.1, 3.3.2, 4.1.3 |  |  |
| S7 | Search results count announced as you type | 4.1.3 |  |  |
| S8 | Tables on /engineering/ read with headers | 1.3.1 |  |  |
| S9 | Mobile menu and search announce expanded/collapsed | 4.1.2 |  |  |

### Visual

| # | Check | WCAG | Result | Notes |
| --- | --- | --- | --- | --- |
| V1 | 200% zoom: nothing cut off or overlapping | 1.4.4 |  |  |
| V2 | 400% zoom (320 px): one column, no horizontal scrolling except tables | 1.4.10 |  |  |
| V3 | Text spacing override: no clipped or overlapping text | 1.4.12 |  |  |
| V4 | Contrast in light and dark themes, including hover, focus and disabled states | 1.4.3, 1.4.11 |  |  |
| V5 | Windows contrast theme: controls and focus still visible | 1.4.11 |  |  |
| V6 | Information is not conveyed by color alone (availability badge, chips) | 1.4.1 |  |  |
| V7 | Touch targets at least 24 × 24 px or spaced (mobile menu, chips, footer links) | 2.5.8 (new in 2.2) |  |  |

### Motion, timing and input

| # | Check | WCAG | Result | Notes |
| --- | --- | --- | --- | --- |
| M1 | With reduced motion on, animations stop or reduce (hero dial, stories ring, page transitions) | 2.3.3 (AAA, but promised by the design system) |  |  |
| M2 | Nothing moves automatically for more than 5 s without a pause control | 2.2.2 |  |  |
| M3 | No function needs dragging or a complex gesture | 2.5.7 (new in 2.2) |  |  |
| M4 | Help (contact link) is in the same place on every page | 3.2.6 (new in 2.2) |  |  |
| M5 | The form never asks for the same information twice | 3.3.7 (new in 2.2) |  |  |

## Findings

| ID | Page | Check | Problem | Severity | Fix (PR) |
| --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |

## When it's done

1. Every row has a result; every Fail has a merged fix or a written exception.
2. Update `/engineering/` (Accessibility and Known limitations) with the date and scope.
3. Keep the wording: "Reviewed manually against WCAG 2.2 AA on <date> (scope: …)".
