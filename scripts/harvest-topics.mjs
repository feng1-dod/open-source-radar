import fs from 'node:fs';
const queries = {
  agent: 'topic:agent stars:>15000',
  llm: 'topic:llm stars:>20000',
  devtools: 'topic:developer-tools stars:>12000',
  design: 'topic:design stars:>12000',
  database: 'topic:database stars:>12000',
  dataviz: 'topic:data-visualization stars:>8000',
  productivity: 'topic:productivity stars:>10000',
  media: 'topic:video stars:>12000',
  security: 'topic:security stars:>10000',
  devops: 'topic:devops stars:>10000',
  selfhosted: 'topic:self-hosted stars:>15000',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const entries = Object.entries(queries);
let i = 0;
for (const [key, q] of entries) {
  i++;
  const url = 'https://api.github.com/search/repositories?q=' + encodeURIComponent(q) + '&sort=stars&order=desc&per_page=100&page=1';
  try {
    const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'repo-board-builder' } });
    const text = await res.text();
    fs.writeFileSync(`data/raw/topic_${key}.json`, text);
    let info = '';
    try {
      const d = JSON.parse(text);
      info = d.total_count !== undefined ? `total=${d.total_count} items=${d.items?.length}` : (d.message || '?');
    } catch { info = 'bad json'; }
    console.log(i, key, res.status, info);
  } catch (e) {
    console.log(i, key, 'FAIL', e.message);
  }
  if (i < entries.length) await sleep(6800);
}
