// Builds the brand book into single self-contained HTML files.
//   node build.mjs  ->  dist/publish.html (artifact body, no doctype)  +  "GULLY POP Brand Book.html" (open locally)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
let html = readFileSync(join(src, 'index.html'), 'utf8');
html = html.replace(/<script src="(js\/[\w.-]+\.js)"><\/script>\n?/g, (m, rel) => {
  const p = join(src, rel);
  if (!existsSync(p)) return '';
  return `<script>\n${readFileSync(p, 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
});
const standalone = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n${html}\n</html>\n`;
// --preview <file>: write only a standalone copy to <file> (used for side-by-side checks)
const pi = process.argv.indexOf('--preview');
if (pi > -1) {
  writeFileSync(process.argv[pi + 1], standalone);
} else {
  mkdirSync(join(root, 'dist'), { recursive: true });
  writeFileSync(join(root, 'dist', 'publish.html'), html);
  writeFileSync(join(root, 'GULLY POP Brand Book.html'), standalone);
}
console.log('built', (html.length / 1024).toFixed(0) + ' KB');
