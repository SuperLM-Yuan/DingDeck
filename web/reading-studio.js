/* ==================== READING EXAM FULLSCREEN STUDIO, DIRECT PAPER INK & UNIVERSAL WORD/SENTENCE LOOKUP ==================== */
(function () {
  const STUDIO = {
    fs: false,
    draftOpen: false,   // shared sidebar visibility (draft or answers)
    draftBeforeAnswers: false,
    sideView: 'draft',  // 'draft' | 'answers'
    answerSec: 'A',     // 'A' | 'C' | 'D'
    paperSide: 'right', // 'right' => Left Draft + Right Paper (default); 'left' => Left Paper + Right Draft
    railSide: 'right',  // 'right' | 'left' active scroll-rail edge when draft is closed
    railAnimTimers: [],
    railLeftEl: null,
    railRightEl: null,
    holdRingEl: null,
    tool: 'select',     // 'select' (pure read / non-fs safe) | 'answer-pen' | 'grade-pen' | 'highlighter' | 'eraser'
    lastDrawTool: 'answer-pen',
    answerPenColor: '#1D4ED8',
    answerPenWidth: 2.2,
    gradePenColor: '#DC2626',
    gradePenWidth: 2.5,
    highlighterColor: '#FACC15',
    highlighterWidth: 15,
    draftColor: '#0F172A',
    draftTool: 'pen',   // 'pen' | 'eraser' | 'move'
    paperId: '',
    paperStrokes: [],   // [{ tool, color, width, alpha, pts: [{x,y}] }] in paper CSS px (normalized on resize by paperW)
    paperBaseW: 0,
    paperZoom: 1,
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
    closingPaneEl: null,
    aiGradeBusy: false,
    xrayLocked: false,
    xrayPeeking: false,
    xrayPalmHold: false,
    xrayPalmTimer: 0,
    xraySpaceHold: false,
    xrayTabEl: null,
    xrayGlowEl: null,
    xraySyncRaf: 0,
    activeInkPointers: new Set(),
    lastPenAt: 0,
  };

  function isPortraitDrawerMode() {
    return window.innerWidth < 720 || (window.innerWidth <= 860 && window.innerHeight >= window.innerWidth);
  }

  function syncAndroidReadingSelectGuard() {
    if (typeof window.AndroidBridge?.setReadingSelectActive !== 'function') return;
    const paperEl = document.querySelector('#stage .cet-paper');
    const activeEl = document.activeElement;
    const isEditableFocused = Boolean(activeEl && (activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'INPUT'));
    const shouldSuppress = Boolean(paperEl && !paperEl.classList.contains('pe-paper') && !isEditableFocused);
    try { window.AndroidBridge.setReadingSelectActive(shouldSuppress); } catch {}
  }

  function clearDragWordHighlights() {
    document.querySelectorAll('.rs-w.rs-w-drag').forEach(el => el.classList.remove('rs-w-drag'));
  }

  // A tablet can cancel the thumb before it reports the pen. Transfer the hold
  // to either writing surface without toggling the translation layout in between.
  function scheduleXrayPalmRelease(delay = 1500) {
    clearTimeout(STUDIO.xrayPalmTimer);
    if (!STUDIO.xrayPalmHold || STUDIO.activeInkPointers.size) return;
    STUDIO.xrayPalmTimer = setTimeout(() => {
      STUDIO.xrayPalmHold = false;
      syncXrayVisualState();
    }, delay);
  }

  function beginInkPointer(id) {
    STUDIO.activeInkPointers.add(id);
    if (STUDIO.xrayPalmHold) clearTimeout(STUDIO.xrayPalmTimer);
  }

  function endInkPointer(id) {
    if (STUDIO.activeInkPointers.delete(id) && STUDIO.xrayPalmHold) scheduleXrayPalmRelease();
  }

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

    // Layer 3.5: Built-in 58k MIT Offline English-Chinese Dictionary + Beginner-Friendly Smart Lemmatizer
    if (typeof lookupOfflineDict === 'function') {
      const od = lookupOfflineDict(clean);
      if (od && od.mean) {
        return {
          word: od.word || clean,
          lemma: od.lemma || clean,
          inflected: Boolean(od.lemma && od.lemma.toLowerCase() !== clean.toLowerCase()),
          lemmaRelation: od.lemmaRelation || '',
          lemmaMeaning: od.lemmaMeaning || '',
          ph: od.phonetic || '',
          pos: od.pos || '',
          meaning: od.mean,
          colloc: '',
          ex: '',
          ex_cn: '',
          uid: '',
          sid: '',
          source: od.source || 'offline_ecdict',
        };
      }
    }

    // Layer 4: Cached AI / Free-Online lookup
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
          if (p.closest('.cet-blank, .rs-w, .rs-xray-cn, .badge, button, script, style')) return NodeFilter.FILTER_REJECT;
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
      // Instant close on pointerdown for ✕ (bypasses HarmonyOS/M-Pencil dropped synthetic click!)
      el.addEventListener('pointerdown', (e) => {
        const closeBtn = e.target?.closest?.('.rs-pop-x');
        if (closeBtn) {
          e.preventDefault();
          e.stopPropagation();
          document.body.classList.remove('rs-phrase-dragging');
          closeReadingPopover();
        }
      });
      document.body.appendChild(el);
      STUDIO.popoverEl = el;
    }
    return STUDIO.popoverEl;
  }

  function closeReadingPopover() {
    if (STUDIO.popoverEl) STUDIO.popoverEl.hidden = true;
    document.querySelectorAll('.rs-w.rs-w-active').forEach(el => el.classList.remove('rs-w-active'));
    clearDragWordHighlights();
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
    let info = lookupEnglishWord(rawWord);
    if ((!info || info.source === 'miss') && typeof ensureOfflineEnglishDictLoaded === 'function') {
      await ensureOfflineEnglishDictLoaded();
      info = lookupEnglishWord(rawWord);
    }
    if (!info) return;
    document.body.classList.remove('rs-phrase-dragging');
    closeReadingPopover();
    if (wordEl) wordEl.classList.add('rs-w-active');

    const anchorRect = wordEl.getBoundingClientRect();
    const pop = ensurePopover();
    const aiAllowed = typeof isAiTranslateEnabled === 'function'
      ? isAiTranslateEnabled()
      : (typeof activeModel !== 'undefined' && !!activeModel && typeof personalModel === 'function');
    const freeAllowed = typeof isFreeOnlineTranslateEnabled === 'function' ? isFreeOnlineTranslateEnabled() : true;
    const starred = isWordStarredInCurrentDeck(info);
    const safeSpeak = esc(info.word).replace(/'/g, "\\'");

    const renderBody = (data, loadingMode = '') => {
      const lemmaBadgeText = data.lemmaRelation
        ? data.lemmaRelation
        : (data.inflected && data.lemma ? `原型：${data.lemma}` : '');
      const lemmaTag = lemmaBadgeText ? `<span class="rs-pop-lemma">${esc(lemmaBadgeText)}</span>` : '';
      const lemmaMeanHtml = data.lemmaMeaning && data.lemma
        ? `<div class="rs-pop-lemma-mean">原型 <b>${esc(data.lemma)}</b>：${esc(data.lemmaMeaning)}</div>` : '';
      const engineBadge = data.source === 'ai' ? '<span class="rs-ai-tag">AI 语境</span>'
        : (data.source === 'free_online' ? `<span class="rs-free-tag">${esc(data.engine || '免费在线')}</span>`
        : (data.source === 'offline_ecdict' ? '<span class="rs-off-tag">离线词典</span>' : ''));
      const meaningHtml = data.meaning
        ? `<div class="rs-pop-mean">${data.pos ? `<span class="rs-pop-pos">${esc(data.pos)}</span>` : ''}<span>${esc(data.meaning)}</span></div>`
        : (loadingMode === 'ai'
          ? `<div class="rs-pop-loading">✨ 正在调用 AI 实时查词与语境注音…</div>`
          : (loadingMode === 'free'
            ? `<div class="rs-pop-loading">🌐 正在通过免 Key 免费在线词典查询…</div>`
            : `<div class="rs-pop-miss">本地词库未收录该专有名词/生僻词${(aiAllowed || freeAllowed) ? '' : '（开启免费在线翻译或连接 AI 即可任意查词）'}</div>`));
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
              ${engineBadge}
            </div>
            ${lemmaTag ? `<div style="margin-top:4px">${lemmaTag}</div>` : ''}
          </div>
          ${meaningHtml}
          ${lemmaMeanHtml}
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

    const needAi = info.source === 'miss' && aiAllowed;
    const needFree = info.source === 'miss' && !needAi && freeAllowed && typeof callFreeOnlineTranslate === 'function';
    renderBody(info, needAi ? 'ai' : (needFree ? 'free' : ''));

    if (needAi) {
      const reqId = ++STUDIO.aiReqSeq;
      try {
        const ctxSent = wordEl.closest('.rs-sentence, p, .cet-q-stem, .cet-dir')?.textContent?.trim()?.slice(0, 260) || '';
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
        renderBody(enriched, '');
      } catch {
        if (reqId === STUDIO.aiReqSeq && !pop.hidden) renderBody(info, '');
      }
    } else if (needFree) {
      const reqId = ++STUDIO.aiReqSeq;
      try {
        const out = await callFreeOnlineTranslate(info.word, 'word', 'en', 'zh-CN');
        if (reqId !== STUDIO.aiReqSeq || pop.hidden) return;
        if (out && out.ok && out.translation) {
          const enriched = {
            ...info,
            ph: out.phonetic || '',
            pos: '',
            meaning: out.translation,
            engine: out.engine || '免费在线',
            source: 'free_online',
          };
          STUDIO.aiWordCache.set(info.word.toLowerCase(), enriched);
          renderBody(enriched, '');
        } else {
          renderBody(info, '');
        }
      } catch {
        if (reqId === STUDIO.aiReqSeq && !pop.hidden) renderBody(info, '');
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

    document.body.classList.remove('rs-phrase-dragging');
    closeReadingPopover();
    const pop = ensurePopover();
    const hasBoundAi = typeof activeModel !== 'undefined' && !!activeModel && typeof personalModel === 'function';
    const hasAi = typeof isAiTranslateEnabled === 'function' ? isAiTranslateEnabled() : hasBoundAi;
    const allowFree = !hasAi && (typeof isFreeOnlineTranslateEnabled === 'function' ? isFreeOnlineTranslateEnabled() : true) && typeof callFreeOnlineTranslate === 'function';
    const matchedSents = matchPaperTranslations(cleanText);
    const keyVocab = extractKeyVocabFromSelection(cleanText);
    const offlineGrammar = analyzeOfflineGrammar(cleanText);
    const submitted = Boolean(typeof activeReadingPaper !== 'undefined' && activeReadingPaper?.submitted);
    const hasBlankToken = /_{2,}\s*\d+\s*_{2,}/.test(cleanText);
    const modeTag = hasAi ? 'ai' : (allowFree ? 'free' : 'off');
    const cacheKey = `${modeTag}:${submitted ? 'sub' : 'nosub'}:${cleanText.toLowerCase()}`;
    const cachedAi = STUDIO.aiSentCache.get(cacheKey);
    const speakText = cleanText.replace(/_{2,}\s*\d+\s*_{2,}/g, ' blank ').slice(0, 220).replace(/'/g, "\\'");

    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    const willFetchOnline = isOnline && (hasAi || allowFree);
    const renderSentPop = (aiRes, aiLoading) => {
      const isPartialOffline = matchedSents.length === 1 && matchedSents[0].ratioSent < 0.72;
      let transHtml = '';
      if (aiRes?.translation || (Array.isArray(aiRes?.pairs) && aiRes.pairs.length)) {
        const aiPairs = Array.isArray(aiRes.pairs)
          ? aiRes.pairs.filter(x => x && x.cn).map(x => ({ cn: String(x.cn).trim(), en: String(x.en || '').trim() }))
          : [];
        const showPairEn = aiPairs.length >= 2;
        const enginePill = aiRes._freeEngine
          ? `<span class="rs-free-tag">${esc(aiRes._freeEngine)}</span>`
          : `<span class="rs-ai-tag">AI 极速</span>`;
        transHtml = `
          <div class="rs-pop-trans">
            <div class="rs-pop-sec-lbl">
              <span>${aiRes._freeEngine ? '🌐' : '✨'} ${isPartialOffline ? '所划片段精准翻译' : `精准语境翻译${aiPairs.length > 1 ? `（共 ${aiPairs.length} 句）` : ''}`}</span>
              <span>${!submitted && hasBlankToken ? '<span class="rs-spoiler-tag">🛡️ 防剧透</span> ' : ''}${enginePill}</span>
            </div>
            ${aiPairs.length >= 2
              ? aiPairs.map(pr => `
                  <div class="rs-pop-sent-item">
                    <div class="rs-pop-trans-txt">${esc(pr.cn)}</div>
                    ${showPairEn && pr.en ? `<div class="rs-pop-trans-en">${esc(pr.en)}</div>` : ''}
                  </div>`).join('')
              : `<div class="rs-pop-trans-txt">${esc(aiRes.translation || aiPairs[0]?.cn || '')}</div>`}
          </div>`;
      } else if (aiLoading) {
        transHtml = `<div class="rs-pop-loading">${hasAi ? '✨ AI 正在精译所选语句，请稍候…' : '🌐 正在翻译所选语句，请稍候…'}</div>`;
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

      const footTipHtml = hasBoundAi
        ? `<div class="rs-pop-foot-tip">${hasAi ? '✨ 当前走 AI 精译 · ' : '💰 已省流关闭 AI 翻译 · '}<button type="button" class="rs-inline-link" onclick="toggleUseAiTranslate(${!hasAi});closeReadingPopover()">${hasAi ? '切为免费在线/离线省额度' : '切回 AI 语境精译'}</button></div>`
        : (!allowFree
          ? `<div class="rs-pop-foot-tip">💡 100% 纯离线拆解 · <button type="button" class="rs-inline-link" onclick="toggleFreeOnlineTranslate(true);closeReadingPopover()">开启免 Key 免费在线翻译</button> 或 <button type="button" class="rs-inline-link" onclick="closeReadingPopover();openAISetup()">绑定 AI Key</button></div>`
          : `<div class="rs-pop-foot-tip">🌐 免 Key 免费在线翻译 + 离线词典 · <button type="button" class="rs-inline-link" onclick="closeReadingPopover();openAISetup()">绑定 AI Key</button> 解锁深度语法精讲</div>`);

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
          ${footTipHtml}
        </div>`;

      positionPopoverNearRect(lastRect, firstRect);
    };

    if (cachedAi) {
      renderSentPop(cachedAi, false);
      return;
    }

    // Paint the popover IMMEDIATELY before starting any async network request (prevents HarmonyOS/Android delayed paint!)
    // When online with AI or free translate enabled, show calm "正在翻译…" instead of flashing local text first;
    // only fall back to local dictionary/sentence match when offline or request fails.
    renderSentPop(null, willFetchOnline);

    if (willFetchOnline) {
      const reqId = ++STUDIO.aiReqSeq;
      requestAnimationFrame(() => setTimeout(async () => {
        if (reqId !== STUDIO.aiReqSeq || pop.hidden) return;
        if (hasAi) {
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
        } else if (allowFree) {
          try {
            const safeText = (!submitted && hasBlankToken) ? cleanText.replace(/_{2,}\s*\d+\s*_{2,}/g, ' [___] ') : cleanText;
            const out = await callFreeOnlineTranslate(safeText, 'phrase', 'en', 'zh-CN');
            if (reqId !== STUDIO.aiReqSeq || pop.hidden) return;
            if (out && out.ok && out.translation) {
              const packed = {
                translation: out.translation.replace(/\[\s*_{2,}\s*\]/g, '【___】'),
                _freeEngine: out.engine || '免费在线翻译',
              };
              STUDIO.aiSentCache.set(cacheKey, packed);
              renderSentPop(packed, false);
            } else {
              renderSentPop(null, false);
            }
          } catch {
            if (reqId === STUDIO.aiReqSeq && !pop.hidden) renderSentPop(null, false);
          }
        }
      }, 0));
    }
  }

  function selectedEnglishText(range) {
    // Range.toString includes hidden translations between adjacent sentences.
    const fragment = range.cloneContents();
    fragment.querySelectorAll('.rs-xray-cn, .rs-xray-opt-cn').forEach(node => node.remove());
    return fragment.textContent.replace(/\s+/g, ' ').trim();
  }

  function handleReadingSelectionCheck() {
    if (STUDIO.tool !== 'select') return;
    const paperEl = document.querySelector('#stage .cet-paper');
    if (!paperEl) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const endEl = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement;
    // Must start inside selectable reading text (passage / directions / question stem) so accidental page-wide drags never trigger!
    const validStart = startEl?.closest?.('.cet-passage, .cet-dir, .cet-q-stem');
    const validEnd = endEl?.closest?.('.cet-passage, .cet-dir, .cet-q-stem');
    if (!validStart || !paperEl.contains(validStart)) return;
    if (!validEnd || !paperEl.contains(validEnd)) return;
    const txt = selectedEnglishText(range);
    if (txt.length < 3) return;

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

  /* -------------------- 7. DIRECT ON-PAPER INK (BLOCK-ANCHORED) & LEFT SCRATCHPAD CANVASES -------------------- */
  const PAPER_INK_ANCHOR_SEL = '.cet-hdr, .cet-sec-title, .cet-dir, .cet-passage > p, .cet-bank, .cet-q-stem, .cet-opt, .cet-match-opts, .cet-trans-en, .cet-trans-input, .cet-write-title, .cet-write-prompt, .cet-write-input, .cet-score-banner';

  function assignPaperInkAnchors(paper) {
    if (!paper) return;
    // Use semantic, position-independent IDs so inserting .cet-score-banner on submit NEVER shifts existing ink anchors!
    const hdr = paper.querySelector('.cet-hdr');
    if (hdr) hdr.dataset.inkAnchor = 'hdr';
    const score = paper.querySelector('.cet-score-banner');
    if (score) score.dataset.inkAnchor = 'score';
    paper.querySelectorAll('.cet-sec-title').forEach((el, i) => {
      el.dataset.inkAnchor = 'sec_' + (el.dataset.rsSecAnchor || i);
    });
    paper.querySelectorAll('.cet-dir').forEach((el, i) => { el.dataset.inkAnchor = 'dir_' + i; });
    paper.querySelectorAll('.cet-bank').forEach((el, i) => { el.dataset.inkAnchor = 'bank_' + i; });
    paper.querySelectorAll('.cet-passage > p').forEach((el, i) => { el.dataset.inkAnchor = 'para_' + i; });
    paper.querySelectorAll('.cet-q-block').forEach((blk, bi) => {
      const tag = `${blk.dataset.sec || 'Q'}_${blk.dataset.qnum || bi}`;
      const stem = blk.querySelector('.cet-q-stem');
      if (stem) stem.dataset.inkAnchor = 'stem_' + tag;
      blk.querySelectorAll('.cet-opt').forEach((o, oi) => { o.dataset.inkAnchor = `opt_${tag}_${oi}`; });
      const mo = blk.querySelector('.cet-match-opts');
      if (mo) mo.dataset.inkAnchor = 'mopt_' + tag;
      const te = blk.querySelector('.cet-trans-en');
      if (te) te.dataset.inkAnchor = 'ten_' + tag;
      const ti = blk.querySelector('.cet-trans-input');
      if (ti) ti.dataset.inkAnchor = 'tin_' + tag;
    });
    const wc = paper.querySelector('.cet-write-card');
    if (wc) {
      const wt = wc.querySelector('.cet-write-title'); if (wt) wt.dataset.inkAnchor = 'w_title';
      const wp = wc.querySelector('.cet-write-prompt'); if (wp) wp.dataset.inkAnchor = 'w_prompt';
      const wi = wc.querySelector('.cet-write-input'); if (wi) wi.dataset.inkAnchor = 'w_input';
    }
  }

  function getPaperAnchorMap(paper, zoom = 1) {
    const map = new Map();
    if (!paper) return map;
    const pr = paper.getBoundingClientRect();
    const nodes = new Map();
    paper.querySelectorAll('[data-ink-anchor]').forEach(el => nodes.set(el.dataset.inkAnchor, el));
    // Measure only anchors that have ink. An English word can move in both
    // directions when the parallel translation or the side panel reflows text.
    const words = new Map();
    for (const { anchorId } of STUDIO.paperStrokes) {
      if (!anchorId || map.has(anchorId)) continue;
      const [block, index] = anchorId.split(':');
      let el = nodes.get(block);
      if (!el) continue;
      if (index !== undefined) {
        if (!words.has(block)) words.set(block, el.querySelectorAll('.rs-w, .cet-blank'));
        el = words.get(block)[index] || el;
      }
      const r = el.getBoundingClientRect();
      map.set(anchorId, { left: (r.left - pr.left) / zoom, top: (r.top - pr.top) / zoom });
    }
    return map;
  }

  function findPaperInkAnchor(paper, clientX, clientY, scale) {
    if (!paper) return null;
    if (!paper.querySelector('[data-ink-anchor]')) assignPaperInkAnchors(paper);
    const pr = paper.getBoundingClientRect();
    const nodes = paper.querySelectorAll('[data-ink-anchor]');
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const r = el.getBoundingClientRect();
      if (r.height <= 0) continue;
      if (clientY >= r.top - 4 && clientY <= r.bottom + 4) {
        best = el;
        bestDist = 0;
        break;
      }
      const d = clientY < r.top ? (r.top - clientY) : (clientY - r.bottom);
      if (d < bestDist) {
        bestDist = d;
        best = el;
      }
    }
    if (!best) return null;
    const sc = scale > 0 ? scale : 1;
    const id = best.dataset.inkAnchor;
    if (id.startsWith('para_')) {
      const words = best.querySelectorAll('.rs-w, .cet-blank');
      let nearest = null, distance = 20 * STUDIO.paperZoom;
      for (let i = 0; i < words.length; i++) {
        const r = words[i].getBoundingClientRect();
        const dx = Math.max(0, r.left - clientX, clientX - r.right);
        const dy = Math.max(0, r.top - clientY, clientY - r.bottom);
        if (dx + dy >= distance) continue;
        nearest = { id: id + ':' + i, baseLeft: (r.left - pr.left) / sc, baseTop: (r.top - pr.top) / sc };
        distance = dx + dy;
        if (!distance) break;
      }
      if (nearest) return nearest;
    }
    return { id, baseTop: (best.getBoundingClientRect().top - pr.top) / sc };
  }

  function paperStrokeOffset(stroke, scale, anchors) {
    const live = anchors?.get(stroke.anchorId);
    return {
      dx: live && Number.isFinite(stroke.anchorBaseLeft) ? live.left - stroke.anchorBaseLeft * scale : 0,
      dy: live && Number.isFinite(stroke.anchorBaseTop) ? live.top - stroke.anchorBaseTop * scale : 0,
    };
  }

  function drawSmoothStroke(ctx, s, scale, ox = 0, oy = 0, dy = 0) {
    if (!s || !s.pts || s.pts.length < 1) return;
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
    const pts = s.pts;
    const n = pts.length;
    ctx.beginPath();
    const x0 = ox + pts[0].x * scale;
    const y0 = oy + pts[0].y * scale + dy;
    ctx.moveTo(x0, y0);
    if (n === 1) {
      ctx.lineTo(x0 + 0.1, y0 + 0.1);
    } else if (n === 2) {
      ctx.lineTo(ox + pts[1].x * scale, oy + pts[1].y * scale + dy);
    } else {
      let prevX = x0, prevY = y0;
      for (let i = 1; i < n - 1; i++) {
        const cx = ox + pts[i].x * scale;
        const cy = oy + pts[i].y * scale + dy;
        const nx = ox + pts[i + 1].x * scale;
        const ny = oy + pts[i + 1].y * scale + dy;
        const mx = (cx + nx) * 0.5;
        const my = (cy + ny) * 0.5;
        if (i === 1) {
          ctx.lineTo((prevX + cx) * 0.5, (prevY + cy) * 0.5);
        }
        ctx.quadraticCurveTo(cx, cy, mx, my);
        prevX = cx; prevY = cy;
      }
      ctx.lineTo(ox + pts[n - 1].x * scale, oy + pts[n - 1].y * scale + dy);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawStrokeList(ctx, strokes, scale, anchors = null, ox = 0, oy = 0, clipH = 0, writeBox = null) {
    for (const s of strokes) {
      if (s.wPts && s.wPts.length >= 1 && writeBox) {
        const mappedPts = s.wPts.map(p => ({
          x: writeBox.left + p.nx * writeBox.width,
          y: writeBox.top + (6 + p.row * 36) * STUDIO.paperZoom,
        }));
        if (clipH > 0) {
          let minY = Infinity, maxY = -Infinity;
          for (let i = 0; i < mappedPts.length; i++) {
            const yy = mappedPts[i].y;
            if (yy < minY) minY = yy;
            if (yy > maxY) maxY = yy;
          }
          if (maxY < -48 || minY > clipH + 48) continue;
        }
        drawSmoothStroke(ctx, { ...s, width: s.width * scale, pts: mappedPts }, 1, 0, 0, 0);
        continue;
      }
      if (!s.pts || s.pts.length < 1) continue;
      const { dx, dy } = paperStrokeOffset(s, scale, anchors);
      if (clipH > 0) {
        let minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < s.pts.length; i++) {
          const yy = oy + s.pts[i].y * scale + dy;
          if (yy < minY) minY = yy;
          if (yy > maxY) maxY = yy;
        }
        if (maxY < -48 || minY > clipH + 48) continue;
      }
      drawSmoothStroke(ctx, s, scale, ox + dx, oy, dy);
    }
  }

  function ensurePaperInkCanvases() {
    let committed = document.getElementById('rsPaperInkCanvas');
    if (!committed) {
      committed = document.createElement('canvas');
      committed.id = 'rsPaperInkCanvas';
      committed.className = 'rs-paper-ink-canvas';
      committed.hidden = true;
      document.body.appendChild(committed);
    }
    let live = document.getElementById('rsPaperLiveCanvas');
    if (!live) {
      live = document.createElement('canvas');
      live.id = 'rsPaperLiveCanvas';
      live.className = 'rs-paper-ink-canvas rs-live-layer';
      live.hidden = true;
      document.body.appendChild(live);
    }
    return { committed, live };
  }

  function hidePaperInkLayers() {
    const c = document.getElementById('rsPaperInkCanvas');
    const l = document.getElementById('rsPaperLiveCanvas');
    if (c) c.hidden = true;
    if (l) { l.hidden = true; l.classList.remove('drawing'); }
  }

  function syncPaperViewportCanvases(paper) {
    const sc = document.querySelector('.stage-scroll');
    if (!sc || !paper) return null;
    const { committed, live } = ensurePaperInkCanvases();
    const wzOpen = Boolean(document.getElementById('rsWriteZoomOverlay') && !document.getElementById('rsWriteZoomOverlay').hidden);
    if (wzOpen) {
      hidePaperInkLayers();
      return null;
    }
    const sr = sc.getBoundingClientRect();
    const tb = document.getElementById('rsToolbar');
    const tbBottom = (tb && !tb.hidden) ? Math.max(0, Math.round(tb.getBoundingClientRect().bottom)) : 0;
    // Clamp strictly to visible viewport so portrait/mobile (where window scrolls instead of .stage-scroll)
    // NEVER allocates a 5000-8000px giant canvas!
    const vLeft = Math.max(0, Math.round(sr.left));
    const vTop = Math.max(tbBottom, Math.round(sr.top));
    const vRight = Math.min(window.innerWidth, Math.round(sr.right));
    const vBottom = Math.min(window.innerHeight, Math.round(sr.bottom));
    const w = Math.max(1, vRight - vLeft);
    const h = Math.max(1, vBottom - vTop);
    const vr = { left: vLeft, top: vTop, right: vRight, bottom: vBottom, width: w, height: h };
    if (STUDIO.fs) {
      // Use the free margin on the outer edge. Never extend the wide hit zone over the text.
      const r = paper.getBoundingClientRect();
      for (const rail of [STUDIO.railLeftEl, STUDIO.railRightEl]) {
        if (!rail) continue;
        const gap = rail === STUDIO.railLeftEl ? r.left : window.innerWidth - r.right;
        rail.style.width = Math.max(36, Math.min(96, Math.floor(gap) + 10)) + 'px';
        rail.style.top = vTop + 'px';
        rail.style.bottom = STUDIO.draftOpen && isPortraitDrawerMode() ? '40vh' : '0px';
      }
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    for (const cvs of [committed, live]) {
      cvs.hidden = false;
      cvs.style.left = vLeft + 'px';
      cvs.style.top = vTop + 'px';
      cvs.style.width = w + 'px';
      cvs.style.height = h + 'px';
      if (cvs.width !== cw || cvs.height !== ch) {
        cvs.width = cw;
        cvs.height = ch;
      }
    }
    live.classList.toggle('drawing', STUDIO.fs && STUDIO.tool !== 'select');
    return { committed, live, vr, w, h, dpr };
  }

  function computeWritingGutterData(rows, surfaceWidthPx, lineHeightPx) {
    const rCount = Math.max(1, Number(rows) || 10);
    const w = Math.max(150, Number(surfaceWidthPx) || 640);
    const lh = Math.max(28, Number(lineHeightPx) || 36);
    const usableW = Math.max(120, w - (lh >= 44 ? 36 : 28));
    // Average handwritten/typed English word + space scales proportionally with line height (~1.14 * lineHeight)
    const wordsPerRow = Math.max(5, Math.min(26, Math.round(usableW / (lh * 1.14))));
    const milestones = [60, 120, 150, 180, 220, 260, 300];
    const rowMap = new Map();
    for (const m of milestones) {
      const r = Math.max(1, Math.round(m / wordsPerRow));
      if (r <= rCount && !rowMap.has(r)) rowMap.set(r, `~${m}词`);
    }
    return { wordsPerRow, rowMap };
  }

  function buildWritingGutterHtml(rows, surfaceWidthPx, lineHeightPx, rowClass) {
    const rCount = Math.max(1, Number(rows) || 10);
    const { wordsPerRow, rowMap } = computeWritingGutterData(rCount, surfaceWidthPx, lineHeightPx);
    const html = Array.from({ length: rCount }, (_, idx) => {
      const i = idx + 1;
      const ms = rowMap.get(i);
      return `<div class="${rowClass}${ms ? ' milestone' : ''}"${ms ? ` title="按当前纸宽约 ${wordsPerRow} 词/行估算"` : ''}>${ms || i}</div>`;
    }).join('');
    return { html, wordsPerRow };
  }

  function countEssayWords(txt) {
    const m = String(txt || '').trim().match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
    return m ? m.length : 0;
  }

  function syncMainWritingGutter(paper) {
    const root = paper || document.querySelector('#stage .cet-paper');
    if (!root) return;
    const wiEl = root.querySelector('.cet-write-input');
    const gutterEl = root.querySelector('.cet-write-card .rs-lined-gutter');
    if (!wiEl || !gutterEl) return;
    const sw = wiEl.clientWidth || wiEl.getBoundingClientRect().width;
    if (!sw) return;
    const rows = gutterEl.children.length || (Number(typeof activeReadingPaper !== 'undefined' ? activeReadingPaper?._rows?.write : 10) || 10);
    const { html, wordsPerRow } = buildWritingGutterHtml(rows, sw, 36, 'rs-lined-grow');
    const key = `${rows}:${Math.round(sw / 8)}:${wordsPerRow}`;
    if (gutterEl.dataset.rulerKey !== key) {
      gutterEl.dataset.rulerKey = key;
      gutterEl.innerHTML = html;
    }
    const metaEl = root.querySelector('.cet-write-card .rs-write-foot-meta');
    if (metaEl) {
      const isKb = typeof getWritingPaperLineMode === 'function' && getWritingPaperLineMode() === 'keyboard';
      const wc = isKb ? countEssayWords(typeof activeReadingPaper !== 'undefined' ? activeReadingPaper?.writingAnswer : '') : 0;
      metaEl.textContent = isKb
        ? `📝 作文答题卡 · ${rows} 行（约 ${wordsPerRow} 词/行 · 已写 ${wc} 词）`
        : `📝 作文答题卡 · ${rows} 行（约 ${wordsPerRow} 词/行 · 纯手写横线纸）`;
    }
  }

  function syncLinedPaperPlaceholders(paper) {
    const root = paper || document.querySelector('#stage .cet-paper');
    if (root) {
      root.querySelectorAll('.rs-lined-sheet .rs-lined-ph').forEach(ph => {
        const anc = ph.closest('[data-ink-anchor]')?.dataset?.inkAnchor;
        const hasInk = Boolean(anc && STUDIO.paperStrokes.some(s => s.tool !== 'eraser' && s.anchorId === anc));
        ph.hidden = hasInk;
      });
    }
    const wzPh = document.querySelector('#rsWzSurface .rs-lined-ph');
    if (wzPh) {
      wzPh.hidden = STUDIO.paperStrokes.some(s => s.tool !== 'eraser' && isStrokeInsideWriting(s));
    }
  }

  function paperInkScale(width) {
    // A first stroke at 2× must use the same stored coordinates as one at 1×.
    if (!STUDIO.paperBaseW) STUDIO.paperBaseW = Math.max(1, width / STUDIO.paperZoom);
    return width / STUDIO.paperBaseW;
  }

  function redrawPaperCanvas() {
    if (STUDIO.animatingLayout) return;
    const paper = document.querySelector('#stage .cet-paper:not(.pe-paper)');
    if (!paper) { hidePaperInkLayers(); return; }
    if (!paper.querySelector('[data-ink-anchor]')) assignPaperInkAnchors(paper);
    syncMainWritingGutter(paper);
    syncLinedPaperPlaceholders(paper);
    const vp = syncPaperViewportCanvases(paper);
    if (!vp) return;
    const { committed, vr, w, h, dpr } = vp;
    const ctx = committed.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!STUDIO.paperStrokes.length) return;
    const pr = paper.getBoundingClientRect();
    const scale = paperInkScale(pr.width);
    const ox = pr.left - vr.left;
    const oy = pr.top - vr.top;
    const anchors = getPaperAnchorMap(paper);
    const wiEl = paper.querySelector('.cet-write-input');
    const wr = wiEl ? wiEl.getBoundingClientRect() : null;
    const writeBox = (wr && wr.width > 20)
      ? { left: wr.left - vr.left, top: wr.top - vr.top, width: wr.width }
      : null;
    drawStrokeList(ctx, STUDIO.paperStrokes, scale, anchors, ox, oy, h, writeBox);
  }

  function paperScrollTarget(sc = document.querySelector('.stage-scroll')) {
    return (sc && sc.scrollHeight > sc.clientHeight + 2) ? sc : (document.scrollingElement || document.documentElement);
  }

  // Only the stage containing the exam scales. The viewport canvases stay at screen
  // resolution and use the paper's transformed bounding rect for all ink coordinates.
  function syncPaperZoomLayout(stage) {
    const sc = stage.parentElement;
    const z = STUDIO.paperZoom;
    sc.classList.toggle('rs-paper-zoomed', z > 1);
    if (z === 1) {
      stage.style.removeProperty('--rs-paper-zoom');
      stage.style.removeProperty('--rs-paper-extra-height');
      stage.style.removeProperty('--rs-paper-end-space');
      sc.scrollLeft = 0;
      return;
    }
    // Reserve both margins on wide screens so even a small pinch stays centered.
    const sideSpace = Math.max(20, (sc.clientWidth - stage.offsetWidth) / 2);
    const extraHeight = Math.ceil(stage.offsetHeight * (z - 1));
    stage.style.setProperty('--rs-paper-zoom', z);
    stage.style.setProperty('--rs-paper-extra-height', extraHeight + 'px');
    stage.style.setProperty('--rs-paper-end-space', sideSpace / z + 'px');
  }

  function resetPaperZoom() {
    if (STUDIO.paperZoom === 1) return;
    STUDIO.paperZoom = 1;
    syncPaperZoomLayout(document.getElementById('stage'));
  }

  let _paperScrollRaf = 0;
  function schedulePaperScrollRedraw() {
    if (!document.querySelector('#stage .cet-paper:not(.pe-paper)')) return;
    if (_paperScrollRaf) return;
    _paperScrollRaf = requestAnimationFrame(() => {
      _paperScrollRaf = 0;
      redrawPaperCanvas();
    });
  }
  function bindPaperViewportScrollSync() {
    const sc = document.querySelector('.stage-scroll');
    if (sc && sc.dataset.rsInkScrollBound !== '1') {
      sc.dataset.rsInkScrollBound = '1';
      sc.addEventListener('scroll', schedulePaperScrollRedraw, { passive: true });
    }
    if (!window.__rsWinInkScrollBound) {
      window.__rsWinInkScrollBound = true;
      window.addEventListener('scroll', schedulePaperScrollRedraw, { passive: true });
    }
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
        if (activeStroke) {
          endInkPointer(activePointerId);
          STUDIO.draftStrokes.pop();
          activeStroke = null;
          activePointerId = null;
        }
        startPan(isTouch ? touchSummary() : localPt(e));
        return;
      }
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const activePenColor = STUDIO.tool === 'grade-pen' ? STUDIO.gradePenColor : STUDIO.answerPenColor;
      const activePenWidth = STUDIO.tool === 'grade-pen' ? STUDIO.gradePenWidth : STUDIO.answerPenWidth;
      const cfg = STUDIO.draftTool === 'eraser'
        ? { tool: 'eraser', color: '#000', width: 20 / STUDIO.draftView.z, alpha: 1 }
        : { tool: 'pen', color: activePenColor || '#1D4ED8', width: (activePenWidth || 2.3) / Math.sqrt(STUDIO.draftView.z), alpha: 0.96 };
      if (activePointerId !== null) {
        if (e.pointerType !== 'pen') return;
        endInkPointer(activePointerId);
        STUDIO.draftStrokes.pop();
      }
      activePointerId = e.pointerId;
      beginInkPointer(activePointerId);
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
      const _ce = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
      const evs = (_ce && _ce.length > 0) ? _ce : [e];
      let added = false;
      for (let i = 0; i < evs.length; i++) {
        const pt = worldPt(evs[i]);
        const last = activeStroke.pts[activeStroke.pts.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) < 0.8 / STUDIO.draftView.z) continue;
        activeStroke.pts.push(pt);
        added = true;
      }
      if (added) redrawDraftCanvas();
    });

    const end = (e) => {
      if (activeStroke && (!e || e.pointerId === activePointerId)) {
        endInkPointer(activePointerId);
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
    canvas.addEventListener('lostpointercapture', end);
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
    if (tool === 'highlighter') return { tool: 'hl', color: STUDIO.highlighterColor || '#FACC15', width: STUDIO.highlighterWidth || 15, alpha: 0.34 };
    if (tool === 'eraser') return { tool: 'eraser', color: '#000', width: 20, alpha: 1 };
    return null;
  }

  function ensureHoldRing() {
    if (!STUDIO.holdRingEl) {
      const el = document.createElement('div');
      el.id = 'rsHoldRing';
      el.className = 'rs-hold-ring';
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
      STUDIO.holdRingEl = el;
    }
    return STUDIO.holdRingEl;
  }

  function showHoldRing(cx, cy) {
    const r = ensureHoldRing();
    r.style.left = Math.round(cx) + 'px';
    r.style.top = Math.round(cy) + 'px';
    r.classList.add('show');
  }

  function hideHoldRing() {
    if (STUDIO.holdRingEl) STUDIO.holdRingEl.classList.remove('show');
  }

  function bindPaperViewportInk(liveCanvas) {
    if (!liveCanvas || liveCanvas.dataset.rsBound === '1') return;
    liveCanvas.dataset.rsBound = '1';

    const LOOKUP_SCOPE_SEL = '.cet-passage, .cet-dir, .cet-q-stem';
    let gestureMode = null; // 'draw' | 'lookup' | 'pending'
    let activeStroke = null;
    let activePointerId = null;
    let activePointerType = '';
    let downClientX = 0, downClientY = 0, downAt = 0, maxMovePx = 0;
    let downInteractiveEl = null;
    let downPaperEl = null;
    let pendingCfg = null;
    let holdTimer = 0;
    let lkToks = [], lkStartIdx = -1, lkCurIdx = -1;
    // Cached geometry per stroke: ZERO getBoundingClientRect() reflow during pointermove!
    let sVpLeft = 0, sVpTop = 0, sVpW = 0, sVpH = 0, sDpr = 1;
    let sPaperLeft = 0, sPaperTop = 0, sScale = 1, sInvScale = 1;
    let sOx = 0, sOy = 0;
    let lastDrawPt = null, lastMidPt = null;
    let pinch = null;

    const hitPaperUnder = (cx, cy) => {
      const prevPe = liveCanvas.style.pointerEvents;
      liveCanvas.style.pointerEvents = 'none';
      const el = document.elementFromPoint(cx, cy);
      liveCanvas.style.pointerEvents = prevPe;
      return el;
    };

    const findWordUnderLive = (paper, cx, cy) => {
      const prevPe = liveCanvas.style.pointerEvents;
      liveCanvas.style.pointerEvents = 'none';
      const tok = findWordTokenAtPoint(paper, cx, cy);
      liveCanvas.style.pointerEvents = prevPe;
      return tok;
    };

    const applyLkRange = (lo, hi) => {
      for (let i = 0; i < lkToks.length; i++) {
        lkToks[i].classList.toggle('rs-w-drag', i >= lo && i <= hi);
      }
    };

    const openLkPopover = (lo, hi) => {
      if (lo < 0 || hi < 0 || lo >= lkToks.length || hi >= lkToks.length) return;
      STUDIO.suppressClickUntil = Date.now() + 340;
      if (lo === hi) {
        const tok = lkToks[lo];
        clearDragWordHighlights();
        if (tok?.dataset?.w) showWordPopover(tok, tok.dataset.w);
        return;
      }
      const range = document.createRange();
      range.setStartBefore(lkToks[lo]);
      range.setEndAfter(lkToks[hi]);
      const txt = selectedEnglishText(range);
      const rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1);
      if (txt.length >= 2 && rects.length) {
        showSelectionTranslationPopover(txt, rects).then(() => {
          if (STUDIO.popoverEl && !STUDIO.popoverEl.hidden) {
            for (let i = lo; i <= hi; i++) lkToks[i]?.classList.add('rs-w-drag');
          }
        });
      } else {
        clearDragWordHighlights();
      }
    };

    const drawIncrementalBezier = (ctx, vx, vy, cfg) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (cfg.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = (cfg.width || 20) * sScale;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = cfg.alpha ?? 1;
        ctx.strokeStyle = cfg.color || '#1D4ED8';
        ctx.lineWidth = (cfg.width || 2.2) * sScale;
      }
      ctx.beginPath();
      if (!lastDrawPt) {
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + 0.1, vy + 0.1);
        lastDrawPt = { x: vx, y: vy };
        lastMidPt = { x: vx, y: vy };
      } else {
        const midX = (lastDrawPt.x + vx) * 0.5;
        const midY = (lastDrawPt.y + vy) * 0.5;
        ctx.moveTo(lastMidPt.x, lastMidPt.y);
        ctx.quadraticCurveTo(lastDrawPt.x, lastDrawPt.y, midX, midY);
        lastDrawPt = { x: vx, y: vy };
        lastMidPt = { x: midX, y: midY };
      }
      ctx.stroke();
      ctx.restore();
    };

    const beginDrawingAt = (paper, cfg, startX, startY) => {
      gestureMode = 'draw';
      const pt = { x: (startX - sPaperLeft) * sInvScale, y: (startY - sPaperTop) * sInvScale };
      const anc = findPaperInkAnchor(paper, startX, startY, sScale);
      let wPts = null;
      if (anc?.id === 'w_input') {
        const wiEl = paper.querySelector('.cet-write-input');
        const wr = wiEl ? wiEl.getBoundingClientRect() : null;
        if (wr && wr.width > 20) {
          wPts = [{
            nx: Math.max(0.002, Math.min(0.998, (startX - wr.left) / wr.width)),
            row: ((startY - wr.top) / STUDIO.paperZoom - 6) / 36,
          }];
        }
      }
      activeStroke = {
        ...cfg,
        pts: [pt],
        ...(wPts ? { wPts } : {}),
        anchorId: anc ? anc.id : null,
        anchorBaseLeft: anc?.baseLeft,
        anchorBaseTop: anc ? anc.baseTop : null,
      };
      STUDIO.paperStrokes.push(activeStroke);
      syncLinedPaperPlaceholders(paper);
      lastDrawPt = null;
      lastMidPt = null;

      const vx = startX - sVpLeft;
      const vy = startY - sVpTop;
      const committed = document.getElementById('rsPaperInkCanvas');
      if (cfg.tool === 'eraser' && committed) {
        const cCtx = committed.getContext('2d');
        cCtx.setTransform(sDpr, 0, 0, sDpr, 0, 0);
        drawIncrementalBezier(cCtx, vx, vy, cfg);
      } else if (cfg.tool === 'hl') {
        const lCtx = liveCanvas.getContext('2d');
        lCtx.setTransform(sDpr, 0, 0, sDpr, 0, 0);
        lCtx.clearRect(0, 0, sVpW, sVpH);
        drawSmoothStroke(lCtx, activeStroke, sScale, sOx, sOy, 0);
      } else {
        const lCtx = liveCanvas.getContext('2d');
        lCtx.setTransform(sDpr, 0, 0, sDpr, 0, 0);
        drawIncrementalBezier(lCtx, vx, vy, cfg);
      }
    };

    const abortCurrentGesture = () => {
      clearTimeout(holdTimer);
      holdTimer = 0;
      hideHoldRing();
      document.body.classList.remove('rs-phrase-dragging');
      clearDragWordHighlights();
      if (activeStroke && STUDIO.paperStrokes.length && STUDIO.paperStrokes[STUDIO.paperStrokes.length - 1] === activeStroke) {
        STUDIO.paperStrokes.pop();
      }
      endInkPointer(activePointerId);
      gestureMode = null;
      activeStroke = null;
      activePointerId = null;
      activePointerType = '';
      pendingCfg = null;
      downPaperEl = null;
      lastDrawPt = null;
      lastMidPt = null;
      const lCtx = liveCanvas.getContext('2d');
      lCtx.setTransform(1, 0, 0, 1, 0, 0);
      lCtx.clearRect(0, 0, liveCanvas.width, liveCanvas.height);
    };

    liveCanvas.addEventListener('contextmenu', (e) => {
      if (STUDIO.tool !== 'select') e.preventDefault();
    });

    // Read mode receives touches on the DOM, drawing mode on the fixed ink layer.
    // Filter by where each finger started so a draft finger or the 译 tab never joins a pinch.
    const scroller = document.querySelector('.stage-scroll');
    const stage = document.getElementById('stage');
    const paperTouches = e => Array.from(e.touches).filter(t =>
      t.target === liveCanvas || scroller.contains(t.target));
    const distance = (a, b) => Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
    const startPinch = e => {
      if (e.touches.length < 2 || pinch || activePointerType === 'pen' || STUDIO.animatingLayout) return;
      const [a, b] = paperTouches(e);
      if (!b || !stage.querySelector('.cet-paper:not(.pe-paper)')) return;
      if (e.cancelable) e.preventDefault();
      abortCurrentGesture();
      closeReadingPopover();
      closeToolSubPopover();
      const rect = stage.getBoundingClientRect();
      pinch = {
        ids: [a.identifier, b.identifier],
        distance: distance(a, b), zoom: STUDIO.paperZoom, scaling: false,
        x: ((a.clientX + b.clientX) / 2 - rect.left) / STUDIO.paperZoom,
        y: ((a.clientY + b.clientY) / 2 - rect.top) / STUDIO.paperZoom,
        scroll: paperScrollTarget(scroller),
      };
      schedulePaperScrollRedraw(); // restore any ink touched by the first finger's eraser
    };
    const movePinch = e => {
      if (!pinch) return;
      if (e.cancelable) e.preventDefault();
      const touches = paperTouches(e);
      const [a, b] = pinch.ids.map(id => touches.find(t => t.identifier === id));
      if (!a || !b) return;
      const d = distance(a, b);
      // Swiping with parallel fingers should scroll without magnifying small changes in spacing.
      if (Math.abs(d - pinch.distance) > 6) pinch.scaling = true;
      const z = pinch.scaling ? Math.min(4, Math.max(1, pinch.zoom * d / pinch.distance)) : pinch.zoom;
      if (z !== STUDIO.paperZoom) {
        STUDIO.paperZoom = z;
        syncPaperZoomLayout(stage);
      }
      // Keep the same point on the paper under the moving midpoint, even at scroll limits.
      const rect = stage.getBoundingClientRect();
      scroller.scrollLeft += rect.left + pinch.x * z - (a.clientX + b.clientX) / 2;
      pinch.scroll.scrollTop += rect.top + pinch.y * z - (a.clientY + b.clientY) / 2;
      schedulePaperScrollRedraw();
    };
    const endPinch = e => {
      if (!pinch || !Array.from(e.changedTouches).some(t => pinch.ids.includes(t.identifier))) return;
      pinch = null;
      STUDIO.suppressClickUntil = Date.now() + 250;
    };
    for (const el of [scroller, liveCanvas]) {
      el.addEventListener('touchstart', startPinch, { passive: false });
      el.addEventListener('touchmove', movePinch, { passive: false });
      el.addEventListener('touchend', endPinch);
      el.addEventListener('touchcancel', endPinch);
    }

    liveCanvas.addEventListener('touchstart', (e) => {
      if (STUDIO.tool === 'select') return;
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    liveCanvas.addEventListener('wheel', (e) => {
      paperScrollTarget(scroller).scrollTop += e.deltaY;
      if (e.deltaX) scroller.scrollLeft += e.deltaX;
    }, { passive: true });

    liveCanvas.addEventListener('pointerdown', (e) => {
      const isRightClick = e.pointerType === 'mouse' && e.button === 2;
      if (e.pointerType === 'mouse' && e.button !== 0 && !isRightClick) return;
      if (STUDIO.tool === 'select') return;
      const cfg = getPaperToolConfig(STUDIO.tool);
      if (!cfg) return;

      const paper = document.querySelector('#stage .cet-paper:not(.pe-paper)');
      if (!paper || pinch) return;

      if (activePointerId !== null) {
        if (e.pointerType === 'pen' && activePointerType !== 'pen') {
          abortCurrentGesture();
        } else {
          return;
        }
      }

      e.preventDefault();
      e.stopPropagation();
      closeReadingPopover();
      closeToolSubPopover();

      const vp = syncPaperViewportCanvases(paper);
      if (!vp) return;
      const pr = paper.getBoundingClientRect();
      sVpLeft = vp.vr.left; sVpTop = vp.vr.top; sVpW = vp.w; sVpH = vp.h; sDpr = vp.dpr;
      sPaperLeft = pr.left; sPaperTop = pr.top;
      sScale = paperInkScale(pr.width);
      sInvScale = sScale > 0 ? (1 / sScale) : 1;
      sOx = sPaperLeft - sVpLeft;
      sOy = sPaperTop - sVpTop;

      downClientX = e.clientX;
      downClientY = e.clientY;
      downAt = Date.now();
      maxMovePx = 0;
      downInteractiveEl = null;
      downPaperEl = paper;
      pendingCfg = cfg;

      const under = hitPaperUnder(e.clientX, e.clientY);
      downInteractiveEl = under?.closest?.('.cet-blank, .cet-bank-item, .cet-opt, .cet-match-btn, textarea.cet-trans-input, textarea.cet-write-input, .cet-paper button') || null;
      const blankEl = under?.closest?.('.cet-blank');
      if (blankEl && e.pointerType !== 'touch' && typeof activeReadingPaper !== 'undefined' && activeReadingPaper && !activeReadingPaper.submitted) {
        const qn = Number(blankEl.dataset.qnum);
        const idx = (activeReadingPaper.secAItems || []).findIndex(b => b.qnum === qn);
        if (idx >= 0 && typeof activeBlankIdx !== 'undefined' && activeBlankIdx !== idx) {
          activeBlankIdx = idx;
          paper.querySelectorAll('.cet-blank.active').forEach(b => b.classList.remove('active'));
          blankEl.classList.add('active');
        }
      }

      activePointerId = e.pointerId;
      activePointerType = e.pointerType || '';
      beginInkPointer(e.pointerId);
      try { liveCanvas.setPointerCapture(e.pointerId); } catch {}

      // Scheme D (Hybrid A + B): Check if pointer landed on a readable English word in passage/directions/stem
      const canSmartLookup = !downInteractiveEl && cfg.tool !== 'eraser' && Boolean(under?.closest?.(LOOKUP_SCOPE_SEL));
      const directWord = canSmartLookup ? findWordUnderLive(paper, e.clientX, e.clientY) : null;

      if (directWord) {
        lkToks = [...paper.querySelectorAll('.rs-w')];
        lkStartIdx = lkToks.indexOf(directWord);
        lkCurIdx = lkStartIdx;

        // 1) Finger on passage text OR Mouse right-click -> immediate zero-delay word/phrase lookup!
        if (lkStartIdx >= 0 && (e.pointerType === 'touch' || isRightClick)) {
          gestureMode = 'lookup';
          document.body.classList.add('rs-phrase-dragging');
          applyLkRange(lkStartIdx, lkStartIdx);
          return;
        }

        // 2) Stylus or Mouse left-click on a word -> instant draw on >=5.5px move; tap=word gloss; 280ms hold=blue ring phrase lookup!
        if (lkStartIdx >= 0 && !isRightClick) {
          gestureMode = 'pending';
          clearTimeout(holdTimer);
          holdTimer = setTimeout(() => {
            if (gestureMode !== 'pending' || activePointerId !== e.pointerId) return;
            gestureMode = 'lookup';
            document.body.classList.add('rs-phrase-dragging');
            showHoldRing(downClientX, downClientY);
            applyLkRange(lkStartIdx, lkStartIdx);
            if (typeof haptic === 'function') haptic('tap', 'touch');
          }, 280);
          return;
        }
      }

      if (isRightClick) {
        activePointerId = null;
        activePointerType = '';
        endInkPointer(e.pointerId);
        return;
      }

      // 3) Anywhere else (writing paper, translation sheet, blanks, options, margins, eraser) -> 0ms instant drawing!
      beginDrawingAt(paper, cfg, e.clientX, e.clientY);
    });

    liveCanvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointerId || !gestureMode) return;
      e.preventDefault();
      const distFromDown = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
      maxMovePx = Math.max(maxMovePx, distFromDown);

      // Scheme D pending -> if nib moves >= 5.5px before 280ms hold, promote seamlessly to instant drawing from exact down point!
      if (gestureMode === 'pending') {
        if (distFromDown >= 5.5 && downPaperEl && pendingCfg) {
          clearTimeout(holdTimer);
          holdTimer = 0;
          hideHoldRing();
          beginDrawingAt(downPaperEl, pendingCfg, downClientX, downClientY);
          // Fall through immediately to record current move point(s)
        } else {
          return;
        }
      }

      if (gestureMode === 'lookup') {
        if (distFromDown >= 8) hideHoldRing();
        if (downPaperEl && lkStartIdx >= 0) {
          const curTok = findWordUnderLive(downPaperEl, e.clientX, e.clientY);
          if (curTok) {
            const idx = lkToks.indexOf(curTok);
            if (idx >= 0 && idx !== lkCurIdx) {
              lkCurIdx = idx;
              applyLkRange(Math.min(lkStartIdx, lkCurIdx), Math.max(lkStartIdx, lkCurIdx));
            }
          }
        }
        return;
      }

      if (!activeStroke) return;
      const _ce = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
      const evs = (_ce && _ce.length > 0) ? _ce : [e];
      const committed = document.getElementById('rsPaperInkCanvas');
      const targetCtx = activeStroke.tool === 'eraser'
        ? (committed ? committed.getContext('2d') : null)
        : liveCanvas.getContext('2d');
      if (!targetCtx) return;
      targetCtx.setTransform(sDpr, 0, 0, sDpr, 0, 0);

      let wr = null;
      if (activeStroke.wPts && downPaperEl) {
        const wiEl = downPaperEl.querySelector('.cet-write-input');
        wr = wiEl ? wiEl.getBoundingClientRect() : null;
      }

      let added = false;
      for (let i = 0; i < evs.length; i++) {
        const ev = evs[i];
        maxMovePx = Math.max(maxMovePx, Math.hypot(ev.clientX - downClientX, ev.clientY - downClientY));
        const px = (ev.clientX - sPaperLeft) * sInvScale;
        const py = (ev.clientY - sPaperTop) * sInvScale;
        const last = activeStroke.pts[activeStroke.pts.length - 1];
        if (Math.hypot(px - last.x, py - last.y) < 0.7) continue;
        activeStroke.pts.push({ x: px, y: py });
        if (activeStroke.wPts && wr && wr.width > 20) {
          activeStroke.wPts.push({
            nx: Math.max(0.002, Math.min(0.998, (ev.clientX - wr.left) / wr.width)),
            row: ((ev.clientY - wr.top) / STUDIO.paperZoom - 6) / 36,
          });
        }
        added = true;
        if (activeStroke.tool !== 'hl') {
          drawIncrementalBezier(targetCtx, ev.clientX - sVpLeft, ev.clientY - sVpTop, activeStroke);
        }
      }
      if (added && activeStroke.tool === 'hl') {
        targetCtx.clearRect(0, 0, sVpW, sVpH);
        drawSmoothStroke(targetCtx, activeStroke, sScale, sOx, sOy, 0);
      }
    });

    const finish = (e) => {
      if (e) endInkPointer(e.pointerId);
      if (!gestureMode || (e && e.pointerId !== activePointerId)) return;
      clearTimeout(holdTimer);
      holdTimer = 0;
      hideHoldRing();
      document.body.classList.remove('rs-phrase-dragging');

      const mode = gestureMode;
      const sIdx = lkStartIdx, cIdx = lkCurIdx;
      const finishedStroke = activeStroke;
      const isTextInput = Boolean(downInteractiveEl && downInteractiveEl.matches && downInteractiveEl.matches('textarea, input'));
      const tapLimit = isTextInput ? (e?.pointerType === 'pen' ? 0 : 2.5) : 7;
      const isTap = e && e.type === 'pointerup' && downInteractiveEl && maxMovePx < tapLimit && (Date.now() - downAt) < 350;
      const targetEl = downInteractiveEl;

      gestureMode = null;
      activeStroke = null;
      activePointerId = null;
      activePointerType = '';
      downInteractiveEl = null;
      downPaperEl = null;
      pendingCfg = null;
      lastDrawPt = null;
      lastMidPt = null;

      // Scheme D: short tap on word (before 280ms, < 5.5px move) -> instant word gloss!
      if (mode === 'pending') {
        if (e && e.type === 'pointerup' && sIdx >= 0) {
          openLkPopover(sIdx, sIdx);
        } else {
          clearDragWordHighlights();
        }
        return;
      }

      // Scheme D: finger or 280ms-hold-pen or right-click lookup -> instant word/sentence translation!
      if (mode === 'lookup') {
        if (sIdx >= 0 && (e?.type === 'pointerup' || sIdx !== cIdx)) {
          openLkPopover(Math.min(sIdx, cIdx), Math.max(sIdx, cIdx));
        } else {
          clearDragWordHighlights();
        }
        return;
      }

      if (!finishedStroke) return;
      // Clear tiny live layer
      const lCtx = liveCanvas.getContext('2d');
      lCtx.setTransform(1, 0, 0, 1, 0, 0);
      lCtx.clearRect(0, 0, liveCanvas.width, liveCanvas.height);

      if (isTap) {
        if (STUDIO.paperStrokes.length && STUDIO.paperStrokes[STUDIO.paperStrokes.length - 1] === finishedStroke) {
          STUDIO.paperStrokes.pop();
        }
        if (finishedStroke.tool === 'eraser') redrawPaperCanvas();
        if (targetEl.matches('textarea, input')) targetEl.focus();
        else targetEl.click();
        return;
      }

      // Stamp the single finished smooth Bezier stroke once onto committed layer (zero full redraw!)
      if (finishedStroke.tool !== 'eraser') {
        const committed = document.getElementById('rsPaperInkCanvas');
        if (committed) {
          const cCtx = committed.getContext('2d');
          cCtx.setTransform(sDpr, 0, 0, sDpr, 0, 0);
          drawSmoothStroke(cCtx, finishedStroke, sScale, sOx, sOy, 0);
        }
      }
      scheduleSaveInk('paper');
    };
    liveCanvas.addEventListener('pointerup', finish);
    liveCanvas.addEventListener('pointercancel', finish);
    liveCanvas.addEventListener('lostpointercapture', finish);
  }

  function findWordTokenAtPoint(paperEl, x, y) {
    if (!paperEl) return null;
    const direct = document.elementFromPoint(x, y)?.closest?.('.rs-w');
    if (direct && paperEl.contains(direct)) return direct;
    const toks = paperEl.querySelectorAll('.rs-w');
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < toks.length; i++) {
      const r = toks[i].getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (y < r.top - 16 || y > r.bottom + 16) continue;
      const dx = x < r.left ? (r.left - x) : (x > r.right ? (x - r.right) : 0);
      const dy = y < r.top ? (r.top - y) : (y > r.bottom ? (y - r.bottom) : 0);
      const d = dx + dy * 2.5;
      if (d < bestDist) { bestDist = d; best = toks[i]; }
    }
    return bestDist <= 42 ? best : null;
  }

  function bindSelectModeWordDrag(paperEl) {
    if (!paperEl || paperEl.dataset.rsDragLookup === '1') return;
    paperEl.dataset.rsDragLookup = '1';

    const SELECTABLE_SEL = '.cet-passage, .cet-dir, .cet-q-stem';
    const IGNORE_SEL = 'button, .cet-blank, .cet-opt, .cet-bank-item, .rs-popover, .rs-lined-sheet, textarea, input';

    const getOrderedTokens = () => [...paperEl.querySelectorAll('.rs-w')];

    const applyRangeHighlight = (allToks, idxA, idxB) => {
      const lo = Math.min(idxA, idxB);
      const hi = Math.max(idxA, idxB);
      for (let i = 0; i < allToks.length; i++) {
        allToks[i].classList.toggle('rs-w-drag', i >= lo && i <= hi);
      }
      return { lo, hi };
    };

    const openDraggedRangePopover = (allToks, lo, hi) => {
      if (lo < 0 || hi < 0 || lo >= allToks.length || hi >= allToks.length) return;
      STUDIO.suppressClickUntil = Date.now() + 340;
      if (lo === hi) {
        const tok = allToks[lo];
        clearDragWordHighlights();
        if (tok?.dataset?.w) showWordPopover(tok, tok.dataset.w);
        return;
      }
      const range = document.createRange();
      range.setStartBefore(allToks[lo]);
      range.setEndAfter(allToks[hi]);
      const txt = selectedEnglishText(range);
      const rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1);
      if (txt.length >= 2 && rects.length) {
        showSelectionTranslationPopover(txt, rects).then(() => {
          if (STUDIO.popoverEl && !STUDIO.popoverEl.hidden) {
            for (let i = lo; i <= hi; i++) allToks[i]?.classList.add('rs-w-drag');
          }
        });
      } else {
        clearDragWordHighlights();
      }
    };

    paperEl.addEventListener('contextmenu', (e) => {
      if (STUDIO.tool !== 'select') return;
      const t = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
      if (t?.closest?.('textarea, input')) return;
      if (t?.closest?.(SELECTABLE_SEL)) e.preventDefault();
    });

    // 1) STYLUS (pointerType === 'pen') in 查词/划译 mode:
    //    Uses window listeners WITHOUT setPointerCapture so HarmonyOS/M-Pencil NEVER freezes clicks on ✕ or other words!
    let penPid = null, penToks = [], penStartIdx = -1, penCurIdx = -1, penStartX = 0, penStartY = 0, penMoved = false;

    const detachPenWin = () => {
      window.removeEventListener('pointermove', onPenWinMove);
      window.removeEventListener('pointerup', onPenWinUp);
      window.removeEventListener('pointercancel', onPenWinCancel);
    };

    const onPenWinMove = (e) => {
      if (penPid === null || e.pointerId !== penPid) return;
      if (e.cancelable) e.preventDefault();
      if (!penMoved && Math.hypot(e.clientX - penStartX, e.clientY - penStartY) >= 6) {
        penMoved = true;
      }
      if (!penMoved) return;
      const curTok = findWordTokenAtPoint(paperEl, e.clientX, e.clientY);
      if (curTok) {
        const idx = penToks.indexOf(curTok);
        if (idx >= 0 && idx !== penCurIdx) {
          penCurIdx = idx;
          applyRangeHighlight(penToks, penStartIdx, penCurIdx);
        }
      }
    };

    const finishPenDrag = (e, cancelled) => {
      if (penPid === null || (e && e.pointerId !== penPid)) return;
      const wasMoved = penMoved;
      const sIdx = penStartIdx;
      const cIdx = penCurIdx;
      const toks = penToks;
      penPid = null;
      penMoved = false;
      detachPenWin();
      document.body.classList.remove('rs-phrase-dragging');
      if (cancelled) {
        // Even if OS fired pointercancel at end of rapid pen flick, still show translation if user dragged multiple words!
        if (wasMoved && sIdx !== cIdx) {
          openDraggedRangePopover(toks, Math.min(sIdx, cIdx), Math.max(sIdx, cIdx));
        } else {
          clearDragWordHighlights();
        }
        return;
      }
      if (!wasMoved) {
        const tok = toks[sIdx];
        if (tok?.dataset?.w) {
          STUDIO.suppressClickUntil = Date.now() + 340;
          showWordPopover(tok, tok.dataset.w);
        }
        return;
      }
      openDraggedRangePopover(toks, Math.min(sIdx, cIdx), Math.max(sIdx, cIdx));
    };
    const onPenWinUp = (e) => finishPenDrag(e, false);
    const onPenWinCancel = (e) => finishPenDrag(e, true);

    paperEl.addEventListener('pointerdown', (e) => {
      if (STUDIO.tool !== 'select' || e.pointerType !== 'pen') return;
      const t = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
      if (!t || t.closest(IGNORE_SEL) || !t.closest(SELECTABLE_SEL)) return;
      const startTok = findWordTokenAtPoint(paperEl, e.clientX, e.clientY);
      if (!startTok) return;
      if (penPid !== null) { detachPenWin(); penPid = null; }
      e.preventDefault();
      try { window.getSelection()?.removeAllRanges(); } catch {}
      clearDragWordHighlights();
      penToks = getOrderedTokens();
      penStartIdx = penToks.indexOf(startTok);
      if (penStartIdx < 0) return;
      penPid = e.pointerId;
      penCurIdx = penStartIdx;
      penStartX = e.clientX;
      penStartY = e.clientY;
      penMoved = false;
      document.body.classList.add('rs-phrase-dragging');
      window.addEventListener('pointermove', onPenWinMove, { passive: false });
      window.addEventListener('pointerup', onPenWinUp);
      window.addEventListener('pointercancel', onPenWinCancel);
    });

    // 2) FINGER (touch) in 查词/划译 mode:
    //    Tap -> word gloss; Vertical swipe -> silky scroll;
    //    Horizontal swipe across sentence OR 220ms long-press -> instant phrase highlight + zero-lag translation!
    let tId = null, tTimer = 0, tActive = false, tToks = [], tStartIdx = -1, tCurIdx = -1, tStartX = 0, tStartY = 0;

    const resetTouchDrag = (keepHighlight = false) => {
      clearTimeout(tTimer);
      tTimer = 0;
      tId = null;
      tActive = false;
      document.body.classList.remove('rs-phrase-dragging');
      if (!keepHighlight) clearDragWordHighlights();
    };

    paperEl.addEventListener('touchstart', (e) => {
      if (STUDIO.tool !== 'select' || e.touches.length !== 1) {
        if (tId !== null) resetTouchDrag(false);
        return;
      }
      const touch = e.touches[0];
      const t = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
      if (!t || t.closest(IGNORE_SEL) || !t.closest(SELECTABLE_SEL)) return;
      const startTok = findWordTokenAtPoint(paperEl, touch.clientX, touch.clientY);
      if (!startTok) return;
      const allToks = getOrderedTokens();
      const sIdx = allToks.indexOf(startTok);
      if (sIdx < 0) return;

      tId = touch.identifier;
      tToks = allToks;
      tStartIdx = sIdx;
      tCurIdx = sIdx;
      tStartX = touch.clientX;
      tStartY = touch.clientY;
      tActive = false;
      clearTimeout(tTimer);
      tTimer = setTimeout(() => {
        if (tId === null || STUDIO.tool !== 'select') return;
        tActive = true;
        document.body.classList.add('rs-phrase-dragging');
        try { window.getSelection()?.removeAllRanges(); } catch {}
        applyRangeHighlight(tToks, tStartIdx, tStartIdx);
        if (typeof haptic === 'function') haptic('tap', 'touch');
      }, 220);
    }, { passive: true });

    paperEl.addEventListener('touchmove', (e) => {
      if (tId === null) return;
      if (e.touches.length > 1) return resetTouchDrag(false);
      const touch = [...e.touches].find(x => x.identifier === tId);
      if (!touch) return;
      if (!tActive) {
        const dx = Math.abs(touch.clientX - tStartX);
        const dy = Math.abs(touch.clientY - tStartY);
        if (dx >= 14 && dx > dy * 1.65) {
          // Crisp horizontal finger swipe across sentence -> engage instant phrase highlight!
          clearTimeout(tTimer);
          tTimer = 0;
          tActive = true;
          document.body.classList.add('rs-phrase-dragging');
          try { window.getSelection()?.removeAllRanges(); } catch {}
        } else if (dy > 11 || Math.hypot(dx, dy) > 14) {
          // Vertical scroll gesture -> cancel cleanly
          resetTouchDrag(false);
          return;
        } else {
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      try { window.getSelection()?.removeAllRanges(); } catch {}
      const curTok = findWordTokenAtPoint(paperEl, touch.clientX, touch.clientY);
      if (curTok) {
        const idx = tToks.indexOf(curTok);
        if (idx >= 0 && idx !== tCurIdx) {
          tCurIdx = idx;
          applyRangeHighlight(tToks, tStartIdx, tCurIdx);
        }
      }
    }, { passive: false });

    paperEl.addEventListener('touchend', (e) => {
      if (tId === null) return;
      const ended = [...e.changedTouches].find(x => x.identifier === tId);
      if (!ended) return;
      const wasActive = tActive;
      const sIdx = tStartIdx, cIdx = tCurIdx, toks = tToks;
      resetTouchDrag(wasActive);
      if (wasActive) {
        openDraggedRangePopover(toks, Math.min(sIdx, cIdx), Math.max(sIdx, cIdx));
      } else {
        setTimeout(handleReadingSelectionCheck, 60);
      }
    });

    paperEl.addEventListener('touchcancel', () => {
      if (tId === null) return;
      const wasActive = tActive;
      const sIdx = tStartIdx, cIdx = tCurIdx, toks = tToks;
      resetTouchDrag(wasActive);
      if (wasActive && sIdx !== cIdx) {
        openDraggedRangePopover(toks, Math.min(sIdx, cIdx), Math.max(sIdx, cIdx));
      } else {
        setTimeout(handleReadingSelectionCheck, 80);
      }
    });
  }

  function mountPaperInkLayer(paperEl) {
    if (!paperEl) return;
    assignPaperInkAnchors(paperEl);
    const { live } = ensurePaperInkCanvases();
    bindPaperViewportInk(live);
    bindPaperViewportScrollSync();
    bindSelectModeWordDrag(paperEl);

    if (STUDIO.resizeObs) STUDIO.resizeObs.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      STUDIO.resizeObs = new ResizeObserver(() => {
        if (STUDIO.paperZoom > 1) syncPaperZoomLayout(document.getElementById('stage'));
        redrawPaperCanvas();
      });
      STUDIO.resizeObs.observe(paperEl);
      // The centered paper may already be at max-width while its viewport is still resizing.
      STUDIO.resizeObs.observe(paperEl.closest('.stage-scroll'));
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
  const HIGHLIGHT_PALETTE = [
    { c: '#FACC15', n: '暖黄' },
    { c: '#4ADE80', n: '薄荷绿' },
    { c: '#38BDF8', n: '晴空蓝' },
    { c: '#FB7185', n: '珊瑚粉' },
    { c: '#C084FC', n: '薰衣紫' },
    { c: '#FB923C', n: '蜜桃橙' },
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
    const isHl = penKind === 'highlighter';
    openSharedColorWheelPopover({
      anchorBtn,
      kindKey: penKind,
      title: isHl ? '🖍️ 荧光笔色盘' : (isGrade ? '🖍️ 批改笔色盘' : '✏️ 答题笔色盘'),
      badge: isGrade ? '已自动展开对答案' : '',
      sub: isHl ? '半透明高亮标记' : '切回即收起答案',
      currentColor: isHl
        ? (STUDIO.highlighterColor || '#FACC15')
        : ((isGrade ? STUDIO.gradePenColor : STUDIO.answerPenColor) || '#1D4ED8'),
      slotKey: isHl ? 'highlighter' : (isGrade ? 'grade_pen' : 'answer_pen'),
      defaults: isHl ? HIGHLIGHT_PALETTE : (isGrade ? GRADE_PALETTE : ANSWER_PALETTE),
      showSwatches: true,
      showNib: !isHl,
      currentWidth: isGrade ? STUDIO.gradePenWidth : STUDIO.answerPenWidth,
      onLive(hex) {
        if (isHl) STUDIO.highlighterColor = hex;
        else if (isGrade) STUDIO.gradePenColor = hex;
        else STUDIO.answerPenColor = hex;
        updatePenSwatchDots();
      },
      onWidthChange(w) {
        if (isGrade) STUDIO.gradePenWidth = w;
        else if (!isHl) STUDIO.answerPenWidth = w;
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
    const hDot = document.getElementById('rsHighlighterDot');
    const dDot = document.getElementById('rsDraftPenDot');
    const wzDot = document.getElementById('rsWzPenDot');
    if (aDot) aDot.style.background = STUDIO.answerPenColor;
    if (gDot) gDot.style.background = STUDIO.gradePenColor;
    if (hDot) hDot.style.background = STUDIO.highlighterColor || '#FACC15';
    if (dDot) dDot.style.background = (STUDIO.tool === 'grade-pen' ? STUDIO.gradePenColor : STUDIO.answerPenColor);
    if (wzDot) wzDot.style.background = STUDIO.answerPenColor;
  }

  function setDraftWidth(width) {
    const handle = document.getElementById('rsDraftDivider');
    if (!handle || !STUDIO.fs || isPortraitDrawerMode()) {
      document.body.style.removeProperty('--rs-draft-w');
      return;
    }
    // Keep the draft controls usable and leave space for the exam and its margins.
    const min = 260;
    const max = Math.min(window.innerWidth - 360, Math.round(window.innerWidth * 2 / 3));
    const w = Math.max(min, Math.min(max, Math.round(width)));
    document.body.style.setProperty('--rs-draft-w', w + 'px');
    handle.setAttribute('aria-valuemin', min);
    handle.setAttribute('aria-valuemax', max);
    handle.setAttribute('aria-valuenow', w);
    handle.setAttribute('aria-valuetext', '草稿纸占 ' + Math.round(100 * w / window.innerWidth) + '%');
  }

  function bindDraftDivider(pane) {
    const handle = pane.querySelector('#rsDraftDivider');
    const stage = document.getElementById('stage');
    const sc = stage.parentElement;
    let drag = null, frame = 0;
    const direction = () => pane.classList.contains('on-right') ? -1 : 1;
    const centerX = () => sc.getBoundingClientRect().left + sc.clientWidth / 2;
    const anchor = () => {
      const lock = findScrollStabilityAnchor();
      if (lock && STUDIO.paperZoom > 1) {
        const rect = stage.getBoundingClientRect();
        lock.xRatio = (centerX() - rect.left) / rect.width;
      }
      return lock;
    };
    const resize = (width, lock) => {
      setDraftWidth(width);
      if (lock?.xRatio != null && STUDIO.paperZoom > 1) {
        const rect = stage.getBoundingClientRect();
        sc.scrollLeft += rect.left + lock.xRatio * rect.width - centerX();
      }
      // Hold the visible question still while the text above it wraps at its new width.
      restoreReadingPosition(lock);
      redrawDraftCanvas();
      if (!STUDIO.resizeObs) redrawPaperCanvas();
    };
    const save = () => {
      state.readingDraftRatio = pane.offsetWidth / window.innerWidth;
      saveState();
    };
    const applyDrag = () => {
      frame = 0;
      resize(drag.startWidth + drag.dx, drag.lock);
    };
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      cancelAnimationFrame(frame);
      if (e.type === 'pointerup' && pane.offsetWidth && !isPortraitDrawerMode()) {
        drag.dx = (e.clientX - drag.startX) * direction();
        if (drag.dx || pane.offsetWidth !== drag.startWidth) {
          applyDrag();
          save();
        }
      } else if (pane.offsetWidth && !isPortraitDrawerMode()) {
        resize(drag.startWidth, drag.lock);
      }
      drag = null;
      frame = 0;
      handle.classList.remove('dragging');
    };
    handle.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (drag || e.button !== 0 || STUDIO.animatingLayout || STUDIO.activeInkPointers.size) return;
      closeReadingPopover();
      closeToolSubPopover();
      try { handle.setPointerCapture(e.pointerId); } catch {}
      handle.classList.add('dragging');
      drag = { id: e.pointerId, startX: e.clientX, startWidth: pane.offsetWidth, lock: anchor() };
    });
    handle.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.dx = (e.clientX - drag.startX) * direction();
      if (!frame) frame = requestAnimationFrame(applyDrag);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, end);
    handle.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      e.stopPropagation();
      resize(pane.offsetWidth + (e.key === 'ArrowLeft' ? -20 : 20) * direction(), anchor());
      save();
    });
  }

  function ensureStudioChrome() {
    if (!document.getElementById('rsToolbar')) {
      const bar = document.createElement('div');
      bar.id = 'rsToolbar';
      bar.className = 'rs-toolbar';
      bar.hidden = true;
      bar.innerHTML = `
        <div class="rs-tb-group rs-tb-layout">
          <button type="button" class="rs-tb-btn" id="rsDraftToggle" title="展开/收起草稿栏">📝 草稿纸</button>
          <button type="button" class="rs-tb-btn" id="rsAnswerToggle" title="滑出草稿纸，滑入本卷答案与精析">📋 对答案</button>
          <button type="button" class="rs-tb-btn rs-tb-exit" id="rsExitFsBtn" title="退出全屏，还原左右侧栏">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="4 14 10 14 10 20"></polyline>
              <polyline points="20 10 14 10 14 4"></polyline>
              <line x1="14" y1="10" x2="21" y2="3"></line>
              <line x1="3" y1="21" x2="10" y2="14"></line>
            </svg>
            <span>还原</span>
          </button>
        </div>
        <div class="rs-tb-group rs-tb-tools">
          <button type="button" class="rs-tb-btn" id="rsSwapSideBtn" title="切换滑动区与草稿纸所在侧（左右手换边）">⇄ 换边</button>
          <button type="button" class="rs-tb-btn" id="rsPaperClear" title="清空当前卷面笔迹（需二次确认）">清空卷面</button>
          <button type="button" class="rs-tb-btn" id="rsPaperUndo" title="撤销上一笔">↶ 撤销</button>
          <button type="button" class="rs-tb-btn" data-rstool="select" title="纯阅读防误画模式：锁定笔迹只查词划译（答题笔下也可手指直查、笔尖轻点或停顿 0.28s 划译）">📖 纯阅读</button>
          <button type="button" class="rs-tb-btn" data-rstool="eraser" title="擦除卷面笔迹">🧹 橡皮</button>
          <button type="button" class="rs-tb-btn" data-rstool="highlighter" title="卷面荧光笔高亮（点击可调色盘）">
            <span class="rs-pen-dot" id="rsHighlighterDot"></span><span>荧光笔</span><span class="rs-caret">▾</span>
          </button>
          <button type="button" class="rs-tb-btn" data-rstool="grade-pen" title="卷面批改笔（选中后自动滑出答案面板并支持调色盘）">
            <span class="rs-pen-dot" id="rsGradePenDot"></span><span>批改笔</span><span class="rs-caret">▾</span>
          </button>
          <button type="button" class="rs-tb-btn" data-rstool="answer-pen" title="卷面与草稿纸统一答题笔（书写与点选选项/空位零冲突，点击可调色盘）">
            <span class="rs-pen-dot" id="rsAnswerPenDot"></span><span>答题笔</span><span class="rs-caret">▾</span>
          </button>
        </div>`;
      document.body.appendChild(bar);
      updatePenSwatchDots();

      bar.querySelectorAll('[data-rstool]').forEach(btn => {
        btn.onclick = () => {
          const t = btn.dataset.rstool;
          if (t === 'answer-pen' || t === 'grade-pen' || t === 'highlighter') {
            const pop = ensureToolSubPopover();
            const alreadySamePop = !pop.hidden && pop.dataset.kind === t;
            const wasActive = STUDIO.tool === t;
            setReadingStudioTool(t);
            if (t === 'grade-pen' && (!STUDIO.draftOpen || STUDIO.sideView !== 'answers')) {
              openReadingAnswerPane(STUDIO.answerSec || 'A');
            } else if (t === 'answer-pen' && STUDIO.draftOpen && STUDIO.sideView === 'answers') {
              closeReadingAnswerPane();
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
      bar.querySelector('#rsDraftToggle').onclick = () => {
        if (STUDIO.draftOpen && STUDIO.sideView === 'answers') {
          switchReadingSideToDraft();
        } else {
          const closingNow = STUDIO.draftOpen;
          animateStudioFlip(() => {
            STUDIO.sideView = 'draft';
            STUDIO.draftOpen = !STUDIO.draftOpen;
            if (closingNow && !isPortraitDrawerMode()) {
              // When closing a Right-side draft, park the scroll rail on the Right where the draft tucked in
              // so one tap on 「⇄ 换边」 cleanly sends BOTH rail & hidden draft to the Left!
              if (STUDIO.paperSide === 'left') STUDIO.railSide = 'right';
            }
            applyStudioLayoutState(true);
          });
        }
      };
      bar.querySelector('#rsAnswerToggle').onclick = () => toggleReadingAnswerPane(STUDIO.answerSec || 'A');
      bar.querySelector('#rsSwapSideBtn').onclick = () => {
        const draftOpenLandscape = STUDIO.draftOpen && !isPortraitDrawerMode();
        if (draftOpenLandscape) {
          animateStudioFlip(() => {
            STUDIO.paperSide = STUDIO.paperSide === 'right' ? 'left' : 'right';
            STUDIO.railSide = STUDIO.paperSide;
            if (typeof state !== 'undefined') {
              state.readingPaperSide = STUDIO.paperSide;
              state.readingRailSide = STUDIO.railSide;
              if (typeof saveState === 'function') saveState();
            }
            applyStudioLayoutState(true, true);
          });
          if (typeof showKeyToast === 'function') {
            showKeyToast(STUDIO.paperSide === 'right' ? '已切换：左草稿 · 右试卷（右侧滑动）' : '已切换：左试卷 · 右草稿（左侧滑动）', '');
          }
        } else {
          // Draft closed (or portrait drawer): swap scroll-rail edge with graceful unhurried aurora + 3-dot choreography,
          // and silently move the hidden draft pane to the SAME new side so expanding Draft opens from there!
          STUDIO.railSide = STUDIO.railSide === 'right' ? 'left' : 'right';
          STUDIO.paperSide = (STUDIO.railSide === 'left') ? 'right' : 'left';
          if (typeof state !== 'undefined') {
            state.readingRailSide = STUDIO.railSide;
            state.readingPaperSide = STUDIO.paperSide;
            if (typeof saveState === 'function') saveState();
          }
          syncPaperScrollRails(true);
          if (typeof showKeyToast === 'function') {
            showKeyToast(STUDIO.railSide === 'left' ? '滑动区与草稿纸已换至左侧' : '滑动区与草稿纸已换至右侧', '');
          }
        }
      };
      bar.querySelector('#rsExitFsBtn').onclick = () => exitReadingStudio(true);
      const tbTools = bar.querySelector('.rs-tb-tools');
      if (tbTools) {
        tbTools.addEventListener('wheel', (e) => {
          if (tbTools.scrollWidth <= tbTools.clientWidth + 1) return;
          const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
          if (!delta) return;
          e.preventDefault();
          tbTools.scrollLeft += delta;
        }, { passive: false });
      }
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
            <button type="button" class="rs-mini-btn active" id="rsDraftPen" title="草稿书写（笔色同步顶部「答题笔」）"><span class="rs-pen-dot" id="rsDraftPenDot" style="width:9px;height:9px;margin-right:3px;vertical-align:-1px"></span>书写</button>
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
            <span>笔色同步顶部「答题笔」 · 鼠标右键或双指自由拖拽平移 · Ctrl+滚轮缩放</span>
          </div>
        </div>
        <div id="rsDraftDivider" role="separator" tabindex="0" aria-orientation="vertical"
          aria-controls="rsDraftPane" aria-label="调整草稿纸宽度" title="左右拖动调整草稿纸与试卷宽度"></div>`;
      document.body.appendChild(pane);
      bindDraftDivider(pane);

      const syncDraftToolBtns = () => {
        const penBtn = pane.querySelector('#rsDraftPen');
        const moveBtn = pane.querySelector('#rsDraftMove');
        const erBtn = pane.querySelector('#rsDraftEraser');
        const cvs = pane.querySelector('#rsDraftCanvas');
        if (penBtn) penBtn.classList.toggle('active', STUDIO.draftTool === 'pen');
        if (moveBtn) moveBtn.classList.toggle('active', STUDIO.draftTool === 'move');
        if (erBtn) erBtn.classList.toggle('active', STUDIO.draftTool === 'eraser');
        if (cvs) cvs.style.cursor = STUDIO.draftTool === 'move' ? 'grab' : 'crosshair';
      };

      updatePenSwatchDots();
      syncDraftToolBtns();

      pane.querySelector('#rsDraftPen').onclick = () => {
        STUDIO.draftTool = 'pen';
        syncDraftToolBtns();
      };
      pane.querySelector('#rsDraftMove').onclick = () => {
        STUDIO.draftTool = STUDIO.draftTool === 'move' ? 'pen' : 'move';
        syncDraftToolBtns();
      };
      pane.querySelector('#rsDraftEraser').onclick = () => {
        STUDIO.draftTool = STUDIO.draftTool === 'eraser' ? 'pen' : 'eraser';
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
      const ansTabs = ansPane.querySelector('#rsAnsTabs');
      if (ansTabs) {
        ansTabs.addEventListener('wheel', (e) => {
          if (ansTabs.scrollWidth <= ansTabs.clientWidth + 1) return;
          const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
          if (!delta) return;
          e.preventDefault();
          ansTabs.scrollLeft += delta;
        }, { passive: false });
      }
    }

    if (!document.getElementById('rsPaperRailLeft')) {
      const makeRail = (id, side) => {
        const el = document.createElement('div');
        el.id = id;
        el.className = `rs-paper-scroll-rail side-${side} inactive`;
        el.hidden = true;
        el.setAttribute('aria-label', side === 'right' ? '右侧试卷滑动区' : '左侧试卷滑动区');
        el.title = '上下滑动此处可丝滑滚卷（点顶部「⇄ 换边」可切换至另一侧）';
        el.innerHTML = '<span class="rsg-aurora" aria-hidden="true"></span><span class="rsg-dots" aria-hidden="true"><i></i><i></i><i></i></span>';
        document.body.appendChild(el);

        let rPid = null, rStartY = 0, rStartTop = 0, glowTm = 0;
        const endRail = (e) => {
          if (rPid === null || (e && e.pointerId !== rPid)) return;
          rPid = null;
          el.classList.remove('dragging');
          clearTimeout(glowTm);
          glowTm = setTimeout(() => el.classList.remove('glowing'), 360);
        };
        el.addEventListener('pointerdown', (e) => {
          if (!el.classList.contains('active-side')) return;
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          e.preventDefault();
          e.stopPropagation();
          const target = paperScrollTarget();
          if (!target) return;
          rPid = e.pointerId;
          rStartY = e.clientY;
          rStartTop = target.scrollTop;
          try { el.setPointerCapture(e.pointerId); } catch {}
          clearTimeout(glowTm);
          el.classList.add('glowing', 'dragging');
        });
        el.addEventListener('pointermove', (e) => {
          if (rPid === null || e.pointerId !== rPid) return;
          e.preventDefault();
          const target = paperScrollTarget();
          if (!target) return;
          const dy = e.clientY - rStartY;
          target.scrollTop = Math.max(0, Math.min(target.scrollHeight - target.clientHeight, rStartTop - dy * 1.4));
          schedulePaperScrollRedraw();
        });
        el.addEventListener('pointerup', endRail);
        el.addEventListener('pointercancel', endRail);
        el.addEventListener('wheel', (e) => {
          if (!el.classList.contains('active-side')) return;
          const target = paperScrollTarget();
          if (!target) return;
          target.scrollTop += e.deltaY;
          el.classList.add('glowing');
          clearTimeout(glowTm);
          glowTm = setTimeout(() => el.classList.remove('glowing'), 460);
        }, { passive: true });
        return el;
      };
      STUDIO.railLeftEl = makeRail('rsPaperRailLeft', 'left');
      STUDIO.railRightEl = makeRail('rsPaperRailRight', 'right');
    }
  }

  function clearRailAnimTimers() {
    while (STUDIO.railAnimTimers.length) clearTimeout(STUDIO.railAnimTimers.pop());
  }

  function getTargetPaperRailSide() {
    // When draft/answer pane is open side-by-side (non-portrait), keep the scroll rail on the paper's outer free edge;
    // when draft is closed (or portrait drawer), follow STUDIO.railSide!
    if (STUDIO.draftOpen && !isPortraitDrawerMode()) {
      return STUDIO.paperSide === 'left' ? 'left' : 'right';
    }
    return STUDIO.railSide === 'left' ? 'left' : 'right';
  }

  function syncPaperScrollRails(animateSwap = false) {
    const leftEl = STUDIO.railLeftEl || document.getElementById('rsPaperRailLeft');
    const rightEl = STUDIO.railRightEl || document.getElementById('rsPaperRailRight');
    if (!leftEl || !rightEl) return;
    const wzOpen = Boolean(document.getElementById('rsWriteZoomOverlay') && !document.getElementById('rsWriteZoomOverlay').hidden);
    const shouldShow = Boolean(STUDIO.fs && document.querySelector('#stage .cet-paper:not(.pe-paper)') && !wzOpen);
    clearRailAnimTimers();
    if (!shouldShow) {
      [leftEl, rightEl].forEach(el => {
        el.hidden = true;
        el.classList.remove('active-side', 'dots-in', 'glowing', 'dragging');
        el.classList.add('inactive');
      });
      return;
    }

    const targetSide = getTargetPaperRailSide();
    const outEl = targetSide === 'right' ? leftEl : rightEl;
    const inEl = targetSide === 'right' ? rightEl : leftEl;
    leftEl.hidden = false;
    rightEl.hidden = false;

    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animateSwap || reduce) {
      outEl.classList.remove('active-side', 'dots-in', 'glowing', 'dragging');
      outEl.classList.add('inactive');
      inEl.classList.remove('inactive', 'glowing', 'dragging');
      inEl.classList.add('active-side', 'dots-in');
      return;
    }

    // Unhurried, silky choreographed swap:
    // 1) Departing edge softly blooms blue aurora (0ms)
    // 2) 3 dots stagger-glide outward gracefully one by one (120ms / 230ms / 340ms)
    // 3) Departing aurora softly exhales (540ms)
    // 4) Opposite edge softly blooms blue aurora (660ms)
    // 5) 3 dots stagger-glide inward gracefully one by one (760ms / 875ms / 990ms)
    // 6) Arrival aurora softly settles (1360ms)
    outEl.classList.remove('active-side', 'dragging');
    outEl.classList.add('inactive', 'glowing');
    inEl.classList.remove('active-side', 'dots-in', 'glowing', 'dragging');
    inEl.classList.add('inactive');

    STUDIO.railAnimTimers.push(setTimeout(() => {
      outEl.classList.remove('dots-in');
    }, 120));

    STUDIO.railAnimTimers.push(setTimeout(() => {
      outEl.classList.remove('glowing');
    }, 540));

    STUDIO.railAnimTimers.push(setTimeout(() => {
      inEl.classList.remove('inactive');
      inEl.classList.add('active-side', 'glowing');
    }, 660));

    STUDIO.railAnimTimers.push(setTimeout(() => {
      inEl.classList.add('dots-in');
    }, 760));

    STUDIO.railAnimTimers.push(setTimeout(() => {
      inEl.classList.remove('glowing');
    }, 1360));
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
    const liveCanvas = document.getElementById('rsPaperLiveCanvas');
    if (liveCanvas) liveCanvas.classList.toggle('drawing', tool !== 'select');
    if (tool === 'answer-pen' || tool === 'grade-pen') {
      STUDIO.draftTool = 'pen';
      const pane = document.getElementById('rsDraftPane');
      if (pane) {
        pane.querySelector('#rsDraftPen')?.classList.add('active');
        pane.querySelector('#rsDraftMove')?.classList.remove('active');
        pane.querySelector('#rsDraftEraser')?.classList.remove('active');
        const dc = pane.querySelector('#rsDraftCanvas');
        if (dc) dc.style.cursor = 'crosshair';
      }
    }
    updatePenSwatchDots();
    syncAndroidReadingSelectGuard();
    if (!silent && typeof playSfx === 'function') playSfx('flip');
  }

  function getActiveSidePaneEl() {
    return document.getElementById(STUDIO.sideView === 'answers' ? 'rsAnswerPane' : 'rsDraftPane');
  }

  function cancelStudioFlip() {
    STUDIO.flipAnims.forEach(a => { try { a.cancel(); } catch {} });
    STUDIO.flipAnims = [];
    if (STUDIO.closingPaneEl) {
      STUDIO.closingPaneEl.hidden = true;
      STUDIO.closingPaneEl.classList.remove('open', 'rs-flipping');
      STUDIO.closingPaneEl.style.pointerEvents = '';
      STUDIO.closingPaneEl = null;
    }
    ['rsDraftPane', 'rsAnswerPane'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.remove('rs-flipping');
        el.style.pointerEvents = '';
      }
    });
    STUDIO.animatingLayout = false;
  }

  function animateStudioFlip(mutateFn) {
    cancelStudioFlip();
    const paneBefore = getActiveSidePaneEl();
    const sc = document.querySelector('.stage-scroll');
    const paper = document.querySelector('#stage .cet-paper:not(.pe-paper)');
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
    const portraitDrawer = isPortraitDrawerMode();

    STUDIO.animatingLayout = true;
    ['rsDraftPane', 'rsAnswerPane'].forEach(id => document.getElementById(id)?.classList.add('rs-flipping'));
    mutateFn();

    const paneAfter = getActiveSidePaneEl();
    const rPane1 = (paneAfter && !paneAfter.hidden && paneAfter.classList.contains('open')) ? paneAfter.getBoundingClientRect() : null;
    const rPaper1 = paper ? paper.getBoundingClientRect() : sc.getBoundingClientRect();

    const anims = [];
    const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const duration = 360;

    if (rPaper0 && rPaper1) {
      const dx = (rPaper0.left - rPaper1.left) / STUDIO.paperZoom;
      const dy = (rPaper0.top - rPaper1.top) / STUDIO.paperZoom;
      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
        const targetEl = paper || sc;
        anims.push(targetEl.animate(
          [{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
          { duration, easing, fill: 'both' }
        ));
      }
    }

    if (paneAfter && rPane1) {
      let dx = 0, dy = 0, fromOpacity = 1;
      if (rPane0) {
        dx = rPane0.left - rPane1.left;
        dy = rPane0.top - rPane1.top;
      } else if (portraitDrawer) {
        dy = rPane1.height || Math.round(window.innerHeight * 0.42);
        fromOpacity = 0.25;
      } else {
        dx = paneAfter.classList.contains('on-right') ? rPane1.width : -rPane1.width;
        fromOpacity = 0;
      }
      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5 || fromOpacity < 1) {
        anims.push(paneAfter.animate(
          [
            { transform: `translate3d(${dx}px, ${dy}px, 0)`, opacity: fromOpacity },
            { transform: 'translate3d(0, 0, 0)', opacity: 1 }
          ],
          { duration, easing, fill: 'both' }
        ));
      }
    } else if (paneBefore && rPane0 && !rPane1) {
      // Smooth slide-out animation when CLOSING Draft or Answer pane (portrait bottom-down OR landscape side-out!)
      const outTransform = portraitDrawer
        ? `translate3d(0, ${Math.ceil(rPane0.height || window.innerHeight * 0.42)}px, 0)`
        : (paneBefore.classList.contains('on-right')
            ? `translate3d(${Math.ceil(rPane0.width || 360)}px, 0, 0)`
            : `translate3d(-${Math.ceil(rPane0.width || 360)}px, 0, 0)`);
      paneBefore.hidden = false;
      paneBefore.classList.add('open', 'rs-flipping');
      paneBefore.style.pointerEvents = 'none';
      STUDIO.closingPaneEl = paneBefore;
      anims.push(paneBefore.animate(
        [
          { transform: 'translate3d(0, 0, 0)', opacity: 1 },
          { transform: outTransform, opacity: 0 }
        ],
        { duration: 290, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' }
      ));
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
      if (--remaining > 0 || STUDIO.flipAnims !== anims) return;
      STUDIO.flipAnims = [];
      if (STUDIO.closingPaneEl) {
        STUDIO.closingPaneEl.hidden = true;
        STUDIO.closingPaneEl.classList.remove('open', 'rs-flipping');
        STUDIO.closingPaneEl.style.pointerEvents = '';
        STUDIO.closingPaneEl = null;
      }
      // Release fill:both so a later non-animated open doesn't inherit the offscreen pose.
      anims.forEach(a => a.cancel());
      ['rsDraftPane', 'rsAnswerPane'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.classList.remove('rs-flipping');
          el.style.pointerEvents = '';
        }
      });
      STUDIO.animatingLayout = false;
      redrawPaperCanvas();
      if (STUDIO.fs && STUDIO.draftOpen && STUDIO.sideView === 'draft') redrawDraftCanvas();
    };
    anims.forEach(a => { a.onfinish = onDone; a.oncancel = onDone; });
  }

  function applyStudioLayoutState(skipDelayedRedraw = false, animateRailSwap = false) {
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
    const ratio = state.readingDraftRatio;
    setDraftWidth(Number.isFinite(ratio) ? window.innerWidth * ratio : Math.min(480, Math.max(290, window.innerWidth * 0.36)));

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
    // Always keep ⇄ 换边 visible in fullscreen studio so user can swap scroll rail & hidden draft side anytime!
    if (swapBtn) swapBtn.style.display = STUDIO.fs ? '' : 'none';
    setReadingStudioTool(STUDIO.tool, true);

    if (showAns) renderAnswerPaneContent(STUDIO.answerSec);
    syncXrayTabPosition();
    syncPaperScrollRails(animateRailSwap);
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
    const isNarrow = isPortraitDrawerMode();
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
    const activeTabBtn = tabsEl.querySelector('.rs-ans-tab.active');
    if (activeTabBtn && typeof activeTabBtn.scrollIntoView === 'function') {
      activeTabBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }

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
    const paperEl = document.querySelector('#stage .cet-paper:not(.pe-paper)');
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

    // Switching answer sections must not replace the state from before opening answers.
    if (STUDIO.sideView !== 'answers') STUDIO.draftBeforeAnswers = STUDIO.draftOpen;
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

  function toggleReadingAnswerPane(sec = 'A') {
    if (STUDIO.fs && STUDIO.draftOpen && STUDIO.sideView === 'answers') {
      closeReadingAnswerPane();
    } else {
      openReadingAnswerPane(sec);
    }
  }

  function closeReadingAnswerPane() {
    if (STUDIO.draftBeforeAnswers) return switchReadingSideToDraft();
    animateStudioFlip(() => {
      STUDIO.sideView = 'draft';
      STUDIO.draftOpen = false;
      applyStudioLayoutState(true);
    });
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
    const paperEl = document.querySelector('#stage .cet-paper:not(.pe-paper)');
    if (!paperEl) return;
    if (typeof closeHandwriting === 'function') closeHandwriting(false);
    if (document.body.classList.contains('desk-zen')) {
      document.body.classList.remove('desk-zen', 'desk-zen-pre', 'desk-zen-animating', 'desk-zen-exiting', 'desk-zen-exiting-start');
      if (typeof clearZenStageInline === 'function') clearZenStageInline();
    }
    ensureStudioChrome();

    const savedSide = typeof state !== 'undefined' ? state.readingPaperSide : null;
    const savedRail = typeof state !== 'undefined' ? state.readingRailSide : null;
    STUDIO.paperSide = (savedSide === 'left' || savedSide === 'right') ? savedSide : 'right';
    STUDIO.railSide = (savedRail === 'left' || savedRail === 'right') ? savedRail : 'right';
    STUDIO.sideView = initialSideView === 'answers' ? 'answers' : 'draft';
    // Draft pane stays closed by default on fullscreen expand; user clicks 「草稿纸」 whenever needed!
    STUDIO.draftOpen = (initialSideView === 'answers');
    STUDIO.draftBeforeAnswers = false;
    // Scheme D: default directly into active Answer Pen so user can BOTH write AND lookup seamlessly with zero mode switch!
    STUDIO.tool = STUDIO.lastDrawTool || 'answer-pen';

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
    resetPaperZoom();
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

    // Keep the recognition crop and its padding in unzoomed paper pixels.
    const zoom = STUDIO.paperZoom;
    const unscaledRect = el => {
      const r = el.getBoundingClientRect();
      return new DOMRect(r.left / zoom, r.top / zoom, r.width / zoom, r.height / zoom);
    };
    const pr = unscaledRect(paperEl);
    const scale = (STUDIO.paperBaseW > 0 && pr.width > 0) ? (pr.width / STUDIO.paperBaseW) : 1;

    // Collect non-eraser strokes in current paper CSS px with live block-anchored Y offsets
    const anchors = getPaperAnchorMap(paperEl, zoom);
    const strokeBoxes = [];
    for (const s of STUDIO.paperStrokes) {
      if (s.tool === 'eraser' || !s.pts?.length) continue;
      const { dx, dy } = paperStrokeOffset(s, scale, anchors);
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      const pts = s.pts.map(p => {
        const x = p.x * scale + dx, y = p.y * scale + dy;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        return { x, y };
      });
      strokeBoxes.push({ s, pts, minX, minY, maxX, maxY });
    }
    if (!strokeBoxes.length) return null;

    const regions = [];
    // Section A blanks — assign each nearby stroke STRICTLY to its closest blank to prevent cross-blank bleed!
    const blankEls = [...paperEl.querySelectorAll('.cet-blank')];
    const blankMeta = blankEls.map((el, idx) => {
      const b = paper.secAItems?.[idx];
      if (!b) return null;
      const r = unscaledRect(el);
      const bx = r.left - pr.left, by = r.top - pr.top, bw = r.width, bh = r.height;
      const padX = 56, padY = 26;
      return {
        b, bx, by, bw, bh,
        cx: bx + bw * 0.5, cy: by + bh * 0.5,
        rx0: Math.max(0, bx - padX), ry0: Math.max(0, by - padY),
        rx1: Math.min(pr.width, bx + bw + padX), ry1: Math.min(paperEl.offsetHeight, by + bh + padY),
        hits: [],
      };
    }).filter(Boolean);

    for (const sb of strokeBoxes) {
      const scx = (sb.minX + sb.maxX) * 0.5;
      const scy = (sb.minY + sb.maxY) * 0.5;
      let bestBm = null, bestDist = Infinity;
      for (const bm of blankMeta) {
        if (sb.maxX < bm.rx0 || sb.minX > bm.rx1 || sb.maxY < bm.ry0 || sb.minY > bm.ry1) continue;
        // Prefer vertical proximity strongly so strokes on adjacent lines never jump lines
        const dist = Math.hypot((scx - bm.cx) * 0.65, (scy - bm.cy) * 1.45);
        if (dist < bestDist) { bestDist = dist; bestBm = bm; }
      }
      if (bestBm) bestBm.hits.push(sb);
    }

    for (const bm of blankMeta) {
      if (!bm.hits.length) continue;
      // Expand box gently just enough to frame all assigned hits cleanly
      let rx0 = bm.rx0, ry0 = bm.ry0, rx1 = bm.rx1, ry1 = bm.ry1;
      for (const h of bm.hits) {
        rx0 = Math.min(rx0, Math.max(0, h.minX - 8));
        ry0 = Math.min(ry0, Math.max(0, h.minY - 8));
        rx1 = Math.max(rx1, Math.min(pr.width, h.maxX + 8));
        ry1 = Math.max(ry1, Math.min(paperEl.offsetHeight, h.maxY + 8));
      }
      regions.push({
        kind: 'secA', qnum: bm.b.qnum,
        label: `Section A 第${bm.b.qnum}空 (选词库字母 A-${paper.bankWords?.[paper.bankWords.length - 1]?.letter || 'L'})`,
        rx0, ry0, rx1, ry1,
        anchorBox: { x: bm.bx - rx0, y: bm.by - ry0, w: bm.bw, h: bm.bh, text: `___${bm.b.qnum}___` },
        hits: bm.hits,
      });
    }

    // Section B paragraph matching blocks
    const matchBlocks = [...paperEl.querySelectorAll('.cet-q-block[data-sec="B"]')];
    matchBlocks.forEach((el) => {
      const qn = Number(el.dataset.qnum);
      const q = (paper.secBQuestions || []).find(x => x.qnum === qn);
      if (!q || paper.answersB?.[qn]) return; // Skip already click-selected questions
      const r = unscaledRect(el);
      const rx0 = Math.max(0, r.left - pr.left - 24);
      const ry0 = Math.max(0, r.top - pr.top - 16);
      const rx1 = Math.min(pr.width, r.right - pr.left + 24);
      const ry1 = Math.min(paperEl.offsetHeight, r.bottom - pr.top + 16);
      const hits = strokeBoxes.filter(sb => sb.maxX >= rx0 && sb.minX <= rx1 && sb.maxY >= ry0 && sb.minY <= ry1);
      if (hits.length) {
        const optBoxes = [...el.querySelectorAll('.cet-match-btn')].map((oEl) => {
          const or = unscaledRect(oEl);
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
      const r = unscaledRect(el);
      const rx0 = Math.max(0, r.left - pr.left - 24);
      const ry0 = Math.max(0, r.top - pr.top - 16);
      const rx1 = Math.min(pr.width, r.right - pr.left + 24);
      const ry1 = Math.min(paperEl.offsetHeight, r.bottom - pr.top + 16);
      const hits = strokeBoxes.filter(sb => sb.maxX >= rx0 && sb.minX <= rx1 && sb.maxY >= ry0 && sb.minY <= ry1);
      if (hits.length) {
        const optBoxes = [...el.querySelectorAll('.cet-opt')].map((oEl, oi) => {
          const or = unscaledRect(oEl);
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

    // Section D: Translation cards (handwritten Chinese translation!)
    const transCards = [...paperEl.querySelectorAll('.cet-trans-card')];
    transCards.forEach((el) => {
      const qn = Number(el.dataset.qnum);
      const t = (paper.secDTrans || []).find(x => x.qnum === qn);
      if (!t) return;
      const r = unscaledRect(el);
      const rx0 = Math.max(0, r.left - pr.left - 16);
      const ry0 = Math.max(0, r.top - pr.top - 12);
      const rx1 = Math.min(pr.width, r.right - pr.left + 16);
      const ry1 = Math.min(paperEl.offsetHeight, r.bottom - pr.top + 36);
      const hits = strokeBoxes.filter(sb => sb.maxX >= rx0 && sb.minX <= rx1 && sb.maxY >= ry0 && sb.minY <= ry1);
      if (hits.length) {
        regions.push({
          kind: 'secD', qnum: t.qnum,
          label: `Section D 第${t.qnum}题 (手写中文译文)`,
          rx0, ry0, rx1, ry1,
          hits,
        });
      }
    });

    // Section E: Writing card (handwritten English essay!)
    const writeCard = paperEl.querySelector('.cet-write-card');
    if (writeCard && paper.secEWriting) {
      const r = unscaledRect(writeCard);
      const rx0 = Math.max(0, r.left - pr.left - 16);
      const ry0 = Math.max(0, r.top - pr.top - 12);
      const rx1 = Math.min(pr.width, r.right - pr.left + 16);
      const ry1 = Math.min(paperEl.offsetHeight, r.bottom - pr.top + 48);
      const hits = strokeBoxes.filter(sb => sb.maxX >= rx0 && sb.minX <= rx1 && sb.maxY >= ry0 && sb.minY <= ry1);
      if (hits.length) {
        regions.push({
          kind: 'secE', qnum: 99,
          label: `Section E 实战写作 (手写英文作文)`,
          rx0, ry0, rx1, ry1,
          hits,
        });
      }
    }

    if (!regions.length) return null;

    // Render crisp white composite grid canvas (Section E writing gets wide high-res card so multi-line English handwriting stays sharp!)
    const pad = 16;
    const hasWideWriting = regions.some(r => r.kind === 'secE' || r.kind === 'secD');
    const cardW = hasWideWriting ? 520 : 420;
    const cols = regions.length >= 2 ? 2 : 1;
    const cardHeights = regions.map(reg => {
      const rw = Math.max(1, reg.rx1 - reg.rx0);
      const rh = Math.max(1, reg.ry1 - reg.ry0);
      const sc = Math.min(1, (cardW - 24) / rw);
      return Math.max(reg.kind === 'secE' ? 220 : 118, Math.round(rh * sc) + 46);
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

    const isGradeOrRedStroke = (s) => {
      if (!s) return false;
      if (s.tool === 'grade-pen') return true;
      const hex = String(s.color || '').trim().toLowerCase();
      if (/^#[0-9a-f]{6}$/.test(hex)) {
        const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
        if (r >= 170 && g <= 95 && b <= 95) return true;
      }
      return false;
    };
    const gradePenQnums = new Set();
    regions.forEach(reg => {
      if (reg.hits?.some(h => isGradeOrRedStroke(h.s))) gradePenQnums.add(reg.qnum);
    });

    return {
      imageData: canvas.toDataURL('image/png'),
      secAQnums: regions.filter(r => r.kind === 'secA').map(r => r.qnum),
      secBQnums: regions.filter(r => r.kind === 'secB').map(r => r.qnum),
      secCQnums: regions.filter(r => r.kind === 'secC').map(r => r.qnum),
      secDQnums: regions.filter(r => r.kind === 'secD').map(r => r.qnum),
      hasSecE: regions.some(r => r.kind === 'secE'),
      gradePenQnums,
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
        showKeyToast('手写答案判分需连接个人 AI Key（离线可点「填入答案判分」或「手动对全卷答案」）', 'mid');
      }
      if (typeof openAISetup === 'function') openAISetup();
      return;
    }
    if (!STUDIO.paperStrokes.length) {
      if (autoSubmit) {
        if (typeof submitReadingExam === 'function') submitReadingExam();
      } else if (typeof showKeyToast === 'function') {
        showKeyToast('请先用顶部答题笔在卷面写上字母、勾选或译文再判分', 'mid');
      }
      return;
    }
    if (STUDIO.aiGradeBusy) return;

    const snap = buildHandwrittenRegionsSnapshot();
    if (!snap) {
      if (autoSubmit && typeof submitReadingExam === 'function') {
        submitReadingExam();
      } else if (typeof showKeyToast === 'function') {
        showKeyToast('未在题区检测到手写笔迹', 'mid');
      }
      return;
    }

    STUDIO.aiGradeBusy = true;
    const hwBtns = [...document.querySelectorAll('.rs-hw-grade-btn')];
    hwBtns.forEach(b => { b.disabled = true; b.dataset.oldTxt = b.textContent; b.textContent = '⏳ AI 正在识别手写并判分…'; });
    if (typeof showKeyToast === 'function') showKeyToast('✨ 正在请 AI 视觉识别卷面手写答案与译文…', '');

    try {
      const bankLetters = (paper.bankWords || []).map(w => `${w.letter}:${w.word}`).join(', ');
      const prompt = [
        '你是专业英语阅卷视觉识别专家。你的唯一任务是【忠实转写】图中用户在各题方框里手写的选项字母、勾选和译文。你不知道标准答案，严禁猜测题目对错！',
        '1) Section A 选词填空：忠实识别用户在空格附近手写的字母(A-L)或单词；Section B 段落匹配：识别手写的段落字母(A-F)或勾选；Section C 选择题：识别用户在选项 A/B/C/D 上圈选、打勾或手写的字母。',
        '2) 【极重要·selfGrade 严格规则】：',
        '   - 只有当你明确看到用户用【与答题笔不同的红色批改笔】在原答案上画了红斜线(/)、红叉(✕)表示做错，或仅画了红笔打勾(✓)自批时，才填写 selfGrade（"bad" 表示红笔划错/订正，"ok" 表示纯红笔打勾）。',
        '   - 如果卷面只有正常的蓝色/黑色答题笔迹、没有红笔自批符号，selfGrade 必须严格返回空对象 {}！绝不要因为用户写了字母就给 selfGrade 填 "ok"！',
        '3) Section D 翻译题：完整准确转写手写中文译文到 secD。',
        '4) Section E 写作题：完整准确转写手写英文作文到 secE。',
        '请只识别明确作答的题号（纯空白/普通阅读下划线省略），返回严格 JSON：',
        '{"secA":{"26":"G"},"secB":{"36":"B"},"secC":{"46":"A"},"selfGrade":{},"secD":{"51":"手写中文译文"},"secE":""}'
      ].join('\n');
      const out = await personalModel(prompt, {
        secA_questions: snap.secAQnums,
        secA_word_bank: bankLetters,
        secB_questions: snap.secBQnums,
        secC_questions: snap.secCQnums,
        secD_translation_questions: snap.secDQnums,
        has_secE_writing: snap.hasSecE,
      }, activeModel, null, snap.imageData, { thinking: 'high' });

      let filledCount = 0;
      const validLettersA = new Set((paper.bankWords || []).map(w => w.letter.toUpperCase()));
      if (out?.secA && typeof out.secA === 'object') {
        for (const [k, v] of Object.entries(out.secA)) {
          const qn = Number(k);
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
      if (out?.selfGrade && typeof out.selfGrade === 'object') {
        if (!paper.selfGradeMap) paper.selfGradeMap = {};
        for (const [k, v] of Object.entries(out.selfGrade)) {
          const qn = Number(k);
          const verdict = String(v || '').toLowerCase().trim();
          // Hard guard: only honor AI selfGrade when the question actually contains red/grade-pen strokes!
          // Never let AI hallucinate "ok" on normal blue/black handwriting to override the real answer key!
          if (!Number.isFinite(qn) || !snap.gradePenQnums?.has(qn)) continue;
          const alreadyHasPicked = Boolean(paper.answersA?.[qn] || paper.answersB?.[qn] || paper.answersC?.[qn]);
          if (verdict === 'bad' || (verdict === 'ok' && !alreadyHasPicked)) {
            paper.selfGradeMap[qn] = verdict;
            filledCount++;
          }
        }
      }
      if (out?.secD && typeof out.secD === 'object') {
        if (!paper.answersTrans) paper.answersTrans = {};
        for (const [k, v] of Object.entries(out.secD)) {
          const qn = Number(k);
          const txt = String(v || '').trim();
          if (txt.length >= 2 && paper.secDTrans?.some(t => t.qnum === qn)) {
            paper.answersTrans[qn] = txt;
            filledCount++;
          }
        }
      }
      if (typeof out?.secE === 'string' && out.secE.trim().length >= 10 && paper.secEWriting) {
        paper.writingAnswer = out.secE.trim();
        filledCount++;
      }

      if (filledCount > 0) {
        paper.started = true;
        paper.updatedAt = Date.now();
        if (typeof saveState === 'function') saveState();
        if (typeof renderCurrentSubject === 'function') renderCurrentSubject();
        if (typeof showKeyToast === 'function') {
          showKeyToast(`✨ 已识别 ${filledCount} 处手写答案/译文${autoSubmit ? '，正在自动判分并计入经验…' : ''}`, 'ok');
        }
        if (autoSubmit && typeof submitReadingExam === 'function') {
          setTimeout(() => submitReadingExam(), 260);
        }
      } else {
        if (typeof showKeyToast === 'function') {
          showKeyToast(autoSubmit ? '未识别到明确手写答案，将按已点选内容直接判分' : '未识别到明确手写答案或译文，请写得清晰些再试', 'mid');
        }
        if (autoSubmit && typeof submitReadingExam === 'function') submitReadingExam();
      }
    } catch (err) {
      if (typeof showKeyToast === 'function') {
        showKeyToast('AI 识别手写失败：' + (err?.message || '请检查 AI 配置与视觉模型支持'), 'no');
      }
    } finally {
      STUDIO.aiGradeBusy = false;
      hwBtns.forEach(b => { b.disabled = false; b.textContent = b.dataset.oldTxt || '✍️ 手写答案判分'; });
    }
  }

  function getXrayTabEdge() {
    const manual = typeof state !== 'undefined' ? state.rsPeekEdge : null;
    if (manual === 'left' || manual === 'right') return manual;
    // Default LEFT edge in Fullscreen Reading Studio (right hand writes, left thumb presses 译)
    // and on narrow screens; auto-mirrors to RIGHT if paper swapped left; non-FS desktop keeps RIGHT to avoid Day sidebar.
    if (STUDIO.fs && window.innerWidth >= 720) {
      return STUDIO.paperSide === 'left' ? 'right' : 'left';
    }
    if (window.innerWidth >= 960) return 'right';
    return 'left';
  }

  function getXrayTabYPct() {
    const saved = typeof state !== 'undefined' ? Number(state.rsPeekY) : NaN;
    if (Number.isFinite(saved) && saved >= 12 && saved <= 93) return saved;
    return 86; // Lower-edge ergonomic resting zone (red box position)
  }

  function ensureXrayEdgeGlow() {
    if (STUDIO.xrayGlowEl && document.body.contains(STUDIO.xrayGlowEl)) return STUDIO.xrayGlowEl;
    const g = document.createElement('div');
    g.id = 'rsXrayEdgeGlow';
    g.className = 'rs-xray-edge-glow';
    g.setAttribute('aria-hidden', 'true');
    document.body.appendChild(g);
    STUDIO.xrayGlowEl = g;
    return g;
  }

  function setEdgeGlowState(edge, visible, yPct) {
    const g = ensureXrayEdgeGlow();
    g.style.setProperty('--glow-y', (Number.isFinite(yPct) ? yPct : getXrayTabYPct()) + '%');
    g.classList.toggle('glow-left', edge === 'left');
    g.classList.toggle('glow-right', edge === 'right');
    g.classList.toggle('visible', Boolean(visible));
  }

  function findScrollStabilityAnchor() {
    const sc = document.querySelector('.stage-scroll');
    const paper = document.querySelector('#stage .cet-paper:not(.pe-paper)');
    if (!sc || !paper) return null;
    const scRect = sc.getBoundingClientRect();
    const bar = document.getElementById('rsToolbar');
    const top = Math.max(0, scRect.top, bar?.getBoundingClientRect().bottom || 0);
    const nodes = paper.querySelectorAll(PAPER_INK_ANCHOR_SEL);
    for (const block of nodes) {
      const r = block.getBoundingClientRect();
      if (r.height <= 0 || r.bottom <= top + 12) continue;
      let anchor = block;
      if (block.matches('.cet-passage > p')) {
        // A visible paragraph can start many sentences above the viewport.
        // Keep the first visible line, not the top of that paragraph, in place.
        for (const word of block.querySelectorAll('.rs-w, .cet-blank')) {
          const wr = word.getBoundingClientRect();
          if (wr.bottom <= top + 8 || wr.right <= scRect.left || wr.left >= scRect.right) continue;
          anchor = word;
          break;
        }
      }
      return { sc, anchor, top: anchor.getBoundingClientRect().top };
    }
    return null;
  }

  function restoreReadingPosition(lock) {
    if (!lock?.anchor.isConnected) return;
    const delta = lock.anchor.getBoundingClientRect().top - lock.top;
    if (Math.abs(delta) > 0.5) paperScrollTarget(lock.sc).scrollTop += delta;
  }

  function runXrayLayoutSyncLoop(scrollLock) {
    if (STUDIO.xraySyncRaf) cancelAnimationFrame(STUDIO.xraySyncRaf);
    const startTs = performance.now();
    const step = (now) => {
      restoreReadingPosition(scrollLock);
      if (STUDIO.paperStrokes.length) redrawPaperCanvas();
      if (now - startTs < 290) {
        STUDIO.xraySyncRaf = requestAnimationFrame(step);
      } else {
        STUDIO.xraySyncRaf = 0;
        if (STUDIO.paperStrokes.length) redrawPaperCanvas();
      }
    };
    restoreReadingPosition(scrollLock);
    STUDIO.xraySyncRaf = requestAnimationFrame(step);
  }

  function syncXrayVisualState() {
    const active = Boolean(STUDIO.xrayPeeking || STUDIO.xrayPalmHold || STUDIO.xrayLocked || STUDIO.xraySpaceHold);
    const wasActive = document.body.classList.contains('rs-xray-active');
    const scrollLock = (wasActive !== active) ? findScrollStabilityAnchor() : null;

    document.body.classList.toggle('rs-xray-active', active);
    document.body.classList.toggle('rs-xray-locked', Boolean(STUDIO.xrayLocked));

    const tab = STUDIO.xrayTabEl || document.getElementById('rsXrayTab');
    const edge = getXrayTabEdge();
    if (tab) {
      tab.classList.toggle('active', active);
      tab.classList.toggle('locked', Boolean(STUDIO.xrayLocked));
      tab.setAttribute('aria-pressed', String(active));
    }
    const paperVisible = Boolean(tab && !tab.hidden);
    setEdgeGlowState(edge, paperVisible && active, getXrayTabYPct());

    if (wasActive !== active) {
      runXrayLayoutSyncLoop(scrollLock);
    }
  }

  function ensureXrayTab() {
    if (STUDIO.xrayTabEl && document.body.contains(STUDIO.xrayTabEl)) return STUDIO.xrayTabEl;
    ensureXrayEdgeGlow();
    const btn = document.createElement('button');
    btn.id = 'rsXrayTab';
    btn.type = 'button';
    btn.className = 'rs-xray-tab';
    btn.hidden = true;
    btn.textContent = '译';
    btn.title = '按住透视全篇译文（防剧透 · 支持左手按住右手同时书写）· 轻点常驻 · 上下可拖调高度 · 向内拖离边框自动吸至对侧 · 桌面可按住空格';
    btn.setAttribute('aria-label', '按住透视中文译文');

    let downTime = 0;
    let startX = 0;
    let startY = 0;
    let origEdge = 'left';
    let origTopPx = 0;
    let pointerId = null;
    let thumb = false;
    let wasLocked = false;
    let moved = false;
    let curY = 0;
    let snapTargetEdge = 'left';
    let snapAnim = null;

    const resetDragVisuals = () => {
      btn.classList.remove('dragging', 'detached');
      btn.style.transform = '';
      btn.style.left = '';
      btn.style.right = '';
    };

    const getSnapThreshold = () => Math.max(82, Math.min(230, window.innerWidth * 0.20));

    const glideToEdge = (from, edge) => {
      if (!from || typeof btn.animate !== 'function') return;
      const to = btn.getBoundingClientRect();
      // Match the floating circle at release, including its size. A right-docked
      // button grows towards the left so its right edge is the reference point.
      const dx = edge === 'left' ? from.left - to.left : from.right - to.right;
      const dy = (from.top + from.bottom - to.top - to.bottom) / 2;
      const distance = Math.hypot(dx, dy);
      if (distance < 2 && from.width === to.width) return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const duration = reduced ? 120 : Math.min(560, 250 + distance * 0.4);
      const anim = btn.animate([
        {
          transform: `translate3d(${dx}px, calc(-50% + ${dy}px), 0)`,
          width: from.width + 'px', height: from.height + 'px', borderRadius: '50%',
        },
        {
          transform: 'translate3d(0, -50%, 0)',
          width: to.width + 'px', height: to.height + 'px',
          borderRadius: edge === 'left' ? '0 13px 13px 0' : '13px 0 0 13px',
        },
      ], { duration, easing: 'cubic-bezier(0.33, 0.04, 0.25, 1)' });
      snapAnim = anim;
      anim.onfinish = anim.oncancel = () => { if (snapAnim === anim) snapAnim = null; };
    };

    // Prevent browser touch-gesture / multi-touch pinch interference while left thumb holds 译 and right hand writes!
    btn.addEventListener('touchstart', (e) => {
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    const onWinMove = (e) => {
      if (pointerId === null || e.pointerId !== pointerId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const holding = thumb && Date.now() - downTime >= 210;
      if (!moved && thumb && STUDIO.activeInkPointers.size) return;
      if (!moved && Math.hypot(dx, dy) > (holding ? 26 : 10)) {
        moved = true;
        STUDIO.xrayPeeking = false;
        STUDIO.xrayPalmHold = false;
        STUDIO.xrayLocked = wasLocked;
        syncXrayVisualState();
        btn.classList.add('dragging');
        try { btn.setPointerCapture(pointerId); } catch {}
      }
      if (!moved) return;

      const vh = window.innerHeight || 800;
      const vw = window.innerWidth || 1200;
      curY = Math.max(66, Math.min(vh - 34, origTopPx + dy));
      const yPct = (curY / vh) * 100;
      btn.style.top = yPct.toFixed(2) + '%';

      const inward = origEdge === 'left' ? Math.max(0, e.clientX - 13) : Math.max(0, (vw - 13) - e.clientX);
      const threshold = getSnapThreshold();

      if (inward > 18) {
        btn.classList.add('detached');
        const curX = Math.max(20, Math.min(vw - 20, e.clientX));
        btn.style.left = curX + 'px';
        btn.style.right = 'auto';
        btn.style.transform = 'translate3d(-50%, -50%, 0)';
      } else {
        btn.classList.remove('detached');
        btn.style.left = '';
        btn.style.right = '';
        btn.style.transform = '';
      }

      const nextTarget = inward >= threshold ? (origEdge === 'left' ? 'right' : 'left') : origEdge;
      snapTargetEdge = nextTarget;
      if (nextTarget !== origEdge) {
        setEdgeGlowState(nextTarget, true, yPct);
      } else {
        setEdgeGlowState(origEdge, Boolean(wasLocked), yPct);
      }
    };

    const detachWinListeners = () => {
      window.removeEventListener('pointermove', onWinMove);
      window.removeEventListener('pointerup', onWinUp);
      window.removeEventListener('pointercancel', onWinCancel);
    };

    const finishPointer = (e, cancelled) => {
      if (pointerId === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== pointerId) return;
      const pid = pointerId;
      pointerId = null;
      detachWinListeners();
      try { if (btn.hasPointerCapture && btn.hasPointerCapture(pid)) btn.releasePointerCapture(pid); } catch {}

      const releaseRect = moved ? btn.getBoundingClientRect() : null;
      const didMove = moved;
      const finalEdge = cancelled ? origEdge : snapTargetEdge;
      resetDragVisuals();

      if (cancelled) {
        STUDIO.xrayPeeking = false;
        STUDIO.xrayLocked = wasLocked;
        if (!didMove && thumb && !wasLocked) {
          // Palm rejection can arrive BEFORE the first pen event. Give the pen
          // time to take over, including when the user writes on the draft.
          STUDIO.xrayPalmHold = true;
          syncXrayVisualState();
          scheduleXrayPalmRelease(Date.now() - STUDIO.lastPenAt < 550 ? 1500 : 600);
          return;
        }
        syncXrayTabPosition();
        if (didMove) glideToEdge(releaseRect, origEdge);
        return;
      }

      if (didMove) {
        const vh = window.innerHeight || 800;
        const yPct = Math.round(Math.max(12, Math.min(93, (curY / vh) * 100)) * 10) / 10;
        if (typeof state !== 'undefined') {
          state.rsPeekY = yPct;
          if (finalEdge !== origEdge) state.rsPeekEdge = finalEdge;
          if (typeof saveState === 'function') saveState();
        }
        STUDIO.xrayPeeking = false;
        STUDIO.xrayPalmHold = false;
        STUDIO.xrayLocked = wasLocked;
        syncXrayTabPosition();

        glideToEdge(releaseRect, finalEdge);
        return;
      }

      const heldMs = Date.now() - downTime;
      STUDIO.xrayPeeking = false;
      STUDIO.xrayPalmHold = false;
      clearTimeout(STUDIO.xrayPalmTimer);
      if (heldMs >= 210 || (thumb && STUDIO.activeInkPointers.size)) {
        STUDIO.xrayLocked = false;
        if (thumb) {
          // Some digitizers report a synthetic up instead of cancel just before pen-down.
          STUDIO.xrayPalmHold = true;
          scheduleXrayPalmRelease(120);
        }
      } else {
        STUDIO.xrayLocked = !wasLocked;
      }
      syncXrayVisualState();
      if (typeof playSfx === 'function') playSfx('flip');
    };

    const onWinUp = (e) => finishPointer(e, false);
    const onWinCancel = (e) => finishPointer(e, true);

    btn.addEventListener('pointerdown', (e) => {
      if (pointerId !== null || (e.button !== 0 && e.pointerType === 'mouse')) return;
      e.preventDefault();
      e.stopPropagation();
      if (snapAnim) { try { snapAnim.cancel(); } catch {} snapAnim = null; }
      resetDragVisuals();
      clearTimeout(STUDIO.xrayPalmTimer);
      STUDIO.xrayPalmHold = false;

      pointerId = e.pointerId;
      thumb = e.pointerType === 'touch';
      downTime = Date.now();
      startX = e.clientX;
      startY = e.clientY;
      origEdge = getXrayTabEdge();
      snapTargetEdge = origEdge;
      const r = btn.getBoundingClientRect();
      origTopPx = r.top + r.height / 2;
      curY = origTopPx;
      wasLocked = STUDIO.xrayLocked;
      moved = false;
      // Capture only this contact. Other pointers remain available to both canvases.
      try { btn.setPointerCapture(pointerId); } catch {}
      window.addEventListener('pointermove', onWinMove);
      window.addEventListener('pointerup', onWinUp);
      window.addEventListener('pointercancel', onWinCancel);
      STUDIO.xrayPeeking = true;
      syncXrayVisualState();
      if (typeof haptic === 'function') haptic('tap', 'touch');
    });

    btn.addEventListener('lostpointercapture', e => {
      if (e.pointerId === pointerId) finishPointer(e, !moved);
    });

    document.body.appendChild(btn);
    STUDIO.xrayTabEl = btn;
    return btn;
  }

  function syncXrayTabPosition() {
    const paperEl = document.querySelector('#stage .cet-paper');
    const hasXrayLines = Boolean(paperEl && paperEl.querySelector('.rs-xray-cn, .rs-xray-opt-cn'));
    const tab = hasXrayLines ? ensureXrayTab() : (STUDIO.xrayTabEl || document.getElementById('rsXrayTab'));
    if (!tab) return;
    // Always clear any stray drag inline styles so tab is guaranteed flush against the border
    tab.classList.remove('dragging', 'detached');
    tab.style.transform = '';
    tab.style.left = '';
    tab.style.right = '';
    if (!hasXrayLines) {
      tab.hidden = true;
      STUDIO.xrayPeeking = false;
      STUDIO.xrayLocked = false;
      STUDIO.xraySpaceHold = false;
      setEdgeGlowState('left', false, 86);
      syncXrayVisualState();
      return;
    }
    const edge = getXrayTabEdge();
    const yPct = getXrayTabYPct();
    tab.style.top = yPct + '%';
    tab.classList.toggle('on-left', edge === 'left');
    tab.classList.toggle('on-right', edge === 'right');
    tab.hidden = false;
    syncXrayVisualState();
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
      document.querySelector('#stage .cet-paper:not(.pe-paper)')
    );

    if (!isReadingPaper) {
      resetPaperZoom();
      closeReadingPopover();
      closeWritingZoomStudio(false);
      hidePaperInkLayers();
      STUDIO.xrayPeeking = false;
      STUDIO.xrayPalmHold = false;
      clearTimeout(STUDIO.xrayPalmTimer);
      STUDIO.xrayLocked = false;
      STUDIO.xraySpaceHold = false;
      syncXrayTabPosition();
      syncPaperScrollRails(false);
      syncAndroidReadingSelectGuard();
      if (STUDIO.fs) exitReadingStudio(false);
      return;
    }

    const pid = `${state.subject}:${activeReadingPaper.id || 'cur'}`;
    if (STUDIO.paperId !== pid) resetPaperZoom();
    const paperEl = document.querySelector('#stage .cet-paper:not(.pe-paper)');
    tokenizeReadingWords(paperEl);
    mountPaperInkLayer(paperEl);

    if (STUDIO.paperId !== pid) {
      STUDIO.sideView = 'draft';
      STUDIO.xrayLocked = false;
      loadInkForPaper(pid).then(() => updateSectionCheckButtons());
    } else {
      redrawPaperCanvas();
      updateSectionCheckButtons();
      // Preserve an open translation popover across non-navigating in-place paper refreshes
      if (STUDIO.popoverEl && !STUDIO.popoverEl.hidden) {
        const sc = document.querySelector('.stage-scroll');
        STUDIO.popoverOpenedAt = Date.now();
        if (sc) STUDIO.popoverScrollTop = sc.scrollTop;
      }
    }

    if (STUDIO.fs) {
      ensureStudioChrome();
      applyStudioLayoutState();
    }
    syncXrayTabPosition();
    syncAndroidReadingSelectGuard();
  }

  // Track pen hover/approach globally so hardware palm-rejection cancelling left thumb on 译 never snaps X-Ray shut!
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'pen') STUDIO.lastPenAt = Date.now();
  }, { passive: true, capture: true });
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') STUDIO.lastPenAt = Date.now();
  }, { passive: true, capture: true });
  document.addEventListener('focusin', syncAndroidReadingSelectGuard, true);
  document.addEventListener('focusout', () => setTimeout(syncAndroidReadingSelectGuard, 30), true);

  /* -------------------- 9. GLOBAL EVENT DELEGATION (CLICK WORD / DRAG SENTENCE / ESC) -------------------- */
  document.addEventListener('click', (e) => {
    const elTarget = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
    if (!elTarget?.closest?.('.rs-hw-tip-wrap')) {
      document.querySelectorAll('.rs-hw-tip-wrap.tip-open').forEach(w => w.classList.remove('tip-open'));
    }
    if (!elTarget?.closest?.('#rsToolSubPop, #rsToolbar, #rsWzPen, .dd-wheel-trigger')) closeToolSubPopover();
    if (elTarget?.closest?.('#rsPopover, #rsToolSubPop, #rsWzPen, .dd-wheel-trigger, #keyToast, #netToast')) return;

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
    if (document.body.classList.contains('rs-phrase-dragging')) return;
    const paperEl = document.querySelector('#stage .cet-paper');
    if (!paperEl) return;
    clearTimeout(STUDIO.selTimer);
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      STUDIO.selTimer = setTimeout(handleReadingSelectionCheck, 220);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const paperEl = document.querySelector('#stage .cet-paper');
      const modalOpen = document.querySelector('.modal-bg.open');
      const tag = (e.target?.tagName || '').toUpperCase();
      const editable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;
      if (paperEl && paperEl.querySelector('.rs-xray-cn, .rs-xray-opt-cn') && !modalOpen && !editable) {
        // Prevent browser page-down scroll on BOTH initial press AND auto-repeat while holding Space!
        e.preventDefault();
        e.stopPropagation();
        if (!STUDIO.xraySpaceHold) {
          STUDIO.xraySpaceHold = true;
          syncXrayVisualState();
        }
        return;
      }
    }
    if (e.key !== 'Escape') return;
    if (STUDIO.xrayLocked) {
      STUDIO.xrayLocked = false;
      syncXrayVisualState();
      return;
    }
    const subPop = document.getElementById('rsToolSubPop');
    if (subPop && !subPop.hidden) {
      e.stopPropagation();
      closeToolSubPopover();
      return;
    }
    const wzOv = document.getElementById('rsWriteZoomOverlay');
    if (wzOv && !wzOv.hidden) {
      e.stopPropagation();
      closeWritingZoomStudio(true);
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

  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && STUDIO.xraySpaceHold) {
      STUDIO.xraySpaceHold = false;
      syncXrayVisualState();
    }
  }, true);

  window.addEventListener('blur', () => {
    if (STUDIO.xraySpaceHold || STUDIO.xrayPeeking || STUDIO.xrayPalmHold) {
      clearTimeout(STUDIO.xrayPalmTimer);
      STUDIO.xrayPalmHold = false;
      STUDIO.xraySpaceHold = false;
      STUDIO.xrayPeeking = false;
      syncXrayVisualState();
    }
  });

  window.addEventListener('resize', () => {
    closeReadingPopover();
    if (document.querySelector('#stage .cet-paper:not(.pe-paper)')) {
      redrawPaperCanvas();
      if (STUDIO.fs && STUDIO.draftOpen) redrawDraftCanvas();
      applyStudioLayoutState();
      syncXrayTabPosition();
    }
    if (WZ.open) {
      updateWritingZoomMetrics();
      redrawWritingZoomCanvas();
    }
  });

  document.addEventListener('scroll', (e) => {
    if (STUDIO.popoverEl && !STUDIO.popoverEl.hidden && e.target && e.target.classList?.contains('stage-scroll')) {
      if (Date.now() - STUDIO.popoverOpenedAt < 280) return;
      if (Math.abs(e.target.scrollTop - STUDIO.popoverScrollTop) < 18) return;
      closeReadingPopover();
    }
  }, true);

  /* -------------------- 10. FULLSCREEN WRITING ZOOM STUDIO (PAGE-FILLING CENTERED PAPER + 120Hz BEZIER INK) -------------------- */
  const WZ = {
    open: false,
    tool: 'pen', // 'pen' | 'eraser'
    promptOpen: false,
    baseBox: null, // { left, top, width } in paper base coords for w_input
    lineH: 56,
    scrollRaf: 0,
  };

  function computeZoomLineHeight(ov) {
    const sc = ov?.querySelector('#rsWzScroll');
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const scH = sc ? sc.clientHeight : Math.max(360, vh - 116);
    const isNarrowPhone = vw <= 520;
    const minLh = isNarrowPhone ? 42 : 48;
    const maxLh = isNarrowPhone ? 54 : (scH > 950 ? 78 : 64);
    const availFor10 = Math.max(320, scH - 36);
    return Math.max(minLh, Math.min(maxLh, Math.floor(availFor10 / 10)));
  }

  function updateWritingZoomMetrics() {
    const ov = document.getElementById('rsWriteZoomOverlay');
    const paper = typeof activeReadingPaper !== 'undefined' ? activeReadingPaper : null;
    if (!ov || ov.hidden || !paper?.secEWriting) return;
    const writeRows = Number(paper._rows?.write) || 10;
    const lh = computeZoomLineHeight(ov);
    WZ.lineH = lh;
    ov.style.setProperty('--wz-lh', lh + 'px');
    const sheetH = writeRows * lh + 18;
    const surf = ov.querySelector('#rsWzSurface');
    const inner = surf?.querySelector('.rs-wz-paper, .rs-wz-ta');
    if (inner) inner.style.minHeight = sheetH + 'px';
    const ph = surf?.querySelector('.rs-lined-ph');
    if (ph) ph.style.lineHeight = lh + 'px';
    const ro = surf?.querySelector('.rs-lined-readonly-txt');
    if (ro) ro.style.lineHeight = lh + 'px';

    const sw = surf ? (surf.clientWidth || surf.getBoundingClientRect().width) : Math.min(1160, window.innerWidth - 96);
    const { html, wordsPerRow } = buildWritingGutterHtml(writeRows, sw, lh, 'rs-wz-grow');
    const gutter = ov.querySelector('.rs-wz-gutter');
    if (gutter) gutter.innerHTML = html;

    const infoEl = ov.querySelector('#rsWzDockInfo');
    if (infoEl) {
      const isKb = typeof getWritingPaperLineMode === 'function' && getWritingPaperLineMode() === 'keyboard';
      const wc = isKb ? countEssayWords(paper.writingAnswer || '') : 0;
      infoEl.textContent = isKb
        ? `📝 放大作文纸 · ${writeRows} 行（约 ${wordsPerRow} 词/行 · 已写 ${wc} 词）`
        : `📝 放大专注作文纸 · ${writeRows} 行（约 ${wordsPerRow} 词/行 · 笔迹 1:1 同步原卷）`;
    }
  }

  function captureMainWritingBaseBox() {
    const paperEl = document.querySelector('#stage .cet-paper');
    const wiEl = paperEl?.querySelector('.cet-write-input');
    if (!paperEl || !wiEl) return null;
    const pr = paperEl.getBoundingClientRect();
    const wr = wiEl.getBoundingClientRect();
    if (!pr.width || !wr.width) return null;
    const sc = paperInkScale(pr.width);
    const inv = sc > 0 ? (1 / sc) : 1;
    return {
      left: (wr.left - pr.left) * inv,
      top: (wr.top - pr.top) * inv,
      width: Math.max(100, wr.width * inv),
      rowH: 36 * STUDIO.paperZoom * inv,
      padTop: 6 * STUDIO.paperZoom * inv,
    };
  }

  function ensureWritingZoomCanvases() {
    let committed = document.getElementById('rsWzCommittedCanvas');
    if (!committed) {
      committed = document.createElement('canvas');
      committed.id = 'rsWzCommittedCanvas';
      committed.className = 'rs-wz-canvas';
      committed.hidden = true;
      document.body.appendChild(committed);
    }
    let live = document.getElementById('rsWzLiveCanvas');
    if (!live) {
      live = document.createElement('canvas');
      live.id = 'rsWzLiveCanvas';
      live.className = 'rs-wz-canvas live';
      live.hidden = true;
      document.body.appendChild(live);
    }
    return { committed, live };
  }

  function hideWritingZoomCanvases() {
    const c = document.getElementById('rsWzCommittedCanvas');
    const l = document.getElementById('rsWzLiveCanvas');
    if (c) c.hidden = true;
    if (l) { l.hidden = true; l.classList.remove('drawing'); }
  }

  function getWritingZoomGeometry() {
    const ov = document.getElementById('rsWriteZoomOverlay');
    const scrollEl = ov?.querySelector('#rsWzScroll');
    const surfaceEl = ov?.querySelector('#rsWzSurface');
    if (!ov || ov.hidden || !scrollEl || !surfaceEl || !WZ.baseBox) return null;
    const vr = scrollEl.getBoundingClientRect();
    const sr = surfaceEl.getBoundingClientRect();
    if (!vr.width || !vr.height || !sr.width) return null;
    return { vr, sr, scrollEl, surfaceEl };
  }

  function syncWritingZoomCanvases() {
    const geo = getWritingZoomGeometry();
    if (!geo) { hideWritingZoomCanvases(); return null; }
    const { committed, live } = ensureWritingZoomCanvases();
    const isKb = typeof getWritingPaperLineMode === 'function' && getWritingPaperLineMode() === 'keyboard';
    // Restrict canvas strictly to #rsWzSurface horizontally and #rsWzScroll vertically:
    // 1) Physically prevents any stroke from drawing/extruding outside the lined writing sheet!
    // 2) Lets left gutter & right edge scroll smoothly with 1 finger without accidental ink!
    const cLeft = Math.max(Math.round(geo.vr.left), Math.round(geo.sr.left));
    const cRight = Math.min(Math.round(geo.vr.right), Math.round(geo.sr.right));
    const cTop = Math.round(geo.vr.top);
    const cBottom = Math.round(geo.vr.bottom);
    const w = Math.max(1, cRight - cLeft);
    const h = Math.max(1, cBottom - cTop);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    for (const cvs of [committed, live]) {
      cvs.hidden = isKb;
      cvs.style.left = cLeft + 'px';
      cvs.style.top = cTop + 'px';
      cvs.style.width = w + 'px';
      cvs.style.height = h + 'px';
      if (cvs.width !== cw || cvs.height !== ch) {
        cvs.width = cw;
        cvs.height = ch;
      }
    }
    live.classList.toggle('drawing', !isKb);
    const canvasBox = { left: cLeft, top: cTop, width: w, height: h };
    return { committed, live, ...geo, canvasBox, w, h, dpr, isKb };
  }

  function isStrokeInsideWriting(s) {
    if (!s || !s.pts?.length || !WZ.baseBox) return false;
    if (s.anchorId === 'w_input') return true;
    const p0 = s.pts[0];
    return p0.x >= WZ.baseBox.left - 18 && p0.x <= WZ.baseBox.left + WZ.baseBox.width + 18 && p0.y >= WZ.baseBox.top - 16;
  }

  function mapPaperStrokeToZoom(s, sr, canvasBox) {
    const b = WZ.baseBox;
    const rowH = b.rowH || 36;
    const padTop = b.padTop ?? 6;
    const scaleX = sr.width / b.width;
    const scaleY = (WZ.lineH || 56) / rowH;
    const ox = sr.left - canvasBox.left;
    const oy = sr.top - canvasBox.top;
    const lh = WZ.lineH || 56;
    if (s.wPts && s.wPts.length) {
      return {
        ...s,
        width: (s.width || 2.2) * ((scaleX + (lh / 36)) * 0.5),
        pts: s.wPts.map(p => ({
          x: ox + p.nx * sr.width,
          y: oy + 8 + p.row * lh,
        })),
      };
    }
    return {
      ...s,
      width: (s.width || 2.2) * ((scaleX + scaleY) * 0.5),
      pts: s.pts.map(p => ({
        x: ox + (p.x - b.left) * scaleX,
        y: oy + 8 + ((p.y - b.top - padTop) / rowH) * lh,
      })),
    };
  }

  function redrawWritingZoomCanvas() {
    if (!WZ.open) return;
    syncLinedPaperPlaceholders();
    const vp = syncWritingZoomCanvases();
    if (!vp || vp.isKb) return;
    const { committed, sr, canvasBox, w, h, dpr } = vp;
    const ctx = committed.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const s of STUDIO.paperStrokes) {
      if (!isStrokeInsideWriting(s)) continue;
      const mapped = mapPaperStrokeToZoom(s, sr, canvasBox);
      drawSmoothStroke(ctx, mapped, 1, 0, 0, 0);
    }
  }

  function bindWritingZoomInk(liveCanvas) {
    if (!liveCanvas || liveCanvas.dataset.wzBound === '1') return;
    liveCanvas.dataset.wzBound = '1';

    let activeStroke = null;
    let activePid = null;
    let activeType = '';
    let zVpLeft = 0, zVpTop = 0, zVpW = 0, zVpH = 0, zDpr = 1;
    let zSrLeft = 0, zSrTop = 0, zSrW = 1;
    let lastDrawPt = null, lastMidPt = null;
    const touches = new Map();
    let twoFingerY = null;

    const toWriteNorm = (clientX, clientY) => {
      const clampedX = Math.max(zSrLeft + 1, Math.min(zSrLeft + zSrW - 1, clientX));
      return {
        nx: Math.max(0.002, Math.min(0.998, (clampedX - zSrLeft) / zSrW)),
        row: (clientY - zSrTop - 8) / (WZ.lineH || 56),
      };
    };

    const toPaperPt = (clientX, clientY) => {
      const b = WZ.baseBox;
      const rowH = b.rowH || 36;
      const padTop = b.padTop ?? 6;
      const wn = toWriteNorm(clientX, clientY);
      return {
        x: b.left + wn.nx * b.width,
        y: b.top + padTop + wn.row * rowH,
      };
    };

    const strokeInc = (ctx, vx, vy, cfg, drawWidth) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (cfg.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.lineWidth = drawWidth;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = cfg.alpha ?? 0.95;
        ctx.strokeStyle = cfg.color || STUDIO.answerPenColor;
        ctx.lineWidth = drawWidth;
      }
      ctx.beginPath();
      if (!lastDrawPt) {
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + 0.1, vy + 0.1);
        lastDrawPt = { x: vx, y: vy };
        lastMidPt = { x: vx, y: vy };
      } else {
        const mx = (lastDrawPt.x + vx) * 0.5;
        const my = (lastDrawPt.y + vy) * 0.5;
        ctx.moveTo(lastMidPt.x, lastMidPt.y);
        ctx.quadraticCurveTo(lastDrawPt.x, lastDrawPt.y, mx, my);
        lastDrawPt = { x: vx, y: vy };
        lastMidPt = { x: mx, y: my };
      }
      ctx.stroke();
      ctx.restore();
    };

    liveCanvas.addEventListener('touchstart', (e) => {
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    liveCanvas.addEventListener('wheel', (e) => {
      const sc = document.getElementById('rsWzScroll');
      if (sc) sc.scrollTop += e.deltaY;
    }, { passive: true });

    liveCanvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (!WZ.open || !WZ.baseBox) return;
      closeToolSubPopover();

      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, e.clientY);
        if (touches.size >= 2 && activeType !== 'pen') {
          if (activeStroke && STUDIO.paperStrokes.length && STUDIO.paperStrokes[STUDIO.paperStrokes.length - 1] === activeStroke) {
            STUDIO.paperStrokes.pop();
          }
          activeStroke = null; activePid = null; activeType = '';
          const lc = liveCanvas.getContext('2d');
          lc.setTransform(1, 0, 0, 1, 0, 0);
          lc.clearRect(0, 0, liveCanvas.width, liveCanvas.height);
          const ys = [...touches.values()];
          twoFingerY = (ys[0] + ys[1]) * 0.5;
          return;
        }
      }

      if (activePid !== null) {
        if (e.pointerType === 'pen' && activeType !== 'pen') {
          if (activeStroke && STUDIO.paperStrokes.length && STUDIO.paperStrokes[STUDIO.paperStrokes.length - 1] === activeStroke) {
            STUDIO.paperStrokes.pop();
          }
          activeStroke = null; activePid = null; activeType = '';
          const lc = liveCanvas.getContext('2d');
          lc.setTransform(1, 0, 0, 1, 0, 0);
          lc.clearRect(0, 0, liveCanvas.width, liveCanvas.height);
        } else {
          return;
        }
      }

      const vp = syncWritingZoomCanvases();
      if (!vp || vp.isKb) return;
      if (e.clientY < vp.sr.top - 2 || e.clientY > vp.sr.bottom + 2) return;
      e.preventDefault();
      e.stopPropagation();

      zVpLeft = vp.canvasBox.left; zVpTop = vp.canvasBox.top; zVpW = vp.w; zVpH = vp.h; zDpr = vp.dpr;
      zSrLeft = vp.sr.left; zSrTop = vp.sr.top; zSrW = Math.max(1, vp.sr.width);

      const cfg = WZ.tool === 'eraser'
        ? { tool: 'eraser', color: '#000', width: 20, alpha: 1 }
        : { tool: 'pen', color: STUDIO.answerPenColor, width: STUDIO.answerPenWidth, alpha: 0.95 };

      activePid = e.pointerId;
      activeType = e.pointerType || '';
      try { liveCanvas.setPointerCapture(e.pointerId); } catch {}
      activeStroke = {
        ...cfg,
        pts: [toPaperPt(e.clientX, e.clientY)],
        wPts: [toWriteNorm(e.clientX, e.clientY)],
        anchorId: 'w_input',
        anchorBaseTop: WZ.baseBox.top,
      };
      STUDIO.paperStrokes.push(activeStroke);
      syncLinedPaperPlaceholders();
      lastDrawPt = null; lastMidPt = null;

      const avgScale = ((zSrW / WZ.baseBox.width) + ((WZ.lineH || 56) / (WZ.baseBox.rowH || 36))) * 0.5;
      const drawW = (cfg.width || 2.2) * avgScale;
      const ctx = cfg.tool === 'eraser' ? vp.committed.getContext('2d') : liveCanvas.getContext('2d');
      ctx.setTransform(zDpr, 0, 0, zDpr, 0, 0);
      const cx0 = Math.max(zSrLeft + 1, Math.min(zSrLeft + zSrW - 1, e.clientX));
      strokeInc(ctx, cx0 - zVpLeft, e.clientY - zVpTop, cfg, drawW);
    });

    liveCanvas.addEventListener('pointermove', (e) => {
      if (touches.has(e.pointerId)) {
        touches.set(e.pointerId, e.clientY);
        if (twoFingerY !== null && touches.size >= 2) {
          e.preventDefault();
          const ys = [...touches.values()];
          const mid = (ys[0] + ys[1]) * 0.5;
          const sc = document.getElementById('rsWzScroll');
          if (sc) sc.scrollTop -= (mid - twoFingerY);
          twoFingerY = mid;
          return;
        }
      }
      if (!activeStroke || e.pointerId !== activePid) return;
      e.preventDefault();
      const _ce = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
      const evs = (_ce && _ce.length > 0) ? _ce : [e];
      const committed = document.getElementById('rsWzCommittedCanvas');
      const ctx = activeStroke.tool === 'eraser' ? committed?.getContext('2d') : liveCanvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(zDpr, 0, 0, zDpr, 0, 0);
      const avgScale = ((zSrW / WZ.baseBox.width) + ((WZ.lineH || 56) / (WZ.baseBox.rowH || 36))) * 0.5;
      const drawW = (activeStroke.width || 2.2) * avgScale;
      for (let i = 0; i < evs.length; i++) {
        const ev = evs[i];
        const cx = Math.max(zSrLeft + 1, Math.min(zSrLeft + zSrW - 1, ev.clientX));
        const pt = toPaperPt(cx, ev.clientY);
        const last = activeStroke.pts[activeStroke.pts.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) < 0.6) continue;
        activeStroke.pts.push(pt);
        if (activeStroke.wPts) activeStroke.wPts.push(toWriteNorm(cx, ev.clientY));
        strokeInc(ctx, cx - zVpLeft, ev.clientY - zVpTop, activeStroke, drawW);
      }
    });

    const end = (e) => {
      if (e && touches.delete(e.pointerId) && touches.size < 2) twoFingerY = null;
      if (!activeStroke || (e && e.pointerId !== activePid)) return;
      const doneStroke = activeStroke;
      activeStroke = null; activePid = null; activeType = '';
      lastDrawPt = null; lastMidPt = null;

      const lc = liveCanvas.getContext('2d');
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.clearRect(0, 0, liveCanvas.width, liveCanvas.height);

      if (doneStroke.tool !== 'eraser') {
        const committed = document.getElementById('rsWzCommittedCanvas');
        const vp = syncWritingZoomCanvases();
        if (committed && vp) {
          const ctx = committed.getContext('2d');
          ctx.setTransform(zDpr, 0, 0, zDpr, 0, 0);
          drawSmoothStroke(ctx, mapPaperStrokeToZoom(doneStroke, vp.sr, vp.canvasBox), 1, 0, 0, 0);
        }
      }
      scheduleSaveInk('paper');
    };
    liveCanvas.addEventListener('pointerup', end);
    liveCanvas.addEventListener('pointercancel', end);
  }

  function renderWritingZoomBody() {
    const ov = document.getElementById('rsWriteZoomOverlay');
    const paper = typeof activeReadingPaper !== 'undefined' ? activeReadingPaper : null;
    if (!ov || !paper?.secEWriting) return;
    const w = paper.secEWriting;
    const lineMode = typeof getWritingPaperLineMode === 'function' ? getWritingPaperLineMode() : 'single';
    const writeRows = Number(paper._rows?.write) || 10;
    const isKb = lineMode === 'keyboard';
    const val = paper.writingAnswer || '';
    const initLh = computeZoomLineHeight(ov);
    WZ.lineH = initLh;
    ov.style.setProperty('--wz-lh', initLh + 'px');
    const sheetH = writeRows * initLh + 18;
    const estW = Math.min(1160, Math.max(260, (window.innerWidth || 1280) - 96));
    const { html: gutterHtml, wordsPerRow } = buildWritingGutterHtml(writeRows, estW, initLh, 'rs-wz-grow');
    const wc = isKb ? countEssayWords(val) : 0;

    const surfaceInner = isKb
      ? `<textarea class="rs-wz-ta mode-single" id="rsWzTextarea" rows="${writeRows}" style="min-height:${sheetH}px" placeholder="键盘输入英文作文（120–160 词）…">${esc(val)}</textarea>`
      : `<div class="rs-wz-paper ${lineMode === 'four' ? 'mode-four' : 'mode-single'}" style="min-height:${sheetH}px" aria-label="全屏作文手写纸">${val ? `<div class="rs-lined-readonly-txt" style="line-height:${initLh}px">${esc(val)}</div>` : `<span class="rs-lined-ph" style="line-height:${initLh}px">大行距专注手写区（双指可上下滚动纸张 · 打字请切至「键盘输入」）</span>`}</div>`;

    ov.innerHTML = `
      <div class="rs-wz-bar">
        <div class="rs-wz-bar-l">
          <button type="button" class="rs-tb-btn rs-tb-exit" id="rsWzExitBtn">↙ 退出放大</button>
          <span class="rs-wz-title">✍️ ${esc(w.title || '全屏专注写作')}</span>
          <button type="button" class="rs-tb-btn ${WZ.promptOpen ? 'active' : ''}" id="rsWzPromptBtn">📋 题干与加分词</button>
        </div>
        <div class="rs-wz-bar-r">
          <div class="rs-line-seg">
            <button type="button" class="${lineMode === 'single' ? 'active' : ''}" data-wzmode="single">真题单横线</button>
            <button type="button" class="${lineMode === 'four' ? 'active' : ''}" data-wzmode="four">英文四线三格</button>
            <button type="button" class="${lineMode === 'keyboard' ? 'active' : ''}" data-wzmode="keyboard">键盘输入</button>
          </div>
          ${!isKb ? `
            <button type="button" class="rs-tb-btn" id="rsWzUndo">↶ 撤销</button>
            <button type="button" class="rs-tb-btn ${WZ.tool === 'eraser' ? 'active' : ''}" id="rsWzEraser">🧹 橡皮</button>
            <button type="button" class="rs-tb-btn ${WZ.tool === 'pen' ? 'active' : ''}" id="rsWzPen">
              <span class="rs-pen-dot" id="rsWzPenDot"></span><span>答题笔</span><span class="rs-caret">▾</span>
            </button>
            <button type="button" class="rs-tb-btn" id="rsWzClear">清空作文</button>` : ''}
        </div>
      </div>
      <div class="rs-wz-prompt-drawer" id="rsWzPromptDrawer" ${WZ.promptOpen ? '' : 'hidden'}>
        <div style="font-weight:700;margin-bottom:5px">${esc(w.prompt || '')}</div>
        ${w.targetWords?.length ? `<div class="cet-write-targets" style="margin-bottom:4px"><b>建议加分词：</b>${w.targetWords.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
        ${w.outline?.length ? `<div class="cet-write-outline" style="margin-bottom:0"><b>审题提纲：</b>${w.outline.map((o, i) => `${i + 1}. ${esc(o)}`).join(' · ')}</div>` : ''}
      </div>
      <div class="rs-wz-scroll" id="rsWzScroll">
        <div class="rs-wz-sheet">
          <div class="rs-wz-body">
            <div class="rs-wz-gutter" aria-hidden="true">${gutterHtml}</div>
            <div class="rs-wz-surface-wrap" id="rsWzSurface">${surfaceInner}</div>
          </div>
        </div>
      </div>
      <div class="rs-wz-scroll-rail" id="rsWzScrollRail" title="上下滑动此处可丝滑滚动作文纸" aria-label="上下滑动区">
        <span class="rsg-aurora" aria-hidden="true"></span>
        <span class="rsg-dots" aria-hidden="true"><i></i><i></i><i></i></span>
      </div>
      <div class="rs-wz-bottom-dock">
        <div class="rs-wz-dock-inner">
          <span class="rs-wz-dock-info" id="rsWzDockInfo">${isKb
            ? `📝 放大作文纸 · ${writeRows} 行（约 ${wordsPerRow} 词/行 · 已写 ${wc} 词）`
            : `📝 放大专注作文纸 · ${writeRows} 行（约 ${wordsPerRow} 词/行 · 笔迹 1:1 同步原卷）`}</span>
          <div class="rs-wz-dock-acts">
            ${writeRows > 10 ? '<button type="button" class="rs-wz-dock-btn ghost" id="rsWzResetRows">还原 10 行</button>' : ''}
            <button type="button" class="rs-wz-dock-btn primary" id="rsWzAddRows">＋ 加 4 行</button>
          </div>
        </div>
      </div>`;

    updatePenSwatchDots();
    ov.querySelector('#rsWzExitBtn').onclick = () => closeWritingZoomStudio(true);
    ov.querySelector('#rsWzPromptBtn').onclick = () => {
      WZ.promptOpen = !WZ.promptOpen;
      ov.querySelector('#rsWzPromptBtn').classList.toggle('active', WZ.promptOpen);
      ov.querySelector('#rsWzPromptDrawer').hidden = !WZ.promptOpen;
      requestAnimationFrame(() => {
        updateWritingZoomMetrics();
        redrawWritingZoomCanvas();
      });
    };
    ov.querySelectorAll('[data-wzmode]').forEach(btn => {
      btn.onclick = () => {
        const m = btn.dataset.wzmode;
        if (typeof state !== 'undefined') {
          state.writingPaperStyle = m;
          if (typeof saveState === 'function') saveState();
        }
        renderWritingZoomBody();
        if (m === 'keyboard') {
          requestAnimationFrame(() => document.getElementById('rsWzTextarea')?.focus());
        }
      };
    });
    const ta = ov.querySelector('#rsWzTextarea');
    if (ta) {
      ta.addEventListener('input', () => {
        if (typeof setReadingWritingAnswer === 'function') setReadingWritingAnswer(ta.value);
        updateWritingZoomMetrics();
      });
    }
    const undoBtn = ov.querySelector('#rsWzUndo');
    if (undoBtn) {
      undoBtn.onclick = () => {
        for (let i = STUDIO.paperStrokes.length - 1; i >= 0; i--) {
          if (isStrokeInsideWriting(STUDIO.paperStrokes[i])) {
            STUDIO.paperStrokes.splice(i, 1);
            redrawWritingZoomCanvas();
            scheduleSaveInk('paper');
            break;
          }
        }
      };
    }
    const erBtn = ov.querySelector('#rsWzEraser');
    if (erBtn) {
      erBtn.onclick = () => {
        WZ.tool = WZ.tool === 'eraser' ? 'pen' : 'eraser';
        renderWritingZoomBody();
      };
    }
    const penBtn = ov.querySelector('#rsWzPen');
    if (penBtn) {
      penBtn.onclick = (e) => {
        const wasPen = WZ.tool === 'pen';
        WZ.tool = 'pen';
        ov.querySelector('#rsWzEraser')?.classList.remove('active');
        penBtn.classList.add('active');
        const pop = ensureToolSubPopover();
        if (wasPen && !pop.hidden && pop.dataset.kind === 'answer-pen') closeToolSubPopover();
        else openPenPalettePopover('answer-pen', e.currentTarget);
      };
    }
    const clrBtn = ov.querySelector('#rsWzClear');
    if (clrBtn) {
      clrBtn.onclick = () => {
        if (!STUDIO.paperStrokes.some(isStrokeInsideWriting)) return;
        if (!confirm('确定清空当前作文手写笔迹吗？')) return;
        STUDIO.paperStrokes = STUDIO.paperStrokes.filter(s => !isStrokeInsideWriting(s));
        redrawWritingZoomCanvas();
        scheduleSaveInk('paper');
      };
    }
    ov.querySelector('#rsWzAddRows').onclick = () => {
      if (!paper._rows) paper._rows = {};
      paper._rows.write = Math.min(24, (Number(paper._rows.write) || 10) + 4);
      if (typeof saveState === 'function') saveState();
      renderWritingZoomBody();
      const scEl = ov.querySelector('#rsWzScroll');
      if (scEl) requestAnimationFrame(() => { scEl.scrollTop = scEl.scrollHeight; });
    };
    const rstBtn = ov.querySelector('#rsWzResetRows');
    if (rstBtn) {
      rstBtn.onclick = () => {
        if (!paper._rows) paper._rows = {};
        paper._rows.write = 10;
        if (typeof saveState === 'function') saveState();
        renderWritingZoomBody();
      };
    }

    const sc = ov.querySelector('#rsWzScroll');
    const rail = ov.querySelector('#rsWzScrollRail');
    let railGlowTm = 0;
    const pulseRailGlow = (ms = 650) => {
      if (!rail) return;
      rail.classList.add('active');
      clearTimeout(railGlowTm);
      railGlowTm = setTimeout(() => rail.classList.remove('active'), ms);
    };
    const syncRailVisibility = () => {
      if (!rail || !sc) return;
      const canScroll = sc.scrollHeight > sc.clientHeight + 6;
      rail.classList.toggle('scrollable', canScroll);
    };
    sc.addEventListener('scroll', () => {
      pulseRailGlow(520);
      if (WZ.scrollRaf) return;
      WZ.scrollRaf = requestAnimationFrame(() => {
        WZ.scrollRaf = 0;
        redrawWritingZoomCanvas();
      });
    }, { passive: true });

    if (rail) {
      let rPid = null, rStartY = 0, rStartTop = 0;
      rail.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.preventDefault();
        e.stopPropagation();
        rPid = e.pointerId;
        rStartY = e.clientY;
        rStartTop = sc.scrollTop;
        try { rail.setPointerCapture(e.pointerId); } catch {}
        clearTimeout(railGlowTm);
        rail.classList.add('active');
      });
      rail.addEventListener('pointermove', (e) => {
        if (rPid === null || e.pointerId !== rPid) return;
        e.preventDefault();
        const dy = e.clientY - rStartY;
        // Natural touch drag direction: drag up -> scroll down to lower lines (amplified 1.35x for effortless thumb/pen swipe)
        sc.scrollTop = Math.max(0, Math.min(sc.scrollHeight - sc.clientHeight, rStartTop - dy * 1.35));
        redrawWritingZoomCanvas();
      });
      const endRail = (e) => {
        if (rPid === null || (e && e.pointerId !== rPid)) return;
        rPid = null;
        pulseRailGlow(380);
      };
      rail.addEventListener('pointerup', endRail);
      rail.addEventListener('pointercancel', endRail);
      rail.addEventListener('wheel', (e) => {
        sc.scrollTop += e.deltaY;
        pulseRailGlow(420);
      }, { passive: true });
    }

    const { live } = ensureWritingZoomCanvases();
    bindWritingZoomInk(live);
    requestAnimationFrame(() => {
      updateWritingZoomMetrics();
      syncRailVisibility();
      redrawWritingZoomCanvas();
    });
  }

  function openWritingZoomStudio() {
    const paper = typeof activeReadingPaper !== 'undefined' ? activeReadingPaper : null;
    if (!paper?.secEWriting) return;
    closeReadingPopover();
    closeToolSubPopover();
    WZ.baseBox = captureMainWritingBaseBox() || { left: 60, top: 2400, width: 640 };
    WZ.open = true;
    WZ.tool = 'pen';
    hidePaperInkLayers();
    syncPaperScrollRails(false);

    let ov = document.getElementById('rsWriteZoomOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'rsWriteZoomOverlay';
      ov.className = 'rs-wz-overlay';
      document.body.appendChild(ov);
    }
    ov.hidden = false;
    renderWritingZoomBody();
    if (typeof playSfx === 'function') playSfx('flip');
  }

  function closeWritingZoomStudio(rerender = true) {
    if (!WZ.open) return;
    WZ.open = false;
    closeToolSubPopover();
    hideWritingZoomCanvases();
    const ov = document.getElementById('rsWriteZoomOverlay');
    if (ov) ov.hidden = true;
    if (rerender && typeof renderCurrentSubject === 'function') {
      renderCurrentSubject();
    }
    syncPaperScrollRails(false);
    requestAnimationFrame(() => redrawPaperCanvas());
    if (rerender && typeof playSfx === 'function') playSfx('flip');
  }

  // Unified M-Pencil Radial Function Wheel bridge for Reading Studio & Writing Zoom
  window.DingReadingStudioInkBridge = {
    isWritingZoom() {
      const ov = document.getElementById('rsWriteZoomOverlay');
      return Boolean(ov && !ov.hidden);
    },
    isActive() {
      return this.isWritingZoom() || Boolean(STUDIO.fs);
    },
    getState() {
      const wz = this.isWritingZoom();
      const cw = window.DingColorWheel;
      if (wz) {
        const quickColors = cw ? cw.getQuickColors('answer_pen', ANSWER_PALETTE).slice(0, 4) : ANSWER_PALETTE.slice(0, 4);
        return {
          surfaceLabel: '放大作文纸 · M-Pencil 圆盘',
          tool: WZ.tool === 'eraser' ? 'erase' : 'answer',
          penKind: 'answer',
          activeColor: STUDIO.answerPenColor || '#1D4ED8',
          answerColor: STUDIO.answerPenColor || '#1D4ED8',
          gradeColor: STUDIO.gradePenColor || '#DC2626',
          hlColor: STUDIO.highlighterColor || '#FACC15',
          quickColors,
          canSwap: false,
          canAnswer: false,
          canGrade: false,
          canHl: false,
          canUndo: STUDIO.paperStrokes.some(s => isStrokeInsideWriting(s)),
          answerOpen: false,
          altSlot: { id: 'answer_toggle', icon: '📋', label: WZ.promptOpen ? '收起题干' : '看题干', active: !!WZ.promptOpen },
        };
      }
      const penKind = STUDIO.tool === 'grade-pen' ? 'grade' : (STUDIO.tool === 'highlighter' ? 'hl' : 'answer');
      const slotKey = penKind === 'grade' ? 'grade_pen' : (penKind === 'hl' ? 'highlighter' : 'answer_pen');
      const defs = penKind === 'grade' ? GRADE_PALETTE : (penKind === 'hl' ? HIGHLIGHT_PALETTE : ANSWER_PALETTE);
      const quickColors = cw ? cw.getQuickColors(slotKey, defs).slice(0, 4) : defs.slice(0, 4);
      const toolMap = { 'answer-pen': 'answer', 'grade-pen': 'grade', 'highlighter': 'hl', 'eraser': 'erase', 'select': 'select' };
      const answerOpen = Boolean(STUDIO.draftOpen && STUDIO.sideView === 'answers');
      return {
        surfaceLabel: '阅读卷手写 · M-Pencil 圆盘',
        tool: toolMap[STUDIO.tool] || 'answer',
        penKind,
        activeColor: penKind === 'grade' ? STUDIO.gradePenColor : (penKind === 'hl' ? (STUDIO.highlighterColor || '#FACC15') : STUDIO.answerPenColor),
        answerColor: STUDIO.answerPenColor || '#1D4ED8',
        gradeColor: STUDIO.gradePenColor || '#DC2626',
        hlColor: STUDIO.highlighterColor || '#FACC15',
        quickColors,
        canSwap: true,
        canAnswer: true,
        canGrade: true,
        canHl: true,
        canUndo: STUDIO.paperStrokes.length > 0,
        answerOpen,
        altSlot: { id: 'answer_toggle', icon: '📋', label: answerOpen ? '回草稿' : '对答案', active: answerOpen },
      };
    },
    setTool(kind) {
      if (this.isWritingZoom()) {
        if (kind === 'erase') {
          WZ.tool = 'eraser';
          document.getElementById('rsWzEraser')?.click();
        } else {
          WZ.tool = 'pen';
          document.getElementById('rsWzPen')?.classList.add('active');
          document.getElementById('rsWzEraser')?.classList.remove('active');
        }
        return;
      }
      const map = { answer: 'answer-pen', grade: 'grade-pen', hl: 'highlighter', erase: 'eraser', select: 'select' };
      const t = map[kind] || 'answer-pen';
      closeToolSubPopover();
      setReadingStudioTool(t);
      if (t === 'grade-pen' && (!STUDIO.draftOpen || STUDIO.sideView !== 'answers')) {
        openReadingAnswerPane(STUDIO.answerSec || 'A');
      } else if (t === 'answer-pen' && STUDIO.draftOpen && STUDIO.sideView === 'answers') {
        closeReadingAnswerPane();
      }
    },
    setColor(hex) {
      if (!hex) return;
      const wz = this.isWritingZoom();
      if (wz) {
        STUDIO.answerPenColor = hex;
        WZ.tool = 'pen';
        document.getElementById('rsWzPen')?.classList.add('active');
        document.getElementById('rsWzEraser')?.classList.remove('active');
        updatePenSwatchDots();
        return;
      }
      if (STUDIO.tool === 'grade-pen') {
        STUDIO.gradePenColor = hex;
      } else if (STUDIO.tool === 'highlighter') {
        STUDIO.highlighterColor = hex;
      } else {
        STUDIO.answerPenColor = hex;
        if (STUDIO.tool === 'eraser' || STUDIO.tool === 'select') setReadingStudioTool('answer-pen', true);
      }
      updatePenSwatchDots();
    },
    undo() {
      if (this.isWritingZoom()) {
        document.getElementById('rsWzUndo')?.click();
        return;
      }
      if (STUDIO.paperStrokes.length) {
        STUDIO.paperStrokes.pop();
        redrawPaperCanvas();
        scheduleSaveInk('paper');
      }
    },
    swapSide() {
      if (this.isWritingZoom()) return;
      document.getElementById('rsSwapSideBtn')?.click();
    },
    toggleAnswer() {
      if (this.isWritingZoom()) {
        document.getElementById('rsWzPromptBtn')?.click();
        return;
      }
      toggleReadingAnswerPane(STUDIO.answerSec || 'A');
    },
    openPalette(anchorBtn) {
      if (this.isWritingZoom()) {
        openPenPalettePopover('answer-pen', anchorBtn);
        return;
      }
      const pk = STUDIO.tool === 'grade-pen' ? 'grade-pen' : (STUDIO.tool === 'highlighter' ? 'highlighter' : 'answer-pen');
      if (STUDIO.tool === 'eraser' || STUDIO.tool === 'select') setReadingStudioTool('answer-pen', true);
      openPenPalettePopover(pk, anchorBtn);
    },
  };

  // Expose public API
  window.enterReadingStudio = enterReadingStudio;
  window.exitReadingStudio = exitReadingStudio;
  window.toggleReadingStudio = toggleReadingStudio;
  window.syncReadingStudioLifecycle = syncReadingStudioLifecycle;
  window.closeReadingPopover = closeReadingPopover;
  window.isReadingStudioFullscreen = () => STUDIO.fs;
  window.recognizeReadingHandwrittenAnswers = recognizeReadingHandwrittenAnswers;
  window.openReadingAnswerPane = openReadingAnswerPane;
  window.toggleReadingAnswerPane = toggleReadingAnswerPane;
  window.switchReadingSideToDraft = switchReadingSideToDraft;
  window.showGradedReadingPopover = showGradedReadingPopover;
  window.scrollReadingPaperTo = scrollReadingPaperTo;
  window.openWritingZoomStudio = openWritingZoomStudio;
  window.closeWritingZoomStudio = closeWritingZoomStudio;
  window.syncMainWritingGutter = syncMainWritingGutter;
  window.__rsMaskBlankCn = maskBlankSpoilerInCn;
  window._rsSyncXrayTab = syncXrayTabPosition;
  window._rsLookupWordForTest = lookupEnglishWord;
  window._rsMatchSentForTest = matchPaperTranslations;
  window._rsBuildSnapForTest = buildHandwrittenRegionsSnapshot;

  // Idle pre-warm built-in 58k MIT offline English-Chinese dictionary so first word tap is instant
  setTimeout(() => {
    if (typeof ensureOfflineEnglishDictLoaded === 'function') {
      ensureOfflineEnglishDictLoaded().catch(() => {});
    }
  }, 1100);
})();
