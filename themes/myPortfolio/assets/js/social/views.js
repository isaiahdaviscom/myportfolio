/**
 * The four Instagram-like views. Images are already rendered at export size, so
 * each surface only centre-crops them the way Instagram does (object-fit: cover).
 */
import { SPECS } from './specs.js';

/** @typedef {{handle:string, format:string, ratio:string, caption:string, keywords:string, guides:boolean, images:string[], alts:string[], active:number, placeholders:{image:string,title:string}[], expanded:boolean, sticker:{show:boolean,text:string,y:number}, highlight:string, name:string, bio:string, link:string, plan:PlanItem[], planned:boolean}} ViewState */
/** @typedef {{thumb:string, title:string, brand:string, badge:string}} PlanItem */

const ICONS = {
  heart: '<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/>',
  comment: '<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.4A8.5 8.5 0 1 1 21 12z"/>',
  share: '<path d="M22 3 11 14M22 3l-7 18-4-7-7-4z"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  layers: '<rect x="8" y="3" width="13" height="13" rx="2"/><path d="M4 8v11a2 2 0 0 0 2 2h11"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert:
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  reels: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m10 8.5 5 3.5-5 3.5z"/>',
  repost:
    '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  tagged:
    '<rect x="3" y="4" width="18" height="17" rx="3"/><circle cx="12" cy="10.5" r="3"/><path d="M7 20a5 5 0 0 1 10 0"/><path d="M9 4l1.5-2h3L15 4"/>'
};

/** Inline SVG icon; the parent element carries any accessible name. */
export const icon = name =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${ICONS[name]}</svg>`;

const esc = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

const media = (src, alt, cls = '') =>
  src
    ? `<img class="ig-media ${cls}" src="${src}" alt="${esc(alt)}">`
    : `<div class="ig-media ig-empty ${cls}">Add an image</div>`;

const avatar = '<img class="ig-avatar" src="/images/profile-branded.png" alt="">';
const handle = s => esc(s.handle || 'yourhandle');

/** Caption as the feed shows it: cut near 125 characters until "more". */
function captionHtml(s) {
  if (!s.caption) return '';
  const cut = !s.expanded && s.caption.length > SPECS.captionPreview;
  const text = cut
    ? `${s.caption.slice(0, SPECS.captionPreview).replace(/\s+\S*$/, '')}…`
    : s.caption;
  // escape around the hashtags, so "#39" inside an entity is never matched
  const linked = text
    .split(/(#[\p{L}\p{N}_]+)/u)
    .map((part, i) => (i % 2 ? `<span class="ig-tag">${esc(part)}</span>` : esc(part)))
    .join('');
  return `<p class="ig-caption"><strong>${handle(s)}</strong> ${linked}${cut ? ' <button type="button" class="ig-more" data-more>more</button>' : ''}</p>`;
}

const cover = s => s.images[0] || '';
const guide = (s, cls, label) =>
  s.guides ? `<div class="ig-guide ${cls}" aria-hidden="true"><span>${label}</span></div>` : '';

function story(s) {
  const count = s.images.length;
  const i = Math.min(s.active, Math.max(count - 1, 0));
  return `
    <div class="ig-story">
      ${media(s.images[i], s.alts[i] || 'Story frame')}
      <div class="ig-story__bars" aria-hidden="true">${Array.from({ length: Math.max(count, 1) }, (_, n) => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="ig-story__who">${avatar}<strong>${handle(s)}</strong><span>now</span></div>
      ${guide(s, 'ig-guide--story-top', 'Covered by the header')}
      ${guide(s, 'ig-guide--story-bottom', 'Covered by the reply bar')}
      ${s.sticker.show ? `<span class="ig-sticker" style="top:${s.sticker.y}%">${icon('link')} ${esc(s.sticker.text || 'isaiahdavis.com')}</span>` : ''}
      ${
        count > 1
          ? `<button type="button" class="ig-tap ig-tap--prev" data-step="-1" aria-label="Previous frame" ${i === 0 ? 'disabled' : ''}></button>
        <button type="button" class="ig-tap ig-tap--next" data-step="1" aria-label="Next frame" ${i === count - 1 ? 'disabled' : ''}></button>`
          : ''
      }
      <div class="ig-story__reply" aria-hidden="true">Send message</div>
    </div>
    <p class="ig-hint">Frame ${count ? i + 1 : 0} of ${count}. Tap the left or right side to move between frames.</p>`;
}

/** Highlight circles on the profile: where Stories live after 24 hours. */
function highlights(s) {
  const items = s.placeholders
    .slice(0, 2)
    .map((p, i) => ({ image: p.image, name: ['Work', 'Writing'][i], isNew: false }));
  if (s.format === 'story') {
    const name = s.highlight || 'New';
    const existing = items.findIndex(h => h.name.toLowerCase() === name.toLowerCase());
    const mine = { image: s.images[0] || '', name, isNew: true };
    if (existing >= 0) items[existing] = mine;
    else items.unshift(mine);
  }
  return `<div class="ig-highlights">${items
    .map(
      h =>
        `<figure class="${h.isNew ? 'is-new' : ''}">${media(h.image, h.name)}<figcaption>${esc(h.name)}</figcaption></figure>`
    )
    .join('')}</div>`;
}

function feed(s) {
  if (s.format === 'story') return story(s);
  const reel = s.format === 'reel';
  const ratio = reel ? '4 / 5' : s.ratio.replace(':', ' / ');
  const count = reel ? 1 : s.images.length;
  const i = Math.min(s.active, Math.max(count - 1, 0));
  return `
    <div class="ig-bar">${avatar}<strong>${handle(s)}</strong></div>
    <div class="ig-frame" style="aspect-ratio:${ratio}">
      ${media(s.images[i], s.alts[i] || 'Post preview')}
      ${!reel && s.ratio === '4:5' ? guide(s, 'ig-guide--sides', 'Cut on profile grid') : ''}
      ${reel ? `<span class="ig-badge">${icon('play')} Reel · feed shows 4:5</span>` : ''}
      ${
        count > 1
          ? `<span class="ig-counter">${i + 1}/${count}</span>
        <button type="button" class="ig-nav ig-nav--prev" data-step="-1" aria-label="Previous slide" ${i === 0 ? 'hidden' : ''}>${icon('chevronLeft')}</button>
        <button type="button" class="ig-nav ig-nav--next" data-step="1" aria-label="Next slide" ${i === count - 1 ? 'hidden' : ''}>${icon('chevronRight')}</button>`
          : ''
      }
    </div>
    <div class="ig-actions">${icon('heart')}${icon('comment')}${icon('share')}
      ${count > 1 ? `<span class="ig-dots">${s.images.map((_, d) => `<i class="${d === i ? 'on' : ''}"></i>`).join('')}</span>` : ''}
      <span class="ig-spacer"></span>${icon('save')}</div>
    ${captionHtml(s)}`;
}

/** Stand-in view counts for the older tiles (the new post starts at 0). */
const STAND_IN_VIEWS = [196, 412, 87, 1204, 263, 58, 731, 145, 2390, 96];
const compact = n =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}K` : String(n);

/** A grid tile with Instagram's overlays: type badge top right, views bottom left. */
function tile(src, alt, badge, isNew, views) {
  const count =
    views === undefined
      ? ''
      : `<span class="ig-tile__views">${icon(badge === 'play' ? 'play' : 'eye')}${compact(views)}</span>`;
  return `<div class="ig-tile${isNew ? ' ig-tile--new' : ''}">${media(src, alt)}${badge ? `<span class="ig-tile__badge">${icon(badge)}</span>` : ''}${count}</div>`;
}

/** The link as Instagram shows it under the bio: no scheme, no query string. */
const shownLink = url =>
  url
    .replace(/^https?:\/\//, '')
    .replace(/\?.*$/, '')
    .replace(/\/$/, '');

/** Planned tiles carry a small brand marker so the mix is visible on the grid. */
const planTile = (p, n) =>
  tile(p.thumb, p.title, p.badge, false, undefined).replace(
    '<div class="ig-tile">',
    `<div class="ig-tile ig-tile--planned ig-tile--${p.brand}" data-order="${n}">`
  );

function profile(s) {
  const isStory = s.format === 'story';
  const badge = s.format === 'reel' ? 'play' : s.images.length > 1 ? 'layers' : '';
  // the plan is in posting order; the grid shows the newest first
  const planned = [...s.plan].reverse().map((p, n) => planTile(p, s.plan.length - n));
  const current = isStory || s.planned ? [] : [tile(cover(s), 'Your new post', badge, true, 0)];
  const room = Math.max(12 - current.length - planned.length, 3);
  const others = s.placeholders
    .slice(0, room)
    .map((p, n) => tile(p.image, p.title, '', false, STAND_IN_VIEWS[n]));
  const bio = s.bio
    ? `<p class="ig-profile__bio">${esc(s.bio)}</p>`
    : '<p class="ig-profile__bio">Frontend Developer · Chicago</p>';
  return `
    <div class="ig-profile">${avatar}
      <div>
        <strong>${handle(s)}</strong>
        ${s.name ? `<p class="ig-profile__name">${esc(s.name)}</p>` : ''}
        ${bio}
        ${s.link ? `<p class="ig-profile__link">${icon('link')} ${esc(shownLink(s.link))}</p>` : ''}
      </div>
    </div>
    ${highlights(s)}
    <div class="ig-tabs" aria-hidden="true"><span class="on" title="Posts">${icon('grid')}</span><span title="Reels">${icon('reels')}</span><span title="Reposts">${icon('repost')}</span><span title="Tagged">${icon('tagged')}</span></div>
    <div class="ig-grid">${current.join('')}${planned.join('')}${others.join('')}</div>
    ${isStory ? '<p class="ig-hint">Stories don’t join the grid. Saved to a Highlight, the first frame becomes its circle (outlined).</p>' : ''}
    <p class="ig-hint">${
      s.plan.length
        ? `Planned posts are numbered in posting order (1 posts first) and marked by brand: blue professional, gold studio. `
        : ''
    }${isStory ? '' : `${s.planned ? '' : `Top-left is your new ${s.format === 'reel' ? 'Reel' : 'post'}, cropped to 3:4 as on the profile grid. `}`}The remaining tiles are portfolio covers standing in for older posts; their view counts are made up.</p>`;
}

function reels(s) {
  if (s.format === 'story')
    return '<p class="ig-hint ig-hint--center">Stories don’t appear in the Reels tab.</p>';
  if (s.format !== 'reel') {
    return '<p class="ig-hint ig-hint--center">Switch the format to <strong>Reel cover</strong> to preview the full-screen Reel and the Reels tab.</p>';
  }
  const others = s.placeholders
    .slice(0, 5)
    .map((p, n) => tile(p.image, p.title, 'play', false, STAND_IN_VIEWS[n]));
  return `
    <div class="ig-reel">
      ${media(cover(s), s.alts[0] || 'Reel cover')}
      ${guide(s, 'ig-guide--top', 'Covered by the header')}
      ${guide(s, 'ig-guide--bottom', 'Covered by caption and audio')}
      ${guide(s, 'ig-guide--right', 'Buttons')}
      ${guide(s, 'ig-guide--grid', 'Profile grid keeps this 3:4 area')}
      <div class="ig-reel__rail">${icon('heart')}${icon('comment')}${icon('share')}${icon('save')}</div>
      <div class="ig-reel__caption">${avatar}<strong>${handle(s)}</strong><p>${esc(s.caption.split('\n')[0].slice(0, 70))}</p></div>
    </div>
    <h2 class="ig-subhead">Reels tab</h2>
    <div class="ig-grid">${tile(cover(s), 'Your new Reel', 'play', true, 0)}${others.join('')}</div>`;
}

/** Which search words appear in the caption or alt text. */
export function keywordHits(s) {
  const words = s.keywords.toLowerCase().split(/\s+/).filter(Boolean);
  const caption = s.caption.toLowerCase();
  const first = caption.slice(0, SPECS.captionPreview);
  const alt = s.alts.join(' ').toLowerCase();
  return words.map(w => ({
    word: w,
    opening: first.includes(w),
    caption: caption.includes(w),
    alt: alt.includes(w)
  }));
}

function search(s) {
  if (s.format === 'story')
    return '<p class="ig-hint ig-hint--center">Stories don’t appear in Search or Explore. Use a post or Reel to be found there.</p>';
  const tiles = s.placeholders.slice(0, 10).map(p => tile(p.image, p.title, '', false));
  // Grids crop Reels to the same 3:4 tile as posts; the play icon marks them.
  const badge = s.format === 'reel' ? 'play' : s.images.length > 1 ? 'layers' : '';
  const mine = tile(cover(s), s.format === 'reel' ? 'Your new Reel' : 'Your new post', badge, true);
  tiles.splice(1, 0, mine);
  const hits = keywordHits(s);
  return `
    <div class="ig-search">${icon('search')}<span>${esc(s.keywords || 'Search')}</span></div>
    <div class="ig-grid ig-grid--explore">${tiles.join('')}</div>
    <h2 class="ig-subhead">Can search find it?</h2>
    ${
      hits.length
        ? `<table class="ig-hits"><thead><tr><th scope="col">Word</th><th scope="col">Opening line</th><th scope="col">Caption</th><th scope="col">Alt text</th></tr></thead><tbody>${hits
            .map(
              h =>
                `<tr><th scope="row">${esc(h.word)}</th>${[h.opening, h.caption, h.alt].map(v => `<td class="${v ? 'yes' : 'no'}">${v ? 'Yes' : 'No'}</td>`).join('')}</tr>`
            )
            .join('')}</tbody></table>`
        : '<p class="ig-hint">Type a search phrase to see whether your caption and alt text contain it.</p>'
    }
    <p class="ig-hint">Explore layout is approximate. Instagram ranks search with more than keywords, so this checks wording only.</p>`;
}

/** @param {string} view @param {ViewState} state */
export function renderView(view, state) {
  return ({ feed, profile, reels, search }[view] || feed)(state);
}
