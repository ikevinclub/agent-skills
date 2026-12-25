import { loadSkills, getConfig, isIntranet, escapeHtml as esc, fmtDate } from './store.js';

const CATS = [
  { id: 'all', label: '全部' },
  { id: 'coding', label: '代码编程' },
  { id: 'ui', label: 'UI 设计' },
  { id: 'doc', label: '文档撰写' },
];
const CAT_LABEL = Object.fromEntries(CATS.map((c) => [c.id, c.label]));
const PAGE_SIZE = 24;

const $ = (s) => document.querySelector(s);
const state = { q: '', cat: 'all', sort: 'new', page: 1 };
let all = [];

function catOf(s) {
  return CAT_LABEL[s.category] ? s.category : 'other';
}

function readUrl() {
  const p = new URLSearchParams(location.search);
  state.q = (p.get('q') || '').trim();
  state.cat = CAT_LABEL[p.get('cat')] ? p.get('cat') : 'all';
  state.sort = ['new', 'old', 'name'].includes(p.get('sort')) ? p.get('sort') : 'new';
  state.page = Math.max(1, parseInt(p.get('page') || '1', 10) || 1);
}

function writeUrl() {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (state.cat !== 'all') p.set('cat', state.cat);
  if (state.sort !== 'new') p.set('sort', state.sort);
  if (state.page > 1) p.set('page', String(state.page));
  const qs = p.toString();
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
}

function renderChips() {
  const counts = { all: all.length };
  CATS.forEach((c) => { if (c.id !== 'all') counts[c.id] = 0; });
  all.forEach((s) => { const k = catOf(s); if (counts[k] != null) counts[k]++; });
  const box = $('#cats');
  box.innerHTML = CATS.map((c) => `
    <label class="seg__opt">
      <input type="radio" name="cat" value="${c.id}" ${state.cat === c.id ? 'checked' : ''}>
      <span>${esc(c.label)}<i>${counts[c.id] || 0}</i></span>
    </label>`).join('');
  box.querySelectorAll('input').forEach((r) => r.addEventListener('change', () => {
    state.cat = r.value; state.page = 1; render();
  }));
}

function filtered() {
  const q = state.q.toLowerCase();
  let list = all.filter((s) => {
    if (state.cat !== 'all' && catOf(s) !== state.cat) return false;
    if (!q) return true;
    return [s.name, s.id, s.description, (s.tags || []).join(' '), s.repo || ''].join(' ').toLowerCase().includes(q);
  });
  list.sort((a, b) => {
    if (state.sort === 'name') return a.name.localeCompare(b.name, 'zh-CN');
    const da = a.added_at || '';
    const db = b.added_at || '';
    return state.sort === 'old' ? da.localeCompare(db) : db.localeCompare(da);
  });
  return list;
}

function row(s) {
  const cat = CAT_LABEL[s.category] || '未分类';
  const date = fmtDate(s.added_at);
  return `<li class="skill-row">
    <a href="skill.html?id=${encodeURIComponent(s.id)}">
      <span class="skill-row__name"><span class="skill-name">${esc(s.name)}</span><span class="tag">${esc(cat)}</span></span>
      <span class="skill-desc">${esc(s.description || '')}</span>
      <span class="skill-meta">${date ? `<span>${esc(date)}</span>` : ''}${s.author ? `<span>${esc(s.author)}</span>` : ''}</span>
      <span class="skill-go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 6l6 6-6 6"/></svg></span>
    </a>
  </li>`;
}

function renderPager(totalPages) {
  const box = $('#pager');
  if (totalPages <= 1) { box.innerHTML = ''; return; }
  let html = `<button class="pagebtn" type="button" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''}>上一页</button>`;
  for (let p = 1; p <= totalPages; p++) {
    if (totalPages > 9 && p !== 1 && p !== totalPages && Math.abs(p - state.page) > 1) {
      if (p === 2 || p === totalPages - 1) html += '<span>…</span>';
      continue;
    }
    html += `<button class="pagebtn" type="button" data-page="${p}" ${p === state.page ? 'aria-current="page"' : ''}>${p}</button>`;
  }
  html += `<button class="pagebtn" type="button" data-page="${state.page + 1}" ${state.page === totalPages ? 'disabled' : ''}>下一页</button>`;
  box.innerHTML = html;
  box.querySelectorAll('button[data-page]').forEach((b) => b.addEventListener('click', () => {
    state.page = Number(b.dataset.page);
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
}

function render() {
  writeUrl();
  const list = filtered();
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if (state.page > totalPages) state.page = totalPages;
  const slice = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

  const catName = state.cat === 'all' ? '全部分类' : CAT_LABEL[state.cat];
  $('#summary').innerHTML = state.q
    ? `在${esc(catName)}里找到 <strong>${list.length}</strong> 个，关键词「${esc(state.q)}」`
    : `${esc(catName)}，共 <strong>${list.length}</strong> 个 Skill`;

  const ul = $('#list');
  ul.innerHTML = slice.map(row).join('');
  const empty = $('#empty');
  empty.classList.toggle('is-on', list.length === 0);
  $('#empty-hint').textContent = all.length === 0
    ? 'skills.json 里还没有数据，先把第一个 Skill 加进来。'
    : '换个关键词，或者切回全部分类试试。';
  renderPager(totalPages);
}

function bindControls() {
  const q = $('#q');
  q.value = state.q;
  let t;
  q.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => { state.q = q.value.trim(); state.page = 1; render(); }, 120);
  });
  const sort = $('#sort');
  sort.value = state.sort;
  sort.addEventListener('change', () => { state.sort = sort.value; state.page = 1; render(); });
  $('#reset').addEventListener('click', () => {
    state.q = ''; state.cat = 'all'; state.sort = 'new'; state.page = 1;
    q.value = ''; sort.value = 'new';
    renderChips(); render();
    q.focus();
  });
}

async function boot() {
  await getConfig();
  readUrl();
  if (isIntranet()) {
    document.querySelectorAll('[data-share-btn]').forEach((a) => { a.hidden = false; });
    $('#foot-extra').textContent = '内网版支持同事直接上传，提交后会生成合并请求。';
  }
  bindControls();
  const loading = $('#loading'), errBox = $('#error');
  loading.classList.add('is-on');
  try {
    all = await loadSkills();
    loading.classList.remove('is-on');
    renderChips();
    render();
  } catch (e) {
    loading.classList.remove('is-on');
    errBox.classList.add('is-on');
    errBox.innerHTML = `<h2>数据没读出来</h2><p>${esc(e.message || '')}。确认 skills.json 和页面放在同一目录，再用任意静态服务器打开。</p>`;
  }
}
boot();
