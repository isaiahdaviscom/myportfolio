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
 * failure here never loses an inquiry. Apps Script answers HTTP 200 even when it
 * refuses a request, so success is read from its JSON answer, never the status.
 * Logs say what happened, without personal data. The script's daily check
 * (checkMissedInquiries in Intake.gs) emails you about any inquiry it never filed.
 */

/** Only these fields are forwarded; anything else in the payload is dropped. */
const FIELDS = ['name', 'email', 'company', 'budget', 'timeline', 'message', 'consent'];
/** Campaign tags of the link that brought the visitor (which post, which place). */
const CAMPAIGN = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];

/** Netlify stops the function at 10 s; leave room to log. */
const TIME_LIMIT = 9000;
/** Only retry when there is enough time left for the script to answer. */
const RETRY_MIN = 3000;

/**
 * @param {Record<string, unknown>} data Netlify's "data" object for the submission
 * @returns {Record<string, string | string[]>}
 */
function pick(data) {
  /** @type {Record<string, string | string[]>} */
  const out = {};
  const text = v => String(v ?? '').slice(0, 5000);
  for (const key of FIELDS) if (data[key] != null) out[key] = text(data[key]);
  for (const key of CAMPAIGN) if (data[key]) out[key] = text(data[key]).slice(0, 100);
  // checkboxes arrive as arrays or a single value
  for (const key of ['goal', 'service']) {
    const v = data[key];
    if (v != null) out[key] = (Array.isArray(v) ? v : [v]).map(text);
  }
  for (const [key, v] of Object.entries(data)) if (/^size-[a-z-]+$/.test(key)) out[key] = text(v);
  return out;
}

/**
 * One attempt. `retry` is true only for failures that a second try can fix;
 * a retry is safe because the script skips submission ids it has filed.
 * @param {string} url
 * @param {string} body
 * @param {number} ms
 * @returns {Promise<{ok: boolean, retry: boolean, note: string}>}
 */
async function send(url, body, ms) {
  try {
    // Apps Script answers with a redirect to the result; fetch follows it
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: AbortSignal.timeout(ms)
    });
    const answer = await res.text();
    if (res.status >= 500) return { ok: false, retry: true, note: `HTTP ${res.status}` };
    /** @type {{ok?: boolean, duplicate?: boolean, error?: string}} */
    let result;
    try {
      result = JSON.parse(answer);
    } catch {
      // a Google sign-in or error page: the web app isn't deployed for "Anyone", or it crashed
      return { ok: false, retry: false, note: `HTTP ${res.status}, answer is not JSON` };
    }
    if (result?.ok === true)
      return { ok: true, retry: false, note: result.duplicate ? 'already filed' : 'filed' };
    return { ok: false, retry: false, note: `refused: ${String(result?.error || 'no reason')}` };
  } catch (err) {
    const name = err instanceof Error ? err.name : 'error';
    if (name === 'TimeoutError')
      return { ok: false, retry: false, note: 'no answer in time (it may still have been filed)' };
    return { ok: false, retry: true, note: name };
  }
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

  const start = Date.now();
  let result = await send(INTAKE_URL, body, TIME_LIMIT);
  const left = TIME_LIMIT - (Date.now() - start);
  if (result.retry && left > RETRY_MIN) result = await send(INTAKE_URL, body, left);
  if (result.ok) console.log('studio intake:', payload.id, result.note);
  else console.error('studio intake NOT FILED:', payload.id, result.note);
  // never fail the submission: it is already safe in Netlify Forms
  return { statusCode: 200, body: 'ok' };
};
