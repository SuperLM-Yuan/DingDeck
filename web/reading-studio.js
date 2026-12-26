/* ==================== READING EXAM FULLSCREEN STUDIO, DIRECT PAPER INK & UNIVERSAL WORD/SENTENCE LOOKUP ==================== */
(function () {
  const STUDIO = {
    fs: false,
    draftOpen: true,
    sideView: 'draft',  // 'draft' | 'answers'
    answerSec: 'A',     // 'A' | 'C' | 'D'
    paperSide: 'right', // 'right' => Left Draft + Right Paper (default); 'left' => Left Paper + Right Draft
    tool: 'select',     // 'select' | 'answer-pen' | 'grade-pen' | 'highlighter' | 'eraser'
    lastDrawTool: 'answer-pen',
    answerPenColor: '#1D4ED8',
    answerPenWidth: 2.2,
    gradePenColor: '#DC2626',
    gradePenWidth: 2.5,
    draftColor: '#0F172A',
    draftTool: 'pen',   // 'pen' | 'eraser' | 'move'
    paperId: '',
    paperStrokes: [],   // [{ tool, color, width, alpha, pts: [{x,y}] }] in paper CSS px (normalized on resize by paperW)
    paperBaseW: 0,
    draftStrokes: [],
    draftBaseW: 0,
    draftView: { x: 0, y: 0, z: 1 },
    popoverEl: null,
    popoverAnchor: null,
    popoverOpenedAt: 0,
    popoverScrollTop: 0,
    aiReqSeq: 0,
    aiWordCache: new Map(),
    aiSentCache: new Map(),
    vocabIndex: null,
    vocabIndexSig: '',
    db: null,
    resizeObs: null,
    selTimer: null,
    suppressClickUntil: 0,
    fsAnimTimer: null,
    saveTimers: {},
    animatingLayout: false,
    flipAnims: [],
    aiGradeBusy: false,
  };

  /* -------------------- 1. BUILT-IN BASIC ENGLISH & IRREGULAR TABLES -------------------- */
  const IRREGULAR_LEMMAS = {
    am:'be', is:'be', are:'be', was:'be', were:'be', been:'be', being:'be',
    has:'have', had:'have', having:'have',
    does:'do', did:'do', done:'do', doing:'do',
    goes:'go', went:'go', gone:'go',
    said:'say', says:'say',
    made:'make', making:'make',
    came:'come', coming:'come', became:'become', overcame:'overcome',
    took:'take', taken:'take', taking:'take', undertook:'undertake', undertaken:'undertake',
    gave:'give', given:'give', giving:'give', forgave:'forgive', forgiven:'forgive',
    got:'get', gotten:'get', getting:'get', forgot:'forget', forgotten:'forget',
    knew:'know', known:'know',
    thought:'think',
    saw:'see', seen:'see', foresaw:'foresee', foreseen:'foresee',
    found:'find',
    told:'tell',
    left:'leave', leaving:'leave',
    felt:'feel',
    put:'put', putting:'put',
    brought:'bring',
    began:'begin', begun:'begin', beginning:'begin',
    kept:'keep',
    held:'hold', upheld:'uphold', withheld:'withhold',
    wrote:'write', written:'write', writing:'write', rewrote:'rewrite', rewritten:'rewrite',
    stood:'stand', understood:'understand', withstood:'withstand',
    heard:'hear',
    let:'let', letting:'let',
    meant:'mean',
    set:'set', setting:'set', upset:'upset',
    met:'meet',
    ran:'run', running:'run',
    paid:'pay', repaid:'repay',
    sat:'sit', sitting:'sit',
    spoke:'speak', spoken:'speak',
    lay:'lie', lain:'lie', lying:'lie', laid:'lay',
    led:'lead', misled:'mislead',
    read:'read',
    grew:'grow', grown:'grow',
    lost:'lose', losing:'lose',
    fell:'fall', fallen:'fall',
    sent:'send',
    built:'build', rebuilt:'rebuild',
    spent:'spend',
    cut:'cut', cutting:'cut',
    rose:'rise', risen:'rise', rising:'rise', arose:'arise', arisen:'arise',
    drove:'drive', driven:'drive', driving:'drive',
    bought:'buy',
    wore:'wear', worn:'wear',
    chose:'choose', chosen:'choose', choosing:'choose',
    broke:'break', broken:'break',
    caught:'catch',
    taught:'teach',
    sold:'sell',
    won:'win', winning:'win',
    drawn:'draw', drew:'draw', withdrew:'withdraw', withdrawn:'withdraw',
    shown:'show', showed:'show',
    thrown:'throw', threw:'throw',
    blown:'blow', blew:'blow',
    flown:'fly', flew:'fly',
    ridden:'ride', rode:'ride',
    stolen:'steal', stole:'steal',
    frozen:'freeze', froze:'freeze',
    woken:'wake', woke:'wake',
    woven:'weave', wove:'weave',
    hidden:'hide', hid:'hide',
    bitten:'bite', bit:'bite',
    eaten:'eat', ate:'eat',
    beaten:'beat',
    shaken:'shake', shook:'shake',
    sworn:'swear', swore:'swear',
    torn:'tear', tore:'tear',
    borne:'bear', bore:'bear', born:'bear',
    drunk:'drink', drank:'drink',
    rung:'ring', rang:'ring',
    sung:'sing', sang:'sing',
    sunk:'sink', sank:'sink',
    shrunk:'shrink', shrank:'shrink',
    swum:'swim', swam:'swim',
    sprung:'spring', sprang:'spring',
    struck:'strike', stricken:'strike',
    stuck:'stick',
    dug:'dig',
    hung:'hang',
    swung:'swing',
    spun:'spin',
    clung:'cling',
    flung:'fling',
    slept:'sleep',
    swept:'sweep',
    wept:'weep',
    crept:'creep',
    knelt:'kneel',
    dealt:'deal',
    dreamt:'dream',
    learnt:'learn',
    burnt:'burn',
    smelt:'smell',
    spelt:'spell',
    spilt:'spill',
    spoilt:'spoil',
    lit:'light',
    shot:'shoot',
    fought:'fight',
    sought:'seek',
    fed:'feed',
    fled:'flee',
    bled:'bleed',
    bred:'breed',
    lent:'lend',
    bent:'bend',
    children:'child', men:'man', women:'woman', mice:'mouse', feet:'foot', teeth:'tooth',
    geese:'goose', oxen:'ox', phenomena:'phenomenon', criteria:'criterion',
    analyses:'analysis', crises:'crisis', theses:'thesis', hypotheses:'hypothesis', bases:'basis',
    better:'good', best:'good', worse:'bad', worst:'bad', less:'little', least:'little',
    further:'far', farther:'far', furthest:'far', farthest:'far', elder:'old', eldest:'old',
    nicer:'nice', nicest:'nice', larger:'large', largest:'large', easier:'easy', easiest:'easy',
    happier:'happy', happiest:'happy', earlier:'early', earliest:'early',
  };

  // High-frequency basic English words often omitted from advanced CET-6/Kaoyan wordlists
  const BASIC_DICT = {
    the:['art.','这；那（定冠词）'], a:['art.','一（个/件，不定冠词）'], an:['art.','一（个/件，用于元音音素前）'],
    in:['prep.','在…里；在…期间；以…方式'], on:['prep.','在…上；关于；在（某天）'], at:['prep.','在（某地/某时刻）；朝向'],
    to:['prep./inf.','到；向；为了；不定式符号'], for:['prep./conj.','为了；对于；持续（某段时间）；因为'],
    of:['prep.','…的；属于；关于'], with:['prep.','和…一起；带有；用'], from:['prep.','从…；来自；免于'],
    by:['prep.','通过；被；在…旁；截至'], about:['prep./adv.','关于；大约'], into:['prep.','进入；变成'],
    onto:['prep.','到…之上'], through:['prep.','穿过；通过；自始至终'], during:['prep.','在…期间'],
    before:['prep./conj.','在…之前'], after:['prep./conj.','在…之后'], above:['prep.','在…上方；超过'],
    below:['prep.','在…下方；低于'], between:['prep.','在（两者）之间'], among:['prep.','在（三者及以上）之中'],
    under:['prep.','在…下面；在…条件下'], over:['prep./adv.','在…上方；超过；结束'],
    without:['prep.','没有；不带'], within:['prep.','在…之内'], against:['prep.','反对；靠着；对比'],
    toward:['prep.','朝向；趋近'], towards:['prep.','朝向；趋近'], across:['prep.','穿过；横跨'],
    along:['prep.','沿着；顺着'], around:['prep./adv.','在…周围；大约'], behind:['prep.','在…后面；落后于'],
    beside:['prep.','在…旁边'], beyond:['prep.','超出；在…之外'], per:['prep.','每；按照'], via:['prep.','通过；经由'],
    and:['conj.','和；并且；然后'], but:['conj.','但是；然而；除了'], or:['conj.','或者；否则'],
    if:['conj.','如果；是否'], because:['conj.','因为'], as:['conj./prep.','作为；像…一样；当…时；因为'],
    until:['conj./prep.','直到…为止'], till:['conj./prep.','直到'], while:['conj.','当…时候；然而；尽管'],
    although:['conj.','尽管；虽然'], though:['conj./adv.','虽然；不过'], since:['conj./prep.','自从；既然；因为'],
    unless:['conj.','除非；如果不'], whether:['conj.','是否；不管'], yet:['adv./conj.','然而；还；已经'],
    so:['adv./conj.','如此；所以；以便'], than:['conj.','比'], that:['pron./conj.','那；那个；引导从句（无实义）'],
    this:['pron./det.','这；这个'], these:['pron./det.','这些'], those:['pron./det.','那些'],
    which:['pron./det.','哪一个；引导定语从句指代前文事物'], who:['pron.','谁；引导定语从句指代人'],
    whom:['pron.','谁（宾格）'], whose:['pron./det.','谁的；其…的'], what:['pron./det.','什么；所…的事物'],
    when:['conj./adv.','当…的时候；什么时候'], where:['conj./adv.','在…的地方；哪里'],
    why:['adv.','为什么'], how:['adv.','如何；怎样；多么'],
    i:['pron.','我'], you:['pron.','你；你们'], he:['pron.','他'], she:['pron.','她'], it:['pron.','它'],
    we:['pron.','我们'], they:['pron.','他们；它们'], me:['pron.','我（宾格）'], him:['pron.','他（宾格）'],
    her:['pron./det.','她（宾格）；她的'], us:['pron.','我们（宾格）'], them:['pron.','他们（宾格）'],
    my:['det.','我的'], your:['det.','你的；你们的'], his:['det./pron.','他的'], its:['det.','它的'],
    our:['det.','我们的'], their:['det.','他们的；它们的'], mine:['pron.','我的'], yours:['pron.','你的'],
    ours:['pron.','我们的'], theirs:['pron.','他们的'],
    myself:['pron.','我自己'], yourself:['pron.','你自己'], himself:['pron.','他自己'],
    herself:['pron.','她自己'], itself:['pron.','它自己'], ourselves:['pron.','我们自己'], themselves:['pron.','他们自己'],
    be:['v.','是；存在；成为'], have:['v./aux.','有；吃/喝；完成时助动词'], do:['v./aux.','做；干；助动词'],
    can:['modal','能；可以'], could:['modal','能够；可以（委婉/过去式）'],
    will:['modal/n.','将要；愿意；意志'], would:['modal','将会；愿意；过去常常'],
    shall:['modal','将要；应该'], should:['modal','应该；本应；万一'],
    may:['modal','可能；可以'], might:['modal','或许；可能'], must:['modal','必须；一定'],
    not:['adv.','不；没有'], no:['det./adv.','没有；不'], nor:['conj.','也不'],
    all:['det./pron.','全部；所有'], any:['det./pron.','任何；一些'], both:['det./pron.','两者都'],
    each:['det./pron.','每个'], every:['det.','每一个'], either:['det./conj.','两者之一；也（不）'],
    neither:['det./conj.','两者都不'], some:['det./pron.','一些；某个'], many:['det./pron.','许多（可数）'],
    much:['det./adv.','许多（不可数）；非常'], more:['det./adv.','更多的；更'], most:['det./adv.','最多的；最；大多数'],
    few:['det./pron.','很少；几乎没有（可数）'], little:['det./adv.','很少；一点点；小的'],
    other:['det./pron.','其他的；另外的'], another:['det./pron.','另一个；又一个'],
    such:['det./pron.','这样的；如此的'], same:['adj./pron.','相同的；同一的'], own:['adj./v.','自己的；拥有'],
    only:['adv./adj.','仅仅；唯一'], just:['adv.','刚刚；仅仅；正好'], also:['adv.','也；而且'],
    too:['adv.','也；太'], very:['adv.','非常；很'], even:['adv.','甚至；连…都'],
    still:['adv./adj.','仍然；还是；静止的'], already:['adv.','已经'], always:['adv.','总是；一直'],
    never:['adv.','从不；决不'], ever:['adv.','曾经；究竟'], often:['adv.','经常'],
    usually:['adv.','通常'], sometimes:['adv.','有时'], again:['adv.','再次；又'],
    then:['adv.','然后；那时；那么'], now:['adv.','现在；如今'], here:['adv.','这里'], there:['adv.','那里；存在（there be）'],
    up:['adv./prep.','向上；上升；增加'], down:['adv./prep.','向下；下降'], out:['adv.','出去；向外；彻底'],
    off:['adv./prep.','离开；关掉'], away:['adv.','离开；远离'], back:['adv./n.','回来；向后；背部'],
    however:['adv.','然而；不过（高频转折词）'], moreover:['adv.','此外；而且（递进）'],
    furthermore:['adv.','此外；再者'], therefore:['adv.','因此；所以（因果）'],
    thus:['adv.','因此；如此'], hence:['adv.','因此；从此'], consequently:['adv.','因此；结果'],
    nevertheless:['adv.','尽管如此；然而'], otherwise:['adv.','否则；在其他方面'],
    instead:['adv.','反而；代替'], meanwhile:['adv.','与此同时'], finally:['adv.','最终；最后'],
    ultimately:['adv.','最终；归根结底'], recently:['adv.','最近；近来'], recent:['adj.','最近的；近来的'],
    entirely:['adv.','完全地；彻底地'], enough:['adv./det.','足够地；足够的'],
    one:['num./pron.','一；一个；泛指“人”'], two:['num.','二'], three:['num.','三'], four:['num.','四'],
    five:['num.','五'], first:['ord./adv.','第一；首先'], second:['ord./n.','第二；秒'], third:['ord.','第三'],
    last:['adj./v.','最后的；上一个；持续'], next:['adj./adv.','下一个；紧接着'],
    good:['adj.','好的；有益的'], bad:['adj.','坏的；糟糕的'], nice:['adj.','好的；宜人的；不错的'],
    new:['adj.','新的'], old:['adj.','旧的；年老的'], young:['adj.','年轻的'],
    big:['adj.','大的'], small:['adj.','小的'], long:['adj./adv.','长的；长久地'], short:['adj.','短的；缺乏的'],
    high:['adj./adv.','高的；高度地'], low:['adj.','低的'], early:['adj./adv.','早的；早期'],
    late:['adj./adv.','晚的；迟到'], hard:['adj./adv.','困难的；努力地；坚硬的'], easy:['adj.','容易的'],
    right:['adj./n.','正确的；右边；权利'], wrong:['adj.','错误的'], true:['adj.','真实的；正确的'],
    false:['adj.','错误的；虚假的'], real:['adj.','真实的'], free:['adj.','自由的；免费的；空闲的'],
    full:['adj.','满的；完整的'], whole:['adj./n.','整个的；全部'], part:['n./v.','部分；分离'],
    time:['n./v.','时间；次数；时代'], year:['n.','年；年份'], day:['n.','天；日子'],
    week:['n.','周；星期'], month:['n.','月'], life:['n.','生活；生命'], world:['n.','世界'],
    man:['n.','男人；人类'], woman:['n.','女人'], child:['n.','孩子；儿童'], people:['n.','人们；民族'],
    person:['n.','人；个人'], thing:['n.','事情；东西'], way:['n.','方式；道路；方面'],
    work:['v./n.','工作；起作用；作品'], study:['v./n.','学习；研究'], school:['n.','学校；学派'],
    student:['n.','学生'], teacher:['n.','老师'], professor:['n.','教授'],
    home:['n./adv.','家；在国内'], house:['n.','房子'], apartment:['n.','公寓；套房'], room:['n.','房间；空间'],
    water:['n.','水'], food:['n.','食物'], money:['n.','钱；资金'], hand:['n./v.','手；递交'],
    eye:['n.','眼睛'], head:['n./v.','头；领导；朝向'], mind:['n./v.','头脑；心思；介意'],
    heart:['n.','心脏；核心'], word:['n.','单词；话语'], book:['n./v.','书；预订'],
    idea:['n.','想法；观念'], fact:['n.','事实'], case:['n.','情况；案例'], point:['n./v.','要点；分数；指出'],
    place:['n./v.','地方；放置'], group:['n./v.','组；群体'], number:['n.','数量；数字'],
    problem:['n.','问题；难题'], question:['n./v.','问题；质疑'], answer:['n./v.','答案；回答'],
    reason:['n./v.','原因；推理'], result:['n./v.','结果；导致'], rate:['n./v.','比率；速度；评价'],
    record:['n./v.','记录；创纪录的'], level:['n.','水平；程度'], state:['n./v.','状态；国家；陈述'],
    area:['n.','区域；领域'], system:['n.','系统；制度'], power:['n.','力量；权力；电力'],
    change:['v./n.','改变；变化'], process:['n./v.','过程；处理'],
    give:['v.','给；提供（give out 分发）'], take:['v.','拿；采取；花费'], make:['v.','制造；使；成为'],
    get:['v.','得到；变得（get+p.p. 被…）'], go:['v.','去；进行；变得'], come:['v.','来；出现'],
    see:['v.','看见；明白'], look:['v./n.','看；看起来'], know:['v.','知道；了解'],
    think:['v.','认为；思考'], say:['v.','说；表明'], tell:['v.','告诉；辨别'],
    speak:['v.','说；演讲'], talk:['v./n.','谈话；讨论'], ask:['v.','问；请求'],
    hear:['v.','听见；听说'], feel:['v.','感觉；认为'], find:['v.','发现；找到'],
    keep:['v.','保持；继续'], leave:['v.','离开；留下'], put:['v.','放；表达'],
    bring:['v.','带来；引起'], hold:['v.','握住；举办；认为'], turn:['v./n.','转动；变成'],
    start:['v./n.','开始'], begin:['v.','开始'], stop:['v./n.','停止；阻止'], end:['v./n.','结束；末端'],
    try:['v./n.','尝试；努力'], use:['v./n.','使用；用途'], need:['v./n.','需要'],
    want:['v.','想要；需要'], like:['v./prep.','喜欢；像…一样'], help:['v./n.','帮助'],
    show:['v./n.','展示；表明'], run:['v.','跑；经营；运转'], move:['v./n.','移动；感动'],
    live:['v./adj.','生活；居住；现场的'], believe:['v.','相信；认为'], happen:['v.','发生'],
    seem:['v.','似乎；好像'], become:['v.','变成；成为'], mean:['v./adj.','意味着；打算；吝啬的'],
    call:['v./n.','呼叫；称作（call up 打电话给）'], read:['v.','读；阅读'], write:['v.','写；写作'],
    learn:['v.','学习；得知'], teach:['v.','教；教授'], buy:['v.','买'], sell:['v.','卖'],
    pay:['v./n.','支付；付出代价'], spend:['v.','花费（时间/金钱）'], cost:['v./n.','花费；成本'],
    save:['v.','节省；挽救'], send:['v.','发送；派遣'], check:['v./n.','检查；核对'],
    rent:['v./n.','租用；租金'], return:['v./n.','归还；退货；返回'], lead:['v./n.','带领；导致（lead to）'],
    focus:['v./n.','专注；聚焦'], aim:['n./v.','目标；目的；瞄准'],
    apple:['n.','苹果；苹果公司'], internet:['n.','互联网'], capable:['adj.','有能力的；能胜任的'],
    childhood:['n.','童年；幼年时期'], development:['n.','发展；成长；开发'],
    education:['n.','教育；培养'], scientist:['n.','科学家'], cure:['n./v.','疗法；治愈'],
    passage:['n.','文章段落；通道；流逝'], purchase:['n./v.','购买；所购商品'],
    benefit:['v./n.','有益于；得益；益处'], intend:['v.','打算；意欲'], intended:['adj.','预期的；打算的'],
    observer:['n.','观察者；评论人士'], challenge:['n./v.','挑战；难题；质疑'],
    spoil:['v.','宠坏；娇惯；破坏'], spoiled:['adj.','被宠坏的；娇惯的'],
    researcher:['n.','研究员；调查者'], professor:['n.','教授'],
    semi:['pref.','半…；部分…'], retired:['adj.','退休的'],
    "don't":['aux.','不（do not 缩写）'], "doesn't":['aux.','不（does not 缩写）'], "didn't":['aux.','没有（did not 缩写）'],
    "isn't":['v.','不是（is not 缩写）'], "aren't":['v.','不是（are not 缩写）'], "wasn't":['v.','不是（was not 缩写）'], "weren't":['v.','不是（were not 缩写）'],
    "haven't":['aux.','还没（have not 缩写）'], "hasn't":['aux.','还没（has not 缩写）'], "hadn't":['aux.','尚未/过去未曾（had not 缩写）'],
    "won't":['modal','将不；不会（will not 缩写）'], "wouldn't":['modal','不会；不愿（would not 缩写）'],
    "can't":['modal','不能；不可能（cannot 缩写）'], "couldn't":['modal','不能；无法（could not 缩写）'],
    "shouldn't":['modal','不应该（should not 缩写）'], "mustn't":['modal','绝不可；禁止（must not 缩写）'],
    "it's":['abbr.','它是 / 它已经（it is / it has）'], "that's":['abbr.','那是（that is）'],
    "there's":['abbr.','有（there is）'], "what's":['abbr.','是什么（what is）'], "who's":['abbr.','是谁（who is）'],
    "i'm":['abbr.','我是（I am）'], "you're":['abbr.','你是（you are）'], "we're":['abbr.','我们是（we are）'], "they're":['abbr.','他们是（they are）'],
    "i've":['abbr.','我已经（I have）'], "you've":['abbr.','你已经（you have）'], "we've":['abbr.','我们已经（we have）'], "they've":['abbr.','他们已经（they have）'],
    "i'll":['abbr.','我将（I will）'], "you'll":['abbr.','你将（you will）'], "he'll":['abbr.','他将（he will）'], "she'll":['abbr.','她将（she will）'], "we'll":['abbr.','我们将（we will）'], "they'll":['abbr.','他们将（they will）'],
    "i'd":['abbr.','我会 / 我曾（I would / I had）'], "you'd":['abbr.','你会 / 你最好（you would / you had）'], "he'd":['abbr.','他会 / 他曾'], "she'd":['abbr.','她会 / 她曾'], "we'd":['abbr.','我们会 / 我们曾'], "they'd":['abbr.','他们会 / 他们曾'],
    "let's":['abbr.','让我们（let us）'],
  };

  /* -------------------- 2. GLOBAL VOCAB INDEX & 4-LAYER LOOKUP -------------------- */
  function buildVocabIndex() {
    if (typeof DATA_CACHE === 'undefined') return new Map();
    const keys = Object.keys(DATA_CACHE).sort();
    const sig = keys.map(k => k + ':' + (DATA_CACHE[k]?.vocab?.length || 0)).join('|');
    if (STUDIO.vocabIndex && STUDIO.vocabIndexSig === sig) return STUDIO.vocabIndex;

    const map = new Map();
    // Prioritize current subject first so deck-specific metadata (uid, freq, collocations) matches first
    const ordered = [];
    if (typeof state !== 'undefined' && state.subject && DATA_CACHE[state.subject]?.vocab) {
      ordered.push(state.subject);
    }
    for (const k of keys) {
      if (k !== state?.subject && DATA_CACHE[k]?.vocab?.length) ordered.push(k);
    }
    for (const sid of ordered) {
      const list = DATA_CACHE[sid].vocab || [];
      for (const item of list) {
        if (!item?.w) continue;
        const low = String(item.w).trim().toLowerCase();
        if (!low) continue;
        if (!map.has(low)) map.set(low, { ...item, _sid: sid });
      }
    }
    STUDIO.vocabIndex = map;
    STUDIO.vocabIndexSig = sig;
    return map;
  }

  function candidateLemmas(word) {
    const w = word.toLowerCase().replace(/’/g, "'").replace(/^['-]+|['-]+$/g, '');
    const out = [];
    if (w) out.push(w);
    const noPoss = w.replace(/'s$/i, '');
    if (noPoss && !out.includes(noPoss)) out.push(noPoss);
    const add = (x) => { if (x && x.length >= 2 && !out.includes(x)) out.push(x); };
    if (IRREGULAR_LEMMAS[noPoss]) add(IRREGULAR_LEMMAS[noPoss]);
    if (w.includes('-')) {
      w.split('-').forEach(p => { if (p.length >= 2) add(p); });
    }
    if (w.endsWith('ies') && w.length > 4) add(w.slice(0, -3) + 'y');
    if (w.endsWith('ves') && w.length > 4) { add(w.slice(0, -3) + 'f'); add(w.slice(0, -3) + 'fe'); }
    if (w.endsWith('s') && !w.endsWith('ss') && w.length > 2) add(w.slice(0, -1));
    if (w.endsWith('es') && w.length > 3) add(w.slice(0, -2));
    if (w.endsWith('ied') && w.length > 4) add(w.slice(0, -3) + 'y');
    if (w.endsWith('ed') && w.length > 3) {
      const stem = w.slice(0, -2);
      add(stem);
      add(stem + 'e');
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) add(stem.slice(0, -1));
    }
    if (w.endsWith('ing') && w.length > 4) {
      const stem = w.slice(0, -3);
      add(stem);
      add(stem + 'e');
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) add(stem.slice(0, -1));
      if (stem.endsWith('y')) add(stem.slice(0, -1) + 'ie');
    }
    if (w.endsWith('ier') && w.length > 4) add(w.slice(0, -3) + 'y');
    if (w.endsWith('iest') && w.length > 5) add(w.slice(0, -4) + 'y');
    if (w.endsWith('er') && w.length > 3) { add(w.slice(0, -2)); add(w.slice(0, -1)); }
    if (w.endsWith('est') && w.length > 4) { add(w.slice(0, -3)); add(w.slice(0, -2)); }
    if (w.endsWith('ily') && w.length > 4) add(w.slice(0, -3) + 'y');
    if (w.endsWith('ly') && w.length > 3) { add(w.slice(0, -2)); add(w.slice(0, -2) + 'e'); }
    return out;
  }

  function lookupEnglishWord(rawWord) {
    const clean = String(rawWord || '').trim().replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
    if (!clean) return null;
    const low = clean.toLowerCase();
    const cands = candidateLemmas(clean);
    const idx = buildVocabIndex();

    // Layer 1: Exact / lemma match in full loaded vocab decks (12,803+ CET6 / CET4 / Kaoyan)
    for (const c of cands) {
      const hit = idx.get(c);
      if (hit) {
        const rawColloc = String(hit.c || '').trim();
        const cleanColloc = /^(考纲词|高频词|核心词|真题词|基础词)$/.test(rawColloc) ? '' : rawColloc;
        return {
          word: clean,
          lemma: hit.w,
          inflected: hit.w.toLowerCase() !== low.replace(/’/g, "'"),
          ph: hit.ph || hit.p || '',
          pos: typeof formatPos === 'function' ? formatPos(hit) : (hit.pos || ''),
          meaning: hit.m || '',
          colloc: cleanColloc,
          ex: hit.ex || '',
          ex_cn: hit.ex_cn || '',
          uid: hit.uid || (hit.r ? 'v_' + hit.r : ''),
          sid: hit._sid || '',
          source: 'local-deck',
        };
      }
    }

    // Layer 2: Built-in high-frequency basic English dictionary
    for (const c of cands) {
      const b = BASIC_DICT[c];
      if (b) {
        return {
          word: clean,
          lemma: c,
          inflected: c !== low,
          ph: '',
          pos: b[0],
          meaning: b[1],
          colloc: '',
          ex: '',
          ex_cn: '',
          uid: '',
          sid: '',
          source: 'basic-dict',
        };
      }
    }

    // Layer 3: Hyphenated compound split (e.g. Internet-capable, semi-retired)
    if (low.includes('-')) {
      const parts = low.split('-').filter(Boolean);
      const partDefs = parts.map(p => lookupEnglishWord(p)).filter(Boolean);
      if (partDefs.length) {
        return {
          word: clean,
          lemma: clean,
          inflected: false,
          ph: '',
          pos: 'comp.',
          meaning: partDefs.map(d => `${d.word}(${d.meaning.split(/[；;，,]/)[0]})`).join(' + '),
          colloc: '复合词拆分释义',
          ex: '',
          ex_cn: '',
          uid: '',
          sid: '',
          source: 'compound',
        };
      }
    }

    // Layer 4: Cached AI lookup
    if (STUDIO.aiWordCache.has(low)) return STUDIO.aiWordCache.get(low);

    return {
      word: clean,
      lemma: clean,
      inflected: false,
      ph: '',
      pos: '',
      meaning: '',
      colloc: '',
      uid: '',
      sid: '',
      source: 'miss',
    };
  }

  /* -------------------- 3. SENTENCE MATCHER + OFFLINE GRAMMAR ANALYZER -------------------- */
  const STOP_WORDS = new Set([
    'the','a','an','in','on','at','to','for','of','with','from','by','and','but','or','is','are','was','were','be',
    'been','being','have','has','had','do','does','did','it','its','this','that','these','those','they','them','their',
    'we','us','our','you','your','he','him','his','she','her','i','me','my','as','into','not','no','so','up','out','can','will'
  ]);

  function normalizeEnglishTokens(str) {
    return String(str || '')
      .replace(/_{2,}\s*\d+\s*_{2,}/g, ' ')
      .replace(/\b\d+\.\s*[A-Z]\)\s*/g, ' ')
      .toLowerCase()
      .match(/[a-z]+(?:['’-][a-z]+)*/g) || [];
  }

  function matchPaperTranslations(selectedText) {
    if (typeof activeReadingPaper === 'undefined' || !activeReadingPaper) return [];
    const selToks = normalizeEnglishTokens(selectedText).filter(t => t.length >= 2);
    if (!selToks.length) return [];
    const selSet = new Set(selToks);
    const pool = [];
    const p = activeReadingPaper;
    if (Array.isArray(p.sentenceMap) && p.sentenceMap.length) {
      for (const s of p.sentenceMap) {
        if (!s?.en || !s?.cn) continue;
        let enBlanked = s.enBlanked || '';
        if (!enBlanked && s.isBlank && s.qnum && Array.isArray(p.secAItems)) {
          const hitA = p.secAItems.find(b => b.qnum === s.qnum);
          if (hitA) enBlanked = `${hitA.before || ''}______ (${s.qnum})${hitA.after || ''}`.trim();
        }
        pool.push({
          en: s.en,
          enBlanked: enBlanked || s.en,
          cn: s.cn,
          tag: s.isBlank ? `Section A · 第 ${s.qnum} 空` : `Section C`,
          isBlank: Boolean(s.isBlank),
          qnum: s.qnum || 0,
          blankMeaning: s.blankMeaning || '',
          order: s.order ?? pool.length,
        });
      }
    } else {
      if (Array.isArray(p.secAItems) && Array.isArray(p.secAParagraphs)) {
        const segs = p.secAParagraphs.flat();
        for (const seg of segs) {
          const b = p.secAItems[seg.idx];
          if (!b?.cn) continue;
          const fullEn = `${seg.lead || ''} ${seg.before || ''} ${b.matchedForm || b.item?.w || ''} ${seg.after || ''}`;
          const blankEn = `${seg.lead || ''}${seg.before || ''}______ (${b.qnum})${seg.after || ''}`.trim();
          pool.push({ en: fullEn, enBlanked: blankEn, cn: b.cn, tag: `Section A · 第 ${b.qnum} 空`, isBlank: true, qnum: b.qnum, blankMeaning: b.item?.m || '', order: seg.idx });
        }
      }
      if (Array.isArray(p.secCQuestions)) {
        for (const q of p.secCQuestions) {
          if (!q?.cn) continue;
          const fullEn = q.sent || q.item?.ex || '';
          if (fullEn) pool.push({ en: fullEn, cn: q.cn, tag: `Section C · 第 ${q.qnum} 题`, isBlank: false, qnum: q.qnum, order: 100 + q.qnum });
        }
      }
    }
    if (!pool.length) return [];

    const scored = [];
    for (const item of pool) {
      const toks = normalizeEnglishTokens(item.en);
      if (!toks.length) continue;
      let hit = 0, contentHit = 0;
      const seen = new Set();
      for (const t of toks) {
        if (selSet.has(t) && !seen.has(t)) {
          seen.add(t);
          hit++;
          if (!STOP_WORDS.has(t)) contentHit++;
        }
      }
      const uniqueSent = new Set(toks).size;
      const ratioSel = hit / Math.max(1, selSet.size);
      const ratioSent = hit / Math.max(1, uniqueSent);
      const score = contentHit * 2.2 + hit * 0.6 + ratioSel * 3 + ratioSent * 2;
      // Require strong lexical match so multi-sentence highlights return ONLY sentences actually inside the selection
      const isShortSel = selSet.size <= 10;
      const strongMatch = isShortSel
        ? (hit >= 2 && (contentHit >= 1 || ratioSel >= 0.45))
        : (ratioSent >= 0.45 && contentHit >= 2);
      if (strongMatch) {
        scored.push({ ...item, score, hit, contentHit, ratioSel, ratioSent });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    const picked = [];
    const seenCn = new Set();
    for (const s of scored) {
      if (seenCn.has(s.cn)) continue;
      if (picked.length === 0 || (s.ratioSent >= 0.45 && s.contentHit >= 2)) {
        picked.push(s);
        seenCn.add(s.cn);
      }
      if (picked.length >= 6) break;
    }
    // Present multi-sentence translations in their natural reading order in the passage!
    picked.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return picked;
  }

  function maskBlankSpoilerInCn(cn, blankMeaning) {
    if (!cn || !blankMeaning) return { text: cn, masked: false };
    const pieces = String(blankMeaning)
      .replace(/[（(][^）)]*[）)]/g, ' ')
      .replace(/\b[a-z]+\./gi, ' ')
      .split(/[；;，,、/\s]+/)
      .map(s => s.trim())
      .filter(s => s.length >= 1 && /[\u4e00-\u9fa5]/.test(s))
      .sort((a, b) => b.length - a.length);
    let out = cn;
    let masked = false;
    for (const p of pieces) {
      if (out.includes(p)) {
        out = out.split(p).join('【____】');
        masked = true;
      }
    }
    return { text: out, masked };
  }

  function extractMatchingChineseClause(selectedText, fullCn) {
    if (!selectedText || !fullCn) return null;
    const rawClauses = String(fullCn)
      .split(/[，,；;：:——。！？!?]+/)
      .map(s => s.trim())
      .filter(Boolean);
    if (rawClauses.length < 2) return null;

    const rawWords = normalizeEnglishTokens(selectedText);
    const wordCnStems = [];
    const seenW = new Set();
    for (const w of rawWords) {
      if (w.length < 2 || STOP_WORDS.has(w) || seenW.has(w)) continue;
      seenW.add(w);
      const info = lookupEnglishWord(w);
      if (!info?.meaning) continue;
      const pieces = String(info.meaning)
        .replace(/[（(][^）)]*[）)]/g, ' ')
        .replace(/\b[a-z]+\./gi, ' ')
        .split(/[；;，,、/\s]+/)
        .map(x => x.trim().replace(/的$|地$|得$/, ''))
        .filter(x => /[\u4e00-\u9fa5]/.test(x) && x.length >= 1);
      const stems = new Set();
      for (const p of pieces) {
        stems.add(p);
        if (p.length >= 2) {
          for (let i = 0; i < p.length - 1; i++) stems.add(p.slice(i, i + 2));
        }
      }
      if (stems.size) wordCnStems.push({ w, stems: [...stems] });
    }
    if (!wordCnStems.length) return null;

    const scores = rawClauses.map((cl, idx) => {
      let hitWords = 0;
      let hitWeight = 0;
      for (const ws of wordCnStems) {
        let best = 0;
        for (const st of ws.stems) {
          if (cl.includes(st)) best = Math.max(best, st.length >= 2 ? 2 : 1);
        }
        if (best > 0) { hitWords++; hitWeight += best; }
      }
      return { idx, cl, hitWords, hitWeight };
    });

    const maxW = Math.max(...scores.map(s => s.hitWeight));
    if (maxW <= 0) return null;
    const matched = scores.filter(s => s.hitWeight >= Math.max(2, maxW * 0.45));
    // Must strictly isolate a subset of clauses (otherwise it covers the whole sentence!)
    if (!matched.length || matched.length >= rawClauses.length) return null;
    // Keep contiguous slice of matched clauses
    const firstI = matched[0].idx;
    const lastI = matched[matched.length - 1].idx;
    if (lastI - firstI + 1 >= rawClauses.length) return null;
    return rawClauses.slice(firstI, lastI + 1).join('，');
  }

  function extractKeyVocabFromSelection(selectedText) {
    const rawWords = String(selectedText || '')
      .replace(/_{2,}\s*\d+\s*_{2,}/g, ' ')
      .replace(/\b\d+\.\s*[A-Z]\)\s*/g, ' ')
      .match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
    const seen = new Set();
    const res = [];
    for (const w of rawWords) {
      const low = w.toLowerCase();
      if (low.length < 3 || STOP_WORDS.has(low) || seen.has(low)) continue;
      seen.add(low);
      const info = lookupEnglishWord(w);
      if (info && info.meaning) {
        res.push(info);
      }
      if (res.length >= 8) break;
    }
    // If all words were short/function words (e.g. "in recent years" -> "recent", "years" already caught; "give out"), include shorter ones
    if (!res.length) {
      for (const w of rawWords) {
        const low = w.toLowerCase();
        if (seen.has(low)) continue;
        seen.add(low);
        const info = lookupEnglishWord(w);
        if (info && info.meaning) res.push(info);
        if (res.length >= 6) break;
      }
    }
    return res;
  }

  function analyzeOfflineGrammar(selectedText) {
    const clean = String(selectedText || '').replace(/_{2,}\s*\d+\s*_{2,}/g, ' [空格] ').trim();
    const low = clean.toLowerCase();
    const notes = [];
    if (/\b(however|nevertheless|nonetheless|yet|but|whereas|while)\b/.test(low)) {
      notes.push('转折逻辑信号：关注后半句核心态度或出题点');
    }
    if (/\b(moreover|furthermore|besides|in addition|also)\b/.test(low)) {
      notes.push('递进关系：补充进一步论据或强化前文观点');
    }
    if (/\b(consequently|therefore|thus|hence|as a result|so that)\b/.test(low)) {
      notes.push('因果关系：引出前文导致的结果或结论');
    }
    if (/\b(although|though|even though|even if|unless|despite|in spite of)\b/.test(low)) {
      notes.push('让步/条件结构：主句才是作者真正强调的重心');
    }
    if (/\b(enough\s+to\s+[a-z]+)/.test(low)) {
      notes.push('固定结构 `enough to do`：足够…以至于能够做某事');
    }
    if (/\b(even\s+when|when|while)\s+[a-z]+ing\b/.test(low)) {
      notes.push('状语从句省略：连词 + V-ing（逻辑主语与主句主语一致）');
    }
    if (/\b(is|are|was|were|be|been|get|got)\s+[a-z]+(ed|en|wn|lt|nt|pt|ht)\b/.test(low)) {
      notes.push('被动语态 `be/get + 过去分词`：表被动动作或状态');
    }
    if (/\b(which|who|whom|whose|that)\s+[a-z]+/.test(low)) {
      notes.push('从句结构（`which/that/who`）：留意修饰的先行词或主干动词');
    }
    if (/\b(have|has|had)\s+[a-z]+(ed|en|wn|ne|nt|lt|pt)\b/.test(low)) {
      notes.push('完成时态 `have/has/had + p.p.`：强调已完成动作对当前的影响');
    }
    if (/\b(should|would|could|might|may|must)\s+(not\s+)?[a-z]+\b/.test(low)) {
      notes.push('情态动词结构：表达建议、推测或委婉判断语气');
    }
    if (/\b(will|shall)\s+(not\s+)?[a-z]+\b/.test(low)) {
      notes.push('一般将来时 `will + 动词原形`：表将来预测或必然趋势');
    }
    if (/\bif\s+.+\b(would|could|might)\b/.test(low)) {
      notes.push('虚拟/假设条件句：`if ... would/could` 表与现实相反或假设结果');
    }
    if (/\b(it is true|of course|in fact|for example|on the whole)\b/.test(low)) {
      notes.push('插入语/让步评论：阅读时可先跳过看前后主干，再回补语气');
    }
    if (/\b(in recent years|at the same time|as intended|point out|give out|call up|lead to)\b/.test(low)) {
      const m = low.match(/\b(in recent years|at the same time|as intended|point out|give out|call up|lead to)\b/);
      if (m) notes.push(`高频固定短语 \`${m[1]}\``);
    }
    if (/\bup\s+\d+%|\bdown\s+\d+%/.test(low)) {
      notes.push('数据对比表达：`up/down + 百分比 + from...` 表示同比增减幅度');
    }
    return notes.slice(0, 3);
  }

  /* -------------------- 4. INDEXEDDB PERSISTENCE FOR PAPER INK & DRAFT -------------------- */
  function openInkDb() {
    if (!STUDIO.db) {
      STUDIO.db = new Promise((resolve, reject) => {
        const req = indexedDB.open('DingDeckReadingInk', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('sheets');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => resolve(req.result);
      });
    }
    return STUDIO.db;
  }

  async function saveInkLayer(kind) {
    if (!STUDIO.paperId) return;
    const key = `${STUDIO.paperId}:${kind}`;
    const payload = kind === 'paper'
      ? { strokes: STUDIO.paperStrokes, baseW: STUDIO.paperBaseW }
      : { strokes: STUDIO.draftStrokes, baseW: STUDIO.draftBaseW, view: { ...STUDIO.draftView } };
    try {
      const db = await openInkDb();
      const tx = db.transaction('sheets', 'readwrite');
      const store = tx.objectStore('sheets');
      if (payload.strokes.length) store.put(payload, key);
      else store.delete(key);
    } catch {}
  }

  function scheduleSaveInk(kind) {
    clearTimeout(STUDIO.saveTimers[kind]);
    STUDIO.saveTimers[kind] = setTimeout(() => saveInkLayer(kind), 260);
  }

  async function loadInkForPaper(paperId) {
    STUDIO.paperId = paperId || '';
    STUDIO.paperStrokes = [];
    STUDIO.draftStrokes = [];
    STUDIO.paperBaseW = 0;
    STUDIO.draftBaseW = 0;
    STUDIO.draftView = { x: 0, y: 0, z: 1 };
    if (!paperId) return;
    try {
      const db = await openInkDb();
      const readKey = (k) => new Promise((res) => {
        const tx = db.transaction('sheets', 'readonly');
        const r = tx.objectStore('sheets').get(k);
        r.onsuccess = () => res(r.result || null);
        r.onerror = () => res(null);
      });
      const [pData, dData] = await Promise.all([readKey(`${paperId}:paper`), readKey(`${paperId}:draft`)]);
      if (STUDIO.paperId !== paperId) return;
      if (pData && Array.isArray(pData.strokes)) {
        STUDIO.paperStrokes = pData.strokes;
        STUDIO.paperBaseW = pData.baseW || 0;
      }
      if (dData && Array.isArray(dData.strokes)) {
        STUDIO.draftStrokes = dData.strokes;
        STUDIO.draftBaseW = dData.baseW || 0;
        if (dData.view && Number.isFinite(dData.view.z)) STUDIO.draftView = { ...dData.view };
      }
      redrawPaperCanvas();
      redrawDraftCanvas();
    } catch {}
  }

  /* -------------------- 5. DOM WORD TOKENIZATION (EVERY SINGLE WORD CLICKABLE) -------------------- */
  function tokenizeReadingWords(paperEl) {
    if (!paperEl) return;
    const selectors = '.cet-passage, .cet-dir, .cet-q-stem';
    const containers = paperEl.querySelectorAll(selectors);
    const wordRe = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

    containers.forEach((root) => {
      if (root.dataset.rsTokenized === '1') return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          if (!node.nodeValue || !/[A-Za-z]/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
          const p = node.parentElement;
          if (!p) return NodeFilter.FILTER_REJECT;
          if (p.closest('.cet-blank, .rs-w, .badge, button, script, style')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      const textNodes = [];
      let cur;
      while ((cur = walker.nextNode())) textNodes.push(cur);

      for (const tn of textNodes) {
        const text = tn.nodeValue;
        wordRe.lastIndex = 0;
        let lastIdx = 0;
        let m;
        let frag = null;
        while ((m = wordRe.exec(text)) !== null) {
          if (!frag) frag = document.createDocumentFragment();
          if (m.index > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
          const span = document.createElement('span');
          span.className = 'rs-w';
          span.dataset.w = m[0];
          span.textContent = m[0];
          frag.appendChild(span);
          lastIdx = m.index + m[0].length;
        }
        if (frag) {
          if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
          tn.parentNode.replaceChild(frag, tn);
        }
      }
      root.dataset.rsTokenized = '1';
    });
  }

  /* -------------------- 6. FLOATING WORD & ARBITRARY-SELECTION POPOVER (PLAN A) -------------------- */
  function ensurePopover() {
    if (!STUDIO.popoverEl) {
      const el = document.createElement('div');
      el.id = 'rsPopover';
      el.className = 'rs-popover';
      el.hidden = true;
      document.body.appendChild(el);
      STUDIO.popoverEl = el;
    }
    return STUDIO.popoverEl;
  }

  function closeReadingPopover() {
    if (STUDIO.popoverEl) STUDIO.popoverEl.hidden = true;
    document.querySelectorAll('.rs-w.rs-w-active').forEach(el => el.classList.remove('rs-w-active'));
    STUDIO.popoverAnchor = null;
  }

  function positionPopoverNearRect(anchorRect, topRect = anchorRect) {
    const pop = ensurePopover();
    pop.hidden = false;
    pop.style.visibility = 'hidden';
    pop.style.left = '12px';
    pop.style.top = '12px';

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pw = Math.min(pop.offsetWidth || 320, vw - 20);
    const ph = pop.offsetHeight || 160;

    // Horizontally align with selection/word left, clamped safely inside viewport
    let left = anchorRect.left;
    if (left + pw > vw - 12) left = vw - pw - 12;
    if (left < 12) left = 12;

    // Place RIGHT BELOW the exact highlighted line (flip above ONLY if clipped at viewport bottom)
    let top = anchorRect.bottom + 8;
    let placedAbove = false;
    if (top + ph > vh - 12 && topRect.top - ph - 8 >= 12) {
      top = topRect.top - ph - 8;
      placedAbove = true;
    } else if (top + ph > vh - 12) {
      top = Math.max(12, vh - ph - 12);
    }

    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
    pop.dataset.pos = placedAbove ? 'above' : 'below';
    pop.style.visibility = 'visible';
    STUDIO.popoverOpenedAt = Date.now();
    const sc = document.querySelector('.stage-scroll');
    STUDIO.popoverScrollTop = sc ? sc.scrollTop : 0;
  }

  function isWordStarredInCurrentDeck(info) {
    if (!info?.uid || typeof state === 'undefined') return false;
    const sid = state.subject;
    return Boolean(state.vocabProg?.[sid]?.wrong?.[info.uid]);
  }

  function toggleStarFromReading(uid, sid, btnEl) {
    if (!uid || typeof state === 'undefined') return;
    const targetSid = (state.vocabProg?.[state.subject] && DATA_CACHE?.[state.subject]?.vocab?.some(v => v.uid === uid))
      ? state.subject : (sid || state.subject);
    const prog = state.vocabProg?.[targetSid];
    if (!prog) return;
    if (!prog.wrong) prog.wrong = {};
    if (prog.wrong[uid]) {
      delete prog.wrong[uid];
      if (btnEl) { btnEl.classList.remove('active'); btnEl.textContent = '☆ 加错词本'; }
      if (typeof showKeyToast === 'function') showKeyToast('已移出错词本', '');
    } else {
      prog.wrong[uid] = 1;
      if (btnEl) { btnEl.classList.add('active'); btnEl.textContent = '★ 已进错词本'; }
      if (typeof showKeyToast === 'function') showKeyToast('已加入错词本，后续将自动回炉巩固！', 'ok');
    }
    if (typeof saveState === 'function') saveState();
  }

  async function showWordPopover(wordEl, rawWord) {
    const info = lookupEnglishWord(rawWord);
    if (!info) return;
    closeReadingPopover();
    if (wordEl) wordEl.classList.add('rs-w-active');

    const anchorRect = wordEl.getBoundingClientRect();
    const pop = ensurePopover();
    const hasAi = typeof activeModel !== 'undefined' && !!activeModel;
    const starred = isWordStarredInCurrentDeck(info);
    const safeSpeak = esc(info.word).replace(/'/g, "\\'");

    const renderBody = (data, loadingAi = false) => {
      const lemmaTag = data.inflected && data.lemma
        ? `<span class="rs-pop-lemma">原形：${esc(data.lemma)}</span>` : '';
      const meaningHtml = data.meaning
        ? `<div class="rs-pop-mean">${data.pos ? `<span class="rs-pop-pos">${esc(data.pos)}</span>` : ''}<span>${esc(data.meaning)}</span></div>`
        : (loadingAi
          ? `<div class="rs-pop-loading">✨ 正在调用 AI 实时查词与语境注音…</div>`
          : `<div class="rs-pop-miss">本地词库未收录该专有名词/生僻词${hasAi ? '' : '（连接 AI 后可任意实时查词）'}</div>`);
      const collocHtml = data.colloc ? `<div class="rs-pop-sub"><b>搭配：</b>${esc(data.colloc)}</div>` : '';
      const allowEx = Boolean(typeof activeReadingPaper !== 'undefined' && activeReadingPaper?.submitted);
      const exHtml = (allowEx && data.ex) ? `<div class="rs-pop-ex"><div>${esc(data.ex)}</div>${data.ex_cn ? `<div class="rs-pop-ex-cn">${esc(data.ex_cn)}</div>` : ''}</div>` : '';
      const starBtn = data.uid
        ? `<button type="button" class="rs-pop-btn ${starred ? 'active' : ''}" data-rs-star="${esc(data.uid)}" data-rs-sid="${esc(data.sid || '')}">${starred ? '★ 已进错词本' : '☆ 加错词本'}</button>` : '';
      pop.innerHTML = `
        <div class="rs-pop-float-acts">
          <button type="button" class="rs-pop-x" onclick="closeReadingPopover()" aria-label="关闭">✕</button>
        </div>
        <div class="rs-pop-scroll">
          <div class="rs-pop-head single-act">
            <div class="rs-pop-word-row">
              <span class="rs-pop-word">${esc(data.word)}</span>
              ${data.ph ? `<span class="rs-pop-ph">${esc(data.ph)}</span>` : ''}
              ${lemmaTag}
            </div>
          </div>
          ${meaningHtml}
          ${collocHtml}
          ${exHtml}
          <div class="rs-pop-acts">
            <button type="button" class="rs-pop-btn" onclick="speakWord('${safeSpeak}')">🔊 朗读</button>
            ${starBtn}
          </div>
        </div>`;
      const sb = pop.querySelector('[data-rs-star]');
      if (sb) sb.onclick = () => toggleStarFromReading(sb.dataset.rsStar, sb.dataset.rsSid, sb);
      positionPopoverNearRect(anchorRect, anchorRect);
    };

    const needAi = info.source === 'miss' && hasAi && typeof personalModel === 'function';
    renderBody(info, needAi);

    if (needAi) {
      const reqId = ++STUDIO.aiReqSeq;
      try {
        const ctxSent = wordEl.closest('p, .cet-q-stem, .cet-dir')?.textContent?.trim()?.slice(0, 260) || '';
        const prompt = '给出英文单词在当前语境中的简明中文释义、音标、词性和1条常见搭配。返回 JSON：{"ph":"/音标/","pos":"n./v./adj.","meaning":"简明中文释义","colloc":"常见搭配"}。';
        const out = await personalModel(prompt, { word: info.word, context: ctxSent }, activeModel, null, null, { thinking: 'off' });
        if (reqId !== STUDIO.aiReqSeq || pop.hidden) return;
        const enriched = {
          ...info,
          ph: out?.ph || '',
          pos: out?.pos || '',
          meaning: out?.meaning || '暂无释义',
          colloc: out?.colloc || '',
          source: 'ai',
        };
        STUDIO.aiWordCache.set(info.word.toLowerCase(), enriched);
        renderBody(enriched, false);
      } catch {
        if (reqId === STUDIO.aiReqSeq && !pop.hidden) renderBody(info, false);
      }
    }
  }

  async function showSelectionTranslationPopover(selectedText, rects) {
    const cleanText = String(selectedText || '').replace(/\s+/g, ' ').trim();
    if (!cleanText) return;
    const validRects = rects.filter(r => r.width > 1 && r.height > 1);
    if (!validRects.length) return;
    const firstRect = validRects[0];
    const lastRect = validRects[validRects.length - 1];

    closeReadingPopover();
    const pop = ensurePopover();
    const hasAi = typeof activeModel !== 'undefined' && !!activeModel && typeof personalModel === 'function';
    const matchedSents = matchPaperTranslations(cleanText);
    const keyVocab = extractKeyVocabFromSelection(cleanText);
    const offlineGrammar = analyzeOfflineGrammar(cleanText);
    const submitted = Boolean(typeof activeReadingPaper !== 'undefined' && activeReadingPaper?.submitted);
    const hasBlankToken = /_{2,}\s*\d+\s*_{2,}/.test(cleanText);
    const cacheKey = `${submitted ? 'sub' : 'nosub'}:${cleanText.toLowerCase()}`;
    const cachedAi = STUDIO.aiSentCache.get(cacheKey);
    const speakText = cleanText.replace(/_{2,}\s*\d+\s*_{2,}/g, ' blank ').slice(0, 220).replace(/'/g, "\\'");

    const renderSentPop = (aiRes, aiLoading) => {
      const isPartialOffline = matchedSents.length === 1 && matchedSents[0].ratioSent < 0.72;
      let transHtml = '';
      if (aiRes?.translation || (Array.isArray(aiRes?.pairs) && aiRes.pairs.length)) {
        const aiPairs = Array.isArray(aiRes.pairs)
          ? aiRes.pairs.filter(x => x && x.cn).map(x => ({ cn: String(x.cn).trim(), en: String(x.en || '').trim() }))
          : [];
        const showPairEn = aiPairs.length >= 2;
        transHtml = `
          <div class="rs-pop-trans">
            <div class="rs-pop-sec-lbl">
              <span>✨ ${isPartialOffline ? '所划片段精准翻译' : `精准语境翻译${aiPairs.length > 1 ? `（共 ${aiPairs.length} 句）` : ''}`}</span>
              <span>${!submitted && hasBlankToken ? '<span class="rs-spoiler-tag">🛡️ 防剧透</span> ' : ''}<span class="rs-ai-tag">AI 极速</span></span>
            </div>
            ${aiPairs.length >= 2
              ? aiPairs.map(pr => `
                  <div class="rs-pop-sent-item">
                    <div class="rs-pop-trans-txt">${esc(pr.cn)}</div>
                    ${showPairEn && pr.en ? `<div class="rs-pop-trans-en">${esc(pr.en)}</div>` : ''}
                  </div>`).join('')
              : `<div class="rs-pop-trans-txt">${esc(aiRes.translation || aiPairs[0]?.cn || '')}</div>`}
          </div>`;
      } else if (aiLoading && isPartialOffline) {
        transHtml = `<div class="rs-pop-loading">⚡ 正在极速翻译你划选的片段…</div>`;
      } else if (matchedSents.length) {
        let spoilerMaskedAny = false;
        let spoilerHiddenAny = false;
        const safeLines = [];
        for (const s of matchedSents) {
          const enShow = (!submitted && s.isBlank) ? (s.enBlanked || s.en) : s.en;
          if (!submitted && s.isBlank) {
            const m = maskBlankSpoilerInCn(s.cn, s.blankMeaning);
            if (m.masked) {
              spoilerMaskedAny = true;
              safeLines.push({ text: m.text, en: enShow, muted: false });
            } else {
              spoilerHiddenAny = true;
              safeLines.push({ text: `【第 ${s.qnum} 空所在句 · 含待填空位，防剧透暂隐原译，交卷后自动展示】`, en: enShow, muted: true });
            }
          } else {
            safeLines.push({ text: s.cn, en: enShow, muted: false });
          }
        }
        const hasRealLine = safeLines.some(l => !l.muted);
        const isMultiSent = safeLines.length >= 2;
        if (hasRealLine && isPartialOffline) {
          const fullText = safeLines[0].text;
          const clauseHit = extractMatchingChineseClause(cleanText, fullText);
          const phraseGloss = keyVocab.slice(0, 6).map(k => String(k.meaning || '').split(/[；;，,]/)[0]).filter(Boolean).join(' · ');
          transHtml = `
            <div class="rs-pop-trans">
              <div class="rs-pop-sec-lbl">
                <span>📖 ${clauseHit ? '所划片段对应译文' : '所划短语词义拆解'}</span>
                <span>${spoilerMaskedAny ? '<span class="rs-spoiler-tag">🛡️ 防剧透已遮空</span>' : ''}${aiLoading ? ' <span class="rs-ai-tag pulse">AI 精译中…</span>' : ''}</span>
              </div>
              <div class="rs-pop-trans-txt">${esc(clauseHit || phraseGloss || '请查看下方核心词拆解')}</div>
              <details class="rs-pop-full-ref">
                <summary>查看所在整句参考译文</summary>
                <div class="rs-pop-full-ref-body">${esc(fullText)}</div>
              </details>
            </div>`;
        } else if (hasRealLine) {
          transHtml = `
            <div class="rs-pop-trans">
              <div class="rs-pop-sec-lbl">
                <span>📖 对应原句译文${isMultiSent ? `（共 ${safeLines.length} 句）` : ''}</span>
                <span>${(spoilerMaskedAny || spoilerHiddenAny) ? '<span class="rs-spoiler-tag">🛡️ 防剧透已遮空</span>' : ''}${aiLoading ? ' <span class="rs-ai-tag pulse">AI 精译中…</span>' : ''}</span>
              </div>
              ${safeLines.map(l => `
                <div class="rs-pop-sent-item">
                  <div class="rs-pop-trans-txt${l.muted ? ' rs-trans-muted' : ''}">${esc(l.text)}</div>
                  ${isMultiSent && l.en ? `<div class="rs-pop-trans-en">${esc(l.en.trim())}</div>` : ''}
                </div>`).join('')}
            </div>`;
        } else if (spoilerHiddenAny) {
          transHtml = `
            <div class="rs-pop-trans">
              <div class="rs-pop-sec-lbl">
                <span>🛡️ 防剧透保护中</span>
                ${aiLoading ? '<span class="rs-ai-tag pulse">AI 遮空翻译中…</span>' : ''}
              </div>
              <div class="rs-pop-miss" style="margin-top:2px">所划句子包含未交卷的选词填空，为避免提前透露答案已暂隐原句译文（交卷后自动解锁完整译文；绑定 AI Key 可实时遮空翻译任意长句）。</div>
            </div>`;
        }
      } else if (aiLoading) {
        transHtml = `<div class="rs-pop-loading">⚡ 正在极速翻译所选片段并拆解词语与语法…</div>`;
      } else {
        transHtml = `<div class="rs-pop-miss">离线模式下已为你拆解所选片段的核心词义与语法结构；连接个人 AI Key 后可实时「划哪译哪」精准直译任意短语与长句。</div>`;
      }

      const kwList = (Array.isArray(aiRes?.keywords) && aiRes.keywords.length)
        ? aiRes.keywords.map(k => ({ word: k.word || '', pos: k.pos || '', meaning: k.meaning || '' })).filter(k => k.word && k.meaning)
        : keyVocab;

      const kwHtml = kwList.length ? `
        <div class="rs-pop-sec">
          <div class="rs-pop-sec-lbl"><span>🔤 关键核心词</span></div>
          <div class="rs-kw-list">
            ${kwList.slice(0, 7).map(k => `
              <button type="button" class="rs-kw-chip" onclick="speakWord('${esc(k.word).replace(/'/g, "\\'")}')">
                <b>${esc(k.word)}</b>${k.pos ? ` <i>${esc(k.pos)}</i>` : ''} ${esc(k.meaning.split(/[；;]/)[0])}
              </button>`).join('')}
          </div>
        </div>` : '';

      const gramItems = (Array.isArray(aiRes?.grammar) && aiRes.grammar.length)
        ? aiRes.grammar
        : (typeof aiRes?.grammar === 'string' && aiRes.grammar.trim() ? [aiRes.grammar.trim()] : offlineGrammar);

      const gramHtml = gramItems.length ? `
        <div class="rs-pop-sec">
          <div class="rs-pop-sec-lbl"><span>📐 语法与句式要点</span></div>
          <ul class="rs-gram-list">
            ${gramItems.slice(0, 4).map(g => `<li>${esc(g)}</li>`).join('')}
          </ul>
        </div>` : '';

      pop.innerHTML = `
        <div class="rs-pop-float-acts">
          <button type="button" class="rs-pop-mini" onclick="speakWord('${speakText}')" title="朗读所选片段">🔊</button>
          <button type="button" class="rs-pop-x" onclick="closeReadingPopover()" aria-label="关闭">✕</button>
        </div>
        <div class="rs-pop-scroll">
          <div class="rs-pop-head">
            <div class="rs-pop-title">🌐 划句语境精译</div>
          </div>
          ${transHtml}
          ${kwHtml}
          ${gramHtml}
          ${!hasAi ? `<div class="rs-pop-foot-tip">💡 离线本地秒级拆解 · <button type="button" class="rs-inline-link" onclick="closeReadingPopover();openAISetup()">绑定 AI Key</button> 解锁任意长度逐句精译</div>` : ''}
        </div>`;

      positionPopoverNearRect(lastRect, firstRect);
    };

    if (cachedAi) {
      renderSentPop(cachedAi, false);
      return;
    }

    renderSentPop(null, hasAi);

    if (hasAi) {
      const reqId = ++STUDIO.aiReqSeq;
      try {
        const antiSpoiler = (!submitted && hasBlankToken)
          ? '【极其重要】文本中的 ___数字___ 是考生尚未交卷的填空题空位，翻译时必须在对应位置保留“【____】”占位，严禁替考生猜出或透露该空缺失的词义！'
          : '';
        const prompt = `你是英语六级/考研阅读精讲老师。请严格只翻译用户划选的这段英文片段本身（真正做到「划哪译哪」：如果用户只划了半句、短语或从句，绝对只译出所划部分，严禁擅自补译没划到的上下文！），再提炼其中最关键的3-5个核心词/短语，并用1-2条极简要点拆解其语法结构。若划选包含 2 句及以上完整英文句子，请同时在 pairs 数组中逐句返回对应英文与中文译文。${antiSpoiler}返回严格 JSON：{"translation":"仅针对所划片段的精准中文译文","pairs":[{"cn":"第1句译文","en":"对应完整英文原句"}],"keywords":[{"word":"词/短语","pos":"词性","meaning":"语境中文义"}],"grammar":["语法要点1","语法要点2"]}。`;
        const out = await personalModel(prompt, { selected: cleanText }, activeModel, null, null, { thinking: 'off' });
        if (reqId !== STUDIO.aiReqSeq || pop.hidden) return;
        if (out && (out.translation || out.keywords || out.grammar)) {
          STUDIO.aiSentCache.set(cacheKey, out);
          renderSentPop(out, false);
        } else {
          renderSentPop(null, false);
        }
      } catch {
        if (reqId === STUDIO.aiReqSeq && !pop.hidden) renderSentPop(null, false);
      }
    }
  }

  function handleReadingSelectionCheck() {
    if (STUDIO.tool !== 'select') return;
    const paperEl = document.querySelector('#stage .cet-paper');
    if (!paperEl) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const txt = sel.toString().trim();
    if (txt.length < 3) return;
    const range = sel.getRangeAt(0);
    const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const endEl = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement;
    // Must start inside selectable reading text (passage / directions / question stem) so accidental page-wide drags never trigger!
    const validStart = startEl?.closest?.('.cet-passage, .cet-dir, .cet-q-stem');
    const validEnd = endEl?.closest?.('.cet-passage, .cet-dir, .cet-q-stem');
    if (!validStart || !paperEl.contains(validStart)) return;
    if (!validEnd || !paperEl.contains(validEnd)) return;

    const words = normalizeEnglishTokens(txt);
    const rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1);
    if (!rects.length) return;

    if (words.length >= 2) {
      STUDIO.suppressClickUntil = Date.now() + 280;
      showSelectionTranslationPopover(txt, rects);
    } else if (words.length === 1 && txt.length >= 2) {
      // Single word drag-highlighted -> show word gloss bubble right under it
      const fakeAnchor = {
        getBoundingClientRect: () => rects[rects.length - 1],
        classList: { add() {}, remove() {} },
        closest: (selStr) => validStart.closest(selStr),
      };
      STUDIO.suppressClickUntil = Date.now() + 280;
      showWordPopover(fakeAnchor, words[0]);
    }
  }

  /* -------------------- 7. DIRECT ON-PAPER INK & LEFT SCRATCHPAD CANVASES -------------------- */
  function drawStrokeList(ctx, strokes, scale) {
    for (const s of strokes) {
      if (!s.pts || s.pts.length < 1) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (s.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = (s.width || 18) * scale;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = s.alpha ?? 1;
        ctx.strokeStyle = s.color || '#DC2626';
        ctx.lineWidth = (s.width || 2.2) * scale;
      }
      ctx.beginPath();
      const p0 = s.pts[0];
      ctx.moveTo(p0.x * scale, p0.y * scale);
      if (s.pts.length === 1) {
        ctx.lineTo(p0.x * scale + 0.1, p0.y * scale + 0.1);
      } else {
        for (let i = 1; i < s.pts.length; i++) {
          ctx.lineTo(s.pts[i].x * scale, s.pts[i].y * scale);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function redrawPaperCanvas() {
    if (STUDIO.animatingLayout) return;
    const canvas = document.getElementById('rsPaperInkCanvas');
    const paper = canvas?.parentElement;
    if (!canvas || !paper) return;
    const w = Math.max(1, paper.clientWidth);
    // Use offsetHeight (NOT scrollHeight!) so position:absolute canvas NEVER inflates paper height on widen!
    const h = Math.max(1, paper.offsetHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!STUDIO.paperBaseW) STUDIO.paperBaseW = w;
    const scale = STUDIO.paperBaseW > 0 ? (w / STUDIO.paperBaseW) : 1;
    drawStrokeList(ctx, STUDIO.paperStrokes, scale);
  }

  function redrawDraftCanvas() {
    if (STUDIO.animatingLayout) return;
    const canvas = document.getElementById('rsDraftCanvas');
    const wrap = canvas?.parentElement;
    if (!canvas || !wrap) return;
    const w = Math.max(1, wrap.clientWidth);
    const h = Math.max(1, wrap.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const v = STUDIO.draftView || { x: 0, y: 0, z: 1 };
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(dpr * v.z, 0, 0, dpr * v.z, -v.x * v.z * dpr, -v.y * v.z * dpr);
    drawStrokeList(ctx, STUDIO.draftStrokes, 1);

    // Sync dotted-grid paper background to infinite pan & zoom seamlessly!
    let step = 20 * v.z;
    while (step < 11) step *= 2;
    while (step > 44) step /= 2;
    const ox = ((-v.x * v.z) % step + step) % step;
    const oy = ((-v.y * v.z) % step + step) % step;
    wrap.style.backgroundSize = `${step.toFixed(2)}px ${step.toFixed(2)}px`;
    wrap.style.backgroundPosition = `${ox.toFixed(2)}px ${oy.toFixed(2)}px`;

    const zoomLbl = document.getElementById('rsDraftZoom');
    if (zoomLbl) zoomLbl.textContent = Math.round(v.z * 100) + '%';
    const hint = document.getElementById('rsDraftHint');
    if (hint) hint.hidden = STUDIO.draftStrokes.length > 0;
  }

  function bindDraftInfiniteCanvas(canvas) {
    if (!canvas || canvas.dataset.rsBound === '1') return;
    canvas.dataset.rsBound = '1';
    let activeStroke = null;
    let activePointerId = null;
    const touches = new Map();
    let drag = null;

    const localPt = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const worldPt = (e) => {
      const lp = localPt(e);
      const v = STUDIO.draftView;
      return { x: v.x + lp.x / v.z, y: v.y + lp.y / v.z };
    };
    const touchSummary = () => {
      const [a, b] = [...touches.values()];
      if (!b) return { ...a, d: 0 };
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y) };
    };
    const startPan = (pt) => {
      drag = { ...pt, view: { ...STUDIO.draftView } };
    };
    const movePan = (pt) => {
      const old = drag.view;
      const z = drag.d && pt.d ? Math.max(0.25, Math.min(4.0, old.z * pt.d / drag.d)) : old.z;
      STUDIO.draftView = { x: old.x + drag.x / old.z - pt.x / z, y: old.y + drag.y / old.z - pt.y / z, z };
      redrawDraftCanvas();
    };

    canvas.addEventListener('pointerdown', (e) => {
      const isTouch = e.pointerType === 'touch';
      if (isTouch) touches.set(e.pointerId, localPt(e));
      closeToolSubPopover();
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch {}

      if (STUDIO.draftTool === 'move' || e.button === 1 || e.button === 2 || (isTouch && touches.size > 1)) {
        if (activeStroke) { STUDIO.draftStrokes.pop(); activeStroke = null; activePointerId = null; }
        startPan(isTouch ? touchSummary() : localPt(e));
        return;
      }
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const cfg = STUDIO.draftTool === 'eraser'
        ? { tool: 'eraser', color: '#000', width: 20 / STUDIO.draftView.z, alpha: 1 }
        : { tool: 'pen', color: STUDIO.draftColor, width: 2.3 / Math.sqrt(STUDIO.draftView.z), alpha: 0.96 };
      activePointerId = e.pointerId;
      activeStroke = { ...cfg, pts: [worldPt(e)] };
      STUDIO.draftStrokes.push(activeStroke);
      redrawDraftCanvas();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (touches.has(e.pointerId)) touches.set(e.pointerId, localPt(e));
      if (drag) {
        e.preventDefault();
        movePan(touches.has(e.pointerId) ? touchSummary() : localPt(e));
        return;
      }
      if (!activeStroke || e.pointerId !== activePointerId) return;
      e.preventDefault();
      const pt = worldPt(e);
      const last = activeStroke.pts[activeStroke.pts.length - 1];
      if (Math.hypot(pt.x - last.x, pt.y - last.y) < 1.0 / STUDIO.draftView.z) return;
      activeStroke.pts.push(pt);
      redrawDraftCanvas();
    });

    const end = (e) => {
      if (activeStroke && (!e || e.pointerId === activePointerId)) {
        activeStroke = null;
        activePointerId = null;
        scheduleSaveInk('draft');
      }
      if (e && touches.delete(e.pointerId) && drag && touches.size) {
        startPan(touchSummary());
        return;
      }
      if (drag && !touches.size) {
        drag = null;
        scheduleSaveInk('draft');
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      if (activeStroke) return;
      e.preventDefault();
      const lp = localPt(e);
      const v = STUDIO.draftView;
      if (e.ctrlKey || e.metaKey) {
        const nextZ = Math.max(0.25, Math.min(4.0, v.z * Math.exp(-e.deltaY * 0.0022)));
        STUDIO.draftView = { x: v.x + lp.x / v.z - lp.x / nextZ, y: v.y + lp.y / v.z - lp.y / nextZ, z: nextZ };
      } else {
        STUDIO.draftView.x += (e.deltaX + (e.shiftKey ? e.deltaY : 0)) / v.z;
        if (!e.shiftKey) STUDIO.draftView.y += e.deltaY / v.z;
      }
      redrawDraftCanvas();
      scheduleSaveInk('draft');
    }, { passive: false });
  }

  function getPaperToolConfig(tool) {
    if (tool === 'answer-pen') return { tool: 'pen', color: STUDIO.answerPenColor, width: STUDIO.answerPenWidth, alpha: 0.94 };
    if (tool === 'grade-pen') return { tool: 'pen', color: STUDIO.gradePenColor, width: STUDIO.gradePenWidth, alpha: 0.96 };
    if (tool === 'highlighter') return { tool: 'hl', color: '#FACC15', width: 15, alpha: 0.34 };
    if (tool === 'eraser') return { tool: 'eraser', color: '#000', width: 20, alpha: 1 };
    return null;
  }

  function bindCanvasDrawing(canvas, kind) {
    if (!canvas || canvas.dataset.rsBound === '1') return;
    canvas.dataset.rsBound = '1';
    let activeStroke = null;
    let activePointerId = null;
    let downClientX = 0, downClientY = 0, downAt = 0, maxMovePx = 0;
    let downInteractiveEl = null;

    const getPt = (e) => {
      const r = canvas.getBoundingClientRect();
      const baseW = kind === 'paper' ? (STUDIO.paperBaseW || r.width) : (STUDIO.draftBaseW || r.width);
      const inv = (r.width > 0 && baseW > 0) ? (baseW / r.width) : 1;
      return { x: (e.clientX - r.left) * inv, y: (e.clientY - r.top) * inv };
    };

    const hitPaperUnder = (cx, cy) => {
      const prevPe = canvas.style.pointerEvents;
      canvas.style.pointerEvents = 'none';
      const el = document.elementFromPoint(cx, cy);
      canvas.style.pointerEvents = prevPe;
      return el;
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      let cfg;
      if (kind === 'paper') {
        const useTool = STUDIO.tool === 'select' ? (e.pointerType === 'pen' ? STUDIO.lastDrawTool : null) : STUDIO.tool;
        cfg = getPaperToolConfig(useTool);
      } else {
        cfg = STUDIO.draftTool === 'eraser'
          ? { tool: 'eraser', color: '#000', width: 20, alpha: 1 }
          : { tool: 'pen', color: STUDIO.draftColor, width: 2.3, alpha: 0.95 };
      }
      if (!cfg) return;
      e.preventDefault();
      e.stopPropagation();
      closeReadingPopover();
      closeToolSubPopover();
      if (kind === 'paper' && !STUDIO.paperBaseW) STUDIO.paperBaseW = canvas.parentElement.clientWidth || 700;
      if (kind === 'draft' && !STUDIO.draftBaseW) STUDIO.draftBaseW = canvas.parentElement.clientWidth || 360;

      downClientX = e.clientX;
      downClientY = e.clientY;
      downAt = Date.now();
      maxMovePx = 0;
      downInteractiveEl = null;

      if (kind === 'paper') {
        const under = hitPaperUnder(e.clientX, e.clientY);
        downInteractiveEl = under?.closest?.('.cet-blank, .cet-bank-item, .cet-opt, .cet-match-btn, .cet-trans-input, .cet-write-input, .cet-paper button') || null;
        // Seamless blank focus: touching/writing on a blank highlights it immediately without clearing or blocking ink!
        const blankEl = under?.closest?.('.cet-blank');
        if (blankEl && typeof activeReadingPaper !== 'undefined' && activeReadingPaper && !activeReadingPaper.submitted) {
          const qn = Number(blankEl.dataset.qnum);
          const idx = (activeReadingPaper.secAItems || []).findIndex(b => b.qnum === qn);
          if (idx >= 0 && typeof activeBlankIdx !== 'undefined' && activeBlankIdx !== idx) {
            activeBlankIdx = idx;
            canvas.parentElement?.querySelectorAll('.cet-blank.active').forEach(b => b.classList.remove('active'));
            blankEl.classList.add('active');
          }
        }
      }

      activePointerId = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      const pt = getPt(e);
      activeStroke = { ...cfg, pts: [pt] };
      if (kind === 'paper') STUDIO.paperStrokes.push(activeStroke);
      else STUDIO.draftStrokes.push(activeStroke);
      if (kind === 'paper') redrawPaperCanvas(); else redrawDraftCanvas();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!activeStroke || e.pointerId !== activePointerId) return;
      e.preventDefault();
      maxMovePx = Math.max(maxMovePx, Math.hypot(e.clientX - downClientX, e.clientY - downClientY));
      const pt = getPt(e);
      const last = activeStroke.pts[activeStroke.pts.length - 1];
      if (Math.hypot(pt.x - last.x, pt.y - last.y) < 1.2) return;
      activeStroke.pts.push(pt);
      if (kind === 'paper') redrawPaperCanvas(); else redrawDraftCanvas();
    });

    const finish = (e) => {
      if (!activeStroke || (e && e.pointerId !== activePointerId)) return;
      const isTap = kind === 'paper' && e && e.type === 'pointerup' && downInteractiveEl && maxMovePx < 7 && (Date.now() - downAt) < 350;
      const targetEl = downInteractiveEl;
      activeStroke = null;
      activePointerId = null;
      downInteractiveEl = null;

      if (isTap) {
        // Undo the tiny accidental 1px tap dot and forward the clean click directly to the quiz control!
        if (STUDIO.paperStrokes.length) STUDIO.paperStrokes.pop();
        redrawPaperCanvas();
        if (targetEl.matches('textarea, input')) {
          targetEl.focus();
        } else {
          targetEl.click();
        }
        return;
      }
      scheduleSaveInk(kind);
    };
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
  }

  function mountPaperInkLayer(paperEl) {
    if (!paperEl) return;
    let canvas = paperEl.querySelector('#rsPaperInkCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'rsPaperInkCanvas';
      canvas.className = 'rs-paper-ink-canvas';
      paperEl.appendChild(canvas);
    }
    canvas.classList.toggle('drawing', STUDIO.tool !== 'select');
    bindCanvasDrawing(canvas, 'paper');

    // Smart Stylus Auto-Pen: on tablets, stylus touches draw directly even while in select/lookup mode!
    if (paperEl.dataset.rsPenHook !== '1') {
      paperEl.dataset.rsPenHook = '1';
      paperEl.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'pen' || STUDIO.tool !== 'select') return;
        if (e.target.closest('button, .cet-blank, .cet-opt, .cet-bank-item, .rs-popover')) return;
        // Temporarily switch to drawing tool so stylus writes seamlessly
        setReadingStudioTool(STUDIO.lastDrawTool || 'answer-pen', true);
      }, true);
    }

    if (STUDIO.resizeObs) STUDIO.resizeObs.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      STUDIO.resizeObs = new ResizeObserver(() => redrawPaperCanvas());
      STUDIO.resizeObs.observe(paperEl);
    }
    redrawPaperCanvas();
  }

  /* -------------------- 8. STUDIO CHROME (FIXED TOOLBAR, COLOR PALETTES, CLEAR CONFIRM & SWAPPABLE SIDE PANES) -------------------- */
  const ANSWER_PALETTE = [
    { c: '#1D4ED8', n: '经典蓝' },
    { c: '#0F172A', n: '炭黑' },
    { c: '#0F766E', n: '墨青' },
    { c: '#6D28D9', n: '靛紫' },
    { c: '#92400E', n: '深棕' },
    { c: '#DC2626', n: '朱红' },
  ];
  const GRADE_PALETTE = [
    { c: '#DC2626', n: '批改红' },
    { c: '#15803D', n: '翠绿' },
    { c: '#EA580C', n: '亮橙' },
    { c: '#DB2777', n: '玫红' },
    { c: '#1D4ED8', n: '经典蓝' },
    { c: '#7C3AED', n: '紫罗兰' },
  ];

  function ensureToolSubPopover() {
    let el = document.getElementById('rsToolSubPop');
    if (!el) {
      el = document.createElement('div');
      el.id = 'rsToolSubPop';
      el.className = 'rs-tool-pop';
      el.hidden = true;
      document.body.appendChild(el);
    }
    return el;
  }

  function closeToolSubPopover() {
    const el = document.getElementById('rsToolSubPop');
    if (el) { el.hidden = true; el.dataset.kind = ''; }
  }

  function positionToolSubPopover(anchorBtn, popEl) {
    const r = anchorBtn.getBoundingClientRect();
    popEl.hidden = false;
    const pw = popEl.offsetWidth || 274;
    const ph = popEl.offsetHeight || 220;
    let left = r.left;
    if (left + pw > window.innerWidth - 10) left = Math.max(10, window.innerWidth - pw - 10);
    let top = r.bottom + 7;
    if (top + ph > window.innerHeight - 10 && r.top - ph - 7 >= 10) {
      top = r.top - ph - 7;
    } else if (top + ph > window.innerHeight - 10) {
      top = Math.max(10, window.innerHeight - ph - 10);
    }
    popEl.style.left = Math.round(left) + 'px';
    popEl.style.top = Math.round(top) + 'px';
  }

  function hexToHsv(hex) {
    const clean = String(hex || '#1D4ED8').replace('#', '').trim();
    const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
    const r = parseInt(full.slice(0, 2), 16) / 255;
    const g = parseInt(full.slice(2, 4), 16) / 255;
    const b = parseInt(full.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    const s = max === 0 ? 0 : d / max;
    return { h, s, v: max };
  }

  function hsvToHex(h, s, v) {
    const H = ((h % 360) + 360) % 360;
    const S = Math.max(0, Math.min(1, s));
    const V = Math.max(0, Math.min(1, v));
    const c = V * S;
    const x = c * (1 - Math.abs(((H / 60) % 2) - 1));
    const m = V - c;
    let r = 0, g = 0, b = 0;
    if (H < 60) { r = c; g = x; }
    else if (H < 120) { r = x; g = c; }
    else if (H < 180) { g = c; b = x; }
    else if (H < 240) { g = x; b = c; }
    else if (H < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0').toUpperCase();
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function drawHsvWheelCanvas(canvas, brightnessV) {
    if (!canvas) return;
    const size = 136;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxSize = Math.round(size * dpr);
    if (canvas.width !== pxSize || canvas.height !== pxSize) {
      canvas.width = pxSize;
      canvas.height = pxSize;
    }
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(pxSize, pxSize);
    const data = img.data;
    const cx = pxSize / 2;
    const cy = pxSize / 2;
    const radius = pxSize / 2 - 1;
    const V = Math.max(0.08, Math.min(1, brightnessV));

    for (let y = 0; y < pxSize; y++) {
      for (let x = 0; x < pxSize; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;
        const S = Math.min(1, dist / radius);
        let H = Math.atan2(dy, dx) * (180 / Math.PI);
        if (H < 0) H += 360;
        const c = V * S;
        const xx = c * (1 - Math.abs(((H / 60) % 2) - 1));
        const m = V - c;
        let r = 0, g = 0, b = 0;
        if (H < 60) { r = c; g = xx; }
        else if (H < 120) { r = xx; g = c; }
        else if (H < 180) { g = c; b = xx; }
        else if (H < 240) { g = xx; b = c; }
        else if (H < 300) { r = xx; b = c; }
        else { r = c; b = xx; }
        const idx = (y * pxSize + x) * 4;
        data[idx] = Math.round((r + m) * 255);
        data[idx + 1] = Math.round((g + m) * 255);
        data[idx + 2] = Math.round((b + m) * 255);
        // Smooth 1.5px anti-aliased circle edge
        const edgeAlpha = dist > radius - 1.5 ? Math.max(0, (radius - dist) / 1.5) : 1;
        data[idx + 3] = Math.round(edgeAlpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const DEFAULT_BOARD_COLORS = ['#0F172A', '#1D4ED8', '#DC2626', '#15803D'];
  const fifoListeners = new Set();

  function getFifoColors(slotKey, defaults) {
    const defList = defaults.map(c => String(typeof c === 'string' ? c : c.c).toUpperCase());
    if (typeof state !== 'undefined' && state && state.inkQuickColors && Array.isArray(state.inkQuickColors[slotKey]) && state.inkQuickColors[slotKey].length === defList.length) {
      return state.inkQuickColors[slotKey].map(c => String(c).toUpperCase());
    }
    return defList.slice();
  }

  function commitFifoColor(slotKey, defaults, hex) {
    const up = String(hex || '').trim().toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(up)) return { shifted: false, colors: getFifoColors(slotKey, defaults) };
    const arr = getFifoColors(slotKey, defaults);
    if (arr.includes(up)) return { shifted: false, colors: arr };
    // FIFO shift: drop first default/oldest slot, push newly tuned custom color to the last slot!
    arr.shift();
    arr.push(up);
    if (typeof state !== 'undefined' && state) {
      if (!state.inkQuickColors || typeof state.inkQuickColors !== 'object') state.inkQuickColors = {};
      state.inkQuickColors[slotKey] = arr.slice();
      if (typeof saveState === 'function') saveState();
    }
    fifoListeners.forEach(fn => { try { fn(slotKey, arr.slice()); } catch {} });
    return { shifted: true, colors: arr };
  }

  function openSharedColorWheelPopover(opts) {
    const {
      anchorBtn, kindKey = 'custom-wheel', title = '🎨 自由调色盘', badge = '', sub = '调出新色自动更新常用色',
      currentColor = '#0F172A', slotKey = 'board', defaults = DEFAULT_BOARD_COLORS,
      showSwatches = true, showNib = false, currentWidth = 2.3,
      onLive, onCommit, onWidthChange,
    } = opts || {};
    const pop = ensureToolSubPopover();
    if (!pop.hidden && pop.dataset.kind === kindKey && opts?.toggleIfOpen) {
      closeToolSubPopover();
      return;
    }
    let hsv = hexToHsv(currentColor);
    if (hsv.v < 0.08) hsv.v = 0.08;
    let activeHex = String(currentColor || '#0F172A').toUpperCase();

    const renderSwatchesHtml = () => {
      if (!showSwatches) return '';
      const list = getFifoColors(slotKey, defaults);
      return `<div class="rs-swatch-row" id="rsPopSwatchRow">
        ${list.map(c => `
          <button type="button" class="rs-swatch ${activeHex === c ? 'active' : ''}" data-pcol="${c}" title="${c}" style="--sw:${c}">
            <span></span>
          </button>`).join('')}
      </div>`;
    };

    pop.dataset.kind = kindKey;
    pop.innerHTML = `
      <div class="rs-tp-head">
        <span>${title}</span>
        ${badge ? `<span class="rs-tp-badge">${badge}</span>` : `<span class="rs-tp-sub">${sub}</span>`}
      </div>
      ${renderSwatchesHtml()}
      <div class="rs-wheel-section">
        <div class="rs-wheel-wrap" id="rsWheelWrap">
          <canvas class="rs-wheel-canvas" id="rsWheelCanvas" width="272" height="272" aria-label="圆形自由调色盘"></canvas>
          <div class="rs-wheel-thumb" id="rsWheelThumb"></div>
        </div>
        <div class="rs-wheel-controls">
          <div class="rs-wheel-preview">
            <span class="rs-wheel-preview-dot" id="rsWheelPreviewDot"></span>
            <span class="rs-wheel-hex" id="rsWheelHex">${esc(activeHex)}</span>
          </div>
          <label class="rs-wheel-val-lbl">
            <span>明度</span>
            <span id="rsWheelValPct">${Math.round(hsv.v * 100)}%</span>
          </label>
          <input type="range" class="rs-wheel-val-slider" id="rsWheelValSlider" min="8" max="100" value="${Math.round(hsv.v * 100)}" aria-label="颜色明度">
        </div>
      </div>
      ${showNib ? `
      <div class="rs-nib-row">
        <span class="rs-nib-lbl">笔尖粗细</span>
        <div class="rs-nib-btns">
          <button type="button" class="rs-mini-btn ${currentWidth <= 1.8 ? 'active' : ''}" data-pw="1.6">细</button>
          <button type="button" class="rs-mini-btn ${currentWidth > 1.8 && currentWidth <= 2.6 ? 'active' : ''}" data-pw="2.3">中</button>
          <button type="button" class="rs-mini-btn ${currentWidth > 2.6 ? 'active' : ''}" data-pw="3.4">粗</button>
        </div>
      </div>` : ''}`;

    const wheelWrap = pop.querySelector('#rsWheelWrap');
    const wheelCanvas = pop.querySelector('#rsWheelCanvas');
    const wheelThumb = pop.querySelector('#rsWheelThumb');
    const valSlider = pop.querySelector('#rsWheelValSlider');
    const valPct = pop.querySelector('#rsWheelValPct');
    const previewDot = pop.querySelector('#rsWheelPreviewDot');
    const hexLbl = pop.querySelector('#rsWheelHex');

    const bindSwatchClicks = () => {
      pop.querySelectorAll('[data-pcol]').forEach(b => {
        b.onclick = () => {
          hsv = hexToHsv(b.dataset.pcol);
          if (hsv.v < 0.08) hsv.v = 0.08;
          applyColorState(b.dataset.pcol, true, false);
        };
      });
    };

    const refreshPopSwatches = () => {
      const row = pop.querySelector('#rsPopSwatchRow');
      if (!row) return;
      const list = getFifoColors(slotKey, defaults);
      row.innerHTML = list.map(c => `
        <button type="button" class="rs-swatch ${activeHex === c ? 'active' : ''}" data-pcol="${c}" title="${c}" style="--sw:${c}">
          <span></span>
        </button>`).join('');
      bindSwatchClicks();
    };

    const applyColorState = (hex, redrawWheel = false, isCommit = false) => {
      activeHex = String(hex).toUpperCase();
      if (typeof onLive === 'function') onLive(activeHex);
      if (isCommit) {
        const res = commitFifoColor(slotKey, defaults, activeHex);
        if (res.shifted) refreshPopSwatches();
        if (typeof onCommit === 'function') onCommit(activeHex, res.colors);
      }
      pop.querySelectorAll('[data-pcol]').forEach(x => x.classList.toggle('active', x.dataset.pcol.toUpperCase() === activeHex));
      if (previewDot) previewDot.style.background = activeHex;
      if (hexLbl) hexLbl.textContent = activeHex;
      if (wheelThumb) {
        const size = 136;
        const R = size / 2 - 2;
        const rad = (hsv.h * Math.PI) / 180;
        const tx = size / 2 + hsv.s * R * Math.cos(rad);
        const ty = size / 2 + hsv.s * R * Math.sin(rad);
        wheelThumb.style.left = `${tx.toFixed(1)}px`;
        wheelThumb.style.top = `${ty.toFixed(1)}px`;
        wheelThumb.style.background = activeHex;
      }
      if (valSlider) {
        const fullHueHex = hsvToHex(hsv.h, hsv.s, 1);
        valSlider.style.background = `linear-gradient(90deg, #111827 0%, ${fullHueHex} 100%)`;
        valSlider.value = String(Math.round(hsv.v * 100));
      }
      if (valPct) valPct.textContent = `${Math.round(hsv.v * 100)}%`;
      if (redrawWheel) drawHsvWheelCanvas(wheelCanvas, hsv.v);
    };

    const pickFromWheelPoint = (clientX, clientY, commitNow = false) => {
      const rect = wheelWrap.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const R = rect.width / 2 - 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const s = Math.min(1, dist / Math.max(1, R));
      let h = Math.atan2(dy, dx) * (180 / Math.PI);
      if (h < 0) h += 360;
      hsv.h = h;
      hsv.s = s;
      // If starting from near-black (e.g. default #0F172A) and picking a chromatic point on the wheel,
      // automatically lift brightness so users immediately get vivid color instead of dark mud!
      let liftedV = false;
      if (hsv.v < 0.25 && s > 0.12) {
        hsv.v = 0.86;
        liftedV = true;
      }
      applyColorState(hsvToHex(hsv.h, hsv.s, hsv.v), liftedV, commitNow);
    };

    let wheelDragging = false;
    wheelWrap.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      wheelDragging = true;
      try { wheelWrap.setPointerCapture(e.pointerId); } catch {}
      pickFromWheelPoint(e.clientX, e.clientY, false);
    });
    wheelWrap.addEventListener('pointermove', (e) => {
      if (!wheelDragging) return;
      e.preventDefault();
      pickFromWheelPoint(e.clientX, e.clientY, false);
    });
    const endWheel = (e) => {
      if (!wheelDragging) return;
      wheelDragging = false;
      pickFromWheelPoint(e.clientX, e.clientY, true);
    };
    wheelWrap.addEventListener('pointerup', endWheel);
    wheelWrap.addEventListener('pointercancel', () => { wheelDragging = false; });

    valSlider.addEventListener('input', () => {
      hsv.v = Math.max(0.08, Math.min(1, Number(valSlider.value) / 100));
      applyColorState(hsvToHex(hsv.h, hsv.s, hsv.v), true, false);
    });
    valSlider.addEventListener('change', () => {
      hsv.v = Math.max(0.08, Math.min(1, Number(valSlider.value) / 100));
      applyColorState(hsvToHex(hsv.h, hsv.s, hsv.v), true, true);
    });

    bindSwatchClicks();
    if (showNib) {
      pop.querySelectorAll('[data-pw]').forEach(b => {
        b.onclick = () => {
          const w = Number(b.dataset.pw) || 2.3;
          if (typeof onWidthChange === 'function') onWidthChange(w);
          pop.querySelectorAll('[data-pw]').forEach(x => x.classList.toggle('active', x === b));
        };
      });
    }

    applyColorState(activeHex, true, false);
    positionToolSubPopover(anchorBtn, pop);
  }

  window.DingColorWheel = {
    DEFAULT_BOARD_COLORS,
    getQuickColors: getFifoColors,
    commitCustomColorFifo: commitFifoColor,
    openWheelPopover: openSharedColorWheelPopover,
    closePopover: closeToolSubPopover,
    onChange(fn) { fifoListeners.add(fn); return () => fifoListeners.delete(fn); },
  };

  function openPenPalettePopover(penKind, anchorBtn) {
    const isGrade = penKind === 'grade-pen';
    openSharedColorWheelPopover({
      anchorBtn,
      kindKey: penKind,
      title: isGrade ? '🖍️ 批改笔色盘' : '✏️ 答题笔色盘',
      badge: isGrade ? '已自动展开对答案' : '',
      sub: '切回即收起答案',
      currentColor: (isGrade ? STUDIO.gradePenColor : STUDIO.answerPenColor) || '#1D4ED8',
      slotKey: isGrade ? 'grade_pen' : 'answer_pen',
      defaults: isGrade ? GRADE_PALETTE : ANSWER_PALETTE,
      showSwatches: true,
      showNib: true,
      currentWidth: isGrade ? STUDIO.gradePenWidth : STUDIO.answerPenWidth,
      onLive(hex) {
        if (isGrade) STUDIO.gradePenColor = hex;
        else STUDIO.answerPenColor = hex;
        updatePenSwatchDots();
      },
      onWidthChange(w) {
        if (isGrade) STUDIO.gradePenWidth = w;
        else STUDIO.answerPenWidth = w;
      },
    });
  }

  function openClearPaperConfirm(anchorBtn) {
    const pop = ensureToolSubPopover();
    if (!pop.hidden && pop.dataset.kind === 'clear-confirm') {
      closeToolSubPopover();
      return;
    }
    pop.dataset.kind = 'clear-confirm';
    pop.innerHTML = `
      <div class="rs-tp-head"><span>⚠️ 清空卷面笔迹</span></div>
      <div class="rs-confirm-desc">${STUDIO.paperStrokes.length ? '确定要清空当前阅读卷上的全部手写笔迹吗？此操作无法撤销。' : '当前卷面还没有任何手写笔迹哦。'}</div>
      <div class="rs-confirm-acts">
        <button type="button" class="rs-mini-btn" id="rsConfirmCancel">取消</button>
        ${STUDIO.paperStrokes.length ? '<button type="button" class="rs-mini-btn rs-danger-btn" id="rsConfirmClearOk">确认清空</button>' : ''}
      </div>`;
    pop.querySelector('#rsConfirmCancel').onclick = () => closeToolSubPopover();
    const okBtn = pop.querySelector('#rsConfirmClearOk');
    if (okBtn) {
      okBtn.onclick = () => {
        STUDIO.paperStrokes = [];
        redrawPaperCanvas();
        scheduleSaveInk('paper');
        closeToolSubPopover();
        if (typeof showKeyToast === 'function') showKeyToast('已清空当前卷面笔迹', '');
      };
    }
    positionToolSubPopover(anchorBtn, pop);
  }

  function updatePenSwatchDots() {
    const aDot = document.getElementById('rsAnswerPenDot');
    const gDot = document.getElementById('rsGradePenDot');
    if (aDot) aDot.style.background = STUDIO.answerPenColor;
    if (gDot) gDot.style.background = STUDIO.gradePenColor;
  }

  function ensureStudioChrome() {
    if (!document.getElementById('rsToolbar')) {
      const bar = document.createElement('div');
      bar.id = 'rsToolbar';
      bar.className = 'rs-toolbar';
      bar.hidden = true;
      bar.innerHTML = `
        <div class="rs-tb-group rs-tb-tools">
          <button type="button" class="rs-tb-btn" data-rstool="select" title="单击任意单词弹释义 · 拖选任意长句翻译">🔍 查词/划译</button>
          <button type="button" class="rs-tb-btn" data-rstool="answer-pen" title="卷面答题笔（书写与点选选项/空位零冲突，点击可调色盘）">
            <span class="rs-pen-dot" id="rsAnswerPenDot"></span><span>答题笔</span><span class="rs-caret">▾</span>
          </button>
          <button type="button" class="rs-tb-btn" data-rstool="grade-pen" title="卷面批改笔（选中后自动滑出答案面板并支持调色盘）">
            <span class="rs-pen-dot" id="rsGradePenDot"></span><span>批改笔</span><span class="rs-caret">▾</span>
          </button>
          <button type="button" class="rs-tb-btn" data-rstool="highlighter" title="卷面荧光笔高亮">🖍️ 荧光笔</button>
          <button type="button" class="rs-tb-btn" data-rstool="eraser" title="擦除卷面笔迹">🧹 橡皮</button>
          <button type="button" class="rs-tb-btn" id="rsPaperUndo" title="撤销上一笔">↶ 撤销</button>
          <button type="button" class="rs-tb-btn" id="rsPaperClear" title="清空当前卷面笔迹（需二次确认）">清空卷面</button>
        </div>
        <div class="rs-tb-group rs-tb-layout">
          <button type="button" class="rs-tb-btn rs-tb-ai-grade" id="rsAiRecognizeBtn" title="使用 AI 视觉识别你在卷面手写的字母/勾选并自动改卷">✨ AI 识手写改卷</button>
          <button type="button" class="rs-tb-btn" id="rsDraftToggle" title="展开/收起草稿栏">📝 草稿纸</button>
          <button type="button" class="rs-tb-btn" id="rsAnswerToggle" title="滑出草稿纸，滑入本卷答案与精析">📋 对答案</button>
          <button type="button" class="rs-tb-btn" id="rsSwapSideBtn" title="切换左草稿右试卷 / 左试卷右草稿">⇄ 换边</button>
          <button type="button" class="rs-tb-btn rs-tb-exit" id="rsExitFsBtn" title="退出全屏，还原左右侧栏">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="4 14 10 14 10 20"></polyline>
              <polyline points="20 10 14 10 14 4"></polyline>
              <line x1="14" y1="10" x2="21" y2="3"></line>
              <line x1="3" y1="21" x2="10" y2="14"></line>
            </svg>
            <span>还原</span>
          </button>
        </div>`;
      document.body.appendChild(bar);
      updatePenSwatchDots();

      bar.querySelectorAll('[data-rstool]').forEach(btn => {
        btn.onclick = () => {
          const t = btn.dataset.rstool;
          if (t === 'answer-pen' || t === 'grade-pen') {
            const pop = ensureToolSubPopover();
            const alreadySamePop = !pop.hidden && pop.dataset.kind === t;
            const wasActive = STUDIO.tool === t;
            setReadingStudioTool(t);
            if (t === 'grade-pen' && (!STUDIO.draftOpen || STUDIO.sideView !== 'answers')) {
              openReadingAnswerPane(STUDIO.answerSec || 'A');
            } else if (t === 'answer-pen' && STUDIO.draftOpen && STUDIO.sideView === 'answers') {
              switchReadingSideToDraft();
            }
            if (wasActive && alreadySamePop) closeToolSubPopover();
            else openPenPalettePopover(t, btn);
          } else {
            closeToolSubPopover();
            setReadingStudioTool(t);
          }
        };
      });
      bar.querySelector('#rsPaperUndo').onclick = () => {
        closeToolSubPopover();
        if (STUDIO.paperStrokes.length) {
          STUDIO.paperStrokes.pop();
          redrawPaperCanvas();
          scheduleSaveInk('paper');
        }
      };
      bar.querySelector('#rsPaperClear').onclick = (e) => {
        openClearPaperConfirm(e.currentTarget);
      };
      bar.querySelector('#rsAiRecognizeBtn').onclick = () => recognizeReadingHandwrittenAnswers(true);
      bar.querySelector('#rsDraftToggle').onclick = () => {
        if (STUDIO.draftOpen && STUDIO.sideView === 'answers') {
          switchReadingSideToDraft();
        } else {
          animateStudioFlip(() => {
            STUDIO.sideView = 'draft';
            STUDIO.draftOpen = !STUDIO.draftOpen;
            applyStudioLayoutState(true);
          });
        }
      };
      bar.querySelector('#rsAnswerToggle').onclick = () => {
        if (STUDIO.draftOpen && STUDIO.sideView === 'answers') {
          switchReadingSideToDraft();
        } else {
          openReadingAnswerPane(STUDIO.answerSec || 'A');
        }
      };
      bar.querySelector('#rsSwapSideBtn').onclick = () => {
        animateStudioFlip(() => {
          STUDIO.paperSide = STUDIO.paperSide === 'right' ? 'left' : 'right';
          if (typeof state !== 'undefined') {
            state.readingPaperSide = STUDIO.paperSide;
            if (typeof saveState === 'function') saveState();
          }
          applyStudioLayoutState(true);
        });
        if (typeof showKeyToast === 'function') {
          showKeyToast(STUDIO.paperSide === 'right' ? '已切换：左草稿 · 右试卷' : '已切换：左试卷 · 右草稿', '');
        }
      };
      bar.querySelector('#rsExitFsBtn').onclick = () => exitReadingStudio(true);
    }

    if (!document.getElementById('rsDraftPane')) {
      const pane = document.createElement('aside');
      pane.id = 'rsDraftPane';
      pane.className = 'rs-draft-pane';
      pane.hidden = true;
      pane.innerHTML = `
        <div class="rs-draft-head">
          <span class="rs-draft-title">📝 无界草稿</span>
          <div class="rs-draft-acts">
            <div class="dd-color-strip" id="rsDraftColorStrip"></div>
            <button type="button" class="dd-wheel-trigger" id="rsDraftWheelBtn" title="自由调色盘（调出新色自动顶入常用色）" aria-label="草稿纸调色盘"></button>
            <button type="button" class="rs-mini-btn" id="rsDraftMove" title="拖动平移无界画布（也支持鼠标右键拖动/滚轮缩放）">移动</button>
            <button type="button" class="rs-mini-btn" id="rsDraftEraser">橡皮</button>
            <button type="button" class="rs-mini-btn" id="rsDraftUndo" title="撤销上一笔">↶</button>
            <button type="button" class="rs-mini-btn" id="rsDraftOrigin" title="回到画布原点 100%">回原点</button>
            <small class="rs-draft-zoom" id="rsDraftZoom">100%</small>
            <button type="button" class="rs-mini-btn" id="rsDraftClear">清空</button>
          </div>
        </div>
        <div class="rs-draft-canvas-wrap">
          <canvas id="rsDraftCanvas" class="rs-draft-canvas" aria-label="阅读卷无界草稿纸"></canvas>
          <div id="rsDraftHint" class="rs-draft-hint">
            <b>无界自由草稿区</b>
            <span>支持无限延伸书写 · 鼠标右键或双指自由拖拽平移 · Ctrl+滚轮缩放</span>
          </div>
        </div>`;
      document.body.appendChild(pane);

      const syncDraftToolBtns = () => {
        const moveBtn = pane.querySelector('#rsDraftMove');
        const erBtn = pane.querySelector('#rsDraftEraser');
        const cvs = pane.querySelector('#rsDraftCanvas');
        if (moveBtn) moveBtn.classList.toggle('active', STUDIO.draftTool === 'move');
        if (erBtn) erBtn.classList.toggle('active', STUDIO.draftTool === 'eraser');
        if (cvs) cvs.style.cursor = STUDIO.draftTool === 'move' ? 'grab' : 'crosshair';
      };

      const renderDraftColorStrip = () => {
        const strip = pane.querySelector('#rsDraftColorStrip');
        if (!strip) return;
        const list = getFifoColors('board', DEFAULT_BOARD_COLORS);
        if (!STUDIO.draftColor) STUDIO.draftColor = list[0];
        strip.innerHTML = list.map(c => `
          <button type="button" class="dd-qcol ${STUDIO.draftTool === 'pen' && STUDIO.draftColor.toUpperCase() === c ? 'active' : ''}" data-dcol="${c}" title="${c}" style="--sw:${c}"><span></span></button>
        `).join('');
        strip.querySelectorAll('[data-dcol]').forEach(btn => {
          btn.onclick = () => {
            STUDIO.draftTool = 'pen';
            STUDIO.draftColor = btn.dataset.dcol;
            renderDraftColorStrip();
            syncDraftToolBtns();
          };
        });
      };

      renderDraftColorStrip();
      fifoListeners.add((sk) => { if (sk === 'board') renderDraftColorStrip(); });

      pane.querySelector('#rsDraftWheelBtn').onclick = (e) => {
        STUDIO.draftTool = 'pen';
        syncDraftToolBtns();
        openSharedColorWheelPopover({
          anchorBtn: e.currentTarget,
          kindKey: 'draft-wheel',
          title: '🎨 草稿纸调色盘',
          sub: '新色自动顶入常用色',
          currentColor: STUDIO.draftColor,
          slotKey: 'board',
          defaults: DEFAULT_BOARD_COLORS,
          showSwatches: false,
          toggleIfOpen: true,
          onLive(hex) {
            STUDIO.draftColor = hex;
            renderDraftColorStrip();
          },
          onCommit(hex) {
            STUDIO.draftColor = hex;
            renderDraftColorStrip();
          },
        });
      };
      pane.querySelector('#rsDraftMove').onclick = () => {
        STUDIO.draftTool = STUDIO.draftTool === 'move' ? 'pen' : 'move';
        renderDraftColorStrip();
        syncDraftToolBtns();
      };
      pane.querySelector('#rsDraftEraser').onclick = () => {
        STUDIO.draftTool = STUDIO.draftTool === 'eraser' ? 'pen' : 'eraser';
        renderDraftColorStrip();
        syncDraftToolBtns();
      };
      pane.querySelector('#rsDraftUndo').onclick = () => {
        if (STUDIO.draftStrokes.length) {
          STUDIO.draftStrokes.pop();
          redrawDraftCanvas();
          scheduleSaveInk('draft');
        }
      };
      pane.querySelector('#rsDraftOrigin').onclick = () => {
        STUDIO.draftView = { x: 0, y: 0, z: 1 };
        redrawDraftCanvas();
        scheduleSaveInk('draft');
      };
      pane.querySelector('#rsDraftClear').onclick = () => {
        if (!STUDIO.draftStrokes.length) return;
        STUDIO.draftStrokes = [];
        STUDIO.draftView = { x: 0, y: 0, z: 1 };
        redrawDraftCanvas();
        scheduleSaveInk('draft');
      };
      bindDraftInfiniteCanvas(pane.querySelector('#rsDraftCanvas'));
    }

    if (!document.getElementById('rsAnswerPane')) {
      const ansPane = document.createElement('aside');
      ansPane.id = 'rsAnswerPane';
      ansPane.className = 'rs-draft-pane rs-answer-pane';
      ansPane.hidden = true;
      ansPane.innerHTML = `
        <div class="rs-draft-head">
          <span class="rs-draft-title">📋 答案与精析</span>
          <div class="rs-draft-acts">
            <button type="button" class="rs-mini-btn rs-back-draft-btn" id="rsBackToDraftBtn">📝 切回草稿纸</button>
          </div>
        </div>
        <div class="rs-ans-tabs" id="rsAnsTabs"></div>
        <div class="rs-ans-body" id="rsAnsBody"></div>`;
      document.body.appendChild(ansPane);
      ansPane.querySelector('#rsBackToDraftBtn').onclick = () => switchReadingSideToDraft();
    }
  }

  function setReadingStudioTool(tool, silent = false) {
    STUDIO.tool = tool;
    if (tool !== 'select') STUDIO.lastDrawTool = tool;
    if (tool !== 'select') closeReadingPopover();
    document.body.classList.toggle('rs-grade-pen-active', STUDIO.fs && tool === 'grade-pen');
    const bar = document.getElementById('rsToolbar');
    if (bar) {
      bar.querySelectorAll('[data-rstool]').forEach(b => b.classList.toggle('active', b.dataset.rstool === tool));
    }
    const canvas = document.getElementById('rsPaperInkCanvas');
    if (canvas) canvas.classList.toggle('drawing', tool !== 'select');
    if (!silent && typeof playSfx === 'function') playSfx('flip');
  }

  function getActiveSidePaneEl() {
    return document.getElementById(STUDIO.sideView === 'answers' ? 'rsAnswerPane' : 'rsDraftPane');
  }

  function cancelStudioFlip() {
    STUDIO.flipAnims.forEach(a => { try { a.cancel(); } catch {} });
    STUDIO.flipAnims = [];
    ['rsDraftPane', 'rsAnswerPane'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('rs-flipping');
    });
    STUDIO.animatingLayout = false;
  }

  function animateStudioFlip(mutateFn) {
    cancelStudioFlip();
    const paneBefore = getActiveSidePaneEl();
    const sc = document.querySelector('.stage-scroll');
    const paper = document.querySelector('#stage .cet-paper');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canAnim = !reduce && !document.body.classList.contains('no-zen-anim') && sc && typeof sc.animate === 'function';
    if (!canAnim) {
      mutateFn();
      redrawPaperCanvas();
      if (STUDIO.fs && STUDIO.draftOpen && STUDIO.sideView === 'draft') redrawDraftCanvas();
      return;
    }

    const rPane0 = (paneBefore && !paneBefore.hidden && paneBefore.classList.contains('open')) ? paneBefore.getBoundingClientRect() : null;
    const rPaper0 = paper ? paper.getBoundingClientRect() : sc.getBoundingClientRect();

    STUDIO.animatingLayout = true;
    ['rsDraftPane', 'rsAnswerPane'].forEach(id => document.getElementById(id)?.classList.add('rs-flipping'));
    mutateFn();

    const paneAfter = getActiveSidePaneEl();
    const rPane1 = (paneAfter && !paneAfter.hidden && paneAfter.classList.contains('open')) ? paneAfter.getBoundingClientRect() : null;
    const rPaper1 = paper ? paper.getBoundingClientRect() : sc.getBoundingClientRect();

    const anims = [];
    const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const duration = 380;

    if (rPaper0 && rPaper1) {
      const dx = rPaper0.left - rPaper1.left;
      const dy = rPaper0.top - rPaper1.top;
      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
        const targetEl = paper || sc;
        anims.push(targetEl.animate(
          [{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
          { duration, easing, fill: 'both' }
        ));
      }
    }

    if (paneAfter && rPane1) {
      let dx = 0, fromOpacity = 1;
      if (rPane0) {
        dx = rPane0.left - rPane1.left;
      } else {
        dx = paneAfter.classList.contains('on-right') ? rPane1.width : -rPane1.width;
        fromOpacity = 0;
      }
      if (Math.abs(dx) > 1.5 || fromOpacity < 1) {
        anims.push(paneAfter.animate(
          [
            { transform: `translate3d(${dx}px, 0, 0)`, opacity: fromOpacity },
            { transform: 'translate3d(0, 0, 0)', opacity: 1 }
          ],
          { duration, easing, fill: 'both' }
        ));
      }
    }

    if (!anims.length) {
      ['rsDraftPane', 'rsAnswerPane'].forEach(id => document.getElementById(id)?.classList.remove('rs-flipping'));
      STUDIO.animatingLayout = false;
      redrawPaperCanvas();
      if (STUDIO.fs && STUDIO.draftOpen && STUDIO.sideView === 'draft') redrawDraftCanvas();
      return;
    }

    STUDIO.flipAnims = anims;
    let remaining = anims.length;
    const onDone = () => {
      if (--remaining > 0) return;
      STUDIO.flipAnims = [];
      ['rsDraftPane', 'rsAnswerPane'].forEach(id => document.getElementById(id)?.classList.remove('rs-flipping'));
      STUDIO.animatingLayout = false;
      redrawPaperCanvas();
      if (STUDIO.fs && STUDIO.draftOpen && STUDIO.sideView === 'draft') redrawDraftCanvas();
    };
    anims.forEach(a => { a.onfinish = onDone; a.oncancel = onDone; });
  }

  function applyStudioLayoutState(skipDelayedRedraw = false) {
    const bar = document.getElementById('rsToolbar');
    const draftPane = document.getElementById('rsDraftPane');
    const ansPane = document.getElementById('rsAnswerPane');
    const toggleBtn = document.getElementById('rsDraftToggle');
    const ansBtn = document.getElementById('rsAnswerToggle');
    const aiBtn = document.getElementById('rsAiRecognizeBtn');
    const swapBtn = document.getElementById('rsSwapSideBtn');

    const sideVisible = STUDIO.fs && STUDIO.draftOpen;
    const showDraft = sideVisible && STUDIO.sideView === 'draft';
    const showAns = sideVisible && STUDIO.sideView === 'answers';
    const onRight = STUDIO.paperSide === 'left';
    const hasAi = typeof activeModel !== 'undefined' && !!activeModel;

    document.body.classList.toggle('reading-fs-draft', sideVisible);
    document.body.classList.toggle('reading-fs-paper-left', sideVisible && onRight);

    if (bar) bar.hidden = !STUDIO.fs;
    if (draftPane) {
      draftPane.hidden = !showDraft;
      draftPane.classList.toggle('open', showDraft);
      draftPane.classList.toggle('on-right', onRight);
    }
    if (ansPane) {
      ansPane.hidden = !showAns;
      ansPane.classList.toggle('open', showAns);
      ansPane.classList.toggle('on-right', onRight);
    }
    if (toggleBtn) toggleBtn.classList.toggle('active', showDraft);
    if (ansBtn) ansBtn.classList.toggle('active', showAns);
    if (aiBtn) aiBtn.style.display = hasAi ? '' : 'none';
    if (swapBtn) swapBtn.style.display = (STUDIO.draftOpen && window.innerWidth >= 720) ? '' : 'none';
    setReadingStudioTool(STUDIO.tool, true);

    if (showAns) renderAnswerPaneContent(STUDIO.answerSec);
    if (!skipDelayedRedraw) {
      requestAnimationFrame(() => {
        redrawPaperCanvas();
        if (showDraft) redrawDraftCanvas();
      });
    }
  }

  /* -------------------- 8A. SILKY SLIDE-OUT DRAFT <-> SLIDE-IN ANSWER PANEL & GRADED POPOVER -------------------- */
  function animateEdgeSlideSwap(outEl, inEl, onComplete) {
    cancelStudioFlip();
    const onRight = STUDIO.paperSide === 'left';
    const isNarrow = window.innerWidth < 720;
    const edgeTransform = isNarrow
      ? 'translate3d(0, 100%, 0)'
      : (onRight ? 'translate3d(100%, 0, 0)' : 'translate3d(-100%, 0, 0)');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !outEl || !inEl || typeof outEl.animate !== 'function') {
      if (onComplete) onComplete();
      return;
    }

    outEl.classList.add('rs-flipping');
    inEl.classList.add('rs-flipping');
    outEl.hidden = false;
    outEl.classList.add('open');
    outEl.classList.toggle('on-right', onRight);

    const aOut = outEl.animate(
      [{ transform: 'translate3d(0, 0, 0)', opacity: 1 }, { transform: edgeTransform, opacity: 0 }],
      { duration: 250, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' }
    );
    STUDIO.flipAnims = [aOut];

    const startIn = setTimeout(() => {
      inEl.hidden = false;
      inEl.classList.add('open');
      inEl.classList.toggle('on-right', onRight);
      const aIn = inEl.animate(
        [{ transform: edgeTransform, opacity: 0 }, { transform: 'translate3d(0, 0, 0)', opacity: 1 }],
        { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
      STUDIO.flipAnims.push(aIn);
      aIn.onfinish = () => {
        outEl.hidden = true;
        outEl.classList.remove('open', 'rs-flipping');
        inEl.classList.remove('rs-flipping');
        STUDIO.flipAnims = [];
        try { aOut.cancel(); } catch {}
        if (onComplete) onComplete();
      };
    }, 145);
    aOut.oncancel = () => clearTimeout(startIn);
  }

  function renderAnswerPaneContent(sec) {
    const paper = typeof activeReadingPaper !== 'undefined' ? activeReadingPaper : null;
    const tabsEl = document.getElementById('rsAnsTabs');
    const bodyEl = document.getElementById('rsAnsBody');
    if (!paper || !tabsEl || !bodyEl) return;

    const avail = [];
    if (paper.secAItems?.length) avail.push({ id: 'A', label: `Section A (${paper.secAItems.length}空)` });
    if (paper.secBQuestions?.length) avail.push({ id: 'B', label: `Section B (${paper.secBQuestions.length}题)` });
    if (paper.secCQuestions?.length) avail.push({ id: 'C', label: `Section C (${paper.secCQuestions.length}题)` });
    if (paper.secDTrans?.length) avail.push({ id: 'T', label: `翻译 (${paper.secDTrans.length}题)` });
    if (paper.secEWriting) avail.push({ id: 'E', label: '写作' });
    if (paper.extra?.length) avail.push({ id: 'D', label: `词义加练 (${paper.extra.length}题)` });
    if (!avail.some(x => x.id === sec)) sec = avail[0]?.id || 'A';
    STUDIO.answerSec = sec;

    tabsEl.innerHTML = avail.map(t => `
      <button type="button" class="rs-ans-tab ${t.id === sec ? 'active' : ''}" data-anssec="${t.id}">${esc(t.label)}</button>
    `).join('');
    tabsEl.querySelectorAll('[data-anssec]').forEach(btn => {
      btn.onclick = () => renderAnswerPaneContent(btn.dataset.anssec);
    });

    const sub = Boolean(paper.submitted);
    let html = '';

    if (sec === 'A') {
      html = (paper.secAItems || []).map(b => {
        const picked = paper.answersA?.[b.qnum];
        const isOk = picked && picked === b.ansLetter;
        const statusCls = sub ? (isOk ? 'ok' : 'bad') : (picked ? (isOk ? 'ok' : 'bad') : 'self');
        const statusTxt = picked ? (isOk ? '✅ 正确' : `❌ 你选 ${picked}`) : '手动核对';
        const tierTxt = paper.isShowcase ? '真题核心词' : (b.tier === 'no' ? '重点·不认识' : (b.tier === 'mid' ? '强化·模糊' : (b.tier === 'fresh' ? '高频新词' : '已掌握')));
        const safeW = esc(b.item?.w || b.matchedForm || '').replace(/'/g, "\\'");
        return `
          <div class="rs-ans-card ${statusCls}" onclick="scrollReadingPaperTo('A', ${b.qnum})">
            <div class="rs-ans-top">
              <div class="rs-ans-q"><b>第 ${b.qnum} 空</b> · <span class="rs-ans-key">${esc(b.ansLetter)}) ${esc(b.matchedForm)}</span></div>
              <span class="rs-ans-st ${statusCls}">${statusTxt}</span>
            </div>
            <div class="rs-ans-mean">
              <span class="rs-pop-pos">${esc(formatPos(b.item))}</span>
              <span>${esc(b.item?.m || '')}</span>
              <span class="rs-ans-tier">${tierTxt}</span>
            </div>
            ${b.cn ? `<div class="rs-ans-cn"><b>句译：</b>${esc(b.cn)}</div>` : ''}
            <div class="rs-ans-acts" onclick="event.stopPropagation()">
              <button type="button" class="rs-mini-btn" onclick="speakWord('${safeW}')">🔊 朗读</button>
              <button type="button" class="rs-mini-btn" onclick="scrollReadingPaperTo('A', ${b.qnum})">定位原文</button>
            </div>
          </div>`;
      }).join('');
    } else if (sec === 'B') {
      html = (paper.secBQuestions || []).map(q => {
        const picked = paper.answersB?.[q.qnum];
        const isOk = picked && picked === q.ans;
        const statusCls = picked ? (isOk ? 'ok' : 'bad') : 'self';
        const statusTxt = picked ? (isOk ? '✅ 正确' : `❌ 你选 ${picked}`) : '手动核对';
        return `
          <div class="rs-ans-card ${statusCls}" onclick="scrollReadingPaperTo('B', ${q.qnum})">
            <div class="rs-ans-top">
              <div class="rs-ans-q"><b>第 ${q.qnum} 题</b> · <span class="rs-ans-key">对应 [${esc(q.ans)}] 段</span></div>
              <span class="rs-ans-st ${statusCls}">${statusTxt}</span>
            </div>
            ${q.cn ? `<div class="rs-ans-cn"><b>陈述句译文：</b>${esc(q.cn)}</div>` : ''}
            ${q.hint ? `<div class="rs-ans-mean"><b>同义定位：</b><span>${esc(q.hint)}</span></div>` : ''}
            <div class="rs-ans-acts" onclick="event.stopPropagation()">
              <button type="button" class="rs-mini-btn" onclick="scrollReadingPaperTo('B', ${q.qnum})">定位本题</button>
            </div>
          </div>`;
      }).join('');
    } else if (sec === 'C') {
      html = (paper.secCQuestions || []).map(q => {
        const picked = paper.answersC?.[q.qnum];
        const isOk = picked && picked === q.ansLetter;
        const statusCls = picked ? (isOk ? 'ok' : 'bad') : 'self';
        const statusTxt = picked ? (isOk ? '✅ 正确' : `❌ 你选 ${picked}`) : '手动核对';
        const ansOpt = (q.options || []).find(o => o.letter === q.ansLetter);
        const safeW = esc(q.item?.w || '').replace(/'/g, "\\'");
        return `
          <div class="rs-ans-card ${statusCls}" onclick="scrollReadingPaperTo('C', ${q.qnum})">
            <div class="rs-ans-top">
              <div class="rs-ans-q"><b>第 ${q.qnum} 题</b> · <span class="rs-ans-key">标准答案 ${esc(q.ansLetter)}</span></div>
              <span class="rs-ans-st ${statusCls}">${statusTxt}</span>
            </div>
            ${ansOpt ? `<div class="rs-ans-opt-txt">${esc(q.ansLetter)}) ${esc(ansOpt.text)}</div>` : ''}
            <div class="rs-ans-mean">
              <b>关键理解词：${esc(q.item?.w || '')}</b>
              <span class="rs-pop-pos">${esc(formatPos(q.item))}</span>
              <span>${esc(q.item?.m || '')}</span>
            </div>
            ${q.cn ? `<div class="rs-ans-cn"><b>原句译文：</b>${esc(q.cn)}</div>` : ''}
            <div class="rs-ans-acts" onclick="event.stopPropagation()">
              <button type="button" class="rs-mini-btn" onclick="speakWord('${safeW}')">🔊 朗读</button>
              <button type="button" class="rs-mini-btn" onclick="scrollReadingPaperTo('C', ${q.qnum})">定位本题</button>
            </div>
          </div>`;
      }).join('');
    } else if (sec === 'T') {
      html = (paper.secDTrans || []).map(t => {
        const aiFb = (paper.aiSubjectiveFeedback?.trans || []).find(x => Number(x.qnum) === t.qnum);
        return `
          <div class="rs-ans-card self" onclick="scrollReadingPaperTo('T', ${t.qnum})">
            <div class="rs-ans-top">
              <div class="rs-ans-q"><b>第 ${t.qnum} 题</b> · <span class="rs-ans-key">${t.kind === 'long' ? '长难句精译' : '核心短句翻译'}</span></div>
              <span class="rs-ans-st ${aiFb ? 'ok' : 'self'}">${aiFb ? `AI ${aiFb.score}/${aiFb.max || 10}` : '参考译文'}</span>
            </div>
            <div class="rs-ans-cn"><b>参考译文：</b>${esc(t.cn)}</div>
            ${t.keyPoints?.length ? `<div class="rs-ans-mean"><b>踩分点：</b><span>${esc(t.keyPoints.join(' · '))}</span></div>` : ''}
            ${aiFb?.comment ? `<div class="rs-ans-cn" style="color:var(--primary)"><b>AI 点评：</b>${esc(aiFb.comment)}</div>` : ''}
            <div class="rs-ans-acts" onclick="event.stopPropagation()">
              <button type="button" class="rs-mini-btn" onclick="scrollReadingPaperTo('T', ${t.qnum})">定位本题</button>
            </div>
          </div>`;
      }).join('');
    } else if (sec === 'E' && paper.secEWriting) {
      const w = paper.secEWriting;
      const fb = paper.aiSubjectiveFeedback?.writing;
      html = `
        <div class="rs-ans-card self">
          <div class="rs-ans-top">
            <div class="rs-ans-q"><b>✍️ ${esc(w.title || '阶段实战写作')}</b></div>
            <span class="rs-ans-st ${fb ? 'ok' : 'self'}">${fb ? `AI ${fb.score}/${fb.max || 15}` : '参考范文'}</span>
          </div>
          ${w.targetWords?.length ? `<div class="rs-ans-mean"><b>建议加分词：</b><span>${esc(w.targetWords.join(' / '))}</span></div>` : ''}
          ${fb?.comment ? `<div class="rs-ans-cn" style="color:var(--primary)"><b>AI 批改：</b>${esc(fb.comment)}</div>` : ''}
          ${w.sample ? `<div class="rs-ans-cn" style="white-space:pre-line;font-family:Georgia,serif"><b>高分参考范文：</b>\n${esc(w.sample)}</div>` : ''}
        </div>`;
    } else if (sec === 'D') {
      const map = typeof getVocabMapByUid === 'function' ? getVocabMapByUid(DATA_CACHE[state.subject]) : new Map();
      html = (paper.extra || []).map(q => {
        const item = map.get(q.uid);
        if (!item) return '';
        const pickedUid = paper.answersC?.[q.qnum];
        const ansIdx = (q.choices || []).indexOf(q.uid);
        const ansLetter = 'ABCD'[ansIdx] || 'A';
        const pickedIdx = (q.choices || []).indexOf(pickedUid);
        const pickedLetter = pickedIdx >= 0 ? 'ABCD'[pickedIdx] : '';
        const isOk = pickedUid && pickedUid === q.uid;
        const statusCls = pickedUid ? (isOk ? 'ok' : 'bad') : 'self';
        const statusTxt = pickedUid ? (isOk ? '✅ 正确' : `❌ 你选 ${pickedLetter}`) : '手动核对';
        const safeW = esc(item.w || '').replace(/'/g, "\\'");
        return `
          <div class="rs-ans-card ${statusCls}" onclick="scrollReadingPaperTo('D', ${q.qnum})">
            <div class="rs-ans-top">
              <div class="rs-ans-q"><b>第 ${q.qnum} 题</b> · <span class="rs-ans-key">${esc(ansLetter)}) ${esc(item.w)}</span></div>
              <span class="rs-ans-st ${statusCls}">${statusTxt}</span>
            </div>
            <div class="rs-ans-mean">
              <span class="rs-pop-pos">${esc(formatPos(item))}</span>
              <span>${esc(item.m || '')}</span>
            </div>
            ${item.ex ? `<div class="rs-ans-cn">${esc(item.ex)}${item.ex_cn ? `<br>${esc(item.ex_cn)}` : ''}</div>` : ''}
            <div class="rs-ans-acts" onclick="event.stopPropagation()">
              <button type="button" class="rs-mini-btn" onclick="speakWord('${safeW}')">🔊 朗读</button>
              <button type="button" class="rs-mini-btn" onclick="scrollReadingPaperTo('D', ${q.qnum})">定位本题</button>
            </div>
          </div>`;
      }).join('');
    }

    bodyEl.innerHTML = html || '<div class="rs-pop-miss" style="padding:18px">当前大题暂无答案数据。</div>';
    bodyEl.scrollTop = 0;
  }

  function scrollReadingPaperTo(sec, qnum) {
    const sel = sec === 'A'
      ? `#stage .cet-blank[data-qnum="${qnum}"]`
      : `#stage .cet-q-block[data-sec="${sec}"][data-qnum="${qnum}"]`;
    const target = document.querySelector(sel);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target.classList.remove('rs-pulse-focus');
    void target.offsetWidth;
    target.classList.add('rs-pulse-focus');
    setTimeout(() => target.classList.remove('rs-pulse-focus'), 900);
  }

  function openReadingAnswerPane(sec = 'A') {
    const paperEl = document.querySelector('#stage .cet-paper');
    if (!paperEl) return;
    closeReadingPopover();
    ensureStudioChrome();
    STUDIO.answerSec = sec || 'A';
    renderAnswerPaneContent(STUDIO.answerSec);

    if (!STUDIO.fs) {
      STUDIO.sideView = 'answers';
      enterReadingStudio(false, 'answers');
      return;
    }

    const draftPane = document.getElementById('rsDraftPane');
    const ansPane = document.getElementById('rsAnswerPane');

    if (STUDIO.draftOpen && STUDIO.sideView === 'draft') {
      // Silky slide draft pad OUT to screen edge -> slide Answer Panel IN from screen edge!
      STUDIO.sideView = 'answers';
      document.getElementById('rsDraftToggle')?.classList.remove('active');
      document.getElementById('rsAnswerToggle')?.classList.add('active');
      animateEdgeSlideSwap(draftPane, ansPane, () => applyStudioLayoutState(true));
    } else if (!STUDIO.draftOpen) {
      animateStudioFlip(() => {
        STUDIO.sideView = 'answers';
        STUDIO.draftOpen = true;
        applyStudioLayoutState(true);
      });
    } else {
      // Already showing Answer Panel -> simply switch to requested section
      renderAnswerPaneContent(STUDIO.answerSec);
    }
    if (typeof playSfx === 'function') playSfx('flip');
  }

  function switchReadingSideToDraft() {
    if (!STUDIO.fs) return;
    const draftPane = document.getElementById('rsDraftPane');
    const ansPane = document.getElementById('rsAnswerPane');
    if (STUDIO.draftOpen && STUDIO.sideView === 'answers') {
      STUDIO.sideView = 'draft';
      document.getElementById('rsAnswerToggle')?.classList.remove('active');
      document.getElementById('rsDraftToggle')?.classList.add('active');
      animateEdgeSlideSwap(ansPane, draftPane, () => {
        applyStudioLayoutState(true);
        redrawDraftCanvas();
      });
      if (typeof playSfx === 'function') playSfx('flip');
    } else {
      STUDIO.sideView = 'draft';
      STUDIO.draftOpen = true;
      applyStudioLayoutState();
    }
  }

  function updateSectionCheckButtons() {
    // Section check buttons now appear strictly when:
    // (1) all sub-questions in that section are answered, (2) exam is graded/submitted, or (3) 批改笔 (grade-pen) is active!
    document.body.classList.toggle('rs-grade-pen-active', STUDIO.fs && STUDIO.tool === 'grade-pen');
  }

  function showGradedReadingPopover(sec, qnum, anchorEl) {
    const paper = typeof activeReadingPaper !== 'undefined' ? activeReadingPaper : null;
    if (!paper || !paper.submitted || !anchorEl) return;
    closeReadingPopover();
    const pop = ensurePopover();
    const rect = anchorEl.getBoundingClientRect();

    if (sec === 'A') {
      const b = (paper.secAItems || []).find(x => x.qnum === qnum);
      if (!b) return;
      const picked = paper.answersA?.[qnum];
      const isOk = picked === b.ansLetter;
      const word = b.item?.w || b.matchedForm || '';
      const info = lookupEnglishWord(word) || {};
      const starred = isWordStarredInCurrentDeck({ uid: b.item?.uid });
      const safeW = esc(word).replace(/'/g, "\\'");
      pop.innerHTML = `
        <div class="rs-pop-float-acts">
          <button type="button" class="rs-pop-x" onclick="closeReadingPopover()" aria-label="关闭">✕</button>
        </div>
        <div class="rs-pop-scroll">
          <div class="rs-pop-head single-act">
            <div class="rs-pop-word-row">
              <span class="rs-verdict-pill ${isOk ? 'ok' : 'bad'}">${isOk ? '✅ 答对了' : (picked ? `❌ 你选了 ${esc(picked)}` : '⚪ 未作答')}</span>
              <span class="rs-pop-word">第 ${qnum} 空 · ${esc(b.ansLetter)}) ${esc(b.matchedForm)}</span>
            </div>
          </div>
          <div class="rs-pop-mean">
            <span class="rs-pop-pos">${esc(formatPos(b.item))}</span>
            <span>${esc(b.item?.m || info.meaning || '')}</span>
          </div>
          ${b.item?.ph || info.ph ? `<div class="rs-pop-sub">音标：${esc(b.item?.ph || info.ph)}</div>` : ''}
          ${b.cn ? `<div class="rs-pop-trans"><div class="rs-pop-sec-lbl"><span>📖 所在句完整译文</span></div><div class="rs-pop-trans-txt">${esc(b.cn)}</div></div>` : ''}
          <div class="rs-pop-acts">
            <button type="button" class="rs-pop-btn" onclick="speakWord('${safeW}')">🔊 朗读</button>
            ${b.item?.uid ? `<button type="button" class="rs-pop-btn ${starred ? 'active' : ''}" data-rs-star="${esc(b.item.uid)}" data-rs-sid="${esc(state.subject)}">${starred ? '★ 已进错词本' : '☆ 加错词本'}</button>` : ''}
            <button type="button" class="rs-pop-btn" onclick="openReadingAnswerPane('A')">📋 侧栏看整组</button>
          </div>
        </div>`;
    } else if (sec === 'B') {
      const q = (paper.secBQuestions || []).find(x => x.qnum === qnum);
      if (!q) return;
      const picked = paper.answersB?.[qnum];
      const isOk = picked === q.ans;
      pop.innerHTML = `
        <div class="rs-pop-float-acts">
          <button type="button" class="rs-pop-x" onclick="closeReadingPopover()" aria-label="关闭">✕</button>
        </div>
        <div class="rs-pop-scroll">
          <div class="rs-pop-head single-act">
            <div class="rs-pop-word-row">
              <span class="rs-verdict-pill ${isOk ? 'ok' : 'bad'}">${isOk ? '✅ 答对了' : (picked ? `❌ 你选了 ${esc(picked)}` : '⚪ 未作答')}</span>
              <span class="rs-pop-word">第 ${qnum} 题 · 对应 [${esc(q.ans)}] 段</span>
            </div>
          </div>
          ${q.cn ? `<div class="rs-pop-trans"><div class="rs-pop-sec-lbl"><span>📖 陈述句译文</span></div><div class="rs-pop-trans-txt">${esc(q.cn)}</div></div>` : ''}
          ${q.hint ? `<div class="rs-pop-sub"><b>同义替换定位：</b>${esc(q.hint)}</div>` : ''}
          <div class="rs-pop-acts">
            <button type="button" class="rs-pop-btn" onclick="openReadingAnswerPane('B')">📋 侧栏看整组</button>
          </div>
        </div>`;
    } else if (sec === 'C') {
      const q = (paper.secCQuestions || []).find(x => x.qnum === qnum);
      if (!q) return;
      const picked = paper.answersC?.[qnum];
      const isOk = picked === q.ansLetter;
      const ansOpt = (q.options || []).find(o => o.letter === q.ansLetter);
      const starred = isWordStarredInCurrentDeck({ uid: q.item?.uid });
      const safeW = esc(q.item?.w || '').replace(/'/g, "\\'");
      pop.innerHTML = `
        <div class="rs-pop-float-acts">
          <button type="button" class="rs-pop-x" onclick="closeReadingPopover()" aria-label="关闭">✕</button>
        </div>
        <div class="rs-pop-scroll">
          <div class="rs-pop-head single-act">
            <div class="rs-pop-word-row">
              <span class="rs-verdict-pill ${isOk ? 'ok' : 'bad'}">${isOk ? '✅ 答对了' : (picked ? `❌ 你选了 ${esc(picked)}` : '⚪ 未作答')}</span>
              <span class="rs-pop-word">第 ${qnum} 题 · 标准答案 ${esc(q.ansLetter)}</span>
            </div>
          </div>
          ${ansOpt ? `<div class="rs-pop-sub" style="color:var(--text);font-weight:700">${esc(q.ansLetter)}) ${esc(ansOpt.text)}</div>` : ''}
          <div class="rs-pop-mean">
            <b>关键理解词：${esc(q.item?.w || '')}</b>
            <span class="rs-pop-pos">${esc(formatPos(q.item))}</span>
            <span>${esc(q.item?.m || '')}</span>
          </div>
          ${q.cn ? `<div class="rs-pop-trans"><div class="rs-pop-sec-lbl"><span>📖 定位原句译文</span></div><div class="rs-pop-trans-txt">${esc(q.cn)}</div></div>` : ''}
          <div class="rs-pop-acts">
            <button type="button" class="rs-pop-btn" onclick="speakWord('${safeW}')">🔊 朗读</button>
            ${q.item?.uid ? `<button type="button" class="rs-pop-btn ${starred ? 'active' : ''}" data-rs-star="${esc(q.item.uid)}" data-rs-sid="${esc(state.subject)}">${starred ? '★ 已进错词本' : '☆ 加错词本'}</button>` : ''}
            <button type="button" class="rs-pop-btn" onclick="openReadingAnswerPane('C')">📋 侧栏看整组</button>
          </div>
        </div>`;
    } else if (sec === 'D') {
      const q = (paper.extra || []).find(x => x.qnum === qnum);
      const map = typeof getVocabMapByUid === 'function' ? getVocabMapByUid(DATA_CACHE[state.subject]) : new Map();
      const item = q ? map.get(q.uid) : null;
      if (!q || !item) return;
      const pickedUid = paper.answersC?.[qnum];
      const isOk = pickedUid === q.uid;
      const ansLetter = 'ABCD'[(q.choices || []).indexOf(q.uid)] || 'A';
      const pickedLetter = (q.choices || []).indexOf(pickedUid) >= 0 ? 'ABCD'[q.choices.indexOf(pickedUid)] : '';
      const starred = isWordStarredInCurrentDeck({ uid: q.uid });
      const safeW = esc(item.w || '').replace(/'/g, "\\'");
      pop.innerHTML = `
        <div class="rs-pop-float-acts">
          <button type="button" class="rs-pop-x" onclick="closeReadingPopover()" aria-label="关闭">✕</button>
        </div>
        <div class="rs-pop-scroll">
          <div class="rs-pop-head single-act">
            <div class="rs-pop-word-row">
              <span class="rs-verdict-pill ${isOk ? 'ok' : 'bad'}">${isOk ? '✅ 答对了' : (pickedLetter ? `❌ 你选了 ${pickedLetter}` : '⚪ 未作答')}</span>
              <span class="rs-pop-word">${esc(item.w)} · 答案 ${ansLetter}</span>
            </div>
          </div>
          <div class="rs-pop-mean">
            <span class="rs-pop-pos">${esc(formatPos(item))}</span>
            <span>${esc(item.m || '')}</span>
          </div>
          ${item.ex ? `<div class="rs-pop-ex"><div>${esc(item.ex)}</div>${item.ex_cn ? `<div class="rs-pop-ex-cn">${esc(item.ex_cn)}</div>` : ''}</div>` : ''}
          <div class="rs-pop-acts">
            <button type="button" class="rs-pop-btn" onclick="speakWord('${safeW}')">🔊 朗读</button>
            <button type="button" class="rs-pop-btn ${starred ? 'active' : ''}" data-rs-star="${esc(q.uid)}" data-rs-sid="${esc(state.subject)}">${starred ? '★ 已进错词本' : '☆ 加错词本'}</button>
            <button type="button" class="rs-pop-btn" onclick="openReadingAnswerPane('D')">📋 侧栏看整组</button>
          </div>
        </div>`;
    }

    const sb = pop.querySelector('[data-rs-star]');
    if (sb) sb.onclick = () => toggleStarFromReading(sb.dataset.rsStar, sb.dataset.rsSid, sb);
    positionPopoverNearRect(rect, rect);
  }

  function enterReadingStudio(openWithPen = false, initialSideView = 'draft') {
    const paperEl = document.querySelector('#stage .cet-paper');
    if (!paperEl) return;
    if (typeof closeHandwriting === 'function') closeHandwriting(false);
    if (document.body.classList.contains('desk-zen')) {
      document.body.classList.remove('desk-zen', 'desk-zen-pre', 'desk-zen-animating', 'desk-zen-exiting', 'desk-zen-exiting-start');
      if (typeof clearZenStageInline === 'function') clearZenStageInline();
    }
    ensureStudioChrome();

    const savedSide = typeof state !== 'undefined' ? state.readingPaperSide : null;
    STUDIO.paperSide = (savedSide === 'left' || savedSide === 'right') ? savedSide : 'right';
    STUDIO.sideView = initialSideView === 'answers' ? 'answers' : 'draft';
    STUDIO.draftOpen = initialSideView === 'answers' ? true : (window.innerWidth >= 720);
    STUDIO.tool = openWithPen ? (STUDIO.lastDrawTool || 'answer-pen') : 'select';

    if (!STUDIO.fs) {
      STUDIO.fs = true;
      clearTimeout(STUDIO.fsAnimTimer);
      document.body.classList.remove('reading-fs-exiting', 'reading-fs-exiting-pre');
      animateStudioFlip(() => {
        document.body.classList.add('reading-fs', 'reading-fs-entering', 'reading-fs-entering-pre');
        applyStudioLayoutState(true);
      });
      void document.body.offsetWidth;
      requestAnimationFrame(() => {
        document.body.classList.remove('reading-fs-entering-pre');
      });
      STUDIO.fsAnimTimer = setTimeout(() => {
        document.body.classList.remove('reading-fs-entering', 'reading-fs-entering-pre');
        redrawPaperCanvas();
        if (STUDIO.draftOpen && STUDIO.sideView === 'draft') redrawDraftCanvas();
      }, 420);
    } else {
      applyStudioLayoutState();
    }

    mountPaperInkLayer(paperEl);
    if (typeof playSfx === 'function') playSfx('flip');
  }

  function exitReadingStudio(animate = true) {
    if (!STUDIO.fs) return;
    STUDIO.fs = false;
    STUDIO.tool = 'select';
    closeReadingPopover();
    closeToolSubPopover();
    document.body.classList.remove('rs-grade-pen-active');
    clearTimeout(STUDIO.fsAnimTimer);
    document.body.classList.remove('reading-fs-entering', 'reading-fs-entering-pre');
    if (animate && window.innerWidth >= 960) {
      animateStudioFlip(() => {
        document.body.classList.remove('reading-fs');
        applyStudioLayoutState(true);
      });
      document.body.classList.add('reading-fs-exiting', 'reading-fs-exiting-pre');
      void document.body.offsetWidth;
      requestAnimationFrame(() => {
        document.body.classList.remove('reading-fs-exiting-pre');
      });
      STUDIO.fsAnimTimer = setTimeout(() => {
        document.body.classList.remove('reading-fs-exiting', 'reading-fs-exiting-pre');
        redrawPaperCanvas();
      }, 420);
    } else {
      cancelStudioFlip();
      document.body.classList.remove('reading-fs', 'reading-fs-exiting', 'reading-fs-exiting-pre');
      applyStudioLayoutState();
    }
    if (animate && typeof playSfx === 'function') playSfx('flip');
  }

  /* -------------------- 8B. AI VISION HANDWRITTEN ANSWER RECOGNITION & AUTO-GRADING -------------------- */
  function buildHandwrittenRegionsSnapshot() {
    const paperEl = document.querySelector('#stage .cet-paper');
    const paper = typeof activeReadingPaper !== 'undefined' ? activeReadingPaper : null;
    if (!paperEl || !paper || !STUDIO.paperStrokes.length) return null;

    const pr = paperEl.getBoundingClientRect();
    const scale = (STUDIO.paperBaseW > 0 && pr.width > 0) ? (pr.width / STUDIO.paperBaseW) : 1;

    // Collect non-eraser strokes in current paper CSS px with bounding boxes
    const strokeBoxes = [];
    for (const s of STUDIO.paperStrokes) {
      if (s.tool === 'eraser' || !s.pts?.length) continue;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const pts = s.pts.map(p => {
        const x = p.x * scale, y = p.y * scale;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        return { x, y };
      });
      strokeBoxes.push({ s, pts, minX, minY, maxX, maxY });
    }
    if (!strokeBoxes.length) return null;

    const regions = [];
    // Section A blanks
    const blankEls = [...paperEl.querySelectorAll('.cet-blank')];
    blankEls.forEach((el, idx) => {
      const b = paper.secAItems?.[idx];
      if (!b) return;
      const r = el.getBoundingClientRect();
      const bx = r.left - pr.left, by = r.top - pr.top, bw = r.width, bh = r.height;
      const padX = 88, padY = 54;
      const rx0 = Math.max(0, bx - padX), ry0 = Math.max(0, by - padY);
      const rx1 = Math.min(pr.width, bx + bw + padX), ry1 = Math.min(paperEl.offsetHeight, by + bh + padY);
      const hits = strokeBoxes.filter(sb => sb.maxX >= rx0 && sb.minX <= rx1 && sb.maxY >= ry0 && sb.minY <= ry1);
      if (hits.length) {
        regions.push({
          kind: 'secA', qnum: b.qnum,
          label: `Section A 第${b.qnum}空 (选词库字母 A-${paper.bankWords?.[paper.bankWords.length - 1]?.letter || 'L'})`,
          rx0, ry0, rx1, ry1,
          anchorBox: { x: bx - rx0, y: by - ry0, w: bw, h: bh, text: `___${b.qnum}___` },
          hits,
        });
      }
    });

    // Section B paragraph matching blocks
    const matchBlocks = [...paperEl.querySelectorAll('.cet-q-block[data-sec="B"]')];
    matchBlocks.forEach((el) => {
      const qn = Number(el.dataset.qnum);
      const q = (paper.secBQuestions || []).find(x => x.qnum === qn);
      if (!q || paper.answersB?.[qn]) return; // Skip already click-selected questions
      const r = el.getBoundingClientRect();
      const rx0 = Math.max(0, r.left - pr.left - 24);
      const ry0 = Math.max(0, r.top - pr.top - 16);
      const rx1 = Math.min(pr.width, r.right - pr.left + 24);
      const ry1 = Math.min(paperEl.offsetHeight, r.bottom - pr.top + 16);
      const hits = strokeBoxes.filter(sb => sb.maxX >= rx0 && sb.minX <= rx1 && sb.maxY >= ry0 && sb.minY <= ry1);
      if (hits.length) {
        const optBoxes = [...el.querySelectorAll('.cet-match-btn')].map((oEl) => {
          const or = oEl.getBoundingClientRect();
          return { x: or.left - pr.left - rx0, y: or.top - pr.top - ry0, w: or.width, h: or.height, letter: oEl.textContent.trim() };
        });
        regions.push({
          kind: 'secB', qnum: q.qnum,
          label: `Section B 第${q.qnum}题 (段落匹配字母)`,
          rx0, ry0, rx1, ry1,
          optBoxes,
          hits,
        });
      }
    });

    // Section C & extra choice blocks
    const qBlocks = [...paperEl.querySelectorAll('.cet-q-block[data-sec="C"], .cet-q-block[data-sec="D"]')];
    const allChoices = [...(paper.secCQuestions || []), ...(paper.extra || [])];
    qBlocks.forEach((el) => {
      const qn = Number(el.dataset.qnum);
      const q = allChoices.find(x => x.qnum === qn);
      if (!q || paper.answersC?.[qn]) return; // Skip already click-selected questions
      const r = el.getBoundingClientRect();
      const rx0 = Math.max(0, r.left - pr.left - 24);
      const ry0 = Math.max(0, r.top - pr.top - 16);
      const rx1 = Math.min(pr.width, r.right - pr.left + 24);
      const ry1 = Math.min(paperEl.offsetHeight, r.bottom - pr.top + 16);
      const hits = strokeBoxes.filter(sb => sb.maxX >= rx0 && sb.minX <= rx1 && sb.maxY >= ry0 && sb.minY <= ry1);
      if (hits.length) {
        const optBoxes = [...el.querySelectorAll('.cet-opt')].map((oEl, oi) => {
          const or = oEl.getBoundingClientRect();
          return { x: or.left - pr.left - rx0, y: or.top - pr.top - ry0, w: or.width, h: or.height, letter: 'ABCD'[oi] || '' };
        });
        regions.push({
          kind: 'secC', qnum: q.qnum,
          label: `第${q.qnum}题 (选项 A/B/C/D)`,
          rx0, ry0, rx1, ry1,
          optBoxes,
          hits,
        });
      }
    });

    if (!regions.length) return null;

    // Render crisp white composite grid canvas
    const cardW = 420;
    const pad = 16;
    const cols = regions.length >= 2 ? 2 : 1;
    const cardHeights = regions.map(reg => {
      const rw = Math.max(1, reg.rx1 - reg.rx0);
      const rh = Math.max(1, reg.ry1 - reg.ry0);
      const sc = Math.min(1, (cardW - 24) / rw);
      return Math.max(118, Math.round(rh * sc) + 46);
    });
    const rows = Math.ceil(regions.length / cols);
    const rowY = [];
    let totalH = pad;
    for (let row = 0; row < rows; row++) {
      rowY.push(totalH);
      const h0 = cardHeights[row * cols] || 0;
      const h1 = cols > 1 ? (cardHeights[row * cols + 1] || 0) : 0;
      totalH += Math.max(h0, h1) + pad;
    }
    const totalW = cols * cardW + (cols + 1) * pad;
    const canvas = document.createElement('canvas');
    canvas.width = totalW;
    canvas.height = Math.min(2400, totalH);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    regions.forEach((reg, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = pad + col * (cardW + pad);
      const y = rowY[row];
      const ch = cardHeights[i];
      if (y + ch > canvas.height) return;

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, cardW, ch);
      ctx.fillStyle = '#1E3A8A';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(reg.label, x + 12, y + 22);

      const rw = Math.max(1, reg.rx1 - reg.rx0);
      const sc = Math.min(1, (cardW - 24) / rw);
      const ox = x + 12;
      const oy = y + 34;

      if (reg.anchorBox) {
        const ab = reg.anchorBox;
        ctx.fillStyle = '#EFF6FF';
        ctx.strokeStyle = '#93C5FD';
        ctx.lineWidth = 1;
        ctx.fillRect(ox + ab.x * sc, oy + ab.y * sc, ab.w * sc, ab.h * sc);
        ctx.strokeRect(ox + ab.x * sc, oy + ab.y * sc, ab.w * sc, ab.h * sc);
        ctx.fillStyle = '#64748B';
        ctx.font = '12px monospace';
        ctx.fillText(ab.text, ox + ab.x * sc + 4, oy + (ab.y + ab.h * 0.72) * sc);
      }
      if (reg.optBoxes) {
        ctx.font = 'bold 12px sans-serif';
        for (const ob of reg.optBoxes) {
          ctx.strokeStyle = '#E2E8F0';
          ctx.strokeRect(ox + ob.x * sc, oy + ob.y * sc, ob.w * sc, ob.h * sc);
          ctx.fillStyle = '#475569';
          ctx.fillText(ob.letter + ')', ox + ob.x * sc + 4, oy + (ob.y + ob.h * 0.68) * sc);
        }
      }

      for (const hb of reg.hits) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = hb.s.alpha ?? 1;
        ctx.strokeStyle = hb.s.color || '#DC2626';
        ctx.lineWidth = Math.max(2, (hb.s.width || 2.4) * sc);
        ctx.beginPath();
        hb.pts.forEach((pt, pi) => {
          const px = ox + (pt.x - reg.rx0) * sc;
          const py = oy + (pt.y - reg.ry0) * sc;
          if (pi === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.restore();
      }
    });

    return {
      imageData: canvas.toDataURL('image/png'),
      secAQnums: regions.filter(r => r.kind === 'secA').map(r => r.qnum),
      secBQnums: regions.filter(r => r.kind === 'secB').map(r => r.qnum),
      secCQnums: regions.filter(r => r.kind === 'secC').map(r => r.qnum),
    };
  }

  async function recognizeReadingHandwrittenAnswers(autoSubmit = false) {
    const paper = typeof activeReadingPaper !== 'undefined' ? activeReadingPaper : null;
    if (!paper) return;
    if (paper.submitted) {
      if (typeof showKeyToast === 'function') showKeyToast('本卷已交卷评分啦', '');
      return;
    }
    const hasAi = typeof activeModel !== 'undefined' && !!activeModel && typeof personalModel === 'function';
    if (!hasAi) {
      if (typeof showKeyToast === 'function') {
        showKeyToast('手写字母识别需连接个人 AI Key（离线可直接点选空格与选项后点「对答案」）', 'mid');
      }
      if (typeof openAISetup === 'function') openAISetup();
      return;
    }
    if (!STUDIO.paperStrokes.length) {
      if (autoSubmit) {
        if (typeof submitReadingExam === 'function') submitReadingExam();
      } else if (typeof showKeyToast === 'function') {
        showKeyToast('请先用顶部红笔/蓝笔在试卷空格或选项旁写上字母再识别', 'mid');
      }
      return;
    }
    if (STUDIO.aiGradeBusy) return;

    const snap = buildHandwrittenRegionsSnapshot();
    if (!snap) {
      if (autoSubmit && typeof submitReadingExam === 'function') {
        submitReadingExam();
      } else if (typeof showKeyToast === 'function') {
        showKeyToast('未在空格或选项附近检测到手写笔迹', 'mid');
      }
      return;
    }

    STUDIO.aiGradeBusy = true;
    const tbBtn = document.getElementById('rsAiRecognizeBtn');
    const oldTbTxt = tbBtn ? tbBtn.textContent : '';
    if (tbBtn) { tbBtn.disabled = true; tbBtn.textContent = '⏳ 识别中…'; }
    if (typeof showKeyToast === 'function') showKeyToast('✨ 正在请 AI 识别卷面手写答案…', '');

    try {
      const bankLetters = (paper.bankWords || []).map(w => `${w.letter}:${w.word}`).join(', ');
      const prompt = '图中每个方框对应英语阅读卷的一道题（Section A 选词填空会在空格附近手写字母如 A-L 或单词；Section B 段落匹配会写段落字母 A-D 或打勾；选择题会在选项 A/B/C/D 上打勾、画圈或手写字母）。请只识别用户明确手写/圈选的答案字母（看不清或只是普通下划线/划掉的不要猜测，直接省略）。返回严格 JSON：{"secA":{"26":"C"},"secB":{"36":"B"},"secC":{"46":"B"}}。';
      const out = await personalModel(prompt, {
        secA_questions: snap.secAQnums,
        secA_word_bank: bankLetters,
        secB_questions: snap.secBQnums,
        secC_questions: snap.secCQnums,
      }, activeModel, null, snap.imageData, { thinking: 'high' });

      let filledCount = 0;
      const validLettersA = new Set((paper.bankWords || []).map(w => w.letter.toUpperCase()));
      if (out?.secA && typeof out.secA === 'object') {
        for (const [k, v] of Object.entries(out.secA)) {
          const qn = Number(k);
          // Clicked answer ALWAYS takes precedence over handwritten recognition!
          if (paper.answersA?.[qn]) continue;
          let letter = String(v || '').trim().toUpperCase();
          if (letter.length > 1) {
            const byWord = (paper.bankWords || []).find(w => w.word.toLowerCase() === letter.toLowerCase());
            if (byWord) letter = byWord.letter.toUpperCase();
            else if (/^[A-Z]/.test(letter)) letter = letter[0];
          }
          if (validLettersA.has(letter) && paper.secAItems?.some(b => b.qnum === qn)) {
            paper.answersA[qn] = letter;
            filledCount++;
          }
        }
      }
      if (out?.secB && typeof out.secB === 'object') {
        if (!paper.answersB) paper.answersB = {};
        for (const [k, v] of Object.entries(out.secB)) {
          const qn = Number(k);
          if (paper.answersB[qn]) continue;
          const letter = String(v || '').trim().toUpperCase().slice(0, 1);
          if (/^[A-F]$/.test(letter) && paper.secBQuestions?.some(q => q.qnum === qn)) {
            paper.answersB[qn] = letter;
            filledCount++;
          }
        }
      }
      if (out?.secC && typeof out.secC === 'object') {
        for (const [k, v] of Object.entries(out.secC)) {
          const qn = Number(k);
          // Clicked answer ALWAYS takes precedence over handwritten recognition!
          if (paper.answersC?.[qn]) continue;
          const letter = String(v || '').trim().toUpperCase().slice(0, 1);
          if (!/^[A-D]$/.test(letter)) continue;
          const qC = (paper.secCQuestions || []).find(q => q.qnum === qn);
          if (qC) {
            paper.answersC[qn] = letter;
            filledCount++;
          } else {
            const qE = (paper.extra || []).find(q => q.qnum === qn);
            const oi = 'ABCD'.indexOf(letter);
            if (qE && oi >= 0 && qE.choices?.[oi]) {
              paper.answersC[qn] = qE.choices[oi];
              filledCount++;
            }
          }
        }
      }

      if (filledCount > 0) {
        paper.started = true;
        paper.updatedAt = Date.now();
        if (typeof saveState === 'function') saveState();
        if (typeof renderCurrentSubject === 'function') renderCurrentSubject();
        if (typeof showKeyToast === 'function') {
          showKeyToast(`✨ 已识别填入 ${filledCount} 处手写答案${autoSubmit ? '，正在自动判分…' : '！可核对后点底部「对答案」'}`, 'ok');
        }
        if (autoSubmit && typeof submitReadingExam === 'function') {
          setTimeout(() => submitReadingExam(), 260);
        }
      } else {
        if (typeof showKeyToast === 'function') {
          showKeyToast(autoSubmit ? '未识别到明确手写字母，将按已点选答案直接判分' : '未识别到明确的字母或勾选标记，请把字母写大一些再试', 'mid');
        }
        if (autoSubmit && typeof submitReadingExam === 'function') submitReadingExam();
      }
    } catch (err) {
      if (typeof showKeyToast === 'function') {
        showKeyToast('AI 识别手写失败：' + (err?.message || '请检查 AI 配置与视觉模型支持'), 'no');
      }
    } finally {
      STUDIO.aiGradeBusy = false;
      if (tbBtn) { tbBtn.disabled = false; tbBtn.textContent = oldTbTxt || '✨ 识手写'; }
    }
  }

  function toggleReadingStudio() {
    if (STUDIO.fs) exitReadingStudio(true);
    else enterReadingStudio(false);
  }

  function syncReadingStudioLifecycle() {
    const isReadingPaper = Boolean(
      typeof isVocabSubject === 'function' && isVocabSubject() &&
      state.vocabUI?.[state.subject]?.mode === 'reading' &&
      typeof activeReadingPaper !== 'undefined' && activeReadingPaper &&
      document.querySelector('#stage .cet-paper')
    );

    if (!isReadingPaper) {
      closeReadingPopover();
      if (STUDIO.fs) exitReadingStudio(false);
      return;
    }

    const paperEl = document.querySelector('#stage .cet-paper');
    tokenizeReadingWords(paperEl);
    mountPaperInkLayer(paperEl);

    const pid = `${state.subject}:${activeReadingPaper.id || 'cur'}`;
    if (STUDIO.paperId !== pid) {
      STUDIO.sideView = 'draft';
      loadInkForPaper(pid).then(() => updateSectionCheckButtons());
    } else {
      redrawPaperCanvas();
      updateSectionCheckButtons();
    }

    if (STUDIO.fs) {
      ensureStudioChrome();
      applyStudioLayoutState();
    }
  }

  /* -------------------- 9. GLOBAL EVENT DELEGATION (CLICK WORD / DRAG SENTENCE / ESC) -------------------- */
  document.addEventListener('click', (e) => {
    const elTarget = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
    if (!elTarget?.closest?.('#rsToolSubPop, #rsToolbar, .dd-wheel-trigger')) closeToolSubPopover();
    if (elTarget?.closest?.('#rsPopover, #rsToolSubPop, .dd-wheel-trigger')) return;

    const paperEl = document.querySelector('#stage .cet-paper');
    if (!paperEl || !elTarget || !paperEl.contains(elTarget)) {
      closeReadingPopover();
      return;
    }

    if (STUDIO.tool !== 'select') return;
    if (Date.now() < STUDIO.suppressClickUntil) return;
    if (elTarget.closest('.cet-blank.graded-hit, .cet-opt.graded-hit')) {
      return; // handled by onclick -> showGradedReadingPopover
    }
    if (elTarget.closest('button, .cet-blank, .cet-opt, .cet-bank-item, .rs-expand-btn, .rs-sec-check-bar')) {
      closeReadingPopover();
      return;
    }

    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length >= 2) return;

    const tok = elTarget.closest('.rs-w');
    if (tok && tok.dataset.w) {
      showWordPopover(tok, tok.dataset.w);
    } else {
      closeReadingPopover();
    }
  });

  document.addEventListener('mouseup', (e) => {
    if (STUDIO.tool !== 'select') return;
    const elTarget = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
    if (elTarget?.closest?.('#rsPopover, #rsToolbar, #rsDraftPane')) return;
    setTimeout(handleReadingSelectionCheck, 15);
  });

  document.addEventListener('selectionchange', () => {
    if (STUDIO.tool !== 'select') return;
    const paperEl = document.querySelector('#stage .cet-paper');
    if (!paperEl) return;
    clearTimeout(STUDIO.selTimer);
    // Primarily helps touch/tablet selection handle drags settle cleanly
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      STUDIO.selTimer = setTimeout(handleReadingSelectionCheck, 360);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const subPop = document.getElementById('rsToolSubPop');
    if (subPop && !subPop.hidden) {
      e.stopPropagation();
      closeToolSubPopover();
      return;
    }
    if (STUDIO.popoverEl && !STUDIO.popoverEl.hidden) {
      e.stopPropagation();
      closeReadingPopover();
      return;
    }
    if (STUDIO.fs && !document.querySelector('.modal-bg.open')) {
      e.stopPropagation();
      exitReadingStudio(true);
    }
  }, true);

  window.addEventListener('resize', () => {
    closeReadingPopover();
    if (document.querySelector('#stage .cet-paper')) {
      redrawPaperCanvas();
      if (STUDIO.fs && STUDIO.draftOpen) redrawDraftCanvas();
      applyStudioLayoutState();
    }
  });

  document.addEventListener('scroll', (e) => {
    if (STUDIO.popoverEl && !STUDIO.popoverEl.hidden && e.target && e.target.classList?.contains('stage-scroll')) {
      if (Date.now() - STUDIO.popoverOpenedAt < 280) return;
      if (Math.abs(e.target.scrollTop - STUDIO.popoverScrollTop) < 18) return;
      closeReadingPopover();
    }
  }, true);

  // Expose public API
  window.enterReadingStudio = enterReadingStudio;
  window.exitReadingStudio = exitReadingStudio;
  window.toggleReadingStudio = toggleReadingStudio;
  window.syncReadingStudioLifecycle = syncReadingStudioLifecycle;
  window.closeReadingPopover = closeReadingPopover;
  window.isReadingStudioFullscreen = () => STUDIO.fs;
  window.recognizeReadingHandwrittenAnswers = recognizeReadingHandwrittenAnswers;
  window.openReadingAnswerPane = openReadingAnswerPane;
  window.switchReadingSideToDraft = switchReadingSideToDraft;
  window.showGradedReadingPopover = showGradedReadingPopover;
  window.scrollReadingPaperTo = scrollReadingPaperTo;
  window._rsLookupWordForTest = lookupEnglishWord;
  window._rsMatchSentForTest = matchPaperTranslations;
  window._rsBuildSnapForTest = buildHandwrittenRegionsSnapshot;
})();
