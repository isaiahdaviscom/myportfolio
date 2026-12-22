#!/usr/bin/env node
// @ts-check
/**
 * Build-output diff: which built pages a change actually affects.
 *
 *   node scripts/build-diff.js <before-dir> <after-dir> [--json out.json] [--summary out.md]
 *   node scripts/build-diff.js --ref <base-ref> [--head <ref>] [--env production] [--json ...] [--summary ...]
 *
 * --ref builds <base-ref> and --head (default HEAD) with Hugo only, each from a clean temporary
 * git worktree, then compares them. Clean checkouts matter: a working folder holds generated
 * CSS/JS and private files that change Hugo's output (for example fingerprinted asset URLs).
 * Commit first; uncommitted edits are not part of HEAD. Build-time stamps (`?v=<digits>`, the cache-bust meta tag) are
 * normalised first, so an unchanged page compares equal. The result lists added, removed and
 * changed files: the blast radius a reviewer should look at.
 *
 * Read-only for the repository: builds go to the system temp folder, and the worktree is
 * removed afterwards. Exit code is 0 whether or not files differ (this is a report, not a
 * gate); it is 2 only when a build or argument fails.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TEXT = /\.(html|xml|json|txt|css|js|webmanifest|redirects)$|(^|[\\/])_redirects$/;

/**
 * Strip values that change on every build.
 * @param {string} text
 */
function normalise(text) {
  return text
    .replace(/\?v=\d{8,14}\b/g, '?v=X')
    .replace(/(name="cache-bust" content=")\d+/g, '$1X');
}

/**
 * Every file under dir, as forward-slash paths relative to dir, sorted.
 * @param {string} dir
 * @returns {string[]}
 */
function listFiles(dir) {
  /** @type {string[]} */
  const out = [];
  /** @param {string} d */
  const walk = d => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(path.relative(dir, full).split(path.sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * @param {string} a
 * @param {string} b
 */
function sameFile(a, b) {
  const bufA = fs.readFileSync(a);
  const bufB = fs.readFileSync(b);
  if (TEXT.test(a)) return normalise(bufA.toString('utf8')) === normalise(bufB.toString('utf8'));
  return bufA.equals(bufB);
}

/**
 * Compare two built sites.
 * @param {string} before
 * @param {string} after
 */
function diffDirs(before, after) {
  const a = new Set(listFiles(before));
  const b = new Set(listFiles(after));
  const added = [...b].filter(f => !a.has(f));
  const removed = [...a].filter(f => !b.has(f));
  const changed = [...a]
    .filter(f => b.has(f))
    .filter(f => !sameFile(path.join(before, f), path.join(after, f)));
  return { added, removed, changed, total: b.size };
}

/**
 * Build one checkout with Hugo into outDir.
 * @param {string} cwd
 * @param {string} outDir
 * @param {string} env
 */
function hugoBuild(cwd, outDir, env) {
  const args = ['--environment', env, '--quiet', '-d', outDir];
  if (env === 'development') args.push('--config', 'hugo.toml,config.development.toml', '--buildDrafts');
  execFileSync('hugo', args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
}

/**
 * Build two refs from clean worktrees, and compare.
 * @param {string} base
 * @param {string} head
 * @param {string} env
 */
function diffRefs(base, head, env) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'build-diff-'));
  /** @type {string[]} */
  const trees = [];
  try {
    for (const [name, ref] of [
      ['before', base],
      ['after', head]
    ]) {
      const tree = path.join(tmp, `${name}-src`);
      execFileSync('git', ['worktree', 'add', '--detach', '--quiet', tree, ref], { cwd: ROOT });
      trees.push(tree);
      hugoBuild(tree, path.join(tmp, name), env);
    }
    return diffDirs(path.join(tmp, 'before'), path.join(tmp, 'after'));
  } finally {
    for (const tree of trees)
      execFileSync('git', ['worktree', 'remove', '--force', tree], { cwd: ROOT });
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * Markdown summary for a PR or job summary.
 * @param {{added: string[], removed: string[], changed: string[], total: number}} r
 * @param {string} label
 */
function toMarkdown(r, label) {
  const n = r.added.length + r.removed.length + r.changed.length;
  const lines = [`### Build output diff (${label})`, ''];
  if (!n) {
    lines.push(`No built file changed (${r.total} files compared, build stamps ignored).`);
    return lines.join('\n') + '\n';
  }
  lines.push(`${n} of ${r.total} built files differ (build stamps ignored).`, '');
  for (const [title, list] of /** @type {[string, string[]][]} */ ([
    ['Added', r.added],
    ['Removed', r.removed],
    ['Changed', r.changed]
  ])) {
    if (!list.length) continue;
    lines.push(`**${title} (${list.length})**`, '');
    for (const f of list.slice(0, 100)) lines.push(`- \`${f}\``);
    if (list.length > 100) lines.push(`- …and ${list.length - 100} more`);
    lines.push('');
  }
  return lines.join('\n');
}

function main() {
  const argv = process.argv.slice(2);
  /** @param {string} name */
  const opt = name => {
    const i = argv.indexOf(name);
    if (i === -1) return undefined;
    const v = argv[i + 1];
    argv.splice(i, 2);
    return v;
  };
  const ref = opt('--ref');
  const head = opt('--head') || 'HEAD';
  const env = opt('--env') || 'production';
  const jsonOut = opt('--json');
  const summaryOut = opt('--summary');

  let result;
  let label;
  if (ref) {
    result = diffRefs(ref, head, env);
    label = `${env}, ${ref} → ${head}`;
  } else if (argv.length === 2) {
    result = diffDirs(path.resolve(argv[0]), path.resolve(argv[1]));
    label = `${argv[0]} → ${argv[1]}`;
  } else {
    process.stderr.write('Usage: build-diff.js <before> <after> | --ref <base> [--head <ref>] [--env production]\n');
    process.exit(2);
  }

  const md = toMarkdown(result, label);
  process.stdout.write(md);
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ label, ...result }, null, 2) + '\n');
  if (summaryOut) fs.appendFileSync(summaryOut, md);
}

if (require.main === module) {
  try {
    main();
  } catch (err) {
    process.stderr.write(`build-diff: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(2);
  }
}

module.exports = { normalise, diffDirs, listFiles };
