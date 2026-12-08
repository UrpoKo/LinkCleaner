const test = require('node:test');
const assert = require('node:assert/strict');
const { stripTracking } = require('../src/tracking.js');

test('removes utm_* and keeps the rest in order, with its encoding', () => {
  const r = stripTracking('https://www.example.com/offer?id=42&utm_source=newsletter&utm_medium=email&q=a%20b+c&utm_campaign=dec_2026#details');
  assert.equal(r.url, 'https://www.example.com/offer?id=42&q=a%20b+c#details');
  assert.deepEqual(r.removed, ['utm_source', 'utm_medium', 'utm_campaign']);
});

test('drops the ? when every parameter was tracking', () => {
  assert.equal(stripTracking('https://shop.example.com/sale?utm_source=x&fbclid=IwAR0abc&gclid=Cj0K').url,
    'https://shop.example.com/sale');
  assert.equal(stripTracking('https://example.com/?mc_cid=abc123&mc_eid=def456#top').url,
    'https://example.com/#top');
});

test('removes email-platform tokens (HubSpot, Marketo, Mailchimp, Eloqua, Klaviyo)', () => {
  const r = stripTracking('https://www.example.com/blog/post?_hsenc=p2ANqtz-8abc&_hsmi=123456&mkt_tok=NzEwLVpMVy0yMjk&elqTrackId=abc&elqaid=12&_kx=xyz&page=2');
  assert.equal(r.url, 'https://www.example.com/blog/post?page=2');
  assert.deepEqual(r.removed, ['_hsenc', '_hsmi', 'mkt_tok', 'elqTrackId', 'elqaid', '_kx']);
});

test('parameter names match case-insensitively', () => {
  assert.equal(stripTracking('https://example.com/a?UTM_Source=x&FBCLID=y&id=1').url, 'https://example.com/a?id=1');
});

test('leaves ordinary links and look-alike parameters alone', () => {
  for (const url of [
    'https://www.example.net/',
    'https://example.com/search?q=utm_source&source=web',
    'https://example.com/a?utmost=1&tracking=2&ref=home',
    'mailto:someone@example.com?subject=utm_source',
  ]) {
    const r = stripTracking(url);
    assert.equal(r.url, url);
    assert.deepEqual(r.removed, []);
  }
});

test('Instagram share link: utm_source and gwpx removed', () => {
  const r = stripTracking('https://www.instagram.com/reel/DgZ7etTsg89/?utm_source=ig_web_copy_link&gwpx=NTc4MTIwNjQ2YQ==');
  assert.equal(r.url, 'https://www.instagram.com/reel/DgZ7etTsg89/');
  assert.deepEqual(r.removed, ['utm_source', 'gwpx']);
  assert.equal(stripTracking('https://www.instagram.com/p/Cabc123/?igsh=MWQ1ZGUxMzBkMA==').url, 'https://www.instagram.com/p/Cabc123/');
});

test('site rules only apply on their own site', () => {
  assert.equal(stripTracking('https://youtu.be/dQw4w9WgXcQ?si=AbCdEf123&t=42').url, 'https://youtu.be/dQw4w9WgXcQ?t=42');
  assert.equal(stripTracking('https://x.com/someone/status/1?s=20&t=AbC').url, 'https://x.com/someone/status/1');
  // "si", "s", "t" and "ref" are ordinary parameters on other sites.
  const other = 'https://example.com/page?si=1&s=2&t=3&ref=home';
  assert.equal(stripTracking(other).url, other);
  // A look-alike host is not treated as Instagram.
  const fake = 'https://notinstagram.com/x?gwpx=1';
  assert.equal(stripTracking(fake).url, fake);
});
