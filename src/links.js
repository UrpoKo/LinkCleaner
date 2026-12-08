// Collects the links in an email body: <a href> anchors plus bare URLs in the text.
// Works as a browser <script> (exposes window.LinkExtractor) and as a Node module.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LinkExtractor = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TEXT_URL = /\bhttps?:\/\/[^\s<>"'`]+/gi;
  const TRAILING = /[.,;:!?'"]$/;

  // Strips punctuation that usually ends a sentence, and a closing bracket
  // that has no matching opening bracket inside the URL.
  // Counts brackets once and walks back from the end, so it stays fast on very long input.
  const PAIRS = { ')': '(', ']': '[', '}': '{' };
  function trimUrl(url) {
    const count = {};
    for (const ch of url) if ('()[]{}'.includes(ch)) count[ch] = (count[ch] || 0) + 1;
    let end = url.length;
    while (end > 0) {
      const last = url[end - 1];
      if (TRAILING.test(last)) { end--; continue; }
      const open = PAIRS[last];
      if (open && (count[last] || 0) > (count[open] || 0)) { count[last]--; end--; continue; }
      break;
    }
    return url.slice(0, end);
  }

  function findUrlsInText(text) {
    const out = [];
    for (const m of String(text).matchAll(TEXT_URL)) {
      const url = trimUrl(m[0]);
      if (url.length > 'https://'.length) out.push(url);
    }
    return out;
  }

  // html: the message body as HTML. domParser: a DOMParser instance.
  // Returns [{ text, href, source: 'link' | 'text' }] in document order.
  function extractFromHtml(html, domParser) {
    const doc = domParser.parseFromString(html, 'text/html');
    const found = [];
    const walker = doc.createTreeWalker(doc.body || doc.documentElement, 0x1 | 0x4 /* elements + text */);
    for (let node = walker.currentNode; node; node = walker.nextNode()) {
      if (node.nodeType === 1 && node.tagName === 'A' && node.hasAttribute('href')) {
        const href = node.getAttribute('href').trim();
        if (/^https?:\/\//i.test(href)) {
          found.push({ text: (node.textContent || '').replace(/\s+/g, ' ').trim(), href, source: 'link' });
        }
      } else if (node.nodeType === 3 && !insideAnchorOrScript(node)) {
        for (const url of findUrlsInText(node.nodeValue)) found.push({ text: '', href: url, source: 'text' });
      }
    }
    return found;
  }

  function insideAnchorOrScript(node) {
    for (let p = node.parentNode; p; p = p.parentNode) {
      if (p.nodeType === 1 && /^(A|SCRIPT|STYLE|HEAD)$/.test(p.tagName)) return true;
    }
    return false;
  }

  return { findUrlsInText, extractFromHtml, trimUrl };
});
