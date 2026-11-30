// postcss.config.js
// Array format with explicit require() calls bypasses postcss-load-config v5's
// async ESM import() resolver, which fails on some plugin exports in CI.
// Each plugin is resolved and instantiated here — no dynamic import needed.
//
// Export types (verified):
//   @tailwindcss/postcss          -> require() returns function directly
//   @fullhuman/postcss-purgecss   -> v9: require() returns the function (v7: require().default)
//   autoprefixer                  -> require() returns function directly
//   cssnano                       -> require() returns function directly

const isProduction = process.env.NODE_ENV === 'production';

const plugins = [require('@tailwindcss/postcss')];

// Accept both export shapes so a PurgeCSS major upgrade can't break the build again.
const purgecssModule = require('@fullhuman/postcss-purgecss');
const purgecss = purgecssModule.default || purgecssModule;

if (isProduction) {
  plugins.push(
    purgecss({
      content: [
        './layouts/**/*.html',
        './themes/**/layouts/**/*.html',
        './content/**/*.md',
        './content/**/*.html',
        './static/**/*.html',
        './static/**/*.js',
        './src/**/*.js',
        // Storybook stories show states no template uses yet (for example data-brand="studio")
        './stories/**/*.js'
      ],
      safelist: {
        standard: [
          'dark',
          'light',
          'theme-switching',
          'theme-dark',
          'theme-light',
          /^theme-/,
          /^hljs-/,
          /^chroma/,
          /^highlight/,
          /^language-/,
          /^token/,
          'sr-only',
          'not-sr-only'
        ],
        deep: [
          /^hljs-/,
          /^chroma/,
          /^highlight/,
          /^language-/,
          /^token/,
          /^theme-/,
          /dark/,
          /light/
        ],
        greedy: [
          /^hover:/,
          /^focus:/,
          /^active:/,
          /^group-/,
          /^focus-visible:/,
          /^focus-within:/,
          /^sm:/,
          /^md:/,
          /^lg:/,
          /^xl:/,
          /^2xl:/
        ]
      },
      keyframes: true,
      fontFace: true,
      variables: true
    }),
    require('autoprefixer'),
    require('cssnano')({
      preset: [
        'default',
        {
          discardComments: {
            removeAll: true
          }
        }
      ]
    })
  );
}

module.exports = { plugins };
