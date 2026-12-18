/* 普适意图分类器 v2：粗粒度内容类型（音乐 / 剧本杀·桌游 / 影视·舞台 …），
   基于 UP 主标签(tag) + 分区(typename) + 标题/简介关键词加权打分，适配任意关键词。
   另提供「义项探针」映射：把 B 站搜索建议词（如「北国之春剧本杀」）映射到内容类型，
   供搜索页生成真实数据支撑的延伸义项标签。 */
(function () {
  const CATS = [
    { label: '音乐', color: '#fb7299', types: ['MV', '音乐综合', '音乐现场', '演奏', '音乐教学', '电台', '翻唱', '原创音乐', '声乐'], kw: ['歌曲', '老歌', '翻唱', '演唱', 'mv', '演歌', '流行音乐', '声乐', '金曲', '合唱', '独唱', '民歌', '民谣', '弹唱', '唱', '歌单', '现场', '钢琴', '小提琴', '古筝', '二胡', '萨克斯', '电吹管', '吉他', '演奏', '器乐', '纯音乐', '指弹', '管弦', '民乐', '笛子', '古琴', '手风琴', '乐谱', '简谱', '动态谱', '伴奏', '鼓谱', '架子鼓', 'hifi', '无损', 'dj', '演唱会', '教唱', '音乐', '歌'] },
    { label: '剧本杀·桌游', color: '#7c5cff', types: ['桌游', '桌游棋牌'], kw: ['剧本杀', '桌游', '狼人杀', '推理', '谋杀之谜', '密室', '开本', '复盘', '情感本', '剧本'] },
    { label: '影视·舞台', color: '#9b6dff', types: ['影视剪辑', '综艺', '短剧', '预告·资讯', '电影', '电视剧', '纪录片'], kw: ['电影', '电视剧', '影视', '剪辑', '晚会', '舞台', '小品', '相声', '综艺', '片段', '预告', '混剪', '演技', '剧集', '话剧', '颁奖', '拉片', '解说', '戏曲', '歌剧'] },
    { label: '知识·科普', color: '#ffb027', types: ['知识', '社科·法律·心理', '财经', '科学科普', '校园学习'], weak: ['野生技能协会'], kw: ['科普', '历史', '文化', '解读', '分析', '财经', '社科', '心理', '法律', '产业', '避坑', '教程', '教学', '入门', '零基础', '日语', '语言'] },
    { label: '生活·美食', color: '#2bb3a3', types: ['美食', '美食制作', '美食侦探', '旅行'], weak: ['日常', '生活', '出行'], kw: ['旅行', '旅游', '航拍', '风光', '日常', 'vlog', '出行', '风景', '一人食', '记录', '美食', '烹饪', '做饭', '食谱', '厨', '吃', '舌尖'] },
    { label: '游戏·电竞', color: '#0090cc', types: ['网络游戏', '单机游戏', '电子竞技', 'GMV', '手机游戏'], kw: ['游戏', '实机', '电竞', '速通', '实况', '英雄联盟', '赛事', '原神', '攻略'] },
    { label: '动画·二次元', color: '#e85a85', types: ['MAD·AMV', '动画', '番剧', '国创'], kw: ['动画', '动漫', 'mad', 'amv', '手书', '番剧', '国创', '作画', '打戏', '定格', '二次元'] },
    { label: '舞蹈', color: '#ff6f91', types: ['舞蹈', '宅舞', '街舞'], kw: ['舞蹈', '翻跳', '编舞', '练习室', '爵士'] },
    { label: '科技·数码', color: '#61666d', types: ['科技', '数码', '软件应用', '计算机'], kw: ['评测', '数码', '科技', 'ai', '手机', 'token', '供应链', '编程', '软件'] }
  ];
  const COLOR = {}; CATS.forEach((c) => COLOR[c.label] = c.color); COLOR['其他'] = '#9499a0';

  function classify(v) {
    const tagList = (v.tags || []).map((t) => String(t).toLowerCase());
    const tags = tagList.join(' ');
    const title = (v.title || '').toLowerCase();
    const desc = (v.desc || '').toLowerCase();
    const tn = (v.typename || '').toLowerCase();
    let best = '其他', bestScore = 0;
    for (const c of CATS) {
      let s = 0;
      if (c.types.some((t) => t.toLowerCase() === tn)) s += 4;
      else if ((c.weak || []).some((t) => t.toLowerCase() === tn)) s += 2;
      for (const k of c.kw) {
        if (tagList.includes(k)) s += 4;
        else if (tags.includes(k)) s += 2;
        if (title.includes(k)) s += 3;
        if (desc.includes(k)) s += 1;
      }
      if (s > bestScore) { bestScore = s; best = c.label; }
    }
    return bestScore >= 4 ? best : '其他';
  }
  function tagAll(items) { items.forEach((v) => { v.type = classify(v); }); return items; }
  function counts(items) {
    const cnt = {};
    items.forEach((v) => { cnt[v.type] = (cnt[v.type] || 0) + 1; });
    return cnt;
  }
  /* 粗粒度意图：只保留有体量的一类内容（≥2 条且占比≥5%），避免细碎标签；「其他」仅占主体时才出现 */
  function buildIntents(items) {
    const cnt = counts(items), total = items.length || 1;
    const cats = Object.keys(cnt)
      .filter((k) => cnt[k] >= 2 && cnt[k] / total >= 0.05 && (k !== '其他' || cnt[k] / total >= 0.3))
      .sort((a, b) => cnt[b] - cnt[a]).slice(0, 5);
    return [{ label: '全部', count: items.length }].concat(cats.map((k) => ({ label: k, count: cnt[k] })));
  }
  /* 义项探针：搜索建议词 → 内容类型（仅取关键词之后的延伸部分） */
  const PROBE_MAP = [
    { re: /剧本杀|桌游|推理|复盘/, cat: '剧本杀·桌游' },
    { re: /电影|影视|纪录片/, cat: '影视·舞台' },
    { re: /电视剧|剧集/, cat: '影视·舞台' },
    { re: /演唱会|现场|live/, cat: '音乐' },
    { re: /游戏|电竞/, cat: '游戏·电竞' },
    { re: /舞蹈|翻跳/, cat: '舞蹈' },
    { re: /动漫|动画|番剧/, cat: '动画·二次元' },
    { re: /美食|做法|食谱/, cat: '生活·美食' },
    { re: /教学|教程/, cat: '知识·科普' }
  ];
  function probeIntents(terms, keyword) {
    const kw = (keyword || '').toLowerCase();
    const out = [];
    (terms || []).forEach((t) => {
      const low = String(t).toLowerCase();
      if (!low.startsWith(kw) || low === kw) return;
      const suffix = low.slice(kw.length).replace(/^[\s·:：-]+/, '');
      if (!suffix) return;
      const hit = PROBE_MAP.find((p) => p.re.test(suffix));
      if (hit && !out.some((x) => x.cat === hit.cat)) out.push({ cat: hit.cat, term: t });
    });
    return out;
  }
  /* 数据里已存在的类用本地过滤；数据里没有（或被体量阈值收起）的义项用探针限定检索 */
  function mergeProbes(intents, probes, probeCounts) {
    const out = intents.slice();
    (probes || []).forEach((p) => {
      if (out.some((x) => x.label === p.cat)) return;
      out.push({ label: p.cat, count: (probeCounts || {})[p.cat] || 0, probe: p.term });
    });
    return out;
  }
  function isPolysemous(intents, total, probes) {
    if ((probes || []).length) return true;
    const cats = intents.filter((x) => x.label !== '全部' && x.label !== '其他' && !x.probe);
    if (cats.length < 2 || !total) return false;
    return cats.filter((x) => x.count >= 2 && x.count / total >= 0.12).length >= 2;
  }
  /* 类型限定检索：关键词自带类型词（如「北国之春 剧本杀」）→ 识别内容类型，
     搜索页据此只给「全部 / 该类型」两个标签，全部不做分类过滤 */
  const QUALIFIERS = [
    { cat: '剧本杀·桌游', words: ['剧本杀', '桌游', '狼人杀', '谋杀之谜'] },
    { cat: '音乐', words: ['演唱会', '歌曲', '音乐', '翻唱', 'mv', '歌词', '简谱', '演奏'] },
    { cat: '影视·舞台', words: ['电影', '电视剧', '影视', '纪录片', '剪辑', '小品', '相声', '舞台'] },
    { cat: '游戏·电竞', words: ['游戏', '电竞', '攻略', '实况'] },
    { cat: '舞蹈', words: ['舞蹈', '翻跳'] },
    { cat: '动画·二次元', words: ['动漫', '动画', '番剧'] },
    { cat: '生活·美食', words: ['美食', '做法', '食谱'] },
    { cat: '知识·科普', words: ['教学', '教程', '科普', '解读'] }
  ];
  function qualifiedIntent(keyword) {
    const kw = String(keyword || '').trim();
    if (!kw) return null;
    const m = kw.match(/^(.+?)[\s·:：\-—]+(.+)$/);
    if (m) {
      const tail = m[2].trim().toLowerCase();
      for (const q of QUALIFIERS) if (q.words.some((w) => tail.includes(w))) return { cat: q.cat, base: m[1].trim() };
    }
    const low = kw.toLowerCase();
    for (const q of QUALIFIERS) for (const w of q.words) {
      if (low.endsWith(w) && low.length > w.length) return { cat: q.cat, base: kw.slice(0, kw.length - w.length).trim() };
    }
    return null;
  }
  function topTags(items, keyword, n) {
    const cnt = {};
    const kw = (keyword || '').toLowerCase();
    items.forEach((v) => (v.tags || []).forEach((t) => {
      if (!t || t.toLowerCase().includes(kw) || kw.includes(t.toLowerCase())) return;
      cnt[t] = (cnt[t] || 0) + 1;
    }));
    return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, n || 8).map((t) => ({ tag: t, count: cnt[t] }));
  }
  window.IA_CLASSIFY = { CATS, COLOR, classify, tagAll, counts, buildIntents, probeIntents, mergeProbes, isPolysemous, qualifiedIntent, topTags, colorFor: (l) => COLOR[l] || '#9499a0' };
})();