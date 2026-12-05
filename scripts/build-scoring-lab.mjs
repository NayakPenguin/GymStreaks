#!/usr/bin/env node
// Builds the scoring lab as a static site (GitHub Pages):
//   node scripts/build-scoring-lab.mjs [outDir]     (default: dist/scoring-lab)
// The hosted page edits in the browser only; "Download CSV" gives the updated gymstreaks_benchmarks.csv.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { engineJs, root, sheetJson } from './scoring-lab/lib.mjs';

const out = resolve(process.argv[2] ?? join(root, 'dist/scoring-lab'));
mkdirSync(out, { recursive: true });
copyFileSync(join(root, 'scripts/scoring-lab/index.html'), join(out, 'index.html'));
writeFileSync(join(out, 'engine.js'), engineJs());
writeFileSync(join(out, 'data.json'), sheetJson());
writeFileSync(join(out, '.nojekyll'), '');
console.log(`Scoring lab built in ${out}`);
