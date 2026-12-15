// Generates print-ready QR codes for the studio quiz pages (/go/...).
//
//   node scripts/generate-qr-codes.js [baseUrl]
//
// baseUrl defaults to the production site. Writes an SVG (scales to any
// print size) and a 1200px PNG per page into assets/qr/. Uses the `qrcode`
// CLI through npx rather than adding a dependency — re-run it any time the
// domain changes (if L. Glow moves to its own domain, regenerate and
// reprint; or keep l-glow.vercel.app pointed at the new domain so old
// printed codes keep working).

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const BASE = (process.argv[2] || 'https://l-glow.vercel.app').replace(/\/$/, '');
const OUT = path.join(__dirname, '..', 'assets', 'qr');

const PAGES = [
  { file: 'all-quizzes', path: '/go' },
  { file: 'dosha-quiz',  path: '/go/quiz' },
  { file: 'guna-quiz',   path: '/go/guna-quiz' },
  { file: 'agni-quiz',   path: '/go/agni-quiz' },
  { file: 'tongue-check', path: '/go/tongue-check' },
  { file: 'prakriti',    path: '/go/prakriti-quiz' },
  { file: 'vikriti',     path: '/go/vikriti-quiz' },
];

fs.mkdirSync(OUT, { recursive: true });

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const common = ['--yes', 'qrcode@1.5.4', '-e', 'M', '-q', '2'];

for (const { file, path: p } of PAGES) {
  const url = BASE + p;
  for (const [type, extra] of [['svg', []], ['png', ['-w', '1200']]]) {
    const outFile = path.join(OUT, `${file}.${type}`);
    execFileSync(npx, [...common, '-t', type, ...extra, '-o', outFile, url], { stdio: 'inherit', shell: process.platform === 'win32' });
  }
  console.log(`${file.padEnd(13)} ${url}`);
}
