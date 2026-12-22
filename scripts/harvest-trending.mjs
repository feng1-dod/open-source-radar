// 抓取 GitHub 官方 Trending 页面（全语言 + 分语言），保存原始 HTML。
// 仅用于开发期采集，项目运行不依赖该脚本。
import fs from 'node:fs/promises';
import path from 'node:path';

const LANGS = [
  'python', 'javascript', 'typescript', 'go', 'rust', 'java', 'c', 'c++',
  'csharp', 'swift', 'kotlin', 'shell', 'html', 'css', 'jupyter-notebook',
  'php', 'ruby', 'dart', 'vue', 'svelte', 'zig', 'lua', 'r', 'elixir', 'scala',
];
const PERIODS = ['daily', 'weekly', 'monthly'];
const FORCE = process.argv.includes('--force') || process.env.FORCE === '1';
const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'data/raw/trending');
await fs.mkdir(OUT, { recursive: true });

const jobs = [];
for (const period of PERIODS) {
  jobs.push({ period, lang: '' });
  for (const lang of LANGS) jobs.push({ period, lang });
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
let cursor = 0;
let done = 0;

async function worker() {
  while (cursor < jobs.length) {
    const job = jobs[cursor++];
    const file = path.join(OUT, `${job.period}${job.lang ? '_' + job.lang : '_all'}.html`);
    try {
      const stat = FORCE ? null : await fs.stat(file).catch(() => null);
      if (stat && stat.size > 100000) { done++; continue; }
      const url = `https://github.com/trending${job.lang ? '/' + encodeURIComponent(job.lang) : ''}?since=${job.period}`;
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' } });
      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fs.writeFile(file, text, 'utf8');
      done++;
      console.log(`[${done}/${jobs.length}] ${job.period} ${job.lang || 'all'} ${(text.length / 1024).toFixed(0)}KB`);
    } catch (err) {
      console.error(`FAIL ${job.period} ${job.lang}: ${err.message}`);
    }
  }
}

await Promise.all(Array.from({ length: 5 }, worker));
console.log('done');
