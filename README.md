# Skill 收藏库 · Agent Skills

把好用的 Agent Skill 收在一起：按「代码编程 / UI 设计 / 文档撰写」三类浏览，点开看安装方式、原仓库和 README。

- 列表页：按分类筛选、搜索、排序、分页
- 详情页：安装方式（一键复制）、原仓库地址、README
- 内网版：同事可以直接上传分享，支持上传 Skill 压缩包（zip），提交后生成合并请求
- GitHub 版：纯列表，只读，托管在 GitHub Pages
- 页面组件统一使用 Vue 3 + Element Plus，主题沿用 Hallmark 的 Vantage 深色风格

## 目录

```text
docs/site/        静态页面（两个环境共用同一份），GitHub Pages 直接从这里发布
  index.html      列表页（Vue 3 + Element Plus）
  skill.html      详情页（?id=hallmark）
  share.html      内网上传页（GitHub 版自动降级为提示）
  css/ js/
skills.json       技能清单，每条包含名称、分类、介绍、安装方式、原仓库、README 备份
scripts/          README 抓取脚本、页面验证脚本
docs/             内网与 GitHub 的差异、部署说明
```

## 本地预览

```bash
cd docs/site && python -m http.server 8080
```

然后打开 http://localhost:8080/ 。页面通过 `fetch` 读数据，必须用 HTTP 服务打开，直接双击 HTML 不行。

## 添加一个 Skill

编辑 `skills.json`，新增一条：

```json
{
  "id": "hallmark",
  "name": "hallmark",
  "category": "ui",
  "description": "一句话说明它解决什么问题",
  "install": "安装命令或说明",
  "repo": "https://github.com/owner/name",
  "branch": "main",
  "tags": ["设计", "前端"],
  "author": "你的名字",
  "added_at": "2026-12-25"
}
```

- `id` 只用小写字母、数字和短横线，详情页地址是 `skill.html?id=<id>`。
- `category` 只能是 `coding`、`ui`、`doc`。
- `repo` 留空时详情页显示「作者没有提供原仓库地址」。
- 内网版可以直接在页面上填表上传，不用手改 JSON；上传页支持附加一个 Skill 压缩包（zip），压缩包会存到 `skills/<id>/` 下，根目录的 `README.md` 会直接作为详情页说明。

## 三个环境的差别

| | GitHub（公开） | 内网 192.168.0.110 |
| --- | --- | --- |
| 列表 / 分类 / 搜索 | 有 | 有 |
| 详情页 | 有 | 有 |
| 上传分享 | 隐藏 | 有 |
| 数据来源 | 本仓库 `skills.json` | 同一份，可加内网 raw 地址 |

内网版在 `docs/site/` 同目录放一份 `__CONFIG__.json` 即可打开上传入口：

```json
{ "apiBase": "http://192.168.0.110:7800", "rawBase": "https://cdn.jsdelivr.net/gh/ikevinclub/agent-skills@main" }
```

上传页的提交接口、GitLab 权限和部署细节见 [`docs/platform-vs-github.md`](docs/platform-vs-github.md)。

## 部署

- **GitHub**：仓库 Settings → Pages，来源选 `Deploy from a branch` → `main` → `/docs`，Pages 会发布 `docs/site/`，访问 https://ikevinclub.github.io/agent-skills/ （入口页会跳到 `/site/`）。自动部署的工作流放在 `docs/pages.yml`，需要 token 带 `workflow` scope 时才放进 `.github/workflows/`。
- **内网**：把 `docs/site/` 整个目录传到内网静态服务器，再放一份 `__CONFIG__.json`。

## README 兜底

详情页优先从原仓库抓 README，抓不到时用 `skills.json` 里的 `readme` 字段。批量刷新：

```bash
node scripts/fetch-readmes.mjs
```

没有原仓库地址、或内网抓不到外网的 Skill，直接手动把 README 贴进 `readme` 字段。
