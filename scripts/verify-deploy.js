#!/usr/bin/env node
/**
 * Post-deploy checks for a live environment (docs/deployment/release-process.md).
 *
 *   npm run verify:production          → https://isaiahdavis.com
 *   npm run verify:develop             → https://develop--isaiahdavis.netlify.app
 *   node scripts/verify-deploy.js preview <url>   → a deploy preview
 *
 * Read-only: it requests public pages, never accepts cookies and never loads
 * Tag Manager, so it adds nothing to analytics. Exit code 1 if any check fails.
 */
const { version } = require('../package.json');

const TARGETS = {
  production: {
    base: 'https://isaiahdavis.com',
    public: true,
    gtm: 'GTM-W3VQVDR',
    checkVersion: true
  },
  develop: {
    base: 'https://develop--isaiahdavis.netlify.app',
    public: false,
    gtm: 'GTM-N3DSBF6D',
    checkVersion: false
  },
  preview: { base: '', public: false, gtm: null, checkVersion: false }
};

const [kind = 'production', url] = process.argv.slice(2);
const target = { ...TARGETS[kind] };
if (!TARGETS[kind]) {
  console.error(`Unknown target "${kind}". Use production, develop or preview <url>.`);
  process.exit(2);
}
if (url) target.base = url.replace(/\/$/, '');
if (!target.base) {
  console.error('preview needs a URL, for example https://deploy-preview-80--isaiahdavis.netlify.app');
  process.exit(2);
}

const results = [];
const check = (ok, label, detail = '') => results.push({ ok: Boolean(ok), label, detail });

async function get(path) {
  const res = await fetch(target.base + path, { redirect: 'manual' });
  return { res, text: res.status < 300 ? await res.text() : '' };
}

(async () => {
  const home = await get('/');
  check(home.res.status === 200, 'Home page loads', `HTTP ${home.res.status}`);

  const robotsHeader = home.res.headers.get('x-robots-tag') || '';
  if (target.public) {
    check(!/noindex/i.test(robotsHeader), 'Search engines may index it (no noindex header)', robotsHeader);
  } else {
    check(/noindex/i.test(robotsHeader), 'Hidden from search engines (noindex header)', robotsHeader || 'missing');
  }

  const robots = await get('/robots.txt');
  const blocksAll = /^User-agent: \*\s*\nDisallow: \/\s*$/im.test(robots.text);
  check(
    target.public ? !blocksAll : blocksAll,
    target.public ? 'robots.txt allows crawling' : 'robots.txt blocks crawling'
  );

  const sitemap = await get('/sitemap.xml');
  check(
    target.public ? sitemap.res.status === 200 : sitemap.res.status !== 200,
    target.public ? 'Sitemap published' : 'No sitemap',
    `HTTP ${sitemap.res.status}`
  );

  const toolbar = /class="fb-devbar/.test(home.text);
  check(target.public ? !toolbar : toolbar, target.public ? 'No development toolbar' : 'Development toolbar shown');

  if (target.checkVersion) {
    const shown = (home.text.match(/\b\d+\.\d+\.\d+\b(?=[^<]*<\/(?:span|abbr|code))/g) || []).includes(version);
    check(shown || home.text.includes(version), `Footer shows version ${version} (package.json)`);
  }

  const gtm = (home.text.match(/__SITE_GTM__=\{id:"?([A-Z0-9-]+)"?\}/) || [])[1] || null;
  if (target.gtm) check(gtm === target.gtm, `Tag Manager container is ${target.gtm}`, gtm || 'none');
  else check(gtm === null, 'No Tag Manager on previews', gtm || 'none');

  const unversioned = (home.text.match(/(?:href|src)="?\/(?:css|js)\/[^"\s>]+/g) || []).filter(
    u => !/\?v=|\.min\.[0-9a-f]{16,}\./.test(u)
  );
  check(unversioned.length === 0, 'CSS and JS addresses are versioned', unversioned.join(' '));

  if (target.public) {
    for (const path of ['/social-preview/', '/preview-studio/', '/kitchen-sink/', '/studio/', '/studio/contact/']) {
      const page = await get(path);
      check(page.res.status === 404, `Development page ${path} is not published`, `HTTP ${page.res.status}`);
    }
    const short = await get('/001');
    check(
      short.res.status === 302 && /\/portfolio\/sandc\//.test(short.res.headers.get('location') || ''),
      'Short link /001 redirects to the S&C case study',
      `${short.res.status} ${short.res.headers.get('location') || ''}`
    );
  }

  console.log(`\nverify-deploy: ${kind} · ${target.base}\n`);
  for (const r of results) console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.label}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${failed ? `${failed} check(s) failed` : 'All checks passed'}\n`);
  process.exit(failed ? 1 : 0);
})().catch(err => {
  console.error(err);
  process.exit(1);
});
