// Minimal HTTPS static server for local testing at https://localhost:3000
// Uses the trusted development certificate created by: npx office-addin-dev-certs install
//
// Security: listens on this computer only (127.0.0.1), serves only the folders the add-in
// needs (src, assets, test), only GET/HEAD, and never anything outside those folders.
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 3000;
const HOSTS = ['127.0.0.1', '::1']; // "localhost" can resolve to either
const ROOT = __dirname;
const PUBLIC_DIRS = ['src', 'assets', 'test'].map(d => path.join(ROOT, d) + path.sep);
const certDir = path.join(os.homedir(), '.office-addin-dev-certs');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
                '.css': 'text/css; charset=utf-8', '.png': 'image/png' };

// Returns the file to serve, or null if the path is not allowed.
function resolvePublicFile(rawUrl) {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(rawUrl, 'https://localhost').pathname); }
  catch (e) { return null; }
  if (urlPath.includes('\0')) return null;
  const file = path.resolve(ROOT, '.' + path.posix.normalize('/' + urlPath));
  if (!PUBLIC_DIRS.some(dir => file.startsWith(dir))) return null;
  const type = TYPES[path.extname(file).toLowerCase()];
  return type ? { file, type } : null;
}

function send(res, status, body, type) {
  res.writeHead(status, {
    'Content-Type': type || 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(body);
}

function handle(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
  const target = resolvePublicFile(req.url);
  // Log only the path (never query strings), to see whether Outlook is loading the add-in.
  console.log(new Date().toLocaleTimeString(), req.method, (req.url || '').split('?')[0], target ? '' : '(refused)');
  if (!target) return send(res, 404, 'Not found');
  fs.readFile(target.file, (err, data) => {
    if (err) return send(res, 404, 'Not found');
    send(res, 200, req.method === 'HEAD' ? undefined : data, target.type);
  });
}

function start() {
  let options;
  try {
    options = { key: fs.readFileSync(path.join(certDir, 'localhost.key')),
                cert: fs.readFileSync(path.join(certDir, 'localhost.crt')) };
  } catch (e) {
    console.error('Development certificate not found. Run first:  npx office-addin-dev-certs install');
    process.exit(1);
  }
  for (const host of HOSTS) {
    https.createServer(options, handle)
      .on('error', err => { if (host !== '::1') { console.error(err.message); process.exit(1); } }) // IPv6 may be off
      .listen(PORT, host);
  }
  console.log(`Serving the add-in at https://localhost:${PORT}  (Ctrl+C to stop)`);
}

if (require.main === module) start();
module.exports = { resolvePublicFile };
