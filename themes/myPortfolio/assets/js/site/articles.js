// @ts-check
/**
 * Articles: the blog list filter and the contrast demo. Both are hidden or static in
 * the HTML and only become interactive here, so pages make sense without JavaScript.
 * Loaded by partials/article-script.html on pages that have one of them.
 */
(() => {
  /** WCAG relative luminance of #rrggbb. @param {string} hex */
  const luminance = hex =>
    [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0);

  /** @param {string} a @param {string} b */
  const contrast = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };

  /** Two decimals, but never rounded up to a limit it misses. @param {number} r */
  const show = r => {
    const rounded = Number(r.toFixed(2));
    const misleads = [3, 4.5].some(limit => r < limit && rounded >= limit);
    return (misleads ? Math.floor(r * 100) / 100 : rounded).toFixed(2);
  };

  document.querySelectorAll('[data-contrast-demo]').forEach(demo => {
    const controls = /** @type {HTMLElement} */ (demo.querySelector('[data-controls]'));
    const sample = /** @type {HTMLElement} */ (demo.querySelector('[data-sample]'));
    const ratio = /** @type {HTMLElement} */ (demo.querySelector('[data-ratio]'));
    const status = /** @type {HTMLElement} */ (demo.querySelector('[data-status]'));
    const value = (/** @type {string} */ name) =>
      /** @type {HTMLInputElement} */ (controls.querySelector(`[name="${name}"]`)).value;

    const update = () => {
      const r = contrast(value('text'), value('background'));
      sample.style.setProperty('--demo-text', value('text'));
      sample.style.setProperty('--demo-bg', value('background'));
      ratio.textContent = show(r);
      demo.querySelectorAll('[data-needs]').forEach(el => {
        el.textContent = r >= Number(el.getAttribute('data-needs')) ? 'passes' : 'fails';
      });
      return r;
    };
    controls.addEventListener('input', update);
    // announce once a colour is settled, not on every step of the picker
    controls.addEventListener('change', () => {
      const r = update();
      status.textContent = `Contrast ${show(r)} to 1. Normal text ${r >= 4.5 ? 'passes' : 'fails'}, large text ${r >= 3 ? 'passes' : 'fails'}.`;
    });
    controls.hidden = false;
  });

  const filter = document.querySelector('form[data-article-filter]');
  if (filter instanceof HTMLFormElement) {
    const cards = /** @type {HTMLElement[]} */ ([
      ...document.querySelectorAll('.blog-card[data-level]')
    ]);
    const status = /** @type {HTMLElement} */ (filter.querySelector('[role="status"]'));
    const apply = () => {
      const chosen = new FormData(filter);
      const level = chosen.get('level');
      const audience = String(chosen.get('audience') || '');
      cards.forEach(card => {
        card.hidden =
          Boolean(level && card.dataset.level !== level) ||
          Boolean(audience && !(card.dataset.audience || '').split(' ').includes(audience));
      });
      const shown = cards.filter(c => !c.hidden).length;
      status.textContent = shown
        ? `${shown} of ${cards.length} articles`
        : 'No articles match yet. Try another level or reader.';
    };
    filter.addEventListener('change', apply);
    filter.addEventListener('submit', e => e.preventDefault());
    filter.hidden = false;
    apply(); // the browser may restore earlier choices on Back
  }
})();
