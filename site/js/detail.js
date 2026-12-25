// 详情页：Vue 3 + Element Plus
import { loadSkills, loadReadme, getConfig, isIntranet, fmtDate, repoSegment } from './store.js';
import { renderMarkdown } from './markdown.js';

const CAT_LABEL = { coding: '代码编程', ui: 'UI 设计', doc: '文档撰写' };
const CAT_TAG = { coding: 'primary', ui: 'warning', doc: 'success' };

function boot() {
  if (!window.Vue) return;
  const id = new URLSearchParams(location.search).get('id') || '';
  const app = window.Vue.createApp({
    data() {
      return { loading: true, notFound: false, intranet: false, skill: null, readme: '', copied: false };
    },
    computed: {
      catLabelText() { return this.skill ? (CAT_LABEL[this.skill.category] || '未分类') : ''; },
      readmeHtml() {
        if (this.readme) return renderMarkdown(this.readme);
        return '<p>这份 Skill 的 README 没有取到。可能是原仓库改名或网络不通，可以直接打开上面的原仓库地址查看。</p>';
      },
      readmeNote() { return this.readme ? '内容来自原仓库，以原作者的说明为准' : '没有找到 README，点击原仓库查看'; },
    },
    methods: {
      fmtDate,
      catLabel(c) { return CAT_LABEL[c] || '未分类'; },
      tagType(c) { return CAT_TAG[c] || 'info'; },
      repoSeg(repo) { return repoSegment(repo); },
      goList() { location.href = 'index.html'; },
      async copyInstall() {
        const text = this.skill.install || '';
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
          } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
          }
          this.copied = true;
          setTimeout(() => { this.copied = false; }, 2500);
        } catch (e) { /* 剪贴板不可用时不打扰 */ }
      },
    },
    async mounted() {
      await getConfig();
      this.intranet = isIntranet();
      try {
        const list = await loadSkills();
        const skill = list.find((s) => s.id === id) || list.find((s) => String(s.id).toLowerCase() === id.toLowerCase());
        if (!skill) { this.notFound = true; return; }
        this.skill = skill;
        document.title = `${skill.name} · Skill 收藏库`;
        this.loading = false;
        this.readme = await loadReadme(skill);
      } catch (e) {
        this.notFound = true;
      } finally {
        this.loading = false;
      }
    },
  });
  app.use(window.ElementPlus);
  const tpl = document.getElementById('app').innerHTML.replace(/v-cloak/g, '');
  app.mount('#app');
  window.__tplLen = tpl.length;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
