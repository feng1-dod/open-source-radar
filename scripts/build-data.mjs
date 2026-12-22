// 合并 GitHub 元数据、趋势快照与人工中文导读，生成前端可直接加载的板面数据。
import fs from 'node:fs';
import path from 'node:path';
import { coreCuration } from '../data/curation-core.mjs';
import { trendCuration } from '../data/curation-trend.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'data/raw');

export const CATEGORIES = [
  { id: 'agent', name: 'AI 智能体', en: 'Agents & Skills', desc: '编码智能体、Agent 技能、MCP 与自动化工作流', accent: '#6366f1', soft: '#eef2ff', icon: 'bot' },
  { id: 'ai', name: '大模型与生成', en: 'LLM & Generation', desc: '本地模型、推理框架、RAG、图像与语音生成', accent: '#ec4899', soft: '#fdf2f8', icon: 'sparkles' },
  { id: 'dev', name: '开发工具', en: 'Developer Tools', desc: '编辑器、终端、运行时、测试与效率 CLI', accent: '#0ea5e9', soft: '#e0f2fe', icon: 'terminal' },
  { id: 'frontend', name: '前端与设计', en: 'Frontend & Design', desc: 'UI 框架、组件库、白板、图表与设计技能', accent: '#f59e0b', soft: '#fffbeb', icon: 'palette' },
  { id: 'backend', name: '后端与数据', en: 'Backend & Data', desc: 'Web 框架、数据库、搜索、分析与数据采集', accent: '#10b981', soft: '#ecfdf5', icon: 'database' },
  { id: 'productivity', name: '效率与办公', en: 'Productivity', desc: '文档处理、知识库、自动化、会议与日常工具', accent: '#14b8a6', soft: '#f0fdfa', icon: 'briefcase' },
  { id: 'media', name: '音视频与图像', en: 'Media & Graphics', desc: '视频剪辑、下载、录屏、相册与音乐播放', accent: '#f97316', soft: '#fff7ed', icon: 'play' },
  { id: 'learning', name: '学习与资源', en: 'Learning & Awesome', desc: '路线图、免费课程、面试准备与中文教程', accent: '#8b5cf6', soft: '#f5f3ff', icon: 'book' },
  { id: 'security', name: '安全与网络', en: 'Security & Network', desc: '渗透测试、漏洞扫描、隐私、密码与网络诊断', accent: '#ef4444', soft: '#fef2f2', icon: 'shield' },
  { id: 'infra', name: '系统与运维', en: 'Infra & DevOps', desc: 'Linux、容器、监控、自托管与部署平台', accent: '#64748b', soft: '#f1f5f9', icon: 'server' },
  { id: 'mobile', name: '移动与跨端', en: 'Mobile & Cross-platform', desc: 'Flutter、React Native、桌面壳与跨设备工具', accent: '#3b82f6', soft: '#eff6ff', icon: 'smartphone' },
  { id: 'life', name: '生活与趣味', en: 'Life & Fun', desc: '智能家居、游戏引擎、菜谱、出行与金融科技', accent: '#84cc16', soft: '#f7fee7', icon: 'coffee' },
];

const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));
const DEFAULT_DATA_DATE = '2026-12-22';

function readJson(file, fallback = null) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

// 1) 元数据池：refresh（最近一次刷新）> 总星榜 > 趋势补抓 > 主题搜索 > 手工补充；大小写不敏感匹配。
const SOURCE_RANK = { refresh: 5, top: 4, extra: 3, topic: 2, manual: 1 };
const pool = new Map();
const addMeta = (repo, source) => {
  if (!repo?.full_name) return;
  const key = repo.full_name.toLowerCase();
  const cur = pool.get(key);
  if (!cur || (SOURCE_RANK[source] || 0) > (SOURCE_RANK[cur.__source] || 0)) {
    pool.set(key, { ...repo, __source: source });
  }
};

for (const f of fs.readdirSync(RAW)) {
  if (/^top_stars_\d+\.json$/.test(f)) {
    for (const r of readJson(path.join(RAW, f))?.items || []) addMeta(r, 'top');
  }
}
for (const f of fs.readdirSync(RAW)) {
  if (/^topic_[a-z]+\.json$/.test(f)) {
    for (const r of readJson(path.join(RAW, f))?.items || []) addMeta(r, 'topic');
  }
}
const extrasMeta = readJson(path.join(RAW, 'extras_meta.json'), {});
for (const r of Object.values(extrasMeta)) addMeta(r, 'extra');
const manualMeta = readJson(path.join(RAW, 'manual_meta.json'), {});
for (const r of Object.values(manualMeta)) addMeta(r, 'manual');

// 最近一次 `npm run refresh` 抓取的最新仓库元数据（优先级最高）
const refreshFile = readJson(path.join(RAW, 'refresh_meta.json'), null);
const refreshMeta = refreshFile?.items || {};
for (const r of Object.values(refreshMeta)) addMeta(r, 'refresh');
const DATA_DATE = refreshFile?.fetchedAt ? String(refreshFile.fetchedAt).slice(0, 10) : DEFAULT_DATA_DATE;

// 2) 趋势快照
const trending = readJson(path.join(RAW, 'trending.json'), { periods: {} });
const EXCLUDED = new Set([
  'twobirdsfly/Hentai-Park', 'p-e-w/heretic', 'Anil-matcha/Open-Generative-AI',
  'Christ9038/Ydisks-Xianyu-Helper', 'tashfeenahmed/freellmapi', 'yikart/AiToEarn',
  'XiaomingX/ai-money-maker-handbook', 'lemomo-ai/lemo-opuscar', 'dnshe/DNSHE-FreeDomains',
  'clash-verge-rev/clash-verge-rev', 'HuskerMinion/techo5',
]);
const trendGain = new Map(); // lower -> { daily, weekly, monthly }
for (const period of ['daily', 'weekly', 'monthly']) {
  for (const r of trending.periods?.[period] || []) {
    if (EXCLUDED.has(r.full) || !r.gain) continue;
    const k = r.full.toLowerCase();
    const cur = trendGain.get(k) || { daily: 0, weekly: 0, monthly: 0 };
    cur[period] = Math.max(cur[period] || 0, r.gain);
    trendGain.set(k, cur);
  }
}

// 3) 校验人工导读
function validateCuration(list, label) {
  const seen = new Set();
  for (const item of list) {
    if (!item.id || !item.cat || !item.zh) throw new Error(`[${label}] 缺少字段: ${JSON.stringify(item).slice(0, 80)}`);
    if (!CATEGORY_IDS.has(item.cat)) throw new Error(`[${label}] 未知分类 ${item.cat}: ${item.id}`);
    if (seen.has(item.id)) throw new Error(`[${label}] 重复条目: ${item.id}`);
    seen.add(item.id);
    if (!Array.isArray(item.points) || item.points.length < 2) throw new Error(`[${label}] 要点不足: ${item.id}`);
    if (!item.fit || !item.tip) throw new Error(`[${label}] 缺少适用/提示: ${item.id}`);
  }
  return seen;
}
const coreIds = validateCuration(coreCuration, 'core');
const trendIds = validateCuration(trendCuration, 'trend');

// 4) 趋势新增项目必须与抓到 extras 的清单一一对应
const requiredExtras = new Set(Object.keys(extrasMeta));
const missingTrendCuration = [...requiredExtras].filter((id) => !trendIds.has(id));
const strayTrendCuration = [...trendIds].filter((id) => !requiredExtras.has(id));
if (missingTrendCuration.length) throw new Error('趋势新增项目缺少中文导读:\n' + missingTrendCuration.join('\n'));
if (strayTrendCuration.length) throw new Error('趋势导读中存在非新增项目:\n' + strayTrendCuration.join('\n'));
for (const id of trendIds) if (coreIds.has(id)) throw new Error('核心与趋势导读重复: ' + id);

// 5) 合并输出
const repos = [];
const missingMeta = [];
for (const [source, list] of [['core', coreCuration], ['trend', trendCuration]]) {
  for (const item of list) {
    const meta = pool.get(item.id.toLowerCase());
    if (!meta) { missingMeta.push(item.id); continue; }
    const gains = trendGain.get(item.id.toLowerCase()) || { daily: 0, weekly: 0, monthly: 0 };
    const pushedAt = meta.pushed_at || meta.updated_at || null;
    repos.push({
      id: meta.full_name,
      owner: meta.owner?.login || meta.full_name.split('/')[0],
      name: meta.name || meta.full_name.split('/')[1],
      stars: meta.stargazers_count || 0,
      forks: meta.forks_count || 0,
      language: meta.language || null,
      license: meta.license?.spdx_id && meta.license.spdx_id !== 'NOASSERTION' ? meta.license.spdx_id : null,
      homepage: typeof meta.homepage === 'string' && /^https?:\/\//.test(meta.homepage) ? meta.homepage : null,
      descriptionEn: (meta.description || '').replace(/\s+/g, ' ').trim(),
      createdAt: meta.created_at || null,
      pushedAt,
      topics: Array.isArray(meta.topics) ? meta.topics.slice(0, 6) : [],
      category: item.cat,
      zh: item.zh,
      points: item.points,
      fit: item.fit,
      tip: item.tip,
      trend: { daily: gains.daily || 0, weekly: gains.weekly || 0, monthly: gains.monthly || 0 },
      source,
    });
  }
}
if (missingMeta.length) throw new Error('以下项目缺少 GitHub 元数据:\n' + missingMeta.join('\n'));

const byStars = [...repos].sort((a, b) => b.stars - a.stars || a.id.localeCompare(b.id));
const totalRank = new Map(byStars.map((r, i) => [r.id, i + 1]));
for (const r of repos) r.totalRank = totalRank.get(r.id);

const totalStars = repos.reduce((s, r) => s + r.stars, 0);
const totalForks = repos.reduce((s, r) => s + r.forks, 0);
const categoryCounts = Object.fromEntries(CATEGORIES.map((c) => [c.id, repos.filter((r) => r.category === c.id).length]));
const trendCounts = {
  daily: repos.filter((r) => r.trend.daily > 0).length,
  weekly: repos.filter((r) => r.trend.weekly > 0).length,
  monthly: repos.filter((r) => r.trend.monthly > 0).length,
};

const data = {
  meta: {
    generatedAt: new Date().toISOString(),
    dataDate: DATA_DATE,
    repoCount: repos.length,
    totalStars,
    totalForks,
    categoryCount: CATEGORIES.length,
    coreCount: coreIds.size,
    trendExtraCount: trendIds.size,
    trendCounts,
    sources: [
      { name: 'GitHub REST API', detail: '仓库星标、Fork、语言、协议、Topics 等元数据' },
      { name: 'GitHub Trending', detail: '日 / 周 / 月周期新增星标（全语言与 25 种语言页面聚合快照）' },
      { name: '人工中文导读', detail: '每条项目的定位、亮点、适用人群与上手提示均由编辑整理' },
    ],
  },
  categories: CATEGORIES.map((c) => ({ ...c, count: categoryCounts[c.id] })),
  repos,
};

fs.writeFileSync(path.join(ROOT, 'data/repos.json'), JSON.stringify(data, null, 2));
fs.mkdirSync(path.join(ROOT, 'assets'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'assets/data.js'), 'window.__RADAR_DATA__ = ' + JSON.stringify(data) + ';\n');

console.log(`✓ 项目 ${data.meta.repoCount} 个（核心 ${data.meta.coreCount} + 趋势补充 ${data.meta.trendExtraCount}）`);
console.log(`✓ 累计 Star ${totalStars.toLocaleString()}，Fork ${totalForks.toLocaleString()}`);
console.log('✓ 分类分布', categoryCounts);
console.log('✓ 趋势覆盖', trendCounts);
console.log('✓ 输出 data/repos.json 与 assets/data.js');
