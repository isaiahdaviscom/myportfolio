const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const load = file =>
  /** @type {any} */ (yaml.load(fs.readFileSync(path.join(__dirname, '../..', file), 'utf8')));
const { audiences } = load('data/social_audiences.yaml');
const codes = load('data/projects.yaml').map(p => `IDD-${String(p.id).padStart(3, '0')}`);

test('audience ids are unique and platforms are known', () => {
  assert.ok(audiences.length > 0);
  assert.equal(new Set(audiences.map(a => a.id)).size, audiences.length);
  for (const a of audiences) assert.match(a.platform, /^(instagram|linkedin)$/, a.id);
});

test('each audience post points at a real project, once', () => {
  for (const a of audiences) {
    const projects = (a.posts || []).map(p => p.project);
    assert.equal(new Set(projects).size, projects.length, a.id);
    for (const p of projects) assert.ok(codes.includes(p), `${a.id}: ${p}`);
  }
});

test('the CMS offers every field the file uses, so saving there loses nothing', () => {
  const cms = load('static/admin/config.yml');
  const file = cms.collections
    .find(c => c.name === 'settings')
    .files.find(f => f.name === 'social_audiences');
  /** @param {any} value @param {any[]} fields @param {string} at */
  const check = (value, fields, at) => {
    for (const [key, v] of Object.entries(value)) {
      const field = fields.find(f => f.name === key);
      assert.ok(field, `${at}.${key} has no CMS field`);
      if (field.fields && Array.isArray(v))
        v.forEach((item, i) => check(item, field.fields, `${at}.${key}[${i}]`));
    }
  };
  check({ audiences }, file.fields, 'social_audiences');
});
