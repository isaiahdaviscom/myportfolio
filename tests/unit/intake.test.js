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
    '\nthis.money = money; this.parseMatrix = parseMatrix; this.estimate = estimate;',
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

test('a size without a service uses the goal’s first service; "not sure" spans the range', () => {
  const p = gs.parseMatrix(ROWS);
  assert.equal(gs.estimate({ goal: ['A new website'], 'size-website': 'premium' }, p).min, 2500);
  const unsure = gs.estimate({ goal: ['A new website'], 'size-website': 'not sure' }, p);
  assert.deepEqual([unsure.min, unsure.max], [800, 2500]);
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
    return { status: 200 };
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
