// @ts-check
/**
 * Public-contract snapshot test.
 *
 * Compares the built site with tests/contracts/public-contracts.json: routes, redirects,
 * sitemap, robots.txt, per-page canonical / robots / JSON-LD types / analytics events, and
 * the consent hooks. A failure means a contract changed. If the change is intended, run
 * `npm run contracts:update` and commit the new snapshot so the change shows in review.
 *
 * CONTRACTS_DIR=public (CI, after `npm run build:prod`) reads that folder. Without it the
 * test makes a clean production build of HEAD (commit first).
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { current, SNAPSHOT } = require('../../scripts/contracts');

const expected = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
const actual = current(process.env.CONTRACTS_DIR);

const hint = 'Contract changed. If intended: npm run contracts:update, then commit the snapshot.';

test('no private or development-only routes in production', () => {
  const leaked = actual.routes.filter(r =>
    /^\/(for|studio|social-preview|preview-studio|kitchen-sink)\//.test(r)
  );
  assert.deepEqual(leaked, []);
});

test('consent hooks: the writer sets and announces, the reader checks and listens', () => {
  assert.deepEqual(actual.consentHooks, {
    writerSetsAttribute: true,
    writerDispatchesEvent: true,
    readerChecksAttribute: true,
    readerListensForEvent: true
  });
});

for (const key of ['routes', 'redirects', 'sitemap', 'robots', 'analytics']) {
  test(`${key} match the snapshot`, () => {
    assert.deepEqual(actual[key], expected[key], hint);
  });
}

test('per-page canonical, robots, JSON-LD and events match the snapshot', () => {
  /** @type {string[]} */
  const diffs = [];
  const paths = new Set([...Object.keys(expected.pages), ...Object.keys(actual.pages)]);
  for (const p of [...paths].sort()) {
    const a = JSON.stringify(actual.pages[p]);
    const e = JSON.stringify(expected.pages[p]);
    if (a !== e) diffs.push(`${p}\n    expected ${e}\n    actual   ${a}`);
  }
  assert.equal(diffs.length, 0, `${hint}\n  ${diffs.join('\n  ')}`);
});
