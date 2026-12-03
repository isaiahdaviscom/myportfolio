/**
 * scripts/sync-services.js: pricing matrix CSV → data/services.json (MCMP v2 6B).
 * Run: npm run test:unit
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseCSV,
  build,
  money,
  slug,
  readGroupPillars
} = require('../../scripts/sync-services.js');

const HEADER =
  'Service Group,Service Name,Basic Package,"Basic \nPackage Pricing",Standard Package,"Standard \nPackage Pricing",Premium Package,"Premium \nPackage Pricing",Subscription';
const csv = rows => [HEADER, ...rows].join('\n') + '\n';
const PILLARS = { 'Web Design': 'web-development' };

test('parses quoted fields with commas, quotes and line breaks', () => {
  const rows = parseCSV('a,"b, c","d ""e""","f\ng"\n1,2,3,4\n');
  assert.deepEqual(rows, [
    ['a', 'b, c', 'd "e"', 'f\ng'],
    ['1', '2', '3', '4']
  ]);
});

test('reads money cells', () => {
  assert.equal(money(' $ 1,500.00 '), 1500);
  assert.equal(money(' $ -   '), null);
  assert.equal(money(''), null);
});

test('builds groups, services and package inclusions without prices', () => {
  const { data, prices } = build(
    csv([
      'Web Design,,,,,,,,',
      'Web Design,Basic Website,Basic SEO optimization, $ 800.00 ,Basic SEO optimization," $ 1,500.00 ",Advanced SEO optimization," $ 2,500.00 ",Optional care plan: $75/month',
      'Web Design,Basic Website,Up to 5 pages, $ -   ,Up to 10 pages, $ -   ,Up to 15 pages, $ -   ,'
    ]),
    PILLARS
  );
  const svc = data.groups[0].services[0];
  assert.equal(data.groups[0].pillar, 'web-development');
  assert.equal(svc.id, 'web-design--basic-website');
  assert.deepEqual(svc.tiers, ['basic', 'standard', 'premium']);
  assert.deepEqual(svc.packages.standard, ['Basic SEO optimization', 'Up to 10 pages']);
  // prices and subscriptions stay private
  assert.doesNotMatch(JSON.stringify(data), /\$|800|1500|care plan/);
  assert.deepEqual(prices['web-design--basic-website'], {
    basic: 800,
    standard: 1500,
    premium: 2500
  });
});

test('refuses to publish anything that looks like a price', () => {
  assert.throws(
    () => build(csv(['Web Design,Basic Website,Hosting $20 a month, $ 800.00 ,,,,,']), PILLARS),
    /Refusing to write/
  );
});

test('flags duplicates, missing pillars and missing prices', () => {
  const { warnings } = build(
    csv([
      'Photography,Event Photos,Up to 4 hours coverage, $ -   ,,,,,',
      'Photography,Event Photos,Up to 4 hours coverage, $ -   ,,,,,'
    ]),
    PILLARS
  );
  const all = warnings.join('\n');
  assert.match(all, /repeats "Up to 4 hours coverage"/);
  assert.match(all, /Group "Photography" has no pillar/);
  assert.match(all, /has no price row/);
});

test('reads the price-free Website tab', () => {
  const { data, prices, warnings } = build(
    'Service Group,Service Name,Basic Package,Standard Package,Premium Package\n' +
      'Web Design,Basic Website,Up to 5 pages,Up to 10 pages,Up to 15 pages\n',
    PILLARS
  );
  assert.deepEqual(data.groups[0].services[0].packages.premium, ['Up to 15 pages']);
  assert.deepEqual(prices, {});
  assert.equal(warnings.filter(w => /price/.test(w)).length, 0);
});

test('stops when a required column is missing', () => {
  assert.throws(
    () => build('Service Group,Service Name\nA,B\n', PILLARS),
    /missing the "Basic Package" column/
  );
});

test('slugs and pillar mapping', () => {
  assert.equal(slug('UX / UI Design'), 'ux-ui-design');
  assert.equal(slug('Training & Support'), 'training-and-support');
  const map = readGroupPillars(
    "studio:\n  name: 'X'\n  service_groups:\n    'UX / UI Design': 'brand-design'\n    'Consultation': 'all'\nfeatures:\n"
  );
  assert.deepEqual(map, { 'UX / UI Design': 'brand-design', Consultation: 'all' });
});
