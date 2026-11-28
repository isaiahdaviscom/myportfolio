#!/usr/bin/env node
/**
 * Pull dev-toolbar feedback (Netlify form "site-feedback") into private/feedback/.
 *
 *   npm run feedback:pull                 new submissions only
 *   npm run feedback:pull -- --all        re-download everything
 *   npm run feedback:pull -- --site <id>  another Netlify site (default: isaiahdavis)
 *
 * Auth: a Netlify personal access token in NETLIFY_AUTH_TOKEN (read-only use).
 * The token is only sent to the Netlify API, never printed or written to disk.
 *
 * Output (private/ is excluded from git; submissions hold IPs and user agents):
 *   private/feedback/<date>-<number>/feedback.md      readable summary
 *   private/feedback/<date>-<number>/submission.json  the raw submission
 *   private/feedback/<date>-<number>/screenshot.jpg   the annotated screenshot
 *   private/feedback/index.md                         newest first
 *
 * Read-only: it never marks, edits or deletes submissions on Netlify.
 */
const fs = require('fs');
const path = require('path');

const API = (process.env.NETLIFY_API_URL || 'https://api.netlify.com/api/v1').replace(/\/$/, '');
const FORM_NAME = 'site-feedback';
const OUT = path.join(process.cwd(), 'private', 'feedback');

const args = process.argv.slice(2);
const flag = name => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const SITE = option('--site', process.env.NETLIFY_SITE || 'isaiahdavis.netlify.app');
const ALL = flag('--all');

const token = process.env.NETLIFY_AUTH_TOKEN;
if (!token) {
  console.error(
    'feedback:pull needs a Netlify personal access token in NETLIFY_AUTH_TOKEN.\n' +
      'See docs/development/feedback-pull.md for setup.'
  );
  process.exit(1);
}

async function api(pathname) {
  const res = await fetch(`${API}${pathname}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401 || res.status === 403) {
    throw new Error(`Netlify refused the token (${res.status}). Check NETLIFY_AUTH_TOKEN.`);
  }
  if (!res.ok) throw new Error(`Netlify API ${res.status} for ${pathname}`);
  return res.json();
}

async function download(url, file) {
  // Netlify serves form uploads from signed URLs; retry with the token if refused.
  let res = await fetch(url);
  // Only ever send the token to Netlify itself (exact host or a real subdomain).
  const host = new URL(url).hostname;
  const isNetlify = host === 'netlify.com' || host.endsWith('.netlify.com');
  if (!res.ok && isNetlify) {
    res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  }
  if (!res.ok) throw new Error(`download ${res.status}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

async function fetchShot(sub, url, file) {
  try {
    await download(url, file);
    return true;
  } catch (err) {
    console.warn(`  screenshot for #${sub.number ?? sub.id} not downloaded (${err.message}); retried next run`);
    return false;
  }
}

const parseJSON = value => {
  if (!value || typeof value !== 'string') return value || null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

function folderName(sub) {
  const day = (sub.created_at || '').slice(0, 10) || 'undated';
  return `${day}-${String(sub.number ?? sub.id).padStart(3, '0')}`;
}

function summary(sub, hasShot) {
  const d = sub.data || {};
  const lines = [];
  const add = (label, value) => value && lines.push(`- **${label}:** ${value}`);
  lines.push(`# Feedback #${sub.number ?? sub.id}: ${d.category || 'general'} (${d.priority || 'no priority'})`, '');
  lines.push(d.message ? d.message.trim() : '_No message._', '');
  add('Page', d.page_url && `[${d.page_title || d.page_url}](${d.page_url})`);
  add('From', d.name);
  add('Submitted', sub.created_at);
  add('Build', d.build);
  add('Viewport', d.viewport);
  add('Scroll', d.scroll);
  add('Color scheme', d.color_scheme);
  add('Browser', d.user_agent);
  lines.push('');

  const section = (title, value) => {
    const parsed = parseJSON(value);
    if (!parsed || (Array.isArray(parsed) && !parsed.length)) return;
    lines.push(`## ${title}`, '', '```json', JSON.stringify(parsed, null, 2), '```', '');
  };
  if (hasShot) lines.push('## Screenshot', '', '![Screenshot](screenshot.jpg)', '');
  section('Text selections', d.selections);
  section('Picked elements', d.elements);
  section('Highlights and hides', d.marks);
  section('Console', d.console);
  section('Failed requests', d.failed_requests);
  return lines.join('\n');
}

function screenshotUrl(sub) {
  const shot = parseJSON(sub.data && sub.data.screenshot);
  if (shot && typeof shot === 'object' && shot.url) return shot.url;
  if (typeof shot === 'string' && /^https?:\/\//.test(shot)) return shot;
  return null;
}

function writeIndex() {
  const rows = fs
    .readdirSync(OUT, { withFileTypes: true })
    .filter(e => e.isDirectory() && fs.existsSync(path.join(OUT, e.name, 'submission.json')))
    .map(e => {
      const sub = JSON.parse(fs.readFileSync(path.join(OUT, e.name, 'submission.json'), 'utf8'));
      const d = sub.data || {};
      // Markdown table cell: escape backslashes first, then the pipe delimiter.
      const first = (d.message || '')
        .trim()
        .split(/\r?\n/)[0]
        .slice(0, 90)
        .replace(/\\/g, '\\\\')
        .replace(/\|/g, '\\|');
      return { key: sub.created_at || e.name, line: `| ${(sub.created_at || '').slice(0, 16).replace('T', ' ')} | ${d.category || ''} | ${d.priority || ''} | [${first || '(no message)'}](${e.name}/feedback.md) | ${d.page_url || ''} |` };
    })
    .sort((a, b) => (a.key < b.key ? 1 : -1));
  const md = [
    '# Site feedback',
    '',
    `Pulled from Netlify form \`${FORM_NAME}\` on ${SITE}. Private: never commit.`,
    '',
    '| Submitted (UTC) | Category | Priority | Message | Page |',
    '| --- | --- | --- | --- | --- |',
    ...rows.map(r => r.line),
    ''
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'index.md'), md);
  return rows.length;
}

(async () => {
  const forms = await api(`/sites/${encodeURIComponent(SITE)}/forms`);
  const form = forms.find(f => f.name === FORM_NAME);
  if (!form) {
    console.log(`No "${FORM_NAME}" form on ${SITE} yet (forms: ${forms.map(f => f.name).join(', ') || 'none'}).`);
    return;
  }

  fs.mkdirSync(OUT, { recursive: true });
  let added = 0;
  let seen = 0;
  for (let page = 1; ; page++) {
    const subs = await api(`/forms/${form.id}/submissions?per_page=100&page=${page}`);
    if (!subs.length) break;
    let reachedKnown = false;
    for (const sub of subs) {
      seen++;
      const dir = path.join(OUT, folderName(sub));
      const shotFile = path.join(dir, 'screenshot.jpg');
      const url = screenshotUrl(sub);
      const known = fs.existsSync(path.join(dir, 'submission.json'));
      if (!ALL && known) {
        reachedKnown = true; // newest first: everything after this is already here
        // Retry a screenshot that failed on an earlier run.
        if (url && !fs.existsSync(shotFile) && (await fetchShot(sub, url, shotFile))) {
          fs.writeFileSync(path.join(dir, 'feedback.md'), summary(sub, true));
          console.log(`  ↻ ${folderName(sub)}  screenshot downloaded`);
        }
        continue;
      }
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'submission.json'), JSON.stringify(sub, null, 2));
      const hasShot = url ? await fetchShot(sub, url, shotFile) : false;
      fs.writeFileSync(path.join(dir, 'feedback.md'), summary(sub, hasShot));
      added++;
      console.log(`  + ${folderName(sub)}  ${(sub.data?.message || '').trim().split(/\r?\n/)[0].slice(0, 70)}`);
    }
    if (reachedKnown || subs.length < 100) break;
  }
  const total = writeIndex();
  console.log(`feedback:pull: ${added} new, ${total} saved in private/feedback/ (checked ${seen} on ${SITE}).`);
})().catch(err => {
  console.error(`feedback:pull failed: ${err.message}`);
  process.exit(1);
});
