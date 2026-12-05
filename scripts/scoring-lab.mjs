#!/usr/bin/env node
// Scoring lab: a local page to tune the Strength Engine per exercise.
//   node scripts/scoring-lab.mjs        → http://localhost:4400
// Lists every exercise in gymstreaks_benchmarks.csv with its tag (category), priority (1–5) and difficulty
// coefficient, shows what lifts earn 15 / 50 / 85 points, and scores test lifts live with the app's real engine
// (frontend/src/strength/engine.ts, compiled on the fly). "Save" writes the CSV and runs
// scripts/generate-strength-benchmarks.mjs, which updates the app data and the database sync file.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const csvPath = join(root, 'gymstreaks_benchmarks.csv');
const port = Number(process.env.PORT) || 4400;
const ts = createRequire(join(root, 'frontend/package.json'))('typescript');

// RFC 4180 CSV (same rules as the generator).
function parseCsv(text) {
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
const csvField = (v) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

const readSheet = () => {
  const [header, ...rows] = parseCsv(readFileSync(csvPath, 'utf8'));
  return { header, rows };
};

const CATEGORIES = ['chest', 'back', 'arms', 'legs', 'core', 'cardio'];
const GROUP_OF = { chest: 'chest', back: 'back', arms: 'shoulder_arms', legs: 'legs', core: 'accessory', cardio: 'accessory' };

// Apply edits ({ exercise_id: { category, priority, difficulty } }) to the CSV, keeping every other cell as is.
function save(edits) {
  const { header, rows } = readSheet();
  const col = (name) => header.indexOf(name);
  const [id, cat, pri, dif, group] = ['exercise_id', 'category', 'priority', 'difficulty', 'movement_candidate'].map(col);
  let changed = 0;
  for (const row of rows) {
    const e = edits[row[id]];
    if (!e) continue;
    if (!CATEGORIES.includes(e.category)) throw new Error(`Unknown tag for ${row[id]}`);
    const p = Number(e.priority);
    const d = Math.round(Number(e.difficulty) * 100) / 100;
    if (!Number.isInteger(p) || p < 1 || p > 5) throw new Error(`Priority must be 1–5 for ${row[id]}`);
    if (!(d >= 0.5 && d <= 2)) throw new Error(`Difficulty must be 0.5–2 for ${row[id]}`);
    row[cat] = e.category;
    row[group] = GROUP_OF[e.category];
    row[pri] = String(p);
    row[dif] = String(d);
    changed++;
  }
  writeFileSync(csvPath, [header, ...rows].map((r) => r.map(csvField).join(',')).join('\n') + '\n');
  const out = execFileSync('node', [join(root, 'scripts/generate-strength-benchmarks.mjs'), 'v1'], { encoding: 'utf8' });
  return { changed, generator: out.trim() };
}

const engineJs = () =>
  ts.transpileModule(readFileSync(join(root, 'frontend/src/strength/engine.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;

const send = (res, status, type, body) => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
};

createServer((req, res) => {
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html'))
      return send(res, 200, 'text/html; charset=utf-8', readFileSync(join(root, 'scripts/scoring-lab/index.html')));
    if (req.method === 'GET' && req.url === '/engine.js') return send(res, 200, 'text/javascript; charset=utf-8', engineJs());
    if (req.method === 'GET' && req.url === '/data') {
      const { header, rows } = readSheet();
      return send(res, 200, 'application/json', JSON.stringify(rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])))));
    }
    if (req.method === 'POST' && req.url === '/save') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          send(res, 200, 'application/json', JSON.stringify(save(JSON.parse(body))));
        } catch (e) {
          send(res, 400, 'application/json', JSON.stringify({ error: String(e.message ?? e) }));
        }
      });
      return;
    }
    send(res, 404, 'text/plain', 'Not found');
  } catch (e) {
    send(res, 500, 'text/plain', String(e.stack ?? e));
  }
}).listen(port, '127.0.0.1', () => console.log(`Scoring lab: http://localhost:${port}`));
