// @ts-check
/**
 * Visual regression: full-page screenshots of key pages, compared with committed baselines.
 *
 * Baselines are Linux renders (CI), stored next to this file in visual.spec.js-snapshots/.
 * Other platforms render fonts differently, so these tests skip unless they run on Linux
 * (set VISUAL=1 to force them). Runs in the desktop project only; widths are set per test.
 *
 * To accept an intended visual change: add the `update-visual` label to the pull request.
 * The E2E workflow then re-renders every baseline and uploads them as the `visual-baselines`
 * artifact; commit those files with the change. See docs/development/deterministic-gates.md.
 *
 * Kept deterministic: animations off, reduced motion, fonts loaded, lazy images loaded,
 * scroll-reveal content shown, cookie banner declined, résumé durations and the footer banner
 * (which follows the build clock) pinned, and the footer's version badge and year masked
 * (they change on every release and every January).
 */
const { test, expect } = require('@playwright/test');

const PAGES = [
  { name: 'home', path: '/' },
  { name: 'portfolio', path: '/portfolio/' },
  { name: 'case-study', path: '/portfolio/sandc/' },
  { name: 'engineering', path: '/engineering/' },
  { name: 'about', path: '/about/' },
  { name: 'resume', path: '/resume/' },
  { name: 'contact', path: '/contact/' },
  { name: 'posts', path: '/posts/' },
  { name: 'post', path: '/posts/accessibility-is-a-design-constraint/' },
  { name: 'not-found', path: '/404.html' }
];

const WIDTHS = [375, 1280];
/** Also checked at tablet width and in dark mode (each baseline is about 0.6 MB, so few). */
const EXTRA = new Set(['home']);

test.skip(process.platform !== 'linux' && !process.env.VISUAL, 'Baselines are Linux renders (CI).');

/**
 * Load a page in a stable state for a screenshot.
 * @param {import('@playwright/test').Page} page
 * @param {string} path
 */
async function settle(page, path) {
  await page.goto(path, { waitUntil: 'networkidle' });
  const decline = page.locator('[data-cookie-banner] button').first();
  if (await decline.isVisible().catch(() => false)) await decline.click();
  await page.evaluate(async () => {
    document
      .querySelectorAll('img[loading="lazy"]')
      .forEach(img => img.setAttribute('loading', 'eager'));
    document.querySelectorAll('[data-reveal]').forEach(el => el.classList.add('is-visible'));
    // Résumé durations ("5 yrs 7 mos") are computed from the build date; pin them so the
    // baseline doesn't drift every month. The date ranges themselves stay checked.
    document.querySelectorAll('.print-cv__dates').forEach(el => {
      const [range] = (el.textContent || '').split(' · ');
      el.textContent = `${range} · 9 yrs 9 mos`;
    });
    // The footer banner depends on the build clock (business hours, server time): pin the
    // out-of-hours wording so a build at 10:00 and one at 20:00 render the same.
    const eyebrow = document.querySelector('.site-footer__cta-eyebrow');
    const heading = document.querySelector('.site-footer__cta-heading');
    if (eyebrow) eyebrow.textContent = 'Heads down on projects';
    if (heading) heading.textContent = 'Not taking new work right now — stay in touch.';
    // Wait for every image to load or fail, at most 5 s each.
    await Promise.all(
      [...document.images].map(img =>
        img.complete
          ? null
          : new Promise(done => {
              img.addEventListener('load', done, { once: true });
              img.addEventListener('error', done, { once: true });
              setTimeout(done, 5000);
            })
      )
    );
    await document.fonts.ready;
    // Start from the top, so sticky header and jump links sit where a visitor first sees
    // them (a focus or anchor scroll would otherwise bake them in mid-page).
    window.scrollTo({ top: 0, behavior: 'instant' });
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}

/** @param {import('@playwright/test').Page} page */
const masks = page => [page.locator('.version-badge'), page.locator('#footer-year')];

test.describe('visual', () => {
  test.skip(({ isMobile }) => isMobile, 'Widths are set per test; desktop project only.');
  test.use({ reducedMotion: 'reduce' });

  for (const p of PAGES) {
    const widths = EXTRA.has(p.name) ? [375, 768, 1280] : WIDTHS;
    for (const width of widths) {
      test(`${p.name} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await settle(page, p.path);
        await expect(page).toHaveScreenshot(`${p.name}-${width}.png`, {
          fullPage: true,
          animations: 'disabled',
          mask: masks(page),
          maxDiffPixelRatio: 0.002,
          // Long pages take a while to capture twice and compare.
          timeout: 20_000
        });
      });
    }
    if (EXTRA.has(p.name)) {
      test(`${p.name} at 1280px, dark`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
        await page.setViewportSize({ width: 1280, height: 900 });
        await settle(page, p.path);
        await expect(page).toHaveScreenshot(`${p.name}-1280-dark.png`, {
          fullPage: true,
          animations: 'disabled',
          mask: masks(page),
          maxDiffPixelRatio: 0.002,
          // Long pages take a while to capture twice and compare.
          timeout: 20_000
        });
      });
    }
  }
});
