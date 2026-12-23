// @ts-check
/**
 * Articles: every post says its level and reader; new posts also carry the parts that
 * make them approachable and checkable. Run: npm run test:unit
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const ROOT = path.join(__dirname, '../..');
const read = (/** @type {string} */ p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** Posts dated from here on need the full structure; older ones get it when refreshed. */
const FULL_STRUCTURE_FROM = new Date('2026-12-22T00:00:00Z');

/** @type {{levels: {id: string}[], audiences: {id: string}[]}} */
const labels = /** @type {any} */ (yaml.load(read('data/article_levels.yaml')));
const ids = (/** @type {{id: string}[]} */ list) => list.map(x => x.id);

const posts = fs
  .readdirSync(path.join(ROOT, 'content/posts'))
  .filter(f => f.endsWith('.md') && f !== '_index.md')
  .map(file => {
    const [, front, body] =
      /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(read(`content/posts/${file}`)) || [];
    return { file, body, meta: /** @type {any} */ (yaml.load(front)) };
  });

test('every post has a known level and audience', () => {
  assert.ok(posts.length > 0);
  for (const { file, meta } of posts) {
    assert.ok(ids(labels.levels).includes(meta.level), `${file}: level "${meta.level}"`);
    assert.ok(meta.audience?.length, `${file}: no audience`);
    for (const a of meta.audience) assert.ok(ids(labels.audiences).includes(a), `${file}: ${a}`);
  }
});

test('new published posts have a plain summary, sources, a question and a next step', () => {
  for (const { file, meta, body } of posts) {
    if (meta.draft || new Date(meta.date) < FULL_STRUCTURE_FROM) continue;
    assert.ok(meta.plain?.trim(), `${file}: "plain" is empty`);
    assert.ok(
      meta.sources?.length && meta.sources.every((/** @type {any} */ s) => s.title && s.url),
      `${file}: needs at least one source with a title and url`
    );
    assert.ok(meta.next?.label && meta.next?.url, `${file}: "next" is empty`);
    assert.match(body, /\{\{< check /, `${file}: no check-yourself question`);
    assert.doesNotMatch(body, /<!--/, `${file}: template notes left in`);
  }
});

test('folded parts use the form that survives production', () => {
  for (const { file, body } of posts)
    assert.doesNotMatch(body, /\{\{% *(check|deeper)/, `${file}: use {{< … >}}, not {{% … %}}`);
});

test('the CMS offers the same levels and audiences', () => {
  /** @type {any} */
  const cms = yaml.load(read('static/admin/config.yml'));
  const { fields } = cms.collections.find((/** @type {any} */ c) => c.name === 'posts');
  for (const [name, list] of [
    ['level', labels.levels],
    ['audience', labels.audiences]
  ]) {
    const field = fields.find((/** @type {any} */ f) => f.name === name);
    assert.deepEqual(
      field.options.map((/** @type {any} */ o) => o.value),
      ids(/** @type {any} */ (list))
    );
  }
});
