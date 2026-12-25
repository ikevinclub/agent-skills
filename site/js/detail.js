import { loadSkills, loadReadme, getConfig, isIntranet, escapeHtml as esc, fmtDate, repoSegment } from './store.js';
import { renderMarkdown } from './markdown.js';

const CAT_LABEL = { coding: '代码编程', ui: 'UI 设计', doc: '文档撰写' };
const $ = (s) => document.querySelector(s);

function render(skill, readme) {
  document.title = `${skill.name} · Skill 收藏库`;
  const cat = CAT_LABEL[skill.category] || '未分类';
  $('#crumb-cat').textContent = cat;
  const install = skill.install || '';
  const seg = repoSegment(skill.repo);
  const repoHref = skill.repo || '';
  const readmeHtml = readme ? renderMarkdown(readme) : '';

  $('#view').innerHTML = `
    <header class="detail">
      <div class="detail__main">
        <h1 class="detail__title">${esc(skill.name)}</h1>
        <p class="detail__desc">${esc(skill.description || '')}</p>
        <div class="detail__facts">
          <span class="tag tag--on">${esc(cat)}</span>
          ${(skill.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}
          ${skill.author ? `<span class="skill-meta"><span>分享者 ${esc(skill.author)}</span></span>` : ''}
          ${skill.added_at ? `<span class="skill-meta"><span>收录于 ${esc(fmtDate(skill.added_at))}</span></span>` : ''}
        </div>
      </div>
      <aside class="detail__side">
        ${install ? `
        <section class="panel" aria-labelledby="h-install">
          <h2 id="h-install">安装方式</h2>
          <span class="install__label">在项目根目录执行</span>
          <div class="install__row">
            <pre class="codeblock" id="install-code">${esc(install)}</pre>
            <button class="btn btn--line btn--icon btn--copy" type="button" id="copy-install" aria-label="复制安装命令" title="复制安装命令">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>
            </button>
          </div>
        </section>` : ''}
        <section class="panel" aria-labelledby="h-repo">
          <h2 id="h-repo">原仓库</h2>
          ${repoHref ? `<a class="repo-link" href="${esc(repoHref)}" target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>
            <span>${esc(seg)}</span></a>` : '<p>作者没有提供原仓库地址。</p>'}
        </section>
        <section class="panel" aria-labelledby="h-meta">
          <h2 id="h-meta">收录信息</h2>
          <p>编号 ${esc(skill.id)}${skill.added_at ? `，收录于 ${esc(fmtDate(skill.added_at))}` : ''}。</p>
          ${isIntranet() ? `<div class="owner-box is-on"><a class="btn btn--line btn--sm" href="share.html?id=${encodeURIComponent(skill.id)}" id="edit-link">这是我分享的，修改信息</a></div>` : ''}
        </section>
      </aside>
    </header>
    <section class="readme" aria-labelledby="h-readme">
      <div class="readme__head">
        <h2 id="h-readme">README</h2>
        <span>${readmeHtml ? '内容来自原仓库，以原作者的说明为准' : '没有找到 README，点击原仓库查看'}</span>
      </div>
      <div class="readme__body">
        ${readmeHtml || '<p>这份 Skill 的 README 没有取到。可能是原仓库改名或网络不通，可以直接打开上面的原仓库地址查看。</p>'}
      </div>
    </section>`;

  const copyBtn = $('#copy-install');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(install);
        copyBtn.dataset.state = 'copied';
        copyBtn.setAttribute('aria-label', '已复制');
        setTimeout(() => { delete copyBtn.dataset.state; copyBtn.setAttribute('aria-label', '复制安装命令'); }, 2500);
      } catch (e) {
        const range = document.createRange();
        range.selectNodeContents($('#install-code'));
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
      }
    });
  }
}

async function boot() {
  await getConfig();
  if (isIntranet()) {
    document.querySelectorAll('[data-share-btn]').forEach((a) => { a.hidden = false; });
  }
  const id = new URLSearchParams(location.search).get('id') || '';
  const loading = $('#loading');
  loading.classList.add('is-on');
  try {
    const list = await loadSkills();
    const skill = list.find((s) => s.id === id) || list.find((s) => s.id.toLowerCase() === id.toLowerCase());
    if (!skill) {
      loading.classList.remove('is-on');
      $('#missing').hidden = false;
      return;
    }
    render(skill, '');
    loading.classList.remove('is-on');
    const readme = await loadReadme(skill);
    const body = document.querySelector('.readme__body');
    const note = document.querySelector('.readme__head span');
    if (body && readme) {
      body.innerHTML = renderMarkdown(readme);
      if (note) note.textContent = '内容来自原仓库，以原作者的说明为准';
    }
  } catch (e) {
    loading.classList.remove('is-on');
    $('#missing').hidden = false;
    $('#missing').innerHTML = `<h1>加载失败</h1><p>${esc(e.message || '')}</p><a class="btn btn--line" href="index.html">回列表</a>`;
  }
}
boot();
