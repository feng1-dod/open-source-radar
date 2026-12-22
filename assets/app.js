/* 开源雷达 · GitHub 开源神器看板 前端逻辑（零依赖） */
(function () {
  'use strict';

  const DATA = window.__RADAR_DATA__;
  if (!DATA) {
    document.getElementById('content').innerHTML = '<div class="empty"><h3>数据未加载</h3><p>请先执行 <code>npm run build</code> 生成 assets/data.js。</p></div>';
    return;
  }

  /* ------------------------------------------------------------------ *
   * 基础工具
   * ------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
  const nf = new Intl.NumberFormat('en-US');

  const fmtNumber = (n) => nf.format(Number(n) || 0);
  const fmtGain = (n) => '+' + fmtNumber(n);

  function formatStarsParts(n) {
    n = Number(n) || 0;
    if (n >= 1e8) return [(n / 1e8).toFixed(2), '亿'];
    if (n >= 1e4) return [fmtNumber(Number((n / 1e4).toFixed(1))), '万'];
    return [fmtNumber(n), ''];
  }
  function formatStars(n) {
    const [v, u] = formatStarsParts(n);
    return v + u;
  }
  // 列表 / 详情里的星标数保留完整千分位，避免排行对比时精度丢失
  const starText = (n) => fmtNumber(n);

  const VIEWS = new Set(['total', 'monthly', 'weekly', 'daily', 'categories', 'favorites']);
  const TREND_VIEWS = new Set(['daily', 'weekly', 'monthly']);
  const LB_VIEWS = new Set(['total', 'daily', 'weekly', 'monthly']);
  const isTrendView = (v) => TREND_VIEWS.has(v);
  const isLbView = (v) => LB_VIEWS.has(v);

  const CAT_MAP = Object.fromEntries(DATA.categories.map((c) => [c.id, c]));
  const REPO_MAP = new Map(DATA.repos.map((r) => [r.id, r]));
  const DATA_DATE = DATA.meta.dataDate || '2026-12-22';
  const BASE_TIME = new Date(DATA_DATE + 'T12:00:00').getTime();

  const PERIOD_META = {
    daily: { label: '今日新增', short: '今日', unit: 'today', heatLabel: '今日新增', title: '今日星标榜', note: 'stars today' },
    weekly: { label: '本周新增', short: '本周', unit: 'this week', heatLabel: '本周新增', title: '本周星标榜', note: 'stars this week' },
    monthly: { label: '本月新增', short: '本月', unit: 'this month', heatLabel: '本月新增', title: '本月星标榜', note: 'stars this month' },
  };

  const VIEW_META = {
    total: {
      crumb: '总星榜', title: 'GitHub 开源神器看板', badge: '中文导读版',
      eyebrow: 'OPEN SOURCE RADAR · 2026 精选快照',
      desc: () => `收录 ${DATA.meta.repoCount} 个值得关注的 GitHub 开源项目，覆盖 ${DATA.meta.categoryCount} 大分类；按总 Star 排行，也支持月榜、周榜、日榜切换。每个项目都配好了中文导读与上手提示。`,
    },
    monthly: {
      crumb: '月星榜', title: 'GitHub 本月星标榜', badge: '30 天热度',
      eyebrow: 'TRENDING THIS MONTH · 本月热度',
      desc: () => '把视角拉长到一个月，按 GitHub Trending「stars this month」观察哪些项目在持续走红，而不只是昙花一现。',
    },
    weekly: {
      crumb: '周星榜', title: 'GitHub 本周星标榜', badge: '7 天热度',
      eyebrow: 'TRENDING THIS WEEK · 本周热度',
      desc: () => '回顾近 7 天 GitHub 社区的增长赢家，按「stars this week」发现本周真正破圈的项目。',
    },
    daily: {
      crumb: '天星榜', title: 'GitHub 今日星标榜', badge: '24h 热度',
      eyebrow: 'TRENDING TODAY · 今日热度',
      desc: () => '看看今天 GitHub 上哪些项目正在被疯狂点星。聚合全语言与 25 种语言趋势页，按「stars today」排出今日热度榜。',
    },
    categories: {
      crumb: '分类浏览', title: '按分类探索开源项目', badge: `${DATA.meta.categoryCount} 个方向`,
      eyebrow: 'EXPLORE BY TOPIC · 分类探索',
      desc: () => `${DATA.meta.categoryCount} 个主题方向，从 AI 智能体、开发工具到生活趣味；按分类查看项目数量、Star 总量与代表项目，快速找到你关心的领域。`,
    },
    favorites: {
      crumb: '我的收藏', title: '我的开源收藏夹', badge: '本地存储',
      eyebrow: 'YOUR COLLECTION · 我的收藏',
      desc: () => '你收藏的开源项目都在这里。收藏保存在当前浏览器本地，不会上传到任何服务器，换设备前记得留意。',
    },
  };

  const SORT_OPTIONS = {
    total: [
      ['stars-desc', 'Star 从高到低'],
      ['stars-asc', 'Star 从低到高'],
      ['forks-desc', 'Fork 从高到低'],
      ['updated-desc', '最近更新优先'],
      ['name-asc', '项目名称 A–Z'],
    ],
    trend: [
      ['gain-desc', '周期新增从高到低'],
      ['stars-desc', 'Star 从高到低'],
      ['forks-desc', 'Fork 从高到低'],
      ['updated-desc', '最近更新优先'],
      ['name-asc', '项目名称 A–Z'],
    ],
    favorites: [
      ['stars-desc', 'Star 从高到低'],
      ['forks-desc', 'Fork 从高到低'],
      ['updated-desc', '最近更新优先'],
      ['name-asc', '项目名称 A–Z'],
    ],
  };
  const defaultSort = (view) => (isTrendView(view) ? 'gain-desc' : 'stars-desc');
  const sortOptionsFor = (view) => (isTrendView(view) ? SORT_OPTIONS.trend : view === 'favorites' ? SORT_OPTIONS.favorites : SORT_OPTIONS.total);

  const LANG_COLORS = {
    TypeScript: '#3178c6', JavaScript: '#e8c547', Python: '#3572a5', Go: '#00add8', Rust: '#d9825b',
    'C++': '#f34b7d', C: '#6b7280', Java: '#b07219', Shell: '#65a637', Dart: '#00b4ab', Kotlin: '#a97bff',
    'Jupyter Notebook': '#da5b0b', HTML: '#e34c26', CSS: '#563d7c', Vue: '#41b883', Svelte: '#ff3e00',
    Swift: '#f05138', 'C#': '#178600', Ruby: '#701516', PHP: '#6a7ec2', PowerShell: '#3f6ea8',
    Batchfile: '#6f9b3c', Dockerfile: '#4f7aa6', MDX: '#d99a1c', Markdown: '#4b6f9e', Clojure: '#db5855',
    Elixir: '#7b5a8e', Scala: '#c22d40', Haskell: '#6b5f9e', Lua: '#4a6fb5', R: '#3b82b8', Assembly: '#8a6d3b',
    'Vim Script': '#2f9e55', Blade: '#f7523f', Solidity: '#8b6b4a',
  };

  const AVATAR_GRADIENTS = [
    'linear-gradient(135deg,#4f7ef7,#2b52c4)', 'linear-gradient(135deg,#8b6cf6,#5a3fd2)',
    'linear-gradient(135deg,#f59e4b,#dd6b1f)', 'linear-gradient(135deg,#2dbf8a,#12855f)',
    'linear-gradient(135deg,#f06a8a,#c93b66)', 'linear-gradient(135deg,#31a7d8,#1674a8)',
    'linear-gradient(135deg,#6b7c99,#3f4f69)', 'linear-gradient(135deg,#d98b3f,#aa5a19)',
    'linear-gradient(135deg,#5c6df0,#3946c2)', 'linear-gradient(135deg,#2fb3a3,#147f74)',
  ];
  function hashStr(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  function avatarStyle(r) { return `background:${AVATAR_GRADIENTS[hashStr(r.id) % AVATAR_GRADIENTS.length]}`; }
  function avatarInitials(r) {
    const cleaned = String(r.name || r.owner || '?').replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '');
    return (cleaned.slice(0, 2) || '?').toUpperCase();
  }
  function avatarHTML(r, extraClass = '') {
    return `<span class="avatar ${extraClass}" style="${avatarStyle(r)}" aria-hidden="true">${esc(avatarInitials(r))}</span>`;
  }
  function catStyle(c) { return `--cat-accent:${c.accent};--cat-soft:${c.soft}`; }
  function catPill(r) {
    const c = CAT_MAP[r.category];
    return `<span class="pill" style="${catStyle(c)}"><span class="dot"></span>${esc(c.name)}</span>`;
  }
  function langHTML(r, extraClass = '') {
    const color = LANG_COLORS[r.language] || '#94a3b8';
    return `<span class="col-lang ${extraClass}"><span class="lang-dot" style="--lang-color:${color}"></span><span>${esc(r.language || '多语言 / 文档')}</span></span>`;
  }
  function githubUrl(r) { return `https://github.com/${r.id.split('/').map(encodeURIComponent).join('/')}`; }

  function parseDate(iso) {
    if (!iso) return null;
    const t = new Date(iso).getTime();
    return Number.isNaN(t) ? null : t;
  }
  function fmtDateCn(iso) {
    const t = parseDate(iso);
    if (!t) return '—';
    const d = new Date(t);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  }
  function relTime(iso) {
    const t = parseDate(iso);
    if (!t) return '—';
    let days = Math.floor((BASE_TIME - t) / 86400000);
    if (days < 0) days = 0;
    if (days === 0) return '今天';
    if (days === 1) return '昨天';
    if (days < 30) return `${days} 天前`;
    if (days < 365) return `${Math.floor(days / 30)} 个月前`;
    return `${Math.floor(days / 365)} 年前`;
  }
  function weekdayCn(dateStr) {
    try { return new Intl.DateTimeFormat('zh-CN', { weekday: 'long' }).format(new Date(dateStr + 'T12:00:00')); }
    catch { return ''; }
  }
  function prettyUrl(url) {
    try {
      const u = new URL(url);
      return (u.hostname + u.pathname).replace(/\/$/, '');
    } catch { return url; }
  }

  /* ------------------------------------------------------------------ *
   * 图标（内联 SVG，零外部资源）
   * ------------------------------------------------------------------ */
  const ICON_PATHS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/><path d="M12 14v4M8 20h8M9.5 18h5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
    bookmark: '<path d="M6 4h12a1 1 0 0 1 1 1v15l-7-4-7 4V5a1 1 0 0 1 1-1z"/>',
    star: '<path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.2 6.3 20.2l1.2-6.4L2.8 9.3l6.4-.8L12 2.6z"/>',
    'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'arrow-up-right': '<path d="M7 17L17 7M8 7h9v9"/>',
    'chevron-down': '<path d="M6 9l6 6 6-6"/>',
    'chevron-right': '<path d="M9 6l6 6-6 6"/>',
    'arrow-down': '<path d="M12 5v14M6 13l6 6 6-6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6h.01"/>',
    lightbulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.7 10.7c.7.6 1.2 1.4 1.4 2.3h4.6c.2-.9.7-1.7 1.4-2.3A6 6 0 0 0 12 3z"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16.5 5.3a3 3 0 0 1 0 5.4M17 14.2a4.6 4.6 0 0 1 4 4.8"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    github: '<path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.7 1.7.3 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3z" fill="currentColor" stroke="none"/>',
    sparkles: '<path d="M12 3l1.8 4.4L18 9l-4.2 1.6L12 15l-1.8-4.4L6 9l4.2-1.6L12 3z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2zM5 3l.6 1.5L7 5.1l-1.4.6L5 7.2l-.6-1.5L3 5.1l1.4-.6L5 3z"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="3.2"/><path d="M12 8V4.5M9.5 13h.01M14.5 13h.01M9 16.5h6"/><circle cx="12" cy="3.4" r="1.1" fill="currentColor" stroke="none"/>',
    terminal: '<path d="M5 7l5 5-5 5M12.5 17H19"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18h1.4a1.8 1.8 0 0 0 0-3.6H13a1.8 1.8 0 0 1 0-3.6h4.2A3.8 3.8 0 0 0 21 10c0-3.5-4-7-9-7z"/><circle cx="7.8" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="6.8" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="7.2" r="1" fill="currentColor" stroke="none"/>',
    database: '<ellipse cx="12" cy="5.2" rx="8" ry="3"/><path d="M4 5.2v6.2c0 1.7 3.6 3 8 3s8-1.3 8-3V5.2M4 11.4v6.2c0 1.7 3.6 3 8 3s8-1.3 8-3v-6.2"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8.5 7V5.2A2.2 2.2 0 0 1 10.7 3h2.6a2.2 2.2 0 0 1 2.2 2.2V7M3 12.2h18"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10.2 8.6l5.6 3.4-5.6 3.4V8.6z" fill="currentColor" stroke="none"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16z"/><path d="M4 19a2.5 2.5 0 0 1 2.5-2.5H20"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6l8-3z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    smartphone: '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M11 18.5h2"/>',
    coffee: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z"/><path d="M16 10h1.5a3 3 0 0 1 0 6H16M7 3v2M11 3v2M15 3v2"/>',
    trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 13h9.4l.8-13M10 11v5M14 11v5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
    tag: '<path d="M20 13l-7 7-9-9V4h7l9 9z"/><circle cx="8.5" cy="8.5" r="1.1" fill="currentColor" stroke="none"/>',
    code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    'bookmark-filled': '<path d="M6 4h12a1 1 0 0 1 1 1v15l-7-4-7 4V5a1 1 0 0 1 1-1z" fill="currentColor" stroke="none"/>',
  };
  function icon(name, size = 18, opts = {}) {
    const path = ICON_PATHS[name] || ICON_PATHS.info;
    const sw = opts.strokeWidth || 1.8;
    const fill = opts.fill || 'none';
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
  }
  function hydrateIcons(root = document) {
    $$('[data-icon]', root).forEach((el) => {
      const size = Number(el.dataset.iconSize) || 18;
      el.innerHTML = icon(el.dataset.icon, size);
    });
  }

  /* ------------------------------------------------------------------ *
   * 状态
   * ------------------------------------------------------------------ */
  const FAV_KEY = 'radar:favorites:v1';
  const LAYOUT_KEY = 'radar:layout:v1';
  const state = {
    view: 'total',
    category: 'all',
    sort: 'stars-desc',
    layout: 'table',
    limit: 20,
  };
  const favorites = new Set(loadFavorites());
  const stepForLayout = () => (state.layout === 'grid' ? 18 : 20);

  function loadFavorites() {
    try {
      const raw = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter((id) => REPO_MAP.has(id)) : [];
    } catch { return []; }
  }
  function saveFavorites() {
    try { localStorage.setItem(FAV_KEY, JSON.stringify([...favorites])); } catch { /* 忽略隐私模式写入失败 */ }
  }
  try { state.layout = localStorage.getItem(LAYOUT_KEY) === 'grid' ? 'grid' : 'table'; } catch { state.layout = 'table'; }

  let toastTimer = null;
  function showToast(text, iconName = 'check') {
    const el = $('#toast');
    el.innerHTML = `${icon(iconName, 15)}<span>${esc(text)}</span>`;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }

  /* ------------------------------------------------------------------ *
   * 路由
   * ------------------------------------------------------------------ */
  function parseHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    const [v, c] = raw.split('/');
    const view = VIEWS.has(v) ? v : 'total';
    const category = isLbView(view) && CAT_MAP[c] ? c : 'all';
    return { view, category };
  }
  function navigate(view, category = 'all') {
    if (!VIEWS.has(view)) view = 'total';
    if (!isLbView(view) || !CAT_MAP[category]) category = 'all';
    const target = '#/' + view + (category !== 'all' ? '/' + category : '');
    if (location.hash === target) applyRoute(false);
    else location.hash = target;
  }
  function applyRoute(scrollTop = true) {
    const r = parseHash();
    state.view = r.view;
    state.category = r.category;
    state.sort = defaultSort(state.view);
    state.limit = stepForLayout();
    closeSidebar();
    if ($('#paletteOverlay').classList.contains('open')) closePalette(false);
    if ($('#aboutOverlay').classList.contains('open')) closeAbout(false);
    if ($('#drawer').classList.contains('open')) closeDrawer(false);
    renderAll();
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'auto' });
    document.title = `${VIEW_META[state.view].crumb} · 开源雷达`;
  }

  /* ------------------------------------------------------------------ *
   * 侧边栏 / 顶栏 / Hero
   * ------------------------------------------------------------------ */
  function renderSidebar() {
    const isLb = isLbView(state.view);
    const baseView = isLb ? state.view : 'total';
    const count = favorites.size;
    const rankLink = (view, ico, label) => {
      const active = state.view === view && (view !== 'total' || state.category === 'all');
      return `<a class="nav-item ${active ? 'active' : ''}" href="#/${view}"><span class="nav-ico">${icon(ico, 17)}</span><span class="nav-text">${label}</span></a>`;
    };
    const catItems = DATA.categories.map((c) => {
      const active = isLb && state.category === c.id;
      return `<a class="nav-item cat-item ${active ? 'active' : ''}" href="#/${baseView}/${c.id}" data-nav-cat="${c.id}" style="--cat-accent:${c.accent}"><span class="nav-ico">${icon(c.icon, 16)}</span><span class="nav-text">${esc(c.name)}</span><span class="cat-count">${c.count}</span></a>`;
    }).join('');
    $('#sideNav').innerHTML = `
      <div class="nav-label">排行榜</div>
      ${rankLink('total', 'trophy', '总星榜')}
      ${rankLink('monthly', 'calendar', '月星榜')}
      ${rankLink('weekly', 'calendar', '周星榜')}
      ${rankLink('daily', 'flame', '天星榜')}
      ${rankLink('categories', 'grid', '分类浏览')}
      <a class="nav-item ${state.view === 'favorites' ? 'active' : ''}" href="#/favorites">
        <span class="nav-ico">${icon('heart', 17)}</span><span class="nav-text">我的收藏</span>
        <span class="nav-badge">${count}</span>
      </a>
      <div class="nav-label"><span>项目分类</span><span>${DATA.categories.length}</span></div>
      ${catItems}
    `;
    $('#sideDate').textContent = DATA_DATE;
    $('#sideSnapshotDesc').textContent = `${DATA.meta.repoCount} 个项目 · 全中文导读`;
    $('#footDate').textContent = DATA_DATE;
  }

  function renderTopbar() {
    const vm = VIEW_META[state.view];
    let crumb = vm.crumb;
    if (isLbView(state.view) && state.category !== 'all') crumb += ' · ' + CAT_MAP[state.category].name;
    $('#crumbCurrent').textContent = crumb;
    $('#topDate').innerHTML = `${icon('calendar', 15)}<span>${fmtDateCn(DATA_DATE)} · ${esc(weekdayCn(DATA_DATE))}</span>`;
  }

  function renderHero() {
    const vm = VIEW_META[state.view];
    $('#heroEyebrow').textContent = vm.eyebrow;
    $('#heroTitle').innerHTML = `${esc(vm.title)} <span class="h1-badge">${esc(vm.badge)}</span>`;
    $('#heroDesc').textContent = vm.desc();
  }

  /* ------------------------------------------------------------------ *
   * 列表计算
   * ------------------------------------------------------------------ */
  function applyViewFilter(list) {
    let out = list.slice();
    if (isTrendView(state.view)) out = out.filter((r) => r.trend[state.view] > 0);
    else if (state.view === 'favorites') out = out.filter((r) => favorites.has(r.id));
    return out;
  }
  function sortList(list) {
    const sort = state.sort;
    const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id);
    const cmp = {
      'stars-desc': (a, b) => b.stars - a.stars || a.id.localeCompare(b.id),
      'stars-asc': (a, b) => a.stars - b.stars || a.id.localeCompare(b.id),
      'forks-desc': (a, b) => b.forks - a.forks || b.stars - a.stars,
      'gain-desc': (a, b) => b.trend[state.view] - a.trend[state.view] || b.stars - a.stars,
      'updated-desc': (a, b) => String(b.pushedAt || '').localeCompare(String(a.pushedAt || '')) || b.stars - a.stars,
      'name-asc': byName,
    }[sort] || ((a, b) => b.stars - a.stars);
    return list.sort(cmp);
  }
  function getBoardList() {
    let list = applyViewFilter(DATA.repos);
    if (isLbView(state.view) && state.category !== 'all') list = list.filter((r) => r.category === state.category);
    return sortList(list);
  }
  function getViewBaseList() { return applyViewFilter(DATA.repos); }

  /* ------------------------------------------------------------------ *
   * 内容区：概览卡片 / 分类 chips / 黑马 / 榜单
   * ------------------------------------------------------------------ */
  function renderStats() {
    const m = DATA.meta;
    const sumDaily = DATA.repos.reduce((s, r) => s + (r.trend.daily || 0), 0);
    const sumMonthly = DATA.repos.reduce((s, r) => s + (r.trend.monthly || 0), 0);
    const topCat = [...DATA.categories].sort((a, b) => b.count - a.count)[0];
    const partsHtml = (n) => {
      const [v, u] = formatStarsParts(n);
      return `${v}${u ? `<span class="unit">${u}</span>` : ''}`;
    };
    const card = (cls, ico, valueHtml, label, sub) => `
      <div class="stat ${cls}">
        <span class="stat-icon">${icon(ico, 22)}</span>
        <div class="stat-body">
          <div class="stat-value">${valueHtml}</div>
          <div class="stat-label">${label}</div>
          <div class="stat-sub">${sub}</div>
        </div>
      </div>`;
    return `<section class="stats" aria-label="数据概览">
      ${card('stat-blue', 'folder', partsHtml(m.repoCount), '收录项目', `核心精编 ${m.coreCount} + 趋势新星 ${m.trendExtraCount}`)}
      ${card('stat-amber', 'star', partsHtml(m.totalStars), '累计 Star', `Fork 合计 ${formatStars(m.totalForks)}`)}
      ${card('stat-green', 'layers', `${m.categoryCount}<span class="unit">个</span>`, '覆盖分类', `${esc(topCat.name)} ${topCat.count} 个领跑`)}
      ${card('stat-violet', 'flame', `+${fmtNumber(sumDaily)}`, '今日新增 Star', `收录样本合计 · 本月 +${formatStars(sumMonthly)}`)}
    </section>`;
  }

  function renderChips() {
    const base = getViewBaseList();
    const counts = {};
    base.forEach((r) => { counts[r.category] = (counts[r.category] || 0) + 1; });
    let html = `<button class="chip ${state.category === 'all' ? 'active' : ''}" type="button" data-action="set-cat" data-cat="all">全部项目 <span class="chip-count">${base.length}</span></button>`;
    for (const c of DATA.categories) {
      const n = counts[c.id] || 0;
      const active = state.category === c.id;
      html += `<button class="chip ${active ? 'active' : ''}" type="button" data-action="set-cat" data-cat="${c.id}" ${n === 0 && !active ? 'disabled' : ''}><span class="chip-dot" style="background:${c.accent}"></span>${esc(c.name)} <span class="chip-count">${n}</span></button>`;
    }
    return `<div class="chips" role="group" aria-label="按分类筛选">${html}</div>`;
  }

  function renderSpotlight() {
    let period, title, sub;
    if (state.view === 'total') {
      period = 'weekly'; title = '本周黑马'; sub = 'GitHub Trending 本周新增 Star TOP 3 · 点击查看中文导读';
    } else if (isTrendView(state.view)) {
      period = state.view;
      title = state.view === 'daily' ? '今日领跑' : state.view === 'weekly' ? '本周领跑' : '本月领跑';
      sub = `GitHub Trending ${PERIOD_META[period].note} TOP 3 · 点击查看中文导读`;
    } else return '';
    const top = DATA.repos.filter((r) => r.trend[period] > 0).sort((a, b) => b.trend[period] - a.trend[period]).slice(0, 3);
    if (!top.length) return '';
    const max = top[0].trend[period] || 1;
    const cards = top.map((r, i) => {
      const c = CAT_MAP[r.category];
      const pct = Math.max(8, Math.round((r.trend[period] / max) * 100));
      return `<article class="spot-card" tabindex="0" role="button" data-action="open" data-id="${esc(r.id)}" style="${catStyle(c)}" aria-label="查看 ${esc(r.id)} 详情">
        <div class="spot-top">
          <span class="spot-rank">TOP ${i + 1}</span>
          <span class="spot-cat"><span class="dot"></span>${esc(c.name)}</span>
        </div>
        <div class="spot-name">
          ${avatarHTML(r)}
          <div class="spot-name-text"><strong>${esc(r.name)}</strong><small>${esc(r.owner)}</small></div>
        </div>
        <p class="spot-zh">${esc(r.zh)}</p>
        <div class="spot-bottom">
          <div class="spot-gain"><strong>${fmtGain(r.trend[period])}</strong><span>${PERIOD_META[period].label}</span></div>
          <span class="spot-total">${icon('star', 13, { fill: 'currentColor' })} ${starText(r.stars)}</span>
        </div>
        <div class="spot-bar"><span style="width:${pct}%"></span></div>
      </article>`;
    }).join('');
    const more = state.view === 'total'
      ? `<a class="section-more" href="#/weekly">查看周榜 ${icon('arrow-right', 14)}</a>`
      : '';
    return `<section class="spotlight" aria-label="${title}">
      <div class="section-head">
        <div class="section-head-title">
          <h2>${icon('flame', 19)} ${title}</h2>
          <p class="section-sub">${sub}</p>
        </div>
        ${more}
      </div>
      <div class="spot-grid">${cards}</div>
    </section>`;
  }

  /* ------------------------------------------------------------------ *
   * 榜单渲染
   * ------------------------------------------------------------------ */
  const BOARD_META = {
    total: { title: '总星排行榜', icon: 'trophy' },
    daily: { title: '今日星标榜', icon: 'flame' },
    weekly: { title: '本周星标榜', icon: 'flame' },
    monthly: { title: '本月星标榜', icon: 'flame' },
    favorites: { title: '我的收藏', icon: 'heart' },
  };

  function boardSubtitle(total) {
    switch (state.view) {
      case 'total': return `按 GitHub 当前 Star 总数排序，全量收录 ${DATA.meta.repoCount} 个项目，不限排名数量；点击任意项目查看中文导读。`;
      case 'daily': return '按 GitHub Trending「stars today」排序，展示已收录且命中当日趋势页的项目；可继续按分类筛选。';
      case 'weekly': return '按 GitHub Trending「stars this week」排序，展示已收录且命中本周趋势页的项目；可继续按分类筛选。';
      case 'monthly': return '按 GitHub Trending「stars this month」排序，展示已收录且命中本月趋势页的项目；可继续按分类筛选。';
      case 'favorites': return total
        ? `共 ${total} 个收藏项目，保存在当前浏览器本地；取消收藏后会立即从列表移除。`
        : '收藏保存在当前浏览器本地，不会上传到任何服务器。';
      default: return '';
    }
  }

  function renderBoardControls(total) {
    const options = sortOptionsFor(state.view).map(([v, l]) => `<option value="${v}" ${state.sort === v ? 'selected' : ''}>${esc(l)}</option>`).join('');
    const clearBtn = state.view === 'favorites' && total > 0
      ? `<button class="btn-ghost" type="button" data-action="clear-favorites">${icon('trash', 14)} 清空收藏</button>` : '';
    return `<div class="board-controls">
      <div class="select-wrap">
        <select id="sortSelect" class="sort-select" aria-label="排序方式">${options}</select>
        ${icon('chevron-down', 15)}
      </div>
      <div class="layout-toggle" role="group" aria-label="切换展示方式">
        <button class="layout-btn ${state.layout === 'table' ? 'active' : ''}" type="button" data-action="set-layout" data-layout="table" aria-label="列表视图" aria-pressed="${state.layout === 'table'}" title="列表视图">${icon('list', 17)}</button>
        <button class="layout-btn ${state.layout === 'grid' ? 'active' : ''}" type="button" data-action="set-layout" data-layout="grid" aria-label="卡片视图" aria-pressed="${state.layout === 'grid'}" title="卡片视图">${icon('grid', 15)}</button>
      </div>
      ${clearBtn}
    </div>`;
  }

  function favButton(r) {
    const fav = favorites.has(r.id);
    return `<button class="act-btn ${fav ? 'is-fav' : ''}" type="button" data-action="toggle-fav" data-id="${esc(r.id)}" aria-label="${fav ? '取消收藏' : '收藏'} ${esc(r.id)}" aria-pressed="${fav}" title="${fav ? '取消收藏' : '收藏'}">${icon('bookmark', 16, { fill: fav ? 'currentColor' : 'none' })}</button>`;
  }
  function githubAction(r) {
    return `<a class="act-btn" href="${githubUrl(r)}" target="_blank" rel="noopener noreferrer" data-action="stop" aria-label="在 GitHub 打开 ${esc(r.id)}" title="在 GitHub 查看">${icon('arrow-up-right', 16)}</a>`;
  }

  function renderRow(r, rank, maxGain) {
    const trendMode = isTrendView(state.view);
    const rankCls = rank === 1 ? 'rank-1' : rank === 2 ? 'rank-2' : rank === 3 ? 'rank-3' : rank <= 10 ? 'rank-top' : '';
    const rankLabel = String(rank).padStart(2, '0');
    let gainCell;
    let mobileGain = '';
    if (trendMode) {
      const gain = r.trend[state.view] || 0;
      const pct = maxGain ? Math.max(5, Math.round((gain / maxGain) * 100)) : 0;
      gainCell = `<div class="gain-main">${fmtGain(gain)}</div><div class="gain-label">${PERIOD_META[state.view].label}</div><div class="gain-bar"><span style="width:${pct}%"></span></div>`;
      mobileGain = `<span class="mm-gain">${fmtGain(gain)} ${PERIOD_META[state.view].short}</span>`;
    } else if (r.trend.monthly > 0) {
      gainCell = `<div class="gain-main">${fmtGain(r.trend.monthly)}</div><div class="gain-label">本月新增${r.trend.daily > 0 ? ' · 今日 +' + fmtNumber(r.trend.daily) : ''}</div>`;
      mobileGain = `<span class="mm-gain">${fmtGain(r.trend.monthly)} 本月</span>`;
    } else if (r.trend.daily > 0) {
      gainCell = `<div class="gain-main">${fmtGain(r.trend.daily)}</div><div class="gain-label">今日新增</div>`;
      mobileGain = `<span class="mm-gain">${fmtGain(r.trend.daily)} 今日</span>`;
    } else {
      gainCell = `<div class="gain-empty">—</div><div class="cell-sub">未命中趋势榜</div>`;
    }
    return `<div class="lb-row" role="row" tabindex="0" data-action="open" data-id="${esc(r.id)}" aria-label="查看 ${esc(r.id)} 详情">
      <div class="rank ${rankCls}" aria-label="第 ${rank} 名">${rankLabel}</div>
      <div class="project">
        ${avatarHTML(r)}
        <div class="project-info">
          <div class="project-name"><span class="p-owner">${esc(r.owner)}</span><span class="p-slash">/</span><span class="p-name">${esc(r.name)}</span></div>
          <div class="project-zh">${esc(r.zh)}</div>
          <div class="mobile-meta">
            ${catPill(r)}
            ${langHTML(r)}
            <span class="mm-item">${icon('star', 12, { fill: 'currentColor' })} ${starText(r.stars)}</span>
            ${mobileGain}
          </div>
        </div>
      </div>
      <div class="col-cat">${catPill(r)}</div>
      ${langHTML(r, 'desktop-col')}
      <div class="col-stars">
        <div class="stars-main">${icon('star', 13, { fill: 'currentColor' })} ${starText(r.stars)}</div>
        <div class="stars-sub">Fork ${starText(r.forks)}</div>
      </div>
      <div class="col-gain">${gainCell}</div>
      <div class="actions">${favButton(r)}${githubAction(r)}</div>
    </div>`;
  }

  function renderRepoCard(r, rank) {
    const trendMode = isTrendView(state.view);
    const c = CAT_MAP[r.category];
    let gain;
    if (trendMode) {
      gain = `<div class="rc-gain">${fmtGain(r.trend[state.view])}<em>${PERIOD_META[state.view].label}</em></div>`;
    } else if (r.trend.monthly > 0) {
      gain = `<div class="rc-gain">${fmtGain(r.trend.monthly)}<em>本月新增</em></div>`;
    } else if (r.trend.daily > 0) {
      gain = `<div class="rc-gain">${fmtGain(r.trend.daily)}<em>今日新增</em></div>`;
    } else {
      gain = `<div class="rc-gain empty">—<em>未命中趋势榜</em></div>`;
    }
    return `<article class="repo-card" tabindex="0" role="button" data-action="open" data-id="${esc(r.id)}" style="${catStyle(c)}" aria-label="查看 ${esc(r.id)} 详情">
      <div class="rc-head">
        ${avatarHTML(r)}
        <div class="rc-info"><strong>${esc(r.name)}</strong><small>${esc(r.owner)} · ${esc(c.name)}</small></div>
        <span class="rc-rank ${rank <= 3 ? 'top' : ''}">#${rank}</span>
      </div>
      <p class="rc-zh">${esc(r.zh)}</p>
      <div class="rc-meta">${catPill(r)}${langHTML(r)}</div>
      <div class="rc-foot">
        <div class="rc-stats">
          <div class="stars-main">${icon('star', 13, { fill: 'currentColor' })} ${starText(r.stars)}</div>
          ${gain}
        </div>
        <div class="actions">${favButton(r)}${githubAction(r)}</div>
      </div>
    </article>`;
  }

  function renderEmpty() {
    if (state.view === 'favorites') {
      return `<div class="empty">
        <div class="empty-icon">${icon('heart', 30)}</div>
        <h3>收藏夹还是空的</h3>
        <p>遇到感兴趣的项目，点一下书签图标就能收藏。你的收藏只保存在当前浏览器里，不会上传到服务器。</p>
        <button class="btn-primary" type="button" data-action="go-view" data-view="total">去总星榜逛逛 ${icon('arrow-right', 15)}</button>
      </div>`;
    }
    const catName = state.category !== 'all' ? CAT_MAP[state.category].name : '';
    return `<div class="empty">
      <div class="empty-icon">${icon('search', 30)}</div>
      <h3>${catName ? `「${esc(catName)}」在本期榜单暂时没有项目` : '暂时没有匹配的项目'}</h3>
      <p>趋势榜只覆盖快照时命中 GitHub Trending 的项目，可以切换其他分类或回到全部项目查看完整榜单。</p>
      <button class="btn-primary" type="button" data-action="reset-cat">查看全部项目 ${icon('arrow-right', 15)}</button>
    </div>`;
  }

  function renderBoard() {
    const list = getBoardList();
    const total = list.length;
    const meta = BOARD_META[state.view] || BOARD_META.total;
    const step = stepForLayout();
    const limit = Math.min(state.limit, Math.max(step, Math.ceil((state.limit || step) / step) * step));
    const shown = list.slice(0, limit);
    const trendMode = isTrendView(state.view);
    const maxGain = trendMode && list.length ? Math.max(...list.map((r) => r.trend[state.view] || 0)) : 0;
    const note = trendMode
      ? `<div class="board-note">${icon('info', 15)}<span><strong>口径说明：</strong>新增数来自 GitHub Trending 页面快照中的 <strong>${PERIOD_META[state.view].note}</strong>，为自然日 / 周 / 月窗口值，并非任意滚动周期的精确增量；仅展示已收录且命中趋势页的项目，未上榜不代表新增为 0。</span></div>`
      : '';
    let bodyHtml = '';
    if (!total) {
      bodyHtml = renderEmpty();
    } else if (state.layout === 'grid') {
      bodyHtml = `<div class="repo-grid">${shown.map((r, i) => renderRepoCard(r, i + 1)).join('')}</div>`;
    } else {
      bodyHtml = `<div class="lb-wrap">
        <div class="lb-head" aria-hidden="true">
          <span class="th-rank">排名</span>
          <span>项目 / 中文导读</span>
          <span>分类</span>
          <span class="th-lang">语言</span>
          <span class="th-stars">Star 总数</span>
          <span class="th-gain">${trendMode ? PERIOD_META[state.view].label : '月增 / 日增'}</span>
          <span class="th-actions">操作</span>
        </div>
        <div class="lb-body" role="rowgroup">${shown.map((r, i) => renderRow(r, i + 1, maxGain)).join('')}</div>
      </div>`;
    }
    let footHtml = '';
    if (total) {
      if (shown.length < total) {
        const remain = total - shown.length;
        footHtml = `<div class="board-foot">
          <button class="load-more" type="button" data-action="load-more">加载更多项目 ${icon('arrow-down', 15)}</button>
          <span class="load-hint">已显示 ${shown.length} / ${total} 个，还有 ${remain} 个 · 每次加载 ${step} 个</span>
        </div>`;
      } else {
        footHtml = `<div class="board-foot"><div class="load-done">${icon('check', 15)} 已展示全部 ${total} 个项目 · 不限排名数量</div></div>`;
      }
    }
    return `<section class="board" aria-label="${meta.title}">
      <div class="board-head">
        <div class="board-title-block">
          <div class="board-title-row">
            <h2>${icon(meta.icon, 19)} ${meta.title}${isLbView(state.view) && state.category !== 'all' ? ` · ${esc(CAT_MAP[state.category].name)}` : ''}</h2>
            <span class="count-badge">${total} 个项目</span>
          </div>
          <p class="board-sub">${boardSubtitle(total)}</p>
        </div>
        ${renderBoardControls(total)}
      </div>
      ${note}
      ${bodyHtml}
      ${footHtml}
    </section>`;
  }

  function renderCategoriesOverview() {
    const cards = DATA.categories.map((c) => {
      const repos = DATA.repos.filter((r) => r.category === c.id).sort((a, b) => b.stars - a.stars);
      const totalStars = repos.reduce((s, r) => s + r.stars, 0);
      const top3 = repos.slice(0, 3).map((r, i) => `<div class="cat-repo"><span class="cat-repo-idx">${i + 1}</span><span class="cat-repo-name">${esc(r.name)}</span><span class="cat-repo-stars">${starText(r.stars)}</span></div>`).join('');
      return `<article class="cat-card" tabindex="0" role="button" data-action="go-category" data-cat="${c.id}" style="${catStyle(c)}" aria-label="查看 ${esc(c.name)} 分类">
        <div class="cat-card-head">
          <span class="cat-icon">${icon(c.icon, 23)}</span>
          <div class="cat-card-title"><h3>${esc(c.name)}</h3><small>${esc(c.en)}</small></div>
          <span class="cat-count-badge">${c.count} 个</span>
        </div>
        <p class="cat-desc">${esc(c.desc)}</p>
        <div class="cat-repos">${top3}</div>
        <div class="cat-card-foot">
          <span class="cat-total">Star 合计 ${formatStars(totalStars)}</span>
          <span class="go">查看分类榜单 ${icon('arrow-right', 14)}</span>
        </div>
      </article>`;
    }).join('');
    return `<div class="cat-grid">${cards}</div>`;
  }

  function renderAll() {
    renderSidebar();
    renderTopbar();
    renderHero();
    const content = $('#content');
    if (state.view === 'categories') {
      content.innerHTML = renderCategoriesOverview();
    } else if (state.view === 'favorites') {
      content.innerHTML = `<div id="boardSlot">${renderBoard()}</div>`;
    } else {
      content.innerHTML = `${renderStats()}${renderChips()}<div id="spotSlot">${renderSpotlight()}</div><div id="boardSlot">${renderBoard()}</div>`;
    }
    hydrateIcons(content);
  }

  function renderBoardOnly() {
    const slot = $('#boardSlot');
    if (!slot) { renderAll(); return; }
    slot.innerHTML = renderBoard();
    const board = slot.querySelector('.board');
    if (board) board.style.animation = 'none';
    hydrateIcons(slot);
  }

  /* ------------------------------------------------------------------ *
   * 收藏
   * ------------------------------------------------------------------ */
  function syncFavButtons(id) {
    $$('[data-action="toggle-fav"]').forEach((btn) => {
      if (id && btn.dataset.id !== id) return;
      const btnId = btn.dataset.id;
      const fav = favorites.has(btnId);
      btn.classList.toggle('is-fav', fav);
      btn.setAttribute('aria-pressed', String(fav));
      if (btn.classList.contains('btn')) {
        btn.innerHTML = `${icon('bookmark', 16, { fill: fav ? 'currentColor' : 'none' })} <span>${fav ? '已收藏' : '收藏'}</span>`;
      } else {
        btn.innerHTML = icon('bookmark', 16, { fill: fav ? 'currentColor' : 'none' });
        btn.title = fav ? '取消收藏' : '收藏';
        btn.setAttribute('aria-label', `${fav ? '取消收藏' : '收藏'} ${btnId}`);
      }
    });
  }
  function toggleFavorite(id) {
    if (!REPO_MAP.has(id)) return;
    const wasFav = favorites.has(id);
    if (wasFav) favorites.delete(id); else favorites.add(id);
    saveFavorites();
    renderSidebar();
    syncFavButtons(id);
    if (state.view === 'favorites') renderBoardOnly();
    showToast(wasFav ? `已取消收藏 ${id}` : `已收藏 ${id}`, wasFav ? 'bookmark' : 'bookmark-filled');
  }

  function setLayout(layout) {
    if (layout !== 'table' && layout !== 'grid') return;
    state.layout = layout;
    try { localStorage.setItem(LAYOUT_KEY, layout); } catch { /* ignore */ }
    state.limit = stepForLayout();
    renderBoardOnly();
  }

  /* ------------------------------------------------------------------ *
   * 抽屉
   * ------------------------------------------------------------------ */
  let drawerId = null;
  let drawerLastFocus = null;

  function renderDrawer(r) {
    const c = CAT_MAP[r.category];
    const fav = favorites.has(r.id);
    const heat = ['daily', 'weekly', 'monthly'].map((p) => {
      const gain = r.trend[p] || 0;
      return `<div class="heat-item ${gain > 0 ? '' : 'is-zero'}"><div class="heat-label">${PERIOD_META[p].heatLabel}</div><div class="heat-val">${gain > 0 ? fmtGain(gain) : '未上榜'}</div></div>`;
    }).join('');
    const topics = r.topics && r.topics.length
      ? `<div class="topic-chips">${r.topics.map((t) => `<span class="topic-chip">#${esc(t)}</span>`).join('')}</div>` : '';
    const homepage = r.homepage
      ? `<a href="${esc(r.homepage)}" target="_blank" rel="noopener noreferrer">${esc(prettyUrl(r.homepage))}</a>` : '—';
    return `<div class="drawer-head">
      <button class="icon-btn drawer-close" type="button" data-close="drawer" aria-label="关闭详情">${icon('x', 18)}</button>
      <div class="drawer-head-main">
        ${avatarHTML(r, 'drawer-avatar')}
        <div class="drawer-title">
          <div class="drawer-owner">${esc(r.owner)} / GitHub</div>
          <h2>${esc(r.name)}</h2>
          <div class="drawer-tags">
            ${catPill(r)}
            ${langHTML(r)}
            <span class="drawer-tag">${icon('star', 12, { fill: 'currentColor' })} ${starText(r.stars)} Star</span>
            ${r.source === 'trend' ? '<span class="drawer-tag source-new">趋势新星</span>' : '<span class="drawer-tag">编辑精编</span>'}
          </div>
        </div>
      </div>
    </div>
    <div class="drawer-scroll">
      <p class="drawer-lead">${esc(r.zh)}</p>
      <div class="drawer-stats">
        <div class="ds-item"><div class="ds-value">${starText(r.stars)}</div><div class="ds-label">总 Star</div></div>
        <div class="ds-item"><div class="ds-value">${starText(r.forks)}</div><div class="ds-label">Fork 数</div></div>
        <div class="ds-item"><div class="ds-value">#${r.totalRank}</div><div class="ds-label">总榜排名</div></div>
        <div class="ds-item"><div class="ds-value">${relTime(r.pushedAt)}</div><div class="ds-label">最近更新</div></div>
      </div>
      <div class="heat-panel">
        <div class="heat-head">${icon('flame', 15)} 周期热度 <span>GitHub Trending 快照 · 非 0 即入榜</span></div>
        <div class="heat-grid">${heat}</div>
      </div>
      <section class="d-section">
        <h3 class="d-title">${icon('sparkles', 15)} 核心亮点</h3>
        <ul class="points">${r.points.map((p) => `<li><span class="point-check">${icon('check', 12, { strokeWidth: 2.2 })}</span><span>${esc(p)}</span></li>`).join('')}</ul>
      </section>
      <section class="d-section">
        <div class="d-note fit"><span class="d-note-icon">${icon('users', 15)}</span><div><strong>适合谁</strong><p>${esc(r.fit)}</p></div></div>
        <div class="d-note tip"><span class="d-note-icon">${icon('lightbulb', 15)}</span><div><strong>上手提示</strong><p>${esc(r.tip)}</p></div></div>
      </section>
      <section class="d-section">
        <h3 class="d-title">${icon('info', 15)} 项目信息</h3>
        <dl class="info-grid">
          <div><dt>主要语言</dt><dd>${esc(r.language || '多语言 / 文档')}</dd></div>
          <div><dt>开源协议</dt><dd>${esc(r.license || '未标注')}</dd></div>
          <div><dt>首次发布</dt><dd>${fmtDateCn(r.createdAt)}</dd></div>
          <div><dt>最近推送</dt><dd>${fmtDateCn(r.pushedAt)}</dd></div>
          <div><dt>项目主页</dt><dd>${homepage}</dd></div>
          <div><dt>项目编号</dt><dd>${esc(c.id.toUpperCase())}-${String(r.totalRank).padStart(3, '0')}</dd></div>
        </dl>
        ${topics}
        ${r.descriptionEn ? `<p class="en-desc">“${esc(r.descriptionEn)}” — GitHub 原始简介</p>` : ''}
      </section>
    </div>
    <div class="drawer-foot">
      <a class="btn btn-primary" href="${githubUrl(r)}" target="_blank" rel="noopener noreferrer" data-action="stop">${icon('github', 17)} 在 GitHub 查看</a>
      <button class="btn btn-secondary ${fav ? 'is-fav' : ''}" type="button" data-action="toggle-fav" data-id="${esc(r.id)}" aria-pressed="${fav}">${icon('bookmark', 16, { fill: fav ? 'currentColor' : 'none' })} <span>${fav ? '已收藏' : '收藏'}</span></button>
      ${r.homepage ? `<a class="btn btn-ghost-link" href="${esc(r.homepage)}" target="_blank" rel="noopener noreferrer" data-action="stop" aria-label="访问项目主页" title="访问项目主页">${icon('globe', 17)}</a>` : ''}
    </div>`;
  }

  function syncBodyLock() {
    const open = $('#drawer').classList.contains('open') || $('#paletteOverlay').classList.contains('open') || $('#aboutOverlay').classList.contains('open');
    document.body.classList.toggle('no-scroll', open);
  }

  function openDrawer(id) {
    const r = REPO_MAP.get(id);
    if (!r) return;
    drawerId = id;
    drawerLastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    $('#drawerPanel').innerHTML = renderDrawer(r);
    hydrateIcons($('#drawerPanel'));
    $('#drawerOverlay').classList.add('open');
    const drawer = $('#drawer');
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    syncBodyLock();
    setTimeout(() => { const btn = $('#drawerPanel .drawer-close'); if (btn) btn.focus(); }, 80);
  }

  function closeDrawer(restoreFocus = true) {
    const drawer = $('#drawer');
    if (!drawer.classList.contains('open')) return;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    $('#drawerOverlay').classList.remove('open');
    syncBodyLock();
    if (restoreFocus && drawerLastFocus && document.contains(drawerLastFocus)) drawerLastFocus.focus();
    drawerId = null;
  }

  /* ------------------------------------------------------------------ *
   * 搜索面板
   * ------------------------------------------------------------------ */
  const palette = { items: [], index: 0, lastFocus: null };
  function buildHaystack(r) {
    const c = CAT_MAP[r.category];
    return `${r.id} ${r.owner} ${r.name} ${r.zh} ${r.points.join(' ')} ${r.fit} ${r.tip} ${c.name} ${c.en} ${r.language || ''} ${r.topics.join(' ')}`.toLowerCase();
  }
  const HAYSTACK = new Map(DATA.repos.map((r) => [r.id, buildHaystack(r)]));

  function searchRepos(q) {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    const tokens = query.split(/\s+/).filter(Boolean);
    const scored = [];
    for (const r of DATA.repos) {
      const hay = HAYSTACK.get(r.id) || '';
      if (!tokens.every((t) => hay.includes(t))) continue;
      const idLower = r.id.toLowerCase();
      const nameLower = r.name.toLowerCase();
      const zhLower = r.zh.toLowerCase();
      let score = 0;
      if (idLower === query) score += 120;
      else if (idLower.startsWith(query)) score += 70;
      else if (nameLower === query) score += 65;
      else if (nameLower.startsWith(query)) score += 50;
      else if (nameLower.includes(query)) score += 32;
      if (zhLower.includes(query)) score += 24;
      tokens.forEach((t) => {
        if (nameLower.includes(t)) score += 9;
        if (idLower.includes(t)) score += 7;
        if (zhLower.includes(t)) score += 5;
      });
      score += Math.min(6, Math.log10(r.stars + 1));
      scored.push({ r, score });
    }
    scored.sort((a, b) => b.score - a.score || b.r.stars - a.r.stars);
    return scored.slice(0, 8).map((x) => x.r);
  }

  function renderPaletteItem(r, i) {
    const c = CAT_MAP[r.category];
    return `<div class="palette-item ${i === palette.index ? 'selected' : ''}" role="option" data-palette-index="${i}" aria-selected="${i === palette.index}">
      ${avatarHTML(r)}
      <div class="pi-main">
        <div class="pi-name"><small>${esc(r.owner)} /</small><span>${esc(r.name)}</span></div>
        <div class="pi-zh">${esc(r.zh)}</div>
      </div>
      <div class="pi-side"><span class="pi-star">${icon('star', 11, { fill: 'currentColor' })} ${starText(r.stars)}</span><span>${esc(c.name)}</span></div>
    </div>`;
  }

  function updatePalette(q) {
    palette.items = searchRepos(q);
    palette.index = 0;
    const hint = $('#paletteHint');
    const res = $('#paletteResults');
    if (!q.trim()) {
      hint.textContent = `输入关键词，快速定位 ${DATA.meta.repoCount} 个开源项目`;
      res.innerHTML = `<div class="palette-empty"><strong>试试搜索「Agent」「PDF」「数据库」或「中文教程」</strong>支持项目名、中文简介、分类、语言与标签模糊匹配</div>`;
      return;
    }
    hint.textContent = palette.items.length ? `找到 ${palette.items.length} 个相关项目 · 按相关度排序` : `没有找到与「${q.trim()}」匹配的项目`;
    if (!palette.items.length) {
      res.innerHTML = `<div class="palette-empty"><strong>换个关键词试试</strong>可以搜索项目名、中文简介里的功能词，或分类名称</div>`;
      return;
    }
    res.innerHTML = palette.items.map((r, i) => renderPaletteItem(r, i)).join('');
    hydrateIcons(res);
  }

  function setPaletteIndex(next) {
    if (!palette.items.length) return;
    const len = palette.items.length;
    palette.index = ((next % len) + len) % len;
    $$('.palette-item', $('#paletteResults')).forEach((el, i) => {
      const on = i === palette.index;
      el.classList.toggle('selected', on);
      el.setAttribute('aria-selected', String(on));
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function openPalette() {
    palette.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const ov = $('#paletteOverlay');
    ov.classList.add('open');
    const input = $('#paletteInput');
    input.value = '';
    updatePalette('');
    syncBodyLock();
    setTimeout(() => input.focus(), 40);
  }
  function closePalette(restoreFocus = true) {
    const ov = $('#paletteOverlay');
    if (!ov.classList.contains('open')) return;
    ov.classList.remove('open');
    syncBodyLock();
    if (restoreFocus && palette.lastFocus && document.contains(palette.lastFocus)) palette.lastFocus.focus();
  }
  function choosePaletteItem(i) {
    const r = palette.items[i];
    if (!r) return;
    closePalette(true);
    openDrawer(r.id);
  }

  /* ------------------------------------------------------------------ *
   * 数据说明
   * ------------------------------------------------------------------ */
  function aboutHTML() {
    const m = DATA.meta;
    return `<div class="about-cards">
        <div class="about-card"><div class="about-num">${m.repoCount}<small>个</small></div><strong>收录项目</strong><span>核心精编 ${m.coreCount} + 趋势新星 ${m.trendExtraCount}</span></div>
        <div class="about-card"><div class="about-num">${formatStars(m.totalStars)}</div><strong>累计 Star</strong><span>截至 ${DATA_DATE} 快照</span></div>
        <div class="about-card"><div class="about-num">${m.categoryCount}<small>个</small></div><strong>主题分类</strong><span>每个项目只归入一个主分类</span></div>
      </div>
      <h3>${icon('layers', 15)} 数据从哪里来</h3>
      <p>项目清单由编辑精选，仓库的 Star、Fork、语言、开源协议、Topics 与更新时间来自 <strong>GitHub REST API</strong>，快照日期为 ${fmtDateCn(DATA_DATE)}。总星榜按当前 Star 总数排序，全量展示 ${m.repoCount} 个项目，不设固定 TOP 10 上限。</p>
      <p>日榜、周榜、月榜来自 <strong>GitHub Trending</strong> 页面中的 <code>stars today</code> / <code>stars this week</code> / <code>stars this month</code>。我们抓取了全语言页与 25 种语言页，按新增数去重排序。</p>
      <h3>${icon('flame', 15)} 日榜、周榜、月榜怎么算</h3>
      <ul class="about-list">
        <li>榜单展示<strong>所有已收录且命中对应趋势页</strong>的项目；某项目未出现在趋势页时，周期值显示“—”，不代表新增为 0。</li>
        <li>Trending 的日 / 周 / 月是自然时间窗口，并且只覆盖当时上榜的热门项目，不是全站所有仓库的精确增量统计。</li>
        <li>当前快照命中情况：天榜 ${m.trendCounts.daily} 个、周榜 ${m.trendCounts.weekly} 个、月榜 ${m.trendCounts.monthly} 个。</li>
      </ul>
      <h3>${icon('sparkles', 15)} 为什么是这些项目</h3>
      <p>核心精编 ${m.coreCount} 个项目兼顾总星榜头部与 ${m.categoryCount} 个分类的代表性；另有 ${m.trendExtraCount} 个“趋势新星”是快照时进入日 / 周 / 月榜前 40、但未在核心池中的项目。少量成人内容、软件破解激活、绕过订阅或平台规则、来源与用途不清晰的项目未被收录。分类为编辑判断，每个项目只归入一个主分类，方便排行榜统计。</p>
      <h3>${icon('book', 15)} 中文导读与使用建议</h3>
      <p>每个项目的中文简介、核心亮点、适合人群与上手提示，均由编辑基于仓库描述、README 与公开资料整理，属于导读而非官方翻译。项目功能、协议与安全实践可能随版本变化，正式采用前请以仓库最新文档为准。</p>
      <div class="about-callout"><strong>数据会过期：</strong>星标数和趋势榜每天都在变化。可在项目目录运行 <code>npm run refresh</code> 重新抓取数据（建议配置 <code>GITHUB_TOKEN</code> 提高 API 配额），或运行 <code>npm run build</code> 仅重新生成页面数据。</div>
      <div class="about-callout blue"><strong>独立声明：</strong>开源雷达是独立的开源项目整理与学习看板，与 GitHub 无隶属关系，也不代表被收录项目的官方立场。趋势数据为快照，可能与 GitHub 实时页面存在差异。</div>`;
  }
  function openAbout() {
    $('#aboutBody').innerHTML = aboutHTML();
    hydrateIcons($('#aboutBody'));
    $('#aboutOverlay').classList.add('open');
    syncBodyLock();
    setTimeout(() => { const btn = $('#aboutOverlay [data-close="about"]'); if (btn) btn.focus(); }, 60);
  }
  function closeAbout(restoreFocus = true) {
    const ov = $('#aboutOverlay');
    if (!ov.classList.contains('open')) return;
    ov.classList.remove('open');
    syncBodyLock();
    if (restoreFocus) { const trigger = $('.topbar [data-action="about"]'); if (trigger) trigger.focus(); }
  }

  /* ------------------------------------------------------------------ *
   * 移动端侧边栏
   * ------------------------------------------------------------------ */
  function openSidebar() {
    $('#sidebar').classList.add('open');
    $('#sidebarOverlay').classList.add('open');
    $('#menuBtn').setAttribute('aria-expanded', 'true');
  }
  function closeSidebar() {
    $('#sidebar').classList.remove('open');
    $('#sidebarOverlay').classList.remove('open');
    $('#menuBtn').setAttribute('aria-expanded', 'false');
  }

  /* ------------------------------------------------------------------ *
   * 事件
   * ------------------------------------------------------------------ */
  function bindEvents() {
    $('#menuBtn').addEventListener('click', () => {
      if ($('#sidebar').classList.contains('open')) closeSidebar(); else openSidebar();
    });
    $('#openSearchSide').addEventListener('click', openPalette);
    $('#openSearchTop').addEventListener('click', openPalette);

    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close]');
      if (closeBtn) {
        const which = closeBtn.dataset.close;
        if (which === 'palette') closePalette(true);
        else if (which === 'about') closeAbout(true);
        else if (which === 'drawer') closeDrawer(true);
        return;
      }
      const pItem = e.target.closest('.palette-item');
      if (pItem) { choosePaletteItem(Number(pItem.dataset.paletteIndex)); return; }

      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const action = actionEl.dataset.action;
        if (action === 'open') { openDrawer(actionEl.dataset.id); return; }
        if (action === 'stop') return; // 让链接按默认行为打开新标签
        if (action === 'toggle-fav') { e.preventDefault(); toggleFavorite(actionEl.dataset.id); return; }
        if (action === 'set-cat') { e.preventDefault(); navigate(state.view, actionEl.dataset.cat); return; }
        if (action === 'reset-cat') { e.preventDefault(); navigate(state.view, 'all'); return; }
        if (action === 'go-category') { e.preventDefault(); navigate('total', actionEl.dataset.cat); return; }
        if (action === 'go-view') { e.preventDefault(); navigate(actionEl.dataset.view); return; }
        if (action === 'set-layout') { e.preventDefault(); setLayout(actionEl.dataset.layout); return; }
        if (action === 'load-more') { e.preventDefault(); state.limit += stepForLayout(); renderBoardOnly(); return; }
        if (action === 'clear-favorites') {
          e.preventDefault();
          if (window.confirm('确定清空全部收藏吗？此操作不可撤销。')) {
            favorites.clear(); saveFavorites(); renderSidebar(); syncFavButtons(''); renderBoardOnly();
            showToast('已清空全部收藏', 'trash');
          }
          return;
        }
        if (action === 'about') { e.preventDefault(); openAbout(); return; }
      }

      if (e.target === $('#drawerOverlay')) closeDrawer(true);
      else if (e.target === $('#paletteOverlay')) closePalette(true);
      else if (e.target === $('#aboutOverlay')) closeAbout(true);
      else if (e.target === $('#sidebarOverlay')) closeSidebar();
    });

    document.addEventListener('change', (e) => {
      if (e.target && e.target.id === 'sortSelect') {
        state.sort = e.target.value;
        state.limit = stepForLayout();
        renderBoardOnly();
        const sel = $('#sortSelect'); if (sel) sel.focus();
      }
    });

    const paletteInput = $('#paletteInput');
    paletteInput.addEventListener('input', () => updatePalette(paletteInput.value));
    paletteInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setPaletteIndex(palette.index + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setPaletteIndex(palette.index - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); choosePaletteItem(palette.index); }
    });

    document.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'k') {
        e.preventDefault();
        if ($('#paletteOverlay').classList.contains('open')) { paletteInput.focus(); paletteInput.select(); }
        else openPalette();
        return;
      }
      if (e.key === 'Escape') {
        if ($('#paletteOverlay').classList.contains('open')) { e.preventDefault(); closePalette(true); }
        else if ($('#aboutOverlay').classList.contains('open')) { e.preventDefault(); closeAbout(true); }
        else if ($('#sidebar').classList.contains('open')) { e.preventDefault(); closeSidebar(); }
        else if ($('#drawer').classList.contains('open')) { e.preventDefault(); closeDrawer(true); }
        return;
      }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName || '');
      if (key === '/' && !typing && !$('#paletteOverlay').classList.contains('open') && !$('#aboutOverlay').classList.contains('open')) {
        e.preventDefault(); openPalette(); return;
      }
      if (e.key === 'Enter' && !typing) {
        const target = e.target.closest && e.target.closest('[data-action="open"], [data-action="go-category"]');
        if (target) { e.preventDefault(); target.click(); }
      }
    });

    window.addEventListener('hashchange', () => applyRoute(true));
    window.addEventListener('resize', () => { if (window.innerWidth > 1024 && $('#sidebar').classList.contains('open')) closeSidebar(); });
  }

  /* ------------------------------------------------------------------ *
   * 启动
   * ------------------------------------------------------------------ */
  function init() {
    hydrateIcons(document);
    if (!location.hash) {
      // file:// 下部分浏览器会禁止 replaceState 改写地址，失败时忽略即可（默认视图仍是总星榜）
      try { history.replaceState(null, '', '#/total'); } catch { /* ignore */ }
    }
    const route = parseHash();
    state.view = route.view;
    state.category = route.category;
    state.sort = defaultSort(state.view);
    state.limit = stepForLayout();
    renderAll();
    bindEvents();
    document.title = `${VIEW_META[state.view].crumb} · 开源雷达`;
  }
  init();
})();
