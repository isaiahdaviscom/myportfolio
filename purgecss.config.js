module.exports = {
  content: [
    'layouts/**/*.html',
    'themes/**/layouts/**/*.html',
    'content/**/*.md',
    'static/**/*.html',
    'static/**/*.js'
  ],
  css: ['static/css/styles.css'],
  safelist: {
    standard: [
      'hugo-*',
      'highlight',
      'chroma',
      'highlight-*',
      'dark',
      'light',
      'theme-*',
      'animate-*',
      'transition-*',
      'sr-only',
      'not-sr-only',
      'hover\\:*',
      'focus\\:*',
      'active\\:*',
      'group-hover\\:*',
      'group-focus\\:*'
    ],
    deep: [/^hljs-/, /^chroma/, /^highlight/, /^language-/, /^token/, /^theme-/, /^dark/, /^light/],
    greedy: [/^hover:/, /^focus:/, /^group-/, /^sm:/, /^md:/, /^lg:/, /^xl:/, /^2xl:/]
  },
  keyframes: true,
  fontFace: true,
  variables: true
};
