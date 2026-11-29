/**
 * Typography: the site's font scaling system.
 *
 * Nine named styles plus "hero", defined once in src/css/theme/tokens.css as
 * --type-* tokens. Each grows smoothly from a 360px phone to a 1280px desktop.
 * The sizes shown here are read live from the browser, so resize the preview (or
 * use the viewport toolbar) to watch them change, and use the "Text size"
 * toolbar to simulate a visitor's larger browser font setting.
 */

const STYLES = [
  ['hero', 1.05, 700, 'The home name only', 'Isaiah Davis'],
  ['display', 1.05, 700, 'Hero statements', 'Designer, developer'],
  ['h1', 1.1, 600, 'Page titles', 'How this site is built'],
  ['h2', 1.25, 600, 'Section headings', 'Selected work'],
  ['h3', 1.35, 600, 'Sub-headings', 'What I led'],
  ['title', 1.35, 600, 'Card and list titles', 'Figma Tokens and the Source of Truth'],
  [
    'lead',
    1.7,
    400,
    'Introductions and taglines',
    'I design and build fast, accessible interfaces.'
  ],
  [
    'body',
    1.7,
    400,
    'Reading text',
    'Body text is 16px on every screen and grows with browser settings.'
  ],
  [
    'small',
    1.55,
    400,
    'Card text, UI and metadata',
    'Card summaries, buttons, dates and table cells.'
  ],
  ['label', 1.4, 600, 'Eyebrows, chips, captions. Nothing smaller.', 'FRONTEND DEVELOPER']
];

const cell =
  'padding:0.75rem 1rem 0.75rem 0;border-bottom:1px solid var(--color-border);vertical-align:baseline;';
const meta =
  'font-family:var(--font-mono);font-size:var(--type-label);color:var(--color-text-muted);';

/** Fill each "computed" cell with the size and line height the browser resolved. */
function readSizes(root) {
  root.querySelectorAll('[data-sample]').forEach(sample => {
    const cs = getComputedStyle(sample);
    const out = root.querySelector(`[data-computed="${sample.dataset.sample}"]`);
    if (out)
      out.textContent = `${parseFloat(cs.fontSize).toFixed(1)} / ${parseFloat(cs.lineHeight).toFixed(1)}px`;
  });
  const vw = root.querySelector('[data-viewport]');
  if (vw)
    vw.textContent = `Preview width ${window.innerWidth}px · root ${getComputedStyle(document.documentElement).fontSize}`;
}

function live(root) {
  const update = () => root.isConnected && readSizes(root);
  requestAnimationFrame(() => requestAnimationFrame(update));
  document.fonts?.ready.then(update);
  window.addEventListener('resize', update);
  return root;
}

export default {
  title: 'Foundations/Typography',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Use a `--type-*` token for every `font-size`; Stylelint rejects one-off `px`/`rem` sizes in `src/css`. ' +
          'The older `--text-*`, `--compact-*` and `--comfort-*` tokens are aliases of these styles. ' +
          'Line heights: headings 1.05–1.35, reading text 1.7, UI text 1.55.'
      }
    }
  }
};

export const Scale = {
  render: () => {
    const root = document.createElement('div');
    root.style.color = 'var(--color-text-primary)';
    root.innerHTML = `
      <p data-viewport style="${meta}margin:0 0 1rem"></p>
      <div style="overflow-x:auto">
        <table style="border-collapse:collapse;width:100%">
          <thead><tr style="text-align:left;${meta}">
            <th scope="col" style="${cell}">Style</th>
            <th scope="col" style="${cell}">Sample</th>
            <th scope="col" style="${cell}">Size / line height</th>
          </tr></thead>
          <tbody>${STYLES.map(
            ([name, lh, weight, use, text]) => `
            <tr>
              <th scope="row" style="${cell}text-align:left;min-width:10rem">
                <code style="font-size:var(--type-small)">--type-${name}</code>
                <div style="${meta}font-weight:400">${use}</div>
              </th>
              <td style="${cell}"><div data-sample="${name}" style="font-size:var(--type-${name});line-height:${lh};font-weight:${weight}">${text}</div></td>
              <td style="${cell}${meta}white-space:nowrap" data-computed="${name}"></td>
            </tr>`
          ).join('')}
          </tbody>
        </table>
      </div>`;
    return live(root);
  }
};

export const ReadingPage = {
  name: 'Reading page',
  render: () => `
    <article style="max-width:42rem;color:var(--color-text-primary)">
      <p style="font-size:var(--type-label);font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:var(--color-accent);margin:0 0 0.5rem">Case study</p>
      <h1 style="font-size:var(--type-h1);line-height:1.1;margin:0 0 1rem">A design system with an owner</h1>
      <p style="font-size:var(--type-lead);line-height:var(--leading-relaxed);color:var(--color-text-secondary);margin:0 0 2rem">How the named styles stack on a real page: eyebrow, title, introduction, sections and card text.</p>
      <h2 style="font-size:var(--type-h2);line-height:1.25;margin:0 0 0.75rem">What I led</h2>
      <p style="font-size:var(--type-body);line-height:var(--leading-relaxed);color:var(--color-text-secondary);margin:0 0 1.5rem">Components alone don't create consistency. Governance decides what belongs in the system, and training gets developers using it the same way.</p>
      <h3 style="font-size:var(--type-h3);line-height:1.35;margin:0 0 0.75rem">Card</h3>
      <div style="border-top:1px solid var(--color-border);padding-top:1rem">
        <p style="font-size:var(--type-title);line-height:1.35;font-weight:600;margin:0 0 0.25rem">Card title</p>
        <p style="font-size:var(--type-small);line-height:var(--leading-normal);color:var(--color-text-secondary);margin:0">Card summaries use the small style with comfortable spacing, so two or three lines stay easy to scan.</p>
      </div>
    </article>`
};
