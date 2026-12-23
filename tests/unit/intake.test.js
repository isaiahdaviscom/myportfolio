/**
 * Studio intake (MCMP v2 6C): the Netlify submission function and the pure
 * pricing helpers of integrations/google-apps-script/Intake.gs.
 * Run: npm run test:unit
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Apps Script files are plain scripts: run in a sandbox and read its globals
const gs = {};
vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '../../integrations/google-apps-script/Intake.gs'), 'utf8') +
    '\nObject.assign(this, { money, parseMatrix, estimate, safeCell, validEmail, unmatched, GOALS, LEAD_COLUMNS, ALTERNATIVES, INCLUDED });',
  gs
);

const HEADER = [
  'Service Group',
  'Service Name',
  'Basic Package',
  'Basic \nPackage Pricing',
  'Standard Package',
  'Standard \nPackage Pricing',
  'Premium Package',
  'Premium \nPackage Pricing',
  'Subscription'
];
const ROWS = [
  HEADER,
  ['Web Design', '', '', '', '', '', '', '', ''],
  [
    'Web Design',
    'Basic Website',
    'Basic SEO',
    ' $ 800.00 ',
    'Basic SEO',
    ' $ 1,500.00 ',
    'Advanced SEO',
    ' $ 2,500.00 ',
    'Care plan $75/month'
  ],
  [
    'Web Design',
    'Basic Website',
    'Up to 5 pages',
    ' $ -   ',
    'Up to 10 pages',
    ' $ -   ',
    'Up to 15 pages',
    ' $ -   ',
    ''
  ],
  [
    'Web Design',
    'Standard Website',
    'Basic SEO',
    ' $ 1,500.00 ',
    'Basic SEO',
    ' $ 2,500.00 ',
    'Advanced SEO',
    ' $ 4,000.00 ',
    ''
  ],
  ['Photography', 'Event Photos', 'Up to 4 hours coverage', ' $ 300.00 ', '', '', '', '', ''],
  [
    'Graphic Design',
    'Branding Identity Package',
    'Logo',
    ' $ 250.00 ',
    'Logo',
    ' $ 500.00 ',
    'Logo',
    ' $ 800.00 ',
    ''
  ],
  [
    'Graphic Design',
    'Branding Identity Package',
    'Consultation',
    ' $ 750.00 ',
    'Consultation',
    ' $ 1,500.00 ',
    'Consultation',
    ' $ 2,750.00 ',
    ''
  ]
];

test('reads matrix prices, summing bundles, ignoring subscriptions', () => {
  const p = gs.parseMatrix(ROWS);
  assert.deepEqual(
    { ...p['Web Design: Basic Website'] },
    { basic: 800, standard: 1500, premium: 2500, tiers: 3 }
  );
  assert.deepEqual(
    { ...p['Graphic Design: Branding Identity Package'] },
    {
      basic: 1000,
      standard: 2000,
      premium: 3550,
      tiers: 3
    }
  );
  assert.equal(p['Photography: Event Photos'].tiers, 1);
  assert.equal(gs.money(' $ -   '), null);
});

test('estimates a chosen service and size', () => {
  const p = gs.parseMatrix(ROWS);
  const e = gs.estimate(
    {
      goal: ['A new website'],
      service: ['Web Design: Standard Website'],
      'size-website': 'standard'
    },
    p
  );
  assert.equal(e.min, 2500);
  assert.equal(e.max, 2500);
});

test('a website size without a type spans every website type, so Premium is never underquoted', () => {
  const p = gs.parseMatrix(ROWS);
  const premium = gs.estimate({ goal: ['A new website'], 'size-website': 'premium' }, p);
  assert.deepEqual([premium.min, premium.max], [2500, 4000]);
  assert.match(premium.lines[0], /type not chosen/);
  const unsure = gs.estimate({ goal: ['A new website'], 'size-website': 'not sure' }, p);
  assert.deepEqual([unsure.min, unsure.max], [800, 4000]);
});

test('two website types are a range, not a sum', () => {
  const both = gs.estimate(
    {
      goal: ['A new website'],
      service: ['Web Design: Basic Website', 'Web Design: Standard Website'],
      'size-website': 'basic'
    },
    gs.parseMatrix(ROWS)
  );
  assert.deepEqual([both.min, both.max], [800, 1500]);
});

test('a package’s own contents are not charged again', () => {
  const e = gs.estimate(
    {
      goal: ['A brand identity'],
      service: ['Graphic Design: Branding Identity Package', 'Graphic Design: Logo Design'],
      'size-brand': 'basic'
    },
    { ...gs.parseMatrix(ROWS), 'Graphic Design: Logo Design': { basic: 250, tiers: 3 } }
  );
  assert.deepEqual([e.min, e.max], [1000, 1000]);
  assert.ok(e.lines.some(l => /included in Branding Identity Package/.test(l)));
});

test('a service missing from the pricing tab is flagged, not dropped', () => {
  const e = gs.estimate(
    { goal: ['x'], service: ['Web Development: Custom Solutions'] },
    gs.parseMatrix(ROWS)
  );
  assert.match(e.lines[0], /NOT IN THE PRICING TAB/);
});

test('form text cannot become a formula, and a draft has exactly one recipient', () => {
  for (const bad of ['=IMPORTDATA("x")', '+1', '-1', '@x', ' =1'])
    assert.equal(gs.safeCell(bad), `'${bad}`);
  assert.equal(gs.safeCell('A normal message = fine'), 'A normal message = fine');
  assert.equal(gs.safeCell(1500), 1500);
  assert.ok(gs.validEmail('a.b+c@example.co.uk'));
  for (const bad of ['a@example.com, b@example.com', 'A <a@example.com>', 'a@b', ''])
    assert.ok(!gs.validEmail(bad), bad);
});

test('the daily check finds notifications without a lead', () => {
  const bodies = ['name: A\nemail: Known@Example.com', 'name: B\nemail: missed@example.com'];
  assert.deepEqual([...gs.unmatched(bodies, ['known@example.com', ''])], [1]);
  assert.deepEqual([...gs.unmatched(bodies, [''])], [0, 1]);
});

test('Intake.gs goals match data/site.yaml and the published services', () => {
  const yaml = require('js-yaml');
  const root = path.join(__dirname, '../..');
  const site = yaml.load(fs.readFileSync(path.join(root, 'data/site.yaml'), 'utf8'));
  const names = {};
  for (const g of require('../../data/services.json').groups)
    for (const s of g.services) names[s.id] = `${g.name}: ${s.name}`;
  const expected = Object.fromEntries(
    site.studio.goals.map(g => [g.id, g.services.map(id => names[id])])
  );
  assert.deepEqual(JSON.parse(JSON.stringify(gs.GOALS)), expected);
  const all = Object.values(names);
  const included = Object.entries(gs.INCLUDED).flat(2);
  for (const s of [...gs.ALTERNATIVES, ...included]) assert.ok(all.includes(s), s);
});

test('single-package services and goals without a package', () => {
  const p = gs.parseMatrix(ROWS);
  const photo = gs.estimate(
    { goal: ['Photo and video'], service: ['Photography: Event Photos'] },
    p
  );
  assert.deepEqual([photo.min, photo.max], [300, 300]);
  const vague = gs.estimate({ goal: ['Not sure yet'] }, p);
  assert.deepEqual([vague.min, vague.max], [0, 0]);
  assert.match(vague.lines[0], /scope on the call/);
});

const fn = require('../../netlify/functions/submission-created.js');

test('forwards only known fields', () => {
  const out = fn.pick({
    name: 'A',
    email: 'a@example.com',
    goal: 'A new website',
    service: ['Web Design: Basic Website', 'Web Design: Premium Website'],
    'size-website': 'basic',
    ip: '203.0.113.1',
    user_agent: 'x',
    'bot-field': ''
  });
  assert.deepEqual(Object.keys(out).sort(), ['email', 'goal', 'name', 'service', 'size-website']);
  assert.deepEqual(out.goal, ['A new website']);
});

test('does nothing until configured, and ignores other forms', async () => {
  const calls = [];
  const realFetch = global.fetch;
  global.fetch = async (...args) => {
    calls.push(args);
    return new Response('{"ok":true}', { status: 200 });
  };
  try {
    delete process.env.INTAKE_URL;
    delete process.env.INTAKE_SECRET;
    const body = JSON.stringify({
      payload: { form_name: 'studio-inquiry', id: '1', data: { email: 'a@example.com' } }
    });
    assert.equal((await fn.handler({ body })).body, 'Intake not configured');
    process.env.INTAKE_URL = 'https://script.example/exec';
    process.env.INTAKE_SECRET = 's3cret';
    const other = JSON.stringify({ payload: { form_name: 'contact', id: '2', data: {} } });
    assert.equal((await fn.handler({ body: other })).body, 'Not a studio inquiry');
    assert.equal(calls.length, 0);
    assert.equal((await fn.handler({ body })).statusCode, 200);
    assert.equal(calls.length, 1);
    const sent = JSON.parse(calls[0][1].body);
    assert.equal(sent.secret, 's3cret');
    assert.equal(sent.submission.fields.email, 'a@example.com');
  } finally {
    global.fetch = realFetch;
    delete process.env.INTAKE_URL;
    delete process.env.INTAKE_SECRET;
  }
});

test('a failing Apps Script never fails the submission', async () => {
  const realFetch = global.fetch;
  global.fetch = async () => {
    throw new Error('network down');
  };
  process.env.INTAKE_URL = 'https://script.example/exec';
  process.env.INTAKE_SECRET = 's3cret';
  try {
    const body = JSON.stringify({
      payload: { form_name: 'studio-inquiry', id: '3', data: { email: 'a@example.com' } }
    });
    assert.equal((await fn.handler({ body })).statusCode, 200);
  } finally {
    global.fetch = realFetch;
    delete process.env.INTAKE_URL;
    delete process.env.INTAKE_SECRET;
  }
});

/** Run the handler against scripted answers; returns what it logged. */
async function run(answers, data = {}) {
  const real = { fetch: global.fetch, log: console.log, error: console.error };
  const out = { log: [], error: [], calls: [] };
  global.fetch = async (_url, options) => {
    out.calls.push(JSON.parse(options.body));
    const a = answers.shift();
    if (a instanceof Error) throw a;
    return new Response(a.body, { status: a.status || 200 });
  };
  console.log = (...a) => out.log.push(a.join(' '));
  console.error = (...a) => out.error.push(a.join(' '));
  process.env.INTAKE_URL = 'https://script.example/exec';
  process.env.INTAKE_SECRET = 's3cret';
  try {
    const body = JSON.stringify({
      payload: {
        form_name: 'studio-inquiry',
        id: '9',
        data: { email: 'person@example.com', ...data }
      }
    });
    assert.equal((await fn.handler({ body })).statusCode, 200);
  } finally {
    global.fetch = real.fetch;
    console.log = real.log;
    console.error = real.error;
    delete process.env.INTAKE_URL;
    delete process.env.INTAKE_SECRET;
  }
  return out;
}

test('a refusal is logged as not filed, although Apps Script answers HTTP 200', async () => {
  const out = await run([{ body: '{"ok":false,"error":"forbidden"}' }]);
  assert.match(out.error[0], /NOT FILED: 9 refused: forbidden/);
  assert.equal(out.calls.length, 1, 'a refusal is not retried');
  assert.ok(!JSON.stringify(out.error).includes('person@example.com'));
  const page = await run([{ body: '<html>Sign in</html>' }]);
  assert.match(page.error[0], /not JSON/);
});

test('a passing failure is retried once', async () => {
  const out = await run([new Error('reset'), { body: '{"ok":true}' }]);
  assert.equal(out.calls.length, 2);
  assert.match(out.log[0], /filed/);
  const twice = await run([
    { status: 502, body: '' },
    { status: 502, body: '' }
  ]);
  assert.match(twice.error[0], /NOT FILED: 9 HTTP 502/);
});

test('campaign tags reach the script, cut to a sane length', async () => {
  const out = await run([{ body: '{"ok":true}' }], {
    utm_source: 'instagram',
    utm_campaign: 'x'.repeat(500),
    utm_medium: ''
  });
  const { fields } = out.calls[0].submission;
  assert.equal(fields.utm_source, 'instagram');
  assert.equal(fields.utm_campaign.length, 100);
  assert.ok(!('utm_medium' in fields));
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'])
    assert.ok(gs.LEAD_COLUMNS.includes(k));
});
