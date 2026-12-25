# 内网平台与 GitHub 的差别，以及拆分方式

## 两个版本有什么不同

| 能力 | GitHub 版（公开） | 内网版（192.168.0.110） |
| --- | --- | --- |
| 列表与分类筛选 | 有 | 有 |
| 搜索、排序、分页 | 有 | 有 |
| 详情页：安装方式、原仓库、README | 有 | 有 |
| 上传 / 分享入口 | 隐藏，只提示去仓库提 PR | 有，顶部按钮和详情页入口 |
| 数据来源 | 仓库里的 `skills.json` | 同一份 `skills.json`，可加内网直连的 raw 地址 |
| 构建与发布 | GitHub Pages 自动部署 | 任何静态服务器，或者复用同一份产物 |

## 建议的目录结构

```text
agent-skills/
├── site/                 # 同一套静态页面，两个环境共用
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
  "readme": "…"
}
```

成功时返回 `{ "web_url": "合并请求地址" }`。没有这个接口之前，页面会把失败原因原样展示给用户，不会假装成功。

## 具体还要做什么

1. 在内网仓库建一个同源服务或在 nginx 里加反代，实现 `POST /api/skills/submit`（需要 GitLab 的 Project Access Token，权限开到 `api`）。
2. 把 `site/` 上传到内网服务器，`__CONFIG__.json` 放站点根目录。
3. GitHub 仓库打开 Pages（`main` 分支的 `/site` 目录），工作流已经写好。
4. 第一次推送前把 `skills.json` 里 `author`、`repo` 检查一遍，示例条目按需保留或删掉。
