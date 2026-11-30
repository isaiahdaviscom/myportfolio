import '../static/css/inter-font.css';
import '../static/css/styles.css';

/** @type { import('@storybook/html').Preview } */
const preview = {
  parameters: {
    actions: { argTypesRegex: '^on[A-Z].*' },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/
      }
    },
    docs: {
      toc: true
    },
    viewport: {
      viewports: {
        mobile: {
          name: 'Mobile',
          styles: {
            width: '375px',
            height: '667px'
          }
        },
        tablet: {
          name: 'Tablet',
          styles: {
            width: '768px',
            height: '1024px'
          }
        },
        desktop: {
          name: 'Desktop',
          styles: {
            width: '1440px',
            height: '900px'
          }
        },
        desktopXL: {
          name: 'Desktop XL',
          styles: {
            width: '1920px',
            height: '1080px'
          }
        }
      }
    },
    backgrounds: {
      default: 'light',
      values: [
        {
          name: 'light',
          value: '#ffffff'
        },
        {
          name: 'dark',
          value: '#1a1a1a'
        },
        {
          name: 'gray',
          value: '#f5f5f5'
        }
      ]
    }
  },

  globalTypes: {
    theme: {
      description: 'Global theme for components',
      defaultValue: 'light',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: ['light', 'dark'],
        dynamicTitle: true
      }
    },
    brand: {
      description: 'Professional (default) or the Isaiah Davis Designs studio scope',
      toolbar: {
        title: 'Brand',
        icon: 'component',
        items: [
          { value: 'professional', title: 'Professional' },
          { value: 'studio', title: 'Studio (Isaiah Davis Designs)' }
        ],
        dynamicTitle: true
      }
    },
    textSize: {
      description: 'Simulates the visitor\x27s browser font-size setting',
      toolbar: {
        title: 'Text size',
        icon: 'zoom',
        items: [
          { value: '100', title: 'Default (16px)' },
          { value: '125', title: 'Large (20px)' },
          { value: '150', title: 'Larger (24px)' },
          { value: '200', title: 'Largest (32px)' }
        ],
        dynamicTitle: true
      }
    }
  },

  initialGlobals: { textSize: '100', brand: 'professional' },

  decorators: [
    (story, context) => {
      // Every --type-* size is rem based, so changing the root shows real reflow.
      document.documentElement.style.fontSize = `${context.globals.textSize || 100}%`;
      // Studio pages set data-brand="studio"; only colour emphasis changes.
      if (context.globals.brand === 'studio') document.documentElement.dataset.brand = 'studio';
      else delete document.documentElement.dataset.brand;
      return story();
    }
  ]
};

export default preview;
