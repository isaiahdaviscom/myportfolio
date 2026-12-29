const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const templates = ['layouts', 'themes/myPortfolio/layouts'].flatMap(dir =>
  fs
    .readdirSync(path.join(root, dir), { recursive: true })
    .filter(name => String(name).endsWith('.html'))
    .map(name => path.join(root, dir, String(name)))
);

test('optional post fields have a fallback before "first" or "last", which stop the build on empty', () => {
  assert.ok(templates.length > 0);
  const unsafe = templates.flatMap(file =>
    fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .map((line, i) => ({ line, at: `${path.relative(root, file)}:${i + 1}` }))
      .filter(({ line }) => /\b(first|last) \d+ [.$][\w.]*Params\./.test(line))
      .map(({ at }) => at)
  );
  assert.deepEqual(unsafe, []);
});
