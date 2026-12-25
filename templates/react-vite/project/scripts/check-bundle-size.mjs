import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const ASSETS_DIR = path.resolve('dist/assets');
const BUDGET_GZIP_KB = { js: 130, css: 20 };

if (!fs.existsSync(ASSETS_DIR)) {
  console.error('dist/assets not found. Run "pnpm run build" first.');
  process.exit(1);
}

const files = fs.readdirSync(ASSETS_DIR);
const gzipKb = (extension) =>
  files
    .filter((file) => file.endsWith(extension))
    .reduce(
      (total, file) => total + gzipSync(fs.readFileSync(path.join(ASSETS_DIR, file))).length,
      0,
    ) / 1024;
const jsKb = gzipKb('.js');
const cssKb = gzipKb('.css');
const failures = [];

if (jsKb > BUDGET_GZIP_KB.js)
  failures.push(`JS gzip ${jsKb.toFixed(2)} kB > budget ${BUDGET_GZIP_KB.js} kB`);
if (cssKb > BUDGET_GZIP_KB.css)
  failures.push(`CSS gzip ${cssKb.toFixed(2)} kB > budget ${BUDGET_GZIP_KB.css} kB`);

console.log(
  `Bundle gzip: JS ${jsKb.toFixed(2)} kB (budget ${BUDGET_GZIP_KB.js} kB), CSS ${cssKb.toFixed(2)} kB (budget ${BUDGET_GZIP_KB.css} kB)`,
);

if (failures.length > 0) {
  console.error(...failures);
  process.exit(1);
}
