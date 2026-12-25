import { getConfig, isIntranet, loadSkills, submitSkill, slugify, escapeHtml as esc } from './store.js';

const $ = (s) => document.querySelector(s);
const fields = {
  name: { el: $('#f-name'), help: $('#h-name') },
  id: { el: $('#f-id'), help: $('#h-id') },
  category: { el: $('#f-cat'), help: $('#h-cat') },
  repo: { el: $('#f-repo'), help: $('#h-repo') },
  description: { el: $('#f-desc'), help: $('#h-desc') },
  install: { el: $('#f-install'), help: $('#h-install') },
  tags: { el: $('#f-tags'), help: $('#h-tags') },
  author: { el: $('#f-author'), help: $('#h-author') },
  readme: { el: $('#f-readme'), help: $('#h-readme') },
};
let existing = [];
let idTouched = false;
let prefillId = '';
const rules = {
  name: (v) => v ? '' : '给这个 Skill 起个名字。',
  id: (v) => {
    if (!v) return '必须有编号，列表和目录都靠它。';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v)) return '只能用小写字母、数字和短横线，例如 hallmark。';
    if (existing.some((s) => s.id === v)) return '这个编号已经被占用了，换一个或补充已有条目。';
    return '';
  },
  category: (v) => v ? '' : '选一个分类。',
  repo: (v) => {
    if (!v) return '填一下原仓库地址。';
    try { const u = new URL(v); if (!/^https?:$/.test(u.protocol)) return '地址需要以 http 或 https 开头。'; } catch (e) { return '地址格式不对，例如 https://github.com/owner/name。'; }
    return '';
  },
  description: (v) => v ? '' : '一句话说清它做什么。',
  install: (v) => v ? '' : '写一下怎么装，同事才能用起来。',
};

const DEFAULT_HELP = Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.help ? f.help.textContent : '']));
function defaultHelp(key) {
  return DEFAULT_HELP[key] || '';
}

function setError(key, msg) {
  const f = fields[key];
  if (!f) return;
  if (f.help) { f.help.textContent = msg || defaultHelp(key); f.help.dataset.tone = msg ? 'error' : ''; }
  if (msg) f.el.setAttribute('aria-invalid', 'true'); else f.el.removeAttribute('aria-invalid');
  if (msg) f.el.setAttribute('aria-describedby', f.help.id);
}

function validate(key) {
  if (!rules[key]) return true;
  const msg = rules[key](fields[key].el.value.trim());
  setError(key, msg);
  return !msg;
}

function bindValidation() {
  Object.keys(rules).forEach((key) => {
    const el = fields[key].el;
    let touched = false;
    el.addEventListener('blur', () => { touched = true; validate(key); });
    el.addEventListener('input', () => { if (touched) validate(key); });
    el.addEventListener('change', () => { if (touched) validate(key); });
  });
  fields.name.el.addEventListener('input', () => {
    if (idTouched || prefillId) return;
    fields.id.el.value = slugify(fields.name.el.value);
  });
  fields.id.el.addEventListener('input', () => { idTouched = true; });
}

function collect() {
  const v = (k) => fields[k].el.value.trim();
  return {
    entry: {
      id: v('id'),
      name: v('name'),
      category: v('category'),
      description: v('description'),
      install: v('install'),
      repo: v('repo'),
      tags: v('tags') ? v('tags').split(/[,，、]/).map((s) => s.trim()).filter(Boolean) : [],
      author: v('author') || undefined,
      added_at: new Date().toISOString().slice(0, 10),
    },
    readme: v('readme'),
  };
}

async function onSubmit(e) {
  e.preventDefault();
  const keys = Object.keys(rules);
  let firstBad = null;
  keys.forEach((k) => { if (!validate(k) && !firstBad) firstBad = fields[k].el; });
  if (firstBad) { firstBad.focus(); return; }

  const payload = collect();
  const btn = $('#submit-btn');
  const notice = $('#notice');
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');
  btn.textContent = '提交中…';
  notice.classList.remove('is-on');
  try {
    const data = await submitSkill(payload);
    const mr = data && (data.web_url || data.mr_url || data.url);
    $('#form-view').hidden = true;
    const ok = $('#success-view');
    ok.classList.add('is-on');
    $('#success-text').innerHTML = mr
      ? `合并请求已创建：<a href="${esc(mr)}" target="_blank" rel="noopener noreferrer">${esc(mr)}</a>。等管理员合并后，列表里就会出现「${esc(payload.entry.name)}」。`
      : `「${esc(payload.entry.name)}」已经提交，等管理员合并后就会出现在列表里。`;
  } catch (err) {
    notice.classList.add('is-on');
    notice.innerHTML = `<p><strong>提交没有成功</strong>：${esc(err.message || '网络不通')}。可以稍后重试，或者把内容发给管理员手动添加。</p>`;
  } finally {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
    btn.textContent = '提交合并请求';
  }
}

async function boot() {
  await getConfig();
  if (!isIntranet()) {
    $('#form-view').hidden = true;
    $('#static-view').hidden = false;
    return;
  }
  try { existing = await loadSkills(); } catch (e) { existing = []; }
  bindValidation();
  $('#share-form').addEventListener('submit', onSubmit);
  $('#again-btn').addEventListener('click', () => {
    $('#success-view').classList.remove('is-on');
    $('#form-view').hidden = false;
    $('#share-form').reset();
    Object.keys(rules).forEach((k) => setError(k, ''));
    fields.name.el.focus();
  });
  const prefill = new URLSearchParams(location.search).get('id');
  if (prefill) {
    const s = existing.find((x) => x.id === prefill);
    if (s) {
      fields.name.el.value = s.name || '';
      fields.id.el.value = s.id || '';
      fields.category.el.value = s.category || '';
      fields.repo.el.value = s.repo || '';
      fields.description.el.value = s.description || '';
      fields.install.el.value = s.install || '';
      fields.tags.el.value = (s.tags || []).join('，');
      fields.author.el.value = s.author || '';
      idTouched = true;
      prefillId = s.id;
      document.title = `补充 ${s.name} · Skill 收藏库`;
    }
  }
}
boot();
