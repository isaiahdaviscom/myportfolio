// @ts-check
/**
 * Smoke tests for the production build: the pages a recruiter or hiring manager
 * opens first, the paths a keyboard user takes, and the behaviour that must not
 * regress (navigation, contact form validation, search, résumé print).
 */
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const PAGES = [
  { path: '/', h1: /Isaiah/ },
  { path: '/portfolio/', h1: /./ },
  { path: '/portfolio/sandc/', h1: /S&C Electric Company/ },
  { path: '/engineering/', h1: /How this site is built/ },
  { path: '/posts/', h1: /./ },
  { path: '/about/', h1: /./ },
  { path: '/resume/', h1: /Isaiah Davis/ },
  { path: '/contact/', h1: /./ }
];

/** Collect console errors and failed same-origin requests for one page. */
function watchForErrors(page) {
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', err => errors.push(`pageerror: ${err.message}`));
  page.on('response', res => {
    const url = new URL(res.url());
    if (url.hostname === '127.0.0.1' && res.status() >= 400)
      errors.push(`${res.status()} ${url.pathname}`);
  });
  return errors;
}

/** Dismiss the cookie banner if it is showing, so it never covers controls. */
async function dismissCookies(page) {
  const decline = page.locator('.cookie-consent button, [data-cookie-banner] button').first();
  if (await decline.isVisible().catch(() => false)) await decline.click();
}

test('home page shows three featured case studies, without availability wording', async ({
  page
}) => {
  await page.goto('/');
  const cards = page.locator('.home-work .home-work-card');
  await expect(cards).toHaveCount(3);
  await expect(page.locator('.home-work-card__img')).toHaveCount(3);
  await expect(page.locator('.home-work-card--cta')).toHaveCount(0);
  for (const href of await cards.evaluateAll(as => as.map(a => a.getAttribute('href'))))
    expect(href).toMatch(/^\/portfolio\//);
});

test.describe('pages', () => {
  for (const { path, h1 } of PAGES) {
    test(`${path} loads cleanly`, async ({ page }) => {
      const errors = watchForErrors(page);
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1').first()).toHaveText(h1);
      await expect(page).toHaveTitle(/Isaiah Davis/);
      // Production never shows the development toolbar or feedback widget.
      await expect(page.locator('.fb-devbar')).toHaveCount(0);
      await page.waitForLoadState('networkidle');
      expect(errors).toEqual([]);
    });
  }
});

test('the test server never serves files outside the site folder', async ({ request }) => {
  // package.json sits one level above public/, so any of these would leak it
  for (const path of [
    '/../package.json',
    '/%2e%2e/package.json',
    '/..%2fpackage.json',
    '/%2e%2e%5cpackage.json'
  ]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
  }
});

test('development-only pages are not published', async ({ page }) => {
  for (const path of [
    '/social-preview/',
    '/preview-studio/',
    '/kitchen-sink/',
    '/studio/',
    '/studio/contact/'
  ]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
  }
});

test.describe('project ids', () => {
  test('case study shows its id, search finds it, short link is generated', async ({
    page,
    request
  }) => {
    await page.goto('/portfolio/sandc/');
    await expect(page.locator('.cs-hero__eyebrow')).toContainText('IDD-001');
    const index = await (await request.get('/index.json')).json();
    expect(index.find(p => p.url === '/portfolio/sandc/').projectId).toBe('IDD-001');
    // Netlify consumes _redirects (it is never served), so check the built file
    const redirects = fs.readFileSync(path.join(__dirname, '../../public/_redirects'), 'utf8');
    expect(redirects).toMatch(
      /^\/001 {2}\/portfolio\/sandc\/\?utm_source=shortlink&utm_campaign=idd-001 {2}302$/m
    );
  });
});

test.describe('case study section menu', () => {
  for (const path of ['/portfolio/sandc/', '/portfolio/customfades/'])
    test(`${path} stays at the top when it loads`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('.jumplinks__link.is-active')).toHaveCount(1);
      await page.waitForTimeout(1000); // a smooth scroll would have moved by now
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });

  test('the current section stays visible in the menu', async ({ page }) => {
    await page.goto('/portfolio/sandc/');
    const last = page.locator('.jumplinks__link').last();
    await last.click();
    await expect(last).toHaveClass(/is-active/);
    await expect(last).toBeInViewport({ ratio: 0.9 });
  });
});

test.describe('navigation', () => {
  test('main menu lists the approved sections, with Contact as the button', async ({
    page,
    isMobile
  }) => {
    await page.goto('/');
    const nav = isMobile
      ? page.locator('#mobile-nav .inline-menu')
      : page.locator('.site-header .inline-menu').first();
    if (isMobile) await page.locator('#nav-toggle').click();
    await expect(nav.getByRole('link')).toHaveText([
      'Work',
      'Engineering',
      'Writing',
      'About',
      'Résumé',
      'Contact'
    ]);
    await expect(nav.getByRole('link', { name: 'Contact' })).toHaveClass(/inline-menu__cta/);
  });

  test('Work stays current on a case study, and only there', async ({ page }) => {
    await page.goto('/portfolio/sandc/');
    await expect(page.locator('.inline-menu a[aria-current="page"]').first()).toHaveText('Work');
    await page.goto('/posts/');
    await expect(page.locator('.inline-menu a[aria-current="page"]').first()).toHaveText('Writing');
  });

  test('a case study links on to more work', async ({ page }) => {
    await page.goto('/portfolio/sandc/');
    const cards = page.locator('#cs-related .pf-card');
    await expect(cards).toHaveCount(3);
    await expect(cards.first().locator('img')).toHaveAttribute('src', /\/images\//);
  });
});

test.describe('articles', () => {
  test('the list filters by level and reader, and says how many are left', async ({ page }) => {
    await page.goto('/posts/');
    const cards = page.locator('.blog-card');
    const total = await cards.count();
    const filter = page.getByRole('form', { name: 'Filter articles' });
    await expect(filter.getByRole('status')).toHaveText(`${total} of ${total} articles`);

    await filter.getByLabel('Level').selectOption('deep');
    const deep = await page.locator('.blog-card[data-level="deep"]').count();
    await expect(page.locator('.blog-card:visible')).toHaveCount(deep);
    await expect(filter.getByRole('status')).toHaveText(`${deep} of ${total} articles`);

    await filter.getByLabel('Level').selectOption('');
    await filter.getByLabel('For').selectOption('designers');
    const designers = await page.locator('.blog-card[data-audience~="designers"]').count();
    await expect(page.locator('.blog-card:visible')).toHaveCount(designers);
  });

  test('an article lists its own sections', async ({ page }) => {
    await page.goto('/posts/accessibility-is-a-design-constraint/');
    const links = page.locator('nav[aria-label="Blog post jump links"] a');
    for (const href of await links.evaluateAll(els => els.map(a => a.getAttribute('href') || '')))
      await expect(page.locator(`[id="${href.slice(1)}"]`), href).toHaveCount(1);
    await expect(links.filter({ hasText: 'Focus Management' })).toHaveCount(1);
  });

  test('demo and folded answers work', async ({ page }) => {
    await page.goto('/posts/accessibility-is-a-design-constraint/');
    await dismissCookies(page); // the banner can cover the question
    const demo = page.locator('[data-contrast-demo]');
    await demo.getByLabel('Text').fill('#2563eb');
    await expect(demo.locator('[data-ratio]')).toHaveText('5.17');
    await expect(demo.locator('[data-needs="4.5"]')).toHaveText('passes');

    const question = page.locator('details.fold--check').first();
    await expect(question.locator('p').first()).toBeHidden();
    await question.locator('summary').click();
    await expect(question.locator('p').first()).toBeVisible();
  });
});

test('the footer never says both open and not open to work', async ({ page }) => {
  await page.goto('/posts/');
  const text = await page.locator('footer').innerText();
  expect(/open to/i.test(text) && /not taking|heads down/i.test(text)).toBe(false);
  expect(text).toMatch(/typical response/i);
});

test('no page claims availability unless the setting says so', async ({ page }) => {
  const claim =
    /open to (new |full-time|contract|work)|available (for|now)|currently (available|accepting)/i;
  for (const path of [
    '/',
    '/about/',
    '/contact/',
    '/links/',
    '/posts/why-i-reach-for-vanilla-js-first/'
  ]) {
    await page.goto(path);
    const text = await page.locator('body').evaluate(body => {
      const copy = /** @type {HTMLElement} */ (body.cloneNode(true));
      copy.querySelectorAll('script, style').forEach(el => el.remove());
      return copy.textContent.replace(/\s+/g, ' ');
    });
    expect(text, path).not.toMatch(claim);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description, path).not.toMatch(claim);
  }
  for (const path of ['/llms.txt', '/llms-full.txt']) {
    expect(await (await page.request.get(path)).text(), path).not.toMatch(claim);
  }
});

test.describe('keyboard', () => {
  test('first Tab reaches the skip link, and it moves focus to the content', async ({
    page,
    isMobile
  }) => {
    test.skip(isMobile, 'keyboard path is a desktop check');
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.locator('a.skip-to-content');
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main-content$/);
  });

  test('focused links show a visible focus ring', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard path is a desktop check');
    await page.goto('/about/');
    await dismissCookies(page);
    const link = page.locator('.site-header .inline-menu a').first();
    await link.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    const outline = await link.evaluate(el => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
  });
});

test.describe('contact form', () => {
  test('empty submit shows accessible errors and sends nothing', async ({ page }) => {
    await page.goto('/contact/');
    await dismissCookies(page); // posts the cookie-consent event; not what we're checking
    let posted = false;
    page.on('request', req => {
      if (req.method() === 'POST' && !/form-name=cookie-consent/.test(req.postData() || ''))
        posted = true;
    });
    await page.locator('form button[type="submit"]').click();
    const name = page.locator('form [name="name"]');
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#name-error')).toBeVisible();
    await expect(page.locator('#email-error')).toBeVisible();
    expect(posted).toBe(false);
  });
});

test.describe('search', () => {
  test('finds a case study by name', async ({ page, isMobile }) => {
    test.skip(isMobile, 'header search is the desktop control');
    await page.goto('/');
    await dismissCookies(page);
    await page.locator('#header-search-btn').click();
    await page.locator('#header-search-input').fill('Custom Fades');
    await expect(page.locator('#header-search-results')).toContainText('Custom Fades');
  });
});

test.describe('résumé', () => {
  test('prints only the résumé', async ({ page }) => {
    await page.goto('/resume/');
    await expect(page.locator('[data-resume-print]')).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.resume-toolbar')).toBeHidden();
    await expect(page.locator('.site-header')).toBeHidden();
    await expect(page.locator('.print-cv--screen')).toBeVisible();
    await expect(page.locator('.print-cv--screen .print-cv__section-title')).toHaveText([
      'Summary',
      'Experience',
      /^Freelance/,
      'Core skills',
      'Certificates'
    ]);
  });

  test('case-study links point at production', async ({ page }) => {
    await page.goto('/resume/');
    const hrefs = await page
      .locator('.print-cv--screen .print-cv__link a')
      .evaluateAll(as => as.map(a => /** @type {HTMLAnchorElement} */ (a).href));
    const caseStudies = hrefs.filter(h => h.includes('/portfolio/'));
    expect(caseStudies.length).toBeGreaterThan(0);
    for (const href of caseStudies)
      expect(href).toMatch(/^https:\/\/isaiahdavis\.com\/portfolio\//);
  });
});

test.describe('analytics', () => {
  const GTM = 'https://www.googletagmanager.com/';

  /** Record Tag Manager requests and stop them leaving the machine. */
  async function watchGtm(page) {
    const urls = [];
    await page.route(`${GTM}**`, route => {
      urls.push(route.request().url());
      return route.abort();
    });
    await page.goto('/');
    return urls;
  }

  test('nothing loads when optional cookies are rejected', async ({ page }) => {
    const urls = await watchGtm(page);
    await page.locator('[data-cookie-banner] [data-consent-action="reject"]').click();
    await page.waitForLoadState('networkidle');
    expect(urls).toEqual([]);
  });

  test('accepting loads the container with a well-formed address', async ({ page }) => {
    const urls = await watchGtm(page);
    await page.locator('[data-cookie-banner] [data-consent-action="accept"]').click();
    await expect.poll(() => urls).toEqual([`${GTM}gtm.js?id=GTM-W3VQVDR`]);
  });

  test('the footer opens cookie settings; no privacy link while the notice is a draft', async ({
    page
  }) => {
    await watchGtm(page);
    await page.locator('[data-cookie-banner] [data-consent-action="reject"]').click();
    const button = page.locator('.site-footer__legal[data-consent-action="open-settings"]');
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await expect(page.locator('#cookie-panel')).toBeVisible();
    await expect(page.locator('.site-footer a[href="/privacy/"]')).toHaveCount(0);
  });

  test('a choice can be changed later, more than once', async ({ page }) => {
    await watchGtm(page);
    const settings = page.locator('.cookie-settings-fab');
    const consent = () => page.evaluate(() => document.documentElement.dataset.consentAnalytics);

    await page.locator('[data-cookie-banner] [data-consent-action="reject"]').click();
    await expect(settings).toBeVisible();

    await settings.click();
    await page.locator('[data-consent-field="analytics"]').check();
    await page.locator('[data-consent-action="save-settings"]').click();
    await expect.poll(consent).toBe('granted');
    await expect(settings).toBeVisible(); // stayed hidden until a reload before the fix

    await settings.click();
    await page.locator('#cookie-panel [data-consent-action="reject"]').click();
    await expect.poll(consent).toBe('denied');
    await expect(settings).toBeVisible();
  });

  /** Custom events in the dataLayer (Tag Manager's own entries left out). */
  const events = page =>
    page.evaluate(() =>
      (Reflect.get(window, 'dataLayer') || [])
        .filter(
          e =>
            e &&
            typeof e === 'object' &&
            !Array.isArray(e) &&
            e.event &&
            !String(e.event).startsWith('gtm.')
        )
        .map(e => ({ ...e }))
    );

  /** Click without following the link, so the page stays put for inspection. */
  const clickInPlace = (page, selector) =>
    page.evaluate(sel => {
      const el = document.querySelector(sel);
      el.addEventListener('click', e => e.preventDefault(), { once: true });
      el.click();
    }, selector);

  test('no custom events before consent or after rejecting', async ({ page }) => {
    await page.route(`${GTM}**`, route => route.abort());
    await page.goto('/portfolio/sandc/');
    await clickInPlace(page, '.inline-menu__cta');
    await page.locator('[data-cookie-banner] [data-consent-action="reject"]').click();
    await page.goto('/');
    await clickInPlace(page, '[data-cta="home-hero-work"]');
    expect(await events(page)).toEqual([]);
  });

  test('after consent, events carry categories only', async ({ page }) => {
    await page.route(`${GTM}**`, route => route.abort());
    await page.goto('/portfolio/sandc/');
    await page.locator('[data-cookie-banner] [data-consent-action="accept"]').click();
    // the page event fires as soon as the visitor accepts
    await expect
      .poll(() => events(page))
      .toContainEqual(
        expect.objectContaining({
          event: 'case_study_view',
          project: 'IDD-001',
          engagement: 'employment',
          audience_context: 'professional'
        })
      );
    await page.goto('/');
    await clickInPlace(page, '[data-cta="home-hero-work"]');
    expect(await events(page)).toContainEqual({
      event: 'cta_click',
      cta_location: 'home-hero-work',
      audience_context: 'professional'
    });
  });

  test('studio entry points stay off in production until launch', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.home-studio')).toHaveCount(0);
    await expect(page.locator('a[href="/studio/"]')).toHaveCount(0);
  });
});
