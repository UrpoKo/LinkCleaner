// Run with: npm test   (uses Node's built-in test runner, no dependencies)
const test = require('node:test');
const assert = require('node:assert/strict');
const { decodeUrl, isWrapped } = require('../src/decode.js');
const { findUrlsInText, trimUrl } = require('../src/links.js');

function decodesTo(wrapped, expected, wrappers) {
  const r = decodeUrl(wrapped);
  assert.equal(r.error, null, 'unexpected error: ' + r.error);
  assert.equal(r.url, expected);
  assert.equal(r.decoded, true);
  if (wrappers) assert.deepEqual(r.wrappers, wrappers);
}

test('v1: percent-decoded, then HTML-unescaped', () => {
  decodesTo(
    'https://urldefense.proofpoint.com/v1/url?u=http://www.example.com/page%3Fa%3D1%26amp%3Bb%3D2&k=oIvRg1%2BdGAgOoM1BIlLLqw%3D%3D%0A&r=Zb3fKw8u%2BX2pZ6E9H7c%3D%0A&m=q9zW%2F1kE%3D%0A&s=4f0c3b2a1e',
    'http://www.example.com/page?a=1&b=2',
    ['Proofpoint v1']);
});

test('v1: a literal + stays a +', () => {
  decodesTo(
    'https://urldefense.proofpoint.com/v1/url?u=https://example.com/search%3Fq%3Da+b&k=abc%3D%0A&r=x&m=y&s=z',
    'https://example.com/search?q=a+b');
});

test('v2: - becomes % and _ becomes /', () => {
  decodesTo(
    'https://urldefense.proofpoint.com/v2/url?u=https-3A__www.example.com_path_page.html-3Fid-3D123-26lang-3Den-5Fgb&d=DwMFaQ&c=euGZstcaTDllvimEN8b7jXrwqOf-v5A_CdpgnVfiiMM&r=9xQ1kLm3Zp0Rr&m=Ab12Cd34Ef56&s=Gh78Ij90Kl12&e=',
    'https://www.example.com/path/page.html?id=123&lang=en_gb',
    ['Proofpoint v2']);
});

test('v2: ends at &c= when there is no &d=', () => {
  decodesTo(
    'https://urldefense.proofpoint.com/v2/url?u=http-3A__intranet.example.org_a-2Db-2Dc_&c=abc&r=def&m=ghi&s=jkl&e=',
    'http://intranet.example.org/a-b-c/');
});

test('v3: single * replaced from the encoded bytes', () => {
  decodesTo(
    'https://urldefense.com/v3/__https://google.com:443/search?q=a*test&gs=ps__;Kw!!-612Flbf0JcQFZPhCh2EO2hl2Tx6S-WtCo4RbqiL-iBQRQbP37cHHTqsQ$',
    'https://google.com:443/search?q=a+test&gs=ps',
    ['Proofpoint v3']);
});

test('v3: several * tokens are filled in order', () => {
  decodesTo(
    'https://urldefense.com/v3/__https://example.com/report?id=1&name=Smith*Co&mail=jane*example.com__;K0A!!LpKI!kB3zT9x2Qm8yP4wV7nH1jR6sD0fG5aE$',
    'https://example.com/report?id=1&name=Smith+Co&mail=jane@example.com');
});

test('v3: **X run-length tokens (A = 2 chars, D = 5 chars)', () => {
  decodesTo(
    'https://urldefense.com/v3/__https://example.com/q?x=1**A2__;Kys!!AbCd!eFgH$',
    'https://example.com/q?x=1++2');
  decodesTo(
    'https://urldefense.com/v3/__https://example.com/files**D__;L2EgYj8!!AbCd!eFgH$',
    'https://example.com/files/a b?');
});

test('v3: * and ** mixed', () => {
  decodesTo(
    'https://urldefense.com/v3/__https://example.com/a*b**Ac__;K0Aj!!AbCd!eFgH$',
    'https://example.com/a+b@#c');
});

test('v3: replaced characters can be non-ASCII (UTF-8)', () => {
  decodesTo(
    'https://urldefense.com/v3/__https://example.fi/haku?q=p*iv*__;w6TDpA!!Q2xo!ZmF0$',
    'https://example.fi/haku?q=päivä');
});

test('v3: % in the original is carried in the encoded bytes', () => {
  decodesTo(
    'https://urldefense.com/v3/__https://shop.example.com/sale?d=50*off__;JQ!!Q2xo!ZmF0$',
    'https://shop.example.com/sale?d=50%off');
});

test('v3: no replaced characters (empty byte section)', () => {
  decodesTo(
    'https://urldefense.com/v3/__https://www.example.com/news/2026/article.html__;!!Q2xo!ZmF0VGhpbmc$',
    'https://www.example.com/news/2026/article.html');
});

test('v3: single slash after the scheme is restored', () => {
  decodesTo(
    'https://urldefense.com/v3/__https:/www.example.com/path__;!!Q2xo!ZmF0$',
    'https://www.example.com/path');
});

test('v3 on the urldefense.proofpoint.com host', () => {
  decodesTo(
    'https://urldefense.proofpoint.com/v3/__https://example.com/x*y__;Kw!!Q2xo!ZmF0$',
    'https://example.com/x+y');
});

test('v3: corrupt link (too few encoded bytes) is reported, URL left as is', () => {
  const bad = 'https://urldefense.com/v3/__https://example.com/a*b*c__;Kw!!Q2xo!ZmF0$';
  const r = decodeUrl(bad);
  assert.equal(r.decoded, false);
  assert.equal(r.url, bad);
  assert.match(r.error, /truncated|corrupt/);
});

test('Safe Links: url parameter is unwrapped', () => {
  decodesTo(
    'https://eur02.safelinks.protection.outlook.com/?url=https%3A%2F%2Fwww.example.com%2Fdocs%3Fa%3D1%26b%3D2&data=05%7C02%7Cuser%40example.com%7C1a2b3c%7C0%7C0%7C638000000000000000&sdata=AbCdEf%3D&reserved=0',
    'https://www.example.com/docs?a=1&b=2',
    ['Safe Links']);
});

test('nested: Safe Links around Proofpoint v3', () => {
  const inner = 'https://urldefense.com/v3/__https://example.com/x*y__;Kw!!Q2xo!ZmF0$';
  decodesTo(
    'https://nam12.safelinks.protection.outlook.com/?url=' + encodeURIComponent(inner) + '&data=05%7C02&reserved=0',
    'https://example.com/x+y',
    ['Safe Links', 'Proofpoint v3']);
});

test('ordinary links are left unchanged and not marked decoded', () => {
  for (const url of ['https://www.example.net/', 'https://example.com/?u=https-3A__x&d=1', 'https://urldefense.com/']) {
    const r = decodeUrl(url);
    assert.equal(r.url, url);
    assert.equal(r.decoded, false);
    assert.equal(r.error, null);
  }
  assert.equal(isWrapped('https://www.example.net/'), false);
  assert.equal(isWrapped('https://urldefense.com/v3/__https://a.b__;!!x$'), true);
});

test('plain-text URL finder trims sentence punctuation and stray brackets', () => {
  const text = 'See https://example.com/a. Also (https://example.com/b_(c)) and ' +
    'https://urldefense.com/v3/__https://example.com/x*y__;Kw!!Q2xo!ZmF0$, thanks!';
  assert.deepEqual(findUrlsInText(text), [
    'https://example.com/a',
    'https://example.com/b_(c)',
    'https://urldefense.com/v3/__https://example.com/x*y__;Kw!!Q2xo!ZmF0$',
  ]);
  assert.equal(trimUrl('https://example.com/?q=1);'), 'https://example.com/?q=1');
});

test('browser extension uses the same decoder files (run npm run sync-extension)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  for (const f of ['decode.js', 'links.js', 'tracking.js']) {
    const a = fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
    const b = fs.readFileSync(path.join(__dirname, '..', 'browser-extension', f), 'utf8');
    assert.equal(b, a, `browser-extension/${f} differs from src/${f}`);
  }
});
