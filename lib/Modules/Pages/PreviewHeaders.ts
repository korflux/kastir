/**
 * CSP da prévia: scripts inline rodam por design (HTML/snippet do rascunho).
 * sandbox sem allow-same-origin deixa a origin opaca (sem cookie/storage/fetch).
 * img-src https: cobre imagens remotas do draft e também um canal de beacon —
 * default-src 'none' já corta XHR; o EDITOR que injeta o script já lê o DOM
 * no painel. font/media ficam em self+data (externos raros em rascunho).
 *
 * `frameAncestors` é a única diferença entre as duas prévias: a aba própria (`/p/{slug}`) não
 * aceita iframe; a embutida no painel aceita só a própria origem.
 */
function previewHeaders(frameAncestors: "'none'" | "'self'") {
  return {
    "Cache-Control": "private, no-store",
    "Content-Type": "text/html; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Content-Security-Policy": `sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; media-src 'self' data:; frame-ancestors ${frameAncestors}; base-uri 'none'; form-action 'none'`,
  };
}

/** Prévia em aba própria (`/p/{slug}`). */
export const PREVIEW_HEADERS = previewHeaders("'none'");

/** Moldura da prévia dentro do painel (`GET /api/admin/pages/preview`). */
export const EMBEDDED_PREVIEW_HEADERS = previewHeaders("'self'");
