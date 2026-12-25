// 列表页：Vue 3 + Element Plus，数据仍来自 skills.json
import { loadSkills, getConfig, isIntranet, fmtDate } from './store.js';

const CATS = [
  { id: 'all', label: '全部' },
  { id: 'coding', label: '代码编程' },
  { id: 'ui', label: 'UI 设计' },
  { id: 'doc', label: '文档撰写' },
];
const CAT_LABEL = Object.fromEntries(CATS.map((c) => [c.id, c.label]));
const CAT_TAG = { coding: 'primary', ui: 'warning', doc: 'success' };
const PAGE_SIZE = 12;

function boot() {
  if (!window.Vue) return;
  const url = new URLSearchParams(location.search);
  window.addEventListener('error', (e) => { window.__lastErr = e.message + ' @ ' + (e.filename || '') + ':' + e.lineno + ':' + e.colno; });
  const options = {
    data() {
      return {
        all: [],
        loading: true,
        error: '',
        intranet: false,
        q: (url.get('q') || '').trim(),
        cat: CAT_LABEL[url.get('cat')] ? url.get('cat') : 'all',
        sort: ['new', 'old', 'name'].includes(url.get('sort')) ? url.get('sort') : 'new',
        page: Math.max(1, parseInt(url.get('page') || '1', 10) || 1),
        pageSize: PAGE_SIZE,
        cats: CATS,
      };
    },
    computed: {
      filtered() {
        const q = this.q.toLowerCase();
        let list = this.all.filter((s) => {
          if (this.cat !== 'all' && s.category !== this.cat) return false;
          if (!q) return true;
          return [s.name, s.id, s.description, (s.tags || []).join(' '), s.repo || ''].join(' ').toLowerCase().includes(q);
        });
        list = list.slice().sort((a, b) => {
          if (this.sort === 'name') return String(a.name).localeCompare(String(b.name), 'zh-CN');
          const da = a.added_at || '';
          const db = b.added_at || '';
          return this.sort === 'old' ? da.localeCompare(db) : db.localeCompare(da);
        });
        return list;
      },
      total() { return this.filtered.length; },
      pageList() {
        const start = (this.page - 1) * this.pageSize;
        const tagType = { coding: 'primary', ui: 'warning', doc: 'success' };
        return this.filtered.slice(start, start + this.pageSize).map((s) => ({
          ...s,
          catLabel: CAT_LABEL[s.category] || '未分类',
          catType: tagType[s.category] || 'info',
          added_at: fmtDate(s.added_at),
        }));
      },
      summary() {
        const name = this.cat === 'all' ? '全部分类' : CAT_LABEL[this.cat];
        if (this.loading) return '正在读取 skills.json';
        if (this.q) return `在${name}里找到 ${this.total} 个，关键词「${this.q}」`;
        return `${name}，共 ${this.total} 个 Skill`;
      },
      errorText() { return this.error + '。确认 skills.json 和页面放在同一目录，再用任意静态服务器打开。'; },
      form() { return { q: this.q, cat: this.cat, sort: this.sort }; },
      emptyText() {
        if (this.all.length === 0) return 'skills.json 里还没有数据，先把第一个 Skill 加进来。';
        return '没有匹配的 Skill，换个关键词或切回全部分类试试。';
      },
    },
    watch: {
      q() { this.page = 1; this.syncUrl(); },
      cat() { this.syncUrl(); },
      sort() { this.syncUrl(); },
      page() { this.syncUrl(); },
      filtered() { if (this.page > 1 && this.pageList.length === 0) this.page = 1; },
    },
    methods: {
      fmtDate,
      catLabel(c) { return CAT_LABEL[c] || '未分类'; },
      tagType(c) { return CAT_TAG[c] || 'info'; },
      countOf(id) { return id === 'all' ? this.all.length : this.all.filter((s) => s.category === id).length; },
      go(p) { this.page = p; window.scrollTo({ top: 0, behavior: 'smooth' }); },
      onSubmit() { this.page = 1; },
      reset() { this.q = ''; this.cat = 'all'; this.sort = 'new'; this.page = 1; },
      syncUrl() {
        const p = new URLSearchParams();
        if (this.q) p.set('q', this.q);
        if (this.cat !== 'all') p.set('cat', this.cat);
        if (this.sort !== 'new') p.set('sort', this.sort);
        if (this.page > 1) p.set('page', String(this.page));
        const qs = p.toString();
        history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
      },
    },
    async mounted() {
      await getConfig();
      this.intranet = isIntranet();
      try {
        this.all = await loadSkills();
      } catch (e) {
        this.error = e.message || '读取失败';
      } finally {
        this.loading = false;
      }
    },
  };
  const appEl = document.getElementById('app');
  // 用容器模板做外壳，页面内容放进 page 组件，避免直接把整页 innerHTML 当模板
  const pageTpl = appEl.innerHTML;
  appEl.innerHTML = '<page></page>';
  const page = window.Vue.markRaw(window.Vue.defineComponent({ template: pageTpl, ...options }));
  const app = window.Vue.createApp({ render() { return window.Vue.h(page); } });
  app.use(window.ElementPlus);
  app.mount(appEl);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
