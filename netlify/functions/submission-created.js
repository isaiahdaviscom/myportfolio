/**
 * Netlify runs this function for every verified (non-spam) form submission
 * (MCMP v2 phase 6C). It forwards studio inquiries to the Google Apps Script in
 * the studio account, which files the lead, works out the estimate privately and
 * prepares a Gmail draft. Nothing is sent to the visitor from here.
 *
 * Off until both environment variables exist (Netlify → Project configuration →
 * Environment variables), so deploys without them do nothing:
 *   INTAKE_URL     the Apps Script web app URL (a test sheet's for develop)
 *   INTAKE_SECRET  a long random string, also saved in the script's properties
 *
 * The submission is already stored in Netlify Forms and emailed to you, so a
 * failure here never loses an inquiry: it is logged (without personal data) and
 * the Apps Script's daily backfill can pick it up.
 */

/** Only these fields are forwarded; anything else in the payload is dropped. */
const FIELDS = ['name', 'email', 'company', 'budget', 'timeline', 'message', 'consent'];

/**
 * @param {Record<string, unknown>} data Netlify's "data" object for the submission
 * @returns {Record<string, string | string[]>}
 */
function pick(data) {
  /** @type {Record<string, string | string[]>} */
  const out = {};
  const text = v => String(v ?? '').slice(0, 5000);
  for (const key of FIELDS) if (data[key] != null) out[key] = text(data[key]);
  // checkboxes arrive as arrays or a single value
  for (const key of ['goal', 'service']) {
    const v = data[key];
    if (v != null) out[key] = (Array.isArray(v) ? v : [v]).map(text);
  }
  for (const [key, v] of Object.entries(data)) if (/^size-[a-z-]+$/.test(key)) out[key] = text(v);
  return out;
}

exports.pick = pick;

exports.handler = async event => {
  const { INTAKE_URL, INTAKE_SECRET } = process.env;
  let payload;
  try {
    payload = JSON.parse(event.body || '{}').payload || {};
  } catch {
    return { statusCode: 400, body: 'Bad payload' };
  }
  if (payload.form_name !== 'studio-inquiry')
    return { statusCode: 200, body: 'Not a studio inquiry' };
  if (!INTAKE_URL || !INTAKE_SECRET) {
    console.log('studio intake: INTAKE_URL / INTAKE_SECRET not set; skipped', payload.id);
    return { statusCode: 200, body: 'Intake not configured' };
  }

  const body = JSON.stringify({
    secret: INTAKE_SECRET,
    submission: {
      id: String(payload.id || ''),
      created_at: String(payload.created_at || ''),
      site: String(payload.site_url || ''),
      referrer: String(payload.data?.referrer || ''),
      fields: pick(payload.data || {})
    }
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // Apps Script answers with a redirect to the result; fetch follows it
    const res = await fetch(INTAKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: controller.signal
    });
    console.log('studio intake:', payload.id, 'HTTP', res.status);
  } catch (err) {
    console.log('studio intake failed:', payload.id, err instanceof Error ? err.name : 'error');
  } finally {
    clearTimeout(timer);
  }
  // never fail the submission: it is already safe in Netlify Forms
  return { statusCode: 200, body: 'ok' };
};
