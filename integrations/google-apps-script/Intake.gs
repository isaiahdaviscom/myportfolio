/**
 * Studio intake (MCMP v2 phase 6C): Google Apps Script bound to the studio
 * pricing sheet, in the studio Gmail account.
 *
 * netlify/functions/submission-created.js posts each verified "studio-inquiry"
 * submission here. This script:
 *   1. rejects requests without the shared secret, and skips submissions it has
 *      already filed (Netlify may retry);
 *   2. matches the client by email in Clients, or adds them;
 *   3. creates or reuses the client's Drive folder;
 *   4. works out a private estimate from the Service Pricing Matrix tab;
 *   5. writes a Leads row;
 *   6. creates a Gmail DRAFT reply (decision P3: nothing is sent automatically).
 *
 * Script properties (Project settings → Script properties):
 *   INTAKE_SECRET      same value as Netlify's INTAKE_SECRET
 *   CLIENTS_FOLDER_ID  Drive folder that holds one folder per client
 *   BOOKING_URL        Calendar appointment schedule link for discovery calls
 * Setup and deployment: README.md next to this file.
 */

const SHEETS = {
  matrix: 'Service Pricing Matrix',
  leads: 'Leads',
  clients: 'Clients'
};

const LEAD_COLUMNS = [
  'submission_id', 'received_at', 'name', 'email', 'organization', 'goals', 'services',
  'sizes', 'budget', 'timeline', 'message', 'estimate_min', 'estimate_max', 'client_id',
  'status', 'drive_folder', 'draft_link'
];
const CLIENT_COLUMNS = [
  'client_id', 'name', 'email', 'organization', 'first_contact', 'last_contact',
  'drive_folder', 'status', 'retain_until'
];

/**
 * Goals on the website (data/site.yaml studio.goals) → services in the matrix
 * ("Group: Service"). The first is used for the estimate when the visitor picks
 * a size but no specific service. Keep in step with data/site.yaml.
 */
const GOALS = {
  brand: ['Graphic Design: Branding Identity Package', 'Graphic Design: Logo Design', 'Graphic Design: Business Card Design', 'Graphic Design: Template / Stationery Designs'],
  website: ['Web Design: Basic Website', 'Web Design: Standard Website', 'Web Design: Premium Website', 'Web Development: Basic Functionality', 'Web Development: Custom Solutions'],
  store: ['Web Development: E-commerce'],
  graphics: ['Graphic Design: Flyer Design', 'Graphic Design: Brochure Design', 'Graphic Design: Social Media Graphics Design', 'Graphic Design: Product Mockup Design'],
  'photo-video': ['Photography: Portrait Photos', 'Photography: Event Photos', 'Photography: Product Photos', 'Videography: Event Videos', 'Videography: Product Videos'],
  ux: ['UX / UI Design: UX/UI Design'],
  growth: ['Analytics & Measurement: SEO', 'Analytics & Measurement: Analytics Setup', 'Analytics & Measurement: Conversion Optimization'],
  operations: ['Organization: Document & Workflow Setup'],
  strategy: ['Consultation: Consultation']
};
const TIERS = ['basic', 'standard', 'premium'];

/* ── Pure helpers (also run by tests/unit/intake.test.js) ───────────────── */

/** "$ 1,500.00" → 1500; "$ -" / "" → null */
function money(v) {
  if (typeof v === 'number') return v;
  const s = String(v || '').replace(/[$,\s]/g, '');
  if (!s || s === '-') return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}

/**
 * Price per service and tier from the matrix rows (header row first).
 * @param {Array<Array<*>>} rows
 * @returns {Object<string, {basic:number, standard:number, premium:number, tiers:number}>}
 */
function parseMatrix(rows) {
  const header = rows[0].map(h => String(h).replace(/\s+/g, ' ').trim().toLowerCase());
  const col = name => header.indexOf(name);
  const C = {
    group: col('service group'),
    service: col('service name'),
    basic: col('basic package pricing'),
    standard: col('standard package pricing'),
    premium: col('premium package pricing'),
    standardText: col('standard package')
  };
  if (C.group < 0 || C.service < 0 || C.basic < 0) throw new Error('Pricing tab columns not found');
  const prices = {};
  rows.slice(1).forEach(r => {
    const group = String(r[C.group] || '').trim();
    const service = String(r[C.service] || '').trim();
    if (!group || !service) return;
    const key = group + ': ' + service;
    const p = prices[key] || (prices[key] = { basic: 0, standard: 0, premium: 0, tiers: 1 });
    TIERS.forEach(t => {
      const v = money(r[C[t]]);
      if (v !== null) p[t] += v;
    });
    if (C.standardText >= 0 && String(r[C.standardText] || '').trim()) p.tiers = 3;
  });
  return prices;
}

/**
 * Estimate range for a submission's fields.
 * A chosen size counts once per service; "not sure" or no size spans Basic to
 * Premium; single-package services use their one price.
 * @returns {{min:number, max:number, lines:string[]}}
 */
function estimate(fields, prices) {
  const chosenServices = [].concat(fields.service || []);
  const goalLabels = [].concat(fields.goal || []);
  const lines = [];
  let min = 0;
  let max = 0;
  const add = (key, size) => {
    const p = prices[key];
    if (!p) return;
    let lo, hi;
    if (p.tiers === 1) lo = hi = p.basic;
    else if (TIERS.indexOf(size) >= 0) lo = hi = p[size];
    else {
      lo = p.basic;
      hi = p.premium;
    }
    min += lo;
    max += hi;
    lines.push(key + ' · ' + (p.tiers === 1 ? 'single package' : TIERS.indexOf(size) >= 0 ? size : 'not sure') + ' · ' + (lo === hi ? lo : lo + '–' + hi));
  };
  Object.keys(GOALS).forEach(id => {
    const services = GOALS[id];
    const size = fields['size-' + id];
    const picked = services.filter(s => chosenServices.indexOf(s) >= 0);
    if (picked.length) picked.forEach(s => add(s, size));
    else if (size) add(services[0], size);
  });
  if (!lines.length && goalLabels.length) lines.push('No package chosen: scope on the call');
  return { min, max, lines };
}

/* ── Web app ────────────────────────────────────────────────────────────── */

function doPost(e) {
  const json = obj => ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: 'bad json' });
  }
  const props = PropertiesService.getScriptProperties();
  if (!req.secret || req.secret !== props.getProperty('INTAKE_SECRET')) return json({ ok: false, error: 'forbidden' });
  const sub = req.submission || {};
  if (!sub.id || !sub.fields || !sub.fields.email) return json({ ok: false, error: 'missing fields' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return json(fileSubmission(sub, props));
  } finally {
    lock.releaseLock();
  }
}

function fileSubmission(sub, props) {
  const ss = SpreadsheetApp.getActive();
  const leads = sheet(ss, SHEETS.leads, LEAD_COLUMNS);
  const ids = leads.getRange(2, 1, Math.max(leads.getLastRow() - 1, 1), 1).getValues().map(r => String(r[0]));
  if (ids.indexOf(String(sub.id)) >= 0) return { ok: true, duplicate: true };

  const f = sub.fields;
  const email = String(f.email).trim().toLowerCase();
  const client = findOrAddClient(ss, f, email, props);
  const prices = parseMatrix(ss.getSheetByName(SHEETS.matrix).getDataRange().getValues());
  const est = estimate(f, prices);
  const draft = createDraft(f, props);
  const sizes = Object.keys(f).filter(k => k.indexOf('size-') === 0).map(k => k.slice(5) + ': ' + f[k]).join(', ');

  leads.appendRow([
    sub.id, sub.created_at || new Date().toISOString(), f.name || '', email, f.company || '',
    [].concat(f.goal || []).join(', '), [].concat(f.service || []).join(', '), sizes,
    f.budget || '', f.timeline || '', f.message || '', est.min, est.max, client.id,
    client.isNew ? 'New' : 'Returning', client.folderUrl, draft
  ]);
  // the estimate's working, for you only, as a note on the estimate cell
  leads.getRange(leads.getLastRow(), LEAD_COLUMNS.indexOf('estimate_min') + 1).setNote(est.lines.join('\n'));
  return { ok: true, client: client.isNew ? 'new' : 'returning' };
}

function findOrAddClient(ss, f, email, props) {
  const clients = sheet(ss, SHEETS.clients, CLIENT_COLUMNS);
  const rows = clients.getDataRange().getValues();
  const now = new Date();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][2]).trim().toLowerCase() === email) {
      clients.getRange(i + 1, 6).setValue(now); // last_contact
      return { id: rows[i][0], isNew: false, folderUrl: rows[i][6] };
    }
  }
  const id = 'C-' + Utilities.formatDate(now, 'UTC', 'yyyyMMdd') + '-' + Utilities.getUuid().slice(0, 4);
  let folderUrl = '';
  const parentId = props.getProperty('CLIENTS_FOLDER_ID');
  if (parentId) {
    const name = (f.company || f.name || email) + ' (' + now.getFullYear() + ')';
    folderUrl = DriveApp.getFolderById(parentId).createFolder(name).getUrl();
  }
  const retain = new Date(now.getFullYear() + 3, now.getMonth(), now.getDate()); // S7: 3 years after last contact
  clients.appendRow([id, f.name || '', email, f.company || '', now, now, folderUrl, 'Lead', retain]);
  return { id, isNew: true, folderUrl };
}

function createDraft(f, props) {
  const first = String(f.name || '').trim().split(/\s+/)[0] || 'there';
  const goals = [].concat(f.goal || []).join(', ') || 'your project';
  const booking = props.getProperty('BOOKING_URL');
  const body = [
    'Hi ' + first + ',',
    '',
    'Thanks for getting in touch about ' + goals.toLowerCase() + '. I read through what you sent.',
    '',
    booking
      ? 'The best next step is a short call so I can ask a few questions. Pick a time that suits you here: ' + booking
      : 'The best next step is a short call so I can ask a few questions. What times work for you this week?',
    '',
    "After the call I'll send a written proposal with the scope, timeline and a fixed price.",
    '',
    'Isaiah',
    'Isaiah Davis Designs'
  ].join('\n');
  const draft = GmailApp.createDraft(String(f.email), 'Your project inquiry: ' + goals, body);
  const label = GmailApp.getUserLabelByName('Studio/New') || GmailApp.createLabel('Studio/New');
  draft.getMessage().getThread().addLabel(label);
  return 'https://mail.google.com/mail/u/0/#drafts?compose=' + draft.getMessage().getId();
}

/** A tab with this name and header row, created if missing. */
function sheet(ss, name, columns) {
  let s = ss.getSheetByName(name);
  if (!s) s = ss.insertSheet(name);
  if (s.getLastRow() === 0) {
    s.appendRow(columns);
    s.setFrozenRows(1);
  }
  return s;
}

/* ── Manual checks (run from the editor) ────────────────────────────────── */

/** Creates the Leads and Clients tabs with their headers. Run once. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  sheet(ss, SHEETS.leads, LEAD_COLUMNS);
  sheet(ss, SHEETS.clients, CLIENT_COLUMNS);
}

/** Files a fake submission addressed to you, to check the whole flow. */
function testIntake() {
  const me = Session.getActiveUser().getEmail();
  const result = fileSubmission(
    {
      id: 'test-' + Date.now(),
      created_at: new Date().toISOString(),
      fields: {
        name: 'Test Client', email: me, company: 'Test Co',
        goal: ['A new website'], service: ['Web Design: Standard Website'], 'size-website': 'standard',
        budget: '$5,000 to $15,000', timeline: '1 to 3 months', message: 'Test inquiry', consent: 'yes'
      }
    },
    PropertiesService.getScriptProperties()
  );
  Logger.log(JSON.stringify(result));
}
