// Decodes Proofpoint URL Defense (v1, v2, v3) and Microsoft Safe Links wrappers.
//
// The Proofpoint rules follow Proofpoint's own reference decoder (urldecoder.py,
// version 3.0.1, published on help.proofpoint.com):
//   v1: take u=...&k=, percent-decode, then HTML-unescape.
//   v2: take u=...&d= (or &c=), map '-' -> '%' and '_' -> '/', percent-decode, HTML-unescape.
//   v3: /v3/__<url>__;<base64url>!...  The <url> is percent-decoded, then every '*' is
//       replaced by the next character of the base64url-decoded (UTF-8) string, and every
//       '**X' by the next N characters, where X is one of A-Z a-z 0-9 - _ meaning N = 2..65.
//       A single slash after the scheme (https:/host) is restored to two.
//
// Everything runs locally; nothing is sent anywhere.
// Works as a browser <script> (exposes window.LinkDecoder) and as a Node module.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LinkDecoder = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const UD_PATTERN = /^https?:\/\/urldefense(?:\.proofpoint)?\.com\/(v[0-9])\//i;
  const V1_PATTERN = /u=(.+?)&k=/;
  const V2_PATTERN = /u=(.+?)&[dc]=/;
  const V3_PATTERN = /v3\/__(.+?)__;(.*?)!/;
  const V3_TOKEN = /\*(\*.)?/g;
  const V3_SINGLE_SLASH = /^([a-z0-9+.-]+:\/)([^/].+)/i;
  const SAFELINKS_HOST = /(^|\.)safelinks\.protection\.outlook\.com$/i;

  // '**A' = 2 characters, '**B' = 3, ... '**_' = 65.
  const RUN_VALUES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const RUN_MAPPING = {};
  for (let i = 0; i < RUN_VALUES.length; i++) RUN_MAPPING[RUN_VALUES[i]] = i + 2;

  const utf8 = new TextDecoder('utf-8');

  // Like Python's urllib.parse.unquote: decodes %XX runs as UTF-8, leaves a stray '%'
  // alone and does not turn '+' into a space.
  function unquote(s) {
    return s.replace(/(?:%[0-9a-fA-F]{2})+/g, run => {
      const bytes = new Uint8Array(run.length / 3);
      for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(run.substr(i * 3 + 1, 2), 16);
      return utf8.decode(bytes);
    });
  }

  const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

  // Minimal HTML unescape (numeric entities and the few named ones that appear in URLs).
  function htmlUnescape(s) {
    return s.replace(/&(#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z]+);/g, (m, ent) => {
      if (ent[0] === '#') {
        const code = ent[1] === 'x' || ent[1] === 'X' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
        try { return String.fromCodePoint(code); } catch (e) { return m; }
      }
      const v = NAMED_ENTITIES[ent.toLowerCase()];
      return v === undefined ? m : v;
    });
  }

  function base64UrlDecode(s) {
    let b64 = s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    b64 += '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return utf8.decode(bytes);
  }

  function decodeV1(url) {
    const m = V1_PATTERN.exec(url);
    if (!m) throw new Error('Not a valid URL Defense v1 link');
    return htmlUnescape(unquote(m[1]));
  }

  function decodeV2(url) {
    const m = V2_PATTERN.exec(url);
    if (!m) throw new Error('Not a valid URL Defense v2 link');
    const urlEncoded = m[1].replace(/-/g, '%').replace(/_/g, '/');
    return htmlUnescape(unquote(urlEncoded));
  }

  function decodeV3(url) {
    const m = V3_PATTERN.exec(url);
    if (!m) throw new Error('Not a valid URL Defense v3 link');
    let embedded = m[1];
    const single = V3_SINGLE_SLASH.exec(embedded);
    if (single) embedded = single[1] + '/' + single[2];
    const encodedUrl = unquote(embedded);
    // Work in Unicode code points, as Python's str indexing does.
    const chars = Array.from(base64UrlDecode(m[2]));
    let pos = 0;
    return encodedUrl.replace(V3_TOKEN, token => {
      const n = token === '*' ? 1 : RUN_MAPPING[token[2]];
      if (!n || pos + n > chars.length) throw new Error('URL Defense v3 link is truncated or corrupt');
      const out = chars.slice(pos, pos + n).join('');
      pos += n;
      return out;
    });
  }

  function decodeSafeLinks(url) {
    let u;
    try { u = new URL(url); } catch (e) { return null; }
    if (!SAFELINKS_HOST.test(u.hostname)) return null;
    const target = u.searchParams.get('url');
    return target || null;
  }

  // Removes one layer of wrapping. Returns { url, wrapper } or null if not wrapped.
  function unwrapOnce(url) {
    const ud = UD_PATTERN.exec(url);
    if (ud) {
      const version = ud[1].toLowerCase();
      if (version === 'v1') return { url: decodeV1(url), wrapper: 'Proofpoint v1' };
      if (version === 'v2') return { url: decodeV2(url), wrapper: 'Proofpoint v2' };
      if (version === 'v3') return { url: decodeV3(url), wrapper: 'Proofpoint v3' };
      throw new Error('Unknown URL Defense version ' + version);
    }
    const safe = decodeSafeLinks(url);
    if (safe) return { url: safe, wrapper: 'Safe Links' };
    return null;
  }

  // Fully unwraps a URL (wrappers can be nested, e.g. Safe Links around Proofpoint).
  // Returns { url, original, decoded, wrappers, error }.
  function decodeUrl(input) {
    const original = String(input).trim();
    let url = original;
    const wrappers = [];
    let error = null;
    for (let i = 0; i < 5; i++) {
      let step;
      try { step = unwrapOnce(url); } catch (e) { error = e.message; break; }
      if (!step || step.url === url) break;
      wrappers.push(step.wrapper);
      url = step.url;
    }
    return { url, original, decoded: wrappers.length > 0, wrappers, error };
  }

  function isWrapped(url) {
    return UD_PATTERN.test(url) || decodeSafeLinks(url) !== null;
  }

  return { decodeUrl, isWrapped, decodeV1, decodeV2, decodeV3, decodeSafeLinks, unquote, htmlUnescape };
});
