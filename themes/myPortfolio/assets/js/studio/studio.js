/**
 * Instagram preview studio (development only). Builds export-size images in the
 * browser, previews them on Instagram-like surfaces and downloads them. Nothing
 * leaves the browser.
 */
import './studio.css';
import { SPECS } from './specs.js';
import { loadImage, renderCrop, textSlide } from './render.js';
import { renderView } from './views.js';

/** @typedef {{img:HTMLImageElement, zoom:number, focusX:number, focusY:number, alt:string, out:string, generated?:{eyebrow:string,title:string,summary:string,image?:string}}} Slide */

const root = /** @type {HTMLElement} */ (document.querySelector('[data-studio]'));

/** @param {string} sel */
const $ = sel => /** @type {any} */ (root.querySelector(sel));

const content = JSON.parse($('[data-studio-content]').textContent);
const STORE = 'studio-draft';

const state = {
  format: 'post',
  ratio: '4:5',
  /** @type {Slide[]} */
  slides: [],
  active: 0,
  view: 'feed',
  expanded: false
};

const size = () => SPECS.sizes[state.format === 'reel' ? 'reel' : state.ratio];

/* ── Rendering ─────────────────────────────────────────────────────────── */

async function rerender(slide) {
  if (slide.generated) {
    const g = slide.generated;
    const source = await textSlide({
      size: size(),
      eyebrow: g.eyebrow,
      title: g.title,
      summary: g.summary,
      image: g.image ? await loadImage(g.image) : undefined
    });
    slide.img = await loadImage(source);
  }
  slide.out = renderCrop(slide.img, size(), slide);
}

async function rerenderAll() {
  await Promise.all(state.slides.map(rerender));
  draw();
}

const viewState = () => ({
  handle: $('[data-handle]').value.trim().replace(/^@/, ''),
  format: state.format,
  ratio: state.ratio,
  caption: $('[data-caption]').value,
  keywords: $('[data-keywords]').value.trim(),
  guides: $('[data-guides]').checked,
  images: (state.format === 'reel' ? state.slides.slice(0, 1) : state.slides).map(s => s.out),
  alts: state.slides.map(s => s.alt),
  active: state.active,
  placeholders: content.cases.map(c => ({ image: c.image, title: c.title })),
  expanded: state.expanded
});

/** Plain-language checks against Instagram's limits. */
function checks(v) {
  const out = [];
  const add = (ok, text) => out.push({ ok, text });
  const tags = v.caption.match(/#[\p{L}\p{N}_]+/gu) || [];
  add(
    state.slides.length > 0,
    state.slides.length
      ? `${v.images.length} image${v.images.length > 1 ? 's' : ''} ready at ${size().w} × ${size().h}`
      : 'Add at least one image'
  );
  if (state.slides.length > SPECS.slideMax)
    add(false, `Carousels hold at most ${SPECS.slideMax} slides`);
  const soft = state.slides.filter(
    s =>
      !s.generated &&
      Math.min(s.img.naturalWidth / size().w, s.img.naturalHeight / size().h) * (1 / s.zoom) < 0.9
  );
  if (soft.length)
    add(
      false,
      `${soft.length} image${soft.length > 1 ? 's are' : ' is'} smaller than the export size and may look soft`
    );
  add(
    v.caption.length <= SPECS.captionMax,
    `Caption ${v.caption.length} of ${SPECS.captionMax} characters`
  );
  add(tags.length <= SPECS.hashtagMax, `${tags.length} of ${SPECS.hashtagMax} hashtags`);
  const missingAlt = state.slides.filter(s => !s.alt.trim()).length;
  if (state.slides.length)
    add(
      missingAlt === 0,
      missingAlt
        ? `${missingAlt} slide${missingAlt > 1 ? 's' : ''} missing alt text`
        : 'Every slide has alt text'
    );
  if (v.keywords) {
    const opening = v.caption.slice(0, SPECS.captionPreview).toLowerCase();
    const found = v.keywords
      .toLowerCase()
      .split(/\s+/)
      .some(w => opening.includes(w));
    add(
      found,
      found
        ? 'Search phrase appears in the opening line'
        : 'Put a word of your search phrase in the first 125 characters'
    );
  }
  return out;
}

function draw() {
  const v = viewState();
  $('[data-phone]').innerHTML = renderView(state.view, v);
  $('[data-checks]').innerHTML = checks(v)
    .map(
      c =>
        `<li class="${c.ok ? 'is-ok' : 'is-warn'}">${c.ok ? '✓' : '!'} <span>${c.text.replace(/</g, '&lt;')}</span></li>`
    )
    .join('');
  $('[data-count]').textContent = `${v.caption.length}/${SPECS.captionMax}`;
  $('[data-ratio-field]').hidden = state.format === 'reel';
  drawSlideList();
}

function drawSlideList() {
  $('[data-slides]').innerHTML = state.slides
    .map(
      (s, i) =>
        `<li><button type="button" data-slide="${i}" aria-pressed="${i === state.active}" aria-label="Slide ${i + 1}"><img src="${s.out}" alt=""></button></li>`
    )
    .join('');
  const s = state.slides[state.active];
  $('[data-slide-controls]').hidden = !s;
  if (!s) return;
  $('[data-zoom]').value = String(s.zoom);
  $('[data-focus-x]').value = String(s.focusX);
  $('[data-focus-y]').value = String(s.focusY);
  if (document.activeElement !== $('[data-alt]')) $('[data-alt]').value = s.alt;
}

/* ── Content ───────────────────────────────────────────────────────────── */

const newSlide = (img, extra = {}) => ({
  img,
  zoom: 1,
  focusX: 0.5,
  focusY: 0.5,
  alt: '',
  out: '',
  ...extra
});

/** @param {FileList|File[]} files */
async function addFiles(files) {
  for (const file of Array.from(files)) {
    if (!file.type.startsWith('image/')) {
      status(`${file.name} is not an image. For a Reel, add a cover image or a saved frame.`);
      continue;
    }
    // data: URLs (not blob:) so the page's Content Security Policy allows them
    const data = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
    const slide = newSlide(await loadImage(/** @type {string} */ (data)));
    await rerender(slide);
    state.slides.push(slide);
  }
  state.active = Math.max(state.slides.length - 1, 0);
  draw();
}

async function generated(eyebrow, title, summary, image, alt) {
  const slide = newSlide(null, { generated: { eyebrow, title, summary, image }, alt });
  await rerender(slide);
  return slide;
}

const hashtags = tags =>
  tags
    .slice(0, SPECS.hashtagMax)
    .map(t => `#${t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')}`)
    .join(' ');

/** Start a draft from a case study (one slide) or a blog series (a carousel). */
async function fromSource(value) {
  if (!value) return;
  const [kind, index] = value.split(':');
  if (kind === 'case') {
    const c = content.cases[Number(index)];
    state.slides = [
      await generated('Case study', c.title, c.summary, c.image, `${c.title}: ${c.summary}`)
    ];
    $('[data-caption]').value =
      `${c.title}: ${c.summary}\n\nRead the case study: ${c.url.replace('https://', '')}\n\n${hashtags(c.tags)}`;
    $('[data-keywords]').value = c.title.toLowerCase();
  } else {
    const s = content.series[Number(index)];
    const parts = s.parts.map((p, i) => ({
      ...p,
      short: p.summary.replace(/^Part \d+ of \d+\s*[—-]\s*/, ''),
      n: i + 1
    }));
    state.slides = [
      await generated(
        `${parts.length}-part series`,
        s.name,
        'Swipe for each part →',
        undefined,
        `Cover slide: ${s.name}, a ${parts.length}-part series`
      )
    ];
    for (const p of parts)
      state.slides.push(
        await generated(
          `Part ${p.n} of ${parts.length}`,
          p.title,
          p.short,
          undefined,
          `Part ${p.n}: ${p.title}`
        )
      );
    const tags = [...new Set(parts.flatMap(p => p.tags))];
    $('[data-caption]').value =
      `${s.name}: ${parts.length} posts on how I build and document a design system.\n\n${parts.map(p => `${p.n}. ${p.title}`).join('\n')}\n\nRead them on isaiahdavis.com/posts\n\n${hashtags(tags)}`;
    $('[data-keywords]').value = 'design system';
    state.format = 'post';
    /** @type {HTMLInputElement} */ (
      root.querySelector('input[name="format"][value="post"]')
    ).checked = true;
  }
  state.active = 0;
  save();
  draw();
}

/* ── Export ────────────────────────────────────────────────────────────── */

const status = text => ($('[data-status]').textContent = text);

async function download() {
  const slides = state.format === 'reel' ? state.slides.slice(0, 1) : state.slides;
  if (!slides.length) return status('Add an image first.');
  for (const [i, s] of slides.entries()) {
    const a = document.createElement('a');
    a.href = s.out;
    a.download = `${state.format === 'reel' ? 'reel-cover' : 'instagram'}-${String(i + 1).padStart(2, '0')}.jpg`;
    document.body.append(a);
    a.click();
    a.remove();
    await new Promise(r => setTimeout(r, 250));
  }
  status(
    `Downloaded ${slides.length} file${slides.length > 1 ? 's' : ''} at ${size().w} × ${size().h}. Upload them in order.`
  );
}

async function copy(what) {
  const text =
    what === 'alt'
      ? state.slides.map((s, i) => `Slide ${i + 1}: ${s.alt}`).join('\n')
      : $('[data-caption]').value;
  try {
    await navigator.clipboard.writeText(text);
    status(
      what === 'alt'
        ? 'Alt text copied. In Instagram: Advanced settings → Write alt text.'
        : 'Caption copied.'
    );
  } catch {
    status('Copy failed: select the text and copy it manually.');
  }
}

/* ── Draft (text and settings only; images are not stored) ─────────────── */

function save() {
  try {
    localStorage.setItem(
      STORE,
      JSON.stringify({
        handle: $('[data-handle]').value,
        caption: $('[data-caption]').value,
        keywords: $('[data-keywords]').value,
        ratio: state.ratio
      })
    );
  } catch {
    // storage unavailable (private window): the draft just isn't kept
  }
}

function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || '{}');
    $('[data-handle]').value = d.handle || '';
    $('[data-caption]').value = d.caption || '';
    $('[data-keywords]').value = d.keywords || '';
    if (d.ratio && SPECS.sizes[d.ratio]) state.ratio = d.ratio;
    $('[data-ratio]').value = state.ratio;
  } catch {
    // ignore a damaged draft
  }
}

/* ── Events ────────────────────────────────────────────────────────────── */

function selectView(view) {
  state.view = view;
  root.querySelectorAll('[role="tab"]').forEach(t => {
    const tab = /** @type {HTMLElement} */ (t);
    const on = tab.dataset.view === view;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on) $('[data-phone]').setAttribute('aria-labelledby', tab.id);
  });
  draw();
}

function move(step) {
  const j = state.active + step;
  if (j < 0 || j >= state.slides.length) return;
  [state.slides[state.active], state.slides[j]] = [state.slides[j], state.slides[state.active]];
  state.active = j;
  draw();
}

let cropTimer;
function crop(key, value) {
  const s = state.slides[state.active];
  if (!s) return;
  s[key] = Number(value);
  clearTimeout(cropTimer);
  cropTimer = setTimeout(() => {
    s.out = renderCrop(s.img, size(), s);
    draw();
  }, 60);
}

function bind() {
  $('[data-source]').addEventListener('change', e => fromSource(e.target.value));
  $('[data-files]').addEventListener('change', e => {
    addFiles(e.target.files);
    e.target.value = '';
  });
  root.querySelectorAll('input[name="format"]').forEach(r =>
    r.addEventListener('change', e => {
      state.format = /** @type {HTMLInputElement} */ (e.target).value;
      if (state.format === 'reel' && state.view === 'feed') selectView('reels');
      rerenderAll();
    })
  );
  $('[data-ratio]').addEventListener('change', e => {
    state.ratio = e.target.value;
    save();
    rerenderAll();
  });
  for (const sel of ['[data-handle]', '[data-caption]', '[data-keywords]']) {
    $(sel).addEventListener('input', () => {
      save();
      draw();
    });
  }
  $('[data-guides]').addEventListener('change', draw);
  $('[data-alt]').addEventListener('input', e => {
    if (state.slides[state.active]) state.slides[state.active].alt = e.target.value;
    draw();
  });
  $('[data-zoom]').addEventListener('input', e => crop('zoom', e.target.value));
  $('[data-focus-x]').addEventListener('input', e => crop('focusX', e.target.value));
  $('[data-focus-y]').addEventListener('input', e => crop('focusY', e.target.value));
  $('[data-editor]').addEventListener('submit', e => e.preventDefault());

  root.addEventListener('click', e => {
    const el = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!el) return;
    if (el.dataset.view) selectView(el.dataset.view);
    else if (el.dataset.slide) {
      state.active = Number(el.dataset.slide);
      draw();
    } else if (el.dataset.step) {
      state.active += Number(el.dataset.step);
      draw();
    } else if (el.dataset.move) move(Number(el.dataset.move));
    else if (el.hasAttribute('data-remove')) {
      state.slides.splice(state.active, 1);
      state.active = Math.max(state.active - 1, 0);
      draw();
    } else if (el.hasAttribute('data-more')) {
      state.expanded = true;
      draw();
    } else if (el.hasAttribute('data-download')) download();
    else if (el.dataset.copy) copy(el.dataset.copy);
  });

  // arrow keys move between preview tabs
  $('[role="tablist"]').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const order = ['feed', 'profile', 'reels', 'search'];
    const next = order[(order.indexOf(state.view) + (e.key === 'ArrowRight' ? 1 : 3)) % 4];
    selectView(next);
    $(`#tab-${next}`).focus();
  });

  const drop = $('[data-drop]');
  drop.addEventListener('dragover', e => e.preventDefault());
  drop.addEventListener('drop', e => {
    e.preventDefault();
    addFiles(e.dataTransfer.files);
  });
}

const select = $('[data-source]');
const group = (label, items, kind) => {
  if (!items.length) return;
  const g = document.createElement('optgroup');
  g.label = label;
  items.forEach((item, i) => g.append(new Option(item.title || item.name, `${kind}:${i}`)));
  select.append(g);
};
group('Blog series (carousel)', content.series, 'series');
group('Case studies', content.cases, 'case');
restore();
bind();
draw();
