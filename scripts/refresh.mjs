// 一键刷新数据：元数据 → Trending 快照 → 解析 → 重新构建 data/repos.json 与 assets/data.js
// 用法：npm run refresh        （设置 GITHUB_TOKEN 可避免 API 限流）
import { spawnSync } from 'node:child_process';

const steps = [
  ['刷新仓库元数据', 'scripts/refresh-meta.mjs', []],
  ['抓取 GitHub Trending 页面', 'scripts/harvest-trending.mjs', ['--force']],
  ['解析趋势快照', 'scripts/parse-trending.mjs', []],
  ['重新生成页面数据', 'scripts/build-data.mjs', []],
];

for (const [label, script, args] of steps) {
  console.log(`\n=== ${label} (${script}) ===`);
  const res = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit' });
  if (res.status !== 0) {
    console.error(`\n✗ 步骤失败：${label}（退出码 ${res.status ?? '未知'}）`);
    process.exit(res.status || 1);
  }
}
console.log('\n✓ 数据刷新完成，刷新浏览器即可查看看板。');
