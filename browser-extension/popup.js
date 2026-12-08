/* global LinkDecoder, LinkExtractor, LinkTracking, chrome */
// Popup: decodes every link found in the pasted text. Everything stays in this popup.
const input = document.getElementById('input');
const results = document.getElementById('results');
const status = document.getElementById('status');
const stripBox = document.getElementById('stripTracking');

const hint = document.getElementById('hint');

input.addEventListener('input', () => { hint.textContent = ''; render(); });
stripBox.addEventListener('change', render);
document.getElementById('pasteBtn').addEventListener('click', () => pasteFromClipboard(true));
document.getElementById('clearBtn').addEventListener('click', () => {
  input.value = '';
  hint.textContent = '';
  render();
  input.focus();
});
input.focus();
// When the popup opens, fill in a copied link automatically (needs the clipboardRead permission).
pasteFromClipboard(false);

// Reads the clipboard locally. Nothing leaves the popup.
async function pasteFromClipboard(userClicked) {
  let text = '';
  try {
    text = await navigator.clipboard.readText();
  } catch (e) {
    if (userClicked) hint.textContent = 'Clipboard not available. Press Ctrl+V in the box.';
    return;
  }
  if (!LinkExtractor.findUrlsInText(text).length) {
    if (userClicked) hint.textContent = 'The clipboard has no link.';
    return;
  }
  input.value = text.trim();
  hint.textContent = 'Pasted from clipboard';
  render();
}

function render() {
  results.textContent = '';
  const text = input.value.trim();
  if (!text) { status.textContent = ''; return; }

  const seen = new Set();
  const links = [];
  for (const href of LinkExtractor.findUrlsInText(text)) {
    const r = LinkDecoder.decodeUrl(href);
    const t = stripBox.checked ? LinkTracking.stripTracking(r.url) : { url: r.url, removed: [] };
    r.url = t.url;
    r.removed = t.removed;
    if (seen.has(r.url)) continue;
    seen.add(r.url);
    links.push(r);
  }
  if (!links.length) { status.textContent = 'No http:// or https:// link found.'; return; }
  const decoded = links.filter(l => l.decoded).length;
  const tracked = links.filter(l => l.removed.length).length;
  status.textContent = links.length === 1 ? '' : `${links.length} links, ${decoded} unwrapped, ${tracked} with tracking removed.`;

  for (const link of links) {
    const li = document.createElement('li');

    const badge = document.createElement('span');
    badge.className = link.decoded ? 'badge' : link.error ? 'badge warn' : 'badge plain';
    badge.textContent = link.decoded ? 'unwrapped: ' + link.wrappers.join(' → ')
      : link.error ? 'could not decode: ' + link.error : 'not wrapped';

    const badges = document.createElement('div');
    badges.className = 'badges';
    badges.appendChild(badge);
    if (link.removed.length) {
      const trk = document.createElement('span');
      trk.className = 'badge';
      trk.textContent = 'tracking removed';
      trk.title = 'Removed: ' + link.removed.join(', ');
      badges.appendChild(trk);
    }

    const url = document.createElement('div');
    url.className = 'url';
    // A wrapped link can decode to anything (javascript:, data:, file:...). Only http(s)
    // addresses become clickable; anything else is shown as plain text with a warning.
    const isWeb = isWebUrl(link.url);
    if (isWeb) {
      const a = document.createElement('a');
      a.href = link.url;
      a.textContent = link.url;
      a.title = link.url !== link.original ? 'Original: ' + link.original : '';
      a.rel = 'noopener noreferrer';
      a.addEventListener('click', ev => { ev.preventDefault(); openUrl(link.url); });
      url.appendChild(a);
    } else {
      url.textContent = link.url;
      const warn = document.createElement('span');
      warn.className = 'badge warn';
      warn.textContent = 'not a web address: not opened';
      badges.appendChild(warn);
    }

    const actions = document.createElement('div');
    actions.className = 'actions';
    const copyBtn = button('Copy clean link', ev => copy(link.url, ev.target));
    copyBtn.className = 'primary';
    actions.append(copyBtn);
    if (isWeb) actions.append(button('Open', () => openUrl(link.url)));

    li.append(badges, url, actions);
    results.appendChild(li);
  }
}

function isWebUrl(url) {
  try { return ['http:', 'https:'].includes(new URL(url).protocol); } catch (e) { return false; }
}

function openUrl(url) {
  if (!isWebUrl(url)) return;
  if (typeof chrome !== 'undefined' && chrome.tabs) chrome.tabs.create({ url });
  else window.open(url, '_blank', 'noopener');
}

function copy(text, btn) {
  const label = btn.textContent;
  navigator.clipboard.writeText(text).then(() => {
    btn.textContent = 'Copied ✓';
    setTimeout(() => (btn.textContent = label), 1200);
  }, () => { btn.textContent = 'Copy failed'; });
}

function button(label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
