/* ==================== DAILY BRIEFING / SILENT LAUNCH COVER ==================== */
// Prevents accidental classroom TTS blast on app open, summarizes today's mission,
// earlier sessions today (on 2nd+ opens), yesterday's recap, and a daily uplifting digest.

window.dailyBriefOpen = false;
window.dailyBriefFirstWelcome = false;
let dailyBriefDismissing = false;
let dailyBriefWelcomeAnimDone = false;
let dailyBriefFeedOffset = 0;
let dailyBriefLiveItems = null;
let dailyBriefFetching = false;
let dailyBriefGhost = null;
let dailyBriefGhostTimer = null;
let dailyBriefSeqTimer = null;

const DAILY_CURATED_FEED = [
  { tag: "🌍 今日正能量", title: "我国深海科考团队刷新万米载人深潜连续作业纪录，海底热液区生态影像首次高清公开。" },
  { tag: "✨ 每日打气", title: "不用一口气背完一整本书，今天稳稳拿下这一组，你就已经超过昨天犹豫的自己。" },
  { tag: "😄 课间一乐", title: "背单词最神奇的事：abandon 永远记得最牢，但今天咱们把它留在身后，直奔高频核心词！" },
  { tag: "🌍 今日正能量", title: "高校开源社区联合推出的免费AI助学项目已覆盖百余所乡村中学，让偏远地区学生同步用上互动课件。" },
  { tag: "✨ 每日打气", title: "艾宾浩斯遗忘曲线的秘密不是“永远不忘”，而是在快要忘掉的那一刻轻轻拉它一把。" },
  { tag: "😄 课间一乐", title: "数一真题像解谜游戏：看起来吓人的极限题，展开到三阶泰勒瞬间露出微笑。" },
  { tag: "🌍 今日正能量", title: "全球可再生能源装机增速创下新纪录，清洁能源科研与储能技术正以超预期速度推进。" },
  { tag: "✨ 每日打气", title: "你现在刷过的每一个模糊词、啃下的每一道错题，都会在考场上变成最踏实的底气。" },
  { tag: "😄 课间一乐", title: "如何判断自己是不是真的秒懂？——手指还没反应过来，脑子里中文释义已经弹弹窗了。" },
  { tag: "🌍 今日正能量", title: "国家公园生态监测传回喜讯：多个珍稀物种栖息地植被覆盖率连续五年稳步回升。" },
  { tag: "✨ 每日打气", title: "碎片时间的复利超乎想象：通勤、课间、睡前各刷 10 分钟，一个月就能多过 1500+ 词。" },
  { tag: "😄 课间一乐", title: "复习计划表就像代码架构：只要今天推进了 1%，主分支就已经向前迈进了一大步。" },
  { tag: "🌍 今日正能量", title: "新一代国产空间科学实验载荷顺利完成在轨测试，多项微重力材料实验取得突破性进展。" },
  { tag: "✨ 每日打气", title: "觉得难是大脑正在建立新神经连接的信号——卡壳的那一秒，恰恰是你真正变强的瞬间。" },
  { tag: "😄 课间一乐", title: "“这个词我绝对见过！”——大脑内存命中率 99%，但指针暂时指向了隔壁词条，点开看一眼立刻修复。" },
  { tag: "🌍 今日正能量", title: "多地公共图书馆推出“考研自习夜航灯”服务，提供免费热水、电源与安静座位陪伴冲刺学子。" },
  { tag: "✨ 每日打气", title: "哪怕今天只有 5 分钟，也值得点开「立即开刷」——保持手感，比等待完美的一整天更重要。" },
  { tag: "😄 课间一乐", title: "自控原理小彩蛋：人生就像负反馈闭环系统，只要还有目标和纠偏，就一定会稳步收敛到理想值！" },
  { tag: "🌍 今日正能量", title: "国际天文联合观测团队发现一颗位于宜居带边缘的温和系外行星，为生命演化研究带来新线索。" },
  { tag: "✨ 每日打气", title: "昨天的积累已经存入长期记忆库，今天的复习只需要轻轻点亮它。准备好了吗？" },
  { tag: "😄 课间一乐", title: "听说在教室打开背词软件最怕突然外放一句“abandon!”——放心，叮卡已经帮你先静音护航啦。" },
  { tag: "🌍 今日正能量", title: "青年工程师团队研发出低功耗无障碍语音字幕眼镜，已帮助数百名听障同学顺畅听懂大学课堂。" },
  { tag: "✨ 每日打气", title: "慢一点没关系，只要不掉队。按你自己的节奏，一卡一卡稳稳往前推。" },
  { tag: "😄 课间一乐", title: "四选一蒙对叫运气，三遍回炉之后秒选才叫实力——今天咱们专治各种“似曾相识”！" },
];

const NEWS_NEG_RE = /(遇难|死亡|身亡|坠毁|地震|洪水|火灾|爆炸|逮捕|刑拘|被查|暴跌|裁员|战争|空袭|冲突|袭击|惨案|失联|病逝|去世|恶性|诈骗|涉黑|起火|车祸|重伤|坍塌|危机|制裁|抗议|枪击|凶杀|恐袭|破产|亏损|违约|毒|赌|黄|涉案|判刑|自杀|坠亡|痛批|严惩)/;
const NEWS_POS_RE = /(突破|成功|发射|首台|首次|创新|冠军|金牌|获奖|回暖|增长|新高|建成|开通|开源|研发|发现|公益|助学|环保|绿化|康复|丰收|升级|亮相|刷新|纪录|登顶|圆梦|温暖|守护|点赞|喜讯|科学|航天|量子|新能源|教育|高校|AI|人工智能|机器人|芯片|卫星|高铁|绿色|生态|文化|非遗|博物馆|图书馆)/;

function getDailyNewsCacheKey(today) {
  return "dingdeck_pos_news_" + today;
}

function loadCachedPositiveNews(today) {
  try {
    const raw = localStorage.getItem(getDailyNewsCacheKey(today));
    if (!raw) return null;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.length ? arr : null;
  } catch (e) {
    return null;
  }
}

async function fetchDailyPositiveNewsAsync() {
  const today = typeof getTodayDateStr === "function" ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
  const cached = loadCachedPositiveNews(today);
  if (cached) {
    dailyBriefLiveItems = cached;
    return;
  }
  if (dailyBriefFetching || !navigator.onLine) return;
  dailyBriefFetching = true;
  try {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 2600) : null;
    const res = await fetch("https://60s.viki.moe/v2/60s", {
      method: "GET",
      signal: ctrl ? ctrl.signal : undefined,
      cache: "no-store",
    });
    if (timer) clearTimeout(timer);
    if (!res.ok) return;
    const json = await res.json();
    const rawList = Array.isArray(json?.data?.news) ? json.data.news : (Array.isArray(json?.news) ? json.news : []);
    const clean = rawList
      .map(s => String(s || "").replace(/^\s*\d+[、.．\s]+/, "").trim())
      .filter(s => s.length >= 12 && s.length <= 120 && !NEWS_NEG_RE.test(s));
    const preferred = clean.filter(s => NEWS_POS_RE.test(s));
    const picked = (preferred.length >= 2 ? preferred : clean).slice(0, 8).map(t => ({
      tag: "🌐 今日实时正能量",
      title: t,
      live: true,
    }));
    if (picked.length) {
      dailyBriefLiveItems = picked;
      try { localStorage.setItem(getDailyNewsCacheKey(today), JSON.stringify(picked)); } catch (e) {}
      if (window.dailyBriefOpen) updateDailyBriefFeedDom();
    }
  } catch (e) {
    // Offline or timeout: keep instant curated feed seamlessly
  } finally {
    dailyBriefFetching = false;
  }
}

function getDailyBriefFeedItem() {
  const today = typeof getTodayDateStr === "function" ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
  const live = dailyBriefLiveItems || loadCachedPositiveNews(today) || [];
  const pool = live.length ? live.concat(DAILY_CURATED_FEED) : DAILY_CURATED_FEED;
  const opens = Number(state.dailyBriefMeta?.opens) || 1;
  let hash = 0;
  for (let i = 0; i < today.length; i++) hash = ((hash << 5) - hash + today.charCodeAt(i)) | 0;
  const baseIdx = live.length ? ((opens - 1) % live.length) : (Math.abs(hash) + opens - 1);
  const idx = ((baseIdx + dailyBriefFeedOffset) % pool.length + pool.length) % pool.length;
  return pool[idx];
}

function cycleDailyBriefFeed() {
  dailyBriefFeedOffset += 1;
  if (typeof playSfx === "function") playSfx("flip");
  updateDailyBriefFeedDom();
}

function updateDailyBriefFeedDom() {
  const tagEl = document.getElementById("dbFeedTag");
  const txtEl = document.getElementById("dbFeedText");
  if (!tagEl || !txtEl) return;
  const item = getDailyBriefFeedItem();
  tagEl.textContent = item.tag;
  tagEl.classList.toggle("live", !!item.live);
  txtEl.textContent = item.title;
}

function initDailyBriefOnBoot() {
  if (!state.onboardingDone) {
    window.dailyBriefOpen = false;
    window.dailyBriefFirstWelcome = false;
    return;
  }
  const today = typeof getTodayDateStr === "function" ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
  if (!state.dailyBriefMeta || state.dailyBriefMeta.date !== today) {
    state.dailyBriefMeta = { date: today, opens: 1 };
  } else {
    state.dailyBriefMeta.opens = (Number(state.dailyBriefMeta.opens) || 0) + 1;
  }
  dailyBriefFeedOffset = 0;
  window.dailyBriefFirstWelcome = false;
  window.dailyBriefOpen = true;
  if (typeof saveState === "function") saveState();
  fetchDailyPositiveNewsAsync();
}

function openWelcomeBriefAfterOnboarding() {
  const today = typeof getTodayDateStr === "function" ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
  if (!state.dailyBriefMeta || state.dailyBriefMeta.date !== today) {
    state.dailyBriefMeta = { date: today, opens: 1 };
  }
  dailyBriefFeedOffset = 0;
  dailyBriefWelcomeAnimDone = false;
  window.dailyBriefFirstWelcome = true;
  window.dailyBriefOpen = true;
  if (typeof saveState === "function") saveState();
  fetchDailyPositiveNewsAsync();
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
}

function getGreetingByHour() {
  const h = new Date().getHours();
  if (h < 6) return "夜深了，辛苦啦";
  if (h < 11) return "早安，元气开刷";
  if (h < 14) return "午安，碎片冲刺";
  if (h < 18) return "下午好，保持节奏";
  return "晚上好，稳步推进";
}

function formatChineseDateLabel(ymd) {
  const d = typeof parseLocalYmd === "function" ? parseLocalYmd(ymd) : new Date();
  const wk = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()] || "";
  return `${d.getMonth() + 1}月${d.getDate()}日 · ${wk}`;
}

function collectDailyBriefTelemetry(data) {
  const today = typeof getTodayDateStr === "function" ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
  const yest = typeof addDaysYmd === "function" ? addDaysYmd(today, -1) : "";
  const allSubjects = typeof getAllSubjects === "function" ? getAllSubjects() : [];
  const activeDates = new Set();

  let todayWords = 0, todayQuiz = 0;
  let yestWords = 0, yestQuiz = 0;
  const todayByDeck = [];
  const yestByDeck = [];

  for (const s of allSubjects) {
    const isQuiz = s.type !== "vocab";
    const prog = (isQuiz ? state.quizProg : state.vocabProg)?.[s.id];
    const journal = prog?.journal;
    if (!journal || typeof journal !== "object") continue;
    let tCnt = 0, yCnt = 0;
    for (const e of Object.values(journal)) {
      if (!e || e.deleted || !e.date) continue;
      activeDates.add(e.date);
      if (e.date === today) tCnt++;
      else if (e.date === yest) yCnt++;
    }
    if (tCnt > 0) {
      if (isQuiz) todayQuiz += tCnt; else todayWords += tCnt;
      todayByDeck.push({ id: s.id, label: s.label, count: tCnt, unit: isQuiz ? "题" : "词" });
    }
    if (yCnt > 0) {
      if (isQuiz) yestQuiz += yCnt; else yestWords += yCnt;
      yestByDeck.push({ id: s.id, label: s.label, count: yCnt, unit: isQuiz ? "题" : "词" });
    }
  }
  todayByDeck.sort((a, b) => b.count - a.count);
  yestByDeck.sort((a, b) => b.count - a.count);

  // Consecutive streak ending today or yesterday
  let streak = 0;
  if (typeof addDaysYmd === "function") {
    let cursor = activeDates.has(today) ? today : (activeDates.has(yest) ? yest : null);
    while (cursor && activeDates.has(cursor)) {
      streak++;
      cursor = addDaysYmd(cursor, -1);
    }
  }

  // Current deck mission summary
  const isVocab = isVocabSubject();
  const unit = isVocab ? "词" : "题";
  let curTitle = "今日待刷", curRev = 0, curNew = 0, curDone = 0, curTarget = 0, curLeft = queue.length;
  try {
    if (isVocab && typeof getVocabFiltered === "function") {
      const { tab, filtered } = getVocabFiltered(data);
      curTitle = tab?.title || "今日计划";
      if (tab?.progress) {
        curRev = tab.progress.revTarget || 0;
        curNew = tab.progress.newTarget || 0;
        curDone = tab.progress.totalDone || 0;
        curTarget = tab.progress.totalTarget || filtered.length;
      } else {
        curTarget = filtered.length;
        curDone = Math.max(0, filtered.length - queue.length);
      }
      curLeft = queue.length;
    } else if (!isVocab && typeof quizStudyContext === "function") {
      const { tab } = quizStudyContext(data);
      curTitle = tab?.title || "今日刷题";
      if (tab?.progress) {
        curRev = tab.progress.revTarget || 0;
        curNew = tab.progress.newTarget || 0;
        curDone = tab.progress.totalDone || 0;
        curTarget = tab.progress.totalTarget || queue.length;
      } else {
        curTarget = queue.length;
      }
      curLeft = queue.length;
    }
  } catch (e) {}

  return {
    today,
    opens: Number(state.dailyBriefMeta?.opens) || 1,
    todayWords,
    todayQuiz,
    todayTotal: todayWords + todayQuiz,
    todayByDeck,
    yestWords,
    yestQuiz,
    yestTotal: yestWords + yestQuiz,
    yestByDeck,
    streak,
    curDeckName: data?.name || "当前学科",
    unit,
    curTitle,
    curRev,
    curNew,
    curDone,
    curTarget,
    curLeft,
  };
}

function toggleDailyBriefQuickMute() {
  const isSilent = (Number(state.volume ?? 75) === 0) || (!state.sfx && !state.autoSpeak);
  if (isSilent) {
    if (Number(state.volume ?? 75) === 0 && typeof onVolumeSliderInput === "function") onVolumeSliderInput(50, false);
    state.sfx = true;
    state.autoSpeak = true;
    if (typeof applyVisualPrefs === "function") applyVisualPrefs();
    if (typeof saveState === "function") saveState();
    if (typeof showKeyToast === "function") showKeyToast("已恢复声音与朗读", "ok");
  } else {
    if (typeof onVolumeSliderInput === "function") onVolumeSliderInput(0, false);
    state.sfx = false;
    state.autoSpeak = false;
    if (typeof applyVisualPrefs === "function") applyVisualPrefs();
    if (typeof saveState === "function") saveState();
    if (typeof showKeyToast === "function") showKeyToast("已一键静音，上课放心刷！", "");
  }
  if (window.dailyBriefOpen && typeof renderCurrentSubject === "function") renderCurrentSubject();
}

function renderDailyBriefCardHtml(data) {
  const t = collectDailyBriefTelemetry(data);
  const feed = getDailyBriefFeedItem();
  const isSilent = (Number(state.volume ?? 75) === 0) || (!state.sfx && !state.autoSpeak);
  const pct = t.curTarget > 0 ? Math.min(100, Math.round((t.curDone * 100) / t.curTarget)) : (t.curLeft === 0 ? 100 : 0);
  const isWelcome = !!window.dailyBriefFirstWelcome;
  const playWelcomeEnter = isWelcome && !dailyBriefWelcomeAnimDone;
  if (playWelcomeEnter) dailyBriefWelcomeAnimDone = true;

  const todaySummaryHtml = isWelcome
    ? `<div class="db-today-done subtle"><span>🎉 新手引导已顺利通关！点击下方「立即开刷」，马上开启你的第一轮高效刷词与刷题之旅</span></div>`
    : ((t.opens >= 2 && t.todayTotal > 0)
      ? `<div class="db-today-done">
          <div class="db-td-head">
            <span>⚡ 今日已刷战果</span>
            <b>${t.todayWords ? t.todayWords + " 词" : ""}${t.todayWords && t.todayQuiz ? " · " : ""}${t.todayQuiz ? t.todayQuiz + " 题" : ""}</b>
          </div>
          <div class="db-td-chips">${t.todayByDeck.slice(0, 4).map(d => `<span>${esc(d.label)} ${d.count}${d.unit}</span>`).join("")}</div>
        </div>`
      : (t.opens >= 2
        ? `<div class="db-today-done subtle"><span>⚡ 今日第 ${t.opens} 次开启 · 还没开刷，现在正是绝佳起步时机！</span></div>`
        : ""));

  const yestParts = [];
  if (t.yestWords) yestParts.push(`${t.yestWords} 词`);
  if (t.yestQuiz) yestParts.push(`${t.yestQuiz} 题`);
  const yestMain = isWelcome
    ? `静音护航已就绪 · <b>随时安心开刷</b>`
    : (yestParts.length
      ? `昨日完成 <b>${yestParts.join(" + ")}</b>`
      : `昨日休整充电中，今天轻装上阵！`);
  const yestSub = isWelcome
    ? "在教室或图书馆打开也不会突然外放单词，点击下方按钮才开始专注刷词"
    : (t.yestByDeck.length
      ? t.yestByDeck.slice(0, 3).map(d => `${d.label} ${d.count}${d.unit}`).join(" · ")
      : "每一轮开刷都会自动沉淀进成就墙与记忆曲线");

  const planSplit = (t.curRev || t.curNew)
    ? `复习 ${t.curRev} + 新学 ${t.curNew}`
    : `本组共 ${t.curTarget} ${t.unit}`;

  const ctaHint = (typeof ANDROID_MODE !== "undefined" && ANDROID_MODE && state.volKey)
    ? "点击按钮或按「音量下键」直接开刷并进入专注模式"
    : (window.innerWidth < 960 ? "轻点即可滑走开刷并进入专注模式" : "点击按钮或按 Enter / 空格 直接开刷并进入专注模式");

  return `<div class="db-card${playWelcomeEnter ? ' db-welcome-enter' : ''}" id="dailyBriefCard">
    <div class="db-head">
      <div class="db-greet-wrap">
        <div class="db-date-row">
          <span class="db-date-pill">${esc(formatChineseDateLabel(t.today))}</span>
          ${isWelcome
            ? `<span class="db-open-pill first">🎉 欢迎来到叮卡 · 静音护航</span>`
            : (t.opens >= 2 ? `<span class="db-open-pill">今日第 ${t.opens} 次打开</span>` : `<span class="db-open-pill first">今日首开 · 静音护航</span>`)}
        </div>
        <h2 class="db-title">${esc(isWelcome ? "欢迎使用叮卡 DingDeck" : getGreetingByHour())}</h2>
      </div>
      <button type="button" class="db-mute-pill ${isSilent ? 'muted' : ''}" onclick="toggleDailyBriefQuickMute()" title="开刷前快速静音防社死">
        ${isSilent ? '🔇 已静音' : `🔊 ${Math.round(Number(state.volume ?? 75))}% · 点此静音`}
      </button>
    </div>

    ${todaySummaryHtml}

    <div class="db-grid">
      <div class="db-panel primary">
        <div class="db-p-lbl">${isWelcome ? '🚀 首日启程计划' : '📌 今日计划'} · ${esc(t.curDeckName)}</div>
        <div class="db-p-big">${t.curLeft > 0 ? `待刷 <b>${t.curLeft}</b> ${t.unit}` : `今日已清零 🎉`}</div>
        <div class="db-p-sub">${esc(t.curTitle)} · ${esc(planSplit)}</div>
        <div class="db-prog-track"><div class="db-prog-fill" style="width:${pct}%"></div></div>
      </div>

      <div class="db-panel">
        <div class="db-p-lbl">${isWelcome ? '🛡️ 贴心静音护航' : `🏆 昨日记录${t.streak > 0 ? ` · 连续 ${t.streak} 天 🔥` : ''}`}</div>
        <div class="db-p-val">${yestMain}</div>
        <div class="db-p-sub">${esc(yestSub)}</div>
      </div>
    </div>

    <div class="db-feed">
      <div class="db-feed-top">
        <span class="db-feed-tag ${feed.live ? 'live' : ''}" id="dbFeedTag">${esc(feed.tag)}</span>
        <button type="button" class="db-feed-next" onclick="cycleDailyBriefFeed()">↻ 换一条</button>
      </div>
      <p class="db-feed-text" id="dbFeedText">${esc(feed.title)}</p>
    </div>

    <div class="db-cta-wrap">
      <button type="button" class="db-start-btn" id="btnDailyBriefStart" onclick="dismissDailyBrief('touch')">
        <span class="db-start-main">立即开刷 →</span>
        <small class="db-start-sub">${esc(ctaHint)}</small>
      </button>
    </div>
  </div>`;
}

function shouldRenderDailyBrief(data) {
  if (typeof obActive !== "undefined" && obActive) return false;
  if (!window.dailyBriefOpen || !data) return false;
  if (isVocabSubject()) {
    const mode = state.vocabUI?.[state.subject]?.mode || "card";
    return mode === "card" || mode === "quiz" || mode === "mix";
  }
  const view = state.quizUI?.[state.subject]?.view || "plan";
  return view === "plan" || view === "practice" || view === "wrong";
}

function cleanupDailyBriefGhost() {
  clearTimeout(dailyBriefGhostTimer);
  dailyBriefGhostTimer = null;
  clearTimeout(dailyBriefSeqTimer);
  dailyBriefSeqTimer = null;
  if (dailyBriefGhost) {
    dailyBriefGhost.remove();
    dailyBriefGhost = null;
  }
}

function dismissDailyBrief(source = "touch", enterZen = true) {
  if (!window.dailyBriefOpen || dailyBriefDismissing) return;
  dailyBriefDismissing = true;
  cleanupDailyBriefGhost();

  if (typeof playSfx === "function") playSfx("flip");
  if (typeof haptic === "function") haptic("ok", source);

  const btn = document.getElementById("btnDailyBriefStart");
  if (btn) btn.disabled = true;

  const runSlideToFirstCard = () => {
    dailyBriefSeqTimer = null;
    if (!window.dailyBriefOpen) {
      dailyBriefDismissing = false;
      return;
    }

    const cardEl = document.getElementById("dailyBriefCard");
    const canSlide = typeof isCardSlideAnimEnabled === "function" && isCardSlideAnimEnabled() && cardEl;
    let ghost = null, outX = 0, inStartX = 0;
    const stageEl = document.getElementById("stage");

    if (canSlide) {
      const r = cardEl.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) {
        ghost = cardEl.cloneNode(true);
        ghost.removeAttribute("id");
        ghost.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
        // Strip entrance animation class so cloning on first-launch NEVER replays opacity:0 -> 1 flash!
        ghost.classList.remove("db-welcome-enter");
        ghost.classList.add("db-outgoing-ghost");
        Object.assign(ghost.style, {
          position: "fixed",
          left: r.left + "px",
          top: r.top + "px",
          width: r.width + "px",
          height: r.height + "px",
          margin: "0",
          zIndex: "45",
          pointerEvents: "none",
          animation: "none",
          transition: "none",
          opacity: "1",
          transform: "translate3d(0, 0, 0)",
        });
        document.body.appendChild(ghost);
        dailyBriefGhost = ghost;
        const vw = window.innerWidth || 900;
        outX = -(Math.ceil(r.right) + 56);
        inStartX = Math.ceil(vw - r.left) + 56;
        // Hide underlying stage BEFORE swapping content so ZERO 1-frame flash can leak behind ghost!
        if (stageEl) {
          stageEl.style.transition = "none";
          stageEl.style.visibility = "hidden";
          stageEl.style.opacity = "0";
        }
      }
    }

    window.dailyBriefOpen = false;
    window.dailyBriefFirstWelcome = false;
    dailyBriefDismissing = false;
    document.body.classList.remove("daily-brief-active");

    if (typeof renderCurrentSubject === "function") renderCurrentSubject();

    const durMs = typeof getSlideAnimMs === "function" ? Math.max(260, getSlideAnimMs()) : 420;
    const easing = typeof CARD_PUSH_EASING !== "undefined" ? CARD_PUSH_EASING : "cubic-bezier(0.22, 1, 0.36, 1)";
    const incomingEl = stageEl || document.getElementById("vocabCardEl") || document.querySelector("#stage > .card, #stage > .done-box");

    const speakFirstWordIfReady = () => {
      if (isVocabSubject() && state.vocabUI?.[state.subject]?.mode !== "list" && queue.length && state.autoSpeak && Number(state.volume ?? 75) > 0) {
        speakWord(queue[0].w);
      }
    };

    if (ghost && durMs > 0) {
      // Phase 2: Slide frozen ghost cleanly all the way off the left edge, then glide incoming card from right!
      const exitDur = Math.max(240, Math.min(360, Math.round(durMs * 0.72)));
      const enterDelay = Math.max(200, Math.round(exitDur * 0.85));
      const enterDur = Math.max(260, durMs);
      if (incomingEl) {
        incomingEl.style.transition = "none";
        incomingEl.style.visibility = "hidden";
        incomingEl.style.opacity = "0";
        incomingEl.style.transform = `translate3d(${inStartX}px, 0, 0)`;
        void incomingEl.offsetWidth;
      }
      void ghost.offsetWidth;
      requestAnimationFrame(() => {
        ghost.style.transition = `transform ${exitDur}ms cubic-bezier(0.32, 0, 0.18, 1)`;
        ghost.style.transform = `translate3d(${outX}px, 0, 0)`;

        // Cleanly remove ghost ONLY after it has fully exited viewport
        setTimeout(() => {
          if (dailyBriefGhost === ghost) {
            ghost.remove();
            dailyBriefGhost = null;
          }
        }, exitDur + 30);

        // Phase 3: Right as Brief Card finishes clearing the viewport, glide in the first word/question card from right!
        dailyBriefSeqTimer = setTimeout(() => {
          dailyBriefSeqTimer = null;
          if (incomingEl) {
            incomingEl.style.visibility = "visible";
            incomingEl.style.opacity = "1";
            void incomingEl.offsetWidth;
            incomingEl.style.transition = `transform ${enterDur}ms ${easing}`;
            incomingEl.style.transform = "translate3d(0, 0, 0)";
            dailyBriefGhostTimer = setTimeout(() => {
              cleanupDailyBriefGhost();
              incomingEl.style.transition = "";
              incomingEl.style.transform = "";
              incomingEl.style.visibility = "";
              incomingEl.style.opacity = "";
              speakFirstWordIfReady();
            }, enterDur + 25);
          } else {
            cleanupDailyBriefGhost();
            speakFirstWordIfReady();
          }
        }, enterDelay);
      });
    } else {
      if (stageEl) {
        stageEl.style.transition = "";
        stageEl.style.visibility = "";
        stageEl.style.opacity = "";
      }
      speakFirstWordIfReady();
    }
  };

  // Phase 1 FIRST: Enter Focus / Zen Mode on BOTH Desktop & Mobile before sliding left to card #1!
  const willZen = enterZen && state.autoFocusMode !== false && !document.body.classList.contains("desk-zen") && typeof triggerDesktopZenIfEnabled === "function";
  if (willZen) {
    const zenAnimated = typeof isZenMorphAnimEnabled === "function" ? isZenMorphAnimEnabled() : true;
    triggerDesktopZenIfEnabled();
    if (zenAnimated) {
      const zenWaitMs = window.innerWidth >= 960 ? 470 : 420;
      dailyBriefSeqTimer = setTimeout(runSlideToFirstCard, zenWaitMs);
      return;
    }
  }

  runSlideToFirstCard();
}
