#!/usr/bin/env node
// @ts-check
/**
 * Public contracts of the built site, as one sorted, stable JSON document.
 *
 *   node scripts/contracts.js [--dir public] [--write]
 *   node scripts/contracts.js --build [--write]
 *
 * A contract is something visitors, search engines or analytics rely on: the routes, the
 * redirects, the sitemap, robots.txt, each page's canonical URL, indexing rule and structured
 * data types, the analytics event names, and the consent hooks. The snapshot lives in
 * tests/contracts/public-contracts.json; tests/contracts/contracts.test.js fails when the
 * built site no longer matches it. A deliberate change is accepted by re-running with
 * --write and committing the new snapshot, so every contract change is visible in review.
 *
 * --dir reads an existing production build (CI uses public/ after `npm run build:prod`).
 * --build makes a clean production build of HEAD in a temporary git worktree first. Use it
 * locally: a working folder's public/ can hold leftovers from development builds.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { listFiles } = require('./build-diff');

const ROOT = path.resolve(__dirname, '..');
const SNAPSHOT = path.join(ROOT, 'tests', 'contracts', 'public-contracts.json');
const ROUTE_FILES = /\.(html|xml|txt|json)$|^_redirects$|^_headers$/;

/**
 * Value of an attribute in a (possibly minified, unquoted) tag.
 * @param {string} tag
 * @param {string} name
 */
function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : undefined;
}

/**
 * Every @type in a JSON-LD value, including nested objects and @graph.
 * @param {unknown} node
 * @param {Set<string>} out
 */
function collectTypes(node, out) {
  if (Array.isArray(node)) node.forEach(n => collectTypes(n, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === '@type') [v].flat().forEach(t => typeof t === 'string' && out.add(t));
      else collectTypes(v, out);
    }
  }
}

/** @param {string} url */
function pathOf(url) {
  try {
    return new URL(url, 'https://isaiahdavis.com').pathname;
  } catch {
    return url;
  }
}

/**
 * Contracts of one HTML page.
 * @param {string} html
 */
function pageContract(html) {
  const tags = html.match(/<(link|meta|script)\b[^>]*>/gi) || [];
  let canonical = null;
  let robots = null;
  for (const tag of tags) {
    if (/^<link/i.test(tag) && attr(tag, 'rel') === 'canonical') canonical = pathOf(attr(tag, 'href') || '');
    if (/^<meta/i.test(tag) && attr(tag, 'name') === 'robots') robots = attr(tag, 'content') || '';
  }
  const types = new Set();
  const ldRe = /<script\b[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(ldRe)) {
    try {
      collectTypes(JSON.parse(m[1]), types);
    } catch {
      types.add('!invalid-json-ld');
    }
  }
  const events = new Set();
  for (const m of html.matchAll(/\sdata-(?:page-)?event=(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi))
    events.add(m[1] ?? m[2] ?? m[3]);
  return {
    canonical,
    robots,
    jsonLd: [...types].sort(),
    events: [...events].sort(),
    consentUi: /data-consent-action=/.test(html)
  };
}

/**
 * Event names sent from JavaScript source with a literal name.
 */
function sourceEvents() {
  const file = path.join(ROOT, 'themes/myPortfolio/assets/js/analytics-events.js');
  const src = fs.readFileSync(file, 'utf8');
  return [...new Set([...src.matchAll(/track\('([a-z_]+)'/g)].map(m => m[1]))].sort();
}

/**
 * Consent hooks other scripts rely on, checked in source.
 */
function consentHooks() {
  const writer = fs.readFileSync(path.join(ROOT, 'themes/myPortfolio/layouts/partials/foot/js.html'), 'utf8');
  const reader = fs.readFileSync(path.join(ROOT, 'themes/myPortfolio/assets/js/analytics-events.js'), 'utf8');
  return {
    writerSetsAttribute: writer.includes("setAttribute('data-consent-analytics'"),
    writerDispatchesEvent: writer.includes("'site:consent-updated'"),
    readerChecksAttribute: reader.includes("getAttribute('data-consent-analytics') === 'granted'"),
    readerListensForEvent: reader.includes("'site:consent-updated'")
  };
}

/**
 * Build the whole contracts document from a built site folder.
 * @param {string} dir
 */
function extract(dir) {
  const files = listFiles(dir);
  /** @type {Record<string, ReturnType<typeof pageContract>>} */
  const pages = {};
  for (const f of files.filter(f => f.endsWith('.html'))) {
    pages['/' + f.replace(/(^|\/)index\.html$/, '$1')] = pageContract(fs.readFileSync(path.join(dir, f), 'utf8'));
  }
  /** @param {string} f */
  const read = f => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : '');
  const sitemap = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => pathOf(m[1])).sort();
  const redirects = read('_redirects')
    .split(/\r?\n/)
    .map(l => l.trim().replace(/\s+/g, ' '))
    .filter(l => l && !l.startsWith('#'))
    .sort();
  return {
    routes: files.filter(f => ROUTE_FILES.test(f) && !f.startsWith('admin/')).map(f => '/' + f),
    redirects,
    sitemap,
    robots: read('robots.txt').trim().split(/\r?\n/),
    pages,
    analytics: { sourceEvents: sourceEvents(), pageEvents: [...new Set(Object.values(pages).flatMap(p => p.events))].sort() },
    consentHooks: consentHooks()
  };
}

/** Clean production build of HEAD, as the release pipeline runs Hugo. */
function buildHead() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'contracts-'));
  const tree = path.join(tmp, 'src');
  const out = path.join(tmp, 'public');
  execFileSync('git', ['worktree', 'add', '--detach', '--quiet', tree, 'HEAD'], { cwd: ROOT });
  try {
    execFileSync('hugo', ['--gc', '--minify', '--quiet', '--config', 'hugo.toml,config.production.toml', '-d', out], {
      cwd: tree,
      stdio: ['ignore', 'ignore', 'inherit']
    });
    // Same post-build step as scripts/build-pipeline.js for the production context.
    fs.copyFileSync(path.join(tree, 'static', 'robots-prod.txt'), path.join(out, 'robots.txt'));
    return { dir: out, cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }), tree };
  } catch (err) {
    execFileSync('git', ['worktree', 'remove', '--force', tree], { cwd: ROOT });
    fs.rmSync(tmp, { recursive: true, force: true });
    throw err;
  }
}

/**
 * Contracts of a built folder, or of a fresh clean build when dir is undefined.
 * @param {string | undefined} dir
 */
function current(dir) {
  if (dir) return extract(path.resolve(dir));
  const b = buildHead();
  try {
    return extract(b.dir);
  } finally {
    execFileSync('git', ['worktree', 'remove', '--force', b.tree], { cwd: ROOT });
    b.cleanup();
  }
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const dirIdx = argv.indexOf('--dir');
  const dir = argv.includes('--build') ? undefined : dirIdx === -1 ? 'public' : argv[dirIdx + 1];
  const doc = current(dir);
  const json = JSON.stringify(doc, null, 2) + '\n';
  if (argv.includes('--write')) {
    fs.mkdirSync(path.dirname(SNAPSHOT), { recursive: true });
    fs.writeFileSync(SNAPSHOT, json);
    process.stdout.write(`Wrote ${path.relative(ROOT, SNAPSHOT)} (${doc.routes.length} routes).\n`);
  } else process.stdout.write(json);
}

module.exports = { extract, pageContract, current, SNAPSHOT };
