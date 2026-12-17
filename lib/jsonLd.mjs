const JSON_LD_ESCAPES = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/** Serialize JSON-LD so untrusted text cannot terminate the surrounding script element. */
export function serializeJsonLd(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (char) => JSON_LD_ESCAPES[char]);
}

export function jsonLdTag(value) {
  return `<script type="application/ld+json">${serializeJsonLd(value)}</script>`;
}
