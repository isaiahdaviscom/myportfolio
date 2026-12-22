// esbuild bundles CSS imported from JavaScript (e.g. the feedback widget's styles).
declare module '*.css';

// Globals used by the site script (assets/js/site/footer.js) and Google Tag Manager.
interface Window {
  dataLayer: Array<Record<string, any>>;
  gtag: (...args: unknown[]) => void;
  __SITE_GTM__?: { id?: string; [key: string]: unknown };
}
