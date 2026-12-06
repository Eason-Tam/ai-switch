#!/usr/bin/env node
/*
 * Builds a test page: 词汇本's claude.ai page (its dist/artifact.html, from `npm run artifact` in that project) with
 * <script src="ai-switch.js"> added in front, as a classmate would add it. Written to try/vocab/, then served with
 *
 *   npx vite try/vocab --port 5190
 *
 *   npm run try-vocab                       # 词汇本 next to this folder on the Desktop
 *   npm run try-vocab -- /path/to/vocab     # or anywhere else
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
const vocab = resolve(process.argv[2] || (readdirSync(join(HERE, '..')).filter(d => d.startsWith('CS124 Project')).map(d => join(HERE, '..', d))[0] || ''));
const page = join(vocab, 'dist', 'artifact.html');
if (!existsSync(page)) {
  console.error('No ' + page + '\nRun `npm run artifact` in the 词汇本 project first, or pass its folder: npm run try-vocab -- /path/to/it');
  process.exit(1);
}

const out = join(HERE, 'try', 'vocab');
mkdirSync(out, { recursive: true });
cpSync(join(vocab, 'dist', 'data'), join(out, 'data'), { recursive: true });
cpSync(join(HERE, 'dist', 'ai-switch.js'), join(out, 'ai-switch.js'));
// Google is blocked in mainland China, and a page waits for its stylesheets before showing anything, so the font link
// is switched on only once it loads; without it the page uses the system fonts.
const artifact = readFileSync(page, 'utf8').replace(
  /<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com[^"]*)"\s*\/?>/g,
  '<link rel="stylesheet" href="$1" media="print" onload="this.media = \'all\'" />');
// claude.ai wraps an artifact in its own <html>/<head>/<body>; this does the same, with the one added line.
writeFileSync(join(out, 'index.html'), [
  '<!doctype html>', '<html><head>', '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<script src="ai-switch.js"></script>',
  '</head><body>', artifact, '</body></html>', '',
].join('\n'));
// The example page too, on the same address, so a key set up for 词汇本 works there as well.
mkdirSync(join(out, 'hello'), { recursive: true });
cpSync(join(HERE, 'examples', 'hello.html'), join(out, 'hello', 'index.html'));
cpSync(join(HERE, 'dist', 'ai-switch.js'), join(out, 'hello', 'ai-switch.js'));
console.log('Wrote try/vocab/. Serve it with: npx vite try/vocab --port 5190');
