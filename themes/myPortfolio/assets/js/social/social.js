/**
 * Social preview (development only). Builds export-size images in the
 * browser, previews them on Instagram-like surfaces and downloads them. Nothing
 * leaves the browser.
 */
import './social.css';
import { SPECS } from './specs.js';
import {
  NO_CROP,
  fitSlide,
  hookSlide,
  loadImage,
  overlaySlide,
  renderCrop,
  setBrand,
  textSlide
} from './render.js';
import { icon, renderView } from './views.js';

/**
 * @typedef {{kind:'text'|'hook'|'fit', eyebrow?:string, title?:string, summary?:string, image?:string, source?:HTMLImageElement, hook?:string}} Generated
 * @typedef {{eyebrow?:string, title?:string, body?:string, position?:'top'|'bottom'}} Overlay
 * @typedef {{img:HTMLImageElement, zoom:number, focusX:number, focusY:number, alt:string, out:string, generated?:Generated, opening?:boolean, overlay?:Overlay}} Slide
 */

const root = /** @type {HTMLElement} */ (document.querySelector('[data-social]'));

/** @param {string} sel */
const $ = sel => /** @type {any} */ (root.querySelector(sel));

const content = JSON.parse($('[data-social-content]').textContent);
const STORE = 'social-preview-draft';

/**
 * @typedef {{project:string, hook?:string, intro?:string, caption?:string, keywords?:string, hashtags?:string[], slides?:{eyebrow?:string, title?:string, text?:string}[]}} AudiencePost
 * @typedef {{id:string, label:string, platform:string, description?:string, warn_employers?:boolean, closing?:string, next_step?:string, keywords?:string, hashtags?:string[], profile_name?:string, bio?:string, posts?:AudiencePost[]}} Audience
 */

/** From data/social_audiences.yaml, edited in the CMS. The first one is the default. */
/** @type {Audience[]} */
const audiences = content.audiences?.length
  ? content.audiences
  : [{ id: 'general', label: 'General', platform: 'instagram' }];

const state = {
  /** id of the chosen audience: wording, hashtags and platform */
  audience: audiences[0].id,
  /** the caption or slide text was edited since it was filled in */
  edited: false,
  /** 'professional' or 'studio': slide colours, wordmark and which content is offered */
  brand: 'professional',
  format: 'post',
  ratio: '4:5',
  /** 'own', 'case:N' or 'series:N' */
  source: 'own',
  opening: 'straight',
  /** @type {Slide[]} */
  slides: [],
  active: 0,
  view: 'feed',
  expanded: false,
  /** the next posts, in posting order: small 3:4 covers kept in localStorage */
  /** @type {{thumb:string, title:string, brand:string, badge:string, key:string}[]} */
  plan: []
};

const PLAN_STORE = 'social-preview-plan';
const PLAN_MAX = 9;

const size = () =>
  SPECS.sizes[state.format === 'reel' || state.format === 'story' ? state.format : state.ratio];
const audience = () => audiences.find(a => a.id === state.audience) || audiences[0];
const platformId = () => (audience().platform === 'linkedin' ? 'linkedin' : 'instagram');
const platform = () => SPECS.platforms[platformId()];
/** The wording written for a project and the chosen audience, if there is any. */
const postFor = item =>
  item?.code ? (audience().posts || []).find(p => p.project === item.code) : undefined;
/** The case study or series the post starts from. */
function sourceItem() {
  const [kind, index] = state.source.split(':');
  if (kind === 'own') return undefined;
  return (kind === 'case' ? content.cases : content.series)[Number(index)];
}
const bottomInset = () => (state.format === 'story' ? SPECS.storySafe.bottom : 0);

/* ── Project ID ────────────────────────────────────────────────────────── */

const projects = [...content.cases, ...content.series].filter(p => p.code);
const studioInfo = content.studio || {
  name: 'Isaiah Davis Designs',
  path: '/studio/',
  launched: false
};
/** Studio posts only offer work marked studio-visible with permission to publish. */
const allowed = item => state.brand !== 'studio' || !('studio' in item) || item.studio === true;
const project = () => projects.find(p => p.code === $('[data-project]').value);
const shortLink = p => (p ? `isaiahdavis.com/${p.short}` : 'isaiahdavis.com');
// empty: the slide shows the brand's wordmark instead
const footer = () => {
  const p = project();
  return p ? `${p.code} · ${shortLink(p)}` : '';
};

/* ── Links with campaign tags ──────────────────────────────────────────── */

const SITE = 'https://isaiahdavis.com';
const slug = text =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

/** Where the links point, as a path on the site. */
function linkPath() {
  const target = $('[data-link-target]').value;
  if (target === 'studio') return studioInfo.path;
  const p = project();
  if (target === 'project' && p) return `/${p.short}`;
  return '/';
}

/**
 * One link per place it is used. Instagram captions can't hold clickable links, so the
 * caption gets the short form to type; the profile link and the Story link
 * sticker get the full link with campaign tags (Netlify keeps the query string
 * through the short-link redirects).
 */
function links() {
  const path = linkPath();
  const campaign = slug($('[data-campaign]').value) || slug(project()?.title || '') || platformId();
  const tagged = place =>
    `${SITE}${path}?utm_source=${platformId()}&utm_medium=social&utm_campaign=${campaign}&utm_content=${place}`;
  if (platformId() === 'linkedin')
    return [
      { place: 'Slides (short form)', text: `isaiahdavis.com${path === '/' ? '' : path}` },
      { place: 'Profile link', text: tagged('profile') },
      { place: 'Post text or first comment', text: tagged('post') }
    ];
  return [
    { place: 'Caption (not clickable)', text: `isaiahdavis.com${path === '/' ? '' : path}` },
    { place: 'Profile link', text: tagged('bio') },
    { place: 'Story link sticker', text: tagged('story') }
  ];
}

function drawLinks() {
  $('[data-links]').innerHTML = links()
    .map(
      (l, i) =>
        `<li><span class="social__link-place">${l.place}</span><code>${l.text.replace(/</g, '&lt;')}</code><button type="button" class="btn-secondary" data-copy-link="${i}">Copy</button></li>`
    )
    .join('');
}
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
  $('[data-sticker-text]').value = links()[0].text;
}

/* ── Rendering ─────────────────────────────────────────────────────────── */

async function rerender(slide) {
  const g = slide.generated;
  if (g) {
    const image = g.source || (g.image ? await loadImage(g.image) : undefined);
    // the sliders position the photo inside the design; text is drawn on top
    const view = { zoom: slide.zoom, focusX: slide.focusX, focusY: slide.focusY };
    const source =
      g.kind === 'fit'
        ? fitSlide(image, size(), view)
        : g.kind === 'hook'
          ? await hookSlide({
              size: size(),
              image,
              view,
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
              view,
              footer: footer(),
              bottomInset: bottomInset()
            });
    slide.img = await loadImage(source);
    // already composed at export size: export it as drawn
    slide.out = renderCrop(slide.img, size(), NO_CROP);
  } else slide.out = renderCrop(slide.img, size(), slide);
  // slides without their own text layer can carry overlay text, drawn last
  const t = slide.overlay;
  if (usesOverlay(slide) && t && (t.eyebrow || t.title || t.body))
    slide.out = await overlaySlide({
      size: size(),
      base: slide.out,
      ...t,
      bottomInset: bottomInset()
    });
}

/** Photos and screenshots take overlay text; generated text slides edit their own. */
const usesOverlay = s => !s.generated || s.generated.kind === 'fit';

/** A generated slide with no photo has nothing for the sliders to move. */
const hasPhoto = s => !s.generated || Boolean(s.generated.image || s.generated.source);

async function rerenderAll() {
  pending++;
  try {
    await Promise.all(state.slides.map(rerender));
  } finally {
    pending--;
  }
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
  highlight: $('[data-highlight]').value.trim(),
  name: $('[data-name]').value.trim(),
  bio: $('[data-bio]').value.trim(),
  link: links()[1].text,
  plan: state.plan,
  planned: state.plan.some(p => p.key === postKey())
});

/** Names that must not appear on studio posts: employment work is never a studio client (S4). */
const EMPLOYERS = /\b(S&C(?: Electric)?|Independent Grocers Alliance|IGA|Premier)\b/g;
/** Outcome figures: percentages and multipliers need an evidence-register entry. */
const FIGURES = /\b\d+(?:\.\d+)?\s?(?:%|x\b|×)/g;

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
  const item = sourceItem();
  if (item && !postFor(item) && audience().warn_employers && item.studio === false)
    add(
      false,
      `Not client work, so it is a poor fit for “${audience().label}”: choose a client project or switch audience`
    );
  else if (item && !postFor(item))
    add(
      false,
      `No wording written for “${audience().label}” yet: this uses the case study's own text. Add a post in the CMS`
    );
  if (state.brand === 'studio' || audience().warn_employers) {
    const employers = v.caption.match(EMPLOYERS) || [];
    add(
      employers.length === 0,
      employers.length
        ? `Employer named (${[...new Set(employers)].join(', ')}): employers are not clients, so keep them out of posts meant to win clients`
        : 'No employer names in the caption'
    );
  }
  const figures = v.caption.match(FIGURES) || [];
  if (figures.length)
    add(
      false,
      `Caption has figures (${[...new Set(figures)].join(', ')}): check each is in the evidence register`
    );
  if ($('[data-link-target]').value === 'studio' && !studioInfo.launched)
    add(false, 'Studio pages are not live yet: the link will not work until the studio launches');
  const tags = v.caption.match(/#[\p{L}\p{N}_]+/gu) || [];
  add(
    v.caption.length <= platform().captionMax,
    `Caption ${v.caption.length} of ${platform().captionMax} characters`
  );
  add(tags.length <= SPECS.hashtagMax, `${tags.length} of ${SPECS.hashtagMax} hashtags`);
  if (v.keywords) {
    const opening = v.caption.slice(0, platform().captionPreview).toLowerCase();
    const found = v.keywords
      .toLowerCase()
      .split(/\s+/)
      .some(w => opening.includes(w));
    add(
      found,
      found
        ? 'Search phrase appears in the opening line'
        : `Put a word of your search phrase in the first ${platform().captionPreview} characters`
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
  $('[data-count]').textContent = `${v.caption.length}/${platform().captionMax}`;
  $('[data-audience-note]').textContent =
    `${platform().name}. ${audience().description || ''}`.trim();
  $('[data-platform-note]').hidden = platformId() !== 'linkedin';
  $('[data-caption]').placeholder =
    `First line is the hook: about ${platform().captionPreview} characters show before “more”.`;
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
      ? postFor(sourceItem())?.slides?.length
        ? `Slides come from the “${audience().label}” wording in the CMS.`
        : 'Slides come from the case study’s highlight cards or process steps.'
      : '';
  $('[data-brand-note]').textContent =
    state.brand === 'studio'
      ? `${studioInfo.name}: gold accents; only studio-visible work with permission to publish is offered.`
      : 'Professional: blue accents; all case studies and writing.';
  $('[data-bio-count]').textContent = `${$('[data-bio]').value.length}/150`;
  drawLinks();
  drawPlan();
  drawSlideList();
}

/* ── Grid plan and content mix ─────────────────────────────────────────── */

/** Identifies the post being edited, so it is not shown twice on the grid. */
const postKey = () =>
  `${state.source}|${$('[data-project]').value}|${$('[data-caption]').value.slice(0, 60)}`;

/** A 360 × 480 cover (3:4, the profile grid crop) of the first slide. */
async function planThumb() {
  const first = state.slides[0];
  if (!first) return '';
  const img = await loadImage(first.out);
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  const scale = Math.max(360 / img.naturalWidth, 480 / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (360 - w) / 2, (480 - h) / 2, w, h);
  return canvas.toDataURL('image/jpeg', 0.8);
}

function savePlan() {
  try {
    localStorage.setItem(PLAN_STORE, JSON.stringify(state.plan));
  } catch {
    status('The plan could not be saved in this browser (storage full or private window).');
  }
}

function restorePlan() {
  try {
    const plan = JSON.parse(localStorage.getItem(PLAN_STORE) || '[]');
    if (Array.isArray(plan)) state.plan = plan.slice(0, PLAN_MAX);
  } catch {
    // ignore a damaged plan
  }
}

async function addToPlan() {
  if (pending) return status('Slides are still being built: add the post when they are ready.');
  if (!state.slides.length) return status('Add an image or choose content first.');
  if (state.plan.length >= PLAN_MAX)
    return status(`The plan holds ${PLAN_MAX} posts: remove one first.`);
  const p = project();
  const sourceTitle =
    state.source === 'own'
      ? ''
      : (state.source.startsWith('case') ? content.cases : content.series)[
          Number(state.source.split(':')[1])
        ]?.title;
  state.plan.push({
    thumb: await planThumb(),
    title: $('[data-hook]').value.trim() || sourceTitle || p?.title || 'Own images',
    brand: state.brand,
    badge: state.format === 'reel' ? 'play' : state.slides.length > 1 ? 'layers' : '',
    key: postKey()
  });
  savePlan();
  status(`Added as post ${state.plan.length} of the plan.`);
  draw();
}

/** @param {number} from @param {number} to */
function movePlan(from, to) {
  if (to < 0 || to >= state.plan.length || from === to) return;
  const [item] = state.plan.splice(from, 1);
  state.plan.splice(to, 0, item);
  savePlan();
  draw();
}

const studioShare = () => Number(content.studioShare ?? 50);

/** 5C.7: studio share of the planned posts against the target in data/site.yaml. */
function drawMix() {
  const total = state.plan.length;
  const studio = state.plan.filter(p => p.brand === 'studio').length;
  const share = total ? Math.round((studio / total) * 100) : 0;
  const target = studioShare();
  const near = Math.abs(share - target) <= 15;
  $('[data-mix]').innerHTML = total
    ? `<p><strong>Studio ${studio} of ${total} (${share}%)</strong> · target ${target}%</p>
      <div class="social__meter" role="img" aria-label="Studio share ${share}%, target ${target}%"><span style="width:${share}%"></span><i style="left:${target}%"></i></div>
      <p class="social__hint">${
        near
          ? 'On target.'
          : share < target
            ? `Below target: plan ${Math.max(Math.ceil((target / 100) * total - studio), 1)} more studio post${Math.ceil((target / 100) * total - studio) > 1 ? 's' : ''}.`
            : 'Above target: add professional posts, or change the target in data/site.yaml.'
      }</p>`
    : `<p class="social__hint">Target: ${target}% studio posts (data/site.yaml). Add posts to see the mix.</p>`;
}

function drawPlan() {
  $('[data-plan]').innerHTML = state.plan
    .map(
      (p, i) => `<li draggable="true" data-plan-item="${i}">
        <img src="${p.thumb}" alt="">
        <span><strong>${i + 1}. ${p.title.replace(/</g, '&lt;')}</strong><small>${p.brand === 'studio' ? 'Studio' : 'Professional'}</small></span>
        <span class="social__plan-actions">
          <button type="button" class="btn-secondary" data-plan-move="${i}:-1" aria-label="Post ${i + 1} earlier" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="btn-secondary" data-plan-move="${i}:1" aria-label="Post ${i + 1} later" ${i === state.plan.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="btn-secondary" data-plan-remove="${i}" aria-label="Remove post ${i + 1}">Remove</button>
        </span>
      </li>`
    )
    .join('');
  $('[data-plan-add]').disabled = state.plan.length >= PLAN_MAX;
  drawMix();
}

/** Bio drafts: no availability or team claims (evidence register C-112, C-115). */
function bioDraft(brand) {
  if (brand === 'studio') {
    const pillars = (studioInfo.pillars || []).map(p => p.name).join(' · ');
    $('[data-name]').value = studioInfo.name;
    $('[data-bio]').value =
      `${pillars || 'Brand · Web · Growth'}\nDesign and build by Isaiah Davis\nRecent work ↓`.slice(
        0,
        150
      );
  } else {
    $('[data-name]').value = audience().profile_name || 'Isaiah Davis';
    $('[data-bio]').value = (audience().bio || '').slice(0, 150);
  }
  save();
  selectView('profile');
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
  const g = s.generated;
  const photo = hasPhoto(s);
  $('[data-photo-controls]')
    .querySelectorAll('label')
    .forEach(l => (l.hidden = !photo));
  $('[data-photo-note]').hidden = !(g && photo && g.kind !== 'fit');
  // every slide's text is editable: its own text layer, or overlay text
  const overlay = usesOverlay(s);
  $('[data-slide-text]').hidden = false;
  const o = s.overlay || {};
  /** @type {Record<string, string>} */
  const values = overlay
    ? {
        eyebrow: o.eyebrow || '',
        title: o.title || '',
        summary: o.body || '',
        position: o.position || 'bottom'
      }
    : {
        eyebrow: g.eyebrow || '',
        title: (g.kind === 'hook' ? g.hook : g.title) || '',
        summary: g.summary || ''
      };
  $('[data-text-field="summary"]').hidden = !overlay && g.kind === 'hook';
  $('[data-text-field="position"]').hidden = !overlay;
  $('[data-overlay-note]').hidden = !overlay;
  root.querySelectorAll('[data-text]').forEach(el => {
    const field = /** @type {HTMLInputElement} */ (el);
    const key = field.dataset.text || '';
    if (document.activeElement !== field)
      field.value = values[key] || (key === 'position' ? 'bottom' : '');
  });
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
  const post = postFor(c);
  const intro = post?.intro || c.summary;
  const cards = post?.slides?.length ? post.slides : c.cards;
  const closing = audience().closing || 'Read the case study';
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
            summary: intro,
            image: c.image
          },
          `Text slide: ${hook || c.title}. ${intro}`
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
  for (const card of cards)
    slides.push(
      await made(
        {
          kind: 'text',
          eyebrow: card.eyebrow || '',
          title: card.title || '',
          summary: card.text || ''
        },
        [card.eyebrow, card.title, card.text].filter(Boolean).join(': ')
      )
    );
  slides.push(
    await made(
      {
        kind: 'text',
        eyebrow: closing,
        title: c.title,
        summary: shortLink(c.short ? c : undefined)
      },
      `${closing}: ${c.title}, ${shortLink(c.short ? c : undefined)}`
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
/** Slide builds in progress: the plan must not capture a half-built post. */
let pending = 0;

async function applyOpening() {
  pending++;
  try {
    await buildSlides();
  } finally {
    pending--;
  }
}

async function buildSlides() {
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
  state.edited = false;
  if (!value) return draw();
  const [kind, index] = value.split(':');
  const item = kind === 'case' ? content.cases[Number(index)] : content.series[Number(index)];
  const post = postFor(item);
  // written slides open with their hook; otherwise a title cover (series) or image, then text
  state.opening = kind === 'case' && post?.slides?.length ? 'story' : 'title';
  $('[data-opening]').value = state.opening;
  $('[data-hook]').value = post?.hook || '';
  $('[data-project]').value = item.code || '';
  const own = kind === 'case' ? item.tags : [...new Set(item.parts.flatMap(p => p.tags))];
  const fallback =
    kind === 'case'
      ? `${item.title}: ${item.summary}`
      : `${item.title}: ${item.parts.length} posts on how I build and document a design system.\n\n${item.parts.map((p, i) => `${i + 1}. ${p.title}`).join('\n')}`;
  const tags = [post?.hashtags, audience().hashtags, own].find(t => t?.length) || [];
  $('[data-caption]').value = [
    post?.caption?.trim() || [fallback, audience().next_step].filter(Boolean).join('\n\n'),
    hashtags(tags)
  ]
    .filter(Boolean)
    .join('\n\n');
  $('[data-keywords]').value =
    post?.keywords ||
    audience().keywords ||
    (kind === 'case' ? item.title.toLowerCase() : 'design system');
  setProjectLine();
  save();
  await applyOpening();
}

/* ── Export ────────────────────────────────────────────────────────────── */

const status = text => ($('[data-status]').textContent = text);

async function download() {
  const slides = state.format === 'reel' ? state.slides.slice(0, 1) : state.slides;
  if (!slides.length) return status('Add an image first.');
  const name = { reel: 'reel-cover', story: 'story' }[state.format] || platformId();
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

async function copyText(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    status(done);
  } catch {
    status('Copy failed: select the text and copy it manually.');
  }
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
        ? platformId() === 'linkedin'
          ? 'Alt text copied. In LinkedIn, add it to each image before you post.'
          : 'Alt text copied. In Instagram: Advanced settings → Write alt text.'
        : 'Caption copied.'
    );
  } catch {
    status('Copy failed: select the text and copy it manually.');
  }
}

/* ── Draft (text and settings only; images are not stored) ─────────────── */

const SAVED = {
  name: '[data-name]',
  bio: '[data-bio]',
  campaign: '[data-campaign]',
  target: '[data-link-target]',
  handle: '[data-handle]',
  caption: '[data-caption]',
  keywords: '[data-keywords]',
  highlight: '[data-highlight]'
};

function save() {
  try {
    const draft = Object.fromEntries(Object.entries(SAVED).map(([k, sel]) => [k, $(sel).value]));
    localStorage.setItem(
      STORE,
      JSON.stringify({ ...draft, ratio: state.ratio, brand: state.brand, audience: state.audience })
    );
  } catch {
    // storage unavailable (private window): the draft just isn't kept
  }
}

function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || '{}');
    for (const [k, sel] of Object.entries(SAVED)) if (d[k]) $(sel).value = d[k];
    if (audiences.some(a => a.id === d.audience)) state.audience = d.audience;
    if (d.brand === 'studio') state.brand = 'studio';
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

const redrawCrop = debounce(async () => {
  const s = state.slides[state.active];
  if (!s) return;
  // redraw the design (or overlay text) around the moved photo
  await rerender(s);
  draw();
}, 60);

/** Slide text edits redraw the active slide. */
const redrawText = debounce(async () => {
  const s = state.slides[state.active];
  if (!s) return;
  await rerender(s);
  draw();
}, 250);

function crop(key, value) {
  const s = state.slides[state.active];
  if (!s) return;
  s[key] = Number(value);
  redrawCrop();
}

const rebuildForHook = debounce(applyOpening, 400);

/** Switch audience: refill the wording, but never over edits without asking. */
async function applyAudience(id, replace = false) {
  const filled = state.source !== 'own';
  const ask = filled && state.edited && !replace && id !== state.audience;
  $('[data-audience-confirm]').hidden = !ask;
  if (ask || (id === state.audience && !replace)) return;
  state.audience = id;
  save();
  if (filled) await fromSource(state.source);
  else {
    $('[data-sticker-text]').value = links()[0].text;
    draw();
  }
}

function bind() {
  $('[data-audience]').addEventListener('change', e => applyAudience(e.target.value));
  for (const sel of ['[data-caption]', '[data-hook]', '[data-alt]', '[data-slide-text]'])
    $(sel).addEventListener('input', () => (state.edited = true));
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
  root
    .querySelectorAll('input[name="brand"]')
    .forEach(r =>
      r.addEventListener('change', e =>
        applyBrand(/** @type {HTMLInputElement} */ (e.target).value)
      )
    );
  for (const sel of ['[data-campaign]', '[data-link-target]'])
    $(sel).addEventListener('input', () => {
      $('[data-sticker-text]').value = links()[0].text;
      save();
      draw();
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
  root.querySelectorAll('[data-text]').forEach(el =>
    el.addEventListener('input', e => {
      const s = state.slides[state.active];
      if (!s) return;
      const field = /** @type {HTMLInputElement} */ (e.target);
      const name = field.dataset.text || '';
      if (usesOverlay(s)) {
        const key = name === 'summary' ? 'body' : name;
        s.overlay = { ...s.overlay, [key]: field.value };
      } else {
        const g = /** @type {Generated} */ (s.generated);
        g[name === 'title' && g.kind === 'hook' ? 'hook' : name] = field.value;
      }
      redrawText();
    })
  );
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
    else if (el.hasAttribute('data-audience-replace')) {
      applyAudience($('[data-audience]').value, true);
      $('[data-audience]').focus();
    } else if (el.hasAttribute('data-audience-keep')) {
      $('[data-audience]').value = state.audience;
      $('[data-audience-confirm]').hidden = true;
      $('[data-audience]').focus();
    } else if (el.hasAttribute('data-first')) move(0);
    else if (el.hasAttribute('data-remove')) {
      state.slides.splice(state.active, 1);
      state.active = Math.max(state.active - 1, 0);
      draw();
    } else if (el.hasAttribute('data-more')) {
      state.expanded = true;
      draw();
    } else if (el.hasAttribute('data-download')) download();
    else if (el.dataset.copy) copy(el.dataset.copy);
    else if (el.hasAttribute('data-plan-add')) addToPlan();
    else if (el.dataset.planMove) {
      const [from, step] = el.dataset.planMove.split(':').map(Number);
      movePlan(from, from + step);
    } else if (el.dataset.planRemove) {
      state.plan.splice(Number(el.dataset.planRemove), 1);
      savePlan();
      draw();
    } else if (el.dataset.bioDraft) bioDraft(el.dataset.bioDraft);
    else if (el.dataset.copyLink)
      copyText(links()[Number(el.dataset.copyLink)].text, 'Link copied.');
  });

  // arrow keys move between preview tabs
  $('[role="tablist"]').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const order = ['feed', 'profile', 'reels', 'search'];
    const next = order[(order.indexOf(state.view) + (e.key === 'ArrowRight' ? 1 : 3)) % 4];
    selectView(next);
    $(`#tab-${next}`).focus();
  });

  const planList = $('[data-plan]');
  let dragFrom = -1;
  planList.addEventListener('dragstart', e => {
    const li = /** @type {HTMLElement | null} */ (
      /** @type {HTMLElement} */ (e.target).closest('[data-plan-item]')
    );
    if (!li) return;
    dragFrom = Number(li.dataset.planItem);
    e.dataTransfer.effectAllowed = 'move';
  });
  planList.addEventListener('dragover', e => e.preventDefault());
  planList.addEventListener('drop', e => {
    e.preventDefault();
    const li = /** @type {HTMLElement | null} */ (
      /** @type {HTMLElement} */ (e.target).closest('[data-plan-item]')
    );
    if (li && dragFrom >= 0) movePlan(dragFrom, Number(li.dataset.planItem));
    dragFrom = -1;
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
  const g = document.createElement('optgroup');
  g.label = label;
  items.forEach((item, i) => {
    if (allowed(item))
      g.append(new Option(item.code ? `${item.code} · ${item.title}` : item.title, `${kind}:${i}`));
  });
  if (g.children.length) select.append(g);
};

/** Fill the content and Project ID lists for the current brand. */
function fillLists() {
  select.querySelectorAll('optgroup').forEach(g => g.remove());
  group('Blog series (carousel)', content.series, 'series');
  group('Case studies', content.cases, 'case');
  const ids = $('[data-project]');
  const current = ids.value;
  ids.querySelectorAll('option:not([value=""])').forEach(o => o.remove());
  for (const p of [...projects].filter(allowed).sort((a, b) => a.code.localeCompare(b.code)))
    ids.append(new Option(`${p.code} · ${p.title}`, p.code));
  ids.value = [...ids.options].some(o => o.value === current) ? current : '';
}

const brandRadio = name =>
  /** @type {HTMLInputElement} */ (root.querySelector(`input[name="brand"][value="${name}"]`));

/** Switch brand: colours, wordmark, and only the content that brand may show. */
async function applyBrand(name) {
  state.brand = name === 'studio' ? 'studio' : 'professional';
  setBrand(state.brand);
  root.dataset.brand = state.brand; // the tool's own accents follow the brand tokens
  brandRadio(state.brand).checked = true;
  const before = state.source;
  fillLists();
  if (before !== 'own' && ![...select.options].some(o => o.value === before)) {
    // the chosen work isn't studio-visible: start over with own images
    state.source = 'own';
    state.slides = [];
    select.value = '';
    status('That work is not studio-visible, so it was cleared.');
  }
  setProjectLine();
  save();
  await rerenderAll();
}

$('[data-opening]').value = state.opening;
$('[data-audience]').append(...audiences.map(a => new Option(a.label, a.id)));
restore();
$('[data-audience]').value = state.audience;
restorePlan();
setBrand(state.brand);
root.dataset.brand = state.brand;
brandRadio(state.brand).checked = true;
fillLists();
$('[data-sticker-text]').value = links()[0].text;
bind();
draw();
