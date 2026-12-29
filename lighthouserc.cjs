/**
 * Lighthouse CI (plan 3.3): lab scores for the production build, with budgets
 * that fail CI and reports kept as build artifacts.
 *
 * Run: npm run build:prod && npm run lighthouse
 * @lhci/cli runs through npx at a pinned version and is deliberately not a
 * devDependency: its dependency tree carries high-severity advisories, and this
 * repo keeps `npm audit --audit-level=high` at zero.
 *
 * Numbers are lab data (simulated mobile, median of 3 runs), not field data.
 */
module.exports = {
  ci: {
    collect: {
      staticDistDir: './public',
      url: [
        'http://localhost/',
        'http://localhost/portfolio/',
        'http://localhost/portfolio/sandc/',
        'http://localhost/resume/',
        'http://localhost/contact/'
      ],
      numberOfRuns: 3,
      settings: {
        // Mobile emulation and throttling are Lighthouse's defaults.
        chromeFlags: '--no-sandbox --headless=new'
      }
    },
    assert: {
      assertions: {
        // Performance is a regression floor: median lab scores were 87-100 (simulated slow 4G mobile).
        'categories:performance': ['error', { minScore: 0.85, aggregationMethod: 'median-run' }],
        'categories:accessibility': ['error', { minScore: 0.95, aggregationMethod: 'median-run' }],
        'categories:best-practices': ['error', { minScore: 0.9, aggregationMethod: 'median-run' }],
        'categories:seo': ['error', { minScore: 0.9, aggregationMethod: 'median-run' }],
        'cumulative-layout-shift': [
          'error',
          { maxNumericValue: 0.1, aggregationMethod: 'median-run' }
        ],
        'largest-contentful-paint': [
          'warn',
          { maxNumericValue: 4000, aggregationMethod: 'median-run' }
        ],
        'total-blocking-time': ['warn', { maxNumericValue: 300, aggregationMethod: 'median-run' }]
      }
    },
    upload: {
      // Reports stay with the CI run (artifact), not on a third-party server.
      target: 'filesystem',
      outputDir: './lighthouse-reports'
    }
  }
};
