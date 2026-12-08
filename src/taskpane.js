/* global Office, LinkDecoder, LinkExtractor, LinkTracking */
// UrpoKo's LinkCleaner - task pane logic.
// Reads the open email's HTML, collects the links and shows them unwrapped,
// optionally with marketing/tracking parameters removed.

let allLinks = [];

Office.onReady(() => {
  document.getElementById('onlyWrapped').addEventListener('change', render);
  document.getElementById('stripTracking').addEventListener('change', render);
  loadLinks();
  // When the pane is pinned, reload when the user selects another email (Mailbox 1.5+).
  try {
    Office.context.mailbox.addHandlerAsync(Office.EventType.ItemChanged, loadLinks);
  } catch (e) { /* older clients: pane is not pinnable */ }
});

function loadLinks() {
  const item = Office.context.mailbox.item;
  setStatus('Loading…');
  allLinks = [];
  render();
  if (!item) { setStatus('Select an email.'); return; }

  item.body.getAsync(Office.CoercionType.Html, result => {
    if (result.status !== Office.AsyncResultStatus.Succeeded) {
      setStatus('Could not read the email: ' + result.error.message);
      return;
    }
    allLinks = extractLinks(result.value);
    render();
  });
}

function extractLinks(html) {
  const seen = new Map();
  for (const found of LinkExtractor.extractFromHtml(html, new DOMParser())) {
    const r = LinkDecoder.decodeUrl(found.href);
    const t = LinkTracking.stripTracking(r.url);
    const key = t.url;
    if (seen.has(key)) {
      const prev = seen.get(key);
      if (!prev.text && found.text) prev.text = found.text;
      continue;
    }
    seen.set(key, {
      text: found.text,
      source: found.source,
      original: r.original,
      unwrapped: r.url,
      untracked: t.url,
      removed: t.removed,
      wrapped: r.decoded,
      wrappers: r.wrappers,
      error: r.error
    });
  }
  // Wrapped links first, then the rest in document order.
  return [...seen.values()].sort((x, y) => Number(y.wrapped) - Number(x.wrapped));
}

function render() {
  const list = document.getElementById('links');
  list.textContent = '';
  if (!allLinks.length && document.getElementById('status').textContent === 'Loading…') return;

  const onlyChanged = document.getElementById('onlyWrapped').checked;
  const strip = document.getElementById('stripTracking').checked;
  for (const l of allLinks) {
    l.clean = strip ? l.untracked : l.unwrapped;
    l.changed = l.wrapped || (strip && l.removed.length > 0);
  }
  const shown = onlyChanged ? allLinks.filter(l => l.changed || l.error) : allLinks;
  const wrappedCount = allLinks.filter(l => l.wrapped).length;
  const trackedCount = allLinks.filter(l => l.removed.length).length;
  setStatus(`${allLinks.length} link(s), ${wrappedCount} wrapped, ${trackedCount} with tracking.` +
            (shown.length ? '' : onlyChanged && allLinks.length ? ' Untick "Only changed links" to see the rest.' : ''));

  for (const link of shown) {
    const li = document.createElement('li');

    const text = document.createElement('div');
    text.className = 'text';
    text.textContent = link.text || (link.source === 'text' ? '(URL in text)' : '(no link text)');
    const badge = document.createElement('span');
    badge.className = link.wrapped ? 'badge' : 'badge plain';
    badge.textContent = link.wrapped ? 'unwrapped: ' + link.wrappers.join(' → ') : link.error ? 'still wrapped' : 'not wrapped';
    text.appendChild(badge);
    if (link.error) {
      const warn = document.createElement('span');
      warn.className = 'badge warn';
      warn.textContent = 'could not decode: ' + link.error;
      text.appendChild(warn);
    }
    if (strip && link.removed.length) {
      const trk = document.createElement('span');
      trk.className = 'badge';
      trk.textContent = 'tracking removed';
      trk.title = 'Removed: ' + link.removed.join(', ');
      text.appendChild(trk);
    }

    const url = document.createElement('div');
    url.className = 'url';
    const isWeb = isWebUrl(link.clean);
    if (isWeb) {
      const a = document.createElement('a');
      a.href = link.clean;
      a.textContent = link.clean;
      if (link.clean !== link.original) a.title = 'Original: ' + link.original;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.addEventListener('click', ev => { ev.preventDefault(); openUrl(link.clean); });
      url.appendChild(a);
    } else {
      url.textContent = link.clean + ' (not a web address, not opened)';
    }

    const actions = document.createElement('div');
    actions.className = 'actions';
    if (isWeb) actions.appendChild(button('Open', () => openUrl(link.clean)));
    actions.appendChild(button('Copy', ev => copyText(link.clean, ev.target)));

    li.append(text, url, actions);
    list.appendChild(li);
  }
}

// A wrapped link can decode to anything (javascript:, data:, file:...); only http(s) is opened.
function isWebUrl(url) {
  try { return ['http:', 'https:'].includes(new URL(url).protocol); } catch (e) { return false; }
}

function openUrl(url) {
  if (!isWebUrl(url)) return;
  // openBrowserWindow opens the system browser in desktop Outlook; fall back to window.open.
  if (Office.context.ui && typeof Office.context.ui.openBrowserWindow === 'function') {
    try { Office.context.ui.openBrowserWindow(url); return; } catch (e) { /* fall through */ }
  }
  window.open(url, '_blank', 'noopener');
}

function copyText(text, btn) {
  const done = () => { const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = t), 1200); };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text) && done());
  } else if (fallbackCopy(text)) {
    done();
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

function button(label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function setStatus(text) {
  document.getElementById('status').textContent = text;
}
