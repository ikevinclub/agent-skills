# 内网平台与 GitHub 的差别，以及拆分方式

## 两个版本有什么不同

| 能力 | GitHub 版（公开） | 内网版（192.168.0.110） |
| --- | --- | --- |
| 列表与分类筛选 | 有 | 有 |
| 搜索、排序、分页 | 有 | 有 |
| 详情页：安装方式、原仓库、README | 有 | 有 |
| 上传 / 分享入口 | 隐藏，只提示去仓库提 PR | 有，顶部按钮和分享页，支持上传 zip 压缩包 |
| 数据来源 | 仓库里的 `skills.json` | 同一份 `skills.json`，可加内网直连的 raw 地址 |
| 构建与发布 | GitHub Pages 自动部署 | 任何静态服务器，或者复用同一份产物 |

## 建议的目录结构

```text
agent-skills/
├── docs/site/            # 同一套静态页面，两个环境共用（GitHub Pages 发布 /docs 时实际站点在 docs/site）
│   ├── index.html        # 列表页
│   ├── skill.html        # 详情页（?id=hallmark）
│   ├── share.html        # 内网上传页（GitHub 版自动降级为提示）
│   ├── css/ js/
│   └── __CONFIG__.example.json
├── skills.json           # 唯一的技能清单，两个版本都读它
├── skills/<id>/README.md # 可选：README 备份，原仓库抓不到时兜底
├── docs/                 # 部署与接口说明
└── .github/workflows/    # GitHub Pages 自动部署
```

### 为什么用一个页面而不是两套

- 两个版本只有「能不能上传」这一个差别，用一个开关控制，不会出现两边样式越改越不一样。
-  GitHub 版检测不到内网配置时，自动隐藏上传入口；内网版在 `site/` 同目录放一份 `__CONFIG__.json` 就打开。

## 内网版的配置

在站点根目录放 `__CONFIG__.json`：

```json
{
  "apiBase": "http://192.168.0.110:7800",
  "rawBase": "https://cdn.jsdelivr.net/gh/ikevinclub/agent-skills@main"
}
```

- `apiBase`：内网 Git 服务地址，页面据此打开分享入口，并把表单提交到 `{apiBase}/api/skills/submit`。
- `rawBase`：README 备份文件的位置。内网如果访问不了 GitHub，可以指向内网的 raw 地址。

## 内网提交接口（可选）

上传页提交的是一段 JSON，接口负责建分支、写文件、开合并请求：

```http
POST /api/skills/submit
Content-Type: application/json

{
  "entry": {
    "id": "hallmark", "name": "hallmark", "category": "ui",
    "description": "…", "install": "…", "repo": "https://github.com/…",
    "tags": ["设计"], "author": "kevin", "added_at": "2026-12-25"
  },
  "readme": "…",
  "files": [{ "name": "hallmark.zip", "content": "<base64>", "encoding": "base64" }]
}
```

成功时返回 `{ "web_url": "合并请求地址" }`。没有这个接口之前，页面会把失败原因原样展示给用户，不会假装成功。

接口收到 `files` 后，把压缩包解到 `skills/<id>/` 下，再把 `entry` 写进 `skills.json`；压缩包里的根目录 `README.md` 作为 `readme` 字段的兜底。上传端限制只能传 `.zip`（因为提交走 JSON、base64 内联），单个文件目前限制 4 MB，避免请求体过大；超过时建议改走 Git 提交或让管理员手动合并。

## 具体还要做什么

1. 在内网仓库建一个同源服务或在 nginx 里加反代，实现 `POST /api/skills/submit`（需要 GitLab 的 Project Access Token，权限开到 `api`）。
2. 把 `site/` 上传到内网服务器，`__CONFIG__.json` 放站点根目录。
3. GitHub 仓库打开 Pages（仓库 Settings → Pages，来源选 `Deploy from a branch` → `main` → 目录选 `/docs`，Pages 会用 `docs/` 作为根，站点实际地址是 `https://ikevinclub.github.io/agent-skills/site/`）。GitHub Pages 分支发布只允许根目录或 `/docs`，所以站点放在 `docs/site/`。工作流在第一次推送时被 GitHub 拒绝（GitHub OAuth token 没有 `workflow` scope，任何 `.github/workflows/` 下的文件都会触发这个报错），所以工作流文件先放在这里，改名放到 `.github/workflows/pages.yml` 需要给 token 补 `workflow` 权限或者用 `gh` 手动提交。Pages 上线后 public 仓库直接可访问 `https://ikevinclub.github.io/agent-skills/`。
4. 第一次推送前把 `skills.json` 里 `author`、`repo` 检查一遍，示例条目按需保留或删掉。
