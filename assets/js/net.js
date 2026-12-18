/* 网络层：实时检索B站（经本地服务代理，绕开CORS）+ 数据归一化 + 稍后再看存储。
   仅在 http(s) 下启用实时；file:// 双击打开时自动使用真实数据快照。 */
(function () {
  const canLive = false; /* GitHub Pages 静态部署：无本地代理，使用真实数据快照 */
  const clean = (s) => String(s || '').replace(/<[^>]+>/g, '');
  const httpsPic = (p) => String(p || '').replace(/^http:/, 'https:').replace(/^\/\//, 'https://');
  function durFmt(sec) {
    if (typeof sec === 'string' && sec.includes(':')) return sec;
    sec = +sec || 0; const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
  }
  function normSearch(v) {
    return { bvid: v.bvid, title: clean(v.title), pic: httpsPic(v.pic), up: v.author, play: v.play || 0, danmaku: v.video_review || 0, like: v.like || 0, fav: v.favorites || 0, dur: durFmt(v.duration), ts: v.pubdate, tags: String(v.tag || '').split(',').filter(Boolean), typename: v.typename || '', desc: clean(v.description).slice(0, 90) };
  }
  function normPop(v) {
    return { bvid: v.bvid, title: clean(v.title), pic: httpsPic(v.pic), up: v.owner && v.owner.name, play: v.stat.view, danmaku: v.stat.danmaku, like: v.stat.like, fav: v.stat.favorite, dur: durFmt(v.duration), ts: v.pubdate, tags: [v.tname].filter(Boolean), typename: v.tname || '', desc: clean(v.desc).slice(0, 90) };
  }
  async function fetchJSON(url, ms) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms || 9000);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  async function searchLive(keyword, page, order) {
    const j = await fetchJSON(`/api/search?keyword=${encodeURIComponent(keyword)}&page=${page || 1}&order=${order || 'totalrank'}`);
    if (j.code !== 0) throw new Error(j.message || 'search failed');
    return { items: (j.data.result || []).map(normSearch), numResults: j.data.numResults || 0, page: j.data.page || page };
  }
  async function popularLive(ps, pn) {
    const j = await fetchJSON(`/api/popular?ps=${ps || 30}&pn=${pn || 1}`);
    if (j.code !== 0) throw new Error(j.message || 'popular failed');
    return (j.data.list || []).map(normPop);
  }
  async function hotLive() {
    const j = await fetchJSON('/api/hot');
    if (j.code !== 0) throw new Error(j.message || 'hot failed');
    return ((j.data && j.data.trending && j.data.trending.list) || []).map((x) => x.show_name || x.keyword).filter(Boolean).slice(0, 10);
  }
  async function suggestLive(term) {
    const j = await fetchJSON('/api/suggest?term=' + encodeURIComponent(term));
    return ((j.result && j.result.tag) || []).map((t) => t.term || t.value || '').filter(Boolean);
  }
  function normView(v) {
    return {
      bvid: v.bvid, aid: v.aid, cid: v.cid, title: clean(v.title), pic: httpsPic(v.pic), up: v.owner && v.owner.name, face: httpsPic(v.owner && v.owner.face), mid: v.owner && v.owner.mid,
      play: v.stat.view, danmaku: v.stat.danmaku, like: v.stat.like, fav: v.stat.favorite, coin: v.stat.coin, share: v.stat.share,
      ts: v.pubdate, dur: durFmt(v.duration), desc: clean(v.desc), typename: v.tname || '', tags: []
    };
  }
  async function viewLive(bvid) {
    const j = await fetchJSON('/api/view?bvid=' + encodeURIComponent(bvid));
    if (j.code !== 0) throw new Error(j.message || 'view failed');
    return normView(j.data);
  }
  async function tagsLive(bvid) {
    const j = await fetchJSON('/api/tags?bvid=' + encodeURIComponent(bvid));
    if (j.code !== 0) throw new Error(j.message || 'tags failed');
    return (j.data || []).map((t) => t.tag_name).filter(Boolean);
  }
  async function relatedLive(bvid) {
    const j = await fetchJSON('/api/related?bvid=' + encodeURIComponent(bvid));
    if (j.code !== 0) throw new Error(j.message || 'related failed');
    return (j.data || []).map(normPop);
  }
  async function replyLive(bvid) {
    const j = await fetchJSON('/api/reply?bvid=' + encodeURIComponent(bvid));
    if (j.code !== 0) throw new Error(j.message || 'reply failed');
    const d = j.data || {};
    return {
      count: (d.page && d.page.count) || 0,
      replies: (d.replies || []).slice(0, 6).map((r) => ({ name: r.member && r.member.uname, face: httpsPic(r.member && r.member.avatar), content: clean(r.content && r.content.message), like: r.like || 0, ctime: r.ctime }))
    };
  }
  async function onlineLive(bvid) {
    const j = await fetchJSON('/api/online?bvid=' + encodeURIComponent(bvid), 6000);
    if (j.code !== 0 || !j.data) return null;
    return { count: j.data.count || '', show: j.data.show || (j.data.total ? j.data.total + '人正在看' : '') };
  }
  function relDate(ts) {
    if (!ts) return '';
    const d = new Date(ts * 1000), diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 3600) return Math.max(1, Math.floor(diff / 60)) + '分钟前';
    if (diff < 86400) return Math.floor(diff / 3600) + '小时前';
    if (diff < 86400 * 2) return '昨天';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + '天前';
    if (diff < 86400 * 30) return Math.floor(diff / 86400 / 7) + '周前';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  /* 稍后再看（本地持久化，条目均带真实BV号，可一键跳转B站） */
  const WL_KEY = 'ia-watchlater';
  const wl = {
    all: () => { try { return JSON.parse(localStorage.getItem(WL_KEY) || '[]'); } catch (e) { return []; } },
    has: (bvid) => wl.all().some((x) => x.bvid === bvid),
    toggle: (item) => {
      const list = wl.all(); const i = list.findIndex((x) => x.bvid === item.bvid);
      if (i >= 0) { list.splice(i, 1); localStorage.setItem(WL_KEY, JSON.stringify(list)); return false; }
      list.unshift({ bvid: item.bvid, title: item.title, pic: item.pic, up: item.up });
      localStorage.setItem(WL_KEY, JSON.stringify(list.slice(0, 50))); return true;
    },
    remove: (bvid) => { const list = wl.all().filter((x) => x.bvid !== bvid); localStorage.setItem(WL_KEY, JSON.stringify(list)); }
  };
  const videoURL = (bvid) => 'https://www.bilibili.com/video/' + bvid;
  const previewURL = (bvid) => `https://player.bilibili.com/player.html?bvid=${bvid}&autoplay=1&muted=1&danmaku=0&high_quality=1&as_wide=1`;
  /* 站内自研播放器：服务端代理取流（支持Range/清晰度切换）与弹幕XML */
  const streamURL = (bvid, qn) => `/api/stream?bvid=${encodeURIComponent(bvid)}&qn=${qn || 64}`;
  async function playurlLive(bvid, qn) {
    const j = await fetchJSON(`/api/playurl?bvid=${encodeURIComponent(bvid)}&qn=${qn || 64}`, 12000);
    if (j.code !== 0) throw new Error(j.message || 'playurl failed');
    return j.data;
  }
  async function danmakuLive(cid) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch('/api/danmaku?cid=' + encodeURIComponent(cid), { signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const xml = new DOMParser().parseFromString(await r.text(), 'text/xml');
      return [...xml.querySelectorAll('d')].map((d) => {
        const p = (d.getAttribute('p') || '').split(',');
        return { t: +p[0] || 0, mode: +p[1] || 1, size: +p[2] || 25, color: '#' + (+p[3] || 16777215).toString(16).padStart(6, '0'), text: d.textContent || '' };
      }).filter((x) => x.text).sort((a, b) => a.t - b.t);
    } finally { clearTimeout(t); }
  }
  /* 站内改进版播放页：延续面包屑/专注模式/多维标记等设计，页内保留B站原页入口 */
  const localVideoURL = (bvid, ctx) => {
    ctx = ctx || {};
    let u = 'video.html?bvid=' + encodeURIComponent(bvid);
    if (ctx.keyword) u += '&keyword=' + encodeURIComponent(ctx.keyword);
    if (ctx.intent && ctx.intent !== '全部') u += '&intent=' + encodeURIComponent(ctx.intent);
    return u;
  };
  /* UP主空间（站内延伸页）：实时 card + space arc/search，离线按快照 UP 名兜底 */
  function normSpace(v) {
    return { bvid: v.bvid, title: clean(v.title), pic: httpsPic(v.pic), up: v.author, mid: v.mid, play: v.play || 0, danmaku: v.video_review || v.comment || 0, like: 0, fav: 0, dur: durFmt(v.length || v.duration), ts: v.created || v.pubdate, tags: String(v.tag || '').split(',').filter(Boolean), typename: v.typename || '', desc: clean(v.description || '').slice(0, 90) };
  }
  async function spaceLive(mid) {
    const j = await fetchJSON('/api/space?mid=' + encodeURIComponent(mid));
    if (j.code !== 0) throw new Error(j.message || 'space failed');
    const c = j.data.card || {};
    return { name: c.name, face: httpsPic(c.face), sign: clean(c.sign), fans: c.fans || 0, archives: (j.data.archive_count || 0), likes: j.data.like_num || 0 };
  }
  async function spaceVideosLive(mid, pn) {
    const j = await fetchJSON('/api/space-videos?mid=' + encodeURIComponent(mid) + '&pn=' + (pn || 1));
    if (j.code !== 0) throw new Error(j.message || 'space videos failed');
    const d = j.data || {};
    return { items: ((d.list && d.list.vlist) || []).map(normSpace), count: (d.page && d.page.count) || 0, fallback: d.fallback || '' };
  }
  const localSpaceURL = (mid, name, ctx) => {
    ctx = ctx || {};
    let u = 'space.html?mid=' + encodeURIComponent(mid);
    if (name) u += '&name=' + encodeURIComponent(name);
    if (ctx.keyword) u += '&keyword=' + encodeURIComponent(ctx.keyword);
    if (ctx.intent && ctx.intent !== '全部') u += '&intent=' + encodeURIComponent(ctx.intent);
    return u;
  };
  window.IA_NET = { canLive, searchLive, popularLive, hotLive, suggestLive, viewLive, tagsLive, relatedLive, replyLive, onlineLive, playurlLive, danmakuLive, streamURL, normSearch, normPop, normView, normSpace, relDate, wl, videoURL, previewURL, localVideoURL, localSpaceURL, spaceLive, spaceVideosLive, durFmt };
})();