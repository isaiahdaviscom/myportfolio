/**
 * Analytics events (MCMP v2 5B.8), pushed to the Tag Manager dataLayer.
 *
 * - Nothing is pushed unless the visitor has accepted analytics cookies: the
 *   consent script marks <html data-consent-analytics="granted">. Without
 *   consent Tag Manager never loads, and these events are not even queued.
 * - Events carry categories only (where a link sits, which audience, a project
 *   id), never names, email addresses, messages or other personal data.
 *
 * Events: cta_click, audience_navigation, case_study_view, service_view,
 * studio_inquiry, professional_inquiry, resume_download.
 * Markup: data-cta="<location>" on calls to action; data-event="<name>" with
 * data-event-* parameters on other tracked controls; a hidden
 * [data-page-event] element for once-per-page events.
 */

const granted = () => document.documentElement.getAttribute('data-consent-analytics') === 'granted';

/** Studio pages and the studio block are wrapped in data-brand="studio". */
const audienceOf = (/** @type {Element} */ el) =>
  el.closest('[data-brand="studio"]') ? 'studio' : 'professional';

const STUDIO_PATH = /^\/studio(\/|$)/;
/** Page events take the audience from the address: /studio/ pages are the studio. */
const pageAudience = () => (STUDIO_PATH.test(location.pathname) ? 'studio' : 'professional');

/** data-event-foo-bar="x" becomes { foo_bar: "x" } */
function params(/** @type {HTMLElement} */ el) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [key, value] of Object.entries(el.dataset)) {
    if (key.startsWith('event') && key !== 'event') {
      const name = key
        .slice(5)
        .replace(/[A-Z]/g, c => `_${c.toLowerCase()}`)
        .replace(/^_/, '');
      out[name] = value || '';
    }
  }
  return out;
}

/**
 * Push one event when analytics are allowed. Returns whether it was pushed.
 * @param {string} event
 * @param {Record<string, string>} [data]
 */
export function track(event, data = {}) {
  if (!granted()) return false;
  const w = /** @type {any} */ (window);
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event, ...data });
  return true;
}

function onClick(/** @type {MouseEvent} */ e) {
  const target = /** @type {Element} */ (e.target);
  if (!(target instanceof Element)) return;

  const cta = /** @type {HTMLElement | null} */ (target.closest('[data-cta]'));
  if (cta)
    track('cta_click', { cta_location: cta.dataset.cta || '', audience_context: audienceOf(cta) });

  const tracked = /** @type {HTMLElement | null} */ (target.closest('[data-event]'));
  if (tracked)
    track(tracked.dataset.event || '', {
      ...params(tracked),
      audience_context: audienceOf(tracked)
    });

  // moving between the professional site and the studio
  const link = /** @type {HTMLAnchorElement | null} */ (target.closest('a[href]'));
  if (link && link.origin === location.origin) {
    const from = STUDIO_PATH.test(location.pathname) ? 'studio' : 'professional';
    const to = STUDIO_PATH.test(link.pathname) ? 'studio' : 'professional';
    if (from !== to) track('audience_navigation', { from_audience: from, to_audience: to });
  }
}

/** Once-per-page events: now if allowed, or as soon as the visitor accepts. */
function pageEvents() {
  const marks = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('[data-page-event]')]);
  if (!marks.length) return;
  const send = () =>
    marks.forEach(m =>
      track(m.dataset.pageEvent || '', { ...params(m), audience_context: pageAudience() })
    );
  if (granted()) return send();
  const later = () => {
    if (!granted()) return;
    window.removeEventListener('site:consent-updated', later);
    send();
  };
  window.addEventListener('site:consent-updated', later);
}

document.addEventListener('click', onClick, { capture: true });
// after load, so the consent script has already marked a returning visitor's choice
if (document.readyState === 'complete') pageEvents();
else window.addEventListener('load', pageEvents, { once: true });
/** @type {any} */ (window).siteTrack = track;
