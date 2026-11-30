/**
 * Brand: one design system, two identities (MCMP v2, 5A.5).
 *
 * The professional portfolio uses the default tokens. Isaiah Davis Designs (the
 * studio) wraps its pages in data-brand="studio", which overrides only colour
 * emphasis: type, spacing, components and motion stay shared. Switch the
 * "Brand" toolbar to compare, and "Theme" for dark mode.
 */
import { icon } from '../icon.js';

const SWATCHES = [
  ['--color-accent', 'Links and accents'],
  ['--color-accent-solid', 'Primary buttons (white text)'],
  ['--color-accent-soft', 'Soft fills'],
  ['--color-accent-border', 'Soft borders'],
  ['--color-brand-emphasis', 'Studio emphasis band (.brand-emphasis, studio only)']
];

const sample = brand => `
  <section ${brand === 'studio' ? 'data-brand="studio"' : ''} style="padding:var(--space-6);background:var(--color-bg);color:var(--color-text);border-radius:var(--radius-lg)">
    <p style="font-size:var(--type-label);letter-spacing:.08em;text-transform:uppercase;color:var(--color-accent);font-weight:600">
      ${brand === 'studio' ? 'Isaiah Davis Designs · Studio' : 'Isaiah Davis · Frontend Developer'}
    </p>
    <h2 style="font-size:var(--type-h2);margin:var(--space-2) 0">
      ${brand === 'studio' ? 'Design meets technology.' : 'Where design, technology and business intersect.'}
    </h2>
    <p style="font-size:var(--type-body);max-width:60ch">
      Same components, same type scale. Only colour emphasis changes. <a href="#">A text link</a>.
    </p>
    <p style="display:flex;gap:var(--space-3);flex-wrap:wrap;margin-top:var(--space-4)">
      <a href="#" class="btn-primary">${brand === 'studio' ? 'Start a project' : 'Explore my work'}</a>
      <a href="#" class="btn-secondary">${brand === 'studio' ? 'See services' : 'View experience'}</a>
    </p>
    <p style="margin-top:var(--space-4);font-size:var(--type-h3);color:var(--color-accent)">${icon('pen-tool')} ${icon('layers')} ${icon('zap')}</p>
    ${
      brand === 'studio'
        ? `<p class="brand-emphasis" style="margin-top:var(--space-4);padding:var(--space-3) var(--space-4);border-radius:var(--radius-md);font-weight:600">Emphasis band: #181818 on #e6d34b (11.7:1)</p>`
        : ''
    }
  </section>`;

const swatches = () => `
  <table style="border-collapse:collapse;font-size:var(--type-small);margin-top:var(--space-6)">
    <thead><tr><th style="text-align:left;padding:var(--space-2)">Token</th><th style="text-align:left;padding:var(--space-2)">Use</th><th style="padding:var(--space-2)">Professional</th><th style="padding:var(--space-2)">Studio</th></tr></thead>
    <tbody>${SWATCHES.map(
      ([token, use]) => `<tr>
        <td style="padding:var(--space-2)"><code>${token}</code></td>
        <td style="padding:var(--space-2)">${use}</td>
        <td style="padding:var(--space-2)"><span style="display:block;width:3rem;height:1.5rem;border-radius:4px;border:1px solid var(--color-border);background:var(${token}, transparent)"></span></td>
        <td style="padding:var(--space-2)" data-brand="studio"><span style="display:block;width:3rem;height:1.5rem;border-radius:4px;border:1px solid var(--color-border);background:var(${token}, transparent)"></span></td>
      </tr>`
    ).join('')}</tbody>
  </table>`;

export default {
  title: 'Foundations/Brand',
  parameters: { layout: 'padded' }
};

export const SideBySide = {
  name: 'Professional and studio',
  render: () => `
    <div style="display:grid;gap:var(--space-6);grid-template-columns:repeat(auto-fit,minmax(min(100%,24rem),1fr))">
      ${sample('professional')}${sample('studio')}
    </div>
    ${swatches()}`
};

export const FollowsToolbar = {
  name: 'Follows the Brand toolbar',
  render: (_args, context) => sample(context.globals.brand === 'studio' ? 'studio' : 'professional')
};
