import interWoff from '@fontsource/inter/files/inter-latin-400-normal.woff?url';

/**
 * Bundled label font. Without an explicit font, troika fetches its default
 * from a CDN at runtime — which would break offline/PWA use.
 */
export const LABEL_FONT_URL = interWoff;
