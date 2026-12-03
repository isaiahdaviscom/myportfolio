#!/usr/bin/env node
/**
 * Pricing matrix → data/services.json (MCMP v2 phase 6B).
 *
 *   node scripts/sync-services.js <csv-file-or-url> [--out data/services.json] [--review file.md]
 *
 * Reads the "Service Pricing Matrix" tab exported as CSV (columns: Service Group,
 * Service Name, Basic Package, Basic Package Pricing, Standard Package, Standard
 * Package Pricing, Premium Package, Premium Package Pricing, Subscription), or the
 * sheet's "Website" tab, which has the same columns without any pricing. Only the
 * Website tab may be published to the web: a published link is readable by anyone.
 * Writes what the website may show: groups, services and what each package includes.
 *
 * Prices never leave the sheet (decision P1): the output has no price fields and the
 * script stops if a price-looking value would be written. Estimates are worked out
 * privately by the intake automation (6C), which reads the sheet itself.
 *
 * Ids are derived from names, so the sheet needs no extra columns; a renamed service
 * gets a new id, and the review lists every id so changes are visible in the PR.
 * Group → pillar mapping lives in data/site.yaml (studio.service_groups).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const TIERS = ['basic', 'standard', 'premium'];

/** RFC 4180-style CSV parser: quoted fields may contain commas, quotes and newlines. */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const slug = s =>
  clean(s)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** "$ 1,500.00" → 1500; "$ -" or "" → null */
function money(s) {
  const v = clean(s).replace(/[$,\s]/g, '');
  if (!v || v === '-') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Group → pillar from data/site.yaml (a tiny reader for this one block). */
function readGroupPillars(siteYaml) {
  const map = {};
  const block = siteYaml.split(/\n/);
  let inside = false;
  for (const line of block) {
    if (/^\s{2}service_groups:\s*$/.test(line)) {
      inside = true;
      continue;
    }
    if (inside) {
      const m = line.match(/^\s{4}'?([^':]+?)'?\s*:\s*'?([a-z-]+)'?\s*$/);
      if (m) map[m[1].trim()] = m[2];
      else if (/^\s{0,3}\S/.test(line)) break;
    }
  }
  return map;
}

/**
 * @param {string} csv
 * @param {Record<string,string>} groupPillars
 */
function build(csv, groupPillars) {
  const rows = parseCSV(csv).filter(r => r.some(c => clean(c)));
  const header = rows.shift().map(clean);
  const find = name => header.findIndex(h => h.toLowerCase() === name.toLowerCase());
  const col = name => {
    const i = find(name);
    if (i < 0) throw new Error(`CSV is missing the "${name}" column`);
    return i;
  };
  // the Website tab has no price columns: then price checks are skipped
  const hasPrices = find('Basic Package Pricing') >= 0;
  const C = {
    group: col('Service Group'),
    service: col('Service Name'),
    basic: col('Basic Package'),
    basicPrice: hasPrices ? col('Basic Package Pricing') : -1,
    standard: col('Standard Package'),
    standardPrice: hasPrices ? col('Standard Package Pricing') : -1,
    premium: col('Premium Package'),
    premiumPrice: hasPrices ? col('Premium Package Pricing') : -1
  };

  const warnings = [];
  /** @type {Map<string, any>} */
  const groups = new Map();
  /** private: estimates per service and tier (never written to the site) */
  const prices = {};

  for (const [n, r] of rows.entries()) {
    const groupName = clean(r[C.group]);
    const serviceName = clean(r[C.service]);
    if (!groupName) continue;
    if (!groups.has(groupName)) {
      const pillar = groupPillars[groupName] || null;
      if (!pillar) warnings.push(`Group "${groupName}" has no pillar in data/site.yaml studio.service_groups`);
      groups.set(groupName, { id: slug(groupName), name: groupName, pillar, services: new Map() });
    }
    if (!serviceName) continue; // the group's heading row
    const group = groups.get(groupName);
    const id = `${group.id}--${slug(serviceName)}`;
    if (!group.services.has(id))
      group.services.set(id, {
        id,
        name: serviceName,
        packages: { basic: [], standard: [], premium: [] },
        pricedRows: 0
      });
    const svc = group.services.get(id);
    let priced = false;
    for (const t of TIERS) {
      const text = clean(r[C[t]]);
      const price = hasPrices ? money(r[C[`${t}Price`]]) : null;
      if (price !== null) {
        priced = true;
        prices[id] = prices[id] || { basic: 0, standard: 0, premium: 0 };
        prices[id][t] += price;
      }
      if (text) {
        if (svc.packages[t].includes(text))
          warnings.push(`Row ${n + 2}: "${serviceName}" ${t} repeats "${text}"`);
        else svc.packages[t].push(text);
      }
    }
    if (priced) svc.pricedRows++;
  }

  // services offered under more than one group with the same rows
  const seen = new Map();
  const out = [];
  for (const g of groups.values()) {
    const services = [];
    for (const s of g.services.values()) {
      const tiers = TIERS.filter(t => s.packages[t].length);
      if (tiers.length < 3)
        warnings.push(`"${s.name}" (${g.name}) has only ${tiers.join(', ') || 'no'} package${tiers.length === 1 ? '' : 's'}`);
      if (hasPrices && s.pricedRows > 1)
        warnings.push(`"${s.name}" (${g.name}) has ${s.pricedRows} priced rows: a bundle of separately priced items`);
      if (hasPrices && s.pricedRows === 0) warnings.push(`"${s.name}" (${g.name}) has no price row`);
      const key = JSON.stringify(s.packages);
      if (seen.has(key)) warnings.push(`"${s.name}" (${g.name}) has the same packages as ${seen.get(key)}`);
      else seen.set(key, `"${s.name}" (${g.name})`);
      services.push({ id: s.id, name: s.name, tiers, packages: s.packages });
    }
    out.push({ id: g.id, name: g.name, pillar: g.pillar, services });
  }

  const data = { source: 'Service Pricing Matrix', groups: out };
  // P1: nothing that looks like a price may reach the website
  const text = JSON.stringify(data);
  const leak = text.match(/\$\s?\d|\d+\.\d{2}\b/);
  if (leak) throw new Error(`Refusing to write: price-like value "${leak[0]}" in the public output`);
  return { data, prices, warnings };
}

function review({ data, warnings }) {
  const lines = ['# Services the website would show (review before publishing)', ''];
  lines.push('No prices are included. Ids are derived from names.', '');
  for (const g of data.groups) {
    lines.push(`## ${g.name} → ${g.pillar || '**no pillar**'}`, '');
    for (const s of g.services) {
      lines.push(`### ${s.name} \`${s.id}\``, '');
      lines.push('| Basic | Standard | Premium |', '|---|---|---|');
      const n = Math.max(...TIERS.map(t => s.packages[t].length));
      for (let i = 0; i < n; i++) lines.push(`| ${TIERS.map(t => s.packages[t][i] || '').join(' | ')} |`);
      lines.push('');
    }
  }
  lines.push('## Data checks', '');
  lines.push(...(warnings.length ? warnings.map(w => `- ${w}`) : ['- None']));
  return lines.join('\n') + '\n';
}

module.exports = { parseCSV, build, money, slug, readGroupPillars };

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2);
    const src = args.find(a => !a.startsWith('--'));
    const opt = name => {
      const i = args.indexOf(name);
      return i >= 0 ? args[i + 1] : null;
    };
    if (!src) {
      console.error('Usage: node scripts/sync-services.js <csv-file-or-url> [--out file] [--review file]');
      process.exit(2);
    }
    const csv = /^https:\/\//.test(src)
      ? await (await fetch(src)).text()
      : fs.readFileSync(path.resolve(src), 'utf8');
    const site = fs.readFileSync(path.join(__dirname, '..', 'data', 'site.yaml'), 'utf8');
    const result = build(csv, readGroupPillars(site));
    const out = opt('--out');
    if (out) fs.writeFileSync(out, JSON.stringify(result.data, null, 2) + '\n');
    const rev = opt('--review');
    if (rev) fs.writeFileSync(rev, review(result));
    const count = result.data.groups.reduce((n, g) => n + g.services.length, 0);
    console.log(`${result.data.groups.length} groups, ${count} services, ${result.warnings.length} data checks to look at`);
    if (!out && !rev) console.log(JSON.stringify(result.data, null, 2));
  })().catch(err => {
    console.error(err.message);
    process.exit(1);
  });
}
