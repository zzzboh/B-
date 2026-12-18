/* 改进版播放页（第三页）：延续面包屑 / 专注模式 / 多维数据标记 / 稍后再看等 IA 设计。
   播放器为站内自研 HTML5 播放器（服务端代理B站真实视频流）：进入自动播放、点击画面暂停/继续、
   站内清晰度/倍速/音量/弹幕/全屏控件；面包屑累积「视频→视频」观看轨迹，后退保留后续节点，每节点可 × 关闭。
   离线回退快照并优雅降级；页内保留「在B站打开」原页入口，站内链跳继续携带检索上下文。 */
(function () {
  const { icon, fmt, esc, toast, crumb, reveal, avColor, param, D, coverImg, attachCard, dataBadge, updateWLBadge } = window.IA;
  const NET = window.IA_NET, CLS = window.IA_CLASSIFY;
  const bvid = (param('bvid') || '').trim();
  const kw = (param('keyword') || '').trim();
  const intent = (param('intent') || '').trim();
  const ctx = { keyword: kw || undefined, intent: intent || undefined };
  const pad = (n) => String(n).padStart(2, '0');
  const fb = (i) => `assets/img/home-cover-${pad((i % 30) + 1)}.jpg`;
  /* 跨页播放进度：按 bvid 记忆，返回/重进自动续播，可一键从头 */
  const PROG_KEY = 'ia-progress';
  const progAll = () => { try { return JSON.parse(localStorage.getItem(PROG_KEY) || '{}'); } catch (e) { return {}; } };
  function progSave(t, d) {
    if (!(t > 3) || !(d > 0) || d - t < 5) return;
    const all = progAll();
    all[bvid] = { t: Math.floor(t), d: Math.floor(d), ts: Date.now() };
    const keys = Object.keys(all).sort((a, b) => all[b].ts - all[a].ts);
    keys.forEach((k, i) => { if (i >= 40 || Date.now() - all[k].ts > 30 * 86400000) delete all[k]; });
    localStorage.setItem(PROG_KEY, JSON.stringify(all));
  }
  const progClear = () => { const all = progAll(); delete all[bvid]; localStorage.setItem(PROG_KEY, JSON.stringify(all)); };
  /* 音量偏好：同B站播放器设置语义——记住用户调过的音量（跨视频/跨页），取消静音恢复非零值；
     浏览器读不到系统音量，首次给温和默认，最终响度仍由系统音量决定 */
  const VOL_KEY = 'ia-volume';
  const volInit = () => { const s = parseFloat(localStorage.getItem(VOL_KEY)); return Number.isFinite(s) ? Math.min(1, Math.max(0, s)) : 0.5; };
  const state = {
    v: null, tags: [], related: [], replies: null, commentCount: 0, mode: 'snap',
    focus: localStorage.getItem('ia-focus') === '1', multi: localStorage.getItem('ia-metrics') !== 'base',
    descOpen: false, react: {}, trail: [], trailIdx: 0, hiddenCtx: new Set(),
    dmOn: localStorage.getItem('ia-dm') !== '0',
    qn: +localStorage.getItem('ia-qn') || 64,
    speed: +localStorage.getItem('ia-speed') || 1
  };
  try { state.react = JSON.parse(localStorage.getItem('ia-video-react') || '{}'); } catch (e) { state.react = {}; }
  try { state.hiddenCtx = new Set(JSON.parse(sessionStorage.getItem('ia-crumb-hidden') || '[]')); } catch (e) { /* 忽略 */ }
  const pool = () => {
    const L = D.live, all = [...(L.popular || [])];
    Object.values(L.searches || {}).forEach((r) => {
      all.push(...(r.items || []));
      Object.values(r.probes || {}).forEach((p) => all.push(...(p.items || [])));
    });
    return all;
  };
  const fullDate = (ts) => { const d = new Date((ts || 0) * 1000); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  /* ---- 数据 ---- */
  async function load() {
    if (!bvid) { renderMissing('缺少 BV 号参数'); return; }
    let live = false;
    if (NET.canLive) {
      try {
        const v = await NET.viewLive(bvid);
        state.v = v; state.mode = 'live'; live = true;
        const [tags, related, replies] = await Promise.all([
          NET.tagsLive(bvid).catch(() => []),
          NET.relatedLive(bvid).catch(() => []),
          NET.replyLive(bvid).catch(() => null)
        ]);
        state.tags = tags; state.related = related.slice(0, 8);
        state.replies = replies && replies.replies ? replies.replies : null;
        state.commentCount = replies ? replies.count : 0;
      } catch (e) { live = false; }
    }
    if (!live) {
      const hit = pool().find((x) => x.bvid === bvid);
      if (!hit) { renderMissing(NET.canLive ? 'B站接口未返回该视频信息' : '离线快照未收录该视频'); return; }
      state.v = Object.assign({}, hit); state.mode = 'snap';
      state.tags = hit.tags || [];
      const mine = CLS.classify(hit);
      const scored = pool().filter((x) => x.bvid !== bvid).map((x) => {
        let s = 0;
        if (x.typename === hit.typename) s += 2;
        if (CLS.classify(x) === mine) s += 1;
        s += (x.tags || []).filter((t) => (hit.tags || []).includes(t)).length;
        return { x, s };
      }).sort((a, b) => b.s - a.s);
      state.related = scored.slice(0, 8).map((o) => o.x);
      state.replies = null; state.commentCount = 0;
    }
    state.v.type = CLS.classify(state.v);
    updateTrail();
    render();
    initPlayer();
  }

  function renderMissing(msg) {
    document.getElementById('videoTitle').textContent = '无法播放该视频';
    document.getElementById('playerWrap').innerHTML = `<div class="player-offline"><div class="po-mask"><p>${esc(msg)}</p><a class="primary-btn" href="index.html">${icon('home')}返回首页</a></div></div>`;
    document.getElementById('pcBar').hidden = true;
    document.getElementById('videoMeta').innerHTML = '';
    document.getElementById('dmSendBar').innerHTML = '';
    document.getElementById('videoActions').innerHTML = '';
    document.getElementById('videoTags').innerHTML = '';
    document.getElementById('videoDesc').innerHTML = '';
    document.getElementById('commentList').innerHTML = '';
    document.getElementById('rvList').innerHTML = '';
    document.getElementById('upCard').innerHTML = '';
    crumb(document.getElementById('crumbBar'), [{ label: '首页', href: 'index.html', icon: 'home' }, { label: '播放页' }]);
  }

  /* ---- 观看轨迹（sessionStorage）：视频→视频累积；后退/回跳不截断，保留后续节点，
     仅移动「当前位置」；每个节点可通过 × 手动关闭 ---- */
  function updateTrail() {
    let trail = [];
    try { trail = JSON.parse(sessionStorage.getItem('ia-video-trail') || '[]'); } catch (e) { trail = []; }
    const nav = performance.getEntriesByType('navigation')[0];
    const lastHref = sessionStorage.getItem('ia-last-href') || '';
    const fromVideo = /video\.html|space\.html/.test(lastHref) || (nav && nav.type === 'back_forward');
    const entry = { bvid, title: state.v.title, keyword: kw, intent };
    const at = trail.findIndex((x) => x.bvid === bvid);
    let idx;
    if (at >= 0) { trail[at] = entry; idx = at; }
    else if (fromVideo) { trail.push(entry); idx = trail.length - 1; }
    else { trail = [entry]; idx = 0; }
    if (trail.length > 8) { const cut = Math.min(trail.length - 8, idx); trail = trail.slice(cut); idx -= cut; }
    state.trail = trail; state.trailIdx = idx;
    saveTrail();
  }
  function saveTrail() {
    sessionStorage.setItem('ia-video-trail', JSON.stringify(state.trail));
    sessionStorage.setItem('ia-video-trail-idx', String(state.trailIdx));
  }
  function closeTrailNode(i) {
    const t = state.trail;
    if (i === state.trailIdx) {
      t.splice(i, 1);
      const prev = t[i - 1] || t[t.length - 1];
      state.trail = t; state.trailIdx = Math.max(0, i - 1); saveTrail();
      location.href = prev
        ? (prev.kind === 'space'
          ? NET.localSpaceURL(prev.mid, prev.name, { keyword: prev.keyword || undefined, intent: prev.intent || undefined })
          : NET.localVideoURL(prev.bvid, { keyword: prev.keyword || undefined, intent: prev.intent || undefined }))
        : (kw ? 'search.html?keyword=' + encodeURIComponent(kw) : 'index.html');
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

  /* ---- 渲染 ---- */
  function render() {
    const v = state.v;
    document.title = v.title + ' · 哔哩哔哩改进版';
    document.getElementById('videoBadge').innerHTML = dataBadge(state.mode, D.live.capturedAt);
    renderWlBtn();
    const share = document.getElementById('shareBtn');
    share.innerHTML = icon('upload') + '分享';
    share.onclick = async () => {
      const url = NET.videoURL(v.bvid);
      try { await navigator.clipboard.writeText(url); toast('链接已复制：' + url, 'check'); }
      catch (e) { toast('复制失败，请手动复制：' + url, 'info'); }
    };
    const out = document.getElementById('outBtn');
    out.href = NET.videoURL(v.bvid); out.innerHTML = icon('ext') + '在B站打开';

    document.getElementById('videoTitle').textContent = v.title;
    renderMeta();
    renderDmBar();
    renderActions();
    document.getElementById('videoTags').innerHTML =
      `<span class="cover-type static" style="background:${CLS.colorFor(v.type)}e0">${esc(v.type)}</span>` +
      state.tags.slice(0, 10).map((t) => `<a class="tag-chip" href="search.html?keyword=${encodeURIComponent(t)}">${icon('tag')}${esc(t)}</a>`).join('');
    renderDesc();
    renderComments();
    renderUp();
    renderRelated();
    renderCrumb();
    applyFocus(); applyMetrics();
  }

  function renderDesc() {
    const desc = state.v.desc || '';
    const long = desc.length > 120;
    document.getElementById('videoDesc').innerHTML = desc
      ? `<p class="${long && !state.descOpen ? 'clamp' : ''}">${esc(desc)}</p>${long ? `<button class="desc-toggle" id="descToggle">${state.descOpen ? '收起' : '展开更多'}</button>` : ''}`
      : '<p class="desc-empty">该视频暂无简介</p>';
    const dt = document.getElementById('descToggle');
    if (dt) dt.addEventListener('click', () => { state.descOpen = !state.descOpen; renderDesc(); });
  }

  function renderWlBtn() {
    const b = document.getElementById('wlBtn');
    const on = NET.wl.has(bvid);
    b.innerHTML = icon('clock') + (on ? '已加入稍后再看' : '稍后再看');
    b.classList.toggle('on', on);
    b.onclick = () => {
      const added = NET.wl.toggle({ bvid, title: state.v.title, pic: state.v.pic, up: state.v.up });
      toast(added ? '已加入稍后再看' : '已从稍后再看移除', 'clock');
      updateWLBadge(); renderWlBtn();
    };
  }

  function renderMeta() {
    const v = state.v;
    document.getElementById('videoMeta').innerHTML = `
      <span class="vm-base">${icon('play')}${fmt(v.play)} 播放</span>
      <span class="vm-base">${icon('danmaku')}${fmt(v.danmaku)} 弹幕</span>
      <span class="vm-base">${fullDate(v.ts)}</span>
      <span class="head-spacer"></span>
      <label class="switch-wrap" title="变动②：关闭后相关推荐卡片回到原版仅播放量标记"><input type="checkbox" id="metricsToggle"><span class="switch"></span>多维数据标记</label>`;
    document.getElementById('metricsToggle').checked = state.multi;
    document.getElementById('metricsToggle').addEventListener('change', (e) => {
      state.multi = e.target.checked;
      localStorage.setItem('ia-metrics', state.multi ? 'multi' : 'base');
      applyMetrics(); toast(state.multi ? '多维数据标记：相关推荐展示点赞/收藏' : '已切回原版标记（相关推荐仅播放量）', 'check');
    });
  }

  /* B站同款三连动作行：点赞 / 投币 / 收藏 / 转发 + 稿件举报 / 记笔记 */
  function renderActions() {
    const v = state.v, r = state.react[bvid] || {};
    const likeN = (v.like || 0) + (r.like ? 1 : 0), coinN = (v.coin || 0) + (r.coin ? 1 : 0), favN = (v.fav || 0) + (r.fav ? 1 : 0);
    document.getElementById('videoActions').innerHTML = `
      <button class="va-btn like ${r.like ? 'on' : ''}" id="likeBtn" title="点赞（演示标记，登录B站后同步）">${icon('thumb')}点赞 ${fmt(likeN)}</button>
      <button class="va-btn coin ${r.coin ? 'on' : ''}" id="coinBtn" title="投币（演示标记，登录B站后同步）">${icon('fire')}投币 ${fmt(coinN)}</button>
      <button class="va-btn fav ${r.fav ? 'on' : ''}" id="favBtn" title="收藏（演示标记，登录B站后同步）">${icon('star')}收藏 ${fmt(favN)}</button>
      <button class="va-btn share" id="shareActBtn" title="转发：复制该视频B站链接">${icon('upload')}转发 ${fmt(v.share || 0)}</button>
      <span class="va-utils">
        <button class="va-util" id="reportBtn">${icon('flag')}稿件举报</button>
        <button class="va-util" id="noteBtn">${icon('edit')}记笔记</button>
      </span>`;
    const react = (key, onMsg) => {
      const cur = state.react[bvid] || {};
      cur[key] = !cur[key];
      state.react[bvid] = cur;
      localStorage.setItem('ia-video-react', JSON.stringify(state.react));
      toast(cur[key] ? onMsg : '已取消标记', key === 'fav' ? 'star' : key === 'coin' ? 'fire' : 'thumb');
      renderActions();
    };
    document.getElementById('likeBtn').addEventListener('click', () => react('like', '已点赞（演示标记）'));
    document.getElementById('coinBtn').addEventListener('click', () => react('coin', '已投币（演示标记）'));
    document.getElementById('favBtn').addEventListener('click', () => react('fav', '已收藏（演示标记）'));
    document.getElementById('shareActBtn').addEventListener('click', async () => {
      const url = NET.videoURL(v.bvid);
      try { await navigator.clipboard.writeText(url); toast('链接已复制：' + url, 'check'); }
      catch (e) { toast('复制失败，请手动复制：' + url, 'info'); }
    });
    document.getElementById('reportBtn').addEventListener('click', () => toast('举报已受理（演示）：可在B站原页选择具体举报原因', 'flag'));
    document.getElementById('noteBtn').addEventListener('click', () => toast('笔记功能演示：B站支持边看边记时间点笔记', 'edit'));
  }

  /* B站同款弹幕发送条：在看人数 + 弹幕开关 + 输入 + 弹幕礼仪 + 发送（本地演示投放） */
  function renderDmBar() {
    const v = state.v;
    document.getElementById('dmSendBar').innerHTML = `
      <button class="dm-toggle${state.dmOn ? ' on' : ''}" id="dmBarToggle" title="弹幕开关">${icon('danmaku')}</button>
      <span class="dm-watch" id="dmWatch">${fmt(v.danmaku)} 条弹幕</span>
      <input class="dm-input" id="dmInput" maxlength="30" placeholder="发个友善的弹幕见证当下" aria-label="发送弹幕">
      <button class="dm-rule" id="dmRule">弹幕礼仪${icon('chevR')}</button>
      <button class="dm-send" id="dmSend">发送</button>`;
    document.getElementById('dmBarToggle').addEventListener('click', () => {
      state.dmOn = !state.dmOn;
      localStorage.setItem('ia-dm', state.dmOn ? '1' : '0');
      document.getElementById('dmBarToggle').classList.toggle('on', state.dmOn);
      const pb = document.getElementById('pcDm'); if (pb) pb.classList.toggle('on', state.dmOn);
      if (P.layer) P.layer.classList.toggle('off', !state.dmOn);
      if (state.dmOn && P.video) resetDm(P.video.currentTime);
      toast(state.dmOn ? '弹幕已开启' : '弹幕已关闭', 'danmaku');
    });
    document.getElementById('dmRule').addEventListener('click', () => toast('弹幕礼仪：不剧透、不刷屏、不人身攻击，尊重UP主与其他观众', 'info'));
    const send = () => {
      const ip = document.getElementById('dmInput'), text = ip.value.trim();
      if (!text) { toast('先输入弹幕内容再发送', 'info'); return; }
      if (!document.getElementById('iaVideo')) { toast('当前无站内播放器（离线/降级），运行 node server.js 后可发送演示弹幕', 'info'); return; }
      if (!state.dmOn) document.getElementById('dmBarToggle').click();
      addDm({ t: P.video.currentTime, mode: 1, size: 25, color: '#ffffff', text });
      ip.value = '';
      toast('弹幕已发送（本地演示，未上传B站）', 'danmaku');
    };
    document.getElementById('dmSend').addEventListener('click', send);
    document.getElementById('dmInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
    if (NET.canLive) NET.onlineLive(bvid).then((o) => {
      const w = document.getElementById('dmWatch');
      if (w && o && o.show) w.textContent = o.show;
    }).catch(() => { /* 保留弹幕数兜底 */ });
  }
  function applyMetrics() { document.body.classList.toggle('base-metrics', !state.multi); }

  function renderComments() {
    const el = document.getElementById('commentList');
    document.getElementById('commentCount').textContent = state.commentCount ? `· ${fmt(state.commentCount)}` : '';
    if (state.replies && state.replies.length) {
      el.innerHTML = state.replies.map((c) => `<div class="comment-item">
        <span class="up-avatar" style="background:${avColor(c.name)}">${esc((c.name || '?')[0])}</span>
        <div class="comment-body"><div class="comment-head"><b>${esc(c.name)}</b><span>${NET.relDate(c.ctime)}</span></div>
        <p>${esc(c.content)}</p><span class="comment-like">${icon('thumb')}${fmt(c.like)}</span></div></div>`).join('');
    } else {
      el.innerHTML = `<p class="side-hint">${NET.canLive ? '暂无热评或接口未返回。' : '评论需实时连接B站：运行 node server.js 后此处展示真实热评。'}</p>`;
    }
  }

  function renderUp() {
    const v = state.v;
    const spaceLocal = v.mid ? NET.localSpaceURL(v.mid, v.up, ctx)
      : (!NET.canLive && v.up ? 'space.html?name=' + encodeURIComponent(v.up) + (kw ? '&keyword=' + encodeURIComponent(kw) : '') : '');
    const spaceReal = v.mid ? 'https://space.bilibili.com/' + v.mid : NET.videoURL(v.bvid);
    document.getElementById('upCard').innerHTML = `
      <div class="up-face-wrap"><span class="up-avatar big" style="background:${avColor(v.up)}">${esc((v.up || '?')[0])}</span>${v.face ? `<img class="up-face" src="${esc(v.face)}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : ''}</div>
      <div class="up-info"><b>${esc(v.up || '未知UP主')}</b><span>UP主 · ${esc(v.typename || '')}</span></div>
      ${spaceLocal ? `<a class="ghost-btn" href="${spaceLocal}" title="站内UP主空间（纳入面包屑轨迹）">${icon('user')}空间</a>` : ''}
      <a class="ghost-btn" href="${spaceReal}" target="_blank" rel="noopener" title="在B站打开空间">${icon('ext')}</a>`;
  }

  function renderRelated() {
    const el = document.getElementById('rvList');
    el.innerHTML = '';
    state.related.forEach((x, i) => {
      const a = document.createElement('a');
      a.className = 'rv-item'; a.href = NET.localVideoURL(x.bvid, ctx);
      a.innerHTML = `<div class="rv-cover">${coverImg(x, fb(i))}<span class="cover-dur">${x.dur}</span></div>
        <div class="rv-info"><div class="rv-title">${esc(x.title)}</div>
        <div class="rv-up">${icon('user')}${esc(x.up || '')}</div>
        <div class="rv-metrics"><span class="metric play">${icon('play')}${fmt(x.play)}</span><span class="metric like">${icon('thumb')}${fmt(x.like)}</span><span class="metric fav">${icon('star')}${fmt(x.fav)}</span></div></div>`;
      attachCard(a, a.querySelector('.rv-cover'), x);
      reveal(a, i);
      el.appendChild(a);
    });
    if (!state.related.length) el.innerHTML = '<p class="side-hint">暂无相关推荐</p>';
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
        icon: p.kind === 'space' ? 'user' : 'play', onClose: () => closeTrailNode(i), future: i > state.trailIdx,
        tip: cur ? '当前播放' : (i > state.trailIdx ? '后续观看页面（已保留，可点击前往或 × 关闭）' : (p.kind === 'space' ? '点击返回该UP主空间' : '点击返回该视频'))
      };
      if (!cur) node.href = p.kind === 'space'
        ? NET.localSpaceURL(p.mid, p.name, { keyword: p.keyword || undefined, intent: p.intent || undefined })
        : NET.localVideoURL(p.bvid, { keyword: p.keyword || undefined, intent: p.intent || undefined });
      nodes.push(node);
    });
    crumb(document.getElementById('crumbBar'), nodes);
  }

  /* ---- 站内自研播放器：自动播放 / 点击画面暂停 / 清晰度 / 倍速 / 弹幕 / 全屏 ---- */
  const P = { video: null, wrap: null, layer: null, dm: [], dmIdx: 0, lanes: [], scrub: false, resume: null, resumeSrc: null, lastProg: 0, lastVol: 0, cid: 0, dmLoaded: false };
  const tFmt = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`;
  };

  function initPlayer() {
    const v = state.v, wrap = document.getElementById('playerWrap'), bar = document.getElementById('pcBar');
    P.wrap = wrap;
    if (!NET.canLive) {
      wrap.innerHTML = `<div class="player-offline">${coverImg(v, fb(0))}<div class="po-mask"><p>离线快照模式不含视频流 · 联网后可站内播放或跳转B站</p><a class="primary-btn" href="${NET.videoURL(v.bvid)}" target="_blank" rel="noopener">${icon('ext')}在B站播放</a></div></div>`;
      bar.hidden = true;
      return;
    }
    wrap.innerHTML = `
      <video id="iaVideo" playsinline preload="auto" poster="${esc(v.pic)}" referrerpolicy="no-referrer"></video>
      <div class="dm-layer${state.dmOn ? '' : ' off'}" id="dmLayer" aria-hidden="true"></div>
      <div class="player-loading" id="pcLoading"><span class="pc-spin"></span></div>
      <button class="player-bigplay" id="pcBig" hidden aria-label="播放">${icon('play')}</button>`;
    bar.hidden = false;
    bar.innerHTML = `
      <button class="pc-btn" id="pcPlay" title="播放/暂停（空格）">${icon('play')}</button>
      <span class="pc-time" id="pcTime">00:00 / ${v.dur || '00:00'}</span>
      <input type="range" class="pc-range pc-seek" id="pcSeek" min="0" max="1000" value="0" step="1" aria-label="播放进度">
      <button class="pc-btn" id="pcMute" title="静音（M）">${icon('volume')}</button>
      <input type="range" class="pc-range pc-vol" id="pcVol" min="0" max="100" value="50" aria-label="音量">
      <button class="pc-btn pc-restart" id="pcRestart" hidden title="从头播放">${icon('refresh')}<span>从头</span></button>
      <label class="pc-field">清晰度<select class="pc-select" id="pcQuality" aria-label="清晰度"></select></label>
      <label class="pc-field">倍速<select class="pc-select" id="pcSpeed" aria-label="倍速">
        <option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1">1.0×</option>
        <option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2.0×</option>
      </select></label>
      <button class="pc-btn pc-dm${state.dmOn ? ' on' : ''}" id="pcDm" title="弹幕开关">${icon('danmaku')}<span class="pc-dm-txt">弹幕</span></button>
      <button class="pc-btn" id="pcFull" title="全屏（F）">${icon('full')}</button>`;

    const video = document.getElementById('iaVideo');
    P.video = video; P.layer = document.getElementById('dmLayer');
    const $ = (id) => document.getElementById(id);
    const playBtn = $('pcPlay'), big = $('pcBig'), loading = $('pcLoading'), seek = $('pcSeek'),
      timeEl = $('pcTime'), muteBtn = $('pcMute'), vol = $('pcVol'), qSel = $('pcQuality'),
      sSel = $('pcSpeed'), dmBtn = $('pcDm'), fullBtn = $('pcFull'), restartBtn = $('pcRestart');
    sSel.value = String(state.speed); video.playbackRate = state.speed;
    video.volume = volInit(); P.lastVol = video.volume || 0.5;
    vol.value = String(Math.round(video.volume * 100));
    const savedProg = progAll()[bvid];
    if (savedProg && savedProg.t > 5) { P.resume = { t: savedProg.t, play: true }; P.resumeSrc = 'prog'; }

    const syncPlay = () => { playBtn.innerHTML = icon(video.paused ? 'play' : 'pause'); playBtn.title = video.paused ? '播放（空格）' : '暂停（空格）'; };
    const syncVol = () => { const off = video.muted || video.volume === 0; muteBtn.innerHTML = icon(off ? 'mute' : 'volume'); muteBtn.classList.toggle('muted', off); };
    const flash = (ic) => { const f = document.createElement('div'); f.className = 'player-flash'; f.innerHTML = icon(ic); wrap.appendChild(f); setTimeout(() => f.remove(), 520); };
    const toggle = () => { if (video.paused) video.play().catch(() => { big.hidden = false; }); else video.pause(); };

    video.addEventListener('play', () => { syncPlay(); big.hidden = true; flash('play'); });
    video.addEventListener('pause', () => { syncPlay(); flash('pause'); });
    video.addEventListener('waiting', () => loading.classList.add('show'));
    video.addEventListener('playing', () => loading.classList.remove('show'));
    video.addEventListener('canplay', () => loading.classList.remove('show'));
    video.addEventListener('loadedmetadata', () => {
      seek.max = String(Math.floor((video.duration || 0) * 1000) || 1000);
      timeEl.textContent = `${tFmt(video.currentTime)} / ${tFmt(video.duration)}`;
      if (P.resume) {
        const src = P.resumeSrc, t = P.resume.t;
        try { video.currentTime = t; } catch (e) { /* 流尚未就绪 */ }
        if (P.resume.play) video.play().catch(() => {});
        if (src === 'prog') { toast('已续播上次进度 ' + tFmt(t), 'clock'); restartBtn.hidden = false; }
        P.resume = null; P.resumeSrc = null;
      }
    });
    video.addEventListener('timeupdate', () => {
      if (!P.scrub) seek.value = String(Math.floor(video.currentTime * 1000));
      timeEl.textContent = `${tFmt(video.currentTime)} / ${tFmt(video.duration)}`;
      spawnDm(video.currentTime);
      if (Date.now() - P.lastProg > 2000) { P.lastProg = Date.now(); progSave(video.currentTime, video.duration); }
    });
    video.addEventListener('ended', () => { syncPlay(); progClear(); restartBtn.hidden = true; });
    video.addEventListener('error', () => { if (video.getAttribute('src')) showFallback('视频流加载失败（可能触发B站风控或网络波动）'); });
    video.addEventListener('click', toggle);
    big.addEventListener('click', () => video.play().catch(() => {}));
    playBtn.addEventListener('click', toggle);
    restartBtn.addEventListener('click', () => {
      video.currentTime = 0; progClear(); restartBtn.hidden = true; resetDm(0);
      toast('已从头播放', 'refresh');
    });
    seek.addEventListener('input', () => { P.scrub = true; timeEl.textContent = `${tFmt(seek.value / 1000)} / ${tFmt(video.duration)}`; });
    seek.addEventListener('change', () => { video.currentTime = seek.value / 1000; P.scrub = false; resetDm(video.currentTime); });
    muteBtn.addEventListener('click', () => {
      video.muted = !video.muted;
      if (!video.muted && video.volume === 0) { video.volume = P.lastVol || volInit() || 0.5; vol.value = String(Math.round(video.volume * 100)); }
      syncVol();
    });
    vol.addEventListener('input', () => { video.volume = vol.value / 100; video.muted = video.volume === 0; syncVol(); });
    video.addEventListener('volumechange', () => {
      syncVol();
      if (video.volume > 0) P.lastVol = video.volume;
      localStorage.setItem(VOL_KEY, String(video.volume));
    });
    qSel.addEventListener('change', () => {
      const q = +qSel.value;
      if (q === P.qn) return;
      P.resume = { t: video.currentTime, play: !video.paused }; P.resumeSrc = 'quality';
      localStorage.setItem('ia-qn', String(q));
      loadStream(q);
      toast('清晰度切换中…', 'bolt');
    });
    sSel.addEventListener('change', () => {
      state.speed = +sSel.value; video.playbackRate = state.speed;
      localStorage.setItem('ia-speed', String(state.speed));
      toast(`倍速已切换为 ${state.speed}×`, 'bolt');
    });
    dmBtn.addEventListener('click', () => {
      state.dmOn = !state.dmOn;
      localStorage.setItem('ia-dm', state.dmOn ? '1' : '0');
      dmBtn.classList.toggle('on', state.dmOn);
      const bt = document.getElementById('dmBarToggle'); if (bt) bt.classList.toggle('on', state.dmOn);
      P.layer.classList.toggle('off', !state.dmOn);
      if (state.dmOn) resetDm(video.currentTime);
      toast(state.dmOn ? '弹幕已开启' : '弹幕已关闭', 'danmaku');
    });
    fullBtn.addEventListener('click', () => {
      const card = wrap.closest('.player-card');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else card.requestFullscreen().catch(() => {});
    });
    wrap.tabIndex = 0;
    wrap.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowRight') video.currentTime = Math.min(video.duration || 0, video.currentTime + 5);
      else if (e.key === 'ArrowLeft') video.currentTime = Math.max(0, video.currentTime - 5);
      else if (e.key === 'ArrowUp') { e.preventDefault(); video.muted = false; video.volume = Math.min(1, video.volume + 0.1); vol.value = String(video.volume * 100); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); video.volume = Math.max(0, video.volume - 0.1); vol.value = String(video.volume * 100); }
      else if (e.key === 'f') fullBtn.click();
      else if (e.key === 'm') muteBtn.click();
    });
    syncPlay(); syncVol();
    loadStream(state.qn, true);
  }

  async function loadStream(qn, first) {
    const video = P.video;
    try {
      const d = await NET.playurlLive(bvid, qn);
      P.qn = d.quality;
      const qSel = document.getElementById('pcQuality');
      const qs = d.accept_quality && d.accept_quality.length ? d.accept_quality : [d.quality];
      qSel.innerHTML = qs.map((q, i) => `<option value="${q}"${q === d.quality ? ' selected' : ''}>${esc((d.accept_description || [])[i] || ('清晰度 ' + q))}</option>`).join('');
      video.src = NET.streamURL(bvid, d.quality);
      if (first) {
        video.play().catch(() => {
          video.muted = true;
          return video.play().catch(() => { document.getElementById('pcBig').hidden = false; });
        });
      }
      if (!P.dmLoaded && d.cid) {
        P.dmLoaded = true; P.cid = d.cid;
        NET.danmakuLive(d.cid).then((list) => { P.dm = list; resetDm(video.currentTime); }).catch(() => {});
      }
    } catch (e) {
      if (first) showFallback('站内播放流暂不可用：' + (e.message || '接口未返回'));
      else toast('清晰度切换失败，已保留原清晰度', 'info');
    }
  }

  function showFallback() {
    const bar = document.getElementById('pcBar');
    bar.hidden = true;
    P.wrap.innerHTML = `<div class="player-offline"><div class="po-mask"><p>视频流加载失败（可能触发B站风控或网络波动）</p>
      <div class="po-actions"><button class="primary-btn" id="pcRetry">${icon('refresh')}重试站内播放</button>
      <a class="primary-btn" href="${NET.videoURL(bvid)}" target="_blank" rel="noopener">${icon('ext')}在B站播放</a></div></div></div>`;
    const r = document.getElementById('pcRetry');
    if (r) r.addEventListener('click', () => { P.dmLoaded = false; P.dm = []; initPlayer(); });
  }

  /* 弹幕引擎：滚动(mode1)/顶部(5)/底部(4)，按播放时间投放，seek 后重置 */
  function resetDm(t) {
    if (!P.layer) return;
    P.layer.innerHTML = ''; P.lanes = [];
    P.dmIdx = P.dm.findIndex((x) => x.t >= t - 0.3);
    if (P.dmIdx < 0) P.dmIdx = P.dm.length;
  }
  function spawnDm(t) {
    if (!state.dmOn || !P.dm.length || !P.layer) return;
    while (P.dmIdx < P.dm.length && P.dm[P.dmIdx].t <= t + 0.3) {
      const d = P.dm[P.dmIdx++];
      if (d.t >= t - 0.6) addDm(d);
    }
  }
  function addDm(d) {
    const layer = P.layer, W = layer.clientWidth || 800, H = layer.clientHeight || 450;
    const el = document.createElement('span');
    el.className = 'dm-item'; el.textContent = d.text;
    if (d.color && d.color !== '#ffffff') el.style.color = d.color;
    el.style.fontSize = (d.size >= 25 ? 22 : 16) + 'px';
    layer.appendChild(el);
    if (d.mode === 4 || d.mode === 5) {
      el.classList.add('dm-fix');
      if (d.mode === 5) el.style.top = '8px'; else el.style.bottom = '46px';
      setTimeout(() => el.remove(), 4000);
    } else {
      const w = el.offsetWidth || 200, laneH = 30;
      const lanes = Math.max(1, Math.floor((H - 50) / laneH));
      const now = performance.now();
      let lane = P.lanes.findIndex((ts) => !ts || now - ts > 1800);
      if (lane < 0 || lane >= lanes) lane = Math.floor(Math.random() * lanes);
      P.lanes[lane] = now;
      el.style.top = (6 + lane * laneH) + 'px';
      el.style.setProperty('--dm-dist', `-${W + w + 20}px`);
      el.style.animation = 'dmRoll 8s linear forwards';
      el.addEventListener('animationend', () => el.remove());
    }
    while (layer.childElementCount > 80) layer.firstElementChild.remove();
  }

  /* ---- 专注模式（与搜索页共享偏好） ---- */
  const layout = document.getElementById('videoLayout');
  const focusToggle = document.getElementById('focusToggle');
  const fab = document.getElementById('focusFab');
  function applyFocus() {
    layout.classList.toggle('focus', state.focus);
    focusToggle.checked = state.focus;
    fab.classList.toggle('show', state.focus);
    document.getElementById('focusHint').textContent = state.focus
      ? '专注模式已开启：相关推荐已收起，播放区占满宽度。'
      : '开启后收起右侧相关推荐，减少情境导航对观看目标的干扰。';
  }
  focusToggle.addEventListener('change', () => {
    state.focus = focusToggle.checked;
    localStorage.setItem('ia-focus', state.focus ? '1' : '0');
    applyFocus(); toast(state.focus ? '专注模式：已收起相关推荐' : '已恢复相关推荐', 'eye');
  });
  fab.addEventListener('click', () => { state.focus = false; localStorage.setItem('ia-focus', '0'); applyFocus(); toast('已恢复相关推荐', 'eye'); });

  /* bfcache 恢复（浏览器后退）时同步观看轨迹与面包屑 */
  addEventListener('pageshow', (e) => { if (e.persisted && state.v) { updateTrail(); renderCrumb(); } });
  addEventListener('pagehide', () => { if (P.video) progSave(P.video.currentTime, P.video.duration); });

  load();
})();