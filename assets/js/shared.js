/* 共享层：图标、页头页脚（真实B站衔接）、搜索建议、稍后再看、悬停预览、toast、面包屑、滚动入场 */
(function () {
  const ICONS = {
    tv: '<path fill-rule="evenodd" d="M8.1 2.2a1 1 0 0 0-1.4 1.4l2 2H6.5A4.5 4.5 0 0 0 2 10.1v7.4A4.5 4.5 0 0 0 6.5 22h11a4.5 4.5 0 0 0 4.5-4.5v-7.4a4.5 4.5 0 0 0-4.5-4.5h-2.2l2-2a1 1 0 1 0-1.4-1.4L12 4.1 8.1 2.2Zm-.6 8.3a1 1 0 0 1 1 1v2a1 1 0 1 1-2 0v-2a1 1 0 0 1 1-1Zm9 0a1 1 0 0 1 1 1v2a1 1 0 1 1-2 0v-2a1 1 0 0 1 1-1Z"/>',
    search: '<path d="M10.5 3a7.5 7.5 0 1 0 4.6 13.4l4.2 4.3a1 1 0 0 0 1.4-1.4l-4.2-4.3A7.5 7.5 0 0 0 10.5 3Zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z"/>',
    play: '<path fill-rule="evenodd" d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Zm6 3.5v7l6-3.5-6-3.5Z"/>',
    danmaku: '<path fill-rule="evenodd" d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-4 4v-4H5a2 2 0 0 1-2-2V5Zm4 3h10v1.6H7V8Zm0 3.4h7V13H7v-1.6Z"/>',
    thumb: '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M7 10v11m0-11 4-7c1.7 0 2.8 1.4 2.4 3L12.8 9h6.2c1.3 0 2.3 1.2 2 2.5l-1.5 6.5a2.5 2.5 0 0 1-2.4 2H7m0-11H3v11h4"/>',
    star: '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/>',
    fire: '<path d="M12 2s1.2 3.2-.8 5.7S7 11.2 7 14a5 5 0 0 0 10 0c0-1.5-.6-2.8-1.4-4-.4 1-.9 1.6-1.6 2 .3-2.6-.6-6.4-2-10Z"/>',
    home: '<path d="m12 3 9 8h-2.5v9h-5v-6h-3v6h-5v-9H3l9-8Z"/>',
    chevR: '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="m9 5 7 7-7 7"/>',
    chevL: '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="m15 5-7 7 7 7"/>',
    refresh: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4h-4"/>',
    close: '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/>',
    arrowUp: '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M12 19V5m-6 6 6-6 6 6"/>',
    info: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8ZM10.8 11h2.4v6.4h-2.4V11Z"/>',
    sparkle: '<path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Zm7 12 .9 3.1L23 18l-3.1.9L19 22l-.9-3.1L15 18l3.1-.9L19 14Z"/>',
    upload: '<path d="M12 3l5 5h-3v6h-4V8H7l5-5ZM4 17h16v3H4v-3Z"/>',
    crown: '<path d="M3 8l4 3 5-6 5 6 4-3-1.5 10h-15L3 8Z"/>',
    msg: '<path fill-rule="evenodd" d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-4 4v-4H5a2 2 0 0 1-2-2V5Zm4 4h10v1.6H7V9Zm0 3.4h6V14H7v-1.6Z"/>',
    clock: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 5v5.4l3.6 2.1-1 1.7L11 13.5V7h2Z"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"/>',
    bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/>',
    eye: '<path fill-rule="evenodd" d="M12 5c5 0 9 4.5 10 7-1 2.5-5 7-10 7S3 14.5 2 12c1-2.5 5-7 10-7Zm0 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/>',
    check: '<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.5 5 5 10-11"/>',
    user: '<path d="M12 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Zm-7 16c0-3.5 3.1-6 7-6s7 2.5 7 6v1H5v-1Z"/>',
    ext: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M14 4h6v6M20 4l-9 9M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
    tag: '<path fill-rule="evenodd" d="M3 3h8l10 10-8 8L3 11V3Zm4.5 3A1.5 1.5 0 1 0 9 7.5 1.5 1.5 0 0 0 7.5 6Z"/>',
    pause: '<path d="M7 4h3.6v16H7V4Zm6.4 0H17v16h-3.6V4Z"/>',
    volume: '<path d="M4 9h3.5L12 4.5v15L7.5 15H4V9Zm11.5-.6a5.5 5.5 0 0 1 0 7.2l-1.4-1.4a3.5 3.5 0 0 0 0-4.4l1.4-1.4Zm2.8-2.8a9.5 9.5 0 0 1 0 12.8l-1.4-1.4a7.5 7.5 0 0 0 0-10l1.4-1.4Z"/>',
    mute: '<path d="M4 9h3.5L12 4.5v15L7.5 15H4V9Zm11 .6 1.4-1.4 2.1 2.1 2.1-2.1L22 9.6l-2.1 2.1 2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1L15 9.6Z"/>',
    full: '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    flag: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 21V4m0 1h13l-2.5 4L18 13H5"/>',
    edit: '<path d="M4 20h4l11-11-4-4L4 16v4Zm12.5-15.5 3 3L21 6l-3-3-1.5 1.5Z"/>'
  };
  const sprite = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' +
    Object.entries(ICONS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('') + '</svg>';
  document.body.insertAdjacentHTML('afterbegin', sprite);

  const D = window.IA_DATA, NET = window.IA_NET;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (n, cls) => `<svg class="ic ${cls || ''}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const fmt = (n) => n >= 1e8 ? (n / 1e8).toFixed(1).replace(/\.0$/, '') + '亿'
    : n >= 1e4 ? (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万' : String(n || 0);
  const PALETTE = ['#ff6699', '#00aeec', '#9b6dff', '#2ec16d', '#ffb027', '#ff8a3d'];
  const avColor = (name) => { let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
  const param = (k) => new URLSearchParams(location.search).get(k);
  const coverImg = (v, fallback) => `<img src="${esc(v.pic)}" alt="${esc(v.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${fallback}'">`;

  function toast(msg, ic) {
    let stack = document.querySelector('.toast-stack');
    if (!stack) { stack = document.createElement('div'); stack.className = 'toast-stack'; document.body.appendChild(stack); }
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status');
    t.innerHTML = icon(ic || 'check') + '<span>' + esc(msg) + '</span>';
    stack.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 2400);
  }

  /* ---- header（导航/用户入口均衔接真实B站） ---- */
  const NAV = [
    ['首页', 'index.html', 'home', false],
    ['番剧', 'https://www.bilibili.com/anime/', '', true],
    ['直播', 'https://live.bilibili.com/', '', true],
    ['游戏中心', 'https://www.bilibili.com/v/game/', '', true],
    ['会员购', 'https://show.bilibili.com/', '', true],
    ['漫画', 'https://manga.bilibili.com/', '', true],
    ['赛事', 'https://www.bilibili.com/v/game/match/', '', true]
  ];
  const USER = [
    ['大会员', 'crown', 'https://account.bilibili.com/big'],
    ['消息', 'msg', 'https://message.bilibili.com/'],
    ['动态', 'bolt', 'https://t.bilibili.com/'],
    ['收藏', 'folder', 'https://space.bilibili.com/'],
    ['历史', 'clock', 'https://www.bilibili.com/history/']
  ];
  function renderHeader() {
    const page = document.body.dataset.page;
    const kw = page === 'search' ? (param('keyword') || '北国之春') : '';
    const el = document.getElementById('site-header');
    el.innerHTML = `<div class="header-in">
      <a class="brand" href="index.html" aria-label="bilibili 首页">${icon('tv')}<span class="brand-word">bilibili</span></a>
      <nav class="main-nav" aria-label="全局导航">${NAV.map(([t, h, k, out]) =>
        `<a href="${h}" ${out ? 'target="_blank" rel="noopener"' : ''} data-k="${k}" class="${k === page || (page === 'home' && k === 'home') ? 'on' : ''}">${t}</a>`).join('')}</nav>
      <div class="header-search">
        <div class="search-box">${icon('search')}
          <input id="searchInput" type="search" placeholder="搜索B站全站视频、UP 主或番剧" value="${esc(kw)}" autocomplete="off" aria-label="搜索">
          <button class="search-go" id="searchGo">搜索</button>
        </div>
        <div class="suggest-panel" id="suggestPanel" role="listbox"></div>
      </div>
      <div class="header-user">
        <a class="avatar" href="https://www.bilibili.com/" target="_blank" rel="noopener" title="前往 bilibili">嘉</a>
        ${USER.map(([t, ic, h]) => `<a class="user-link" href="${h}" target="_blank" rel="noopener">${icon(ic)}${t}</a>`).join('')}
        <div class="wl-wrap">
          <button class="wl-entry" id="wlEntry" title="稍后再看">${icon('clock')}<span>稍后再看</span><span class="wl-badge" id="wlBadge">0</span></button>
          <div class="wl-panel" id="wlPanel"></div>
        </div>
        <a class="upload-btn" id="uploadBtn" href="https://member.bilibili.com/platform/upload/video/frame" target="_blank" rel="noopener">${icon('upload')}<span>投稿</span></a>
      </div>
    </div>`;

    const input = document.getElementById('searchInput');
    const panel = document.getElementById('suggestPanel');
    const go = () => {
      const v = input.value.trim();
      if (!v) { toast('请输入搜索关键词', 'info'); input.focus(); return; }
      const hist = JSON.parse(localStorage.getItem('ia-hist') || '["北国之春","周杰伦","舌尖上的中国"]');
      localStorage.setItem('ia-hist', JSON.stringify([v, ...hist.filter((x) => x !== v)].slice(0, 6)));
      location.href = 'search.html?keyword=' + encodeURIComponent(v);
    };
    document.getElementById('searchGo').addEventListener('click', go);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    input.addEventListener('focus', () => { renderSuggest(''); panel.classList.add('open'); });
    input.addEventListener('input', () => renderSuggest(input.value.trim()));
    document.addEventListener('click', (e) => { if (!e.target.closest('.header-search')) panel.classList.remove('open'); });

    function suggestPool() {
      const L = D.live; const titles = [];
      (L.popular || []).forEach((v) => titles.push(v.title));
      Object.values(L.searches || {}).forEach((r) => (r.items || []).forEach((v) => titles.push(v.title)));
      return [...new Set(titles)];
    }
    function renderSuggest(q) {
      const hist = JSON.parse(localStorage.getItem('ia-hist') || '["北国之春","周杰伦","舌尖上的中国"]');
      let html = '';
      if (!q) {
        html += `<div class="suggest-title"><span>搜索历史</span><button id="histClear">清空</button></div>
          <div class="suggest-chips">${hist.map((h) => `<button data-q="${esc(h)}">${esc(h)}</button>`).join('')}</div>
          <div class="suggest-title"><span>bilibili 热搜</span></div>` +
          D.hotSearch.map((h, i) => `<button class="suggest-item" data-q="${esc(h)}"><span class="suggest-rank">${i + 1}</span><span>${esc(h)}</span>${i < 2 ? '<span class="hot-tag">热</span>' : ''}</button>`).join('');
      } else {
        const hits = suggestPool().filter((t) => t.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
        html = hits.length
          ? hits.map((t) => `<button class="suggest-item" data-q="${esc(t)}">${icon('search')}<span>${esc(t).replace(new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'), '<mark style="background:var(--pink-tint);color:var(--pink-deep);border-radius:3px">$1</mark>')}</span></button>`).join('')
          : `<div class="suggest-title"><span>回车直接搜索「${esc(q)}」${NET.canLive ? '（实时检索B站全站）' : ''}</span></div>`;
      }
      panel.innerHTML = html;
      panel.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.q; go(); }));
      const hc = panel.querySelector('#histClear');
      if (hc) hc.addEventListener('click', () => { localStorage.setItem('ia-hist', '[]'); renderSuggest(''); });
    }
    initWL();
  }

  /* ---- 稍后再看 ---- */
  function updateWLBadge() {
    const b = document.getElementById('wlBadge'); if (!b) return;
    const n = NET.wl.all().length; b.textContent = n; b.classList.toggle('show', n > 0);
    document.dispatchEvent(new CustomEvent('ia-wl-change'));
  }
  function renderWLPanel() {
    const p = document.getElementById('wlPanel'); if (!p) return;
    const list = NET.wl.all();
    p.innerHTML = `<div class="wl-head">${icon('clock')}稍后再看<span class="wl-n">${list.length} 个视频</span></div>` +
      (list.length ? `<div class="wl-list">${list.map((v) => `
        <div class="wl-item">
          <a class="wl-thumb" href="${NET.localVideoURL(v.bvid)}"><img src="${esc(v.pic)}" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'"></a>
          <div class="wl-info"><a class="wl-title" href="${NET.localVideoURL(v.bvid)}">${esc(v.title)}</a><span class="wl-up">${esc(v.up || '')}</span></div>
          <button class="wl-del" data-del="${v.bvid}" title="移除">${icon('close')}</button>
        </div>`).join('')}</div>`
        : `<div class="wl-empty">还没有稍后再看的视频。<br>把光标悬停在视频封面上，点右上角 ${icon('clock')} 即可加入。</div>`) +
      `<a class="wl-open" href="https://www.bilibili.com/watchlater/#/list" target="_blank" rel="noopener">在 B 站打开稍后再看 ${icon('ext')}</a>`;
    p.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      NET.wl.remove(b.dataset.del); updateWLBadge(); renderWLPanel(); toast('已从稍后再看移除', 'info');
    }));
  }
  function initWL() {
    const entry = document.getElementById('wlEntry'), panel = document.getElementById('wlPanel');
    updateWLBadge(); renderWLPanel();
    entry.addEventListener('click', (e) => { e.stopPropagation(); panel.classList.toggle('open'); renderWLPanel(); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.wl-wrap')) panel.classList.remove('open'); });
  }

  /* ---- 卡片增强：悬停自动预览（B站官方播放器）+ 稍后再看按钮 ---- */
  function attachCard(cardEl, coverEl, v) {
    const wlBtn = document.createElement('button');
    wlBtn.className = 'wl-btn'; wlBtn.type = 'button';
    wlBtn.innerHTML = icon('clock');
    const sync = () => { const on = NET.wl.has(v.bvid); wlBtn.classList.toggle('on', on); wlBtn.title = on ? '已加入稍后再看（点击移除）' : '添加到稍后再看'; };
    sync();
    document.addEventListener('ia-wl-change', sync);
    wlBtn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const added = NET.wl.toggle(v); sync(); updateWLBadge(); renderWLPanel();
      toast(added ? '已加入稍后再看' : '已从稍后再看移除', added ? 'clock' : 'info');
    });
    coverEl.appendChild(wlBtn);

    let timer = null, frame = null;
    const start = () => {
      if (!v.bvid || frame) return;
      timer = setTimeout(() => {
        frame = document.createElement('div'); frame.className = 'cover-preview';
        frame.innerHTML = `<iframe src="${NET.previewURL(v.bvid)}" allow="autoplay; encrypted-media; fullscreen" title="视频预览" referrerpolicy="no-referrer"></iframe><img class="preview-poster" src="${esc(v.pic)}" alt="" referrerpolicy="no-referrer">`;
        coverEl.appendChild(frame);
        const poster = frame.querySelector('.preview-poster');
        frame.querySelector('iframe').addEventListener('load', () => { setTimeout(() => poster && poster.classList.add('hide'), 700); });
      }, 550);
    };
    const stop = () => { clearTimeout(timer); timer = null; if (frame) { frame.remove(); frame = null; } };
    cardEl.addEventListener('mouseenter', start);
    cardEl.addEventListener('mouseleave', stop);
    cardEl.addEventListener('focusin', start);
    cardEl.addEventListener('focusout', stop);
  }

  /* ---- 数据来源徽标 ---- */
  function dataBadge(mode, date) {
    return mode === 'live'
      ? `<span class="data-badge live" title="已通过本地服务实时连接B站接口">${icon('bolt')}实时数据 · 已连接B站</span>`
      : `<span class="data-badge snap" title="离线演示：真实数据快照。运行 node server.js 后可实时检索B站全站">${icon('folder')}真实数据快照${date ? ' · ' + date : ''}</span>`;
  }

  /* ---- footer ---- */
  function renderFooter() {
    document.getElementById('site-footer').innerHTML = `
      <div class="footer-in">
        <div class="footer-col"><h4>bilibili</h4><a href="index.html">首页</a><a href="search.html?keyword=%E5%8C%97%E5%9B%BD%E4%B9%8B%E6%98%A5">搜索演示</a><a href="https://www.bilibili.com/" target="_blank" rel="noopener">B站主站 ${icon('ext')}</a></div>
        <div class="footer-col"><h4>传送门</h4><a href="https://www.bilibili.com/blackboard/aboutus.html" target="_blank" rel="noopener">关于我们</a><a href="https://www.bilibili.com/blackboard/help.html" target="_blank" rel="noopener">帮助中心</a><a href="https://www.bilibili.com/" target="_blank" rel="noopener">社区公约</a></div>
        
        <div class="footer-note">
          <a class="brand" href="index.html">${icon('tv')}<span class="brand-word">bilibili</span></a>
          信息架构课程 · 第二次个人作业改进演示页。视频卡片、频道与面包屑均衔接真实B站页面；启动本地服务后可实时检索全站，离线则使用真实数据快照。非官方网站。
        </div>
      </div>
      <div class="footer-bar">© 2026 信息架构课程作业</div>`;
  }

  /* ---- breadcrumb（支持站外跳转节点；n.onClose 提供时节点右端显示 × 关闭按钮） ---- */
  function crumb(el, nodes, extra) {
    el.innerHTML = `<div class="crumb crumb-anim" role="navigation" aria-label="面包屑导航">` +
      nodes.map((n, i) => {
        const sep = i ? icon('chevR', 'sep') : '';
        const tip = n.tip ? ` title="${esc(n.tip)}"` : '';
        const inner = n.href
          ? `<a href="${n.href}" ${n.out ? 'target="_blank" rel="noopener"' : ''}${tip}>${n.icon ? icon(n.icon) : ''}${esc(n.label)}${n.out ? icon('ext', 'ext') : ''}</a>`
          : `<span class="here"${tip}>${n.icon ? icon(n.icon) : ''}${esc(n.label)}${n.count != null ? `<span class="crumb-count">· ${n.count} 个视频</span>` : ''}</span>`;
        if (!n.onClose) return sep + inner;
        return sep + `<span class="crumb-node${n.future ? ' future' : ''}">${inner}<button class="crumb-x" data-ci="${i}" aria-label="关闭节点：${esc(n.label)}" title="关闭该节点">${icon('close')}</button></span>`;
      }).join('') + '</div>' + (extra || '');
    el.querySelectorAll('.crumb-x').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const n = nodes[+b.dataset.ci];
      if (n && n.onClose) n.onClose();
    }));
  }

  /* ---- 观看轨迹共享读取/关闭：首页与搜索页同样保留后续观看节点（八轮反馈） ---- */
  function trailRead() { try { return JSON.parse(sessionStorage.getItem('ia-video-trail') || '[]'); } catch (e) { return []; } }
  function trailRemove(i) {
    const t = trailRead(); if (i < 0 || i >= t.length) return t;
    let idx = +(sessionStorage.getItem('ia-video-trail-idx') || 0);
    t.splice(i, 1);
    if (i <= idx) idx = Math.max(0, idx - 1);
    sessionStorage.setItem('ia-video-trail', JSON.stringify(t));
    sessionStorage.setItem('ia-video-trail-idx', String(idx));
    return t;
  }
  function trailNodes(onClose) {
    return trailRead().map((p, i) => {
      const full = p.kind === 'space' ? 'UP主空间·' + (p.name || '') : p.title;
      const max = p.kind === 'space' ? 14 : 12;
      return {
        label: full.slice(0, max) + (full.length > max ? '…' : ''),
        href: p.kind === 'space'
          ? NET.localSpaceURL(p.mid, p.name, { keyword: p.keyword || undefined, intent: p.intent || undefined })
          : NET.localVideoURL(p.bvid, { keyword: p.keyword || undefined, intent: p.intent || undefined }),
        icon: p.kind === 'space' ? 'user' : 'play', future: true,
        tip: '后续观看页面（已保留，可点击前往或 × 关闭）',
        onClose: onClose ? () => onClose(i) : undefined
      };
    });
  }

  /* ---- scroll / reveal / backtop ---- */
  function initChrome() {
    const header = document.getElementById('site-header');
    const bt = document.createElement('button');
    bt.className = 'back-top'; bt.setAttribute('aria-label', '回到顶部'); bt.innerHTML = icon('arrowUp');
    bt.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    document.body.appendChild(bt);
    const onScroll = () => { header.classList.toggle('scrolled', scrollY > 8); bt.classList.toggle('show', scrollY > 600); };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.08 });
    window.__iaIO = io;
    /* 记录离开的页面URL：播放页据此识别「视频→视频」跳转（页面no-referrer策略下document.referrer为空） */
    addEventListener('pagehide', () => { try { sessionStorage.setItem('ia-last-href', location.href); } catch (e) { /* 隐私模式 */ } });
  }
  const reveal = (el, i) => { el.classList.add('reveal'); el.style.transitionDelay = (i % 10) * 45 + 'ms'; window.__iaIO.observe(el); };

  renderHeader(); renderFooter(); initChrome();
  window.IA = { icon, fmt, esc, toast, crumb, reveal, avColor, param, D, coverImg, attachCard, dataBadge, updateWLBadge, trailRead, trailRemove, trailNodes };
})();