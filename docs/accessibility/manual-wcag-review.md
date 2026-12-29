# Manual WCAG 2.2 AA review

Automated checks (Lighthouse, axe, pa11y, Playwright) catch only part of WCAG. This
is the manual pass that has to happen before the site can say anything stronger than
"tested with automated tools". Record results in the tables; fix findings in their own
pull requests and link them here.

**Status:** in progress. Keyboard, visual, motion and structural checks done on
28 November 2026 (production build, Edge, light theme, scripted with Playwright plus
inspection); 4 findings fixed. Screen-reader listening (NVDA) still to do.
**Target:** WCAG 2.2 level AA. **Wording until it's done:** "tested", never "compliant"
or "conformant".

## Scope

| Page        | URL                                            | Why                                                              |
| ----------- | ---------------------------------------------- | ---------------------------------------------------------------- |
| Home        | `/`                                            | First impression; hero, stats, services, blog cards              |
| Work        | `/portfolio/`                                  | Card grid, filters                                               |
| Case study  | `/portfolio/sandc/`                            | Longest template: jump links, Figma embed, More Work             |
| Engineering | `/engineering/`                                | Data tables                                                      |
| Résumé      | `/resume/`                                     | Print button, print output                                       |
| Contact     | `/contact/`                                    | Form, validation, success state                                  |
| Writing     | `/posts/accessibility-is-a-design-constraint/` | Long-form article                                                |
| Global      | header, mobile menu, search, theme toggle, cookie banner, footer | On every page                                  |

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

Pass, Fail (with a finding), Fixed (failed, then fixed in this review), or **NVDA**
(structure verified; needs a screen-reader listen to confirm what is announced).

### Keyboard and focus

| #   | Check                                                                                    | WCAG                | Result | Notes                                                                                                                         |
| --- | ---------------------------------------------------------------------------------------- | ------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
| K1  | Every interactive element is reachable with Tab and works with Enter/Space               | 2.1.1               | Pass   | Full Tab walk on all seven pages (78 stops each); menu, search, form and print button operated by keyboard                    |
| K2  | No keyboard trap: search, mobile menu, Figma embed, cookie banner, dialogs               | 2.1.2               | Pass   | Menu and search close with Esc. **Open the Figma embed and Tab out of it once by hand** (third-party iframe)                  |
| K3  | Focus order follows the visual order                                                     | 2.4.3               | Pass   | No backward jumps in the Tab walk                                                                                             |
| K4  | Focus is always visible                                                                  | 2.4.7               | Pass   | Every Tab stop has an outline; the collapsed search field expands when focused                                                |
| K5  | A focused element is never hidden behind the sticky header, cookie banner or dev toolbar | 2.4.11 (new in 2.2) | Pass   | No focused element covered by a fixed or sticky layer                                                                         |
| K6  | Skip link moves focus to the main content                                                | 2.4.1               | Pass   | First Tab stop on every page; also a Playwright test                                                                          |
| K7  | Esc closes search, the mobile menu and any popup, and focus returns to the trigger       | 2.1.1, 2.4.3        | Fixed  | F2: search Esc dropped focus on the page body                                                                                 |

### Screen reader

| #   | Check                                                                                       | WCAG                       | Result        | Notes                                                                                                    |
| --- | ------------------------------------------------------------------------------------------- | -------------------------- | ------------- | -------------------------------------------------------------------------------------------------------- |
| S1  | Page title and one `h1` per page; heading levels don't skip                                 | 2.4.2, 1.3.1               | Pass          | One visible `h1` per page, no skipped levels, every page titled                                          |
| S2  | Landmarks: header, nav, main, footer announced; nav regions have distinct names             | 1.3.1                      | Fixed / NVDA  | F1 (second `main` on case studies), F4 (duplicate nav names and ids)                                     |
| S3  | Links make sense out of context (no bare "Read more" without context)                       | 2.4.4                      | Pass          | "View All" and jump link "More" reworded to "View all work" and "More posts"                             |
| S4  | Images: meaningful ones described; decorative ones silent                                   | 1.1.1                      | Pass / NVDA   | Every image has `alt`; whether each description is right needs a human read                              |
| S5  | Current page announced in the menu (`aria-current`)                                         | 1.3.1                      | Pass          | `aria-current="page"` on the current menu item                                                           |
| S6  | Contact form: labels read, required fields announced, errors announced and linked to fields | 1.3.1, 3.3.1, 3.3.2, 4.1.3 | NVDA          | `aria-invalid`, `aria-describedby` and a status region are in place (Playwright test)                    |
| S7  | Search results count announced as you type                                                  | 4.1.3                      | NVDA          | Live region updates ("12 results found.")                                                                |
| S8  | Tables on /engineering/ read with headers                                                   | 1.3.1                      | Pass / NVDA   | `th` with `scope` on every table                                                                         |
| S9  | Mobile menu and search announce expanded/collapsed                                          | 4.1.2                      | Pass / NVDA   | `aria-expanded` toggles correctly on both                                                                |

### Visual

| #   | Check                                                                         | WCAG               | Result | Notes                                                                                                                 |
| --- | ----------------------------------------------------------------------------- | ------------------ | ------ | --------------------------------------------------------------------------------------------------------------------- |
| V1  | 200% zoom: nothing cut off or overlapping                                     | 1.4.4              | Pass   | 640 CSS px on all seven pages: no horizontal scrolling                                                                |
| V2  | 400% zoom (320 px): one column, no horizontal scrolling except tables         | 1.4.10             | Pass   | No page-level horizontal scroll; jump-link bars scroll within themselves                                              |
| V3  | Text spacing override: no clipped or overlapping text                         | 1.4.12             | Pass   | Long post titles truncate in the breadcrumb; the full title is the `h1` just below                                    |
| V4  | Contrast in light and dark themes, including hover, focus and disabled states | 1.4.3, 1.4.11      | Pass   | Lighthouse contrast 100 in both themes after the Phase 3 fixes; hover states spot-checked, not exhaustively           |
| V5  | Windows contrast theme: controls and focus still visible                      | 1.4.11             | Pass   | Forced-colors emulation: every focus indicator is an outline, which contrast themes keep                              |
| V6  | Information is not conveyed by color alone (availability badge, chips)        | 1.4.1              | Pass   | Availability and chips carry text                                                                                     |
| V7  | Touch targets at least 24 × 24 px or spaced (mobile menu, chips, footer links) | 2.5.8 (new in 2.2) | Pass   | Undersized targets (footer links, breadcrumbs, chips) all meet the spacing exception                                  |

### Motion, timing and input

| #   | Check                                                                                         | WCAG                                           | Result | Notes                                                                                     |
| --- | --------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------ | ----------------------------------------------------------------------------------------- |
| M1  | With reduced motion on, animations stop or reduce (hero dial, stories ring, page transitions) | 2.3.3 (AAA, but promised by the design system) | Pass   | Nothing animates with reduced motion on                                                   |
| M2  | Nothing moves automatically for more than 5 s without a pause control                         | 2.2.2                                          | Fixed  | F3: hero dial and two status dots moved forever; the post progress bar moves only on scroll |
| M3  | No function needs dragging or a complex gesture                                               | 2.5.7 (new in 2.2)                             | Pass   | Stories panel: tap zones and arrow keys as well as swipe                                  |
| M4  | Help (contact link) is in the same place on every page                                        | 3.2.6 (new in 2.2)                             | Pass   | Contact in the header and footer on every page                                            |
| M5  | The form never asks for the same information twice                                            | 3.3.7 (new in 2.2)                             | Pass   | One form, no repeated fields                                                              |

## Findings

| ID  | Page        | Check  | Problem                                                                                                                          | Severity | Fix                     |
| --- | ----------- | ------ | -------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------- |
| F1  | Case studies | S2    | A second `<main id="main-content">` inside the page's `<main>`: two main landmarks and a duplicate skip-link target               | Medium   | Fixed (this review's PR) |
| F2  | All         | K7     | Esc in search moved focus to the page body; keyboard users lost their place                                                      | Medium   | Fixed (this review's PR) |
| F3  | Home, contact, about | M2 | Hero dial and availability dots animated forever with no pause; now the dial turns for 4.8 s and the dots pulse twice | Medium   | Fixed (this review's PR) |
| F4  | All         | S2     | Desktop and mobile menus shared `id="main"`; header and footer social navs were both "Social links"                              | Low      | Fixed (this review's PR) |

## Still to do (needs you)

1. **NVDA pass** on the rows marked NVDA: listen to headings and landmarks, the menu,
   search results, the contact form errors, the Engineering tables and image descriptions.
2. **Figma embed (K2):** open it on a case study and Tab out of it.
3. Record anything found in Findings; then update `/engineering/`.

## When it's done

1. Every row has a result; every Fail has a merged fix or a written exception.
2. Update `/engineering/` (Accessibility and Known limitations) with the date and scope.
3. Keep the wording: "Reviewed manually against WCAG 2.2 AA on <date> (scope: …)".

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Deterministic gates](../development/deterministic-gates.md)

[Documentation home](../README.md) · [Commands](../commands.md)

<!-- docs-map:end -->
