# 开源雷达 · GitHub 开源神器中文看板

一个**零依赖、纯静态**的 GitHub 开源项目看板：把 207 个精选仓库按 12 个分类整理好，提供**总星榜 / 月星榜 / 周星榜 / 天星榜**，每个项目都配有中文导读、核心亮点、适合人群与上手提示，解决 GitHub 英文界面不好用、优质项目难发现的问题。

> 在线看板（每天 06:00 自动刷新）：**<https://feng1-dod.github.io/open-source-radar/>**
> GitHub 仓库：<https://github.com/feng1-dod/open-source-radar>
>
> 也可以直接双击本地 `index.html` 使用，不需要安装依赖，也不需要启动服务器（`file://` 协议完全可用；本地版是快照，需要手动 `npm run refresh` 才会更新）。

---

## 在线访问与自动更新

- **在线看板**：<https://feng1-dod.github.io/open-source-radar/>
- **GitHub 仓库**：<https://github.com/feng1-dod/open-source-radar>
- **自动刷新**：仓库内置 GitHub Actions 工作流 [`.github/workflows/refresh.yml`](.github/workflows/refresh.yml)，**每天北京时间 06:00**（UTC 22:00）自动执行：
  1. 通过 GitHub API 刷新 207 个项目的 Star / Fork 等元数据；
  2. 重新抓取 GitHub Trending 全语言 + 25 种语言页面（日 / 周 / 月）；
  3. 重新生成 `data/repos.json` 与 `assets/data.js`；
  4. 若数据有变化，自动以 `github-actions[bot]` 提交到 `main`；
  5. 将 `index.html` 与 `assets/` 部署到 GitHub Pages。
- **立即刷新**：打开仓库 **Actions** → 选择「每日刷新榜单并部署 Pages」→ 点击 **Run workflow**，约 2 分钟后线上页面即更新。
- **查看运行记录**：<https://github.com/feng1-dod/open-source-radar/actions/workflows/refresh.yml>

> 说明：打开在线链接时读取的是最近一次定时任务生成的快照，不会在打开瞬间实时请求 GitHub；每次定时任务完成后刷新页面即可看到最新数据。工作流使用仓库自带的 `GITHUB_TOKEN`，无需在仓库中配置任何密钥。

---

## 功能一览

| 模块 | 说明 |
| --- | --- |
| 四大排行榜 | 总星榜（按当前 Star 全量排序，不限 TOP N）、月星榜、周星榜、天星榜 |
| 全量浏览 | 榜单默认每次加载 20 个（卡片布局 18 个），点「加载更多」直到展示全部 207 个项目 |
| 分类体系 | 12 个主题分类：AI 智能体、大模型与生成、开发工具、前端与设计、后端与数据、效率与办公、音视频与图像、学习与资源、安全与网络、系统与运维、移动与跨端、生活与趣味 |
| 分类筛选 | 每个榜单都可用顶部分类胶囊二次筛选，只显示当前榜单命中该分类的项目 |
| 中文导读 | 每条项目包含一句话定位、2–4 条核心亮点、适合谁、上手提示；详情抽屉还展示语言、协议、首次发布、最近推送、Topics 与 GitHub 原始简介 |
| 周期热度 | 详情页展示今日 / 本周 / 本月新增 Star；榜单主列显示月增 / 日增或对应周期新增 |
| 全局搜索 | 顶部搜索按钮或 `Ctrl + K` / `/` 唤起，按项目名、中文简介、分类、语言、Topics 模糊匹配并打分排序；支持 `↑ ↓ Enter Esc` |
| 收藏夹 | 列表、卡片、抽屉均可一键收藏，保存在浏览器 `localStorage`（`radar:favorites:v1`），支持收藏视图与清空 |
| 排序与布局 | 支持 Star / Fork / 周期新增 / 最近更新 / 名称排序；列表与卡片两种布局可切换并记忆 |
| 数据说明 | 侧栏「数据快照」卡片与顶栏信息按钮可打开口径说明，明确趋势数据的来源与局限 |
| 响应式 | 适配桌面、平板与手机；窄屏自动切换卡片式行布局与可滑动的侧栏抽屉 |

### 快捷键

- `Ctrl + K` / `Cmd + K` 或 `/`：打开全局搜索
- `↑` / `↓`：在搜索结果中移动，`Enter` 打开详情，`Esc` 关闭面板 / 抽屉 / 弹窗
- 列表中聚焦某一行后按 `Enter` 可打开详情

---

## 数据口径（重要）

| 数据 | 来源 | 说明 |
| --- | --- | --- |
| Star、Fork、语言、协议、Topics、创建 / 推送时间 | GitHub REST API（`/search/repositories`、`/repos/{owner}/{repo}`） | 当前快照日期为 **2026-12-22** |
| 总星榜 | 上述 Star 总数 | 对已收录的 207 个项目全量排序，不设 TOP 10 截断 |
| 日 / 周 / 月榜的新增数 | GitHub Trending 页面 `stars today` / `stars this week` / `stars this month` | 抓取全语言页 + 25 种语言页（共 78 页）后去重取最大值 |

需要明确的局限性：

1. **日 / 周 / 月榜是 Trending 快照，不是全站精确增量统计。** Trending 只展示当时上榜的热门仓库，且日是自然日、周是自然周、月是自然月窗口。当前快照命中：日榜 41 个、周榜 53 个、月榜 54 个；未命中的项目显示「— / 未命中趋势榜」，不代表新增为 0。
2. 公开免费 API 中已没有可用的「任意时间窗口 Star 增量」接口（OSSInsight 已下线、stargazers 时间戳接口需要鉴权），因此采用 Trending 作为周期热度口径，并在页面内透明说明。
3. 中文导读为编辑基于仓库描述、README 与公开资料整理，属于导读而非官方翻译；项目功能与协议可能随版本变化，正式采用前请以仓库最新文档为准。
4. 少量成人内容、破解激活、绕过订阅或平台规则、来源与用途不清晰的项目未收录（过滤清单见 `scripts/build-data.mjs` 的 `EXCLUDED`）。

当前数据规模：207 个项目 = 核心精编 160 + 趋势新星 47；累计 Star 22,676,031，Fork 3,241,654。

---

## 目录结构

```
.
├── index.html                  # 页面骨架（可直接双击打开）
├── assets/
│   ├── styles.css              # 全部样式（浅色主题 + 深蓝侧栏 + 响应式）
│   ├── app.js                  # 零依赖前端逻辑（路由、渲染、搜索、收藏、抽屉）
│   ├── data.js                 # 构建产物：window.__RADAR_DATA__（页面实际读取的数据）
│   └── favicon.svg
├── data/
│   ├── repos.json              # 构建产物：完整 JSON 数据（与 data.js 同源）
│   ├── curation-core.mjs       # 核心 160 个项目的中文导读汇总入口
│   ├── curation-agents-ai.mjs  # 各分类导读（AI 智能体、大模型与生成）
│   ├── curation-dev-frontend-backend.mjs
│   ├── curation-productivity-media-learning.mjs
│   ├── curation-security-infra-mobile-life.mjs
│   ├── curation-trend.mjs      # 趋势新星 47 个项目中导读
│   └── raw/                    # 采集原始数据（总星搜索、主题搜索、trending.json、补充元数据）；trending/ 为抓取时的临时 HTML 缓存，可随时删除
├── scripts/
│   ├── build-data.mjs          # 合并元数据 + 趋势快照 + 人工导读 → repos.json / data.js（含一致性校验）
│   ├── refresh.mjs             # 一键刷新（元数据 → Trending → 解析 → 构建）
│   ├── refresh-meta.mjs        # 刷新已收录 207 个项目的仓库元数据
│   ├── harvest-trending.mjs    # 抓取 GitHub Trending 78 个页面
│   ├── parse-trending.mjs      # 解析 Trending HTML → trending.json
│   ├── harvest-topics.mjs      # 主题搜索补充候选池（新增候选项目时使用）
│   └── harvest-extras.mjs      # 为趋势榜新面孔补抓仓库元数据（扩展项目池时使用）
├── package.json
└── README.md
```

> 每个项目的导读字段：`zh`（一句话定位）、`points`（核心亮点，至少 2 条）、`fit`（适合谁）、`tip`（上手提示）。构建时会校验字段完整性、分类合法性、重复收录以及趋势导读与 `extras_meta` 是否一一对应。

---

## 使用方式

### 1. 直接查看

- **在线版（推荐）**：直接访问 <https://feng1-dod.github.io/open-source-radar/>，每天自动更新，无需任何操作。
- **本地版**：双击 `index.html`，或把它部署到任意静态托管（对象存储、内网 Nginx 等）。没有构建步骤、没有外部 CDN、没有第三方脚本。

### 2. 修改导读文案

1. 编辑 `data/curation-*.mjs` 中对应项目的 `zh / points / fit / tip / cat` 字段；
2. 运行 `npm run build` 重新生成 `data/repos.json` 与 `assets/data.js`；
3. 刷新浏览器。

如果只想调整分类，修改 `data/curation-*.mjs` 中的 `cat`（必须是 `scripts/build-data.mjs` 里 `CATEGORIES` 定义的 12 个 id 之一）后重新构建即可。

### 3. 刷新数据

```bash
# 可选但强烈建议：配置只读 token，避免 GitHub API 匿名限额（60 次/小时）
export GITHUB_TOKEN=ghp_xxx      # Windows PowerShell: $env:GITHUB_TOKEN="ghp_xxx"

npm run refresh
```

`npm run refresh` 依次执行：

1. `scripts/refresh-meta.mjs`：逐个请求 `/repos/{owner}/{repo}` 更新 207 个项目的 Star、Fork 等元数据，写入 `data/raw/refresh_meta.json`（增量写入，可中断续跑）；
2. `scripts/harvest-trending.mjs --force`：重新抓取 78 个 GitHub Trending 页面；
3. `scripts/parse-trending.mjs`：解析为 `data/raw/trending.json`；
4. `scripts/build-data.mjs`：重新生成 `data/repos.json` 与 `assets/data.js`。

也可以单独运行：

```bash
npm run build              # 仅重新合并数据（不联网）
npm run refresh:meta       # 只刷新仓库元数据
npm run refresh:trending   # 只刷新 Trending 快照
npm run check              # 语法检查
```

说明：`refresh` 只刷新已收录项目的数据；不会自动新增项目（新增项目需要人工撰写中文导读并加入 `data/curation-*.mjs`）。快照日期会随 `refresh_meta.json` 的抓取日期自动更新。

### 4. 环境要求（仅刷新数据时需要）

- Node.js ≥ 20（脚本使用内置 `fetch` 与 ESM，无需 `npm install`）
- 刷新 Trending 需要能正常访问 `github.com`；刷新元数据需要能访问 `api.github.com`

---

## 常见问题

**为什么有些项目的「月增 / 日增」显示「未命中趋势榜」？**
因为只有曾出现在 GitHub Trending 页面上的项目才有周期新增数据。207 个项目中当前命中月榜的有 54 个、周榜 53 个、日榜 41 个，其余项目没有可信的周期增量，因此显示「—」，不做猜测。

**为什么日 / 周 / 月榜的项目数比总星榜少？**
同上，趋势榜只展示当时的热门仓库。可在榜单内用分类胶囊筛选，或切回总星榜查看完整 207 个项目。

**收藏会同步到其他设备吗？**
不会。收藏仅保存在当前浏览器的 `localStorage` 中，不会上传到服务器。

**数据多久更新一次？**
数据是构建时的快照，不会自动后台更新；需要最新数据时手动运行 `npm run refresh` 并重新部署即可。

---

## 声明

开源雷达是独立的开源项目整理与学习看板，与 GitHub 无隶属关系，也不代表被收录项目的官方立场。所有趋势数据均为快照，可能与 GitHub 实时页面存在差异。
