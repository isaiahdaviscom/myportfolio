#!/usr/bin/env node
// @ts-check
/**
 * Documentation map: links every guide to its neighbours, and proves nothing is lost.
 *
 *   node scripts/docs-map.js            write the link sections (npm run docs:build)
 *   node scripts/docs-map.js --check    report problems, change nothing (npm run docs:check)
 *   --map <file>                        another map (default: docs/docs-map.json)
 *
 * The map lists each document once with a one-line summary and its related documents. From it
 * come the index on the hub page and the "Keep reading" line at the end of each guide. A link is
 * two-way: if A lists B, B links back to A. Only the text between the docs-map comments is written.
 *
 * --check fails on: a document in a layouts folder (Hugo runs every file there as a template, so an
 * example would break the build), a document missing from the map, a broken link or heading anchor, a link
 * section that is out of date, a command in the docs that no longer exists, and a command,
 * script or project-tool command that the catalog (`commands` in the map) leaves out.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const START = '<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->';
const END = '<!-- docs-map:end -->';
const BLOCK = /<!-- docs-map:start[^>]*-->[\s\S]*?<!-- docs-map:end -->/;

/** @typedef {{path: string, title: string, about: string, related?: string[], nav?: boolean, archived?: boolean}} Doc */
/** @typedef {{hub: string, commands: string, catalog?: boolean, scan: string, exclude?: string[], groups: {title: string, about?: string, docs: Doc[]}[]}} DocsMap */

/** @param {string} file */
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
/** @param {string} from @param {string} to */
const relative = (from, to) => path.posix.relative(path.posix.dirname(from), to);
/** @param {string} text */
const withoutCode = text => text.replace(/^( *)(```|~~~)[\s\S]*?^\1\2 *$/gm, '').replace(/`[^`\n]*`/g, '');

/** The anchors GitHub gives a page's headings. @param {string} text */
function anchors(text) {
  /** @type {Map<string, number>} */
  const seen = new Map();
  const out = new Set();
  const body = text.replace(/^( *)(```|~~~)[\s\S]*?^\1\2 *$/gm, '');
  for (const [, heading] of body.matchAll(/^#{1,6} +(.+?) *#*$/gm)) {
    const slug = heading
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_\- ]/gu, '')
      .replace(/ /g, '-');
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    out.add(count ? `${slug}-${count}` : slug);
  }
  return out;
}

/** Local link targets in a page. @param {string} text */
function links(text) {
  return [...withoutCode(text).matchAll(/\]\(\s*<?([^)\s>]+)>?[^)]*\)/g)]
    .map(m => m[1])
    .filter(target => !/^([a-z][a-z+.-]*:|\/)/i.test(target));
}

/** Related documents of each document, in both directions. @param {DocsMap} map */
function relations(map) {
  const docs = map.groups.flatMap(group => group.docs);
  /** @type {Map<string, Set<string>>} */
  const out = new Map(docs.map(doc => [doc.path, new Set(doc.related ?? [])]));
  for (const doc of docs) for (const other of doc.related ?? []) out.get(other)?.add(doc.path);
  return out;
}

/** The generated section for each file. @param {DocsMap} map @returns {Map<string, string>} */
function sections(map) {
  const docs = map.groups.flatMap(group => group.docs);
  const byPath = new Map(docs.map(doc => [doc.path, doc]));
  const related = relations(map);
  const out = new Map();
  const index = map.groups.map(group =>
    [
      `### ${group.title}`,
      '',
      ...(group.about ? [group.about, ''] : []),
      ...group.docs.map(doc => `- [${doc.title}](${relative(map.hub, doc.path)}): ${doc.about}`)
    ].join('\n')
  );
  out.set(map.hub, `${START}\n\n${index.join('\n\n')}\n\n${END}`);
  for (const doc of docs) {
    if (doc.nav === false || !doc.path.endsWith('.md') || doc.path === map.hub) continue;
    const home = [`[Documentation home](${relative(doc.path, map.hub)})`];
    if (doc.path !== map.commands) home.push(`[Commands](${relative(doc.path, map.commands)})`);
    const near = [...(related.get(doc.path) ?? [])]
      .filter(p => p !== map.hub && p !== map.commands)
      .map(p => `[${byPath.get(p)?.title ?? p}](${relative(doc.path, p)})`);
    const line = near.length ? `**Keep reading:** ${near.join(' · ')}\n\n` : '';
    out.set(doc.path, `${START}\n\n---\n\n${line}${home.join(' · ')}\n\n${END}`);
  }
  return out;
}

/** Puts a section into a page, replacing the old one or adding it at the end. @param {string} text @param {string} section */
const place = (text, section) =>
  BLOCK.test(text) ? text.replace(BLOCK, () => section) : `${text.trimEnd()}\n\n${section}\n`;

/** @param {string} root @param {DocsMap} map */
function listDocs(root, map) {
  const excluded = (/** @type {string} */ file) => (map.exclude ?? []).some(p => file === p || file.startsWith(`${p}/`));
  const found =
    map.scan === 'git'
      ? execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.md'], { cwd: root, encoding: 'utf8' }).split('\n')
      : fs.readdirSync(path.join(root, map.scan), { recursive: true }).map(f => `${map.scan}/${String(f).replace(/\\/g, '/')}`);
  return found.filter(f => f.endsWith('.md') && !f.includes('node_modules/') && !excluded(f) && fs.existsSync(path.join(root, f)));
}

/** Commands the project really has. @param {string} root */
function commandSources(root) {
  const cli = read(path.join(root, 'cli.js'));
  const from = cli.lastIndexOf('switch (command)');
  return {
    npm: Object.keys(JSON.parse(read(path.join(root, 'package.json'))).scripts),
    cli: [...cli.slice(from < 0 ? 0 : from).matchAll(/case '([a-z][a-z:-]*)'/g)].map(m => m[1]),
    scripts: execFileSync('git', ['ls-files', 'scripts'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean)
  };
}

/** npm scripts a page may mention: the project's, and those of a smaller project it sits in. @param {string} root @param {string} file */
function npmScripts(root, file) {
  const names = new Set();
  for (let dir = path.posix.dirname(file); ; dir = path.posix.dirname(dir)) {
    const pkg = path.join(root, dir, 'package.json');
    if (fs.existsSync(pkg)) Object.keys(JSON.parse(read(pkg)).scripts ?? {}).forEach(name => names.add(name));
    if (dir === '.') return names;
  }
}

/** @param {string} root @param {DocsMap} map @returns {string[]} */
function check(root, map) {
  /** @type {string[]} */
  const problems = [];
  const docs = map.groups.flatMap(group => group.docs);
  const known = new Set([map.hub, ...docs.map(doc => doc.path)]);
  const abs = (/** @type {string} */ p) => path.join(root, p);
  if (known.size !== docs.length + 1) problems.push('The map lists a document twice');
  for (const file of listDocs(root, map)) if (!known.has(file)) problems.push(`${file}: not in the map`);
  for (const doc of docs)
    for (const other of doc.related ?? [])
      if (!known.has(other)) problems.push(`${doc.path}: related document ${other} is not in the map`);

  for (const file of known)
    if (/(^|\/)layouts\//.test(file))
      problems.push(`${file}: move it out of layouts/, where Hugo reads it as a template`);

  const real = commandSources(root);
  for (const [file, section] of sections(map))
    if (fs.existsSync(abs(file)) && !read(abs(file)).includes(section))
      problems.push(`${file}: link section is out of date (run npm run docs:build)`);

  const archived = new Set(docs.filter(doc => doc.archived).map(doc => doc.path));
  for (const file of known) {
    if (!fs.existsSync(abs(file))) {
      problems.push(`${file}: in the map but missing`);
      continue;
    }
    if (!file.endsWith('.md')) continue;
    const text = read(abs(file));
    for (const target of links(text)) {
      const [rawPath, anchor] = target.split('#');
      const to = rawPath ? path.posix.normalize(path.posix.join(path.posix.dirname(file), decodeURI(rawPath.split('?')[0]))) : file;
      if (!fs.existsSync(abs(to))) problems.push(`${file}: broken link ${target}`);
      else if (anchor && to.endsWith('.md') && !anchors(read(abs(to))).has(decodeURI(anchor)))
        problems.push(`${file}: no heading for ${target}`);
    }
    if (archived.has(file)) continue;
    const scripts = npmScripts(root, file);
    for (const [, name] of text.matchAll(/npm run ([a-z][\w-]*(?::[\w-]+)*)/g))
      if (!scripts.has(name)) problems.push(`${file}: npm run ${name} does not exist`);
    for (const [, name] of text.matchAll(/(?:node cli\.js|^\s*(?:pf|portfolio)|`(?:pf|portfolio)) ([a-z][a-z:-]*)/gm))
      if (!real.cli.includes(name)) problems.push(`${file}: the project tool has no "${name}" command`);
  }

  if (map.catalog && fs.existsSync(abs(map.commands))) {
    const text = read(abs(map.commands));
    const has = (/** @type {string} */ command) => text.includes(`\`${command}\``) || text.includes(`\`${command} `);
    for (const name of real.npm) if (!has(`npm run ${name}`)) problems.push(`${map.commands}: npm run ${name} is missing`);
    for (const name of real.cli)
      if (!has(`node cli.js ${name}`) && !has(name)) problems.push(`${map.commands}: node cli.js ${name} is missing`);
    for (const file of real.scripts) if (!text.includes(file)) problems.push(`${map.commands}: ${file} is missing`);
  }
  return problems;
}

/** @param {string} root @param {DocsMap} map */
function build(root, map) {
  let changed = 0;
  for (const [file, section] of sections(map)) {
    const full = path.join(root, file);
    const before = fs.readFileSync(full, 'utf8');
    const eol = before.includes('\r\n') ? '\r\n' : '\n';
    const after = place(before.replace(/\r\n/g, '\n'), section).replace(/\n/g, eol);
    if (after === before) continue;
    fs.writeFileSync(full, after);
    changed++;
  }
  return changed;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const root = path.resolve(__dirname, '..');
  const file = args.includes('--map') ? args[args.indexOf('--map') + 1] : 'docs/docs-map.json';
  const map = JSON.parse(read(path.join(root, file)));
  if (!args.includes('--check')) console.log(`Link sections updated in ${build(root, map)} file(s)`);
  const problems = check(root, map);
  problems.forEach(problem => console.error(`  ${problem}`));
  const count = map.groups.reduce((/** @type {number} */ n, /** @type {{docs: Doc[]}} */ g) => n + g.docs.length, 0);
  console.log(problems.length ? `\n${problems.length} problem(s)` : `${count} documents: linked, no broken links, nothing missing`);
  process.exitCode = problems.length ? 1 : 0;
}

module.exports = { anchors, links, relations, sections, place, check };
