// README 抓取脚本：按 skills.json 的 repo/branch 抓 README.md，写进 entry.readme 作为兜底
// 用法：node scripts/fetch-readmes.mjs [--dry]
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(root, 'skills.json');
const dry = process.argv.includes('--dry');
const list = JSON.parse(readFileSync(file, 'utf8'));

const candidates = (skill) => {
  const m = String(skill.repo || '').match(/github\.com\/([^/]+)\/([^/#?]+)/);
  if (!m) return [];
  const branch = skill.branch || 'main';
  return [
    `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${branch}/README.md`,
    `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${branch}/README.md`,
  ];
};

async function grab(url) {
  try {
    const r = await fetch(url, { redirect: 'follow' });
    if (!r.ok) return '';
    const t = await r.text();
    return t.trim() ? t : '';
  } catch (e) {
    return '';
  }
}

let changed = 0;
for (const s of list) {
  if (!s.repo) continue;
  let text = '';
  for (const url of candidates(s)) {
    text = await grab(url);
    if (text) break;
  }
  if (text) {
    const next = text.length > 60000 ? text.slice(0, 60000) : text;
    if (s.readme !== next) { s.readme = next; changed++; console.log(`updated ${s.id} (${next.length} chars)`); }
  } else {
    console.log(`skip ${s.id}: no README found`);
  }
}
if (!dry && changed) writeFileSync(file, JSON.stringify(list, null, 2) + '\n', 'utf8');
console.log(dry ? `[dry] would update ${changed}` : `updated ${changed} entries`);
