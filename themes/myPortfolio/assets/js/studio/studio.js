/**
 * Instagram preview studio (development only). Builds export-size images in the
 * browser, previews them on Instagram-like surfaces and downloads them. Nothing
 * leaves the browser.
 */
import './studio.css';
import { SPECS } from './specs.js';
import { fitSlide, hookSlide, loadImage, renderCrop, textSlide } from './render.js';
import { icon, renderView } from './views.js';

/**
 * @typedef {{kind:'text'|'hook'|'fit', eyebrow?:string, title?:string, summary?:string, image?:string, source?:HTMLImageElement, hook?:string}} Generated
 * @typedef {{img:HTMLImageElement, zoom:number, focusX:number, focusY:number, alt:string, out:string, generated?:Generated, opening?:boolean}} Slide
 */

const root = /** @type {HTMLElement} */ (document.querySelector('[data-studio]'));

/** @param {string} sel */
const $ = sel => /** @type {any} */ (root.querySelector(sel));

const content = JSON.parse($('[data-studio-content]').textContent);
const STORE = 'studio-draft';

const state = {
  format: 'post',
  ratio: '4:5',
  /** 'own', 'case:N' or 'series:N' */
  source: 'own',
  opening: 'straight',
  /** @type {Slide[]} */
  slides: [],
  active: 0,
  view: 'feed',
  expanded: false
};

const size = () =>
  SPECS.sizes[state.format === 'reel' || state.format === 'story' ? state.format : state.ratio];
const bottomInset = () => (state.format === 'story' ? SPECS.storySafe.bottom : 0);

/* ── Project ID ────────────────────────────────────────────────────────── */

const projects = [...content.cases, ...content.series].filter(p => p.code);
const project = () => projects.find(p => p.code === $('[data-project]').value);
const shortLink = p => (p ? `isaiahdavis.com/${p.short}` : 'isaiahdavis.com');
const footer = () => {
  const p = project();
  return p ? `${p.code} · ${shortLink(p)}` : 'isaiahdavis.com';
};
const PROJECT_LINE = /^Project IDD-\d{3} → \S+\n?/gm;

/** Put the project reference in the caption, above any closing hashtags. */
function setProjectLine() {
  const p = project();
  const box = $('[data-caption]');
  let text = box.value
    .replace(PROJECT_LINE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
  if (p) {
    const line = `Project ${p.code} → ${shortLink(p)}`;
    const tags = text.match(/(\n\n|^)(#[^\n]+)$/);
    text = tags
      ? `${text.slice(0, tags.index)}\n\n${line}\n\n${tags[2]}`.trim()
      : `${text}${text ? '\n\n' : ''}${line}`;
  }
  box.value = text;
  $('[data-sticker-text]').value = shortLink(p);
}

/* ── Rendering ─────────────────────────────────────────────────────────── */

async function rerender(slide) {
  const g = slide.generated;
  if (g) {
    const image = g.source || (g.image ? await loadImage(g.image) : undefined);
    const source =
      g.kind === 'fit'
        ? fitSlide(image, size())
        : g.kind === 'hook'
          ? await hookSlide({
              size: size(),
              image,
              eyebrow: g.eyebrow,
              hook: g.hook,
              footer: footer(),
              bottomInset: bottomInset()
            })
          : await textSlide({
              size: size(),
              eyebrow: g.eyebrow,
              title: g.title,
              summary: g.summary,
              image,
              footer: footer(),
              bottomInset: bottomInset()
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
  caption: state.format === 'story' ? '' : $('[data-caption]').value,
  keywords: $('[data-keywords]').value.trim(),
  guides: $('[data-guides]').checked,
  images: (state.format === 'reel' ? state.slides.slice(0, 1) : state.slides).map(s => s.out),
  alts: state.slides.map(s => s.alt),
  active: state.active,
  placeholders: content.cases.map(c => ({ image: c.image, title: c.title })),
  expanded: state.expanded,
  sticker: {
    show: $('[data-sticker]').checked,
    text: $('[data-sticker-text]').value,
    y: Number($('[data-sticker-y]').value)
  },
  highlight: $('[data-highlight]').value.trim()
});

/** Plain-language checks against Instagram's limits. */
function checks(v) {
  const out = [];
  const add = (ok, text) => out.push({ ok, text });
  const story = state.format === 'story';
  const n = v.images.length;
  add(
    n > 0,
    n
      ? `${n} image${n > 1 ? 's' : ''} ready at ${size().w} × ${size().h}`
      : 'Add at least one image'
  );
  if (!story && state.slides.length > SPECS.slideMax)
    add(false, `Carousels hold at most ${SPECS.slideMax} slides`);
  const soft = state.slides.filter(
    s =>
      !s.generated &&
      Math.min(s.img.naturalWidth / size().w, s.img.naturalHeight / size().h) / s.zoom < 0.9
  );
  if (soft.length)
    add(
      false,
      `${soft.length} image${soft.length > 1 ? 's are' : ' is'} smaller than the export size and may look soft`
    );
  if (n) {
    const missing = state.slides.filter(s => !s.alt.trim()).length;
    add(
      missing === 0,
      missing
        ? `${missing} slide${missing > 1 ? 's' : ''} missing alt text`
        : 'Every slide has alt text'
    );
  }
  if (story) {
    if (v.sticker.show) {
      const top = (SPECS.storySafe.top / 1920) * 100;
      const bottom = 100 - (SPECS.storySafe.bottom / 1920) * 100;
      const clear = v.sticker.y > top && v.sticker.y < bottom;
      add(
        clear,
        clear
          ? 'Link sticker is clear of the top and bottom bars'
          : 'Move the link sticker away from the top and bottom bars'
      );
    }
    add(
      !!v.highlight,
      v.highlight
        ? `Save to the “${v.highlight}” Highlight so it stays on your profile`
        : 'Name a Highlight, or the Story disappears after 24 hours'
    );
    return out;
  }
  const tags = v.caption.match(/#[\p{L}\p{N}_]+/gu) || [];
  add(
    v.caption.length <= SPECS.captionMax,
    `Caption ${v.caption.length} of ${SPECS.captionMax} characters`
  );
  add(tags.length <= SPECS.hashtagMax, `${tags.length} of ${SPECS.hashtagMax} hashtags`);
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
        `<li class="${c.ok ? 'is-ok' : 'is-warn'}">${icon(c.ok ? 'check' : 'alert')}<span>${c.text.replace(/</g, '&lt;')}</span></li>`
    )
    .join('');
  const story = state.format === 'story';
  $('[data-count]').textContent = `${v.caption.length}/${SPECS.captionMax}`;
  $('[data-ratio-field]').hidden = state.format === 'reel' || story;
  $('[data-story-panel]').hidden = !story;
  $('[data-caption-field]').hidden = story;
  $('[data-keywords-field]').hidden = story;
  $('[data-hook-field]').hidden = state.opening === 'straight';
  $('#tab-feed').textContent = story ? 'Story' : 'Feed';
  const series = state.source.startsWith('series');
  $('[data-opening] option[value="story"]').disabled = series;
  $('[data-opening] option[value="title"]').textContent = series
    ? 'Title cover'
    : 'Image cover, then text';
  $('[data-opening-note]').textContent = series
    ? 'A series opens with a title cover or goes straight to part 1.'
    : state.opening === 'story' && state.source.startsWith('case')
      ? 'Slides come from the case study’s highlight cards or process steps.'
      : '';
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

/* ── Content and openings ──────────────────────────────────────────────── */

/** @returns {Slide} */
const newSlide = (img, extra = {}) => ({
  img,
  zoom: 1,
  focusX: 0.5,
  focusY: 0.5,
  alt: '',
  out: '',
  ...extra
});

async function made(generated, alt, extra = {}) {
  const slide = newSlide(null, { generated, alt, ...extra });
  await rerender(slide);
  return slide;
}

/** A short hook from a summary: its first clause, cut at a word near 70 characters. */
function firstSentence(text) {
  const clause = text.split(/[.:;!?](?:\s|$)/)[0].trim();
  return clause.length <= 70 ? clause : `${clause.slice(0, 70).replace(/\s+\S*$/, '')}…`;
}

/** Slides for a case study in the chosen opening style. */
async function caseSlides(c, opening, hook) {
  const plain = async alt => {
    const slide = newSlide(await loadImage(c.image), { alt });
    await rerender(slide);
    return slide;
  };
  if (opening !== 'story') {
    // the cover is the picture alone; the words follow, then the rest of the pictures
    const slides = [await plain(`${c.title}: ${c.summary}`)];
    if (opening === 'title') {
      slides.push(
        await made(
          {
            kind: 'text',
            eyebrow: c.code ? `Case study · ${c.code}` : 'Case study',
            title: hook || c.title,
            summary: c.summary,
            image: c.image
          },
          `Text slide: ${hook || c.title}. ${c.summary}`
        )
      );
    }
    for (const extra of c.more)
      slides.push(await made({ kind: 'fit', image: extra.src }, extra.alt || c.title));
    return slides;
  }
  const slides = [
    await made(
      { kind: 'hook', eyebrow: c.title, hook: hook || firstSentence(c.summary), image: c.image },
      `${c.title}: ${hook || firstSentence(c.summary)}`
    )
  ];
  for (const card of c.cards)
    slides.push(
      await made(
        { kind: 'text', eyebrow: card.eyebrow, title: card.title, summary: card.text },
        `${card.eyebrow}: ${card.title}`
      )
    );
  slides.push(
    await made(
      {
        kind: 'text',
        eyebrow: 'Read the case study',
        title: c.title,
        summary: shortLink(c.short ? c : undefined)
      },
      `Read the case study at ${shortLink(c.short ? c : undefined)}`
    )
  );
  return slides;
}

async function seriesSlides(s, opening, hook) {
  const parts = s.parts.map((p, i) => ({
    ...p,
    short: p.summary.replace(/^Part \d+ of \d+\s*[—-]\s*/, ''),
    n: i + 1
  }));
  const slides = [];
  if (opening !== 'straight') {
    slides.push(
      await made(
        {
          kind: 'text',
          eyebrow: `${parts.length}-part series`,
          title: hook || s.title,
          summary: 'Swipe for each part →'
        },
        `Cover slide: ${s.title}, a ${parts.length}-part series`
      )
    );
  }
  for (const p of parts)
    slides.push(
      await made(
        {
          kind: 'text',
          eyebrow: `Part ${p.n} of ${parts.length}`,
          title: p.title,
          summary: p.short
        },
        `Part ${p.n}: ${p.title}`
      )
    );
  return slides;
}

/** Own images: the opening is an extra slide built from the first image. */
async function ownOpening() {
  state.slides = state.slides.filter(s => !s.opening);
  const first = state.slides[0];
  const hook = $('[data-hook]').value.trim();
  if (!first || state.opening === 'straight' || !hook) return;
  const generated =
    state.opening === 'story'
      ? {
          kind: /** @type {const} */ ('hook'),
          eyebrow: project()?.code || 'New',
          hook,
          source: first.img
        }
      : {
          kind: /** @type {const} */ ('text'),
          eyebrow: project()?.code || 'New',
          title: hook,
          source: first.img
        };
  // a hook leads; a text slide follows the cover picture
  const at = state.opening === 'story' ? 0 : 1;
  state.slides.splice(at, 0, await made(generated, hook, { opening: true }));
}

let build = 0;

async function applyOpening() {
  const run = ++build;
  const [kind, index] = state.source.split(':');
  const hook = $('[data-hook]').value.trim();
  if (kind === 'own') await ownOpening();
  else {
    // projects with many pictures take a few seconds; a later choice wins
    status('Building slides…');
    const slides =
      kind === 'case'
        ? await caseSlides(content.cases[Number(index)], state.opening, hook)
        : await seriesSlides(content.series[Number(index)], state.opening, hook);
    if (run !== build) return;
    state.slides = slides;
    status(`${slides.length} slide${slides.length > 1 ? 's' : ''} ready.`);
  }
  state.active = 0;
  draw();
}

/** @param {FileList|File[]} files */
async function addFiles(files) {
  if (state.source !== 'own') {
    state.source = 'own';
    state.slides = [];
    $('[data-source]').value = '';
  }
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
  await ownOpening();
  state.active = state.opening === 'straight' ? Math.max(state.slides.length - 1, 0) : 0;
  draw();
}

const hashtags = tags =>
  tags
    .slice(0, SPECS.hashtagMax)
    .map(t => `#${t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')}`)
    .join(' ');

/** Start a draft from a case study or a blog series. */
async function fromSource(value) {
  state.source = value || 'own';
  if (!value) return draw();
  const [kind, index] = value.split(':');
  const item = kind === 'case' ? content.cases[Number(index)] : content.series[Number(index)];
  // default: a title cover for a series; image, then text, for a case study
  state.opening = 'title';
  $('[data-opening]').value = state.opening;
  $('[data-hook]').value = '';
  $('[data-project]').value = item.code || '';
  if (kind === 'case') {
    $('[data-caption]').value = `${item.title}: ${item.summary}\n\n${hashtags(item.tags)}`;
    $('[data-keywords]').value = item.title.toLowerCase();
  } else {
    const tags = [...new Set(item.parts.flatMap(p => p.tags))];
    $('[data-caption]').value =
      `${item.title}: ${item.parts.length} posts on how I build and document a design system.\n\n${item.parts.map((p, i) => `${i + 1}. ${p.title}`).join('\n')}\n\n${hashtags(tags)}`;
    $('[data-keywords]').value = 'design system';
  }
  setProjectLine();
  save();
  await applyOpening();
}

/* ── Export ────────────────────────────────────────────────────────────── */

const status = text => ($('[data-status]').textContent = text);

async function download() {
  const slides = state.format === 'reel' ? state.slides.slice(0, 1) : state.slides;
  if (!slides.length) return status('Add an image first.');
  const name = { reel: 'reel-cover', story: 'story' }[state.format] || 'instagram';
  const code = project()?.code.toLowerCase();
  for (const [i, s] of slides.entries()) {
    const a = document.createElement('a');
    a.href = s.out;
    a.download = `${code ? `${code}-` : ''}${name}-${String(i + 1).padStart(2, '0')}.jpg`;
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

const SAVED = {
  handle: '[data-handle]',
  caption: '[data-caption]',
  keywords: '[data-keywords]',
  highlight: '[data-highlight]'
};

function save() {
  try {
    const draft = Object.fromEntries(Object.entries(SAVED).map(([k, sel]) => [k, $(sel).value]));
    localStorage.setItem(STORE, JSON.stringify({ ...draft, ratio: state.ratio }));
  } catch {
    // storage unavailable (private window): the draft just isn't kept
  }
}

function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || '{}');
    for (const [k, sel] of Object.entries(SAVED)) $(sel).value = d[k] || '';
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

function move(to) {
  if (to < 0 || to >= state.slides.length || to === state.active) return;
  const [slide] = state.slides.splice(state.active, 1);
  state.slides.splice(to, 0, slide);
  state.active = to;
  draw();
}

/** Run once after the reader pauses typing or dragging. */
function debounce(fn, ms) {
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };
}

const redrawCrop = debounce(() => {
  const s = state.slides[state.active];
  if (!s) return;
  s.out = renderCrop(s.img, size(), s);
  draw();
}, 60);

function crop(key, value) {
  const s = state.slides[state.active];
  if (!s) return;
  s[key] = Number(value);
  redrawCrop();
}

const rebuildForHook = debounce(applyOpening, 400);

function bind() {
  $('[data-source]').addEventListener('change', e => fromSource(e.target.value));
  $('[data-files]').addEventListener('change', e => {
    addFiles(e.target.files);
    e.target.value = '';
  });
  $('[data-opening]').addEventListener('change', e => {
    state.opening = e.target.value;
    applyOpening();
  });
  $('[data-hook]').addEventListener('input', rebuildForHook);
  $('[data-project]').addEventListener('change', () => {
    setProjectLine();
    save();
    // slide footers carry the project id and short link
    rerenderAll();
  });
  root.querySelectorAll('input[name="format"]').forEach(r =>
    r.addEventListener('change', e => {
      state.format = /** @type {HTMLInputElement} */ (e.target).value;
      if (state.format === 'reel' && state.view === 'feed') selectView('reels');
      if (state.format === 'story') selectView('feed');
      rerenderAll();
    })
  );
  $('[data-ratio]').addEventListener('change', e => {
    state.ratio = e.target.value;
    save();
    rerenderAll();
  });
  for (const sel of Object.values(SAVED)) {
    $(sel).addEventListener('input', () => {
      save();
      draw();
    });
  }
  for (const sel of ['[data-guides]', '[data-sticker]', '[data-sticker-text]', '[data-sticker-y]'])
    $(sel).addEventListener('input', draw);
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
    } else if (el.dataset.move) move(state.active + Number(el.dataset.move));
    else if (el.hasAttribute('data-first')) move(0);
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
  items.forEach((item, i) =>
    g.append(new Option(item.code ? `${item.code} · ${item.title}` : item.title, `${kind}:${i}`))
  );
  select.append(g);
};
group('Blog series (carousel)', content.series, 'series');
group('Case studies', content.cases, 'case');
for (const p of [...projects].sort((a, b) => a.code.localeCompare(b.code)))
  $('[data-project]').append(new Option(`${p.code} · ${p.title}`, p.code));
$('[data-opening]').value = state.opening;
restore();
$('[data-sticker-text]').value = shortLink(undefined);
bind();
draw();
