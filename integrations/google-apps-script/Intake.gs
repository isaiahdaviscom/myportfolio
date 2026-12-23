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
 *   NOTIFY_QUERY       optional: Gmail search that finds Netlify's form emails
 *
 * A daily check (checkMissedInquiries) compares Netlify's notification emails
 * with the Leads tab and emails you about any inquiry that was never filed.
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
  'status', 'drive_folder', 'draft_link',
  // new columns go last, so sheets that already hold leads stay aligned
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'
];
const CLIENT_COLUMNS = [
  'client_id', 'name', 'email', 'organization', 'first_contact', 'last_contact',
  'drive_folder', 'status', 'retain_until'
];

/**
 * Goals on the website (data/site.yaml studio.goals) → services in the matrix
 * ("Group: Service"). The first is used for the estimate when the visitor picks
 * a size but no specific service. tests/unit/intake.test.js fails if this list and
 * data/site.yaml differ.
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

/**
 * Services that are versions of one thing: a client buys one of them, so they
 * give a range, never a sum. With none chosen, the goal's estimate spans them all
 * ("Premium" alone could mean the Basic Website's premium size or a Premium Website).
 */
const ALTERNATIVES = ['Web Design: Basic Website', 'Web Design: Standard Website', 'Web Design: Premium Website'];

/** Services a package already contains: not charged again next to the package. */
const INCLUDED = {
  'Graphic Design: Branding Identity Package': [
    'Graphic Design: Logo Design', 'Graphic Design: Business Card Design',
    'Graphic Design: Template / Stationery Designs', 'Graphic Design: Product Mockup Design'
  ]
};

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
 * Text from the form is untrusted. A cell that starts with = + - or @ would run as
 * a formula next to your prices and leads, so those get a leading apostrophe, which
 * Sheets hides and treats as "this is text".
 */
function safeCell(v) {
  return typeof v === 'string' && /^[\s]*[=+\-@]/.test(v) ? "'" + v : v;
}

/** One plain address: a list would send the draft to people who never wrote. */
function validEmail(v) {
  return /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(String(v || '').trim());
}

/**
 * Estimate range for a submission's fields.
 * A chosen size counts once per service; "not sure" or no size spans Basic to
 * Premium; single-package services use their one price. Website types are
 * alternatives (a range), and a package's own contents are not added twice.
 * @returns {{min:number, max:number, lines:string[]}}
 */
function estimate(fields, prices) {
  const chosenServices = [].concat(fields.service || []);
  const goalLabels = [].concat(fields.goal || []);
  const lines = [];
  let min = 0;
  let max = 0;
  const range = (p, size) => {
    let lo, hi;
    if (p.tiers === 1) lo = hi = p.basic;
    else if (TIERS.indexOf(size) >= 0) lo = hi = p[size];
    else {
      lo = p.basic;
      hi = p.premium;
    }
    return [lo, hi];
  };
  const write = (label, p, size, r) => {
    min += r[0];
    max += r[1];
    lines.push(label + ' · ' + (p.tiers === 1 ? 'single package' : TIERS.indexOf(size) >= 0 ? size : 'not sure') + ' · ' + (r[0] === r[1] ? r[0] : r[0] + '–' + r[1]));
  };
  const add = (key, size) => {
    const p = prices[key];
    // a renamed service must not quietly vanish from the estimate
    if (!p) return lines.push(key + ' · NOT IN THE PRICING TAB: price by hand');
    write(key, p, size, range(p, size));
  };
  const addOneOf = (keys, size, why) => {
    const found = keys.filter(k => prices[k]);
    if (!found.length) return lines.push(keys.join(' / ') + ' · NOT IN THE PRICING TAB: price by hand');
    const ranges = found.map(k => range(prices[k], size));
    const names = found.map(k => k.split(': ')[1]).join(' or ');
    write(names + ' (' + why + ')', prices[found[0]], size, [Math.min(...ranges.map(r => r[0])), Math.max(...ranges.map(r => r[1]))]);
  };
  const covered = {};
  chosenServices.forEach(s => (INCLUDED[s] || []).forEach(k => (covered[k] = s)));
  Object.keys(GOALS).forEach(id => {
    const services = GOALS[id];
    const size = fields['size-' + id];
    const picked = services.filter(s => chosenServices.indexOf(s) >= 0);
    const versions = picked.filter(s => ALTERNATIVES.indexOf(s) >= 0);
    if (versions.length > 1) addOneOf(versions, size, 'several types ticked: ask which');
    picked.forEach(s => {
      if (covered[s]) lines.push(s + ' · included in ' + covered[s].split(': ')[1]);
      else if (versions.length < 2 || versions.indexOf(s) < 0) add(s, size);
    });
    if (!picked.length && size) {
      if (ALTERNATIVES.indexOf(services[0]) >= 0) addOneOf(ALTERNATIVES, size, 'type not chosen: ask which');
      else add(services[0], size);
    }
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
  if (!validEmail(sub.fields.email)) return json({ ok: false, error: 'bad email address' });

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

  const row = [
    sub.id, sub.created_at || new Date().toISOString(), f.name || '', email, f.company || '',
    [].concat(f.goal || []).join(', '), [].concat(f.service || []).join(', '), sizes,
    f.budget || '', f.timeline || '', f.message || '', est.min, est.max, client.id,
    client.isNew ? 'New' : 'Returning', client.folderUrl, draft,
    f.utm_source || '', f.utm_medium || '', f.utm_campaign || '', f.utm_content || ''
  ];
  leads.appendRow(row.map(safeCell));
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
      clients.getRange(i + 1, 9).setValue(retainUntil(now));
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
  const retain = retainUntil(now);
  clients.appendRow([id, f.name || '', email, f.company || '', now, now, folderUrl, 'Lead', retain].map(safeCell));
  return { id, isNew: true, folderUrl };
}

/** Decision S7: 3 years after the last contact. */
function retainUntil(d) {
  return new Date(d.getFullYear() + 3, d.getMonth(), d.getDate());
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
  } else if (s.getLastColumn() < columns.length) {
    // columns added since this tab was made
    const from = s.getLastColumn();
    s.getRange(1, from + 1, 1, columns.length - from).setValues([columns.slice(from)]);
  }
  return s;
}

/* ── Daily check for inquiries that never arrived ───────────────────────── */

/**
 * Which notification emails have no lead? An email matches when it contains the
 * address of a filed lead, so this doesn't depend on how Netlify lays it out.
 * @param {string[]} bodies notification texts
 * @param {string[]} leadEmails
 * @returns {number[]} positions of the unmatched notifications
 */
function unmatched(bodies, leadEmails) {
  const known = leadEmails.map(e => String(e).trim().toLowerCase()).filter(Boolean);
  return bodies.reduce((out, b, i) => {
    const text = String(b).toLowerCase();
    if (!known.some(e => text.indexOf(e) >= 0)) out.push(i);
    return out;
  }, []);
}

/**
 * Runs daily (installed by setup). Needs Netlify's form notifications to go to
 * this Gmail account. Emails only you, once per missed inquiry. Limit: a second
 * inquiry from an address that already has a lead counts as filed.
 */
function checkMissedInquiries() {
  const props = PropertiesService.getScriptProperties();
  const query = props.getProperty('NOTIFY_QUERY') || 'from:netlify.com "studio-inquiry" newer_than:4d';
  const told = JSON.parse(props.getProperty('MISSED_TOLD') || '[]');
  const since = Date.now() - 4 * 24 * 3600 * 1000;
  // Gmail groups same-subject notifications into one thread: look at every message
  const messages = [].concat(...GmailApp.search(query, 0, 50).map(t => t.getMessages()))
    .filter(m => m.getDate().getTime() > since && told.indexOf(m.getId()) < 0);
  if (!messages.length) return;
  const leads = sheet(SpreadsheetApp.getActive(), SHEETS.leads, LEAD_COLUMNS);
  const emails = leads.getRange(2, 4, Math.max(leads.getLastRow() - 1, 1), 1).getValues().map(r => r[0]);
  const missed = unmatched(messages.map(m => m.getPlainBody()), emails).map(i => messages[i]);
  if (!missed.length) return;
  MailApp.sendEmail(
    Session.getEffectiveUser().getEmail(),
    'Studio: ' + missed.length + (missed.length > 1 ? ' inquiries were' : ' inquiry was') + ' not filed',
    ['These reached Netlify but not your Leads tab, so no draft reply exists. Reply by hand:', '']
      .concat(missed.map(m => '- ' + m.getDate() + ' · ' + m.getThread().getPermalink()))
      .concat(['', 'Why: Netlify → Logs → Functions → submission-created, look for "NOT FILED".'])
      .join('\n')
  );
  props.setProperty('MISSED_TOLD', JSON.stringify(told.concat(missed.map(m => m.getId())).slice(-200)));
}

/* ── Manual checks (run from the editor) ────────────────────────────────── */

/** Creates the Leads and Clients tabs and the daily check. Safe to run again. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  sheet(ss, SHEETS.leads, LEAD_COLUMNS);
  sheet(ss, SHEETS.clients, CLIENT_COLUMNS);
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'checkMissedInquiries'))
    ScriptApp.newTrigger('checkMissedInquiries').timeBased().everyDays(1).atHour(8).create();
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
