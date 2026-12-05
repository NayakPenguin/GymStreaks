// Shared by the local scoring lab server (scripts/scoring-lab.mjs) and the GitHub Pages build
// (scripts/build-scoring-lab.mjs).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const csvPath = join(root, 'gymstreaks_benchmarks.csv');

// RFC 4180 CSV (same rules as the generator).
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f !== '')) rows.push(row);
      row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}
export const csvField = (v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export const readSheet = () => {
  const [header, ...rows] = parseCsv(readFileSync(csvPath, 'utf8'));
  return { header, rows };
};

// The CSV as JSON objects (column order kept), for the page.
export const sheetJson = () => {
  const { header, rows } = readSheet();
  return JSON.stringify(rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? '']))));
};

// The app's real scoring engine, compiled for the browser.
export const engineJs = () => {
  // TypeScript from frontend/node_modules locally; from the repo root's node_modules in the Pages workflow.
  let ts;
  try { ts = createRequire(join(root, 'frontend/package.json'))('typescript'); } catch { ts = createRequire(join(root, 'package.json'))('typescript'); }
  return ts.transpileModule(readFileSync(join(root, 'frontend/src/strength/engine.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;
};
