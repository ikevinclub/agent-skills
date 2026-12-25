# Skill 收藏库 · Agent Skills

把好用的 Agent Skill 收在一起：按「代码编程 / UI 设计 / 文档撰写」三类浏览，点开看安装方式、原仓库和 README。

- 列表页：按分类筛选、搜索、排序、分页
- 详情页：安装方式（一键复制）、原仓库地址、README
- 内网版：同事可以直接上传分享，提交后生成合并请求
- GitHub 版：纯列表，只读，托管在 GitHub Pages

## 目录

```text
site/           静态页面（两个环境共用同一份）
skills.json     技能清单，每条包含名称、分类、介绍、安装方式、原仓库、README 备份
scripts/        README 抓取脚本
docs/           内网与 GitHub 的差异、部署说明
```

## 本地预览

```bash
cd site && python -m http.server 8080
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
- 内网版可以直接在页面上填表上传，不用手改 JSON。

## 三个环境的差别

| | GitHub（公开） | 内网 192.168.0.110 |
| --- | --- | --- |
| 列表 / 分类 / 搜索 | 有 | 有 |
| 详情页 | 有 | 有 |
| 上传分享 | 隐藏 | 有 |
| 数据来源 | 本仓库 `skills.json` | 同一份，可加内网 raw 地址 |

内网版在 `site/` 同目录放一份 `__CONFIG__.json` 即可打开上传入口：

```json
{ "apiBase": "http://192.168.0.110:7800", "rawBase": "https://cdn.jsdelivr.net/gh/ikevinclub/agent-skills@main" }
```

上传页的提交接口、GitLab 权限和部署细节见 [`docs/platform-vs-github.md`](docs/platform-vs-github.md)。

## 部署

- **GitHub**：推送到 `main` 后，`.github/workflows/pages.yml` 会把 `site/` 发布到 GitHub Pages。
- **内网**：把 `site/` 整个目录传到内网静态服务器，再放一份 `__CONFIG__.json`。

## README 兜底

详情页优先从原仓库抓 README，抓不到时用 `skills.json` 里的 `readme` 字段。批量刷新：

```bash
node scripts/fetch-readmes.mjs
```

没有原仓库地址、或内网抓不到外网的 Skill，直接手动把 README 贴进 `readme` 字段。
