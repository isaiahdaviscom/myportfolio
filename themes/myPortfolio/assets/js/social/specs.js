/**
 * Instagram sizes and limits used by the social preview tool, in one place.
 * From 2026 third-party guides (Instagram changes these; check new formats in the app).
 */
export const SPECS = {
  sizes: {
    '4:5': { w: 1080, h: 1350 },
    '3:4': { w: 1080, h: 1440 },
    '1:1': { w: 1080, h: 1080 },
    reel: { w: 1080, h: 1920 },
    story: { w: 1080, h: 1920 }
  },
  /** Profile grid tiles are cropped to 3:4 from the centre. */
  gridRatio: 3 / 4,
  /** In the main feed a Reel is shown cropped to 4:5. */
  reelFeedRatio: 4 / 5,
  /** Areas Instagram's controls cover on a 1080 × 1920 Reel (px). */
  reelSafe: { top: 220, bottom: 440, right: 150, left: 40 },
  /** Areas a Story's top bar and reply bar cover (px of 1080 × 1920). Guides differ. */
  storySafe: { top: 250, bottom: 340 },
  /**
   * Post text limits per platform. LinkedIn publishes no "see more" cut-off; guides
   * give about 140 to 210 characters, so this uses the lower figure.
   */
  platforms: {
    instagram: { name: 'Instagram', captionMax: 2200, captionPreview: 125 },
    linkedin: { name: 'LinkedIn', captionMax: 3000, captionPreview: 140 }
  },
  captionPreview: 125,
  hashtagMax: 5,
  slideMax: 20
};
