/**
 * The four Instagram-like views. Images are already rendered at export size, so
 * each surface only centre-crops them the way Instagram does (object-fit: cover).
 */
import { SPECS } from './specs.js';

/** @typedef {{handle:string, format:string, ratio:string, caption:string, keywords:string, guides:boolean, images:string[], alts:string[], active:number, placeholders:{image:string,title:string}[], expanded:boolean}} ViewState */

const ICONS = {
  heart: '<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/>',
  comment: '<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.4A8.5 8.5 0 1 1 21 12z"/>',
  share: '<path d="M22 3 11 14M22 3l-7 18-4-7-7-4z"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  layers: '<rect x="8" y="3" width="13" height="13" rx="2"/><path d="M4 8v11a2 2 0 0 0 2 2h11"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'
};

const icon = name =>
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
  const linked = esc(text).replace(/(#[\p{L}\p{N}_]+)/gu, '<span class="ig-tag">$1</span>');
  return `<p class="ig-caption"><strong>${handle(s)}</strong> ${linked}${cut ? ' <button type="button" class="ig-more" data-more>more</button>' : ''}</p>`;
}

const cover = s => s.images[0] || '';
const guide = (s, cls, label) =>
  s.guides ? `<div class="ig-guide ${cls}" aria-hidden="true"><span>${label}</span></div>` : '';

function feed(s) {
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
        <button type="button" class="ig-nav ig-nav--prev" data-step="-1" aria-label="Previous slide" ${i === 0 ? 'hidden' : ''}>‹</button>
        <button type="button" class="ig-nav ig-nav--next" data-step="1" aria-label="Next slide" ${i === count - 1 ? 'hidden' : ''}>›</button>`
          : ''
      }
    </div>
    <div class="ig-actions">${icon('heart')}${icon('comment')}${icon('share')}
      ${count > 1 ? `<span class="ig-dots">${s.images.map((_, d) => `<i class="${d === i ? 'on' : ''}"></i>`).join('')}</span>` : ''}
      <span class="ig-spacer"></span>${icon('save')}</div>
    ${captionHtml(s)}`;
}

function tile(src, alt, badge, isNew) {
  return `<div class="ig-tile${isNew ? ' ig-tile--new' : ''}">${media(src, alt)}${badge ? `<span class="ig-tile__badge">${icon(badge)}</span>` : ''}</div>`;
}

function profile(s) {
  const badge = s.format === 'reel' ? 'play' : s.images.length > 1 ? 'layers' : '';
  const others = s.placeholders.slice(0, 8).map(p => tile(p.image, p.title, '', false));
  return `
    <div class="ig-profile">${avatar}
      <div><strong>${handle(s)}</strong><p>Frontend Developer · Chicago</p></div>
    </div>
    <div class="ig-tabs" aria-hidden="true"><span class="on">Posts</span><span>Reels</span><span>Tagged</span></div>
    <div class="ig-grid">${tile(cover(s), 'Your new post', badge, true)}${others.join('')}</div>
    <p class="ig-hint">Top-left is your new ${s.format === 'reel' ? 'Reel' : 'post'}, cropped to 3:4 as on the profile grid. The other tiles are your portfolio covers, standing in for older posts.</p>`;
}

function reels(s) {
  if (s.format !== 'reel') {
    return '<p class="ig-hint ig-hint--center">Switch the format to <strong>Reel cover</strong> to preview the full-screen Reel and the Reels tab.</p>';
  }
  const others = s.placeholders.slice(0, 5).map(p => tile(p.image, p.title, 'play', false));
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
    <div class="ig-grid">${tile(cover(s), 'Your new Reel', 'play', true)}${others.join('')}</div>`;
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
  const tiles = s.placeholders.slice(0, 10).map(p => tile(p.image, p.title, '', false));
  const mine =
    s.format === 'reel'
      ? `<div class="ig-tile ig-tile--new ig-tile--tall">${media(cover(s), 'Your new Reel')}<span class="ig-tile__badge">${icon('play')}</span></div>`
      : tile(cover(s), 'Your new post', s.images.length > 1 ? 'layers' : '', true);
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
