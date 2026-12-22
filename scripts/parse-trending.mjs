// 将 data/raw/trending/*.html 解析为聚合趋势快照 data/raw/trending.json
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIR = path.join(ROOT, 'data/raw/trending');
const PERIODS = { daily: 'today', weekly: 'this week', monthly: 'this month' };

const decode = (s) => s
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/\s+/g, ' ').trim();

function parsePage(html, period) {
  const out = [];
  const arts = html.match(/<article class="Box-row">[\s\S]*?<\/article>/g) || [];
  for (const raw of arts) {
    const a = raw.replace(/<svg[\s\S]*?<\/svg>/g, '');
    const hm = a.match(/<h2[^>]*>[\s\S]*?href="\/([^"?#/]+)\/([^"?#/]+)"/);
    if (!hm) continue;
    const full = `${hm[1]}/${hm[2]}`;
    const dm = a.match(/<p class="col-9[^"]*"[^>]*>([\s\S]*?)<\/p>/);
    const lm = a.match(/itemprop="programmingLanguage"[^>]*>([^<]+)</);
    const esc = full.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const sm = a.match(new RegExp(`href="/${esc}/stargazers"[^>]*>\\s*([\\d,]+)\\s*<`));
    const fm = a.match(new RegExp(`href="/${esc}/forks"[^>]*>\\s*([\\d,]+)\\s*<`));
    const gm = a.match(/([\d,]+)\s+stars\s+(today|this week|this month)/);
    out.push({
      full,
      owner: hm[1],
      repo: hm[2],
      desc: dm ? decode(dm[1]) : '',
      language: lm ? decode(lm[1]) : null,
      stars: sm ? Number(sm[1].replace(/,/g, '')) : null,
      forks: fm ? Number(fm[1].replace(/,/g, '')) : null,
      gain: gm ? Number(gm[1].replace(/,/g, '')) : null,
      period,
    });
  }
  return out;
}

const files = (await fs.readdir(DIR)).filter((f) => f.endsWith('.html'));
const byPeriod = { daily: new Map(), weekly: new Map(), monthly: new Map() };
for (const f of files) {
  const base = f.replace('.html', '');
  const period = base.split('_')[0];
  const lang = base === `${period}_all` ? 'all' : base.slice(period.length + 1);
  if (!PERIODS[period]) continue;
  const html = await fs.readFile(path.join(DIR, f), 'utf8');
  const rows = parsePage(html, period);
  for (const row of rows) {
    row.sourceLang = lang;
    const cur = byPeriod[period].get(row.full);
    if (!cur || row.gain > cur.gain) byPeriod[period].set(row.full, row);
    else if (cur) {
      // 保留更完整的语言信息
      if (!cur.language && row.language) cur.language = row.language;
    }
  }
}

const snapshot = { fetchedAt: new Date().toISOString(), periods: {} };
let totalRows = 0;
for (const period of Object.keys(PERIODS)) {
  const rows = [...byPeriod[period].values()].sort((a, b) => (b.gain || 0) - (a.gain || 0));
  snapshot.periods[period] = rows;
  totalRows += rows.length;
  console.log(period, rows.length, 'repos; top 10:');
  console.log(rows.slice(0, 10).map((r, i) => `${i + 1}. ${r.full} +${r.gain} (${r.stars})`).join('\n'));
  const missing = rows.filter((r) => !r.desc || r.stars == null).length;
  console.log('missing desc/stars:', missing);
}
if (totalRows === 0) {
  console.error('✗ 没有解析到任何 Trending 项目（页面结构可能已变化或抓取失败），已保留旧的 trending.json。');
  process.exit(1);
}
await fs.writeFile(path.join(ROOT, 'data/raw/trending.json'), JSON.stringify(snapshot, null, 2), 'utf8');
console.log('written data/raw/trending.json');
