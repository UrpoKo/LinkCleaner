// Builds dist/linkcleaner-extension-<version>.zip for the Microsoft Edge Add-ons store
// (also accepted by the Chrome Web Store). manifest.json is at the top level of the zip.
// Uses only Node's built-in modules: a minimal ZIP writer (deflate + CRC-32).
//
//   npm run package-extension
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'browser-extension');
const DIST = path.join(ROOT, 'dist');

// Make sure the extension carries the current decoder before packaging.
for (const f of ['decode.js', 'links.js', 'tracking.js']) {
  const a = fs.readFileSync(path.join(ROOT, 'src', f));
  const b = fs.readFileSync(path.join(SRC, f));
  if (!a.equals(b)) {
    console.error(`browser-extension/${f} is out of date. Run: npm run sync-extension`);
    process.exit(1);
  }
}

const manifest = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
for (const key of ['manifest_version', 'name', 'version', 'description']) {
  if (!manifest[key]) { console.error(`manifest.json is missing "${key}"`); process.exit(1); }
}

function listFiles(dir, base = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name.startsWith('.')) continue; // no hidden files (.DS_Store, .git...)
    const rel = base ? base + '/' + entry.name : entry.name; // ZIP paths always use '/'
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full, rel));
    else if (entry.isFile()) out.push({ rel, full });
  }
  return out;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  if (zlib.crc32) return zlib.crc32(buf) >>> 0;
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Fixed timestamp so the same files always give the same zip (1 Jan 2026, 00:00).
const DOS_TIME = 0;
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;

// The license travels with the package, so users of the store build get the Apache 2.0
// terms and the NOTICE (Microsoft's Standard Application License Terms apply otherwise).
const files = [
  ...listFiles(SRC),
  { rel: 'LICENSE', full: path.join(ROOT, 'LICENSE') },
  { rel: 'NOTICE', full: path.join(ROOT, 'NOTICE') },
];
const parts = [];
const central = [];
let offset = 0;

for (const { rel, full } of files) {
  const data = fs.readFileSync(full);
  const compressed = zlib.deflateRawSync(data, { level: 9 });
  const useDeflate = compressed.length < data.length;
  const body = useDeflate ? compressed : data;
  const name = Buffer.from(rel, 'utf8');
  const crc = crc32(data);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);                    // version needed
  local.writeUInt16LE(0x0800, 6);                // UTF-8 names
  local.writeUInt16LE(useDeflate ? 8 : 0, 8);    // method
  local.writeUInt16LE(DOS_TIME, 10);
  local.writeUInt16LE(DOS_DATE, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(body.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  local.writeUInt16LE(0, 28);
  parts.push(local, name, body);

  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0);
  cen.writeUInt16LE(20, 4);                      // version made by
  cen.writeUInt16LE(20, 6);
  cen.writeUInt16LE(0x0800, 8);
  cen.writeUInt16LE(useDeflate ? 8 : 0, 10);
  cen.writeUInt16LE(DOS_TIME, 12);
  cen.writeUInt16LE(DOS_DATE, 14);
  cen.writeUInt32LE(crc, 16);
  cen.writeUInt32LE(body.length, 20);
  cen.writeUInt32LE(data.length, 24);
  cen.writeUInt16LE(name.length, 28);
  cen.writeUInt32LE(offset, 42);                 // local header offset (other fields 0)
  central.push(cen, name);

  offset += local.length + name.length + body.length;
}

const centralBuf = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralBuf.length, 12);
end.writeUInt32LE(offset, 16);

fs.mkdirSync(DIST, { recursive: true });
const out = path.join(DIST, `linkcleaner-extension-${manifest.version}.zip`);
fs.writeFileSync(out, Buffer.concat([...parts, centralBuf, end]));
console.log(`Created ${path.relative(ROOT, out)} (${files.length} files, version ${manifest.version})`);
for (const { rel } of files) console.log('  ' + rel);
