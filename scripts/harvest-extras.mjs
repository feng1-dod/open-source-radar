// 为只在趋势榜出现、未进入候选池的项目补齐仓库元数据（GitHub REST，每仓库 1 次请求）。
import fs from 'node:fs';

const EXCLUDED = new Set([
  'twobirdsfly/Hentai-Park', 'p-e-w/heretic', 'Anil-matcha/Open-Generative-AI',
  'Christ9038/Ydisks-Xianyu-Helper', 'tashfeenahmed/freellmapi', 'yikart/AiToEarn',
  'XiaomingX/ai-money-maker-handbook', 'lemomo-ai/lemo-opuscar', 'dnshe/DNSHE-FreeDomains',
  'clash-verge-rev/clash-verge-rev', 'HuskerMinion/techo5',
]);

const pool = new Set();
for (const f of fs.readdirSync('data/raw')) {
  if (!/^(top_stars_\d+|topic_[a-z]+)\.json$/.test(f)) continue;
  try {
    for (const r of JSON.parse(fs.readFileSync(`data/raw/${f}`, 'utf8')).items || []) pool.add(r.full_name);
  } catch {}
}
const trending = JSON.parse(fs.readFileSync('data/raw/trending.json', 'utf8'));
const extras = new Set();
for (const period of ['daily', 'weekly', 'monthly']) {
  const rows = trending.periods[period].filter((r) => !EXCLUDED.has(r.full));
  for (const r of rows.slice(0, 40)) if (!pool.has(r.full)) extras.add(r.full);
}
console.log('extras:', extras.size);
const outFile = 'data/raw/extras_meta.json';
const existing = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0;
for (const full of extras) {
  if (existing[full] && existing[full].stargazers_count) continue;
  const res = await fetch(`https://api.github.com/repos/${full}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'repo-board-builder' },
  });
  const remaining = res.headers.get('x-ratelimit-remaining');
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = { message: 'bad json' }; }
  if (!res.ok) { console.log('FAIL', full, res.status, data.message || ''); break; }
  existing[full] = data;
  calls++;
  console.log(`${full} ★${data.stargazers_count} lang=${data.language} remaining=${remaining}`);
  fs.writeFileSync(outFile, JSON.stringify(existing, null, 2));
  await sleep(120);
}
console.log('new calls:', calls, 'saved:', Object.keys(existing).length);
