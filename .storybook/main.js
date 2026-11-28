/** @type { import('@storybook/html-vite').StorybookConfig } */
const config = {
  stories: ['../stories/**/*.stories.@(js|jsx|ts|tsx|mdx)'],

  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],

  framework: {
    name: '@storybook/html-vite',
    options: {}
  },

  docs: {
    autodocs: 'tag'
  },

  staticDirs: ['../static'],

  // Vite copies its publicDir (default: ./public) into the build output. Here
  // ./public is Hugo's output, so the whole site, its index.html included, was
  // landing in public/storybook/ and replacing Storybook's own page.
  // staticDirs above already serves the assets the stories need.
  viteFinal: async viteConfig => ({ ...viteConfig, publicDir: false })
};

export default config;
