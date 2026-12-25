// 内网上传页：Vue 3 + Element Plus，支持上传 Skill 压缩包
import { getConfig, isIntranet, loadSkills, submitSkill, slugify } from './store.js';

const MAX_FILE = 4 * 1024 * 1024;

function boot() {
  if (!window.Vue) return;
  const currentId = new URLSearchParams(location.search).get('id') || '';
  const app = window.Vue.createApp({
    data() {
      const empty = () => ({
        name: '', id: '', category: '', repo: '', description: '', install: '',
        readme: '', tags: '', author: '',
      });
      const state = {
        intranet: false, busy: false, submitted: false, submitError: '', mrUrl: '',
        form: empty(), file: null, idTouched: false, prefillId: '',
        existing: [],
        rules: {
          name: [{ required: true, message: '给这个 Skill 起个名字。', trigger: 'blur' }],
          id: [
            { required: true, message: '必须有编号，列表和目录都靠它。', trigger: 'blur' },
            { pattern: /^[a-z0-9]+(-[a-z0-9]+)*$/, message: '只能用小写字母、数字和短横线，例如 hallmark。', trigger: 'blur' },
            { validator: (rule, value, cb) => {
                if (!value) return cb();
                const match = state.existing.find((s) => s.id === value);
                if (match && value !== state.prefillId) cb(new Error('这个编号已经被占用了，换一个。'));
                else cb();
              }, trigger: 'blur' },
          ],
          category: [{ required: true, message: '选一个分类。', trigger: 'change' }],
          repo: [
            { required: false, validator: (rule, value, cb) => {
                if (!value) return cb();
                try {
                  const u = new URL(value);
                  if (!/^https?:$/.test(u.protocol)) return cb(new Error('地址需要以 http 或 https 开头。'));
                } catch (e) { return cb(new Error('地址格式不对，例如 https://github.com/owner/name。')); }
                cb();
              }, trigger: 'blur' },
          ],
          description: [{ required: true, message: '一句话说清它做什么。', trigger: 'blur' }],
          install: [{ required: true, message: '写一下怎么装，同事才能用起来。', trigger: 'blur' }],
        },
      };
      return state;
    },
    watch: {
      'form.name'(v) {
        if (this.idTouched || this.prefillId || !v) return;
        // 只把英文和数字转成编号；中文等输入法组字阶段不抢焦点
        if (!/^[a-zA-Z0-9\s._-]+$/.test(v)) return;
        clearTimeout(this._idTimer);
        this._idTimer = setTimeout(() => {
          if (this.idTouched) return;
          const slug = slugify(v);
          if (slug) this.form.id = slug;
        }, 250);
      },
      'form.id'(v) {
        this.idTouched = true;
        if (this.$refs.formRef && this.form.id) this.$refs.formRef.validateField('id').catch(() => {});
      },
    },
    methods: {
      goList() { location.href = 'index.html'; },
      onFileChange(file) {
        const f = file.raw || file;
        if (f.size > MAX_FILE) {
          this.file = null;
          this.clearUpload();
          this.$message.error('压缩包超过 20 MB，请精简后再传，或者只填安装方式和原仓库。');
          return;
        }
        this.file = f;
      },
      onFileRemove() { this.file = null; },
      clearUpload() {
        const up = this.$refs.uploadRef; if (up) up.clearFiles();
      },
      readText(f) {
        return new Promise((resolve, reject) => {
          const fr = new FileReader();
          fr.onload = () => {
            const dataUrl = String(fr.result || '');
            resolve(dataUrl.slice(dataUrl.indexOf(',') + 1));
          };
          fr.onerror = () => reject(new Error('文件读取失败'));
          fr.readAsDataURL(f);
        });
      },
      async submit() {
        window.__submitCalled = (window.__submitCalled || 0) + 1;
        if (this.busy) return;
        try { await this.$refs.formRef.validate(); } catch (e) { return; }
        if (!this.file && !this.form.repo) {
          this.$message.warning('填一下原仓库地址，或者上传 Skill 压缩包，至少给同事一条拿到的路。');
          return;
        }
        this.busy = true;
        this.submitError = '';
        const v = (k) => String(this.form[k] || '').trim();
        const files = [];
        if (this.file) {
          const isZip = /\.zip$/i.test(this.file.name);
          if (!isZip) {
            this.busy = false;
            this.$message.warning('目前只支持 .zip，请把 tar.gz 转成 zip 再传，或者压缩成 zip。');
            return;
          }
          if (this.file.size > 4 * 1024 * 1024) {
            this.busy = false;
            this.$message.warning('压缩包超过 4 MB，提交接口暂不支持这么大的文件。先把压缩包发给管理员，或者只填安装方式和原仓库。');
            return;
          }
          files.push({ name: this.file.name, content: await this.readText(this.file), encoding: 'base64' });
        }
        const payload = {
          entry: {
            id: v('id'), name: v('name'), category: v('category'),
            description: v('description'), install: v('install'),
            repo: v('repo') || undefined,
            tags: v('tags') ? v('tags').split(/[,，、]/).map((s) => s.trim()).filter(Boolean) : [],
            author: v('author') || undefined,
            added_at: new Date().toISOString().slice(0, 10),
          },
          readme: v('readme'),
          files,
        };
        try {
          const data = await submitSkill(payload);
          this.mrUrl = (data && (data.web_url || data.mr_url || data.url)) || '';
          this.submitted = true;
        } catch (err) {
          this.submitError = (err && err.message ? err.message : '网络不通') + '。可以稍后重试，或者把内容发给管理员手动添加。';
        } finally {
          this.busy = false;
        }
      },
      again() {
        const keep = this.form.author;
        this.form = { name: '', id: '', category: '', repo: '', description: '', install: '', readme: '', tags: '', author: keep };
        this.file = null; this.idTouched = false; this.submitted = false; this.mrUrl = ''; this.submitError = '';
        this.clearUpload();
      },
      async prefill() {
        if (!currentId) return;
        const s = this.existing.find((x) => x.id === currentId);
        if (!s) return;
        Object.assign(this.form, {
          name: s.name || '', id: s.id || '', category: s.category || '', repo: s.repo || '',
          description: s.description || '', install: s.install || '', tags: (s.tags || []).join('，'),
          author: s.author || '', readme: '',
        });
        this.idTouched = true;
        this.prefillId = s.id;
        document.title = `补充 ${s.name} · Skill 收藏库`;
      },
    },
    async mounted() {
      await getConfig();
      this.intranet = isIntranet();
      if (!this.intranet) return;
      try { this.existing = await loadSkills(); } catch (e) { this.existing = []; }
      await this.prefill();
    },
  });
  app.use(window.ElementPlus);
  const tpl = document.getElementById('app').innerHTML.replace(/v-cloak/g, '');
  app.mount('#app');
  window.__tplLen = tpl.length;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
