/* 首页：变动① 频道定位气泡（并衔接真实B站频道页）· 变动② 多维数据标记 · 变动③ 面包屑联动
   卡片点击直达真实播放页；悬停自动预览 + 稍后再看；推荐数据实时/快照双通道。 */
(function () {
  const { icon, fmt, esc, toast, crumb, reveal, D, coverImg, attachCard, dataBadge, trailNodes, trailRemove } = window.IA;
  const NET = window.IA_NET;
  const state = { channel: null, hot: false, offset: 0, mode: 'snap' };
  const FEED_SIZE = 15;
  let videos = (D.live.popular || []).map((v) => Object.assign({}, v, { channel: D.channelOf(v.typename) }));
  const pad = (n) => String(n).padStart(2, '0');
  const homeFallback = (i) => `assets/img/home-cover-${pad((i % 30) + 1)}.jpg`;

  /* ---- channel bar（与B站同序：双行列优先 + 更多面板 + 右侧入口） ---- */
  const scroll = document.getElementById('channelScroll');
  const morePanel = document.getElementById('channelMorePanel');
  const chipHTML = (c) => `<a class="channel-chip ${c.note ? 'has-note' : ''}" href="${D.channelURL(c.id)}" target="_blank" rel="noopener" data-ch="${c.id}" aria-describedby="channelTip">${c.id}</a>`;
  scroll.innerHTML = D.channels.map(chipHTML).join('') +
    `<button class="channel-chip channel-more" id="channelMore" aria-expanded="false" aria-controls="channelMorePanel">更多<svg class="ic more-arrow" aria-hidden="true"><use href="#i-chevR"/></svg></button>`;
  morePanel.innerHTML = `<div class="more-head">全部分区</div><div class="more-grid">${D.allChannels.map(chipHTML).join('')}</div>`;
  document.getElementById('channelRight').innerHTML = D.channelRight.map((r) =>
    `<a class="channel-side" href="${r.url}" target="_blank" rel="noopener">${icon(r.icon, 'side-ic')}<span>${r.id}</span></a>`).join('');
  const moreBtn = document.getElementById('channelMore');
  function setMore(open) {
    morePanel.hidden = !open;
    moreBtn.setAttribute('aria-expanded', String(open));
    moreBtn.classList.toggle('on', open);
  }
  moreBtn.addEventListener('click', () => setMore(morePanel.hidden));
  document.addEventListener('click', (e) => { if (!morePanel.hidden && !e.target.closest('.channel-left')) setMore(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { setMore(false); hideTip(); } });
  document.getElementById('quickHot').addEventListener('click', () => { state.hot = true; state.channel = null; sync(); toast('已切换到热门：按播放量排序', 'fire'); });
  document.getElementById('quickDyn').addEventListener('click', () => window.open('https://t.bilibili.com/', '_blank', 'noopener'));

  /* ---- tooltip (变动①) ---- */
  const tip = document.getElementById('channelTip');
  let showTimer = null, hideTimer = null;
  function showTip(chip) {
    const c = D.allChannels.find((x) => x.id === chip.dataset.ch);
    tip.innerHTML = `<div class="tip-head"><span class="tip-dot"></span>${c.id}频道</div>
      <p class="tip-desc">${esc(c.desc)}</p>
      <div class="tip-tags">${c.tags.map((t) => `<span>${t}</span>`).join('')}</div>
      ${c.note ? `<div class="tip-note">${esc(c.note)}</div>` : ''}
      <div class="tip-actions">
        <a class="tip-enter" href="#" data-enter="${c.id}">在本站筛选 ${icon('chevR')}</a>
        <a class="tip-out" href="${D.channelURL(c.id)}" target="_blank" rel="noopener">在 B 站打开 ${icon('ext')}</a>
      </div>`;
    const r = chip.getBoundingClientRect();
    const w = 272;
    const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), innerWidth - w - 8);
    tip.style.left = left + 'px';
    tip.style.top = r.bottom + 10 + 'px';
    tip.style.setProperty('--arrow-x', (r.left + r.width / 2 - left) + 'px');
    tip.classList.add('show');
    tip.querySelector('[data-enter]').addEventListener('click', (e) => { e.preventDefault(); hideTip(); selectChannel(c.id, false); });
  }
  function hideTip() { tip.classList.remove('show'); }
  function bindChips(root) {
    root.addEventListener('mouseover', (e) => {
      const chip = e.target.closest('.channel-chip'); if (!chip || !chip.dataset.ch) return;
      clearTimeout(hideTimer); clearTimeout(showTimer);
      showTimer = setTimeout(() => showTip(chip), 120);
    });
    root.addEventListener('mouseout', (e) => {
      if (!e.target.closest('.channel-chip')) return;
      clearTimeout(showTimer); hideTimer = setTimeout(hideTip, 200);
    });
    root.addEventListener('focusin', (e) => { const chip = e.target.closest('.channel-chip'); if (chip && chip.dataset.ch) showTip(chip); });
    root.addEventListener('focusout', () => { hideTimer = setTimeout(hideTip, 200); });
    root.addEventListener('click', (e) => {
      const chip = e.target.closest('.channel-chip'); if (!chip || !chip.dataset.ch) return;
      hideTip(); setMore(false);
      selectChannel(state.channel === chip.dataset.ch ? null : chip.dataset.ch);
      /* 不拦截默认行为：同时在新标签页打开真实B站频道页 */
    });
  }
  bindChips(scroll); bindChips(morePanel);
  tip.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  tip.addEventListener('mouseleave', () => { hideTimer = setTimeout(hideTip, 160); });
  addEventListener('scroll', hideTip, { passive: true });

  /* ---- cards（点击直达真实播放页） ---- */
  function card(v, i, fb) {
    const a = document.createElement('a');
    a.className = 'vcard'; a.href = NET.localVideoURL(v.bvid);
    a.innerHTML = `<div class="vcard-cover">
        ${coverImg(v, fb)}
        <div class="cover-shade"></div>
        <div class="cover-stats"><span>${icon('play')}${fmt(v.play)}</span><span>${icon('danmaku')}${fmt(v.danmaku)}</span></div>
        <span class="cover-dur">${v.dur}</span>
      </div>
      <div class="vcard-title">${esc(v.title)}</div>
      <div class="vcard-meta">${icon('user')}<span class="up-name">${esc(v.up)}</span><span>·</span><span>${NET.relDate(v.ts)}</span></div>
      <div class="vcard-metrics">
        <span class="metric like" title="点赞量">${icon('thumb')}${fmt(v.like)}</span>
        <span class="metric fav" title="收藏量">${icon('star')}${fmt(v.fav)}</span>
      </div>`;
    attachCard(a, a.querySelector('.vcard-cover'), v);
    reveal(a, i);
    return a;
  }

  /* ---- feed + breadcrumb (变动③) ---- */
  const feedGrid = document.getElementById('feedGrid');
  const crumbEl = document.getElementById('crumbBar');
  function pool() {
    let list = [...videos];
    if (state.channel) list = list.filter((v) => v.channel === state.channel);
    if (state.hot) list.sort((a, b) => b.play - a.play);
    return list;
  }
  function sync() {
    document.querySelectorAll('.channel-chip[data-ch]').forEach((c) => c.classList.toggle('on', c.dataset.ch === state.channel));
    const list = pool();
    const nodes = [{ label: '首页', href: 'index.html', icon: 'home' }];
    let extra = '';
    if (state.channel) {
      nodes.push({ label: state.channel + '频道', href: D.channelURL(state.channel), out: true, count: list.length });
      extra = `<button class="crumb-back" id="crumbBack">${icon('chevL')}返回推荐</button>`;
    } else if (state.hot) {
      nodes.push({ label: '热门', icon: 'fire', count: list.length });
      extra = `<button class="crumb-back" id="crumbBack">${icon('chevL')}返回推荐</button>`;
    } else {
      nodes[0] = { label: '首页', icon: 'home' };
    }
    nodes.push(...trailNodes((i) => { trailRemove(i); sync(); toast('已从观看轨迹关闭该页面', 'close'); }));
    crumb(crumbEl, nodes, extra);
    const back = document.getElementById('crumbBack');
    if (back) back.addEventListener('click', () => { state.channel = null; state.hot = false; sync(); });

    const rest = videos.slice(6);
    const off = rest.length ? state.offset % rest.length : 0;
    const rotated = rest.slice(off).concat(rest.slice(0, off));
    const shown = state.channel || state.hot ? list : rotated.slice(0, FEED_SIZE);
    feedGrid.innerHTML = '';
    if (!shown.length) {
      feedGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <svg viewBox="0 0 120 96"><rect x="26" y="34" width="68" height="46" rx="8" fill="#f1f2f3"/><rect x="26" y="34" width="68" height="14" rx="7" fill="#e3e5e7"/><circle cx="86" cy="30" r="16" fill="none" stroke="#ff6699" stroke-width="5"/><path d="M97 42l12 12" stroke="#ff6699" stroke-width="6" stroke-linecap="round"/><path d="M44 62h32M44 70h20" stroke="#d8dadd" stroke-width="4" stroke-linecap="round"/></svg>
        <div class="empty-title">该频道暂无内容</div><div class="empty-desc">当前数据未覆盖此频道，返回推荐看看别的吧</div></div>`;
      return;
    }
    shown.forEach((v, i) => feedGrid.appendChild(card(v, i, homeFallback(i))));
    document.getElementById('feedCount').textContent = state.channel || state.hot ? `共 ${list.length} 个视频` : `为你精选 ${shown.length} 个视频`;
  }
  function selectChannel(id, outbound) {
    state.channel = id; state.hot = false; state.offset = 0; sync();
    document.getElementById('crumbBar').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---- metrics toggle (变动②) ---- */
  const mt = document.getElementById('metricsToggle');
  const applyMetrics = () => document.body.classList.toggle('base-metrics', !mt.checked);
  mt.checked = localStorage.getItem('ia-metrics') !== 'base';
  applyMetrics();
  mt.addEventListener('change', () => {
    localStorage.setItem('ia-metrics', mt.checked ? 'multi' : 'base');
    applyMetrics();
    toast(mt.checked ? '已启用多维标记：点赞 + 收藏' : '已切回原版标记：仅播放 / 弹幕', mt.checked ? 'thumb' : 'info');
  });

  /* ---- refresh ---- */
  const rf = document.getElementById('refreshBtn');
  rf.addEventListener('click', () => {
    rf.classList.add('spin'); setTimeout(() => rf.classList.remove('spin'), 520);
    state.offset = (state.offset + 10) % Math.max(1, videos.length - 6);
    state.channel = null; state.hot = false; sync();
    toast('已换一批推荐', 'refresh');
  });

  /* ---- carousel（B站首页真实公告/活动/番剧/直播横幅，自动轮播 + 手动切换） ---- */
  const car = document.getElementById('carousel');
  const track = document.getElementById('carouselTrack');
  const dots = document.getElementById('carouselDots');
  const carTitle = document.getElementById('carouselTitle');
  const carTag = document.getElementById('carouselTag');
  const carText = document.getElementById('carouselText');
  const cars = D.banners;
  let ci = 0, timer = null;
  const go = (i) => {
    ci = (i + cars.length) % cars.length;
    track.style.transform = `translateX(-${ci * 100}%)`;
    dots.querySelectorAll('button').forEach((d, j) => d.classList.toggle('on', j === ci));
    const c = cars[ci];
    carTitle.href = c.url;
    carTag.textContent = c.kind;
    carText.textContent = c.title;
    car.style.backgroundColor = c.tone;
  };
  const play = () => { clearInterval(timer); timer = setInterval(() => go(ci + 1), 5000); };
  function renderCarousel() {
    track.innerHTML = cars.map((c) => `<a class="carousel-slide" href="${c.url}" target="_blank" rel="noopener"><img src="${c.img}" alt="${esc(c.title)}" referrerpolicy="no-referrer"></a>`).join('');
    dots.innerHTML = cars.map((_, i) => `<button aria-label="第 ${i + 1} 张公告"></button>`).join('');
    dots.querySelectorAll('button').forEach((d, i) => d.addEventListener('click', () => { go(i); play(); }));
    go(0);
  }
  document.getElementById('carPrev').addEventListener('click', () => { go(ci - 1); play(); });
  document.getElementById('carNext').addEventListener('click', () => { go(ci + 1); play(); });
  car.addEventListener('mouseenter', () => clearInterval(timer));
  car.addEventListener('mouseleave', play);

  /* ---- top grid ---- */
  const topGrid = document.getElementById('topGrid');
  function renderTop() { topGrid.innerHTML = ''; videos.slice(0, 6).forEach((v, i) => topGrid.appendChild(card(v, i, homeFallback(i)))); }

  /* ---- badge + live ---- */
  const badgeEl = document.getElementById('feedBadge');
  function setBadge() { badgeEl.innerHTML = dataBadge(state.mode, D.live.capturedAt); }
  async function goLive() {
    if (!NET.canLive) { setBadge(); return; }
    try {
      const list = await NET.popularLive(30, 1);
      if (list.length) {
        videos = list.map((v) => Object.assign({}, v, { channel: D.channelOf(v.typename) }));
        state.mode = 'live'; state.offset = 0;
        renderTop(); sync(); setBadge();
        toast('已连接B站：推荐更新为实时热门', 'bolt');
      }
    } catch (e) { setBadge(); }
  }

  const chParam = window.IA.param('channel');
  if (chParam && D.allChannels.some((c) => c.id === chParam)) state.channel = chParam;
  renderCarousel(); renderTop(); sync(); setBadge(); play(); goLive();
})();