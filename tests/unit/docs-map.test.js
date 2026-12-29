// @ts-check
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { anchors, links, place, sections, check } = require('../../scripts/docs-map');

const root = path.resolve(__dirname, '../..');
const map = {
  hub: 'docs/README.md',
  commands: 'docs/commands.md',
  scan: 'git',
  groups: [
    {
      title: 'Guides',
      docs: [
        { path: 'docs/commands.md', title: 'Commands', about: 'all of them' },
        { path: 'docs/a/one.md', title: 'One', about: 'first', related: ['docs/two.md'] },
        { path: 'docs/two.md', title: 'Two', about: 'second' }
      ]
    }
  ]
};

test('headings become the anchors GitHub uses', () => {
  const text =
    '## 7. Checks\n## Checks\n## Checks\n### 6.2 Release (`develop` → `master`)\n```\n# not a heading\n```\n';
  assert.deepEqual(
    [...anchors(text)],
    ['7-checks', 'checks', 'checks-1', '62-release-develop--master']
  );
});

test('only local links outside code are followed', () => {
  const text =
    '[a](b.md#c) [w](https://x.y) [m](mailto:a@b.c) `[no](no.md)`\n```\n[no](no.md)\n```\n';
  assert.deepEqual(links(text), ['b.md#c']);
});

test('a related guide links back, with paths that work from each folder', () => {
  const out = sections(map);
  assert.match(out.get('docs/a/one.md') ?? '', /\[Two\]\(\.\.\/two\.md\)/);
  assert.match(out.get('docs/two.md') ?? '', /\[One\]\(a\/one\.md\)/);
  assert.match(out.get('docs/README.md') ?? '', /\[One\]\(a\/one\.md\): first/);
});

test('writing the section twice changes nothing, and keeps the text around it', () => {
  const section = sections(map).get('docs/two.md') ?? '';
  const once = place('# Two\n\nHello\n', section);
  assert.equal(place(once, section), once);
  assert.ok(once.startsWith('# Two\n\nHello\n'));
});

test('the documentation has no broken links, lost pages or missing commands', () => {
  assert.deepEqual(check(root, require('../../docs/docs-map.json')), []);
});

test('a guide kept in a layouts folder is reported, because Hugo would run it', () => {
  const file = 'themes/x/layouts/shortcodes/README.md';
  const doc = { path: file, title: 'X', about: 'x' };
  const bad = { ...map, exclude: ['docs'], groups: [{ title: 'G', docs: [doc] }] };
  assert.ok(check(root, bad).some(p => p.startsWith(file) && p.includes('layouts/')));
});
