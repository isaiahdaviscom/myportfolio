// @ts-check
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { findRaw, compare } = require('../../scripts/token-lint');

test('finds hex and functional colours with their lines', () => {
  const css =
    '.a { color: #fff; }\n.b { background: rgba(0, 0, 0, 0.5); border-color: hsl(210 40% 50%); }';
  assert.deepEqual(
    findRaw(css).map(h => [h.line, h.value]),
    [
      [1, '#fff'],
      [2, 'rgba(0,'],
      [2, 'hsl(210']
    ]
  );
});

test('ignores tokens, comments and colour functions built from tokens', () => {
  const css =
    '/* was #123456 */\n.a { color: var(--color-ink); background: rgb(var(--rgb-ink) / 0.4); }';
  assert.deepEqual(findRaw(css), []);
});

test('ignores id selectors and url fragments that are not colours', () => {
  assert.deepEqual(findRaw('#main-content { margin: 0; }\n.a { mask: url(#mask-1); }'), []);
});

test('a file may improve but never get worse; a new file starts at zero', () => {
  const { worse, better } = compare(
    { 'a.css': 3, 'b.css': 1, 'new.css': 2 },
    { 'a.css': 5, 'b.css': 1 }
  );
  assert.deepEqual(worse, [{ file: 'new.css', baseline: 0, now: 2 }]);
  assert.deepEqual(better, [{ file: 'a.css', baseline: 5, now: 3 }]);
});
