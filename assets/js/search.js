/* 搜索页：变动④ 粗粒度内容类型分流 + 真实义项探针（B站搜索建议限定检索，适配任意关键词）
   变动② 多维标记 · 变动③ 面包屑（回链检索上下文 / 进改进版播放页）+ 专注模式。
   实时检索B站全站，离线回退真实快照。 */
(function () {
  const { icon, fmt, esc, toast, crumb, reveal, avColor, param, D, coverImg, attachCard, dataBadge, trailNodes, trailRemove } = window.IA;
  const NET = window.IA_NET, CLS = window.IA_CLASSIFY;
  const keyword = (param('keyword') || '北国之春').trim();
  const PAGE = 30, STEP = 10;
  const pad = (n) => String(n).padStart(2, '0');
  const fb = (i) => `assets/img/search-cover-${pad((i % 42) + 1)}.jpg`;
  const state = {
    intent: '全部', source: 'data', tag: null, sort: '综合', dur: 'all', shown: PAGE, page: 1,
    focus: localStorage.getItem('ia-focus') === '1', banner: sessionStorage.getItem('ia-banner') !== 'off',
    mode: 'snap', items: [], suggest: [], probes: [], probeData: {},
    intents: [{ label: '全部', count: 0 }], numResults: 0, total: 0, exhausted: true, lastViewed: null, loading: false,
    qualified: CLS.qualifiedIntent(keyword)
  };
  const setURL = (qs) => { try { history.replaceState(null, '', qs); } catch (e) { /* file:// 下忽略 */ } };
  const minutes = (dur) => { const p = String(dur).split(':').map(Number); return p.length === 3 ? p[0] * 60 + p[1] + p[2] / 60 : p[0] + p[1] / 60; };
  const snapshot = D.live.searches || {};
  /* 探针标签计数 = 该限定检索已加载结果中属于该类型的条数（与标签内容同口径） */
  const probeCounts = () => { const m = {}; Object.keys(state.probeData).forEach((k) => { m[k] = state.probeData[k].items.filter((v) => v.type === k).length; }); return m; };

  /* ---- 数据加载：主结果 + 搜索建议 + 义项探针限定检索 ---- */
  async function load(append) {
    state.loading = true; renderLoading();
    if (!append) { state.items = []; state.page = 1; state.shown = PAGE; state.probeData = {}; state.suggest = []; }
    let usedLive = false;
    if (NET.canLive) {
      try {
        const r = await NET.searchLive(keyword, state.page);
        const items = CLS.tagAll(r.items);
        state.items = append ? state.items.concat(items) : items;
        state.numResults = r.numResults; state.total = r.numResults; state.mode = 'live'; usedLive = true;
        state.exhausted = state.items.length >= r.numResults || r.items.length === 0;
        if (!append) {
          try {
            state.suggest = await NET.suggestLive(keyword);
            if (!state.qualified) {
              state.probes = CLS.probeIntents(state.suggest, keyword).slice(0, 3);
              /* suggest 接口返回有波动：用快照中已验证的真实探针词兜底，保证多义分流稳定 */
              const rec = snapshot[keyword];
              if (rec && rec.probes) {
                Object.keys(rec.probes).forEach((cat) => {
                  if (state.probes.length < 3 && !state.probes.some((p) => p.cat === cat)) state.probes.push({ cat, term: rec.probes[cat].term });
                });
              }
              await Promise.all(state.probes.map(async (p) => {
                try {
                  const pr = await NET.searchLive(p.term, 1);
                  state.probeData[p.cat] = { term: p.term, total: pr.numResults, items: CLS.tagAll(pr.items) };
                } catch (e) { /* 单个探针失败不影响主流程 */ }
              }));
              state.probes = state.probes.filter((p) => state.probeData[p.cat]);
            }
          } catch (e) { state.suggest = []; state.probes = []; }
        }
      } catch (e) { usedLive = false; }
    }
    if (!usedLive) {
      const rec = snapshot[keyword] || {};
      const snap = CLS.tagAll((rec.items || []).map((v) => Object.assign({}, v)));
      state.items = append ? state.items.concat(snap) : snap;
      state.mode = 'snap'; state.numResults = state.items.length; state.total = rec.total || state.items.length; state.exhausted = true;
      if (!append) {
        state.suggest = rec.suggest || [];
        state.probeData = {};
        Object.keys(rec.probes || {}).forEach((k) => {
          state.probeData[k] = { term: rec.probes[k].term, total: rec.probes[k].total || 0, items: CLS.tagAll((rec.probes[k].items || []).map((v) => Object.assign({}, v))) };
        });
        state.probes = CLS.probeIntents(state.suggest, keyword).filter((p) => state.probeData[p.cat]);
        /* 离线同样以快照已验证探针词兜底 suggest 波动 */
        Object.keys(rec.probes || {}).forEach((cat) => {
          if (state.probeData[cat] && !state.probes.some((p) => p.cat === cat)) state.probes.push({ cat, term: rec.probes[cat].term });
        });
      }
    }
    const pc = probeCounts();
    state.probes = state.probes.filter((p) => pc[p.cat] > 0);
    state.intents = CLS.mergeProbes(CLS.buildIntents(state.items), state.probes, pc);
    if (state.qualified) {
      /* 检索词自带类型：只保留「全部 / 该类型」；全部=B站原始结果，不做分类筛选 */
      const n = state.items.filter((v) => v.type === state.qualified.cat).length;
      state.intents = [{ label: '全部', count: state.total }, { label: state.qualified.cat, count: n }];
      state.probes = [];
    } else {
      /* 「全部」计数=B站结果总数（与结果区"共约"一致）；其余标签=已加载结果中该口径条数 */
      state.intents[0].count = state.total;
    }
    state.probes = state.probes.filter((p) => state.intents.some((t) => t.label === p.cat && t.probe));
    if (!state.intents.some((x) => x.label === state.intent)) { state.intent = '全部'; state.source = 'data'; }
    else { const t = state.intents.find((x) => x.label === state.intent); state.source = t && t.probe ? state.intent : 'data'; }
    if (append) state.shown = state.items.length;
    state.loading = false;
    renderAll();
  }

  /* ---- intent tabs (变动④：粗粒度内容类型 + 延伸义项) ---- */
  const tabsEl = document.getElementById('intentTabs');
  function renderTabs() {
    tabsEl.innerHTML = state.intents.map((t) => {
      const color = t.label === '全部' ? '#fb7299' : CLS.colorFor(t.label);
      const tip = t.label === '全部' ? `B站原始检索结果 · 共约 ${fmt(t.count)} 个`
        : t.probe ? `延伸义项 · 限定检索「${t.probe}」· 已加载该类型 ${t.count} 个`
        : `已加载结果中该类型 ${t.count} 个 · 加载更多会累积`;
      return `<button class="intent-tab ${state.intent === t.label ? 'on' : ''}" data-type="${esc(t.label)}" role="tab" aria-selected="${state.intent === t.label}" title="${esc(tip)}" style="--cat:${color}"><span class="tab-dot"></span>${esc(t.label)}${t.probe ? icon('ext', 'tab-ext') : ''}<span class="cnt">${t.count}</span></button>`;
    }).join('');
    tabsEl.querySelectorAll('.intent-tab').forEach((b) => b.addEventListener('click', () => {
      state.intent = b.dataset.type; state.shown = PAGE;
      const t = state.intents.find((x) => x.label === state.intent);
      state.source = t && t.probe ? state.intent : 'data';
      setURL('?keyword=' + encodeURIComponent(keyword) + (state.intent === '全部' ? '' : '&intent=' + encodeURIComponent(state.intent)));
      renderTabs(); renderList(); renderCrumb(); renderBanner();
    }));
  }

  /* ---- banner（多义提示：数据分类 + 真实义项探针） ---- */
  const bannerEl = document.getElementById('polyBanner');
  function renderBanner() {
    if (state.qualified) {
      if (state.intent !== '全部' || !state.banner || state.tag) { bannerEl.style.display = 'none'; return; }
      bannerEl.style.display = 'flex';
      bannerEl.innerHTML = `${icon('info')}<span><b>已识别类型限定「${esc(state.qualified.cat)}」</b>：「全部」返回B站原始检索结果（不做分类筛选，符合该类型的内容前置，其余内容混排），「${esc(state.qualified.cat)}」仅显示该类型内容。计数口径：「全部」为B站结果总数，类型标签为已加载结果中该类型条数。</span>
        <button class="banner-close" aria-label="关闭提示">${icon('close')}</button>`;
      bannerEl.querySelector('.banner-close').addEventListener('click', () => { state.banner = false; sessionStorage.setItem('ia-banner', 'off'); renderBanner(); });
      return;
    }
    const poly = CLS.isPolysemous(state.intents, state.items.length, state.probes);
    if (!poly || state.intent !== '全部' || !state.banner || state.tag) { bannerEl.style.display = 'none'; return; }
    const cats = state.intents.filter((x) => x.label !== '全部').slice(0, 4).map((x) => x.label).join('、');
    const probeNote = state.probes.length ? `其中「${state.probes.map((p) => p.cat).join('、')}」为延伸义项，来自 B 站搜索建议的真实限定检索（当前综合结果中较少出现）。` : '结果已按 UP 主标签与分区自动归类。';
    bannerEl.style.display = 'flex';
    bannerEl.innerHTML = `${icon('info')}<span><b>「${esc(keyword)}」涵盖多种内容含义</b>：${cats}。${probeNote}点击上方类型标签即可分流。计数口径：「全部」为B站结果总数，其余标签为已加载结果中该口径条数（随加载更多累积）。</span>
      <button class="banner-close" aria-label="关闭提示">${icon('close')}</button>`;
    bannerEl.querySelector('.banner-close').addEventListener('click', () => { state.banner = false; sessionStorage.setItem('ia-banner', 'off'); renderBanner(); });
  }

  /* ---- toolbar ---- */
  const sortEl = document.getElementById('sortPills');
  sortEl.innerHTML = ['综合', '最多播放', '最新发布'].map((s) => `<button class="sort-pill ${state.sort === s ? 'on' : ''}" data-s="${s}">${s === '综合' ? '综合排序' : s}</button>`).join('');
  sortEl.querySelectorAll('.sort-pill').forEach((b) => b.addEventListener('click', () => {
    state.sort = b.dataset.s; state.shown = PAGE;
    sortEl.querySelectorAll('.sort-pill').forEach((x) => x.classList.toggle('on', x === b));
    renderList();
  }));
  const durEl = document.getElementById('durSelect');
  durEl.addEventListener('change', () => { state.dur = durEl.value; state.shown = PAGE; renderList(); });

  /* ---- metrics toggle (变动②，与首页/播放页共享偏好) ---- */
  const mt = document.getElementById('metricsToggle');
  const applyMetrics = () => document.body.classList.toggle('base-metrics', !mt.checked);
  mt.checked = localStorage.getItem('ia-metrics') !== 'base';
  applyMetrics();
  mt.addEventListener('change', () => {
    localStorage.setItem('ia-metrics', mt.checked ? 'multi' : 'base');
    applyMetrics();
    toast(mt.checked ? '已启用多维标记：点赞 + 收藏' : '已切回原版标记：仅播放 / 弹幕', mt.checked ? 'thumb' : 'info');
  });

  /* ---- list ---- */
  const listEl = document.getElementById('resultList');
  const moreWrap = document.getElementById('loadMoreWrap');
  function baseList() {
    if (state.source !== 'data') return ((state.probeData[state.source] || { items: [] }).items).filter((v) => v.type === state.source);
    return state.intent === '全部' ? [...state.items] : state.items.filter((v) => v.type === state.intent);
  }
  function filtered() {
    let list = baseList();
    if (state.tag) list = list.filter((v) => (v.tags || []).includes(state.tag));
    if (state.dur === 'short') list = list.filter((v) => minutes(v.dur) < 5);
    if (state.dur === 'mid') list = list.filter((v) => minutes(v.dur) >= 5 && minutes(v.dur) <= 20);
    if (state.dur === 'long') list = list.filter((v) => minutes(v.dur) > 20);
    if (state.sort === '最多播放') list.sort((a, b) => b.play - a.play);
    if (state.sort === '最新发布') list.sort((a, b) => (b.ts || 0) - a.ts);
    return list;
  }
  function rcard(v, i) {
    const a = document.createElement('a');
    a.className = 'rcard'; a.href = NET.localVideoURL(v.bvid, { keyword, intent: state.intent });
    const title = esc(v.title).replace(new RegExp('(' + esc(keyword).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark>$1</mark>');
    const tags = (v.tags || []).slice(0, 3);
    const descText = (v.desc || '').replace(/[-—\s·]/g, '') ? v.desc : (v.typename || '');
    a.innerHTML = `<div class="rcard-cover">
        ${coverImg(v, fb(i))}
        <span class="cover-type" style="background:${CLS.colorFor(v.type)}e0">${esc(v.type)}</span>
        <span class="cover-dur">${v.dur}</span>
      </div>
      <div class="rcard-body">
        <div class="rcard-title">${title}</div>
        ${descText ? `<p class="rcard-desc">${esc(descText)}</p>` : ''}
        ${tags.length ? `<div class="rcard-tags">${tags.map((t) => `<button class="tag-chip" data-tag="${esc(t)}">${icon('tag')}${esc(t)}</button>`).join('')}</div>` : ''}
        <div class="rcard-meta">
          <span class="up-avatar" style="background:${avColor(v.up)}">${esc((v.up || '?')[0])}</span>
          <span class="up-name">${esc(v.up)}</span><span>·</span><span>${NET.relDate(v.ts)}</span>
          <span class="rcard-metrics">
            <span class="metric play" title="播放量">${icon('play')}${fmt(v.play)}</span>
            <span class="metric like" title="点赞量">${icon('thumb')}${fmt(v.like)}</span>
            <span class="metric fav" title="收藏量">${icon('star')}${fmt(v.fav)}</span>
          </span>
        </div>
      </div>`;
    attachCard(a, a.querySelector('.rcard-cover'), v);
    a.addEventListener('click', (e) => {
      if (e.target.closest('.tag-chip') || e.target.closest('.wl-btn')) return;
      state.lastViewed = { bvid: v.bvid, title: v.title }; renderCrumb();
    });
    a.querySelectorAll('.tag-chip').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      state.tag = state.tag === b.dataset.tag ? null : b.dataset.tag; state.shown = PAGE;
      renderList(); renderCrumb(); renderRelated(); renderBanner();
      toast(state.tag ? '已按标签「' + state.tag + '」筛选' : '已取消标签筛选', 'tag');
    }));
    reveal(a, i);
    return a;
  }
  function renderLoading() {
    if (!state.loading) return;
    listEl.innerHTML = Array.from({ length: 4 }).map(() => `<div class="rcard skeleton"><div class="rcard-cover sk"></div><div class="rcard-body"><div class="sk-line w70"></div><div class="sk-line w90"></div><div class="sk-line w40"></div></div></div>`).join('');
    moreWrap.innerHTML = '';
  }
  function renderList() {
    if (state.loading) { renderLoading(); return; }
    const list = filtered();
    const shown = list.slice(0, state.shown);
    listEl.innerHTML = '';
    const probeTerm = state.source !== 'data' ? (state.probeData[state.source] || {}).term : null;
    const probeTotal = state.source !== 'data' ? (state.probeData[state.source] || {}).total : 0;
    document.getElementById('resultCount').textContent = probeTerm
      ? (state.mode === 'live'
        ? `限定检索「${probeTerm}」· 已加载该类型 ${list.length} 个 · B站共约 ${fmt(probeTotal || 0)} 个`
        : `限定检索「${probeTerm}」· 快照收录该类型 ${list.length} 个`)
      : (state.mode === 'live' ? `共约 ${fmt(state.numResults)} 个结果` : `离线快照 · 收录 ${state.items.length} 个（B站共约 ${fmt(state.total)} 个）`);
    document.getElementById('searchBadge').innerHTML = dataBadge(state.mode, D.live.capturedAt);
    if (!state.items.length && !probeTerm) { renderNoData(); return; }
    if (!shown.length) {
      listEl.innerHTML = `<div class="empty-state">
        <svg viewBox="0 0 120 96"><rect x="26" y="34" width="68" height="46" rx="8" fill="#f1f2f3"/><rect x="26" y="34" width="68" height="14" rx="7" fill="#e3e5e7"/><circle cx="86" cy="30" r="16" fill="none" stroke="#00aeec" stroke-width="5"/><path d="M97 42l12 12" stroke="#00aeec" stroke-width="6" stroke-linecap="round"/><path d="M44 62h32M44 70h20" stroke="#d8dadd" stroke-width="4" stroke-linecap="round"/></svg>
        <div class="empty-title">没有找到符合条件的结果</div>
        <div class="empty-desc">${probeTerm ? `限定检索「${esc(probeTerm)}」暂无符合筛选的结果，试试清除筛选或回到全部。` : '试试放宽时长筛选、清除标签，或切换其他内容类型'}</div>
        <button class="ghost-btn" id="clearFilter">${icon('refresh')}清除筛选条件</button></div>`;
      document.getElementById('clearFilter').addEventListener('click', () => {
        state.intent = '全部'; state.source = 'data'; state.tag = null; state.sort = '综合'; state.dur = 'all'; state.shown = PAGE;
        durEl.value = 'all';
        sortEl.querySelectorAll('.sort-pill').forEach((x, i) => x.classList.toggle('on', i === 0));
        renderTabs(); renderList(); renderCrumb(); renderBanner(); renderRelated();
        toast('已清除筛选条件', 'check');
      });
      moreWrap.innerHTML = '';
      return;
    }
    shown.forEach((v, i) => listEl.appendChild(rcard(v, i)));
    const liveMore = state.mode === 'live' && !state.exhausted && state.source === 'data';
    if (liveMore) {
      moreWrap.innerHTML = `<button class="load-more" id="loadMore">加载更多 · 实时检索B站下一页</button>`;
    } else if (state.shown < list.length) {
      moreWrap.innerHTML = `<button class="load-more" id="loadMore">加载更多（还有 ${list.length - state.shown} 个）</button>`;
    } else {
      moreWrap.innerHTML = `<span class="load-end">已加载全部 ${list.length} 个结果 · 换个类型标签看看别的含义</span>`;
    }
    const lm = document.getElementById('loadMore');
    if (lm) lm.addEventListener('click', async () => {
      if (liveMore) { lm.textContent = '正在检索B站…'; lm.disabled = true; state.page++; await load(true); }
      else { state.shown += STEP; renderList(); }
    });
  }
  function renderNoData() {
    const kws = Object.keys(snapshot);
    const offline = !NET.canLive;
    listEl.innerHTML = `<div class="empty-state">
      <svg viewBox="0 0 120 96"><rect x="26" y="34" width="68" height="46" rx="8" fill="#f1f2f3"/><circle cx="86" cy="30" r="16" fill="none" stroke="#fb7299" stroke-width="5"/><path d="M97 42l12 12" stroke="#fb7299" stroke-width="6" stroke-linecap="round"/></svg>
      <div class="empty-title">未检索到「${esc(keyword)}」的结果</div>
      <div class="empty-desc">${offline ? '当前为离线快照模式，仅收录示例关键词。运行 node server.js 启动本地服务后，可实时检索B站全站任意关键词。' : 'B站接口暂未返回结果，请稍后重试或更换关键词。'}</div>
      ${kws.length ? `<div class="empty-kws">${kws.map((k) => `<a class="ghost-btn" href="search.html?keyword=${encodeURIComponent(k)}">${icon('search')}${esc(k)}</a>`).join('')}</div>` : ''}</div>`;
    moreWrap.innerHTML = '';
  }

  /* ---- breadcrumb (变动③：回链检索上下文，末级进改进版播放页) ---- */
  const crumbEl = document.getElementById('crumbBar');
  function renderCrumb() {
    const nodes = [
      { label: '首页', href: 'index.html', icon: 'home' },
      { label: '搜索结果', href: 'search.html?keyword=' + encodeURIComponent(keyword) },
      { label: '“' + keyword + '”' }
    ];
    if (state.intent !== '全部') nodes.push({ label: state.intent });
    if (state.tag) nodes.push({ label: '#' + state.tag, icon: 'tag' });
    const trail = trailNodes((i) => { trailRemove(i); renderCrumb(); toast('已从观看轨迹关闭该页面', 'close'); });
    if (trail.length) nodes.push(...trail);
    else if (state.lastViewed) nodes.push({ label: state.lastViewed.title.slice(0, 18) + (state.lastViewed.title.length > 18 ? '…' : ''), href: NET.localVideoURL(state.lastViewed.bvid, { keyword, intent: state.intent }), icon: 'play', future: true, tip: '后续观看页面（已保留，可点击前往）' });
    crumb(crumbEl, nodes);
    const links = crumbEl.querySelectorAll('.crumb a');
    if (links[1]) links[1].addEventListener('click', (e) => {
      e.preventDefault(); state.intent = '全部'; state.source = 'data'; state.tag = null; state.shown = PAGE;
      setURL('?keyword=' + encodeURIComponent(keyword));
      renderTabs(); renderList(); renderCrumb(); renderBanner(); renderRelated();
    });
  }

  /* ---- focus mode (变动③b，与播放页共享同一偏好) ---- */
  const layout = document.getElementById('searchLayout');
  const focusToggle = document.getElementById('focusToggle');
  const fab = document.getElementById('focusFab');
  function applyFocus() {
    layout.classList.toggle('focus', state.focus);
    focusToggle.checked = state.focus;
    fab.classList.toggle('show', state.focus);
    document.getElementById('focusHint').textContent = state.focus
      ? '专注模式已开启：相关搜索已收起，结果区占满宽度。'
      : '开启后收起右侧相关搜索，减少情境导航对检索目标的干扰。';
  }
  focusToggle.addEventListener('change', () => {
    state.focus = focusToggle.checked;
    localStorage.setItem('ia-focus', state.focus ? '1' : '0');
    applyFocus(); toast(state.focus ? '专注模式：已收起相关搜索' : '已恢复相关搜索', 'eye');
  });
  fab.addEventListener('click', () => { state.focus = false; localStorage.setItem('ia-focus', '0'); applyFocus(); toast('已恢复相关搜索', 'eye'); });

  /* ---- related（UP主标签 + B站真实建议词） ---- */
  const relEl = document.getElementById('relatedList');
  function renderRelated() {
    const pool = state.source === 'data' ? state.items : baseList();
    const tags = CLS.topTags(pool, keyword, 8);
    document.getElementById('relatedHint').textContent = tags.length ? '来自 UP 主标签 · 点击按标签筛选结果' : '当前结果暂无可用标签';
    relEl.innerHTML = tags.map((t) => `<button class="related-item ${state.tag === t.tag ? 'on' : ''}" data-tag="${esc(t.tag)}">${icon('tag')}<span>${esc(t.tag)}</span><span class="go">${t.count}</span></button>`).join('');
    relEl.querySelectorAll('.related-item').forEach((b) => b.addEventListener('click', () => {
      state.tag = state.tag === b.dataset.tag ? null : b.dataset.tag; state.shown = PAGE;
      renderList(); renderCrumb(); renderRelated(); renderBanner();
      toast(state.tag ? '已按标签「' + state.tag + '」筛选' : '已取消标签筛选', 'tag');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
    const sug = state.suggest.filter((t) => t !== keyword).slice(0, 8);
    document.getElementById('suggestList').innerHTML = sug.length
      ? sug.map((t) => `<a class="related-item" href="search.html?keyword=${encodeURIComponent(t)}">${icon('search')}<span>${esc(t)}</span><span class="go">${icon('chevR')}</span></a>`).join('')
      : '<p class="side-hint">暂无建议词</p>';
  }

  function renderAll() { renderTabs(); renderBanner(); renderCrumb(); renderList(); renderRelated(); }
  document.getElementById('searchInput').value = keyword;
  const ip = param('intent'); if (ip) state.intent = ip;
  applyFocus(); renderAll(); load(false);
})();