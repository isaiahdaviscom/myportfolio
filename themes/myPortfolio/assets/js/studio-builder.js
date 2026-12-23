/**
 * Studio project builder (/studio/contact/): turns the inquiry form's three
 * fieldsets into steps with a progress bar and a live "Your project" summary.
 *
 * Progressive enhancement: without this script every step shows on one page and
 * the form posts as normal HTML. Nothing here sends data anywhere; Netlify Forms
 * receives the normal form submission.
 *
 * - Step 1 needs at least one goal.
 * - Step 2 shows only the chosen goals, and clears inputs of goals that are not
 *   chosen, so they are never submitted. Skipped when no goal has a size.
 * - The size cards show the first chosen service's packages (or the goal's
 *   default service), from the JSON the template embeds.
 * - ?goal=<id> preselects a goal (links from the services page).
 */

carryCampaign();

/**
 * Keep a link's campaign tags (?utm_…) with the visitor from the landing page to the
 * form, so an inquiry records which post brought it. The tags travel in the studio
 * links themselves: nothing is stored on the device, so no consent is involved.
 */
function carryCampaign() {
  const here = new URLSearchParams(location.search);
  const tags = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']
    .map(k => [k, (here.get(k) || '').replace(/[^\w .-]/g, '').slice(0, 100)])
    .filter(([, v]) => v);
  if (!tags.length) return;
  document.querySelectorAll('a[href^="/studio/"]').forEach(el => {
    const a = /** @type {HTMLAnchorElement} */ (el);
    const url = new URL(a.href);
    tags.forEach(([k, v]) => url.searchParams.set(k, v));
    a.href = url.pathname + url.search + url.hash;
  });
  tags.forEach(([k, v]) => {
    const field = document.querySelector(`input[data-campaign-field][name="${k}"]`);
    if (field instanceof HTMLInputElement) field.value = v;
  });
}

const root = /** @type {HTMLFormElement | null} */ (document.querySelector('[data-builder]'));

if (root) init(root);

/** @param {HTMLFormElement} form */
function init(form) {
  const $ = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (form.querySelector(sel));
  const $$ = (/** @type {string} */ sel) =>
    /** @type {HTMLElement[]} */ ([...form.querySelectorAll(sel)]);
  /** @type {Record<string, {label:string, primary:string, services:Record<string,{name:string,tiers:string[],packages:Record<string,string[]>}>}>} */
  const data = JSON.parse($('[data-builder-data]').textContent || '{}');
  const steps = $$('[data-step]');
  const goalInputs = /** @type {HTMLInputElement[]} */ ($$('input[name="goal"]'));
  const error = $('[data-builder-error]');
  let current = 1;

  form.classList.add('is-enhanced');
  $('[data-builder-progress]').hidden = false;
  $('[data-builder-summary]').hidden = false;

  const chosen = () => goalInputs.filter(i => i.checked).map(i => i.dataset.goal || '');
  const panels = () => $$('[data-goal-panel]');

  // navigation buttons, added only when the script runs
  steps.forEach((step, i) => {
    const nav = document.createElement('div');
    nav.className = 'builder__nav';
    if (i > 0) nav.append(button('Back', 'builder__back btn-secondary', () => go(previous(i + 1))));
    if (i < steps.length - 1)
      nav.append(button('Continue', 'builder__next btn-primary', () => next(i + 1)));
    else {
      const submit = /** @type {HTMLElement} */ (step.querySelector('.builder__submit'));
      nav.append(submit);
    }
    step.append(nav);
  });

  /** @param {string} label @param {string} cls @param {() => void} onClick */
  function button(label, cls, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  /** Goals chosen that have something to size (a tier choice or several services). */
  const sizable = () => chosen().filter(id => form.querySelector(`[data-goal-panel="${id}"]`));

  /** @param {number} from */
  function previous(from) {
    return from === 3 && !sizable().length ? 1 : from - 1;
  }

  /** @param {number} from */
  function next(from) {
    if (from === 1) {
      if (!chosen().length) {
        error.textContent = 'Choose at least one, or "Not sure yet".';
        /** @type {HTMLElement} */ (goalInputs[0]).focus();
        return;
      }
      error.textContent = '';
      syncPanels();
      if (!sizable().length) return go(3);
    }
    go(from + 1);
  }

  /** @param {number} n */
  function go(n) {
    current = n;
    steps.forEach(s => (s.hidden = Number(s.dataset.step) !== n));
    $$('[data-progress]').forEach(li => {
      const p = Number(li.dataset.progress);
      li.classList.toggle('is-done', p < n);
      if (p === n) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    const title = /** @type {HTMLElement} */ (steps[n - 1].querySelector('.builder__title'));
    form.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    });
    title.focus({ preventScroll: true });
  }

  /** Show panels for chosen goals; reset the others so they are not submitted. */
  function syncPanels() {
    const ids = chosen();
    panels().forEach(panel => {
      const on = ids.includes(panel.dataset.goalPanel || '');
      panel.hidden = !on;
      if (!on) {
        // nothing from a goal that isn't chosen is submitted
        panel.querySelectorAll('input').forEach(i => {
          if (i instanceof HTMLInputElement) i.checked = false;
        });
      }
    });
    $('[data-builder-empty]').hidden = sizable().length > 0;
    summary();
  }

  /** Size cards follow the first chosen service of a goal, if it has three tiers. */
  /** @param {HTMLElement} panel */
  function updateTiers(panel) {
    const goal = data[panel.dataset.goalPanel || ''];
    if (!goal) return;
    const picked = [...panel.querySelectorAll('input[data-service]:checked')]
      .map(i => /** @type {HTMLInputElement} */ (i).dataset.service || '')
      .find(id => goal.services[id]?.tiers.length === 3);
    const id = picked || goal.primary;
    const service = goal.services[id];
    if (!service) return;
    panel.querySelectorAll('[data-tier-list]').forEach(list => {
      const tier = /** @type {HTMLElement} */ (list).dataset.tierList || '';
      list.replaceChildren(
        ...(service.packages[tier] || []).map(text => {
          const li = document.createElement('li');
          li.textContent = text;
          return li;
        })
      );
    });
    const shown = panel.querySelector('[data-shown-for]');
    if (shown && Object.keys(goal.services).length > 1)
      shown.textContent = `· shown for ${service.name}`;
  }

  function summary() {
    const list = $('[data-summary-list]');
    const items = chosen().map(id => {
      const input = goalInputs.find(i => i.dataset.goal === id);
      const panel = form.querySelector(`[data-goal-panel="${id}"]`);
      const size = /** @type {HTMLInputElement | null} */ (
        panel?.querySelector('input[type="radio"]:checked') || null
      );
      const services = panel ? panel.querySelectorAll('input[data-service]:checked').length : 0;
      const parts = [];
      if (size && size.value !== 'not sure')
        parts.push(size.value[0].toUpperCase() + size.value.slice(1));
      if (services) parts.push(`${services} service${services > 1 ? 's' : ''}`);
      const li = document.createElement('li');
      const strong = document.createElement('strong');
      strong.textContent = input ? input.value : id;
      li.append(strong);
      if (parts.length) li.append(` · ${parts.join(' · ')}`);
      return li;
    });
    list.replaceChildren(...items);
    $('[data-summary-empty]').hidden = items.length > 0;
  }

  form.addEventListener('change', e => {
    const t = /** @type {HTMLInputElement} */ (e.target);
    if (t.name === 'goal') error.textContent = '';
    if (t.dataset.service) updateTiers(/** @type {HTMLElement} */ (t.closest('[data-goal-panel]')));
    summary();
  });

  // links from the services page: /studio/contact/?goal=website
  const wanted = new URLSearchParams(location.search).get('goal');
  const preset = goalInputs.find(i => i.dataset.goal === wanted);
  if (preset) preset.checked = true;

  steps.forEach(s => (s.hidden = Number(s.dataset.step) !== 1));
  $$('[data-progress]').forEach(li =>
    li.toggleAttribute('aria-current', li.dataset.progress === '1')
  );
  form.querySelector('[data-progress="1"]')?.setAttribute('aria-current', 'step');
  summary();
  void current;
}
