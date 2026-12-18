/* UP主空间（站内延伸页）：播放页「空间」入口进入，面包屑累积空间节点（三页共享轨迹）。
   实时：card + space arc/search（经本地服务代理）；离线：按快照 UP 名收录作品兜底。
   作品点击回改进版播放页并携带检索上下文；页内保留「在B站打开空间」外链。 */
(function () {
  const { icon, fmt, esc, toast, crumb, reveal, avColor, param, D, coverImg, attachCard, dataBadge, trailRead } = window.IA;
  const NET = window.IA_NET;
  const mid = (param('mid') || '').trim();
  const kw = (param('keyword') || '').trim();
  const intent = (param('intent') || '').trim();
  const ctx = { keyword: kw || undefined, intent: intent || undefined };
  const pad = (n) => String(n).padStart(2, '0');
  const fb = (i) => `assets/img/home-cover-${pad((i % 30) + 1)}.jpg`;
  const state = { name: (param('name') || '').trim(), info: null, items: [], pn: 1, count: 0, fallback: '', mode: 'snap', trail: [], trailIdx: 0, hiddenCtx: new Set() };
  try { state.hiddenCtx = new Set(JSON.parse(sessionStorage.getItem('ia-crumb-hidden') || '[]')); } catch (e) { /* 忽略 */ }

  const snapPool = () => {
    const L = D.live, all = [...(L.popular || [])];
    Object.values(L.searches || {}).forEach((r) => {
      all.push(...(r.items || []));
      Object.values(r.probes || {}).forEach((p) => all.push(...(p.items || [])));
    });
    return all;
  };

  /* ---- 轨迹：空间作为节点进入共享 sessionStorage 链 ---- */
  function enterTrail() {
    let trail = trailRead();
    const nav = performance.getEntriesByType('navigation')[0];
    const lastHref = sessionStorage.getItem('ia-last-href') || '';
    const fromPage = /video\.html|space\.html/.test(lastHref) || (nav && nav.type === 'back_forward');
    const entry = { kind: 'space', mid, name: state.name, keyword: kw, intent };
    const at = trail.findIndex((x) => x.kind === 'space' && String(x.mid || '') === mid && (mid || x.name === state.name));
    let idx;
    if (at >= 0) { trail[at] = entry; idx = at; }
    else if (fromPage) { trail.push(entry); idx = trail.length - 1; }
    else { trail = [entry]; idx = 0; }
    if (trail.length > 8) { const cut = Math.min(trail.length - 8, idx); trail = trail.slice(cut); idx -= cut; }
    state.trail = trail; state.trailIdx = idx;
    saveTrail();
  }
  function saveTrail() {
    sessionStorage.setItem('ia-video-trail', JSON.stringify(state.trail));
    sessionStorage.setItem('ia-video-trail-idx', String(state.trailIdx));
  }
  function nodeURL(p) {
    return p.kind === 'space'
      ? NET.localSpaceURL(p.mid, p.name, { keyword: p.keyword || undefined, intent: p.intent || undefined })
      : NET.localVideoURL(p.bvid, { keyword: p.keyword || undefined, intent: p.intent || undefined });
  }
  function closeNode(i) {
    const t = state.trail;
    if (i === state.trailIdx) {
      t.splice(i, 1);
      const prev = t[i - 1] || t[t.length - 1];
      state.trail = t; state.trailIdx = Math.max(0, i - 1); saveTrail();
      location.href = prev ? nodeURL(prev) : (kw ? 'search.html?keyword=' + encodeURIComponent(kw) : 'index.html');
      return;
    }
    t.splice(i, 1);
    if (i < state.trailIdx) state.trailIdx--;
    saveTrail(); renderCrumb();
    toast('已从观看轨迹关闭该页面', 'close');
  }
  function hideCtx(key) {
    state.hiddenCtx.add(key);
    sessionStorage.setItem('ia-crumb-hidden', JSON.stringify([...state.hiddenCtx]));
    renderCrumb(); toast('已关闭该导航节点', 'close');
  }
  function renderCrumb() {
    const hid = state.hiddenCtx, nodes = [];
    if (!hid.has('home')) nodes.push({ label: '首页', href: 'index.html', icon: 'home', onClose: () => hideCtx('home') });
    if (kw) {
      const sHref = 'search.html?keyword=' + encodeURIComponent(kw);
      if (!hid.has('search')) nodes.push({ label: '搜索结果', href: sHref, onClose: () => hideCtx('search') });
      if (!hid.has('kw')) nodes.push({ label: '“' + kw + '”', href: sHref, onClose: () => hideCtx('kw') });
      if (intent && intent !== '全部' && !hid.has('intent')) nodes.push({ label: intent, href: sHref + '&intent=' + encodeURIComponent(intent), onClose: () => hideCtx('intent') });
    }
    state.trail.forEach((p, i) => {
      const cur = i === state.trailIdx, max = cur ? 24 : 12;
      const full = p.kind === 'space' ? 'UP主空间·' + (p.name || '') : p.title;
      const node = {
        label: full.slice(0, max) + (full.length > max ? '…' : ''),
        icon: p.kind === 'space' ? 'user' : 'play', onClose: () => closeNode(i), future: i > state.trailIdx,
        tip: cur ? '当前空间' : (i > state.trailIdx ? '后续观看页面（已保留，可点击前往或 × 关闭）' : '点击返回该页面')
      };
      if (!cur) node.href = nodeURL(p);
      nodes.push(node);
    });
    crumb(document.getElementById('crumbBar'), nodes);
  }

  /* ---- 渲染 ---- */
  function renderHead() {
    const info = state.info || { name: state.name || '未知UP主', face: '', sign: '', fans: 0, archives: state.count, likes: 0 };
    const real = mid ? 'https://space.bilibili.com/' + mid : 'https://www.bilibili.com/';
    document.getElementById('spaceHead').innerHTML = `
      <div class="space-face"><span class="up-avatar big" style="background:${avColor(info.name)}">${esc((info.name || '?')[0])}</span>${info.face ? `<img class="up-face" src="${esc(info.face)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : ''}</div>
      <div class="space-info">
        <b id="spaceName">${esc(info.name)}</b>
        <p class="space-sign">${esc(info.sign || (state.mode === 'live' ? '这位UP主很懒，什么都没写。' : '离线快照：仅收录该UP主在本站数据中出现的作品；运行 node server.js 查看完整空间。'))}</p>
        <div class="space-stats">
          <span>${icon('user')}粉丝 ${fmt(info.fans)}</span>
          <span>${icon('play')}作品 ${fmt(info.archives || state.count)}</span>
          <span>${icon('thumb')}获赞 ${fmt(info.likes)}</span>
        </div>
      </div>
      <a class="ghost-btn" href="${real}" target="_blank" rel="noopener">${icon('ext')}在B站打开空间</a>`;
  }
  function card(v, i) {
    const a = document.createElement('a');
    a.className = 'vcard'; a.href = NET.localVideoURL(v.bvid, ctx);
    a.innerHTML = `<div class="vcard-cover">
        ${coverImg(v, fb(i))}
        <div class="cover-shade"></div>
        <div class="cover-stats"><span>${icon('play')}${fmt(v.play)}</span><span>${icon('danmaku')}${fmt(v.danmaku)}</span></div>
        <span class="cover-dur">${v.dur}</span>
      </div>
      <div class="vcard-title">${esc(v.title)}</div>
      <div class="vcard-meta">${icon('user')}<span class="up-name">${esc(v.up)}</span><span>·</span><span>${NET.relDate(v.ts)}</span></div>`;
    attachCard(a, a.querySelector('.vcard-cover'), v);
    reveal(a, i);
    return a;
  }
  function renderGrid(append) {
    const grid = document.getElementById('spaceGrid');
    if (!append) grid.innerHTML = '';
    document.getElementById('spaceCount').textContent = state.mode !== 'live' ? `快照收录 ${state.items.length} 个作品`
      : (state.fallback ? `实时检索命中 ${state.items.length} 个作品（空间接口受风控，按UP名检索）` : `共 ${state.count} 个作品 · 已加载 ${state.items.length}`);
    document.getElementById('spaceMore').hidden = !(state.mode === 'live' && !state.fallback && state.items.length < state.count);
    if (!state.items.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <svg viewBox="0 0 120 96"><rect x="26" y="34" width="68" height="46" rx="8" fill="#f1f2f3"/><rect x="26" y="34" width="68" height="14" rx="7" fill="#e3e5e7"/><circle cx="86" cy="30" r="16" fill="none" stroke="#ff6699" stroke-width="5"/><path d="M97 42l12 12" stroke="#ff6699" stroke-width="6" stroke-linecap="round"/><path d="M44 62h32M44 70h20" stroke="#d8dadd" stroke-width="4" stroke-linecap="round"/></svg>
        <div class="empty-title">暂无该UP主的作品</div><div class="empty-desc">${NET.canLive ? '接口未返回作品，可在B站打开空间查看。' : '快照未收录该UP主；运行 node server.js 后实时查看。'}</div></div>`;
      return;
    }
    const from = append ? grid.children.length : 0;
    state.items.slice(from).forEach((v, i) => grid.appendChild(card(v, from + i)));
  }

  async function load() {
    if (!mid && !state.name) {
      document.getElementById('spaceHead').innerHTML = `<div class="empty-state" style="width:100%"><div class="empty-title">缺少UP主参数</div><div class="empty-desc">请从播放页的「空间」入口进入。</div><a class="ghost-btn" href="index.html">${icon('home')}返回首页</a></div>`;
      crumb(document.getElementById('crumbBar'), [{ label: '首页', href: 'index.html', icon: 'home' }, { label: 'UP主空间' }]);
      return;
    }
    if (NET.canLive && mid) {
      state.mode = 'live';
      document.getElementById('spaceBadge').innerHTML = dataBadge('live');
      try {
        const [info, works] = await Promise.all([NET.spaceLive(mid), NET.spaceVideosLive(mid, 1)]);
        state.info = info; state.name = info.name || state.name;
        state.items = works.items; state.count = works.count; state.fallback = works.fallback || ''; state.pn = 1;
      } catch (e) {
        state.mode = 'snap';
        document.getElementById('spaceBadge').innerHTML = dataBadge('snap', D.live.capturedAt);
        toast('空间接口暂不可用，已回退快照收录', 'info');
        loadSnap();
      }
    } else {
      state.mode = 'snap';
      document.getElementById('spaceBadge').innerHTML = dataBadge('snap', D.live.capturedAt);
      loadSnap();
    }
    enterTrail(); renderHead(); renderCrumb(); renderGrid(false);
  }
  function loadSnap() {
    const seen = new Set();
    state.items = snapPool().filter((v) => {
      const hit = (mid && String(v.mid || '') === mid) || (state.name && v.up === state.name);
      if (!hit || seen.has(v.bvid)) return false;
      seen.add(v.bvid); return true;
    });
    state.count = state.items.length;
    state.fallback = '';
    if (!state.name && state.items.length) state.name = state.items[0].up;
  }
  document.getElementById('spaceMore').addEventListener('click', async () => {
    const btn = document.getElementById('spaceMore');
    btn.disabled = true; btn.textContent = '加载中…';
    try {
      const works = await NET.spaceVideosLive(mid, state.pn + 1);
      state.pn++; state.items = state.items.concat(works.items); state.count = works.count || state.count;
      renderGrid(true);
    } catch (e) { toast('加载更多失败，稍后再试', 'info'); }
    btn.disabled = false; btn.textContent = '加载更多作品';
  });
  addEventListener('pageshow', (e) => { if (e.persisted && state.trail.length) { enterTrail(); renderCrumb(); } });
  load();
})();