/* ==================== HANDCRAFTED COHESIVE SHOWCASE READING EXAMS (4 BUILT-IN DECKS) ==================== */
// One publication-grade, 100% coherent demo reading exam per English exam track:
//   - kaoyan_en1 (考研英语一)
//   - kaoyan_en2 (考研英语二)
//   - cet6       (大学英语六级)
//   - cet4       (大学英语四级)
// Every sentence carries an exact 1-to-1 authentic Chinese translation in `sentenceMap` so
// offline word-gloss, multi-sentence translation (with anti-spoiler masking), and Answer Panel all shine.

(function () {
  function mkItem(w, pos, m, ph = '', c = '') {
    return { w, p: pos, pos, m, ph, c, uid: 'demo_' + w.toLowerCase().replace(/[^a-z]/g, '') };
  }

  function compileShowcasePaper(def, subjectName) {
    const LETTERS = 'ABCDEFGHIJKLMNO';
    const PERM = [5, 11, 1, 8, 3, 10, 0, 6, 9, 2, 7, 4];
    const orderedBank = def.bank.length === 12
      ? PERM.map(i => def.bank[i])
      : def.bank.slice();
    const bankWords = orderedBank.map((b, idx) => ({
      letter: LETTERS[idx],
      word: b.word,
      base: b.base || b.word,
      pos: b.pos,
      mean: b.mean,
      uid: 'demo_' + (b.base || b.word).toLowerCase(),
    }));

    const secAItems = [];
    const secAParagraphs = [[], []];
    const sentenceMap = [];

    def.secA.forEach((s, idx) => {
      const qnum = 26 + idx;
      const bw = bankWords.find(x => x.word.toLowerCase() === s.ans.toLowerCase());
      const ansLetter = bw ? bw.letter : 'A';
      const item = mkItem(s.base || s.ans, s.pos, s.mean, s.ph || '', s.colloc || '');
      secAItems.push({
        qnum,
        item,
        tier: idx < 3 ? 'no' : (idx < 6 ? 'mid' : 'ok'),
        sentence: `${s.before}${s.ans}${s.after}`,
        cn: s.cn,
        matchedForm: s.ans,
        before: s.before,
        after: s.after,
        ansLetter,
      });
      const pIdx = idx < 4 ? 0 : 1;
      secAParagraphs[pIdx].push({ idx, qnum, lead: '', before: s.before, after: s.after });
      sentenceMap.push({
        en: `${s.before}${s.ans}${s.after}`,
        enBlanked: `${s.before}______ (${qnum})${s.after}`,
        cn: s.cn,
        isBlank: true,
        qnum,
        blankMeaning: s.mean,
        order: idx,
      });
    });

    const secCParagraphs = def.secCParas.map((para, pi) =>
      para.map((seg, si) => {
        sentenceMap.push({
          en: seg.en,
          cn: seg.cn,
          isBlank: false,
          qnum: 46 + pi,
          order: 100 + pi * 10 + si,
        });
        return { lead: '', sent: seg.en, word: seg.pivot || '', qnum: 46 + pi };
      })
    );

    const secCQuestions = def.secCQuestions.map((q, idx) => {
      const qnum = 46 + idx;
      const item = mkItem(q.word, q.pos, q.mean, q.ph || '', q.colloc || '');
      const options = q.options.map((txt, oi) => {
        const lt = 'ABCD'[oi];
        return { letter: lt, text: txt, ok: lt === q.ans, uid: item.uid };
      });
      return {
        qnum,
        paraNum: q.paraNum,
        item,
        tier: idx < 2 ? 'no' : (idx < 4 ? 'mid' : 'ok'),
        stem: `${qnum}. ${q.stem}`,
        options,
        ansLetter: q.ans,
        sent: q.sent,
        cn: q.cn,
      };
    });

    const secBParas = (def.secBParas || []).map((p, pi) => {
      const label = 'ABCDEFGH'[pi] || String(pi + 1);
      if (p.en && p.cn) {
        sentenceMap.push({ en: p.en, cn: p.cn, isBlank: false, qnum: 36 + pi, order: 50 + pi });
      }
      return { label, en: p.en, cn: p.cn, pivot: p.pivot || '' };
    });
    const secBQuestions = (def.secBQuestions || []).map((q, idx) => ({
      qnum: 36 + idx,
      stmt: q.stmt,
      ans: q.ans,
      cn: q.cn || '',
      hint: q.hint || '',
      word: q.word || '',
    }));
    const secDTrans = (def.secDTrans || []).map((t, idx) => ({
      qnum: 51 + idx,
      kind: t.kind || (idx === 0 ? 'short' : 'long'),
      en: t.en,
      cn: t.cn,
      keyPoints: t.keyPoints || [],
      word: t.word || '',
      pos: t.pos || '',
      mean: t.mean || '',
    }));

    return {
      id: 'showcase_' + def.key,
      isShowcase: true,
      showcaseTitle: def.title,
      showcaseTag: def.tag,
      subjectName: subjectName || def.defaultDeckName,
      tabTitle: def.tag,
      secAItems,
      secAParagraphs,
      bankWords,
      secBParas,
      secBQuestions,
      secCParagraphs,
      secCQuestions,
      secDTrans,
      secEWriting: null,
      sentenceMap,
      extra: [],
      stats: { no: 5, mid: 5, ok: 3, fresh: 0 },
      wrongWords: [],
      fuzzyWords: [],
      answersA: {},
      answersB: {},
      answersC: {},
      answersTrans: {},
      writingAnswer: '',
      submitted: false,
      started: false,
      covered: [],
      sourceMeta: { direct: true, todayCount: 0, historySupCount: 0, deckSupCount: 0, srsBadge: def.tag },
    };
  }

  /* ==================== 1. 考研英语一（深度学术与城市人文） ==================== */
  const KAOYAN_EN1 = {
    key: 'kaoyan_en1',
    defaultDeckName: '考研英一全量',
    tag: '考研英一 · 官方体验卷',
    title: '数字时代的深度阅读与城市微气候设计',
    bank: [
      { word: 'fragmented', base: 'fragment', pos: 'adj.', mean: '碎片化的；支离破碎的' },
      { word: 'sustained', base: 'sustain', pos: 'adj.', mean: '持续的；持久的' },
      { word: 'skim', base: 'skim', pos: 'v.', mean: '略读；浏览' },
      { word: 'nuance', base: 'nuance', pos: 'n.', mean: '细微差别；微妙之处' },
      { word: 'cultivate', base: 'cultivate', pos: 'v.', mean: '培养；培育' },
      { word: 'deliberately', base: 'deliberate', pos: 'adv.', mean: '刻意地；深思熟虑地' },
      { word: 'cognitive', base: 'cognitive', pos: 'adj.', mean: '认知的；思维的' },
      { word: 'resilience', base: 'resilience', pos: 'n.', mean: '韧性；恢复力' },
      { word: 'abruptly', base: 'abrupt', pos: 'adv.', mean: '突然地；唐突地' },
      { word: 'trivial', base: 'trivial', pos: 'adj.', mean: '琐碎的；微不足道的' },
      { word: 'obsolete', base: 'obsolete', pos: 'adj.', mean: '过时的；淘汰的' },
      { word: 'compel', base: 'compel', pos: 'v.', mean: '迫使；强迫' },
    ],
    secA: [
      {
        before: 'In an era dominated by short-form feeds, human attention has become increasingly ',
        ans: 'fragmented', base: 'fragment', pos: 'adj.', ph: '/ˈfræɡmentɪd/', mean: '碎片化的；支离破碎的',
        after: ', making it harder for readers to stay immersed in complex arguments.',
        cn: '在短视频与信息流主导的时代，人类的注意力变得日益碎片化，读者越来越难沉浸在复杂的论证之中。',
      },
      {
        before: 'When confronted with dense academic prose, many students instinctively ',
        ans: 'skim', base: 'skim', pos: 'v.', ph: '/skɪm/', mean: '略读；快速浏览',
        after: ' across headings and keywords rather than following the logical thread sentence by sentence.',
        cn: '面对晦涩密集的学术文章时，许多学生会本能地略读标题和关键词，而不是逐句追踪文章的逻辑脉络。',
      },
      {
        before: 'While rapid scanning is useful for locating facts, it often causes readers to overlook the subtle ',
        ans: 'nuance', base: 'nuance', pos: 'n.', ph: '/ˈnjuːɑːns/', mean: '细微差别；微妙之处',
        after: ' embedded in an author’s tone and qualifications.',
        cn: '虽然快速扫读有助于定位事实信息，但它往往会让读者忽略作者语气与限定条件中所蕴含的细微差别。',
      },
      {
        before: 'Neuroscientists warn that without ',
        ans: 'sustained', base: 'sustain', pos: 'adj.', ph: '/səˈsteɪnd/', mean: '持续的；持久不懈的',
        after: ' engagement with long texts, the neural circuits responsible for deep inference gradually weaken.',
        cn: '神经科学家警告称，如果缺乏对长文本的持续投入，负责深度推理的神经回路就会逐渐弱化。',
      },
      {
        before: 'Fortunately, deep reading is not an innate gift but a ',
        ans: 'cognitive', base: 'cognitive', pos: 'adj.', ph: '/ˈkɒɡnətɪv/', mean: '认知的；思维的',
        after: ' habit that can be rebuilt at any age.',
        cn: '幸运的是，深度阅读并非与生俱来的天赋，而是一种在任何年龄都可以重建的认知习惯。',
      },
      {
        before: 'Educators recommend setting aside distraction-free intervals to ',
        ans: 'cultivate', base: 'cultivate', pos: 'v.', ph: '/ˈkʌltɪveɪt/', mean: '培养；养成',
        after: ' patience for layered essays and classic monographs.',
        cn: '教育工作者建议每天留出免受打扰的专注时段，以培养阅读多层次论文与经典专著的耐心。',
      },
      {
        before: 'By annotating margins by hand and ',
        ans: 'deliberately', base: 'deliberate', pos: 'adv.', ph: '/dɪˈlɪbərətli/', mean: '刻意地；有意识地',
        after: ' pausing to paraphrase difficult clauses, learners turn passive viewing into active comprehension.',
        cn: '通过在页边亲手做批注，并有意识地停下来转述难句，学习者便能把被动浏览转化为主动理解。',
      },
      {
        before: 'Over months of practice, such quiet discipline fosters intellectual ',
        ans: 'resilience', base: 'resilience', pos: 'n.', ph: '/rɪˈzɪliəns/', mean: '韧性；恢复力',
        after: ' in an otherwise noisy digital landscape.',
        cn: '经过数月坚持，这种安静的自律会在嘈杂的数字环境中滋养出宝贵的思维韧性。',
      },
    ],
    secCParas: [
      [
        { en: 'For decades, gleaming glass skyscrapers were celebrated as unmistakable emblems of urban progress.', cn: '几十年来，熠熠生辉的玻璃摩天大楼一直被奉为城市进步无可争议的象征。', pivot: 'emblems' },
        { en: 'Yet as summers grow relentlessly hotter, urban planners are confronting an uncomfortable paradox: the very facades designed to project modernity often trap heat and amplify street-level temperatures.', cn: '然而随着夏季变得酷热难耐，城市规划者正面临一个尴尬的悖论：那些原本用来彰显现代感的外立面，往往会锁住热量并放大街道层面的温度。', pivot: 'paradox' },
        { en: 'A growing body of climate research suggests that restoring pedestrian comfort depends less on mechanical cooling and more on redesigning the urban microclimate itself.', cn: '越来越多的气候研究表明，恢复行人的体感舒适度与其依赖机械制冷，不如重新设计城市微气候本身。', pivot: 'microclimate' },
      ],
      [
        { en: 'Historically, Mediterranean and East Asian cities survived intense summers through passive architectural wisdom rather than energy-hungry air conditioners.', cn: '从历史上看，地中海和东亚城市依靠的是被动式建筑智慧，而非高能耗空调来熬过酷暑。', pivot: 'passive' },
        { en: 'Narrow shaded alleys, recessed courtyards, and overhanging eaves worked together to block direct solar radiation while channeling evening breezes through residential quarters.', cn: '狭窄遮阴的巷道、下沉式庭院与深挑檐协同作用，既挡住了阳光直射，又将傍晚的微风引入居住街区。', pivot: 'radiation' },
        { en: 'Modern designers who dismissed these vernacular features as outdated are now rediscovering their remarkable efficiency in lowering ambient heat by several degrees.', cn: '那些曾将这些乡土建筑特色斥为过时的现代设计师，如今正重新发现它们在将环境温度降低数度方面的惊人效率。', pivot: 'vernacular' },
      ],
      [
        { en: 'Critics sometimes contend that incorporating dense tree canopies and shaded arcades slows commercial turnover or reduces rentable glass frontage.', cn: '批评者有时辩称，引入茂密的树冠和遮阴连廊会拖慢商业周转，或减少可供出租的玻璃沿街面积。', pivot: 'contend' },
        { en: 'However, retail studies from Singapore and Barcelona reveal the opposite: pedestrians linger nearly forty percent longer on tree-lined streets, boosting neighborhood vitality.', cn: '然而来自新加坡和巴塞罗那的零售研究却揭示了相反的结果：行人在绿树成荫的街道上停留的时间长出近四成，反而提升了街区活力。', pivot: 'linger' },
        { en: 'Ultimately, a truly futuristic city is not one sealed behind climate-controlled glass, but one generous enough to offer shade in the open air.', cn: '归根结底，一座真正面向未来的城市，不是被封闭在恒温玻璃后的空间，而是一座慷慨到能在户外提供绿荫的城市。', pivot: 'generous' },
      ],
    ],
    secCQuestions: [
      {
        paraNum: 1, word: 'paradox', pos: 'n.', ph: '/ˈpærədɒks/', mean: '悖论；自相矛盾的情况',
        stem: 'What paradox regarding glass skyscrapers is highlighted in Paragraph 1?',
        options: [
          'They symbolize urban advancement yet worsen outdoor street heat.',
          'They require minimal glass frontage yet cost far more to construct.',
          'They rely entirely on natural breezes yet block urban sunlight.',
          'They improve indoor comfort while lowering energy consumption.',
        ],
        ans: 'A',
        sent: 'the very facades designed to project modernity often trap heat and amplify street-level temperatures.',
        cn: '那些原本用来彰显现代感的外立面，往往会锁住热量并放大街道层面的温度。',
      },
      {
        paraNum: 2, word: 'vernacular', pos: 'adj.', ph: '/vəˈnækjələ(r)/', mean: '本土的；传统乡土建筑的',
        stem: 'The word "vernacular" in Paragraph 2 most likely refers to architectural features that are ____.',
        options: [
          'imported from high-tech commercial hubs',
          'rooted in traditional local building practices',
          'dependent on automated cooling equipment',
          'restricted to uninhabited coastal zones',
        ],
        ans: 'B',
        sent: 'Modern designers who dismissed these vernacular features as outdated are now rediscovering their remarkable efficiency.',
        cn: '那些曾将这些乡土建筑特色斥为过时的现代设计师，如今正重新发现它们的惊人效率。',
      },
      {
        paraNum: 2, word: 'passive', pos: 'adj.', ph: '/ˈpæsɪv/', mean: '被动式的；非机械能耗的',
        stem: 'How did historical cities in the Mediterranean and East Asia cope with hot summers?',
        options: [
          'By expanding wide glass avenues to reflect sunlight',
          'By combining shaded geometry with natural airflow',
          'By relocating residential quarters underground',
          'By installing early forms of mechanical ventilation',
        ],
        ans: 'B',
        sent: 'Narrow shaded alleys, recessed courtyards, and overhanging eaves worked together to block direct solar radiation while channeling evening breezes.',
        cn: '狭窄遮阴的巷道、下沉式庭院与深挑檐协同作用，既挡住了阳光直射，又将傍晚的微风引入居住街区。',
      },
      {
        paraNum: 3, word: 'linger', pos: 'v.', ph: '/ˈlɪŋɡə(r)/', mean: '流连；停留',
        stem: 'What do the retail studies from Singapore and Barcelona demonstrate?',
        options: [
          'Tree canopies inevitably harm storefront visibility and revenue.',
          'Shaded public streets encourage longer visits and livelier commerce.',
          'Shoppers strongly prefer air-conditioned glass malls over streets.',
          'Commercial turnover depends solely on reducing pedestrian density.',
        ],
        ans: 'B',
        sent: 'pedestrians linger nearly forty percent longer on tree-lined streets, boosting neighborhood vitality.',
        cn: '行人在绿树成荫的街道上停留的时间长出近四成，反而提升了街区活力。',
      },
      {
        paraNum: 3, word: 'generous', pos: 'adj.', ph: '/ˈdʒenərəs/', mean: '慷慨的；宽裕的',
        stem: 'Which statement best captures the author’s conclusion about future cities?',
        options: [
          'Urban progress should prioritize sealed climate-controlled towers.',
          'Historical urban layouts cannot adapt to modern climate change.',
          'Human-centered outdoor shade defines genuine urban modernity.',
          'Glass architecture should be legally banned in metropolitan centers.',
        ],
        ans: 'C',
        sent: 'Ultimately, a truly futuristic city is not one sealed behind climate-controlled glass, but one generous enough to offer shade in the open air.',
        cn: '归根结底，一座真正面向未来的城市，不是被封闭在恒温玻璃后的空间，而是一座慷慨到能在户外提供绿荫的城市。',
      },
    ],
    secBParas: [
      { label: 'A', en: 'Open-data initiatives have allowed independent historians to cross-check municipal climate logs dating back over a century.', cn: '开放数据计划使独立历史学家能够交叉核对追溯至一个多世纪前的市政气候档案。', pivot: 'cross-check' },
      { label: 'B', en: 'Street-level thermal sensors mounted on public buses now map neighborhood heat islands block by block in real time.', cn: '安装在公交车上的街道级热传感器如今可以逐街区实时绘制社区热岛分布图。', pivot: 'sensors' },
      { label: 'C', en: 'Community planting grants reward residents who replace heat-trapping asphalt driveways with permeable gravel and native shrubs.', cn: '社区绿化补贴奖励那些用透水砾石和本土灌木替换吸热沥青车道的居民。', pivot: 'permeable' },
      { label: 'D', en: 'Updated building codes in several capitals now require new office towers to allocate at least fifteen percent of their ground footprint to shaded public plazas.', cn: '多国首都修订后的建筑规范如今要求新建办公楼至少将百分之十五的底层占地规划为遮阴公共广场。', pivot: 'allocate' },
    ],
    secBQuestions: [
      { stmt: 'Mobile transit vehicles are being enlisted to track urban temperature variations across districts.', ans: 'B', word: 'sensors', cn: '公共交通车辆正被用于实时追踪各街区的城市温度差异。', hint: '对应 [B] 段 public buses + thermal sensors' },
      { stmt: 'Revised municipal regulations mandate shaded ground-level space in new commercial developments.', ans: 'D', word: 'allocate', cn: '修订后的市政法规要求新建商业项目预留底层遮阴空间。', hint: '对应 [D] 段 building codes + allocate shaded public plazas' },
      { stmt: 'Financial incentives encourage homeowners to swap dark paved yards for cooling greenery.', ans: 'C', word: 'permeable', cn: '资金激励措施鼓励房主把深色硬质铺装换成降温绿植。', hint: '对应 [C] 段 planting grants + replace asphalt' },
      { stmt: 'Publicly accessible archives enable researchers to verify long-term historical weather records.', ans: 'A', word: 'cross-check', cn: '向公众开放的档案使研究者能够核实长期历史气象记录。', hint: '对应 [A] 段 Open-data + municipal climate logs' },
    ],
    secDTrans: [
      {
        kind: 'short', word: 'nuance', pos: 'n.', mean: '细微差别',
        en: 'Rapid scanning often causes readers to overlook the subtle nuance embedded in an author’s tone.',
        cn: '快速扫读往往会让读者忽略作者语气中所蕴含的细微差别。',
        keyPoints: ['overlook = 忽略', 'subtle nuance = 细微差别', 'embedded in = 蕴含于…之中'],
      },
      {
        kind: 'long', word: 'paradox', pos: 'n.', mean: '悖论',
        en: 'Urban planners are confronting an uncomfortable paradox: the very facades designed to project modernity often trap heat and amplify street-level temperatures, forcing cities to rediscover passive architectural wisdom.',
        cn: '城市规划者正面临一个尴尬的悖论：那些原本用来彰显现代感的建筑外立面往往会锁住热量、加剧街道升温，这迫使城市重新发掘被动式建筑智慧。',
        keyPoints: ['the very facades = 正是那些外立面', 'project modernity = 彰显现代感', 'amplify = 放大/加剧', 'forcing... 现在分词表结果'],
      },
    ],
  };

  /* ==================== 2. 考研英语二（职场趋势与理性消费） ==================== */
  const KAOYAN_EN2 = {
    key: 'kaoyan_en2',
    defaultDeckName: '考研英二全量',
    tag: '考研英二 · 官方体验卷',
    title: '混合办公与理性消费时代的新商业逻辑',
    bank: [
      { word: 'flexibility', base: 'flexibility', pos: 'n.', mean: '灵活性；弹性' },
      { word: 'commute', base: 'commute', pos: 'n./v.', mean: '通勤；上下班往返' },
      { word: 'mentorship', base: 'mentorship', pos: 'n.', mean: '导师指导；传帮带' },
      { word: 'spontaneous', base: 'spontaneous', pos: 'adj.', mean: '自发的；即兴的' },
      { word: 'autonomy', base: 'autonomy', pos: 'n.', mean: '自主权；自治' },
      { word: 'structured', base: 'structure', pos: 'adj.', mean: '结构化的；有条理的' },
      { word: 'transparent', base: 'transparent', pos: 'adj.', mean: '透明的；清晰的' },
      { word: 'sustainable', base: 'sustainable', pos: 'adj.', mean: '可持续的；长久的' },
      { word: 'rigid', base: 'rigid', pos: 'adj.', mean: '僵化的；刻板的' },
      { word: 'reluctant', base: 'reluctant', pos: 'adj.', mean: '不情愿的；勉强的' },
      { word: 'vanish', base: 'vanish', pos: 'v.', mean: '消失；不见' },
      { word: 'excessive', base: 'excessive', pos: 'adj.', mean: '过度的；过多的' },
    ],
    secA: [
      {
        before: 'For many young graduates entering the job market, schedule ',
        ans: 'flexibility', base: 'flexibility', pos: 'n.', ph: '/ˌfleksəˈbɪləti/', mean: '灵活性；弹性',
        after: ' now ranks nearly as high as starting salary.',
        cn: '对许多初入职场的年轻毕业生而言，工作时间的灵活性如今几乎与起薪同等重要。',
      },
      {
        before: 'Cutting a two-hour daily ',
        ans: 'commute', base: 'commute', pos: 'n.', ph: '/kəˈmjuːt/', mean: '通勤；上下班往返',
        after: ' frees up precious hours for exercise, further study, and genuine rest.',
        cn: '省去每天两小时的通勤，能腾出宝贵的时间用于锻炼、深造和真正的休息。',
      },
      {
        before: 'Yet human-resources surveys reveal a subtle drawback for newcomers: remote work can quietly erode informal ',
        ans: 'mentorship', base: 'mentorship', pos: 'n.', ph: '/ˈmentɔːʃɪp/', mean: '导师指导；传帮带',
        after: ' from experienced colleagues.',
        cn: '然而人力资源调查揭示了对新人而言的一个隐性短板：远程办公可能会悄然削弱资深同事非正式的传帮带。',
      },
      {
        before: 'In shared offices, juniors learn rapidly through ',
        ans: 'spontaneous', base: 'spontaneous', pos: 'adj.', ph: '/spɒnˈteɪniəs/', mean: '自发的；即兴的',
        after: ' desk-side questions that rarely feel important enough to schedule as a formal video call.',
        cn: '在共享办公室里，新人可以通过工位旁自发的随口请教快速成长，而这类小问题往往显得不够正式，不至于专门约一场视频会议。',
      },
      {
        before: 'Smart employers therefore avoid forcing an all-or-nothing choice between office presence and personal ',
        ans: 'autonomy', base: 'autonomy', pos: 'n.', ph: '/ɔːˈtɒnəmi/', mean: '自主权；独立性',
        after: '.',
        cn: '因此，聪明的雇主不会在坐班和个人自主权之间强迫员工二选一。',
      },
      {
        before: 'Instead, they pair two collaborative in-office days with ',
        ans: 'structured', base: 'structure', pos: 'adj.', ph: '/ˈstrʌktʃəd/', mean: '结构化的；有条理的',
        after: ' feedback check-ins during remote days.',
        cn: '相反，他们把每周两天的线下协作日与远程办公期间有条理的反馈例会结合起来。',
      },
      {
        before: 'Clear goals and ',
        ans: 'transparent', base: 'transparent', pos: 'adj.', ph: '/trænsˈpærənt/', mean: '透明的；清晰公开的',
        after: ' performance standards ensure that promotions reward actual impact rather than mere visibility.',
        cn: '清晰的目标与透明的绩效标准能确保晋升奖励的是真实产出，而不仅仅是“在工位露脸”。',
      },
      {
        before: 'When designed thoughtfully, hybrid work creates a far more ',
        ans: 'sustainable', base: 'sustainable', pos: 'adj.', ph: '/səˈsteɪnəbl/', mean: '可持续的；长久的',
        after: ' rhythm for both early-career growth and long-term well-being.',
        cn: '只要设计得当，混合办公就能为早期职业成长与长期身心健康建立起更具可持续性的节奏。',
      },
    ],
    secCParas: [
      [
        { en: 'Over the past five years, consumer analysts have observed a quiet shift in how urban households spend disposable income.', cn: '过去五年间，消费分析师观察到城市家庭支配可自由支配收入的方式正在悄然转变。', pivot: 'disposable' },
        { en: 'Rather than chasing logo-heavy luxury items to signal status, younger buyers increasingly scrutinize durability, repairability, and everyday utility.', cn: '年轻买家不再追逐满是标志的奢侈品来彰显身份，而是越来越挑剔产品的耐用性、可维修性与日常实用价值。', pivot: 'scrutinize' },
        { en: 'Economists call this trend deliberate consumption—spending with sharper intention rather than simply spending less.', cn: '经济学家将这一趋势称为“理性审慎消费”——并非一味少花钱，而是花得更有明确意图。', pivot: 'deliberate' },
      ],
      [
        { en: 'This mindset has reshaped business models across industries from apparel to electronics.', cn: '这种心态已经重塑了从服装到电子产品等诸多行业的商业模式。', pivot: 'reshaped' },
        { en: 'Brands that once relied on flash discounts and seasonal hype now face skeptical shoppers who compare long-term cost per use before clicking buy.', cn: '曾经依赖限时折扣与季节性营销炒作的品牌，如今面对的是充满怀疑精神的消费者——他们在点击下单前会先计算长期单次使用成本。', pivot: 'skeptical' },
        { en: 'Conversely, companies offering modular parts, extended warranties, and honest ingredient labels have earned unusually loyal repeat customers.', cn: '相反，那些提供模块化配件、延长质保和坦诚成分标注的公司，赢得了格外忠诚的回头客。', pivot: 'loyal' },
      ],
      [
        { en: 'Some retailers initially feared that longer product lifespans would shrink total revenue.', cn: '一些零售商最初担心更长的产品使用寿命会压缩总营收。', pivot: 'lifespans' },
        { en: 'In practice, however, trust lowers customer acquisition costs and encourages buyers to invest in higher-margin services, maintenance, and upgrades.', cn: '但在实践中，信任降低了获客成本，并促使买家愿意为更高毛利的服务、保养与升级买单。', pivot: 'acquisition' },
        { en: 'In a maturing economy, enduring value is proving to be the most reliable growth engine of all.', cn: '在走向成熟的经济体中，经得起时间检验的价值正被证明是最可靠的增长引擎。', pivot: 'enduring' },
      ],
    ],
    secCQuestions: [
      {
        paraNum: 1, word: 'deliberate', pos: 'adj.', ph: '/dɪˈlɪbərət/', mean: '审慎的；深思熟虑的',
        stem: 'According to Paragraph 1, what characterizes "deliberate consumption"?',
        options: [
          'Cutting all non-essential spending regardless of quality',
          'Making intentional purchases focused on durability and utility',
          'Preferring visible brand logos over functional design',
          'Avoiding online shopping in favor of department stores',
        ],
        ans: 'B',
        sent: 'Economists call this trend deliberate consumption—spending with sharper intention rather than simply spending less.',
        cn: '经济学家将这一趋势称为“理性审慎消费”——并非一味少花钱，而是花得更有明确意图。',
      },
      {
        paraNum: 2, word: 'skeptical', pos: 'adj.', ph: '/ˈskeptɪkl/', mean: '持怀疑态度的；审慎质疑的',
        stem: 'Why are brands relying on flash discounts struggling in Paragraph 2?',
        options: [
          'Shoppers carefully evaluate long-term value per use before buying.',
          'Regulations now prohibit seasonal promotional campaigns.',
          'Younger buyers have lost interest in electronics and apparel.',
          'Modular replacement parts are too expensive to manufacture.',
        ],
        ans: 'A',
        sent: 'Brands that once relied on flash discounts and seasonal hype now face skeptical shoppers who compare long-term cost per use.',
        cn: '曾经依赖限时折扣与季节性营销炒作的品牌，如今面对的是在下单前会计算长期单次使用成本的消费者。',
      },
      {
        paraNum: 2, word: 'loyal', pos: 'adj.', ph: '/ˈlɔɪəl/', mean: '忠诚的；稳定的',
        stem: 'Which practice helps companies gain loyal repeat customers?',
        options: [
          'Launching frequent flash sales every weekend',
          'Offering repairable components and transparent product details',
          'Shortening warranty periods to encourage faster replacement',
          'Hiding material specifications behind luxury packaging',
        ],
        ans: 'B',
        sent: 'companies offering modular parts, extended warranties, and honest ingredient labels have earned unusually loyal repeat customers.',
        cn: '那些提供模块化配件、延长质保和坦诚成分标注的公司，赢得了格外忠诚的回头客。',
      },
      {
        paraNum: 3, word: 'acquisition', pos: 'n.', ph: '/ˌækwɪˈzɪʃn/', mean: '获取；获得（客户）',
        stem: 'How does consumer trust actually benefit retailers’ finances in Paragraph 3?',
        options: [
          'It eliminates the need for after-sales maintenance.',
          'It reduces marketing expenses to win new buyers and drives service revenue.',
          'It forces competitors to exit the market within five years.',
          'It guarantees higher sales volume for low-durability goods.',
        ],
        ans: 'B',
        sent: 'trust lowers customer acquisition costs and encourages buyers to invest in higher-margin services, maintenance, and upgrades.',
        cn: '信任降低了获客成本，并促使买家愿意为更高毛利的服务、保养与升级买单。',
      },
      {
        paraNum: 3, word: 'enduring', pos: 'adj.', ph: '/ɪnˈdjʊərɪŋ/', mean: '持久的；经久不衰的',
        stem: 'What is the main takeaway of the passage?',
        options: [
          'Luxury branding will soon replace utility in urban households.',
          'Long-lasting value and trust are becoming the core drivers of sustainable growth.',
          'Extended warranties inevitably reduce retail profitability.',
          'Consumer skepticism prevents mature economies from expanding.',
        ],
        ans: 'B',
        sent: 'In a maturing economy, enduring value is proving to be the most reliable growth engine of all.',
        cn: '在走向成熟的经济体中，经得起时间检验的价值正被证明是最可靠的增长引擎。',
      },
    ],
    secBParas: [
      { label: 'A', en: 'Several apparel makers have launched trade-in counters where worn jackets are refurbished and resold at half price.', cn: '多家服装品牌推出了以旧换新柜台，将穿旧的外套翻新后以半价重新出售。', pivot: 'refurbished' },
      { label: 'B', en: 'Independent review channels now publish three-year durability tests rather than unboxing impressions recorded on launch day.', cn: '独立测评频道如今发布长达三年的耐用性实测，而不再只拍发售当天的开箱初印象。', pivot: 'durability' },
      { label: 'C', en: 'Subscription repair plans let household appliance buyers schedule doorstep maintenance before minor faults become costly breakdowns.', cn: '订阅式维修计划让家电买家在小毛病演变成昂贵故障前就能预约上门保养。', pivot: 'breakdowns' },
      { label: 'D', en: 'Product designers are simplifying internal fasteners so consumers can swap aging batteries with a standard household screwdriver.', cn: '产品设计师正简化内部紧固件结构，使消费者用一把普通家用螺丝刀就能更换老化电池。', pivot: 'fasteners' },
    ],
    secBQuestions: [
      { stmt: 'Media reviewers are shifting toward multi-year wear evaluations instead of quick first-look videos.', ans: 'B', word: 'durability', cn: '测评媒体正转向多年期耐用性评测而非仓促的开箱初评。', hint: '对应 [B] 段 three-year durability tests' },
      { stmt: 'Engineering teams are redesigning hardware so everyday owners can easily replace worn power cells.', ans: 'D', word: 'fasteners', cn: '工程团队正重新设计硬件以便普通用户轻松更换老化电池。', hint: '对应 [D] 段 swap aging batteries' },
      { stmt: 'Clothing brands are extending garment lifecycles by repairing and reselling returned items.', ans: 'A', word: 'refurbished', cn: '服装品牌通过翻新并转售退回衣物来延长产品生命周期。', hint: '对应 [A] 段 trade-in counters + refurbished' },
      { stmt: 'Preventive service memberships help appliance owners avoid expensive major failures.', ans: 'C', word: 'breakdowns', cn: '预防性服务会员帮助家电用户避免昂贵的严重故障。', hint: '对应 [C] 段 doorstep maintenance + costly breakdowns' },
    ],
    secDTrans: [
      {
        kind: 'short', word: 'autonomy', pos: 'n.', mean: '自主权',
        en: 'Smart employers avoid forcing an all-or-nothing choice between office presence and personal autonomy.',
        cn: '聪明的雇主不会在坐班和个人自主权之间强迫员工二选一。',
        keyPoints: ['all-or-nothing choice = 非此即彼的二选一', 'office presence = 到岗坐班', 'personal autonomy = 个人自主权'],
      },
      {
        kind: 'long', word: 'skeptical', pos: 'adj.', mean: '持怀疑态度的',
        en: 'Brands that once relied on flash discounts and seasonal hype now face skeptical shoppers who carefully calculate long-term cost per use before clicking buy, rewarding companies built on enduring trust.',
        cn: '曾经依赖限时折扣和季节性炒作的品牌，如今面对的是在下单前仔细核算长期单次使用成本的审慎消费者，而真正受益的是以持久信任立身的企业。',
        keyPoints: ['flash discounts = 限时折扣', 'skeptical shoppers = 审慎/怀疑的消费者', 'cost per use = 单次使用成本', 'enduring trust = 持久信任'],
      },
    ],
  };

  /* ==================== 3. 大学英语六级（气候生态与睡眠认知） ==================== */
  const CET6_SHOWCASE = {
    key: 'cet6',
    defaultDeckName: '六级卷听全量',
    tag: '英语六级 · 官方体验卷',
    title: '滨海湿地蓝碳屏障与睡眠债务的认知代价',
    bank: [
      { word: 'absorb', base: 'absorb', pos: 'v.', mean: '吸收；吸纳' },
      { word: 'erosion', base: 'erosion', pos: 'n.', mean: '侵蚀；腐蚀' },
      { word: 'dense', base: 'dense', pos: 'adj.', mean: '密集的；浓密的' },
      { word: 'overlooked', base: 'overlook', pos: 'v./adj.', mean: '忽视；被忽略的' },
      { word: 'restore', base: 'restore', pos: 'v.', mean: '恢复；修复' },
      { word: 'thrive', base: 'thrive', pos: 'v.', mean: '茁壮成长；繁荣' },
      { word: 'barrier', base: 'barrier', pos: 'n.', mean: '屏障；障碍' },
      { word: 'vital', base: 'vital', pos: 'adj.', mean: '至关重要的；生死攸关的' },
      { word: 'shallow', base: 'shallow', pos: 'adj.', mean: '浅的；肤浅的' },
      { word: 'abandon', base: 'abandon', pos: 'v.', mean: '放弃；抛弃' },
      { word: 'rigid', base: 'rigid', pos: 'adj.', mean: '僵硬的；死板的' },
      { word: 'scarcely', base: 'scarcely', pos: 'adv.', mean: '几乎不' },
    ],
    secA: [
      {
        before: 'Coastal wetlands—including mangroves and salt marshes—can ',
        ans: 'absorb', base: 'absorb', pos: 'v.', ph: '/əbˈzɔːb/', mean: '吸收；吸纳',
        after: ' carbon from the atmosphere up to four times faster than tropical rainforests.',
        cn: '包括红树林和盐沼在内的滨海湿地，吸收大气中碳的速度最高可达热带雨林的四倍。',
      },
      {
        before: 'Their tangled underwater roots trap rich sediment and protect nearby towns from severe coastal ',
        ans: 'erosion', base: 'erosion', pos: 'n.', ph: '/ɪˈrəʊʒn/', mean: '侵蚀；冲刷',
        after: ' during seasonal storms.',
        cn: '它们盘根错节的水下根系能够留住肥沃沉积物，在季节性风暴期间保护附近城镇免受严重的海岸侵蚀。',
      },
      {
        before: 'Because waterlogged soils contain very little oxygen, ',
        ans: 'dense', base: 'dense', pos: 'adj.', ph: '/dens/', mean: '致密的；浓密的',
        after: ' layers of organic matter remain locked underground for centuries instead of decaying rapidly.',
        cn: '由于积水土壤含氧量极低，致密的有机质层会在地下封存数百年，而不是迅速腐烂分解。',
      },
      {
        before: 'For much of the twentieth century, however, these muddy shorelines were widely ',
        ans: 'overlooked', base: 'overlook', pos: 'v.', ph: '/ˌəʊvəˈlʊk/', mean: '忽视；忽略',
        after: ' and drained to make way for industrial ports.',
        cn: '然而在二十世纪的大部分时间里，这些泥泞的海岸线被广泛忽视，并被排干改建为工业港口。',
      },
      {
        before: 'Today, marine ecologists are partnering with local communities to ',
        ans: 'restore', base: 'restore', pos: 'v.', ph: '/rɪˈstɔː(r)/', mean: '修复；恢复',
        after: ' degraded tidal marshes along vulnerable coastlines.',
        cn: '如今，海洋生态学家正与当地社区携手，在脆弱海岸线沿线修复退化的潮汐沼泽。',
      },
      {
        before: 'Once tidal water flows freely again, native grasses and juvenile fish quickly ',
        ans: 'thrive', base: 'thrive', pos: 'v.', ph: '/θraɪv/', mean: '繁茂；茁壮成长',
        after: ', reviving regional fisheries within just a few years.',
        cn: '一旦潮水重新顺畅流动，本土草本植物和幼鱼便会迅速繁茂起来，短短几年就能让区域渔业重焕生机。',
      },
      {
        before: 'Compared with concrete seawalls that crack over time, living wetlands provide a self-repairing ',
        ans: 'barrier', base: 'barrier', pos: 'n.', ph: '/ˈbæriə(r)/', mean: '屏障；防护带',
        after: ' against rising tides.',
        cn: '与随时间推移会开裂的混凝土海堤相比，有生命的湿地为抵御涨潮提供了一道能够自我修复的屏障。',
      },
      {
        before: 'Protecting these quiet coastal ecosystems is therefore ',
        ans: 'vital', base: 'vital', pos: 'adj.', ph: '/ˈvaɪtl/', mean: '至关重要的',
        after: ' for both climate stability and coastal livelihoods.',
        cn: '因此，保护这些静默的滨海生态系统，对气候稳定和沿海居民生计都至关重要。',
      },
    ],
    secCParas: [
      [
        { en: 'Whenever deadlines from coursework, internships, and social commitments pile up, many college students treat sleep as the easiest expense to cut.', cn: '每当课业、实习与社交安排的截止日期堆积如山时，许多大学生都会把睡眠当成最容易削减的“开支”。', pivot: 'commitments' },
        { en: 'They assume that sleeping five hours on weekdays and catching up on Sunday morning leaves their academic performance largely intact.', cn: '他们以为工作日只睡五小时、周日上午再补觉，就能让学习表现基本不受影响。', pivot: 'intact' },
        { en: 'Controlled laboratory experiments, however, paint a far more sobering picture of chronic sleep debt.', cn: '然而，严谨的受控实验室实验却描绘了一幅关于慢性睡眠债务更加发人深省的图景。', pivot: 'chronic' },
      ],
      [
        { en: 'During deep sleep, the brain actively replays newly learned vocabulary and mathematical concepts, transferring fragile short-term traces into stable long-term memory.', cn: '在深度睡眠期间，大脑会主动回放新学的词汇和数学概念，把脆弱的短期记忆痕迹转化为稳固的长期记忆。', pivot: 'fragile' },
        { en: 'When sleep is repeatedly shortened, this overnight consolidation breaks down—even if a student spent twice as many evening hours reviewing.', cn: '当睡眠一再被压缩时，这种夜间的记忆巩固就会中断——哪怕学生晚上多花了一倍的时间复习也是如此。', pivot: 'consolidation' },
        { en: 'Worse still, sleep-deprived participants consistently overestimate their own alertness, failing to notice how sharply their judgment has declined.', cn: '更糟糕的是，睡眠不足的受试者总是会高估自己的清醒程度，察觉不到自己的判断力已经急剧下降。', pivot: 'overestimate' },
      ],
      [
        { en: 'Weekend recovery naps can partially relieve physical fatigue, yet they rarely erase the cumulative memory gaps created earlier in the week.', cn: '周末补觉或许能部分缓解身体疲劳，却很难抹去一周前期累积下来的记忆缺口。', pivot: 'cumulative' },
        { en: 'Sleep researchers therefore urge students to protect a consistent bedtime rather than glorifying all-night cramming sessions.', cn: '因此，睡眠研究人员呼吁学生守住规律的就寝时间，而不是美化熬夜突击刷题。', pivot: 'consistent' },
        { en: 'Far from being wasted time, a full night’s rest is the silent partner that turns daily effort into lasting mastery.', cn: '一夜充足的睡眠绝非浪费时间，而是把每日努力转化为长久掌握的幕后功臣。', pivot: 'mastery' },
      ],
    ],
    secCQuestions: [
      {
        paraNum: 1, word: 'intact', pos: 'adj.', ph: '/ɪnˈtækt/', mean: '完好无损的；未受影响的',
        stem: 'What common misconception among college students is mentioned in Paragraph 1?',
        options: [
          'Weekend catch-up sleep completely offsets weekday sleep loss.',
          'Coursework deadlines have no effect on bedtime schedules.',
          'Laboratory sleep studies exaggerate the need for rest.',
          'Five hours of sleep is optimal for exam preparation.',
        ],
        ans: 'A',
        sent: 'They assume that sleeping five hours on weekdays and catching up on Sunday morning leaves their academic performance largely intact.',
        cn: '他们以为工作日只睡五小时、周日上午再补觉，就能让学习表现基本不受影响。',
      },
      {
        paraNum: 2, word: 'consolidation', pos: 'n.', ph: '/kənˌsɒlɪˈdeɪʃn/', mean: '巩固；强化',
        stem: 'What crucial role does deep sleep play in learning according to Paragraph 2?',
        options: [
          'It replaces the need for evening vocabulary practice.',
          'It stabilizes fragile short-term learning into lasting memory.',
          'It doubles the speed of reading unfamiliar textbooks.',
          'It eliminates exam anxiety before major tests.',
        ],
        ans: 'B',
        sent: 'During deep sleep, the brain actively replays newly learned vocabulary and mathematical concepts, transferring fragile short-term traces into stable long-term memory.',
        cn: '在深度睡眠期间，大脑会主动回放新学的词汇和数学概念，把脆弱的短期记忆痕迹转化为稳固的长期记忆。',
      },
      {
        paraNum: 2, word: 'overestimate', pos: 'v.', ph: '/ˌəʊvərˈestɪmeɪt/', mean: '高估；估计过高',
        stem: 'Why is chronic sleep deprivation especially deceptive for learners?',
        options: [
          'They feel immediately exhausted and abandon their studies.',
          'They misjudge their own alertness while their reasoning silently drops.',
          'They remember math formulas accurately but forget daily errands.',
          'They sleep longer during weekdays than on weekends.',
        ],
        ans: 'B',
        sent: 'sleep-deprived participants consistently overestimate their own alertness, failing to notice how sharply their judgment has declined.',
        cn: '睡眠不足的受试者总是会高估自己的清醒程度，察觉不到自己的判断力已经急剧下降。',
      },
      {
        paraNum: 3, word: 'cumulative', pos: 'adj.', ph: '/ˈkjuːmjələtɪv/', mean: '累积的；渐增的',
        stem: 'What is the limitation of weekend recovery naps in Paragraph 3?',
        options: [
          'They worsen physical tiredness on Monday morning.',
          'They seldom repair the accumulated memory losses from weekdays.',
          'They prevent students from forming consistent study habits.',
          'They only work for students preparing for language tests.',
        ],
        ans: 'B',
        sent: 'Weekend recovery naps can partially relieve physical fatigue, yet they rarely erase the cumulative memory gaps created earlier in the week.',
        cn: '周末补觉或许能部分缓解身体疲劳，却很难抹去一周前期累积下来的记忆缺口。',
      },
      {
        paraNum: 3, word: 'mastery', pos: 'n.', ph: '/ˈmɑːstəri/', mean: '精通；熟练掌握',
        stem: 'What advice do sleep researchers offer to students?',
        options: [
          'Reserve all-night cramming strictly for final exam weeks.',
          'Maintain a regular sleep routine to convert study into real mastery.',
          'Replace long evening reviews with short afternoon naps.',
          'Reduce social commitments only during examination months.',
        ],
        ans: 'B',
        sent: 'Sleep researchers therefore urge students to protect a consistent bedtime rather than glorifying all-night cramming sessions.',
        cn: '睡眠研究人员呼吁学生守住规律的就寝时间，而不是美化熬夜突击刷题。',
      },
    ],
    secBParas: [
      { label: 'A', en: 'Campus health clinics have introduced twenty-minute afternoon nap pods to help commuters reset alertness without disrupting nighttime sleep.', cn: '高校校医院推出了二十分钟午间小憩舱，帮助走读生恢复清醒度而不打乱夜间睡眠。', pivot: 'alertness' },
      { label: 'B', en: 'Several universities shifted early-morning lab lectures from eight to nine o’clock, observing fewer absences and sharper quiz scores.', cn: '多所大学将早间实验课从八点推迟到九点，结果发现缺勤减少且随堂测验成绩更佳。', pivot: 'absences' },
      { label: 'C', en: 'Evening screen-dimming protocols automatically warm dorm desk lamps after ten p.m. so students’ melatonin cycles stay undisturbed.', cn: '夜间护眼调光机制会在晚上十点后自动将宿舍台灯调为暖光，保护学生的褪黑素节律不受干扰。', pivot: 'melatonin' },
      { label: 'D', en: 'Peer-led study groups now schedule mock tests before dinner rather than holding late-night review marathons in the library.', cn: '学生自发组织的学习小组如今把模考安排在晚饭前，不再在图书馆通宵马拉松式刷题。', pivot: 'marathons' },
    ],
    secBQuestions: [
      { stmt: 'Delaying the start of morning classes has been linked to improved attendance and test performance.', ans: 'B', word: 'absences', cn: '推迟早课开始时间与更高的出勤率和测验表现相关。', hint: '对应 [B] 段 shifted from eight to nine + fewer absences' },
      { stmt: 'Automated lighting adjustments late in the evening help protect natural biological sleep signals.', ans: 'C', word: 'melatonin', cn: '夜间自动灯光调节有助于保护自然的生物睡眠信号。', hint: '对应 [C] 段 warm desk lamps + melatonin cycles' },
      { stmt: 'Short guided midday rest spaces allow tired students to recharge without hurting overnight rest.', ans: 'A', word: 'alertness', cn: '短时午间休息空间让疲惫的学生充电而不影响夜间睡眠。', hint: '对应 [A] 段 twenty-minute nap pods + reset alertness' },
      { stmt: 'Student teams are moving practice exams earlier in the day to replace overnight cramming.', ans: 'D', word: 'marathons', cn: '学生小组把模拟测验提前到白天以取代通宵突击复习。', hint: '对应 [D] 段 schedule mock tests before dinner' },
    ],
    secDTrans: [
      {
        kind: 'short', word: 'barrier', pos: 'n.', mean: '屏障',
        en: 'Compared with concrete seawalls that crack over time, living wetlands provide a self-repairing barrier against rising tides.',
        cn: '与随时间推移会开裂的混凝土海堤相比，有生命的湿地为抵御涨潮提供了一道能够自我修复的屏障。',
        keyPoints: ['concrete seawalls = 混凝土海堤', 'self-repairing barrier = 能自我修复的屏障', 'rising tides = 涨潮'],
      },
      {
        kind: 'long', word: 'consolidation', pos: 'n.', mean: '巩固',
        en: 'During deep sleep, the brain actively replays newly acquired vocabulary and concepts, transferring fragile short-term traces into stable long-term memory—a nightly consolidation that weekend naps can rarely replace.',
        cn: '在深度睡眠期间，大脑会主动回放新学的词汇和概念，将脆弱的短期记忆痕迹转化为稳固的长期记忆——而这种夜间记忆巩固是周末补觉几乎无法替代的。',
        keyPoints: ['fragile short-term traces = 脆弱的短期记忆痕迹', 'transferring... into = 将…转化为', 'consolidation = 巩固', 'rarely replace = 几乎无法替代'],
      },
    ],
  };

  /* ==================== 4. 大学英语四级（手写记忆与社区共享书屋） ==================== */
  const CET4_SHOWCASE = {
    key: 'cet4',
    defaultDeckName: '四级卷听全量',
    tag: '英语四级 · 官方体验卷',
    title: '课堂手写笔记的记忆魔力与社区微型图书馆',
    bank: [
      { word: 'capture', base: 'capture', pos: 'v.', mean: '捕捉；记录下' },
      { word: 'summarize', base: 'summarize', pos: 'v.', mean: '总结；概括' },
      { word: 'process', base: 'process', pos: 'v.', mean: '处理；消化理解' },
      { word: 'recall', base: 'recall', pos: 'v./n.', mean: '回忆；记起' },
      { word: 'diagrams', base: 'diagram', pos: 'n.', mean: '图表；示意图' },
      { word: 'distracted', base: 'distract', pos: 'adj.', mean: '分心的；注意力分散的' },
      { word: 'combine', base: 'combine', pos: 'v.', mean: '结合；合并' },
      { word: 'effective', base: 'effective', pos: 'adj.', mean: '有效的；高效的' },
      { word: 'borrow', base: 'borrow', pos: 'v.', mean: '借入' },
      { word: 'hesitate', base: 'hesitate', pos: 'v.', mean: '犹豫' },
      { word: 'ordinary', base: 'ordinary', pos: 'adj.', mean: '普通的' },
      { word: 'suddenly', base: 'sudden', pos: 'adv.', mean: '突然地' },
    ],
    secA: [
      {
        before: 'With laptops appearing in almost every lecture hall, students can easily ',
        ans: 'capture', base: 'capture', pos: 'v.', ph: '/ˈkæptʃə(r)/', mean: '捕捉；快速记录',
        after: ' nearly every word a professor speaks.',
        cn: '随着笔记本电脑几乎出现在每一间教室里，学生可以轻而易举地记下教授说的几乎每一个字。',
      },
      {
        before: 'Because handwriting is naturally slower, note-takers are forced to listen carefully and ',
        ans: 'summarize', base: 'summarize', pos: 'v.', ph: '/ˈsʌməraɪz/', mean: '总结；概括',
        after: ' main ideas in their own words.',
        cn: '由于手写速度天生更慢，手写记笔记者不得不专心倾听，并用自己的话概括核心观点。',
      },
      {
        before: 'This active filtering helps the brain ',
        ans: 'process', base: 'process', pos: 'v.', ph: '/ˈprəʊses/', mean: '加工；理解消化',
        after: ' new information much more deeply during class.',
        cn: '这种主动筛选能帮助大脑在课堂上更深入地加工和理解新信息。',
      },
      {
        before: 'Weeks later, students who wrote notes by hand often show stronger ',
        ans: 'recall', base: 'recall', pos: 'n.', ph: '/rɪˈkɔːl/', mean: '回忆；记忆提取',
        after: ' on conceptual exam questions.',
        cn: '几周之后，手写笔记的学生在概念理解类考题上往往表现出更强的记忆提取能力。',
      },
      {
        before: 'A pen also makes it effortless to sketch quick arrows, circles, and simple ',
        ans: 'diagrams', base: 'diagram', pos: 'n.', ph: '/ˈdaɪəɡræmz/', mean: '示意图；简图',
        after: ' linking related points together.',
        cn: '拿支笔还能毫不费力地随手画出箭头、圆圈和简图，把相关知识点串联起来。',
      },
      {
        before: 'In addition, writing on paper or a focused tablet canvas keeps learners from getting ',
        ans: 'distracted', base: 'distract', pos: 'adj.', ph: '/dɪˈstræktɪd/', mean: '分心的；走神的',
        after: ' by sudden chat pop-ups.',
        cn: '此外，在纸上或专注的平板画布上书写，能让学习者免受突然弹出的聊天消息干扰而分心。',
      },
      {
        before: 'Of course, digital tools shine when organizing archives, so many top learners ',
        ans: 'combine', base: 'combine', pos: 'v.', ph: '/kəmˈbaɪn/', mean: '结合；融合',
        after: ' handwritten study notes with smart digital review cards.',
        cn: '当然，数字工具在整理资料方面极具优势，因此许多学霸会把课堂手写笔记与智能电子复习卡片结合起来。',
      },
      {
        before: 'Pairing slow thinking with timely review remains one of the most ',
        ans: 'effective', base: 'effective', pos: 'adj.', ph: '/ɪˈfektɪv/', mean: '有效的；高效的',
        after: ' study strategies for university exams.',
        cn: '将慢思考与及时复习相结合，至今仍是应对大学考试最有效的学习策略之一。',
      },
    ],
    secCParas: [
      [
        { en: 'Tucked beside subway exits and residential parks, small wooden book boxes have quietly become familiar landmarks in many modern cities.', cn: '藏身于地铁口和社区公园旁的小木书箱，如今已悄然成为许多现代城市里熟悉的地标。', pivot: 'landmarks' },
        { en: 'Built by local volunteers, these neighborhood micro-libraries operate on a simple rule: take a book you love, and leave one for a neighbor to enjoy.', cn: '这些由当地志愿者搭建的社区微型图书馆遵循一条简单的规则：拿走一本你喜欢的书，留下一本给邻居分享。', pivot: 'volunteers' },
        { en: 'No membership card, deposit, or due date is required, inviting even hurried commuters to pause for a curious glance.', cn: '无需会员卡、押金或还书期限，连步履匆匆的通勤族也会忍不住驻足好奇地看上一眼。', pivot: 'commuters' },
      ],
      [
        { en: 'At first, some residents doubted whether an unlocked shelf could survive rainy weather or careless borrowers.', cn: '起初，一些居民怀疑一个不加锁的书架能否经受住雨天或是粗心借阅者的考验。', pivot: 'doubted' },
        { en: 'Yet community records show the opposite: neighbors regularly repair loose hinges, dry damp covers, and tuck encouraging bookmarks inside novels.', cn: '然而社区记录却显示了相反的结果：邻居们会定期修好松动的铰链、擦干受潮的封面，还会在小说里夹上暖心的书签。', pivot: 'encouraging' },
        { en: 'Over time, the tiny cabinet evolves from a shelf of secondhand books into a warm bridge between strangers living on the same block.', cn: '久而久之，这个小小的书柜从一排二手书架，演变为了同一街区陌生人之间温暖的桥梁。', pivot: 'evolves' },
      ],
      [
        { en: 'Reading promoters note that children who visit these street-corner book boxes early often grow more enthusiastic about independent reading.', cn: '阅读推广人指出，从小常去街角书箱翻书的孩子，往往对自主阅读更有热情。', pivot: 'enthusiastic' },
        { en: 'In an age when screens compete for every spare minute, seeing real books shared freely outdoors reminds people that knowledge thrives on generosity.', cn: '在电子屏幕争夺每一分钟碎片时间的时代，看到实体书在户外自由流转，提醒着人们知识因慷慨分享而繁荣。', pivot: 'generosity' },
      ],
    ],
    secCQuestions: [
      {
        paraNum: 1, word: 'commuters', pos: 'n.', ph: '/kəˈmjuːtəz/', mean: '通勤族；上下班往返的人',
        stem: 'How do the neighborhood micro-libraries described in Paragraph 1 operate?',
        options: [
          'Readers pay a small monthly fee to borrow new releases.',
          'People freely exchange books without cards or deadlines.',
          'Subway staff lock the wooden boxes after rush hours.',
          'Only registered neighborhood volunteers may take books.',
        ],
        ans: 'B',
        sent: 'No membership card, deposit, or due date is required, inviting even hurried commuters to pause for a curious glance.',
        cn: '无需会员卡、押金或还书期限，连步履匆匆的通勤族也会忍不住驻足好奇地看上一眼。',
      },
      {
        paraNum: 2, word: 'doubted', pos: 'v.', ph: '/ˈdaʊtɪd/', mean: '怀疑；不确定',
        stem: 'What worried some residents when the unlocked book boxes first appeared?',
        options: [
          'They might attract too many commercial bookstores.',
          'They might suffer from bad weather or irresponsible users.',
          'They would occupy too much space in residential parks.',
          'Neighbors would leave only academic textbooks inside.',
        ],
        ans: 'B',
        sent: 'At first, some residents doubted whether an unlocked shelf could survive rainy weather or careless borrowers.',
        cn: '起初，一些居民怀疑一个不加锁的书架能否经受住雨天或是粗心借阅者的考验。',
      },
      {
        paraNum: 2, word: 'evolves', pos: 'v.', ph: '/ɪˈvɒlvz/', mean: '演变；逐渐发展成',
        stem: 'What unexpected social effect have the book boxes brought to local blocks?',
        options: [
          'They have connected unfamiliar neighbors through shared care.',
          'They have replaced municipal public libraries completely.',
          'They have reduced property maintenance costs in parks.',
          'They have discouraged residents from buying new novels.',
        ],
        ans: 'A',
        sent: 'Over time, the tiny cabinet evolves from a shelf of secondhand books into a warm bridge between strangers living on the same block.',
        cn: '久而久之，这个小小的书柜从一排二手书架，演变为了同一街区陌生人之间温暖的桥梁。',
      },
      {
        paraNum: 3, word: 'enthusiastic', pos: 'adj.', ph: '/ɪnˌθjuːziˈæstɪk/', mean: '热情的；热衷的',
        stem: 'What benefit do reading promoters observe among children?',
        options: [
          'They stop using electronic tablets for schoolwork.',
          'They become more eager to read on their own.',
          'They learn carpentry skills by building wooden boxes.',
          'They memorize foreign vocabulary faster than adults.',
        ],
        ans: 'B',
        sent: 'children who visit these street-corner book boxes early often grow more enthusiastic about independent reading.',
        cn: '从小常去街角书箱翻书的孩子，往往对自主阅读更有热情。',
      },
      {
        paraNum: 3, word: 'generosity', pos: 'n.', ph: '/ˌdʒenəˈrɒsəti/', mean: '慷慨；大方分享',
        stem: 'What is the author’s attitude toward neighborhood micro-libraries?',
        options: [
          'Skeptical',
          'Indifferent',
          'Appreciative',
          'Critical',
        ],
        ans: 'C',
        sent: 'seeing real books shared freely outdoors reminds people that knowledge thrives on generosity.',
        cn: '看到实体书在户外自由流转，提醒着人们知识因慷慨分享而繁荣。',
      },
    ],
    secBParas: [
      { label: 'A', en: 'Elementary schools near city parks invite second-graders to paint weatherproof murals on newly built neighborhood book boxes.', cn: '城市公园旁的小学邀请二年级学生在新搭好的社区书箱上绘制防水彩绘。', pivot: 'weatherproof' },
      { label: 'B', en: 'Retired carpenters volunteer on Saturday mornings to replace cracked glass doors and tighten rusty hinges across five districts.', cn: '退休木匠每周六上午自愿奔走于五个街区，更换开裂的玻璃门并拧紧生锈的铰链。', pivot: 'carpenters' },
      { label: 'C', en: 'Local coffee shops leave stamped recommendation cards inside donated novels so readers can pass notes to the next borrower.', cn: '当地咖啡馆会在捐赠小说里夹入盖章推荐卡，让读者可以给下一位借阅者留下寄语。', pivot: 'donated' },
      { label: 'D', en: 'A free community map app lists nearby micro-libraries along with photos of fresh children’s picture books added that week.', cn: '一款免费的社区地图应用列出了附近的微型图书馆，并附上当周新添儿童绘本的照片。', pivot: 'picture' },
    ],
    secBQuestions: [
      { stmt: 'Skilled older residents donate weekend time to keep street-corner bookshelves in good repair.', ans: 'B', word: 'carpenters', cn: '手艺娴熟的年长居民利用周末时间义务维护街角书架。', hint: '对应 [B] 段 Retired carpenters + replace cracked glass' },
      { stmt: 'A digital guide helps families locate nearby book boxes and spot newly added kids’ stories.', ans: 'D', word: 'picture', cn: '一款数字指南帮助家庭找到附近书箱并发现新上架的儿童绘本。', hint: '对应 [D] 段 community map app + picture books' },
      { stmt: 'Young pupils help decorate newly installed book cabinets with colorful protective artwork.', ans: 'A', word: 'weatherproof', cn: '小学生帮忙用色彩缤纷的防水画作装饰新装好的书柜。', hint: '对应 [A] 段 second-graders + weatherproof murals' },
      { stmt: 'Neighborhood cafés encourage readers to exchange written impressions inside shared books.', ans: 'C', word: 'donated', cn: '社区咖啡馆鼓励读者在共享书籍里互留阅读感想卡片。', hint: '对应 [C] 段 recommendation cards + pass notes' },
    ],
    secDTrans: [
      {
        kind: 'short', word: 'summarize', pos: 'v.', mean: '总结概括',
        en: 'Because handwriting is naturally slower, note-takers are forced to listen carefully and summarize main ideas in their own words.',
        cn: '由于手写速度天生更慢，手写记笔记者不得不专心倾听，并用自己的话概括核心观点。',
        keyPoints: ['note-takers = 记笔记者', 'summarize = 总结概括', 'in their own words = 用自己的话'],
      },
      {
        kind: 'long', word: 'generosity', pos: 'n.', mean: '慷慨分享',
        en: 'Over time, the unlocked wooden cabinet evolves from a simple shelf of secondhand books into a warm bridge between strangers, reminding hurried city dwellers that knowledge thrives on generosity.',
        cn: '久而久之，这个不加锁的木书柜从一排普通的二手书架，演变为了陌生人之间温暖的桥梁，提醒着步履匆匆的城市居民：知识因慷慨分享而繁荣。',
        keyPoints: ['evolves from... into... = 从…演变为…', 'hurried city dwellers = 步履匆匆的城市居民', 'thrives on generosity = 因慷慨分享而繁荣'],
      },
    ],
  };

  function buildShowcaseReadingPaper(sid, subjectName) {
    const id = String(sid || '').toLowerCase();
    let def = KAOYAN_EN1;
    if (id.includes('en2') || id.includes('kaoyan2')) def = KAOYAN_EN2;
    else if (id.includes('cet4')) def = CET4_SHOWCASE;
    else if (id.includes('cet6')) def = CET6_SHOWCASE;
    else if (id.includes('en1') || id.includes('kaoyan')) def = KAOYAN_EN1;
    return compileShowcasePaper(def, subjectName);
  }

  window.buildShowcaseReadingPaper = buildShowcaseReadingPaper;
})();
