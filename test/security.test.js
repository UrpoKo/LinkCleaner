// Security regression tests: hostile input must not escape the decoder, the URL finder or the dev server.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { decodeUrl } = require('../src/decode.js');
const { findUrlsInText, trimUrl } = require('../src/links.js');
const { resolvePublicFile } = require('../serve.js');

test('wrapped javascript: and data: links decode to text, which the UIs never make clickable', () => {
  const r1 = decodeUrl('https://urldefense.proofpoint.com/v2/url?u=javascript-3Aalert-28document.domain-29&d=x');
  assert.equal(r1.url, 'javascript:alert(document.domain)');
  const r2 = decodeUrl('https://eur02.safelinks.protection.outlook.com/?url=data%3Atext%2Fhtml%2C%3Cscript%3E&data=x');
  assert.equal(r2.url, 'data:text/html,<script>');
  // Both UIs must check the protocol before creating a link or opening anything.
  for (const f of ['src/taskpane.js', 'browser-extension/popup.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.match(src, /function isWebUrl\(url\) \{\s*try \{ return \['http:', 'https:'\]\.includes\(new URL\(url\)\.protocol\)/, f);
    assert.match(src, /function openUrl\(url\) \{\s*if \(!isWebUrl\(url\)\) return;/, f);
  }
});

test('the UIs never write HTML from email or pasted content', () => {
  for (const f of ['src/taskpane.js', 'browser-extension/popup.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/, f);
  }
});

test('corrupt or hostile wrappers do not throw', () => {
  for (const url of [
    'https://urldefense.com/v3/__https://x__;@@@@!!$',            // invalid base64
    'https://urldefense.com/v3/__https://x**~__;Kw!!$',             // unknown run-length letter
    'https://urldefense.proofpoint.com/v2/url?u=-ZZ-&d=1',           // bad percent escape
    'https://urldefense.proofpoint.com/v1/url?u=%E0%A4%A&k=1',       // truncated UTF-8
    'https://urldefense.proofpoint.com/v9/url?u=x',                  // unknown version
  ]) {
    assert.doesNotThrow(() => decodeUrl(url), url);
  }
});

test('long hostile input is handled quickly', () => {
  let t = Date.now();
  trimUrl('https://a.example/' + ')'.repeat(200000));
  findUrlsInText(('https://a.example/' + ']'.repeat(1000) + ' ').repeat(200));
  decodeUrl('https://urldefense.com/v3/__https://x/' + '*'.repeat(100000) + '__;' + 'A'.repeat(1000) + '!!$');
  decodeUrl('https://urldefense.com/v3/__' + '_'.repeat(200000));
  assert.ok(Date.now() - t < 2000, 'took ' + (Date.now() - t) + ' ms');
});

test('dev server serves only the add-in folders', () => {
  assert.ok(resolvePublicFile('/src/taskpane.html'));
  assert.ok(resolvePublicFile('/assets/icon-16.png'));
  for (const bad of [
    '/package.json', '/serve.js', '/.git/config', '/README.md', '/manifest.xml',
    '/../LinkCleanerSecrets/x.html', '/src/../../x.html', '/src/%2e%2e/%2e%2e/x.html',
    '/src/..%5c..%5cx.html', '/src/%00.html', '/%E0%A4%A', '/src/',
  ]) {
    assert.equal(resolvePublicFile(bad), null, bad);
  }
});
