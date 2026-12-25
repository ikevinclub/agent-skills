// 数据层：内网版与 GitHub 版共用同一份 skills.json，差别只在是否能上传
const REPO_OWNER = 'ikevinclub';
const REPO_NAME = 'agent-skills';
const RAW_BASE = `https://cdn.jsdelivr.net/gh/${REPO_OWNER}/${REPO_NAME}@main`;
// 内网部署时把 __CONFIG__.json 放在同目录：
// { "apiBase": "http://192.168.0.110:7800", "rawBase": "https://cdn.jsdelivr.net/gh/ikevinclub/agent-skills@main" }
let config = null;

export async function getConfig() {
  if (config) return config;
  config = { apiBase: '', rawBase: RAW_BASE };
  try {
    const r = await fetch('__CONFIG__.json', { cache: 'no-store' });
    if (r.ok) config = Object.assign(config, await r.json());
  } catch (e) { /* 静态托管没有这份配置，走默认 */ }
  return config;
}

export function isIntranet() {
  return Boolean(config && config.apiBase);
}

export async function loadSkills() {
  let err;
  for (const url of ['../skills.json', 'skills.json']) {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) { err = new Error('skills.json ' + r.status); continue; }
      const data = await r.json();
      return Array.isArray(data) ? data : (data.skills || []);
    } catch (e) { err = e; }
  }
  throw err || new Error('skills.json 读取失败');
}

// README 优先从原仓库抓，失败再用仓库里抓好的备份
export async function loadReadme(skill) {
  const candidates = [];
  if (skill.repo) {
    const m = skill.repo.match(/github\.com\/([^/]+)\/([^/#?]+)/);
    if (m) {
      const branch = skill.branch || 'main';
      candidates.push(`https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${branch}/README.md`);
      candidates.push(`https://raw.githubusercontent.com/${m[1]}/${m[2]}/${branch}/README.md`);
    }
  }
  const cfg = await getConfig();
  if (skill.readme_path) candidates.push(`${cfg.rawBase}/skills/${skill.id}/README.md`);
  for (const url of candidates) {
    try {
      const r = await fetch(url, { cache: 'force-cache' });
      if (r.ok) { const text = await r.text(); if (text.trim()) return text; }
    } catch (e) { /* 试下一个来源 */ }
  }
  return '';
}

// 内网上传：把 JSON 丢给部署在 gitlab 同源的 submit 服务，由它建分支、写文件、开合并请求
export async function submitSkill(payload) {
  const cfg = await getConfig();
  const base = cfg.apiBase.replace(/\/$/, '');
  const r = await fetch(`${base}/api/skills/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!r.ok) throw new Error((data && data.message) || `提交失败 ${r.status}`);
  return data;
}

export function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function slugify(s) {
  return String(s || '').trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '');
}

export function fmtDate(s) {
  if (!s) return '';
  const d = new Date(s);
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function repoSegment(repo) {
  if (!repo) return '';
  return String(repo).replace(/^https?:\/\//, '').replace(/^github\.com\//, '');
}
