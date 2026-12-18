/* 数据层：频道定义 + B站真实数据快照（live-data.js）。
   页面优先通过本地服务实时检索B站；离线时回退到本快照（均为真实视频，含BV号/标签/分区）。
   频道顺序/链接、右侧入口与首页公告轮播均取自B站首页保存件（before/…首页.html）。 */
(function () {
  const L = window.IA_LIVE || { capturedAt: null, popular: [], searches: {}, hot: [] };
  /* 双行列优先排布：DOM 相邻两项 = 视觉上下两行（与B站一致） */
  const channels = [
    { id: '番剧', url: 'https://www.bilibili.com/anime/', desc: '连载番剧正片与 PV，按季度新番时间表聚合。', tags: ['新番', '正片', 'PV'] },
    { id: '电影', url: 'https://www.bilibili.com/movie/', desc: '院线电影与网络电影的正片、预告和幕后纪录片。', tags: ['正片', '预告', '幕后'], note: '只收正片与官方物料；想看解说、混剪二创请去「影视」频道。' },
    { id: '国创', url: 'https://www.bilibili.com/guochuang/', desc: '国产动画正片、作画集锦与打戏混剪。', tags: ['国漫', '作画', '打戏'] },
    { id: '电视剧', url: 'https://www.bilibili.com/tv/', desc: '剧集正片、分集 cut 与官方花絮，按剧目聚合。', tags: ['正片', 'cut', '花絮'], note: '追剧与名场面 cut 在这里；整剧解说、盘点请去「影视」频道。' },
    { id: '综艺', url: 'https://www.bilibili.com/variety/', desc: '综艺正片、观察室切片与舞台纯享版。', tags: ['正片', '切片', '纯享'] },
    { id: '纪录片', url: 'https://www.bilibili.com/documentary/', desc: '人文、自然与社会纪实长片。', tags: ['人文', '自然', '纪实'] },
    { id: '动画', url: 'https://www.bilibili.com/c/douga/', desc: '独立动画、定格动画与短片创作。', tags: ['短片', '定格', '原创'] },
    { id: '游戏', url: 'https://www.bilibili.com/c/game/', desc: '实况、速通路线讲解与赛事复盘。', tags: ['实况', '速通', '复盘'] },
    { id: '鬼畜', url: 'https://www.bilibili.com/c/kichiku/', desc: '人力踩点、音 MAD 与节奏二创。', tags: ['踩点', '音MAD', '整活'] },
    { id: '音乐', url: 'https://www.bilibili.com/c/music/', desc: '现场 live、翻唱与原创音乐作品。', tags: ['现场', '翻唱', '原创'] },
    { id: '舞蹈', url: 'https://www.bilibili.com/c/dance/', desc: '编舞作品、练习室版本与翻跳。', tags: ['编舞', '练习室', '翻跳'] },
    { id: '影视', url: 'https://www.bilibili.com/c/cinephile/', desc: '影视解说、混剪二创、影评盘点与演技拆解。', tags: ['解说', '混剪', '影评'], note: '不含正片；想看正片请进「电影 / 电视剧」频道。' },
    { id: '娱乐', url: 'https://www.bilibili.com/c/ent/', desc: '明星专访、演技拆解与舞台对谈。', tags: ['专访', '拆解', '对谈'] },
    { id: '知识', url: 'https://www.bilibili.com/c/knowledge/', desc: '财经、社科与通识科普，把一件事讲透。', tags: ['财经', '社科', '通识'] },
    { id: '科技数码', url: 'https://www.bilibili.com/c/tech/', desc: '数码评测、产业解读与硬核科普。', tags: ['评测', '产业', '科普'] },
    { id: '资讯', url: 'https://www.bilibili.com/c/information/', desc: '热点、环球与社会民生资讯短视频。', tags: ['热点', '环球', '民生'] },
    { id: '美食', url: 'https://www.bilibili.com/c/food/', desc: '美食制作、探店与一人食记录。', tags: ['制作', '探店', '日常'] },
    { id: '小剧场', url: 'https://www.bilibili.com/c/shortplay/', desc: '短剧、小剧场与剧情向短片。', tags: ['短剧', '剧情', '短片'] },
    { id: '汽车', url: 'https://www.bilibili.com/c/car/', desc: '新车评测、用车知识与赛车文化。', tags: ['评测', '用车', '赛车'] },
    { id: '时尚美妆', url: 'https://www.bilibili.com/c/fashion/', desc: '穿搭、美妆教程与时尚资讯。', tags: ['穿搭', '美妆', '资讯'] },
    { id: '体育运动', url: 'https://www.bilibili.com/c/sports/', desc: '赛事集锦、运动教学与健身记录。', tags: ['赛事', '教学', '健身'] }
  ];
  /* 「更多」展开的隐藏分区（B站同样收在更多面板里） */
  const moreChannels = [
    { id: '动物', url: 'https://www.bilibili.com/c/animal/', desc: '萌宠、野生动物与救助记录。', tags: ['萌宠', '野生', '救助'] },
    { id: 'vlog', url: 'https://www.bilibili.com/c/vlog/', desc: '日常 vlog、生活记录与随拍。', tags: ['日常', '记录', '随拍'] },
    { id: '绘画', url: 'https://www.bilibili.com/c/painting/', desc: '板绘、手绘过程与绘画教学。', tags: ['板绘', '手绘', '教学'] },
    { id: '人工智能', url: 'https://www.bilibili.com/c/ai/', desc: 'AI 工具实测、模型解读与应用教程。', tags: ['实测', '模型', '教程'] },
    { id: '家装房产', url: 'https://www.bilibili.com/c/home/', desc: '装修改造、家居好物与看房记录。', tags: ['装修', '家居', '看房'] },
    { id: '户外', url: 'https://www.bilibili.com/c/outdoors/', desc: '露营、徒步与户外探险。', tags: ['露营', '徒步', '探险'] },
    { id: '健身', url: 'https://www.bilibili.com/c/gym/', desc: '训练计划、动作讲解与饮食管理。', tags: ['训练', '动作', '饮食'] },
    { id: '手工', url: 'https://www.bilibili.com/c/handmake/', desc: '手作、模型与 DIY 改造。', tags: ['手作', '模型', 'DIY'] },
    { id: '旅游出行', url: 'https://www.bilibili.com/c/travel/', desc: '旅行攻略、城市漫游与出行记录。', tags: ['攻略', '漫游', '出行'] },
    { id: '三农', url: 'https://www.bilibili.com/c/rural/', desc: '乡村生活、种植养殖与农产记录。', tags: ['乡村', '种植', '养殖'] }
  ].map((c) => Object.assign({}, c, { more: true }));
  const allChannels = channels.concat(moreChannels);
  const channelMap = {
    '番剧': '番剧', '国创': '国创', '动画': '动画', 'MAD·AMV': '动画', 'MAD': '动画', 'AMV': '动画',
    '综艺': '综艺', '娱乐': '娱乐', '明星': '娱乐', '鬼畜调教': '鬼畜', '音MAD': '鬼畜', '鬼畜': '鬼畜',
    '舞蹈': '舞蹈', '科技': '科技数码', '科技数码': '科技数码', '数码': '科技数码', '软件应用': '科技数码',
    '音乐': '音乐', 'MV': '音乐', '音乐综合': '音乐', '翻唱': '音乐', '演奏': '音乐', '音乐教学': '音乐',
    '原创音乐': '音乐', 'VOCALOID·UTAU': '音乐',
    '电影': '电影', '电视剧': '电视剧', '纪录片': '纪录片', '影视剪辑': '影视', '预告·资讯': '影视', '影视': '影视',
    '短剧': '小剧场', '小剧场': '小剧场',
    '网络游戏': '游戏', '单机游戏': '游戏', '电子竞技': '游戏', '桌游': '游戏', '游戏': '游戏', 'GMV': '游戏',
    '知识': '知识', '社科·法律·心理': '知识', '财经': '知识', '校园学习': '知识', '科学科普': '知识',
    '资讯': '资讯', '热点': '资讯', '环球': '资讯', '社会': '资讯', '民生': '资讯',
    '美食': '美食', '美食制作': '美食', '美食侦探': '美食', '美食圈': '美食',
    '汽车': '汽车', '汽车生活': '汽车', '赛车': '汽车',
    '时尚': '时尚美妆', '时尚美妆': '时尚美妆', '美妆': '时尚美妆', '穿搭': '时尚美妆',
    '运动': '体育运动', '体育运动': '体育运动', '篮球': '体育运动', '足球': '体育运动',
    '日常': 'vlog', '生活': 'vlog', 'vlog': 'vlog', '出行': '旅游出行', '旅游': '旅游出行', '旅行': '旅游出行',
    '手工': '手工', '绘画': '绘画', '动物': '动物', '人工智能': '人工智能', '家装房产': '家装房产',
    '户外': '户外', '健身': '健身', '三农': '三农'
  };
  /* 首页公告轮播：B站首页保存件中的真实活动 / 番剧 / 直播 / 公告横幅（封面已本地化） */
  const banners = [
    { title: '流萤Bonly同人接力应援上线中！', kind: '活动', url: 'https://www.bilibili.com/festival/FireflyBonly?bvid=BV1pS1Rz4Ez8', img: 'assets/img/home-banner-01.jpg', tone: 'rgb(64,42,48)' },
    { title: '他们也姓秦，会是我的亲人吗？', kind: '番剧', url: 'https://www.bilibili.com/bangumi/play/ep6613858', img: 'assets/img/home-banner-02.jpg', tone: 'rgb(43,36,41)' },
    { title: '美国福尔摩斯越狱大挑战！', kind: '视频', url: 'https://www.bilibili.com/video/BV1NhCFzNEKG', img: 'assets/img/home-banner-03.jpg', tone: 'rgb(30,30,30)' },
    { title: '这个世界，真的有魔法！', kind: '番剧', url: 'https://www.bilibili.com/bangumi/play/ep8612096', img: 'assets/img/home-banner-04.jpg', tone: 'rgb(53,41,30)' },
    { title: '快来领取你的专属学生卡吧！', kind: '活动', url: 'https://www.bilibili.com/blackboard/era/4nZq7rXAdFCE51aU.html?csource=activity_1208_banner', img: 'assets/img/home-banner-05.jpg', tone: 'rgb(10,39,77)' },
    { title: '我不为取悦所有人而生', kind: '番剧', url: 'https://www.bilibili.com/bangumi/play/ep8566257', img: 'assets/img/home-banner-06.jpg', tone: 'rgb(53,18,15)' },
    { title: '2026英雄联盟解说主持杯', kind: '直播', url: 'https://live.bilibili.com/6?live_from=81001', img: 'assets/img/home-banner-07.jpg', tone: 'rgb(62,93,123)' },
    { title: 'B站集结号已发出，投稿赢奖金！', kind: '公告', url: 'https://www.bilibili.com/blackboard/era/fekZlGAeDaCKzZtL.html', img: 'assets/img/home-banner-08.jpg', tone: 'rgb(11,18,5)' }
  ];
  /* 分类栏右侧入口（B站同序：专栏/直播/活动/课堂/社区中心/新歌热榜） */
  const channelRight = [
    { id: '专栏', url: 'https://www.bilibili.com/read/home/', icon: 'edit' },
    { id: '直播', url: 'https://live.bilibili.com/', icon: 'play' },
    { id: '活动', url: 'https://www.bilibili.com/blackboard/era/reward-activity-list-page.html#/list', icon: 'crown' },
    { id: '课堂', url: 'https://www.bilibili.com/cheese/?csource=common_hp_channelclass_icon', icon: 'folder' },
    { id: '社区中心', url: 'https://www.bilibili.com/blackboard/activity-5zJxM3spoS.html', icon: 'msg' },
    { id: '新歌热榜', url: 'https://music.bilibili.com/pc/music-center/', icon: 'star' }
  ];
  const fallbackHot = ['北国之春', '周杰伦', '舌尖上的中国', '国创 打戏', '昭和歌谣', 'AI 产业链', '定格动画', '法庭戏', '民乐开源', '速通世界纪录'];
  window.IA_DATA = {
    channels, allChannels, channelMap, banners, channelRight, live: L,
    hotSearch: (L.hot && L.hot.length) ? L.hot : fallbackHot,
    channelOf: (tname) => channelMap[tname] || null,
    channelURL: (id) => { const c = allChannels.find((x) => x.id === id); return c ? c.url : 'https://www.bilibili.com/'; }
  };
})();