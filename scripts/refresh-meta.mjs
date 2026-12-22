// 刷新当前已收录 207 个项目的 GitHub 元数据（Star / Fork / 语言 / 协议 / Topics / 推送时间）。
// 需要较高 API 配额：请设置 GITHUB_TOKEN（或 GH_TOKEN），未设置时只能刷到匿名限额（60 次/小时）。
// 输出：data/raw/refresh_meta.json（增量写入，中途被限流也不会丢失已抓到的部分）。
import fs from 'node:fs';
import path from 'node:path';

const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const dataFile = 'data/repos.json';
if (!fs.existsSync(dataFile)) {
  console.error('未找到 data/repos.json，请先执行 npm run build');
  process.exit(1);
}
const repos = JSON.parse(fs.readFileSync(dataFile, 'utf8')).repos || [];
const ids = repos.map((r) => r.id);

const outFile = 'data/raw/refresh_meta.json';
const out = fs.existsSync(outFile)
  ? JSON.parse(fs.readFileSync(outFile, 'utf8'))
  : { fetchedAt: null, items: {} };
if (!out.items) out.items = {};

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'repo-board-builder',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!token) {
  console.warn('⚠ 未检测到 GITHUB_TOKEN，本次将受匿名 API 限额（60 次/小时）限制，可能只能刷新部分项目。');
  console.warn('  建议：在 GitHub → Settings → Developer settings 生成只读 token 后设置环境变量 GITHUB_TOKEN。');
}

console.log(`开始刷新 ${ids.length} 个项目的元数据${token ? '（已使用 token）' : ''}…`);
let cursor = 0;
let ok = 0;
let fail = 0;
let stop = false;

async function worker() {
  while (!stop) {
    const idx = cursor++;
    if (idx >= ids.length) return;
    const id = ids[idx];
    try {
      const res = await fetch(`https://api.github.com/repos/${id}`, { headers });
      const remaining = res.headers.get('x-ratelimit-remaining');
      if (!res.ok) {
        const text = await res.text();
        fail += 1;
        console.log(`FAIL ${id} HTTP ${res.status} ${text.slice(0, 100)}`);
        if (res.status === 403 || res.status === 429) {
          if (remaining === '0') stop = true;
          else await sleep(1500);
        }
        continue;
      }
      const json = await res.json();
      const key = json.full_name || id;
      const prev = out.items[key];
      out.items[key] = json;
      ok += 1;
      if (prev && prev.stargazers_count !== json.stargazers_count) {
        const diff = json.stargazers_count - prev.stargazers_count;
        console.log(`[${ok}/${ids.length}] ${key} ★${json.stargazers_count}（${diff >= 0 ? '+' : ''}${diff}）`);
      } else {
        console.log(`[${ok}/${ids.length}] ${key} ★${json.stargazers_count} remaining=${remaining}`);
      }
      if (ok % 25 === 0) {
        out.fetchedAt = new Date().toISOString();
        fs.writeFileSync(outFile, JSON.stringify(out));
      }
    } catch (err) {
      fail += 1;
      console.log(`ERR ${id} ${err.message}`);
    }
    await sleep(token ? 80 : 150);
  }
}

await Promise.all([worker(), worker()]);

if (ok > 0) {
  out.fetchedAt = new Date().toISOString();
  fs.writeFileSync(outFile, JSON.stringify(out));
}
console.log(`完成：成功 ${ok} 个，失败 ${fail} 个${stop ? '（触发限额，已提前停止，可稍后重新运行续刷）' : ''}`);
if (ok === 0) process.exit(1);
