/* DingDeck (叮卡·全科词题速刷台) Multi-Subject Study Engine v2.7.0 */
const STORAGE_KEY = "examsprint_state_v1";
const SUBJECT_LIST = [
  { id: "cet6_merged_full", label: "六级卷听全量", ico: "六", color: "#1F4E79", total: 12803, tag: "12803词·卷听合并", desc: "1990–2026 六级99套卷面+103套听力无删减精洗合并（含1次词与真题专名）", type: "vocab", fullMode: true },
  { id: "cet4_merged_full", label: "四级卷听全量", ico: "四", color: "#0891B2", total: 9754, tag: "9754词·卷听合并", desc: "1989–2026 四级100套卷面+42套听力无删减精洗合并（含1次词与真题专名）", type: "vocab", fullMode: true },
  { id: "kaoyan_en1_full", label: "考研英一全量", ico: "英", color: "#4F46E5", total: 8806, tag: "8806词·41年+926词族", desc: "1986–2026 考研英一41年全量 + 28考研926核心词族与写作增补（含50僻义）", type: "vocab", fullMode: true },
  { id: "kaoyan_en1_quiz", label: "考研英一特训", ico: "译", color: "#6366F1", total: 130, tag: "130题·完形/阅读/译/写", desc: "28考研英一语法长难句 + 12篇范文 + 2套全真100分模考卷", type: "quiz" },
  { id: "math1", label: "考研数一", ico: "数", color: "#0D9488", total: 171, tag: "171题·23册+3套母题", desc: "3套150分母题卷 + 28考研23册全章系统精练 · 100%SymPy验算", type: "quiz" },
  { id: "control816", label: "自控原理816", ico: "控", color: "#D97706", total: 153, tag: "153题·1–9章+3套卷", desc: "重交816 3套卷 + 28考研1–9章全书系统精练与高频避坑", type: "quiz" },
  { id: "politics", label: "考研政治", ico: "政", color: "#DC2626", total: 214, tag: "214题·26册+3套卷", desc: "3套冲刺卷 + 28考研六大板块26册系统精练与帽子排雷", type: "quiz" },
];

let DATA_CACHE = {};
let SERVER_MODE = false;
let ANDROID_MODE = (typeof window.AndroidBridge === "object" && window.AndroidBridge !== null);
if (ANDROID_MODE && document.body) document.body.classList.add("android-env");
let LAN_URL = "";
let saveTimer = null;
let carouselScrollTimer = null;
let carouselSuppress = false;
let toastTimer = null;
let pendingCommit = null;
let dayDrawerOpen = false;
// Remember an unfinished selection when browsing other decks in this session.
const openDayDrawers = new Set();
let lastVocabRecord = null;
let vocabHistory = [];
let historyCursor = -1;
let cardMode = "hidden"; // 'hidden' | 'hint' | 'brief' | 'full'
let cardMaxRevealStage = 0; // 0 = never peeked | 1 = viewed Stage 1 hint | 2 = viewed Stage 2 full meaning
let cardSwipeDidMove = false;
let cardEnterAnim = ""; // '' | 'anim-from-left' | 'anim-from-right'
let waitingNext = null; // null | { level: 'mid' | 'no' } — 模糊/不认识常驻释义，待再次单击音量下键切下一词！
let layoutEditMode = false;
let deskLayoutEditMode = false;
let zenAnimTimer = null;
let zenAnimSeq = 0;

function getAllSubjects() {
  const hidden = new Set(Array.isArray(state.hiddenBuiltinDecks) ? state.hiddenBuiltinDecks : []);
  const cloudMeta = (state.cloudDeckMeta && typeof state.cloudDeckMeta === "object") ? state.cloudDeckMeta : {};
  const builtinIds = new Set(SUBJECT_LIST.map(s => s.id));
  const customIds = new Set((state.customDecks || []).map(d => d.id));
  const builtins = SUBJECT_LIST.filter(s => !hidden.has(s.id)).map(s => {
    const cm = cloudMeta[s.id];
    if (!cm) return s;
    return Object.assign({}, s, {
      label: cm.name || s.label,
      total: Number(cm.total) || s.total,
      tag: cm.tag || s.tag,
      desc: cm.desc || s.desc,
      cloudVersion: cm.version || cm.updated || "",
    });
  });
  const custom = (state.customDecks || []).map(d => ({
    id: d.id,
    label: d.name,
    ico: d.ico || (d.name || "词").slice(0, 1),
    color: d.color || "#EA580C",
    total: (d.questions || d.vocab || []).length,
    tag: d.questions ? d.questions.length + (d.isBook ? "张·教材卡" : "题·自定义") : d.isOfficialPack ? `${(d.vocab || []).length}词·官方扩展` : `${(d.vocab || []).length}词·自定义`,
    desc: d.meta || "用户自定义导入词表",
    type: d.questions ? "quiz" : "vocab",
    isCustom: true,
    isOfficialPack: !!d.isOfficialPack,
  }));
  const cloudExtras = Object.values(cloudMeta)
    .filter(m => m && m.id && !builtinIds.has(m.id) && !customIds.has(m.id))
    .map(m => ({
      id: m.id,
      label: m.name || m.id,
      ico: m.ico || (m.name || "库").slice(0, 1),
      color: m.color || "#0284C7",
      total: Number(m.total) || 0,
      tag: m.tag || (m.type === "quiz" ? `${m.total || 0}题·官方云端` : `${m.total || 0}词·官方云端`),
      desc: m.desc || "官方下载中心云端扩展库",
      type: m.type === "quiz" ? "quiz" : "vocab",
      isCustom: true,
      isOfficialPack: true,
      isCloudDeck: true,
      cloudVersion: m.version || m.updated || "",
    }));
  const combined = [...builtins, ...custom, ...cloudExtras];
  return combined.length ? combined : [SUBJECT_LIST[0]];
}

/* ==================== WEB AUDIO CRISP RHYTHM SFX ENGINE ==================== */
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    try { audioCtx.resume(); } catch (e) {}
  }
  return audioCtx;
}

function playSfx(kind) {
  if (!state.sfx) return;
  // 模式选择 & 新手教程阶段：统一使用柔和Q弹的 flip 提示音，既避免课堂误响清脆高音“叮”，也与正式开刷的“叮！”形成区分
  const inOnboardingPhase = (typeof obActive !== "undefined" && obActive)
    || !!document.getElementById("modeWelcomeOverlay")?.classList.contains("open");
  const effectiveKind = inOnboardingPhase ? "flip" : kind;
  // 安卓端优先走原生 AudioTrack PCM 铃声：零延迟、不依赖首次触屏即可直接用音量下键叮叮叮！
  if (ANDROID_MODE && typeof window.AndroidBridge.playSfx === "function") {
    try { window.AndroidBridge.playSfx(effectiveKind); return; } catch (e) {}
  }
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const volScale = Math.max(0.02, Math.min(1.0, (Number(state.volume ?? 75)) / 100));
    if (effectiveKind === "ok") {
      // 清脆通透的“叮！”（C6 + E6 + C7 铃铛泛音，极爽刷词节奏感）
      const freqs = [1046.5, 1318.5, 2093.0];
      const gains = [0.22 * volScale, 0.14 * volScale, 0.08 * volScale];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 2 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now + idx * 0.018);
        g.gain.setValueAtTime(0.001, now + idx * 0.018);
        g.gain.linearRampToValueAtTime(gains[idx], now + idx * 0.018 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.018 + 0.24);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now + idx * 0.018);
        osc.stop(now + idx * 0.018 + 0.26);
      });
    } else if (effectiveKind === "mid") {
      // 模糊：温润水滴/木鱼双跳音“咚-噔”（提醒稍后再测，柔和不刺耳）
      [[587.3, 0, 0.12], [698.5, 0.075, 0.15]].forEach(([f, delay, dur]) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + delay);
        g.gain.setValueAtTime(0.001, now + delay);
        g.gain.linearRampToValueAtTime(0.18 * volScale, now + delay + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.02);
      });
    } else if (effectiveKind === "no") {
      // 不认识：低沉圆润的下降双音“嗡-咚”（清晰区分回炉进错词本，不刺耳）
      [[261.6, 0, 0.12], [196.0, 0.085, 0.20]].forEach(([f, delay, dur]) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now + delay);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + delay + dur);
        g.gain.setValueAtTime(0.001, now + delay);
        g.gain.linearRampToValueAtTime(0.20 * volScale, now + delay + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.02);
      });
    } else if (kind === "flip") {
      // 轻巧翻牌/切科微响“哒”
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
      g.gain.setValueAtTime(0.09 * volScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  } catch (e) {}
}

function haptic(kindOrMs, source = "touch") {
  // 独立控制「手按屏幕选择」与「物理音量键盲刷」震动开关
  if (source === "vol") {
    if (state.hapticVol === false) return;
  } else {
    if (state.hapticTouch === false) return;
  }
  const kind = typeof kindOrMs === "string" ? kindOrMs
    : (kindOrMs >= 30 ? "no" : (kindOrMs >= 20 ? "mid" : (kindOrMs >= 15 ? "ok" : "flip")));

  if (ANDROID_MODE) {
    if (typeof window.AndroidBridge.vibratePattern === "function") {
      try { window.AndroidBridge.vibratePattern(kind); return; } catch (e) {}
    }
    if (typeof window.AndroidBridge.vibrate === "function") {
      const ms = kind === "no" ? 45 : (kind === "mid" ? 26 : (kind === "ok" ? 16 : 12));
      try { window.AndroidBridge.vibrate(ms); return; } catch (e) {}
    }
    return;
  }
  // 移动端浏览器优雅降级 Web Vibration API
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    const patterns = {
      ok: [18, 34, 24],
      mid: [55, 65, 72],
      no: [95, 55, 110, 55, 145],
      hold1: [14],
      hold2: [14, 30, 20],
      flip: [12],
    };
    try { navigator.vibrate(patterns[kind] || [12]); } catch (e) {}
  }
}

function showKeyToast(text, cls) {
  const el = document.getElementById("keyToast");
  if (!el) return;
  el.textContent = text;
  el.className = "key-toast show " + (cls || "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove("show"); }, 850);
}

/* ==================== STATE & PERSISTENCE ==================== */
let state = {
  subject: "cet6_merged_full",
  uiStyle: "card", // 'card' | 'immersive'
  autoFocusMode: true, // Desktop: auto-collapse surrounding rails & scale up study stage upon first rating/answer
  onlineCustomBg: true,
  onboardingDone: false,
  dark: false,
  sfx: true,
  volKey: true,
  choiceKeyMode: "binary", // 'binary' (①系统自动分组·默认) | 'multitap' (②系统不分组) | 'direct' (仅电脑·键位直选)
  keyOpMode: "hold", // 'hold' (④单按与长按·默认) | 'multitap' (③单、二、三击)
  holdStage1Ms: 280, // 单按与长按：第1阶长按时长（180–800ms，默认 0.28 秒）
  holdStage2Ms: 580, // 单按与长按：第2阶长按时长（360–1500ms，默认 0.58 秒）
  mpencilDoubleTap: "wheel", // M-Pencil 双击手势：'wheel' (功能圆盘·默认) | 'eraser' (快切橡皮) | 'off' (关闭)
  mpencilWheelSide: "right", // M-Pencil 功能圆盘停靠角：'right' (右下角·默认) | 'left' (左下角)
  choiceDirectKeys: ["a", "b", "c", "d", "e"],
  choiceConfirmMs: 750, // 不分组 + 单多击 选定前蓝光蓄力等待时长（300–2000ms，默认 0.75 秒）
  silentPeekCalib: true, // 看1阶提示后选秒懂后台记模糊，看完整释义后选秒懂后台记不认识（默认开启）
  deskKeybinds: {
    vocab: { no: "q", mid: "w", ok: "e", hint: "s", prev: "a", next: "d" },
    choice: { up: "w", down: "s", prev: "a", next: "d" },
  },
  hapticTouch: true,
  hapticVol: true,
  volume: 75,
  layout: { order: "prev-top", dockPos: 38 },
  deskZenLayout: { x: 9, y: 10, w: 82, h: 78 },
  daily: 200,
  briefRevealMs: 550,   // 「秒懂」后简明释义停留时长（0–5000ms，0=关闭直接切词，默认 0.55 秒）
  slideAnimMs: 480,     // 卡片左右平移推入过渡时长（0–1200ms，0=无动画瞬切，默认 0.48 秒舒缓不眼花）
  cardSlideStyle: "ppt",// 'ppt' (PPT整卡平滑推入) | 'text-fade' (仅文字向左轻滑淡出)
  animMaster: true,     // 全局动效总开关（低配设备关闭一键禁用全部动效）
  animCardSlide: true,  // 卡片翻页动效开关
  animZenMorph: true,   // 专注模式展开/收起过渡动效开关
  animBackdrop: true,   // 电影沉浸背景慢推镜头与虚化动效开关
  animUiMicro: true,    // 按键弹跳、释义浮现与弹窗微动效开关
  autoSpeak: true,
  accent: "en-US",
  listMasked: true,
  firstInstallDate: null,
  activeDaysMap: {},
  conceptVault: {},
  vocabVault: {},
  conceptFocusData: {},
  hiddenBuiltinDecks: [],
  customDecks: [],
  cloudDeckMeta: {},
  vocabUI: {
    cet6: { day: "d1", sub: "all", mode: "card" },
    cet6_merged_full: { day: "d1", sub: "all", mode: "card" },
    cet6_full: { day: "d1", sub: "all", mode: "card" },
    cet6_listening: { day: "d1", sub: "all", mode: "card" },
    cet4_merged_full: { day: "d1", sub: "all", mode: "card" },
    cet4_listening: { day: "d1", sub: "all", mode: "card" },
    kaoyan_en1: { day: "d1", sub: "all", mode: "card" },
    kaoyan_en1_full: { day: "d1", sub: "all", mode: "card" },
    kaoyan_en2_full: { day: "d1", sub: "all", mode: "card" },
  },
  vocabProg: {
    cet6: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    cet6_merged_full: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    cet6_full: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    cet6_listening: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    cet4_merged_full: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    cet4_listening: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    kaoyan_en1: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    kaoyan_en1_full: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    kaoyan_en2_full: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
  },
  quizUI: {
    kaoyan_en1_quiz: { view: "practice", setFilter: "all", types: { choice: true, short: true, big: false } },
    math1: { view: "practice", setFilter: "all", types: { choice: true, fill: true, big: false } },
    control816: { view: "practice", setFilter: "all", types: { choice: true, short: true, big: false, plot: false } },
    politics: { view: "practice", setFilter: "all", types: { single: true, multi: true, big: false } },
  },
  quizProg: {
    kaoyan_en1_quiz: { done: {}, wrong: {} },
    math1: { done: {}, wrong: {} },
    control816: { done: {}, wrong: {} },
    politics: { done: {}, wrong: {} },
  },
};

let queue = [];
let revealed = false;
let hintOpen = false;
let quizAnswered = false;
let lastQuizPick = null;
let quizOptions = [];
let multiSelected = new Set();
let listSearch = "";
let listLimit = 60;

function ensureVocabState(id) {
  const s = getAllSubjects().find(x => x.id === id);
  const defDay = (s && s.fullMode) ? "all" : "d1";
  if (!state.vocabUI[id]) state.vocabUI[id] = { day: defDay, sub: "all", mode: "card" };
  if (typeof ensureVocabSrsSchema === "function") {
    ensureVocabSrsSchema(id);
  } else {
    if (!state.vocabProg[id]) state.vocabProg[id] = { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {}, srs: {}, plan: null };
    if (!state.vocabProg[id].history || typeof state.vocabProg[id].history !== "object") state.vocabProg[id].history = {};
  }
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function formatPos(item) {
  if (!item) return "";
  let p = String(item.p || "").trim();
  if (!p || p === "熟词僻义") {
    const m = String(item.m || "").match(/\b(n\.|v\.|vt\.|vi\.|adj\.|adv\.|prep\.|conj\.|pron\.|num\.|art\.|int\.)/i);
    return m ? m[1].toLowerCase() : "熟词僻义";
  }
  return p;
}

function highlightWordInEx(ex, word) {
  if (!ex) return "";
  const safeEx = esc(ex);
  const base = String(word || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!base) return safeEx;
  const stem = base.length > 4 && /[ey]$/i.test(base) ? base.slice(0, -1) : base;
  try {
    const re = new RegExp(`\\b(${base}[a-z]*|${stem}[a-z]{1,4})\\b`, "i");
    return safeEx.replace(re, "<b>$1</b>");
  } catch (e) {
    return safeEx;
  }
}

function renderMd(mdText) {
  if (!mdText) return "";
  const mathSlots = [];
  let s = String(mdText);
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, (m) => { const idx = mathSlots.length; mathSlots.push(esc(m)); return `@@MATH${idx}@@`; });
  s = s.replace(/(?<!\$)\$(?!\$)([^$\n]+?)(?<!\$)\$(?!\$)/g, (m) => { const idx = mathSlots.length; mathSlots.push(esc(m)); return `@@MATH${idx}@@`; });
  const lines = s.split(/\r?\n/);
  let html = [], inTable = false, tableRows = [];
  function fmtInline(t) {
    return esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
  }
  function flushTable() {
    if (!inTable) return;
    const rows = tableRows.filter(r => !r.every(c => /^:?-{2,}:?$/.test(c.trim())));
    if (rows.length) {
      let t = "<table><thead><tr>" + rows[0].map(c => `<th>${fmtInline(c)}</th>`).join("") + "</tr></thead><tbody>";
      for (let i = 1; i < rows.length; i++) t += "<tr>" + rows[i].map(c => `<td>${fmtInline(c)}</td>`).join("") + "</tr>";
      html.push(t + "</tbody></table>");
    }
    inTable = false; tableRows = [];
  }
  for (let i = 0; i < lines.length; i++) {
    const tr = lines[i].trim();
    if (tr.startsWith("|") && tr.endsWith("|")) {
      inTable = true; tableRows.push(tr.slice(1, -1).split("|").map(c => c.trim())); continue;
    } else flushTable();
    if (!tr) continue;
    if (/^-{3,}$/.test(tr)) { html.push("<hr style='border:none;border-top:1px solid var(--border);margin:8px 0'>"); continue; }
    const mh = tr.match(/^(#{1,4})\s+(.*)$/);
    if (mh) { const lvl = Math.min(4, mh[1].length); html.push(`<h${lvl}>${fmtInline(mh[2])}</h${lvl}>`); continue; }
    if (tr.startsWith(">")) { html.push(`<div class="hint-box">${fmtInline(tr.replace(/^>\s?/, ""))}</div>`); continue; }
    if (/^[-*]\s+/.test(tr)) { html.push(`<div style="padding-left:14px;margin:3px 0">• ${fmtInline(tr.replace(/^[-*]\s+/, ""))}</div>`); continue; }
    html.push(`<p style="margin:5px 0">${fmtInline(tr)}</p>`);
  }
  flushTable();
  return html.join("\n").replace(/@@MATH(\d+)@@/g, (_, idx) => mathSlots[Number(idx)]);
}

function renderKatexIn(el) {
  if (!el || typeof window.renderMathInElement !== "function") return;
  try {
    window.renderMathInElement(el, {
      delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }],
      throwOnError: false, strict: false,
    });
  } catch (e) {}
}

function mergeState(saved) {
  if (!saved || typeof saved !== "object") return;
  for (const k of ["subject", "uiStyle", "autoFocusMode", "onlineCustomBg", "onboardingDone", "modeChosen", "defaultScheduleMode", "dailyBriefMeta", "firstInstallDate", "dark", "sfx", "volKey", "choiceKeyMode", "keyOpMode", "holdStage1Ms", "holdStage2Ms", "mpencilDoubleTap", "mpencilWheelSide", "choiceDirectKeys", "choiceConfirmMs", "silentPeekCalib", "hapticTouch", "hapticVol", "volume", "daily", "briefRevealMs", "slideAnimMs", "cardSlideStyle", "animMaster", "animCardSlide", "animZenMorph", "animBackdrop", "animUiMicro", "autoSpeak", "accent", "listMasked"]) {
    if (saved[k] !== undefined) state[k] = saved[k];
  }
  for (const key of ["readingPaperSide", "readingRailSide", "rsPeekEdge"]) {
    if (saved[key] === "left" || saved[key] === "right") state[key] = saved[key];
  }
  if (Number.isFinite(saved.readingDraftRatio) && saved.readingDraftRatio > 0 && saved.readingDraftRatio < 1) {
    state.readingDraftRatio = saved.readingDraftRatio;
  }
  if (Number.isFinite(saved.rsPeekY) && saved.rsPeekY >= 12 && saved.rsPeekY <= 93) state.rsPeekY = saved.rsPeekY;
  if (saved.deskKeybinds && typeof saved.deskKeybinds === "object") {
    state.deskKeybinds = {
      vocab: Object.assign({ no: "q", mid: "w", ok: "e", hint: "s", prev: "a", next: "d" }, saved.deskKeybinds.vocab || {}),
      choice: Object.assign({ up: "w", down: "s", prev: "a", next: "d" }, saved.deskKeybinds.choice || {}),
    };
  }
  if (saved.activeDaysMap && typeof saved.activeDaysMap === "object") {
    state.activeDaysMap = Object.assign({}, state.activeDaysMap || {}, saved.activeDaysMap);
  }
  if (saved.conceptVault && typeof saved.conceptVault === "object") {
    state.conceptVault = Object.assign({}, state.conceptVault || {}, saved.conceptVault);
  }
  if (saved.vocabVault && typeof saved.vocabVault === "object") {
    state.vocabVault = Object.assign({}, state.vocabVault || {}, saved.vocabVault);
  }
  if (saved.conceptFocusData && typeof saved.conceptFocusData === "object") {
    state.conceptFocusData = Object.assign({}, state.conceptFocusData || {}, saved.conceptFocusData);
  }
  if (Array.isArray(saved.hiddenBuiltinDecks)) {
    state.hiddenBuiltinDecks = [...new Set(saved.hiddenBuiltinDecks.filter(Boolean))];
  }
  if (readExamCountdowns(saved.examCountdowns)) state.examCountdowns = saved.examCountdowns;
  if (saved.layout && typeof saved.layout === "object") {
    state.layout = Object.assign({ order: "prev-top", dockPos: 38 }, saved.layout);
  }
  if (saved.deskZenLayout && typeof saved.deskZenLayout === "object") {
    state.deskZenLayout = Object.assign({ x: 9, y: 10, w: 82, h: 78 }, saved.deskZenLayout);
  }
  if (saved.cloudDeckMeta && typeof saved.cloudDeckMeta === "object" && !Array.isArray(saved.cloudDeckMeta)) {
    state.cloudDeckMeta = Object.assign({}, saved.cloudDeckMeta);
    Object.values(state.cloudDeckMeta).forEach(m => {
      if (!m || !m.id) return;
      if (m.type === "quiz") {
        if (!state.quizUI[m.id]) state.quizUI[m.id] = { day: "d1", view: "plan", types: { single: true, multi: true, choice: true, fill: true, short: true, big: true, plot: true }, setFilter: "all" };
        if (!state.quizProg[m.id]) state.quizProg[m.id] = { done: {}, wrong: {}, srs: {} };
      } else {
        if (!state.vocabUI[m.id]) state.vocabUI[m.id] = { day: "d1", sub: "all", mode: "card" };
        if (!state.vocabProg[m.id]) state.vocabProg[m.id] = { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} };
      }
    });
  }
  if (Array.isArray(saved.customDecks)) {
    state.customDecks = saved.customDecks;
    saved.customDecks.forEach(d => {
      if (d.questions) { initializeQuizDeck(d); return; }
      if (!state.vocabUI[d.id]) state.vocabUI[d.id] = { day: "d1", sub: "all", mode: "card" };
      if (!state.vocabProg[d.id]) state.vocabProg[d.id] = { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} };
    });
  }
  if (saved.vocabUI) Object.keys(saved.vocabUI).forEach(k => state.vocabUI[k] = Object.assign(state.vocabUI[k] || {}, saved.vocabUI[k]));
  if (saved.vocabProg) Object.keys(saved.vocabProg).forEach(k => state.vocabProg[k] = Object.assign({ mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} }, saved.vocabProg[k]));
  SUBJECT_LIST.filter(s => s.type === "vocab").forEach(s => ensureVocabState(s.id));
  if (saved.quizUI) Object.keys(saved.quizUI).forEach(k => state.quizUI[k] = Object.assign(state.quizUI[k] || {}, saved.quizUI[k]));
  if (saved.quizProg) Object.keys(saved.quizProg).forEach(k => state.quizProg[k] = Object.assign({ done: {}, wrong: {} }, saved.quizProg[k]));
}

async function initPersistence() {
  try {
    const localRaw = localStorage.getItem(STORAGE_KEY);
    if (localRaw) mergeState(JSON.parse(localRaw));
  } catch (e) {}

  if (ANDROID_MODE) {
    try {
      const raw = window.AndroidBridge.loadProgress();
      if (raw) {
        const disk = JSON.parse(raw);
        if (disk && Object.keys(disk).length) mergeState(disk);
      }
      if (typeof window.AndroidBridge.setVolumeKeyEnabled === "function") {
        window.AndroidBridge.setVolumeKeyEnabled(!!state.volKey);
      }
      if (typeof window.AndroidBridge.setVolOpMode === "function") {
        const opMode = typeof getKeyOpMode === "function" ? getKeyOpMode() : (state.keyOpMode === "multitap" ? "multitap" : "hold");
        window.AndroidBridge.setVolOpMode(opMode);
      }
      if (typeof window.AndroidBridge.setStylusDoubleTapEnabled === "function") {
        window.AndroidBridge.setStylusDoubleTapEnabled(state.mpencilDoubleTap !== "off");
      }
      if (typeof window.AndroidBridge.getMediaVolume === "function") {
        state.volume = window.AndroidBridge.getMediaVolume();
      }
      document.getElementById("syncBadge").textContent = "原生离线存储 · 音量键盲刷已就绪";
    } catch (e) {}
    applyVisualPrefs();
    return;
  }

  document.getElementById("rowVolKey").style.display = "none";
  try {
    const r = await fetch("/api/info", { cache: "no-store" });
    if (r.ok) {
      const info = await r.json();
      SERVER_MODE = true;
      LAN_URL = info.lan_url || "";
      document.getElementById("syncBadge").textContent = "桌面磁盘持久化 · user_progress.json";
      const dsb = document.getElementById("deskSyncBadge");
      if (dsb) dsb.textContent = "磁盘持久化 · user_progress.json";
      if (LAN_URL) {
        document.getElementById("btnLan").style.display = "inline-block";
        const dbl = document.getElementById("deskBtnLan");
        if (dbl) dbl.style.display = "block";
      }
      const pr = await fetch("/api/progress", { cache: "no-store" });
      if (pr.ok) {
        const disk = await pr.json();
        if (disk && Object.keys(disk).length) mergeState(disk);
        if (typeof window.setLocalStorageHealth === "function") window.setLocalStorageHealth(true, "", false);
      } else {
        const errObj = await pr.json().catch(() => ({}));
        if (typeof window.setLocalStorageHealth === "function") {
          window.setLocalStorageHealth(false, errObj.file_error || "本地进度文件读取失败", false);
        }
      }
    }
  } catch (e) {
    SERVER_MODE = false;
    document.getElementById("syncBadge").textContent = "浏览器本地持久化记忆已开启";
    const dsb = document.getElementById("deskSyncBadge");
    if (dsb) dsb.textContent = "本地浏览器持久记忆";
  }
  applyVisualPrefs();
}

function setSwitchUI(id, isOn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.toggle("on", !!isOn);
  el.setAttribute("aria-checked", isOn ? "true" : "false");
}

function applyVisualPrefs() {
  document.body.classList.toggle("dark", !!state.dark);
  document.body.classList.toggle("immersive", state.uiStyle === "immersive");
  const selStyle = document.getElementById("selUiStyle");
  if (selStyle) selStyle.value = state.uiStyle || "card";
  setSwitchUI("btnOnlineCustomBg", state.onlineCustomBg !== false);
  setSwitchUI("btnAutoFocus", state.autoFocusMode !== false);
  const rowAf = document.getElementById("rowAutoFocus");
  if (rowAf) rowAf.style.display = "flex";
  document.getElementById("btnTheme").textContent = state.dark ? "日间" : "夜间";
  document.getElementById("btnSfx").textContent = state.sfx ? "音效开" : "静音";
  const dt = document.getElementById("deskBtnTheme");
  if (dt) dt.textContent = state.dark ? "日间" : "夜间";
  const ds = document.getElementById("deskBtnSfx");
  if (ds) ds.textContent = state.sfx ? "音效开" : "静音";
  setSwitchUI("btnSfxSet", !!state.sfx);
  setSwitchUI("btnVolKey", !!state.volKey);
  if (typeof syncChoiceKeyModeUI === "function") syncChoiceKeyModeUI();
  if (typeof syncMpencilSettingsUI === "function") syncMpencilSettingsUI();
  setSwitchUI("btnSilentPeekCalib", state.silentPeekCalib !== false);
  setSwitchUI("btnHapticTouch", state.hapticTouch !== false);
  setSwitchUI("btnHapticVol", state.hapticVol !== false);

  syncBriefRevealUI();
  syncSlideAnimUI();
  syncMotionPrefsUI();
  document.getElementById("selAccent").value = state.accent || "en-US";
  setSwitchUI("btnAutoSpeak", !!state.autoSpeak);
  syncVolumeUI(state.volume ?? 75);
  if (typeof applyDesktopZenLayoutVars === "function") applyDesktopZenLayoutVars();
}


function syncVolumeUI(val) {
  const v = Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
  for (const id of ["mobVolSlider", "deskVolSlider"]) {
    const el = document.getElementById(id);
    if (el) {
      el.value = String(v);
      el.style.setProperty("--vol-pct", v + "%");
    }
  }
  for (const id of ["mobVolPct", "mobZenVolPct", "deskVolPct"]) {
    const el = document.getElementById(id);
    if (el) el.textContent = v + "%";
  }
}

function onVolumeSliderInput(rawVal, showHint) {
  let v = Math.max(0, Math.min(100, Math.round(Number(rawVal) || 0)));
  if (ANDROID_MODE && typeof window.AndroidBridge.setMediaVolume === "function") {
    try { v = window.AndroidBridge.setMediaVolume(v); } catch (e) {}
  }
  state.volume = v;
  syncVolumeUI(v);
  if (showHint) showKeyToast(`音量 ${v}%`, "");
  saveState();
}

let localSaveTimer = null;
function flushSaveStateNow() {
  if (localSaveTimer) {
    clearTimeout(localSaveTimer);
    localSaveTimer = null;
  }
  let raw = "";
  let localOk = true;
  try {
    raw = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, raw);
  } catch (e) { localOk = false; }
  if (ANDROID_MODE) {
    try {
      const ok = window.AndroidBridge.saveProgress(raw || JSON.stringify(state));
      if (ok === false) localOk = false;
    } catch (e) { localOk = false; }
    if (typeof window.setLocalStorageHealth === "function") {
      window.setLocalStorageHealth(localOk, localOk ? "" : "手机本地进度写入失败", false);
    }
    if (typeof window.onLocalStateSaved === "function") window.onLocalStateSaved();
    return;
  }
  if (SERVER_MODE) {
    if (typeof window.setLocalStorageHealth === "function") window.setLocalStorageHealth(true, "", true);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const payload = (typeof buildSyncStatePayload === "function") ? buildSyncStatePayload() : state;
      fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        .then(r => {
          if (typeof window.setLocalStorageHealth === "function") {
            window.setLocalStorageHealth(r.ok, r.ok ? "" : "本地磁盘存档写入失败", false);
          }
        })
        .catch(() => {
          if (typeof window.setLocalStorageHealth === "function") {
            window.setLocalStorageHealth(false, "本地磁盘服务连接失败", false);
          }
        });
    }, 200);
  } else if (typeof window.setLocalStorageHealth === "function") {
    window.setLocalStorageHealth(localOk, localOk ? "" : "浏览器本地存储写入失败", false);
  }
  if (typeof window.onLocalStateSaved === "function") window.onLocalStateSaved();
}

function saveState(immediate = false) {
  if (immediate) { flushSaveStateNow(); return; }
  clearTimeout(localSaveTimer);
  localSaveTimer = setTimeout(flushSaveStateNow, 160);
}
window.addEventListener("pagehide", () => { if (localSaveTimer) flushSaveStateNow(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && localSaveTimer) flushSaveStateNow(); });

async function loadSubjectData(id) {
  if (DATA_CACHE[id]) return DATA_CACHE[id];
  if (state.cloudDeckMeta && state.cloudDeckMeta[id] && typeof loadCloudDeckFromIdb === "function") {
    try {
      const idbDeck = await loadCloudDeckFromIdb(id);
      if (idbDeck && (Array.isArray(idbDeck.vocab) || Array.isArray(idbDeck.questions))) {
        DATA_CACHE[id] = idbDeck;
        if (idbDeck.conceptCards && typeof idbDeck.conceptCards === "object" && typeof aiConceptCardCache !== "undefined" && aiConceptCardCache instanceof Map) {
          for (const [k, card] of Object.entries(idbDeck.conceptCards)) {
            if (k && card && typeof card === "object" && !aiConceptCardCache.has(k)) aiConceptCardCache.set(k, card);
          }
        }
        return idbDeck;
      }
    } catch (e) {}
  }
  const custom = (state.customDecks || []).find(d => d.id === id);
  if (custom) {
    DATA_CACHE[id] = custom;
    return custom;
  }
  if (ANDROID_MODE) {
    const raw = window.AndroidBridge.readData(id);
    if (!raw) throw new Error("内置题库读取失败：" + id);
    const obj = JSON.parse(raw);
    DATA_CACHE[id] = obj;
    return obj;
  }
  const url = SERVER_MODE ? `/api/data/${id}` : `data/${id}.json`;
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error("无法加载数据：" + id);
  const obj = await r.json();
  DATA_CACHE[id] = obj;
  return obj;
}

/* ==================== BOTTOM SLIM CENTERED SNAP-CAROUSEL SUBJECT SWITCHER ==================== */
function buildBottomCarousel() {
  const wrap = document.getElementById("subjCarousel");
  const dots = document.getElementById("carouselDots");
  const list = getAllSubjects();
  wrap.innerHTML = list.map((s, idx) => `
    <div class="subj-card ${inStudyPlan(s.id) ? 'planned' : ''} ${s.id === state.subject ? 'active' : ''}" data-id="${s.id}" data-idx="${idx}" onclick="onCarouselCardTap('${s.id}')">
      ${planRibbon(s.id)}
      <div class="sc-top">
        <div class="sc-name-wrap">
          <span class="sc-name">${esc(s.label)}</span>
          <span class="sc-sub">${esc(s.tag)}</span>
        </div>
        ${s.id === state.subject ? '<span class="sc-pill">使用中</span>' : ''}
      </div>
    </div>
  `).join("");
  dots.innerHTML = list.map((s, idx) => `
    <span class="c-dot ${s.id === state.subject ? 'active' : ''}" onclick="onCarouselCardTap('${s.id}')"></span>
  `).join("");

  wrap.onscroll = () => {
    if (carouselSuppress || document.body.classList.contains("ink-work") || document.body.classList.contains("desk-zen") || window.innerWidth >= 960) return;
    clearTimeout(carouselScrollTimer);
    carouselScrollTimer = setTimeout(() => {
      if (carouselSuppress || !wrap.clientWidth || document.body.classList.contains("ink-work") || document.body.classList.contains("desk-zen") || window.innerWidth >= 960) return;
      const wRect = wrap.getBoundingClientRect();
      const centerX = wRect.left + wRect.width / 2;
      let bestId = state.subject, bestDist = 1e9;
      wrap.querySelectorAll(".subj-card").forEach(card => {
        const cRect = card.getBoundingClientRect();
        const d = Math.abs((cRect.left + cRect.width / 2) - centerX);
        if (d < bestDist) { bestDist = d; bestId = card.dataset.id; }
      });
      if (bestId !== state.subject) {
        playSfx("flip");
        haptic(12);
        switchSubject(bestId, false);
      }
    }, 130);
  };
}

function updateBottomCarouselActive(scrollIntoCenter, instant) {
  const wrap = document.getElementById("subjCarousel");
  const cards = wrap.querySelectorAll(".subj-card");
  const dots = document.querySelectorAll("#carouselDots .c-dot");
  let activeCard = null;
  cards.forEach((c, idx) => {
    const isAct = c.dataset.id === state.subject;
    c.classList.toggle("active", isAct);
    let pill = c.querySelector(".sc-pill");
    if (isAct && !pill) {
      c.querySelector(".sc-top")?.insertAdjacentHTML("beforeend", '<span class="sc-pill">使用中</span>');
    } else if (!isAct && pill) {
      pill.remove();
    }
    if (dots[idx]) dots[idx].classList.toggle("active", isAct);
    if (isAct) activeCard = c;
  });
  if (scrollIntoCenter && activeCard) {
    clearTimeout(carouselScrollTimer);
    carouselSuppress = true;
    const centerNow = () => {
      if (!wrap.clientWidth || !activeCard.isConnected) return;
      const wRect = wrap.getBoundingClientRect();
      const cRect = activeCard.getBoundingClientRect();
      const delta = (cRect.left + cRect.width / 2) - (wRect.left + wRect.width / 2);
      const target = Math.max(0, wrap.scrollLeft + delta);
      wrap.scrollTo({ left: target, behavior: instant ? "instant" : "smooth" });
    };
    centerNow();
    if (instant) requestAnimationFrame(centerNow);
    setTimeout(() => { carouselSuppress = false; }, instant ? 90 : 420);
  }
}

function onCarouselCardTap(id) {
  if (id === state.subject) return;
  playSfx("flip");
  haptic(12);
  switchSubject(id, true);
}

let switchingSubjectNow = false;
async function switchSubject(id, scrollCarousel = true, instant = false) {
  if (typeof exitScanInkMode === "function" && window.scanInk?.active) exitScanInkMode(false);
  finishInkMotion();
  clearQuizTransitions();
  flushPendingVocabCommit();
  waitingNext = null;
  if (dayDrawerOpen) openDayDrawers.add(state.subject);
  else openDayDrawers.delete(state.subject);
  dayDrawerOpen = openDayDrawers.has(id);
  lastVocabRecord = null;
  vocabHistory = [];
  historyCursor = -1;
  cardMode = "hidden";
  activeReadingPaper = null;
  if (typeof activePracticeExam !== "undefined") activePracticeExam = null;
  if (typeof lpRegenOpen !== "undefined") lpRegenOpen = false;
  state.subject = id;
  listSearch = "";
  listLimit = 60;
  if (isVocabSubject()) ensureVocabState(id);
  else if (!state.quizUI[id]) {
    const foundQuiz = (state.customDecks || []).find(d => d.id === id) || DATA_CACHE[id];
    if (foundQuiz && foundQuiz.questions) initializeQuizDeck(foundQuiz);
    else {
      state.quizUI[id] = { day: "d1", view: "plan", types: { single: true, multi: true, choice: true, fill: true, short: true, big: true, plot: true }, setFilter: "all" };
      if (!state.quizProg[id]) state.quizProg[id] = { done: {}, wrong: {}, srs: {} };
    }
  }
  saveState();
  updateBottomCarouselActive(scrollCarousel, instant);
  const stEl = document.getElementById("stage");
  const scrollHost = stEl?.parentElement;
  const savedScrollTop = scrollHost ? scrollHost.scrollTop : 0;
  const savedWinY = window.scrollY || 0;
  const needFetch = !DATA_CACHE[id];
  if (needFetch && stEl) {
    // Preserve stage height during async load so mobile scroll never collapses to top!
    stEl.style.minHeight = Math.max(260, stEl.offsetHeight) + "px";
    stEl.innerHTML = `<div class="done-box"><p>正在加载 ${esc(id)} 题库...</p></div>`;
  }
  switchingSubjectNow = true;
  try {
    await loadSubjectData(id);
    if (state.subject !== id) return;
    if (DATA_CACHE[id]?.questions && Array.isArray(DATA_CACHE[id].qtypes)) {
      if (!state.quizUI[id]) initializeQuizDeck(DATA_CACHE[id]);
      else {
        if (!state.quizUI[id].types) state.quizUI[id].types = {};
        DATA_CACHE[id].qtypes.forEach(t => {
          if (state.quizUI[id].types[t.id] === undefined) state.quizUI[id].types[t.id] = true;
        });
      }
    }
    if (stEl) stEl.style.minHeight = "";
    applyDailyFirstOpenBehavior(id, DATA_CACHE[id]);
    rebuildCurrentQueue(false);
    // Keep mobile scroll position undisturbed when browsing subjects via bottom carousel
    if (window.innerWidth < 960) {
      if (scrollHost && Math.abs(scrollHost.scrollTop - savedScrollTop) > 2) scrollHost.scrollTop = savedScrollTop;
      if (Math.abs((window.scrollY || 0) - savedWinY) > 2) window.scrollTo(0, savedWinY);
    }
    if (scrollCarousel) requestAnimationFrame(() => updateBottomCarouselActive(true, instant));
  } catch (e) {
    if (stEl) {
      stEl.style.minHeight = "";
      stEl.innerHTML = `<div class="done-box"><h2>数据加载失败</h2><p>${esc(e.message)}</p></div>`;
    }
  } finally {
    switchingSubjectNow = false;
  }
}

function isVocabSubject() {
  const s = getAllSubjects().find(x => x.id === state.subject);
  return s && s.type === "vocab";
}

function getBriefRevealMs() {
  const v = Number(state.briefRevealMs);
  if (!Number.isFinite(v)) return 550;
  return Math.max(0, Math.min(5000, Math.round(v / 50) * 50));
}

function formatBriefRevealLabel(ms) {
  if (ms <= 0) return "已关闭 (0s)";
  const sec = (ms / 1000).toFixed(2).replace(/\.?0+$/, "");
  return `${sec} 秒`;
}

function syncBriefRevealUI() {
  const ms = getBriefRevealMs();
  const rng = document.getElementById("rngBriefReveal");
  const lbl = document.getElementById("lblBriefRevealVal");
  if (rng) {
    rng.value = String(ms);
    rng.style.setProperty("--vol-pct", ((ms / 5000) * 100).toFixed(1) + "%");
  }
  if (lbl) lbl.textContent = formatBriefRevealLabel(ms);
}

function onBriefRevealInput(val) {
  const ms = Math.max(0, Math.min(5000, Math.round(Number(val) / 50) * 50));
  state.briefRevealMs = ms;
  syncBriefRevealUI();
}

function onBriefRevealCommit(val) {
  onBriefRevealInput(val);
  saveState();
  showKeyToast(state.briefRevealMs === 0 ? "已关闭答对/秒懂后停留（直接切下一题）" : `答对/秒懂后解析停留：${formatBriefRevealLabel(state.briefRevealMs)}`, "ok");
}

function getSlideAnimMs() {
  const v = Number(state.slideAnimMs);
  if (!Number.isFinite(v)) return 480;
  return Math.max(0, Math.min(1200, Math.round(v / 20) * 20));
}

function formatSlideAnimLabel(ms) {
  if (ms <= 0) return "已关闭 (瞬切)";
  const sec = (ms / 1000).toFixed(2).replace(/\.?0+$/, "");
  return `${sec} 秒`;
}

function syncSlideAnimUI() {
  const ms = getSlideAnimMs();
  const rng = document.getElementById("rngSlideAnim");
  const lbl = document.getElementById("lblSlideAnimVal");
  if (rng) {
    rng.value = String(ms);
    rng.style.setProperty("--vol-pct", ((ms / 1200) * 100).toFixed(1) + "%");
  }
  if (lbl) lbl.textContent = formatSlideAnimLabel(ms);
}

function onSlideAnimInput(val) {
  const ms = Math.max(0, Math.min(1200, Math.round(Number(val) / 20) * 20));
  state.slideAnimMs = ms;
  syncSlideAnimUI();
}

function onSlideAnimCommit(val) {
  onSlideAnimInput(val);
  saveState();
  showKeyToast(state.slideAnimMs === 0 ? "已关闭卡片滑动动画（瞬切）" : `卡片滑动切换时长：${formatSlideAnimLabel(state.slideAnimMs)}`, "ok");
}

const CARD_PUSH_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const CARD_SWIPE_THRESHOLD = 42;
function cardDragOffset(dx) {
  return Math.max(-110, Math.min(110, dx)) * 0.65;
}
let activePptGhost = null;
let activePptInEl = null;
let activePptTimer = null;
let pptSlideSeq = 0;

function isDesktopZenWholeCard() {
  return window.innerWidth >= 960
    && document.body.classList.contains("desk-zen")
    && !document.body.classList.contains("ink-work")
    && !document.body.classList.contains("desk-zen-pre")
    && !deskLayoutEditMode;
}

let activePptPrevTimer = null;

function cleanupPptGhost() {
  clearTimeout(activePptTimer);
  activePptTimer = null;
  if (activePptPrevTimer) {
    clearTimeout(activePptPrevTimer);
    activePptPrevTimer = null;
  }
  if (activePptGhost && activePptGhost.parentNode) {
    activePptGhost.parentNode.removeChild(activePptGhost);
  }
  activePptGhost = null;
  if (activePptInEl) {
    activePptInEl.classList.remove("ppt-slide-active");
    activePptInEl.style.transition = "";
    activePptInEl.style.transform = "";
    activePptInEl = null;
  }
  const prevEl = document.querySelector("#stage > .prev-word-card");
  if (prevEl && prevEl.dataset.pptHold === "1") {
    delete prevEl.dataset.pptHold;
    prevEl.style.transition = "opacity .18s ease";
    prevEl.style.opacity = "";
    setTimeout(() => { if (prevEl && prevEl.isConnected && prevEl.dataset.pptHold !== "1") prevEl.style.transition = ""; }, 200);
  }
}

function isCardSlideAnimEnabled() {
  return state.animMaster !== false && state.animCardSlide !== false && getSlideAnimMs() > 0;
}

function isZenMorphAnimEnabled() {
  return state.animMaster !== false && state.animZenMorph !== false;
}

function syncMotionPrefsUI() {
  clearQuizTransitions();
  const master = state.animMaster !== false;
  document.body.classList.toggle("no-all-anim", !master);
  document.body.classList.toggle("no-zen-anim", !master || state.animZenMorph === false);
  document.body.classList.toggle("no-backdrop-anim", !master || state.animBackdrop === false);
  document.body.classList.toggle("no-micro-anim", !master || state.animUiMicro === false);

  setSwitchUI("btnAnimMaster", master);
  setSwitchUI("btnAnimCardSlide", state.animCardSlide !== false);
  setSwitchUI("btnAnimZenMorph", state.animZenMorph !== false);
  setSwitchUI("btnAnimBackdrop", state.animBackdrop !== false);
  setSwitchUI("btnAnimUiMicro", state.animUiMicro !== false);

  const style = state.cardSlideStyle === "text-fade" ? "text-fade" : "ppt";
  const seg = document.getElementById("segSlideStyle");
  if (seg) {
    seg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.val === style));
  }
}

function changeCardSlideStyle(style) {
  state.cardSlideStyle = (style === "text-fade") ? "text-fade" : "ppt";
  syncMotionPrefsUI();
  playSfx("flip");
  saveState();
  showKeyToast(state.cardSlideStyle === "text-fade" ? "翻页动效已切换：仅文字轻滑淡出" : "翻页动效已切换：整卡平滑推入（PPT风）", "ok");
}

function toggleAnimPref(key) {
  const allowed = ["animMaster", "animCardSlide", "animZenMorph", "animBackdrop", "animUiMicro"];
  if (!allowed.includes(key)) return;
  state[key] = (state[key] === false);
  syncMotionPrefsUI();
  playSfx("flip");
  saveState();
  const names = {
    animMaster: "全局动效总开关",
    animCardSlide: "卡片翻页动效",
    animZenMorph: "专注模式展开/收起过渡",
    animBackdrop: "电影背景动态与虚化",
    animUiMicro: "按键与弹窗微动效",
  };
  showKeyToast(`${names[key]}：${state[key] ? "已开启" : "已关闭"}`, "");
}

function capturePptOutgoingGhost(direction = "next") {
  cleanupPptGhost();
  if (!isCardSlideAnimEnabled() || state.cardSlideStyle === "text-fade") return null;
  // 首次触发桌面端专注展开动画时避免与水平推入抢夺几何过渡
  if (document.body.classList.contains("desk-zen-pre") || document.body.classList.contains("desk-zen-animating") || document.body.classList.contains("desk-zen-exiting")) {
    return null;
  }
  const ui = state.vocabUI && state.vocabUI[state.subject];
  const effMode = getEffectiveVocabStudyMode(ui);
  if (!isVocabSubject() || !ui || effMode !== "card") return null;
  const st = document.getElementById("stage");
  const cardEl = document.getElementById("vocabCardEl");
  if (!st || !cardEl) return null;

  const useWholeStage = isDesktopZenWholeCard() && st.classList.contains("imm-desk-vocab-stage");
  const sourceEl = useWholeStage ? st : cardEl;
  const r = sourceEl.getBoundingClientRect();
  if (r.width < 20 || r.height < 20) return null;

  const ghost = sourceEl.cloneNode(true);
  ghost.removeAttribute("id");
  ghost.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
  ghost.classList.remove("anim-from-left", "anim-from-right", "anim-next-in-right", "ppt-slide-active");
  ghost.classList.add("ppt-slide-ghost");

  let outX = 0, inStartX = 0;
  if (useWholeStage) {
    const vw = window.innerWidth;
    ghost.style.position = "fixed";
    ghost.style.left = r.left + "px";
    ghost.style.top = r.top + "px";
    ghost.style.width = r.width + "px";
    ghost.style.height = r.height + "px";
    ghost.style.zIndex = "26";
    ghost.style.transition = "none";
    ghost.style.transform = "translate3d(0, 0, 0)";
    document.body.appendChild(ghost);
    if (direction === "next") {
      outX = -(Math.ceil(r.right) + 48);
      inStartX = Math.ceil(vw - r.left) + 48;
    } else {
      outX = Math.ceil(vw - r.left) + 48;
      inStartX = -(Math.ceil(r.right) + 48);
    }
  } else {
    const scrollEl = document.querySelector(".stage-scroll");
    if (!scrollEl) return null;
    const cRect = scrollEl.getBoundingClientRect();
    ghost.style.position = "absolute";
    ghost.style.left = (r.left - cRect.left + scrollEl.scrollLeft) + "px";
    ghost.style.top = (r.top - cRect.top + scrollEl.scrollTop) + "px";
    ghost.style.width = r.width + "px";
    ghost.style.height = r.height + "px";
    ghost.style.zIndex = "30";
    ghost.style.transition = "none";
    ghost.style.transform = "translate3d(0, 0, 0)";
    scrollEl.appendChild(ghost);
    const dist = Math.ceil(cRect.width) + 48;
    if (direction === "next") {
      outX = -dist;
      inStartX = dist;
    } else {
      outX = dist;
      inStartX = -dist;
    }
  }
  const prevBeforeEl = !useWholeStage ? document.querySelector("#stage > .prev-word-card") : null;
  const hadRealPrev = !!(prevBeforeEl && !prevBeforeEl.classList.contains("empty"));
  activePptGhost = ghost;
  return { ghost, useWholeStage, outX, inStartX, ghostRect: r, hadRealPrev, seq: ++pptSlideSeq };
}

function animatePptPush(snap) {
  if (!snap || snap.seq !== pptSlideSeq) return;
  const durMs = getSlideAnimMs();
  if (durMs <= 0) { cleanupPptGhost(); return; }
  const inEl = snap.useWholeStage ? document.getElementById("stage") : document.getElementById("vocabCardEl");
  const prevEl = !snap.useWholeStage ? document.querySelector("#stage > .prev-word-card") : null;
  // Only delay-fade prev-word-card on the very first appearance (Word #1 -> Word #2)
  // OR if a tall outgoing ghost physically overlaps prevEl; subsequent words update cleanly in place!
  const isFirstPrevAppear = !!(prevEl && !prevEl.classList.contains("empty") && !snap.hadRealPrev);
  const overlapsGhost = !!(prevEl && snap.ghostRect && (prevEl.getBoundingClientRect().top < snap.ghostRect.bottom - 4));
  const holdPrev = isFirstPrevAppear || overlapsGhost;
  if (holdPrev && prevEl) {
    prevEl.dataset.pptHold = "1";
    prevEl.style.transition = "none";
    prevEl.style.opacity = "0";
  }
  if (inEl) {
    activePptInEl = inEl;
    inEl.classList.add("ppt-slide-active");
    inEl.style.transition = "none";
    inEl.style.transform = `translate3d(${snap.inStartX}px, 0, 0)`;
    void inEl.offsetWidth;
  }
  void snap.ghost.offsetWidth;
  const curve = `transform ${durMs}ms ${CARD_PUSH_EASING}`;
  requestAnimationFrame(() => {
    if (snap.seq !== pptSlideSeq) return;
    snap.ghost.style.transition = curve;
    snap.ghost.style.transform = `translate3d(${snap.outX}px, 0, 0)`;
    if (inEl) {
      inEl.style.transition = curve;
      inEl.style.transform = "translate3d(0, 0, 0)";
    }
    if (holdPrev && prevEl) {
      const revealAt = Math.max(80, Math.round(durMs * 0.78));
      activePptPrevTimer = setTimeout(() => {
        activePptPrevTimer = null;
        if (snap.seq !== pptSlideSeq || !prevEl.isConnected) return;
        delete prevEl.dataset.pptHold;
        prevEl.style.transition = "opacity .18s ease";
        prevEl.style.opacity = "1";
        setTimeout(() => {
          if (prevEl.isConnected && prevEl.dataset.pptHold !== "1") {
            prevEl.style.transition = "";
            prevEl.style.opacity = "";
          }
        }, 200);
      }, revealAt);
    }
    activePptTimer = setTimeout(() => {
      if (snap.seq !== pptSlideSeq) return;
      cleanupPptGhost();
    }, durMs + 30);
  });
}

function flushPendingVocabCommit() {
  if (pendingCommit) {
    clearTimeout(pendingCommit.timer);
    const { level: lv, stamp, backendLevel } = pendingCommit;
    const src = pendingCommit.source || "touch";
    pendingCommit = null;
    const snap = capturePptOutgoingGhost("next");
    if (!snap && isCardSlideAnimEnabled() && state.cardSlideStyle === "text-fade") {
      cardEnterAnim = "card-inner-in-right";
    }
    commitVocabCardNow(lv, true, src, stamp, backendLevel);
    if (snap) animatePptPush(snap);
  }
}

/* ==================== HARDWARE VOLUME KEY MULTI-TAP HANDLER ==================== */
// 音量下键：
//   - 若当前处于「模糊/不认识常驻释义记忆态」：单击 = 切下一词！双击/三击 = 切换标记
//   - 常规态：1击=秒懂（叮！直接过关），2击=模糊（常驻中文释义待续），3击=不认识（常驻中文释义待续）
window.__onVolumeDownTap = function (count) {
  if (typeof window.handleOnboardingAction === "function" && window.handleOnboardingAction("vol_down", count)) return;
  if (document.querySelector(".modal-bg.open") || layoutEditMode || quizTrail.live) return;
  if (window.dailyBriefOpen && document.getElementById("dailyBriefCard") && typeof dismissDailyBrief === "function") {
    dismissDailyBrief("vol", true);
    return;
  }
  if (!prepareStudyInput()) return;
  if (typeof handleChoiceVolumeKey === "function" && handleChoiceVolumeKey("down", count)) return;

  if (isVocabSubject()) {
    const ui = state.vocabUI[state.subject];
    if (getEffectiveVocabStudyMode(ui) !== "card" || (!queue.length && historyCursor < 0)) return;
    if (waitingNext && historyCursor < 0) {
      if (count === 1) {
        confirmWaitingNext("vol");
      } else if (count === 2) {
        waitingNext.level = "mid";
        playSfx("mid"); haptic("mid", "vol");
        showKeyToast("已改为模糊 · 单击音量下键切下一词", "mid");
        renderCurrentSubject();
      } else if (count >= 3) {
        waitingNext.level = "no";
        playSfx("no"); haptic("no", "vol");
        showKeyToast("已改为不认识 · 单击音量下键切下一词", "no");
        renderCurrentSubject();
      }
      return;
    }
    const level = count === 1 ? "ok" : count === 2 ? "mid" : "no";
    markVocabCard(level, false, false, "vol");
    return;
  }

  // 非词汇主观/填空/简答/大题模式也支持音量下键节奏刷题！
  if (!queue.length) return;
  const q = queue[0];
  const isObj = (q.qtype === "choice" || q.qtype === "single" || q.qtype === "multi");
  if (!isObj) {
    if (count === 1) {
      showKeyToast("叮！已掌握过关", "ok");
      markSubjectiveQ(true, "vol");
    } else if (count >= 2) {
      showKeyToast("进错题本 · 3题后回炉", "no");
      if (!revealed) { revealed = true; renderCurrentSubject(); playSfx("no"); haptic("no", "vol"); }
      else markSubjectiveQ(false, "vol");
    }
  }
};

// 音量上键：单击=显/隐释义来回切换，双击=往回上翻一词，三击=往下翻一词！
window.__onVolumeUpTap = function (count) {
  if (typeof window.handleOnboardingAction === "function" && window.handleOnboardingAction("vol_up", count)) return;
  if (document.querySelector(".modal-bg.open") || layoutEditMode || quizTrail.live) return;
  if (!prepareStudyInput()) return;
  const c = Number(count) || 1;
  if (typeof handleChoiceVolumeKey === "function" && handleChoiceVolumeKey("up", c)) return;
  if (isVocabSubject() && getEffectiveVocabStudyMode(state.vocabUI[state.subject]) === "card") {
    const curItem = historyCursor >= 0 ? vocabHistory[historyCursor]?.item : queue[0];
    if (!curItem) return;
    if (c >= 3) {
      goHistoryForward("vol");
    } else if (c === 2) {
      goHistoryBack("vol");
    } else {
      stepVocabCardReveal("vol");
    }
  } else if (!isVocabSubject() && queue.length) {
    revealed = !revealed;
    playSfx("flip"); haptic("flip", "vol");
    renderCurrentSubject();
  }
};

/* ==================== VOCAB ENGINE ==================== */

function seededShuffle(arr, seed) {
  const out = arr.slice();
  let s = (Number(seed) >>> 0) || 1337;
  const rand = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

let activeMixUid = "";
let activeMixKind = "card";
let mixStepSeq = 0;

function getEffectiveVocabStudyMode(ui) {
  if (!ui) return "card";
  if (ui.mode === "card" || ui.mode === "quiz") return ui.mode;
  if (ui.mode !== "mix") return ui.mode;
  if (historyCursor >= 0 || waitingNext) return "card";
  if (!queue || !queue.length) return "card";
  const curUid = queue[0].uid || queue[0].w || "";
  if (curUid !== activeMixUid) {
    activeMixUid = curUid;
    mixStepSeq += 1;
    activeMixKind = (mixStepSeq % 2 === 0) ? "quiz" : "card";
  }
  return activeMixKind;
}

function toggleVocabStudyMode(part) {
  if (!isVocabSubject()) return;
  flushPendingVocabCommit();
  waitingNext = null;
  historyCursor = -1;
  cardMode = "hidden";
  cardMaxRevealStage = 0;
  quizAnswered = false;
  if (typeof resetChoiceKeySession === "function") resetChoiceKeySession();

  const ui = state.vocabUI[state.subject];
  const cur = ui.mode;
  if (cur === "list" || cur === "reading") {
    ui.mode = part;
  } else if (cur === "mix") {
    ui.mode = (part === "card") ? "quiz" : "card";
    if (typeof showKeyToast === "function") {
      showKeyToast(ui.mode === "card" ? "已切回纯刷卡模式" : "已切回纯四选一模式", "");
    }
  } else if (cur === part) {
    playSfx("flip");
    if (typeof showKeyToast === "function") {
      showKeyToast(part === "card" ? "再点「四选一」可合并开启混合穿插刷词" : "再点「刷卡」可合并开启混合穿插刷词", "");
    }
    return;
  } else {
    ui.mode = "mix";
    activeMixUid = (queue && queue.length) ? (queue[0].uid || queue[0].w || "") : "";
    activeMixKind = part;
    mixStepSeq = (part === "quiz") ? 2 : 1;
    if (typeof showKeyToast === "function") {
      showKeyToast("✨ 已开启「刷卡 + 四选一」混合穿插模式！再点任一项取消", "ok");
    }
  }
  playSfx("flip");
  saveState();
  if (ui.mode === "quiz" || ui.mode === "mix") {
    const data = DATA_CACHE[state.subject];
    if (data && typeof prepareVocabQuizOpts === "function") prepareVocabQuizOpts(data);
  }
  renderCurrentSubject();
  if (typeof syncAndroidChoiceVolInstant === "function") syncAndroidChoiceVolInstant();
}

function changeVocabSort(mode) {
  if (!isVocabSubject()) return;
  const ui = state.vocabUI[state.subject];
  ui.sort = (mode === "desc" || mode === "rand") ? mode : "asc";
  if (ui.sort === "rand") {
    ui.randSeed = ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) || 1337;
  }
  listLimit = 60;
  playSfx("flip");
  saveState();
  rebuildCurrentQueue(false);
  const labels = {
    asc: "词频升序 ↑（刷词自动穿插高频爽词）",
    desc: "词频降序 ↓",
    rand: "随机乱序 🔀",
  };
  showKeyToast(`已切换「${labels[ui.sort] || labels.asc}」`, "ok");
}

function getVocabFiltered(data) {
  ensureVocabState(state.subject);
  const ui = state.vocabUI[state.subject];
  const prog = state.vocabProg[state.subject];
  ui.sub = "all";
  const built = buildDynamicVocabDayTabs(state.subject, data);
  const tabs = built.tabs;
  const planMeta = built.planMeta;
  const tab = tabs.find(t => t.id === ui.day) || tabs[0];
  ui.day = tab.id;
  const byUid = (typeof getVocabMapByUid === "function") ? getVocabMapByUid(data) : new Map(data.vocab.map(x => ["v_" + x.r, x]));
  const rawSort = ui.sort || "asc";
  const sortMode = (rawSort === "smart_asc") ? "asc" : rawSort;
  const isListView = (ui.mode === "list");

  let revItems = [];
  let newItems = [];
  let items = [];
  const seen = new Set();

  if (tab.id === "all") {
    // 扫词表严格纯排序（不做3:1穿插）；刷卡/四选一/混合刷在升序默认下采用 3:1 低频攻坚+穿插高频成就词
    const baseList = (!isListView && sortMode === "asc" && typeof buildSmartLowFirstVocab === "function")
      ? buildSmartLowFirstVocab(data.vocab)
      : data.vocab;
    baseList.forEach(x => items.push({ ...x, uid: "v_" + x.r, kind: "all" }));
  } else if (tab.id === "poly") {
    (data.poly || []).forEach(x => items.push({ ...x, uid: "p_" + x.r, kind: "poly" }));
  } else if (tab.id === "wrong") {
    data.vocab.forEach(x => { if (prog.wrong["v_" + x.r]) items.push({ ...x, uid: "v_" + x.r, kind: "wrong" }); });
    (data.poly || []).forEach(x => { if (prog.wrong["p_" + x.r]) items.push({ ...x, uid: "p_" + x.r, kind: "wrong" }); });
  } else if (tab.isFinalReview) {
    // Final memory review: all wrong words + all due SRS review words
    data.vocab.forEach(x => {
      const uid = "v_" + x.r;
      if (prog.wrong[uid] && !seen.has(uid)) { seen.add(uid); items.push({ ...x, uid, kind: "wrong" }); }
    });
    const srs = prog.srs || {};
    data.vocab.forEach(x => {
      const uid = "v_" + x.r;
      if (srs[uid] && srs[uid].firstDay && !seen.has(uid)) { seen.add(uid); items.push({ ...x, uid, kind: "rev" }); }
    });
  } else {
    (tab.revIds || []).forEach(uid => {
      const x = byUid.get(uid);
      if (x && !seen.has(uid)) { seen.add(uid); revItems.push({ ...x, uid, kind: "rev" }); }
    });
    (tab.newIds || []).forEach(uid => {
      const x = byUid.get(uid);
      if (x && !seen.has(uid)) { seen.add(uid); newItems.push({ ...x, uid, kind: "new" }); }
    });
    items = revItems.concat(newItems);
  }

  const sortByRankAsc = arr => arr.slice().sort((a, b) => (Number(b.r) || 0) - (Number(a.r) || 0)); // low freq -> high freq
  const sortByRankDesc = arr => arr.slice().sort((a, b) => (Number(a.r) || 0) - (Number(b.r) || 0)); // high freq -> low freq
  const hasBoth = revItems.length > 0 && newItems.length > 0;
  let filtered;

  if (isListView) {
    // 扫词表始终保持清爽纯排序（升序低→高 / 降序高→低 / 乱序），绝不做 3:1 穿插！
    if (sortMode === "desc") filtered = sortByRankDesc(items);
    else if (sortMode === "rand") {
      if (!ui.randSeed) ui.randSeed = ((Date.now() ^ 0x5A17) >>> 0) || 1337;
      filtered = seededShuffle(items, ui.randSeed);
    } else filtered = sortByRankAsc(items);
  } else if (hasBoth) {
    if (sortMode === "rand") {
      if (!ui.randSeed) ui.randSeed = ((Date.now() ^ 0x5A17) >>> 0) || 1337;
      filtered = seededShuffle(items, ui.randSeed);
    } else if (sortMode === "desc") {
      filtered = (typeof interleaveRevAndNew === "function")
        ? interleaveRevAndNew(sortByRankDesc(revItems), sortByRankDesc(newItems))
        : sortByRankDesc(revItems).concat(sortByRankDesc(newItems));
    } else {
      // Default asc: newItems already follow 3:1 low-first + high-freq boost cadence; weave reviews organically!
      filtered = (typeof interleaveRevAndNew === "function")
        ? interleaveRevAndNew(revItems, newItems)
        : items;
    }
  } else {
    filtered = items;
    if (sortMode === "desc") {
      filtered = sortByRankDesc(filtered);
    } else if (sortMode === "rand") {
      if (!ui.randSeed) ui.randSeed = ((Date.now() ^ 0x5A17) >>> 0) || 1337;
      filtered = seededShuffle(filtered, ui.randSeed);
    }
  }
  return { tab, tabs, planMeta, filtered };
}

function canAutoSpeakNow() {
  if (!state.autoSpeak) return false;
  if (window.dailyBriefOpen) return false;
  if (!state.onboardingDone) return false;
  if (typeof obActive !== "undefined" && obActive) return false;
  const mw = document.getElementById("modeWelcomeOverlay");
  if (mw && mw.classList.contains("open")) return false;
  return true;
}

function speakWord(word) {
  if (ANDROID_MODE && typeof window.AndroidBridge.speak === "function") {
    try { window.AndroidBridge.speak(String(word), state.accent || "en-US"); return; } catch (e) {}
  }
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(word);
    u.lang = state.accent || "en-US";
    u.rate = 0.95;
    u.volume = Math.max(0, Math.min(1, (Number(state.volume ?? 75)) / 100));
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

function prepareVocabQuizOpts(data) {
  quizOptions = [];
  if (!queue.length) return;
  const cur = queue[0];
  const pool = (cur.uid.startsWith("p_") ? data.poly : data.vocab).filter(x => x.w !== cur.w);
  const picks = [], used = new Set([cur.m]);
  let guard = 0;
  while (picks.length < 3 && guard < 200) {
    guard++;
    const cand = pool[Math.floor(Math.random() * pool.length)];
    if (cand && !used.has(cand.m)) { used.add(cand.m); picks.push({ m: cand.m, ok: false }); }
  }
  picks.push({ m: cur.m, ok: true });
  for (let i = picks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }
  quizOptions = picks;
}

function buildMaskedHintMeaning(m) {
  const clean = String(m || "").replace(/^[a-z./\s]+(?=\S)/i, "").trim();
  const firstPart = clean.split(/[；;，,]/)[0].trim();
  if (!firstPart) return "请结合词形与词性回忆释义";
  const chars = Array.from(firstPart);
  if (chars.length <= 1) return "□";
  return chars[0] + " " + "□".repeat(Math.min(4, chars.length - 1));
}

function isLandscapeSplitVocabEnv() {
  const w = window.innerWidth, h = window.innerHeight;
  return w >= 720 && w >= h * 1.05 && (ANDROID_MODE || h <= 860);
}

let _lastSplitVocabEnv = null;
window.addEventListener("resize", () => {
  const nowEnv = isLandscapeSplitVocabEnv();
  if (_lastSplitVocabEnv !== null && nowEnv !== _lastSplitVocabEnv) {
    _lastSplitVocabEnv = nowEnv;
    if (isVocabSubject() && (cardMode === "hint" || cardMode === "full") && document.getElementById("vocabCardEl")) {
      renderCurrentSubject();
    }
  } else {
    _lastSplitVocabEnv = nowEnv;
  }
});

function renderVocabWithSplitMorph() {
  const allowAnim = isLandscapeSplitVocabEnv()
    && !document.body.classList.contains("no-all-anim")
    && !document.body.classList.contains("no-micro-anim");
  const prevCard = allowAnim ? document.getElementById("vocabCardEl") : null;
  const prevWasSplit = !!prevCard?.classList.contains("vocab-split-active");
  const prevWordEl = prevCard?.querySelector(".word-area");
  const prevWordRect = prevWordEl ? prevWordEl.getBoundingClientRect() : null;
  const prevRightEl = prevWasSplit ? prevCard.querySelector(".vocab-split-right") : null;
  let closingGhost = null;

  if (allowAnim && prevWasSplit && prevRightEl && cardMode === "hidden") {
    const rr = prevRightEl.getBoundingClientRect();
    if (rr.width > 20 && rr.height > 20) {
      closingGhost = prevRightEl.cloneNode(true);
      closingGhost.classList.add("vocab-split-exit-ghost");
      closingGhost.style.left = rr.left + "px";
      closingGhost.style.top = rr.top + "px";
      closingGhost.style.width = rr.width + "px";
      closingGhost.style.height = rr.height + "px";
    }
  }

  renderCurrentSubject();

  if (!allowAnim) return;
  const nextCard = document.getElementById("vocabCardEl");
  const nextIsSplit = !!nextCard?.classList.contains("vocab-split-active");
  if (prevWasSplit === nextIsSplit) return;

  const nextWordEl = nextCard?.querySelector(".word-area");
  const nextWordRect = nextWordEl ? nextWordEl.getBoundingClientRect() : null;

  if (prevWordRect && nextWordRect) {
    const dx = (prevWordRect.left + prevWordRect.width / 2) - (nextWordRect.left + nextWordRect.width / 2);
    const dy = (prevWordRect.top + prevWordRect.height / 2) - (nextWordRect.top + nextWordRect.height / 2);
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      nextWordEl.style.transition = "none";
      nextWordEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      void nextWordEl.offsetWidth;
      requestAnimationFrame(() => {
        if (!nextWordEl.isConnected) return;
        nextWordEl.style.transition = "transform .38s cubic-bezier(0.22, 1, 0.36, 1)";
        nextWordEl.style.transform = "translate3d(0, 0, 0)";
        setTimeout(() => {
          if (nextWordEl.isConnected) {
            nextWordEl.style.transition = "";
            nextWordEl.style.transform = "";
          }
        }, 410);
      });
    }
  }

  if (!prevWasSplit && nextIsSplit) {
    const nextRightEl = nextCard?.querySelector(".vocab-split-right");
    if (nextRightEl) {
      nextRightEl.style.transition = "none";
      nextRightEl.style.opacity = "0";
      nextRightEl.style.transform = "translate3d(96px, 0, 0)";
      void nextRightEl.offsetWidth;
      requestAnimationFrame(() => {
        if (!nextRightEl.isConnected) return;
        nextRightEl.style.transition = "transform .40s cubic-bezier(0.22, 1, 0.36, 1), opacity .30s ease";
        nextRightEl.style.opacity = "1";
        nextRightEl.style.transform = "translate3d(0, 0, 0)";
        setTimeout(() => {
          if (nextRightEl.isConnected) {
            nextRightEl.style.transition = "";
            nextRightEl.style.opacity = "";
            nextRightEl.style.transform = "";
          }
        }, 430);
      });
    }
  } else if (closingGhost) {
    document.body.appendChild(closingGhost);
    void closingGhost.offsetWidth;
    requestAnimationFrame(() => {
      closingGhost.style.transition = "transform .30s cubic-bezier(0.4, 0, 1, 1), opacity .24s ease";
      closingGhost.style.transform = "translate3d(84px, 0, 0)";
      closingGhost.style.opacity = "0";
      setTimeout(() => closingGhost.remove(), 330);
    });
  }
}

function stepVocabCardReveal(source = "touch") {
  if (historyCursor >= 0) {
    // 回看历史单词：在「简明中文(不变形)」与「展开例句详情」之间切换
    cardMode = (cardMode === "full") ? "brief" : "full";
    playSfx("flip");
    haptic("flip", source);
    renderVocabWithSplitMorph();
    return;
  }
  // 当前待刷单词：2阶渐进提示（隐藏 -> 1阶语境提示 -> 2阶完整释义 -> 收起隐藏）
  if (cardMode === "hidden") {
    cardMode = "hint";
    cardMaxRevealStage = Math.max(cardMaxRevealStage, 1);
    if (source === "vol") showKeyToast("💡 语境提示 · 再按查看完整释义", "");
  } else if (cardMode === "hint") {
    cardMode = "full";
    cardMaxRevealStage = 2;
    if (source === "vol") showKeyToast("📖 已展开完整释义", "");
  } else {
    cardMode = "hidden";
    if (source === "vol") showKeyToast("已收起释义", "");
  }
  playSfx("flip");
  haptic("flip", source);
  renderVocabWithSplitMorph();
}

function expandVocabFullMeaning(source = "touch") {
  if (historyCursor < 0) cardMaxRevealStage = 2;
  cardMode = "full";
  playSfx("flip");
  haptic("flip", source);
  renderVocabWithSplitMorph();
}

function collapseVocabCard(source = "touch") {
  cardMode = "hidden";
  playSfx("flip");
  haptic("flip", source);
  renderVocabWithSplitMorph();
}

function onVocabCardTap() {
  if (cardSwipeDidMove) { cardSwipeDidMove = false; return; }
  // 如果正处在秒懂简明释义停留期，点击卡片立刻暂停切词并展开例句详情方便核对！
  if (pendingCommit) {
    if (pendingCommit.phase === "slide") return;
    clearTimeout(pendingCommit.timer);
    pendingCommit = null;
    cardMode = "full";
    if (historyCursor < 0) cardMaxRevealStage = 2;
    playSfx("flip");
    renderVocabWithSplitMorph();
    return;
  }
  if (historyCursor >= 0) {
    cardMode = (cardMode === "full") ? "brief" : "full";
    playSfx("flip");
    haptic("flip", "touch");
    renderVocabWithSplitMorph();
    return;
  }
  // 轻点卡片仅在「隐藏 ↔ 1阶语境提示」间切换；完整释义必须点击「展开完整释义 ↓」按钮（防误触剧透）
  if (cardMode === "hidden") {
    cardMode = "hint";
    cardMaxRevealStage = Math.max(cardMaxRevealStage, 1);
  } else {
    cardMode = "hidden";
  }
  playSfx("flip");
  haptic("flip", "touch");
  renderVocabWithSplitMorph();
}

const VOCAB_TAG_LABELS = {
  cet4: "四级", cet6: "六级", ky: "考研",
  ielts: "雅思", toefl: "托福", gre: "GRE", gk: "高考"
};
const VOCAB_EXG_LABELS = {
  s: "复数", d: "过去式", p: "过去分词", i: "现在分词", "3": "三单", r: "比较级", t: "最高级"
};
const MORPHEME_PREFIXES = [
  ["anti", "反/抗"], ["auto", "自动/自我"], ["bio", "生命"], ["circum", "环绕"], ["co", "共同"],
  ["con", "共同/加强"], ["com", "共同"], ["contra", "反对"], ["counter", "对抗"], ["de", "向下/去除"],
  ["dis", "否定/分离"], ["eco", "生态"], ["ex", "向外/前任"], ["extra", "超出"], ["fore", "预先"],
  ["geo", "地球/地理"], ["hydro", "水"], ["hyper", "过度"], ["il", "否定"], ["im", "否定/向内"],
  ["in", "否定/向内"], ["inter", "相互/之间"], ["ir", "否定"], ["macro", "宏观"], ["mal", "坏/不良"],
  ["micro", "微小"], ["mid", "中间"], ["mis", "错误"], ["mono", "单一"], ["multi", "多"],
  ["neo", "新"], ["non", "非"], ["out", "超出"], ["over", "过度"], ["para", "旁边/类似"],
  ["photo", "光"], ["poly", "多"], ["post", "在…之后"], ["pre", "预先"], ["pro", "向前/支持"],
  ["pseudo", "伪/假"], ["psych", "心理"], ["re", "再次/回"], ["semi", "半"], ["sub", "在下/次级"],
  ["super", "超越"], ["sym", "共同"], ["syn", "共同"], ["tele", "远距离"], ["thermo", "热"],
  ["trans", "跨越/转换"], ["tri", "三"], ["ultra", "极端"], ["un", "否定/相反"], ["under", "不足/在下"],
  ["uni", "单一"], ["zoo", "动物"]
];
const MORPHEME_SUFFIXES = [
  ["ology", "…学/学科"], ["logy", "…学/学科"], ["graph", "写/图"], ["scope", "观察/镜"],
  ["meter", "测量/仪"], ["phobia", "恐惧症"], ["cide", "杀"], ["cracy", "统治/体制"],
  ["ation", "名词·行为/结果"], ["ition", "名词·状态"], ["tion", "名词·行为/状态"], ["sion", "名词·状态"],
  ["ment", "名词·行为/结果"], ["ness", "名词·性质"], ["ship", "名词·关系/身份"], ["ity", "名词·性质"],
  ["ance", "名词·状态"], ["ence", "名词·状态"], ["ist", "…家/从业者"], ["ism", "…主义/学说"],
  ["er", "…人/物"], ["or", "…人/物"], ["able", "可…的"], ["ible", "可…的"],
  ["ious", "充满…的"], ["ous", "充满…的"], ["ful", "充满…的"], ["less", "无…的"],
  ["ive", "具有…性质的"], ["al", "…的(形容词)"], ["ic", "…的(形容词)"], ["ical", "…的(形容词)"],
  ["ize", "使…化(动词)"], ["ise", "使…化(动词)"], ["ify", "使…化(动词)"], ["ate", "使…(动词)"],
  ["ly", "…地(副词)"]
];

function analyzeWordMorphemes(rawWord) {
  const w = String(rawWord || "").toLowerCase().trim();
  if (!/^[a-z]{5,24}$/.test(w)) return null;
  let pre = null, suf = null;
  for (const [p, m] of MORPHEME_PREFIXES) {
    if (w.startsWith(p) && w.length - p.length >= 3) {
      if (!pre || p.length > pre[0].length) pre = [p, m];
    }
  }
  const afterPre = pre ? w.slice(pre[0].length) : w;
  for (const [s, m] of MORPHEME_SUFFIXES) {
    if (w.endsWith(s) && w.length - s.length >= 3 && afterPre.length >= s.length) {
      if (!suf || s.length > suf[0].length) suf = [s, m];
    }
  }
  if (!pre && !suf) return null;
  if (pre && suf && pre[0].length + suf[0].length > w.length) suf = null;
  const parts = [];
  if (pre) parts.push(`${pre[0]}- (${pre[1]})`);
  const midStart = pre ? pre[0].length : 0;
  const midEnd = suf ? w.length - suf[0].length : w.length;
  const mid = w.slice(midStart, midEnd);
  if (mid.length >= 2) parts.push(mid);
  if (suf) parts.push(`-${suf[0]} (${suf[1]})`);
  return parts.length >= 2 ? parts.join(" + ") : null;
}

const deckFamilyCache = new WeakMap();
function findDeckFamilyWords(item, data) {
  if (!item?.w || !data?.vocab?.length) return [];
  let cache = deckFamilyCache.get(data);
  if (!cache) { cache = new Map(); deckFamilyCache.set(data, cache); }
  const lw = String(item.w).toLowerCase().trim();
  if (cache.has(lw)) return cache.get(lw);
  if (!/^[a-z]{3,}$/.test(lw)) { cache.set(lw, []); return []; }
  const stem = lw.replace(/(ologies|ology|ical|ically|tion|sion|ment|ness|able|ible|ious|eous|ally|ist|ism|ing|ers|ies|ed|es|er|ly|al|ic|s|e|y)$/i, "");
  const root = stem.length >= 4 ? stem : (lw.length >= 5 ? lw.slice(0, Math.min(5, lw.length - 1)) : lw);
  if (root.length < 3) { cache.set(lw, []); return []; }
  const res = [];
  for (const x of data.vocab) {
    if (!x.w) continue;
    const xw = x.w.toLowerCase();
    if (xw === lw) continue;
    if (xw.startsWith(root) || (lw.startsWith(xw) && xw.length >= 3)) {
      res.push({ w: x.w, p: formatPos(x), m: String(x.m || "").split(/[；;，,]/)[0].trim() });
      if (res.length >= 4) break;
    }
  }
  cache.set(lw, res);
  return res;
}

const VOCAB_DEEP_STORE_KEY = "dingdeck_vocab_deep_v1";
const vocabAiDeepCache = new Map();
const vocabAiDeepLoading = new Set();
let vocabDeepPrefetchBusy = false;

(function loadVocabDeepCacheFromDisk() {
  try {
    const raw = localStorage.getItem(VOCAB_DEEP_STORE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (obj && typeof obj === "object") {
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v === "object") vocabAiDeepCache.set(k.toLowerCase(), v);
      }
    }
  } catch (e) {}
})();

function saveVocabDeepCacheToDisk() {
  try {
    const entries = Array.from(vocabAiDeepCache.entries()).slice(-1200);
    const obj = {};
    for (const [k, v] of entries) obj[k] = v;
    localStorage.setItem(VOCAB_DEEP_STORE_KEY, JSON.stringify(obj));
  } catch (e) {}
}

function getVocabDeepInfo(item) {
  if (!item) return null;
  if (item.deep && typeof item.deep === "object") return item.deep;
  return vocabAiDeepCache.get(String(item.w || "").toLowerCase().trim()) || null;
}

function schedulePrefetchUpcomingVocabDeep() {
  if (vocabDeepPrefetchBusy) return;
  if (typeof activeModel === "undefined" || !activeModel) return;
  if (!isVocabSubject() || !queue || !queue.length) return;
  if (typeof obActive !== "undefined" && obActive) return;
  const targets = [];
  for (let i = 0; i < Math.min(4, queue.length); i++) {
    const it = queue[i];
    if (!it || !it.w) continue;
    const lk = String(it.w).toLowerCase().trim();
    if (getVocabDeepInfo(it) || vocabAiDeepLoading.has(lk)) continue;
    targets.push({ w: it.w, p: formatPos(it), m: it.m, ex: it.ex || "" });
    vocabAiDeepLoading.add(lk);
  }
  if (!targets.length) return;
  vocabDeepPrefetchBusy = true;
  const config = activeModel;
  (async () => {
    try {
      const res = await personalModel(
        '你是考研/四六级英语名师。请为列表中每个单词生成极简高价值考场精讲，返回 JSON 对象 {"items":{"单词小写":{"ex_cn":"例句地道中文精译(无例句则空)","mnemonic":"一句话词根/联想助记","collocs":["搭配1 中文","搭配2 中文"],"synonyms":"1-2个近义/形近词极简辨析"}}}。务必精炼准确。',
        { words: targets },
        config
      );
      const map = res?.items || res;
      let added = 0;
      if (map && typeof map === "object") {
        for (const t of targets) {
          const lk = String(t.w).toLowerCase().trim();
          const entry = map[lk] || map[t.w];
          if (entry && typeof entry === "object" && (entry.mnemonic || entry.ex_cn || entry.collocs || entry.synonyms)) {
            vocabAiDeepCache.set(lk, entry);
            added++;
          }
        }
      }
      if (added > 0) {
        saveVocabDeepCacheToDisk();
        if (isVocabSubject() && cardMode === "full") renderCurrentSubject();
      }
    } catch (e) {
      // Silent prefetch: ignore background errors
    } finally {
      for (const t of targets) vocabAiDeepLoading.delete(String(t.w).toLowerCase().trim());
      vocabDeepPrefetchBusy = false;
    }
  })();
}

async function fetchVocabAiDeepDive(word) {
  const key = String(word || "").trim();
  const lk = key.toLowerCase();
  if (!key || vocabAiDeepLoading.has(lk)) return;
  if (typeof activeModel === "undefined" || !activeModel) {
    if (typeof showKeyToast === "function") showKeyToast("请先连接 AI 模型以解锁一键词根精讲", "");
    if (typeof openAISetup === "function") openAISetup();
    return;
  }
  const curItem = historyCursor >= 0 ? vocabHistory[historyCursor]?.item : queue[0];
  if (!curItem) return;
  vocabAiDeepLoading.add(lk);
  renderCurrentSubject();
  try {
    const res = await personalModel(
      '你是考研/四六级英语名师。请为该词给出精炼高价值的考场记忆精讲，返回 JSON：{"ex_cn":"例句地道中文精译(若无例句则留空)","mnemonic":"一句话词根/联想助记","collocs":["高频搭配1 中文","高频搭配2 中文"],"synonyms":"1-2个近义/形近词极简辨析"}。内容务必简练准确。',
      { 单词: curItem.w, 词性: formatPos(curItem), 释义: curItem.m, 真题例句: curItem.ex || "" },
      activeModel
    );
    if (res && typeof res === "object") {
      vocabAiDeepCache.set(lk, res);
      saveVocabDeepCacheToDisk();
    }
  } catch (e) {
    if (typeof showKeyToast === "function") showKeyToast("AI 精讲请求失败：" + (e.message || "请检查网络"), "no");
  } finally {
    vocabAiDeepLoading.delete(lk);
    renderCurrentSubject();
  }
}

function renderRichVocabFullBox(item, posTag, data) {
  // 1. Syllabus & Collins/Oxford badges
  const tagChips = [];
  if (item.tg) {
    for (const tok of String(item.tg).split(/\s+/)) {
      if (/^c[1-5]$/.test(tok)) {
        const stars = Number(tok[1]);
        tagChips.push(`<span class="dict-badge star">${"★".repeat(stars)} 柯林斯${stars}星</span>`);
      } else if (tok === "ox") {
        tagChips.push(`<span class="dict-badge ox">牛津3000</span>`);
      } else if (VOCAB_TAG_LABELS[tok]) {
        tagChips.push(`<span class="dict-badge exam">${VOCAB_TAG_LABELS[tok]}</span>`);
      }
    }
  }
  const tagRowHtml = tagChips.length ? `<div class="dict-tag-row">${tagChips.join("")}</div>` : "";

  // 2. Layered Chinese senses (multi-POS if available in item.tr, otherwise item.m)
  const rawSenses = item.tr
    ? String(item.tr).split("\n").map(s => s.trim()).filter(Boolean)
    : [String(item.m || "").trim()].filter(Boolean);
  const sensesHtml = rawSenses.map((ln, idx) => {
    const mPos = ln.match(/^([a-z]{1,5}\.|\[[\u4e00-\u9fa5]{1,4}\])\s*(.+)$/i);
    if (mPos) {
      return `<div class="dict-sense-row${idx === 0 ? " main" : ""}"><span class="pos-pill sm">${esc(mPos[1])}</span><span class="dict-sense-txt">${esc(mPos[2])}</span></div>`;
    }
    return `<div class="dict-sense-row${idx === 0 ? " main" : ""}">${idx === 0 ? `<span class="pos-pill sm">${esc(posTag)}</span>` : ""}<span class="dict-sense-txt">${esc(ln)}</span></div>`;
  }).join("");

  // 3. Authoritative English-to-English definition
  const enLines = item.en ? String(item.en).split("\n").map(s => s.trim()).filter(Boolean) : [];
  const enDefHtml = enLines.length ? `
    <div class="dict-en-def">
      <span class="dict-sec-tag">英英</span>
      <div class="dict-en-lines">${enLines.map(l => `<div>${esc(l)}</div>`).join("")}</div>
    </div>` : "";

  // 4. Word forms (exchange) + Real-exam variants from item.c
  const formPills = [];
  if (item.exg) {
    for (const seg of String(item.exg).split("/")) {
      const [k, v] = seg.split(":");
      if (k && v && VOCAB_EXG_LABELS[k]) {
        formPills.push(`<span class="dict-form-chip"><em>${VOCAB_EXG_LABELS[k]}</em><b>${esc(v)}</b></span>`);
      }
    }
  }
  let cleanColloc = String(item.c || "");
  const varMatch = cleanColloc.match(/变体[：:]\s*(.+)$/);
  if (varMatch) {
    formPills.push(`<span class="dict-form-chip var"><em>真题变体</em><b>${esc(varMatch[1].trim())}</b></span>`);
    cleanColloc = cleanColloc.replace(/\s*·?\s*变体[：:].+$/, "").trim();
  }
  const formsHtml = formPills.length ? `<div class="dict-forms">${formPills.join("")}</div>` : "";

  // 5. Morpheme breakdown + same-family deck words
  const morph = analyzeWordMorphemes(item.w);
  const famWords = findDeckFamilyWords(item, data);
  const familyHtml = (morph || famWords.length) ? `
    <div class="dict-family">
      ${morph ? `<div class="dict-morph-row"><span class="dict-sec-tag morph">构词</span><span>${esc(morph)}</span></div>` : ""}
      ${famWords.length ? `<div class="dict-fam-row"><span class="dict-sec-tag fam">同族</span><div class="dict-fam-list">${famWords.map(fw =>
        `<button type="button" class="dict-fam-chip" onclick="event.stopPropagation();speakWord('${esc(fw.w).replace(/'/g, "\\'")}')"><b>${esc(fw.w)}</b><small>${esc(fw.m)}</small></button>`
      ).join("")}</div></div>` : ""}
    </div>` : "";

  // 6. Example sentence + pre-embedded / cached AI translation
  const aiDeep = getVocabDeepInfo(item);
  const aiBusy = vocabAiDeepLoading.has(String(item.w || "").toLowerCase().trim());
  const exCnShow = item.ex_cn || aiDeep?.ex_cn || "";
  const exBlock = item.ex ? `
    <div class="example-box dict-example">
      <div class="ex-en">
        <span>${highlightWordInEx(item.ex, item.w)}</span>
        <button class="ex-speak" onclick="event.stopPropagation();speakWord('${esc(item.ex).replace(/'/g, "\\'")}')">读例句</button>
      </div>
      ${exCnShow ? `<div class="ex-cn">${esc(exCnShow)}</div>` : ""}
    </div>` : "";

  // 7. AI Deep Dive result card (if fetched)
  const aiBoxHtml = aiDeep ? `
    <div class="dict-ai-box">
      <div class="dict-ai-hd">✨ AI 深度精讲</div>
      ${aiDeep.mnemonic ? `<div class="dict-ai-row"><b>助记：</b>${esc(aiDeep.mnemonic)}</div>` : ""}
      ${Array.isArray(aiDeep.collocs) && aiDeep.collocs.length ? `<div class="dict-ai-row"><b>搭配：</b>${aiDeep.collocs.map(c => `<span class="dict-ai-chip">${esc(c)}</span>`).join("")}</div>` : ""}
      ${aiDeep.synonyms ? `<div class="dict-ai-row"><b>辨析：</b>${esc(aiDeep.synonyms)}</div>` : ""}
    </div>` : "";

  // 8. Footer row: Exam frequency/colloc + AI Deep Dive + Collapse button
  const aiBtnHtml = aiDeep ? "" : `
    <button type="button" class="dict-ai-btn" ${aiBusy ? "disabled" : ""} onclick="event.stopPropagation();fetchVocabAiDeepDive('${esc(item.w).replace(/'/g, "\\'")}')">
      ${aiBusy ? "✨ 精讲生成中…" : "✨ AI 精讲"}
    </button>`;

  return `<div class="reveal-box dict-rich-box" onclick="event.stopPropagation()">
    ${tagRowHtml}
    <div class="dict-senses">${sensesHtml}</div>
    ${enDefHtml}
    ${formsHtml}
    ${familyHtml}
    ${exBlock}
    ${aiBoxHtml}
    <div class="dict-foot-row">
      <div class="colloc">${esc(cleanColloc || (item.f ? `考频 ${item.f}` : ""))}</div>
      <div class="dict-foot-acts">
        ${aiBtnHtml}
        ${!waitingNext ? `<button type="button" class="dict-collapse-btn" onclick="event.stopPropagation();collapseVocabCard('touch')">收起释义 ↑</button>` : ""}
      </div>
    </div>
  </div>`;
}

function persistVocabHistory(doneKey) {
  if (!isVocabSubject() || !doneKey) return;
  const prog = state.vocabProg[state.subject];
  if (!prog) return;
  if (!prog.history || typeof prog.history !== "object") prog.history = {};
  prog.history[doneKey] = vocabHistory.slice(-2500).map(r => ({
    uid: r.item.uid,
    level: r.level || "ok", srsSnap: r.srsSnap,
  }));
}

function goHistoryBack(source = "touch") {
  flushPendingVocabCommit();
  if (!vocabHistory.length) {
    showKeyToast("还没有已刷过的上一词哦", "");
    return;
  }
  if (historyCursor === -1) {
    historyCursor = vocabHistory.length - 1;
  } else if (historyCursor > 0) {
    historyCursor--;
  } else {
    showKeyToast("已经翻到最早刷过的一词啦", "");
    return;
  }
  const snap = capturePptOutgoingGhost("prev");
  cardMode = "brief"; // 默认只显示单词下方简明中文，卡片高度稳定不跳动！
  cardEnterAnim = !isCardSlideAnimEnabled() ? "" : (snap ? "" : (state.cardSlideStyle === "text-fade" ? "card-inner-in-left" : "anim-from-left"));
  playSfx("flip");
  haptic("flip", source);
  if (source === "vol") showKeyToast("← 上翻一词", "");
  renderCurrentSubject();
  if (snap) animatePptPush(snap);
}

function goHistoryForward(source = "touch") {
  flushPendingVocabCommit();
  if (historyCursor < 0) {
    showKeyToast(ANDROID_MODE ? "已在最新待刷词" : "已在最新待刷词 · 按 Q/W/E 标难易切下一词", "");
    return;
  }
  const snap = capturePptOutgoingGhost("next");
  const returnedToLatest = (historyCursor >= vocabHistory.length - 1);
  if (!returnedToLatest) {
    historyCursor++;
    cardMode = "brief";
  } else {
    historyCursor = -1;
    cardMode = "hidden";
  }
  cardEnterAnim = !isCardSlideAnimEnabled() ? "" : (snap ? "" : (state.cardSlideStyle === "text-fade" ? "card-inner-in-right" : "anim-from-right"));
  playSfx("flip");
  haptic("flip", source);
  if (source === "vol") showKeyToast(returnedToLatest ? "⏭ 已回到最新词" : "→ 下翻一词", returnedToLatest ? "ok" : "");
  renderCurrentSubject();
  if (snap) animatePptPush(snap);
}

function exitHistoryMode() {
  if (historyCursor < 0) return;
  const snap = capturePptOutgoingGhost("next");
  historyCursor = -1;
  cardMode = "hidden";
  cardEnterAnim = !isCardSlideAnimEnabled() ? "" : (snap ? "" : (state.cardSlideStyle === "text-fade" ? "card-inner-in-right" : "anim-from-right"));
  playSfx("flip");
  showKeyToast(queue.length ? "⏭ 已回到最新词" : "⏭ 已返回通关页", "ok");
  renderCurrentSubject();
  if (snap) animatePptPush(snap);
}

function jumpToHistory(idx) {
  flushPendingVocabCommit();
  if (idx < 0 || idx >= vocabHistory.length) return;
  historyCursor = idx;
  cardMode = "brief";
  cardEnterAnim = "anim-from-left";
  playSfx("flip");
  renderCurrentSubject();
}

/* ==================== DESKTOP PRO 3-COLUMN CHROME RENDERER ==================== */
// Older WebViews cannot round a flex basis in CSS. Keep complete subject
// rows visible there as well, without changing the independent Day list.
function fitSubjectRows(nav) {
  if (!nav?.clientWidth || CSS.supports('flex-basis','round(down, 50%, 66px)')) return;
  const panel = nav.parentElement;
  const height = panel.clientHeight - 20;
  const row = nav.querySelector('.sb-item');
  if (!row) return;
  const step = row.offsetHeight + 4;
  const rows = Math.max(1, Math.floor(Math.min(height * .54, height - 178) / step));
  nav.style.flexBasis = (rows * step) + 'px';
}
window.addEventListener('resize', () => fitSubjectRows(document.getElementById('deskSubjNav')));

function planRibbon(id) {
  return inStudyPlan(id) ? '<span class="plan-ribbon">计划中</span>' : '';
}

function renderDesktopSidebarSubjects() {
  const nav = document.getElementById("deskSubjNav");
  if (!nav) return;
  const previousTop = nav.scrollTop;
  const switched = nav.dataset.subject !== state.subject;
  nav.innerHTML = getAllSubjects().map(s => {
    const isAct = s.id === state.subject;
    let done = 0;
    if (s.type === "vocab") {
      const m = (state.vocabProg[s.id] && state.vocabProg[s.id].mastered) || {};
      done = Object.keys(m).filter(k => k.startsWith("v_")).length;
    } else {
      const d = (state.quizProg[s.id] && state.quizProg[s.id].done) || {};
      done = Object.keys(d).length;
    }
    const pct = s.total ? Math.min(100, Math.round(done * 100 / s.total)) : 0;
    return `
      <button class="sb-item ${inStudyPlan(s.id)?'planned':''} ${isAct ? 'active' : ''}" onclick="onCarouselCardTap('${s.id}')">
        <div class="sb-ico" style="background:${s.color}">${esc(s.ico)}</div>
        <div class="sb-info">
          <div class="sb-name-row">
            <span class="sb-name">${esc(s.label)}</span>${planRibbon(s.id)}
            <span class="sb-pct">${done}/${s.total}</span>
          </div>
          <div class="sb-sub">${esc(s.tag)}</div>
          <div class="sb-mini-bar"><div class="sb-mini-fill" style="width:${pct}%"></div></div>
        </div>
      </button>`;
  }).join("");
  fitSubjectRows(nav);
  nav.dataset.subject = state.subject;
  nav.scrollTop = previousTop;
  if (switched && nav.clientHeight && window.innerWidth >= 960) {
    nav.querySelector('.active')?.scrollIntoView({block:'nearest', inline:'nearest'});
  }
}

function renderDesktopStatsCard(doneCnt, totalCnt, wrongCnt, remainCnt, label, metrics) {
  const el = document.getElementById("deskStatsCard");
  if (!el) return;
  el.classList.toggle("is-passive",!inStudyPlan(state.subject));
  const passive = !inStudyPlan(state.subject);
  if (passive) {
    const p=studyProgress(state.subject,DATA_CACHE[state.subject]);
    const daily=p.plan?.days?.[p.plan.lastActiveDay];
    const unit=DATA_CACHE[state.subject].questions?'题':'词';
    const count=daily?completionMetrics(daily).totalDone:0;
    doneCnt=Object.values(p.srs).filter(r=>r.firstDay).length;
    totalCnt=studyIds(DATA_CACHE[state.subject]).length;
    label='今日已学 '+count+' '+unit+' · 全库记录';
    metrics=null;
  }
  const pct = totalCnt ? Math.min(100, Math.round(doneCnt * 100 / totalCnt)) : 0;
  const glowPct = passive ? 0 : (metrics ? Math.min(100, 100 * metrics.ratio) : pct);
  const glowRgb = typeof progressGlowRgb === "function" ? progressGlowRgb(glowPct / 100) : "148, 163, 184";
  el.classList.add("dd-glow-card");
  el.classList.toggle("dd-glow-zero", passive || glowPct <= 0);
  el.style.setProperty("--pg-rgb", glowRgb);
  el.innerHTML = `
    <div class="ins-title-row">
      <span class="ins-title dashboard-title">冲刺仪表盘<span class="dashboard-percent">${pct}%</span></span>
      <button class="ins-action" onclick="openExamEditor()">编辑倒计时</button>
    </div>
    <div class="countdown-row">${examButtons()}</div>
    <div class="dashboard-progress ${passive?'passive-progress':''}" role="button" tabindex="0" aria-label="查看学习战绩" onclick="openRecords()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();openRecords()}">
      <div class="kpi-grid">
        <div class="kpi-box"><div class="kpi-num green">${doneCnt}</div><div class="kpi-lbl">${passive?'已学习':'已掌握'}</div></div>
        <div class="kpi-box"><div class="kpi-num red">${wrongCnt}</div><div class="kpi-lbl">错词/题</div></div>
        <div class="kpi-box"><div class="kpi-num">${remainCnt}</div><div class="kpi-lbl">待刷剩余</div></div>
      </div>
      <div class="ins-prog-meta"><span>${esc(label)}</span><span>${doneCnt} / ${totalCnt}</span></div>
    </div>
    <div class="dd-glow-layer dd-glow-dash" aria-hidden="true"><div class="dd-glow-fill${glowPct >= 99.5 ? ' full' : ''}" style="width:${glowPct.toFixed(1)}%"></div></div>`;
}

function renderDesktopVocabChrome(data, ctx) {
  renderDesktopSidebarSubjects();
  const ui = state.vocabUI[state.subject];
  const { tab, tabs, planMeta, filtered, doneCnt, wrongCnt } = ctx;

  const pt = document.getElementById("deskPlanTitle");
  if (pt) pt.textContent = inStudyPlan(state.subject)?'词表与计划':'词表与记录';
  const dq = document.getElementById("deskQuickJoinPlan");
  if (dq) dq.style.display = inStudyPlan(state.subject) ? "none" : "";
  const pn = document.getElementById("deskPlanNav");
  if (pn) {
    const rolloverNote = (planMeta && planMeta.overdueCount > 0)
      ? `<div class="day-rollover-note sb-note"><span>⏳ 原定 ${planMeta.baseDays} 天 · 已顺延 +${planMeta.overdueCount} 天（橙虚线）</span></div>`
      : "";
    pn.innerHTML = rolloverNote + tabs.map(t => {
      const isWrong = t.id === "wrong";
      const stCls = (t.status && t.status !== "future" && t.status !== "neutral" && t.status !== "today")
        ? `day-status-${t.status}`
        : "";
      const extBadge = dayBadge(t);
      return `<button class="sb-plan-item ${stCls} ${t.id === ui.day ? 'active' : ''}" onclick="selectStudyDay('${t.id}')">
        <span>${esc(t.title)}${extBadge}</span>
        <span class="sb-plan-badge ${isWrong && wrongCnt ? 'red' : ''}">${esc(t.sub)}</span>
      </button>`;
    }).join("");
  }

  const crumb = document.getElementById("deskCrumb");
  if (crumb) {
    const det = tab.detailLabel || tab.sub;
    const stCls = (tab.status && tab.status !== "future" && tab.status !== "neutral" && tab.status !== "today") ? `day-status-${tab.status}` : "";
    const extBadge = dayBadge(tab);
    crumb.innerHTML = `${esc(data.name)}<span>/</span><span class="crumb-status-pill ${stCls}">${esc(tab.title)} · ${esc(det)}${extBadge}</span>`;
  }
  const dr = document.getElementById("deskTopRight");
  if (dr) {
    dr.innerHTML = `
      <div class="seg">
        <span class="mix-pair${ui.mode==='mix'?' both-on':''}">
          <button class="${ui.mode==='card'||ui.mode==='mix'?'active':''}" onclick="toggleVocabStudyMode('card')">刷卡记忆</button>
          <button class="${ui.mode==='quiz'||ui.mode==='mix'?'active':''}" onclick="toggleVocabStudyMode('quiz')">四选一</button>
        </span>
        <button class="${ui.mode==='list'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;cardMode='hidden';state.vocabUI[state.subject].mode='list';saveState();renderCurrentSubject()">扫词表</button>
        <button data-mode="reading" class="${ui.mode==='reading'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;startGroupReadingExam(false)">阅读卷</button>
      </div>`;
  }

  const st = document.getElementById("stage");
  if (st) {
    st.classList.toggle("wide-stage", ui.mode === "list" || ui.mode === "reading");
    st.classList.remove("lp-wide");
  }
  setDeskLpMode(false);

  const metrics = tab.progress;
  if (metrics) renderDesktopStatsCard(metrics.totalDone, metrics.totalTarget, wrongCnt, queue.length, planTitle(tab, ctx.planMeta), metrics);
  else renderDesktopStatsCard(doneCnt, filtered.length, wrongCnt, queue.length, tab.title + " 进度");

  const hc = document.getElementById("deskHistoryCard");
  if (hc) {
    const startIdx = Math.max(0, vocabHistory.length - 80);
    const revList = vocabHistory.slice(startIdx).map((rec, i) => ({ rec, idx: startIdx + i })).reverse();
    hc.innerHTML = `
      <div class="ins-title-row">
        <span class="ins-title">最近刷词足迹 (${vocabHistory.length})</span>
        ${vocabHistory.length ? `<button class="ins-action" onclick="undoLastVocab()">↺ 撤回上词</button>` : ""}
      </div>
      ${revList.length ? `<div class="hist-feed">${revList.map(({ rec, idx }) => `
        <div class="hist-row ${historyCursor === idx ? 'viewing' : ''}" onclick="jumpToHistory(${idx})">
          <div class="hist-row-top">
            <div class="hist-row-l">
              <span class="hist-dot ${rec.level}"></span>
              <span class="hist-w">${esc(rec.item.w)}</span>
              <span class="pos-pill sm" style="margin:0">${esc(formatPos(rec.item))}</span>
            </div>
            <button class="pw-btn" style="padding:1px 6px" onclick="event.stopPropagation();speakWord('${esc(rec.item.w).replace(/'/g,"\\'")}')">🔊</button>
          </div>
          <div class="hist-m">${esc(rec.item.m)}</div>
        </div>`).join("")}</div>` : `<div class="hist-empty">每刷过一个单词都会永久记录在这里。<br>点击任意一条可随时回看例句或修改选项。</div>`}`;
  }

  const kc = document.getElementById("deskKeysCard");
  if (kc) {
    const dk = typeof getDeskKeybinds === "function" ? getDeskKeybinds() : { vocab: { no: "q", mid: "w", ok: "e", hint: "s", prev: "a", next: "d" } };
    const fk = typeof formatDeskKeyLabel === "function" ? formatDeskKeyLabel : (x => String(x || "").toUpperCase());
    const kv = dk.vocab;
    kc.innerHTML = `
      <div class="ins-title-row" style="margin-bottom:6px"><span class="ins-title">🎮 电竞手感快捷键</span></div>
      <div class="key-grid">
        <div class="key-item"><kbd class="kbd">${esc(fk(kv.no))}</kbd><kbd class="kbd">${esc(fk(kv.mid))}</kbd><kbd class="kbd">${esc(fk(kv.ok))}</kbd><span>标难易</span></div>
        <div class="key-item"><kbd class="kbd">${esc(fk(kv.prev))}</kbd><kbd class="kbd">${esc(fk(kv.next))}</kbd><span>上/下翻词</span></div>
        <div class="key-item"><kbd class="kbd">${esc(fk(kv.hint))}</kbd><span>提示/释义</span></div>
        <div class="key-item"><kbd class="kbd">R</kbd><span>读词</span><kbd class="kbd">F</kbd><span>例句</span></div>
        <div class="key-item"><kbd class="kbd">G</kbd><span>回到最新词</span></div>
        <div class="key-item"><kbd class="kbd">Z</kbd><span>撤回</span><kbd class="kbd">Esc</kbd><span>侧栏</span></div>
      </div>`;
  }
}

function setDeskLpMode(on) {
  const isLp = Boolean(on);
  const wasLp = document.body.classList.contains("desk-lp-mode");
  if (wasLp === isLp || window.innerWidth < 1160) {
    document.body.classList.toggle("desk-lp-mode", isLp);
    return;
  }
  clearTimeout(window._lpExitTimer);
  document.body.classList.remove("desk-lp-entering", "desk-lp-entering-pre", "desk-lp-exiting", "desk-lp-exiting-pre");
  if (isLp) {
    // Entering Learning Path: snap grid immediately so Learning Path gets its final target rect at 0ms,
    // while right inspector slides smoothly out to the right via pure GPU fixed overlay!
    document.body.classList.add("desk-lp-mode", "desk-lp-entering", "desk-lp-entering-pre");
    void document.body.offsetWidth;
    requestAnimationFrame(() => {
      document.body.classList.remove("desk-lp-entering-pre");
    });
    window._lpExitTimer = setTimeout(() => {
      document.body.classList.remove("desk-lp-entering", "desk-lp-entering-pre");
    }, 450);
  } else {
    // Exiting Learning Path: snap grid immediately so Daily Brief / quiz card sits at its exact final rect at 0ms,
    // while right inspector slides smoothly in from off-screen right via pure GPU transform!
    document.body.classList.remove("desk-lp-mode");
    document.body.classList.add("desk-lp-exiting", "desk-lp-exiting-pre");
    void document.body.offsetWidth;
    requestAnimationFrame(() => {
      document.body.classList.remove("desk-lp-exiting-pre");
    });
    window._lpExitTimer = setTimeout(() => {
      document.body.classList.remove("desk-lp-exiting", "desk-lp-exiting-pre");
    }, 450);
  }
}

let _stageMorphTimers = [];
let _stageMorphEl = null;
function cleanupStageMorph() {
  _stageMorphTimers.forEach(clearTimeout);
  _stageMorphTimers = [];
  if (_stageMorphEl) {
    _stageMorphEl.remove();
    _stageMorphEl = null;
  }
  const st = document.getElementById("stage");
  if (st) {
    st.classList.remove("stage-morph-hidden", "stage-morph-reveal");
    st.querySelectorAll(".dd-rise-in, .dd-settle-in, .dd-brief-swap").forEach(el => {
      el.classList.remove("dd-rise-in", "dd-settle-in", "dd-brief-swap");
      el.style.removeProperty("--dd-delay");
    });
  }
}

function getStagePrimaryMorphCard(st) {
  if (!st) return null;
  return st.querySelector(":scope > .db-card, :scope > .card, :scope > .done-box, .lp-gate-card, .lp-header-card, .cheat-box");
}

function captureStageMorphSource() {
  if (window.innerWidth < 960 || document.body.classList.contains("desk-zen") || document.body.classList.contains("no-micro-anim")) return null;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const st = document.getElementById("stage");
  const card = getStagePrimaryMorphCard(st);
  if (!card) return null;
  const r = card.getBoundingClientRect();
  if (r.width < 120 || r.height < 80) return null;
  const cs = getComputedStyle(card);
  const clone = card.cloneNode(true);
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
  return {
    rect: { left: r.left, top: r.top, width: r.width, height: r.height },
    radius: cs.borderRadius || "20px",
    bg: cs.backgroundColor || "var(--card)",
    border: cs.border || "1px solid var(--border)",
    shadow: cs.boxShadow || "none",
    clone,
  };
}

function playStageMagicMorph(src) {
  cleanupStageMorph();
  if (!src) return;
  const st = document.getElementById("stage");
  const target = getStagePrimaryMorphCard(st);
  if (!target) return;
  const tr = target.getBoundingClientRect();
  if (tr.width < 120 || tr.height < 80) return;
  const tcs = getComputedStyle(target);

  // Hide real target stage cleanly while keeping its exact final layout geometry (ZERO reflow / ZERO text shift!)
  st.classList.add("stage-morph-hidden");

  const shell = document.createElement("div");
  shell.className = "dd-morph-shell";
  shell.style.left = src.rect.left + "px";
  shell.style.top = src.rect.top + "px";
  shell.style.width = src.rect.width + "px";
  shell.style.height = src.rect.height + "px";
  shell.style.borderRadius = src.radius;
  shell.style.background = src.bg;
  shell.style.border = src.border;
  shell.style.boxShadow = src.shadow;

  // Freeze old content at its exact original width so text NEVER reflows or jumps while fading out!
  const frozen = document.createElement("div");
  frozen.className = "dd-morph-frozen";
  frozen.style.width = src.rect.width + "px";
  frozen.style.height = src.rect.height + "px";
  src.clone.style.margin = "0";
  src.clone.style.width = src.rect.width + "px";
  src.clone.style.minHeight = src.rect.height + "px";
  src.clone.style.border = "none";
  src.clone.style.boxShadow = "none";
  src.clone.style.background = "transparent";
  frozen.appendChild(src.clone);
  shell.appendChild(frozen);

  document.body.appendChild(shell);
  _stageMorphEl = shell;
  void shell.offsetWidth;

  // Beat 1 (0ms -> 125ms): Old text gently fades out IN PLACE with zero width shift;
  // Beat 1+2 (0ms -> 400ms): White card shell morphs smoothly into exact target rect!
  requestAnimationFrame(() => {
    frozen.classList.add("out");
    shell.style.left = tr.left + "px";
    shell.style.top = tr.top + "px";
    shell.style.width = tr.width + "px";
    shell.style.height = tr.height + "px";
    shell.style.borderRadius = tcs.borderRadius || "20px";
  });

  // Beat 3 (185ms): Reveal target seamlessly while morphing shell dissolves.
  // For Learning Path cards, keep the outer frame steady and glide inner text/elements smoothly upward from below!
  const isLpTarget = Boolean(
    target.closest(".lp-wrap") &&
    (target.classList.contains("lp-gate-card") || target.classList.contains("lp-header-card"))
  );
  _stageMorphTimers.push(setTimeout(() => {
    if (_stageMorphEl !== shell) return;
    if (isLpTarget) {
      const inner = [...target.children].filter(el => el.nodeType === 1);
      const siblings = [...st.querySelectorAll(".lp-wrap > .lp-graph-card, .lp-wrap > .lp-roadmap-card, .lp-wrap > .lp-local-fallback")];
      const riseTargets = [...inner, ...siblings].slice(0, 9);
      riseTargets.forEach((el, idx) => {
        el.style.setProperty("--dd-delay", Math.min(280, idx * 38) + "ms");
        el.classList.add("dd-rise-in");
      });
      st.classList.remove("stage-morph-hidden");
      shell.classList.add("dissolve");
    } else {
      st.classList.remove("stage-morph-hidden");
      st.classList.add("stage-morph-reveal");
      shell.classList.add("dissolve");
    }
  }, 185));

  _stageMorphTimers.push(setTimeout(() => {
    if (_stageMorphEl === shell) {
      shell.remove();
      _stageMorphEl = null;
    }
    if (!isLpTarget) cleanupStageMorph();
  }, 440));

  if (isLpTarget) {
    _stageMorphTimers.push(setTimeout(() => {
      st.querySelectorAll(".dd-rise-in").forEach(el => {
        el.classList.remove("dd-rise-in");
        el.style.removeProperty("--dd-delay");
      });
    }, 920));
  }
}

function renderDesktopQuizChrome(data, ctx) {
  renderDesktopSidebarSubjects();
  const ui = state.quizUI[state.subject];
  const { setNames, wrongCnt, filtered, doneCnt, typeCounts } = ctx;

  const pt = document.getElementById("deskPlanTitle");
  if (pt) pt.textContent = inStudyPlan(state.subject) ? "刷题与计划" : "刷题与记录";
  const dq = document.getElementById("deskQuickJoinPlan");
  if (dq) dq.style.display = inStudyPlan(state.subject) ? "none" : "";
  const pn = document.getElementById("deskPlanNav");
  if (pn) {
    pn.innerHTML = quizDayButtons(data, true);
  }

  const crumb = document.getElementById("deskCrumb");
  const planTab = ui.view === "plan" ? quizStudyContext(data).tab : null;
  const viewName = planTab ? `<span class="crumb-status-pill ${dayToggleClass(planTab)}">${esc(planTab.title)} · ${esc(planTab.detailLabel)}${dayBadge(planTab)}</span>` : ui.view === "scan" ? "扫卷模式" : ui.view === "exam" ? "练习卷" : (ui.view === "wrong" ? "错题本" : (ui.view === "cheatsheet" ? (data.isBook ? "教材目录与自测" : "学习路径与总览") : "章节练习"));
  if (crumb) crumb.innerHTML = `${esc(data.name)}<span>/</span>${viewName}`;
  const dr = document.getElementById("deskTopRight");
  if (dr) {
    dr.innerHTML = `
      ${ui.view === "practice" ? `
        <select class="pill-btn" style="margin-right:6px" onchange="setQuizSetFilter(this.value)">
          <option value="all" ${ui.setFilter==='all'?'selected':''}>全部 ${setNames.length} 套卷</option>
          ${setNames.map(sn => `<option value="${esc(sn)}" ${ui.setFilter===sn?'selected':''}>${esc(sn)}</option>`).join("")}
        </select>` : ""}
      <div class="quiz-seg-split">
        <div class="seg">
          <button class="${ui.view==='plan'?'active':''}" onclick="setQuizView('plan')">刷题模式</button>
          <button class="${ui.view==='scan'?'active':''}" onclick="setQuizView('scan')">扫卷模式</button>
        </div>
        <div class="seg">
          <button class="${ui.view==='exam'?'active':''}" onclick="setQuizView('exam')">练习卷</button>
          <button class="${ui.view==='wrong'?'active':''}" onclick="setQuizView('wrong')">错题本${wrongCnt ? ` (${wrongCnt})` : ''}</button>
          <button class="${ui.view==='cheatsheet'?'active':''}" onclick="setQuizView('cheatsheet')">${data.isBook ? '目录与自测' : '学习路径'}</button>
        </div>
      </div>`;
  }

  const isLpStudio = ui.view === "cheatsheet" && !data.isBook;
  const st = document.getElementById("stage");
  if (st) {
    st.classList.toggle("wide-stage", ui.view === "cheatsheet" || ui.view === "scan" || ui.view === "exam");
    st.classList.toggle("lp-wide", isLpStudio);
  }
  setDeskLpMode(isLpStudio);

  if (inStudyPlan(state.subject) && ui.view !== 'plan') {
    const today=studyDayTabs(state.subject,data).tabs.find(t=>t.isToday).metrics;
    renderDesktopStatsCard(today.totalDone,today.totalTarget,wrongCnt,Math.max(0,today.totalTarget-today.totalDone),'今日计划',today);
  } else if (ui.view!=='plan') {
    renderDesktopStatsCard(doneCnt,filtered.length,wrongCnt,queue.length,'学习记录');
  }

  const hc = document.getElementById("deskHistoryCard");
  if (hc && ui.view !== 'practice') {
    hc.innerHTML=`<div class="ins-title-row"><span class="ins-title">按题型扫卷</span></div>
      <div class="scan-by-type">${data.qtypes.map(t=>`<button class="sb-plan-item ${ui.view==='scan'&&ui.scanType===t.id?'active':''}" onclick="scanQuizType('${t.id}')"><span>${esc(t.label)}</span><span class="sb-plan-badge">${typeCounts[t.id]||0} 题</span></button>`).join('')}</div>
      <p class="set-sub">扫卷只浏览题目和解析。新题与到期复习都在刷题模式中。</p>`;
  } else if (hc) {
    hc.innerHTML = `
      <div class="ins-title-row"><span class="ins-title">题型自由开关</span></div>
      <div style="display:flex;flex-direction:column;gap:6px">
        ${data.qtypes.map(t => `
          <button class="sb-plan-item ${ui.types[t.id]?'active':''}" style="border:1px solid var(--border);background:${ui.types[t.id]?'var(--primary-soft)':'var(--card)'}" onclick="toggleQuizType('${t.id}')">
            <span>${ui.types[t.id]?"✓":"＋"} ${esc(t.label)}</span>
            <span class="sb-plan-badge">${typeCounts[t.id]||0} 题</span>
          </button>`).join("")}
      </div>
      <div style="font-size:11.5px;color:var(--muted);line-height:1.55;margin-top:10px">
        ${data.isBook?'打开「教材目录与自测」查看原文覆盖、分节学习或用已学卡自测。':'可按题型筛选练习。打开学习计划可切换 Day。'}
      </div>`;
  }

  const kc = document.getElementById("deskKeysCard");
  if (kc) {
    const dk = typeof getDeskKeybinds === "function" ? getDeskKeybinds() : { choice: { up: "w", down: "s", prev: "a", next: "d" } };
    const fk = typeof formatDeskKeyLabel === "function" ? formatDeskKeyLabel : (x => String(x || "").toUpperCase());
    const kcBind = dk.choice;
    kc.innerHTML = `
      <div class="ins-title-row" style="margin-bottom:6px"><span class="ins-title">🎮 刷题快捷键</span></div>
      <div class="key-grid">
        <div class="key-item"><kbd class="kbd">${esc(fk(kcBind.up))}</kbd><kbd class="kbd">${esc(fk(kcBind.down))}</kbd><span>上下选答</span></div>
        <div class="key-item"><kbd class="kbd">${esc(fk(kcBind.prev))}</kbd><kbd class="kbd">${esc(fk(kcBind.next))}</kbd><span>上/下翻题</span></div>
        <div class="key-item"><kbd class="kbd">空格</kbd><span>确认/继续</span></div>
        <div class="key-item"><kbd class="kbd">Esc</kbd><span>退回/侧栏</span></div>
      </div>`;
  }
}

function bindCardSwipe(cardEl) {
  if (!cardEl) return;
  let startX = 0, startY = 0, tracking = false, isHoriz = false, dx = 0;

  function onStart(x, y) {
    startX = x; startY = y; dx = 0; tracking = true; isHoriz = false;
    cardSwipeDidMove = false;
  }
  function onMove(x, y, ev) {
    if (!tracking) return;
    const mx = x - startX, my = y - startY;
    if (!isHoriz) {
      if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.2) {
        isHoriz = true;
        cardSwipeDidMove = true;
        cardEl.classList.add("swiping");
      } else if (Math.abs(my) > 14) {
        tracking = false;
        return;
      }
    }
    if (isHoriz) {
      if (ev && ev.cancelable) ev.preventDefault();
      dx = mx;
      cardEl.style.transform = `translateX(${cardDragOffset(dx)}px)`;
    }
  }
  function onEnd() {
    if (!tracking) return;
    tracking = false;
    cardEl.classList.remove("swiping");
    cardEl.style.transform = "";
    if (isHoriz) {
      // 自然翻页物理：手指向右滑（卡片右移）→ 上一词从屏幕左边滑出；手指向左滑 → 返回当前词
      if (dx > CARD_SWIPE_THRESHOLD) goHistoryBack();
      else if (dx < -CARD_SWIPE_THRESHOLD) goHistoryForward();
      setTimeout(() => { cardSwipeDidMove = false; }, 60);
    }
  }

  cardEl.addEventListener("touchstart", e => {
    if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  cardEl.addEventListener("touchmove", e => {
    if (e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY, e);
  }, { passive: false });
  cardEl.addEventListener("touchend", onEnd);
  cardEl.addEventListener("touchcancel", onEnd);

  // 桌面端鼠标拖拽同样支持左右滑回看！
  cardEl.addEventListener("mousedown", e => {
    if (e.button !== 0 || e.target.closest("button")) return;
    onStart(e.clientX, e.clientY);
    const mm = ev => onMove(ev.clientX, ev.clientY, ev);
    const mu = () => {
      window.removeEventListener("mousemove", mm);
      window.removeEventListener("mouseup", mu);
      onEnd();
    };
    window.addEventListener("mousemove", mm);
    window.addEventListener("mouseup", mu);
  });
}

function rerateHistoryCard(newLevel, source = "touch") {
  if (historyCursor < 0 || !vocabHistory[historyCursor]) return;
  const rec = vocabHistory[historyCursor];
  const prog = state.vocabProg[state.subject];
  const ui = state.vocabUI[state.subject];
  const uid = rec.item.uid;

  playSfx(newLevel);
  haptic(newLevel, source);

  if (rec.level === newLevel) {
    showKeyToast("当前已是该选项（左滑返回新词）", newLevel);
    return;
  }

  // 1. 先恢复到本轮评分前的原始状态，并清除之前可能回炉插入队列的副本
  if (!prog.dayDone[rec.doneKey]) prog.dayDone[rec.doneKey] = {};
  if (rec.srsSnap && typeof revertVocabSrsRating === "function") {
    revertVocabSrsRating(state.subject, uid, rec.srsSnap);
  }
  if (rec.restored) {
    delete prog.dayDone[rec.doneKey][uid];
    delete prog.mastered[uid];
    delete prog.wrong[uid];
    delete prog.fuzzy[uid];
  } else {
    if (rec.prevDayDone) prog.dayDone[rec.doneKey][uid] = 1; else delete prog.dayDone[rec.doneKey][uid];
    if (rec.prevMastered) prog.mastered[uid] = 1; else delete prog.mastered[uid];
    if (rec.prevWrong) prog.wrong[uid] = 1; else delete prog.wrong[uid];
    if (rec.prevFuzzy) prog.fuzzy[uid] = 1; else delete prog.fuzzy[uid];
  }
  queue = queue.filter(x => x.uid !== uid);

  // 2. 应用新选项
  const activeDayMatch = String(ui.day || "").match(/^d(\d+)$/);
  const activeDayNum = activeDayMatch ? Number(activeDayMatch[1]) : 0;
  if (typeof recordVocabSrsRating === "function") {
    rec.srsSnap = recordVocabSrsRating(state.subject, DATA_CACHE[state.subject], rec.item, newLevel, activeDayNum);
  }
  if (newLevel === "ok") {
    prog.dayDone[rec.doneKey][uid] = 1;
    prog.mastered[uid] = 1;
    if (ui.day === "wrong") delete prog.wrong[uid];
  } else if (newLevel === "mid") {
    prog.fuzzy[uid] = 1;
    queue.splice(Math.min(queue.length, 9), 0, rec.item);
  } else {
    prog.wrong[uid] = 1;
    delete prog.mastered[uid];
    queue.splice(Math.min(queue.length, 4), 0, rec.item);
  }
  rec.level = newLevel;
  if (historyCursor === vocabHistory.length - 1) lastVocabRecord = rec;

  const lbl = newLevel === "ok" ? "已改为：秒懂过关" : (newLevel === "mid" ? "已改为：模糊（9张后再测）" : "已改为：不认识（4张后回炉）");
  showKeyToast(lbl, newLevel);
  persistVocabHistory(rec.doneKey);
  saveState();
  renderCurrentSubject();
}

function vocabRatingStamp() {
  return { day: state.vocabProg[state.subject].plan.lastActiveDay, at: Date.now() };
}

function transitionToNextVocabCard(level, silent, source = "touch", stamp = vocabRatingStamp(), backendLevel) {
  if (!silent) {
    playSfx(level);
    haptic(level, source);
  }
  // 风格 B：仅文字向左轻滑淡出（卡片外框纹丝不动）
  if (isCardSlideAnimEnabled() && state.cardSlideStyle === "text-fade") {
    const inner = document.querySelector("#vocabCardEl > div:first-child");
    if (inner) {
      const baseMs = getSlideAnimMs();
      const outMs = Math.max(90, Math.min(260, Math.round(baseMs * 0.34)));
      const inMs = Math.max(120, Math.min(340, Math.round(baseMs * 0.48)));
      document.documentElement.style.setProperty("--text-slide-out-ms", outMs + "ms");
      document.documentElement.style.setProperty("--text-slide-in-ms", inMs + "ms");
      inner.classList.remove("card-inner-in-right", "card-inner-in-left");
      inner.classList.add("card-inner-slide-out-left");
      pendingCommit = {
        level,
        backendLevel,
        stamp,
        source,
        phase: "slide",
        timer: setTimeout(() => {
          pendingCommit = null;
          cardEnterAnim = "card-inner-in-right";
          commitVocabCardNow(level, true, source, stamp, backendLevel);
        }, outMs),
      };
      return;
    }
  }
  // 风格 A：PPT 同款整卡双卡同步推入（或关闭动效时直接瞬切）
  const snap = capturePptOutgoingGhost("next");
  cardEnterAnim = "";
  commitVocabCardNow(level, true, source, stamp, backendLevel);
  if (snap) animatePptPush(snap);
}

function confirmWaitingNext(source = "touch") {
  if (!prepareStudyInput() || !waitingNext) return;
  beginStudyAnswer();
  const lv = waitingNext.level;
  waitingNext = null;
  playSfx("flip");
  haptic("flip", source);
  transitionToNextVocabCard(lv, true, source);
}

function isViewingReadOnlyVocabDay(data) {
  if (!isVocabSubject() || !data) return false;
  const ui = state.vocabUI[state.subject];
  if (!ui) return false;
  const { tab } = getVocabFiltered(data);
  if (!tab) return false;
  return !!tab.locked;
}

function markVocabCard(level, silent, skipFlash, source = "touch") {
  if (layoutEditMode || !prepareStudyInput()) return;
  if (isViewingReadOnlyVocabDay(DATA_CACHE[state.subject])) return;
  if (!queue.length && historyCursor < 0) return;
  beginStudyAnswer();
  // 如果当前正处于右滑回看历史单词模式，点击下方三个按钮直接修改该词的选项！
  if (historyCursor >= 0) {
    rerateHistoryCard(level, source);
    return;
  }
  // 如果上一张秒懂词还处在简明释义停留中，立即先提交上一张再处理新操作
  flushPendingVocabCommit();
  if (!queue.length) return;
  const ui = state.vocabUI[state.subject];

  if (source === "vol" && !silent) {
    const message = { ok: "叮！秒懂过关", mid: "模糊 · 记好后单击音量下键继续", no: "不认识 · 记好后单击音量下键继续" };
    showKeyToast(message[level], level);
  }

  // 【模糊 / 不认识】：显示完整中文释义与例句并常驻页面，等用户记忆完后再单击音量下键/按钮切下一词！
  const effMode = getEffectiveVocabStudyMode(ui);
  if (!skipFlash && effMode === "card" && (level === "mid" || level === "no")) {
    if (!silent) {
      playSfx(level);
      haptic(level, source);
    }
    cardMode = "full";
    waitingNext = { level };
    renderVocabWithSplitMorph();
    return;
  }

  // 【后台静默防自欺校正】：仅当用户选「秒懂」但之前主动看过提示/完整释义时生效
  // - 看过 1 阶提示 -> 后台静默按「模糊(mid)」计入记忆曲线并延后巩固
  // - 看过 2 阶完整释义 -> 后台静默按「不认识(no)」计入记忆曲线并尽快回炉
  // 前台仍保持顺滑秒懂切词手感，不弹窗不打断节奏！
  const silentBackendLevel = (effMode === "card" && level === "ok" && state.silentPeekCalib !== false && cardMaxRevealStage > 0)
    ? (cardMaxRevealStage >= 2 ? "no" : "mid")
    : level;

  // 【秒懂】：按用户设置的停留时长（默认 0.55 秒；0 秒则关闭）先展示简明中文，再以 PPT 平滑推入滑出切下一词！
  const briefMs = getBriefRevealMs();
  if (!skipFlash && effMode === "card" && (cardMode === "hidden" || cardMode === "hint") && briefMs > 0) {
    if (!silent) {
      playSfx(level);
      haptic(level, source);
    }
    cardMode = "brief";
    renderCurrentSubject();
    const stamp = vocabRatingStamp();
    pendingCommit = {
      level,
      backendLevel: silentBackendLevel,
      stamp,
      source,
      phase: "brief",
      timer: setTimeout(() => {
        pendingCommit = null;
        transitionToNextVocabCard(level, true, source, stamp, silentBackendLevel);
      }, briefMs),
    };
    return;
  }
  if (!skipFlash && effMode === "card") {
    transitionToNextVocabCard(level, silent, source, vocabRatingStamp(), silentBackendLevel);
    return;
  }
  commitVocabCardNow(level, silent, source, undefined, silentBackendLevel);
}

function commitVocabCardNow(level, silent, source = "touch", stamp, backendLevel) {
  const data = DATA_CACHE[state.subject];
  if (!queue.length) return;
  if (!silent) {
    playSfx(level);
    haptic(level, source);
  }
  const item = queue.shift();
  const ui = state.vocabUI[state.subject];
  const prog = state.vocabProg[state.subject];
  const doneKey = studyHistoryKey(ui, prog);
  if (!prog.dayDone[doneKey]) prog.dayDone[doneKey] = {};

  const effLevel = backendLevel || level;
  const activeDayMatch = String(ui.day || "").match(/^d(\d+)$/);
  const activeDayNum = activeDayMatch ? Number(activeDayMatch[1]) : 0;
  const srsSnap = (typeof recordVocabSrsRating === "function")
    ? recordVocabSrsRating(state.subject, data, item, effLevel, activeDayNum, stamp)
    : null;

  // 刷词遇见经验：每次真实判卡（刷卡或四选一）均累计 +1 次遇见（+2 XP）；高阶升级由成就墙跨天与记忆等级门槛把关
  if (item && item.uid) {
    const expDayKey = "study_" + getTodayDateStr();
    if (!prog.exposure || typeof prog.exposure !== "object") prog.exposure = {};
    if (!prog.exposure[expDayKey] || typeof prog.exposure[expDayKey] !== "object") {
      prog.exposure[expDayKey] = { seen: {}, filled: {}, updatedAt: Date.now() };
    }
    const expBucket = prog.exposure[expDayKey];
    if (!expBucket.seen || typeof expBucket.seen !== "object") expBucket.seen = {};
    if (!expBucket.filled || typeof expBucket.filled !== "object") expBucket.filled = {};
    expBucket.seen[item.uid] = (Number(expBucket.seen[item.uid]) || 0) + 1;
    expBucket.updatedAt = Date.now();
  }

  const rec = {
    item,
    level,
    backendLevel: effLevel,
    doneKey,
    prevDayDone: !!prog.dayDone[doneKey][item.uid],
    prevMastered: !!prog.mastered[item.uid],
    prevWrong: !!prog.wrong[item.uid],
    prevFuzzy: !!prog.fuzzy[item.uid],
    srsSnap,
  };
  lastVocabRecord = rec;
  const dupIdx = vocabHistory.findIndex(r => r.item && r.item.uid === item.uid);
  if (dupIdx >= 0) vocabHistory.splice(dupIdx, 1);
  vocabHistory.push(rec);
  if (vocabHistory.length > 2500) vocabHistory.shift();
  historyCursor = -1;

  if (effLevel === "ok") {
    prog.dayDone[doneKey][item.uid] = 1;
    prog.mastered[item.uid] = 1;
    if (ui.day === "wrong") delete prog.wrong[item.uid];
  } else if (effLevel === "mid") {
    prog.fuzzy[item.uid] = 1;
    queue.splice(Math.min(queue.length, 9), 0, item);
  } else {
    prog.wrong[item.uid] = 1;
    delete prog.mastered[item.uid];
    queue.splice(Math.min(queue.length, 4), 0, item);
  }
  persistVocabHistory(doneKey);
  saveState();
  cardMode = "hidden";
  cardMaxRevealStage = 0;
  revealed = false;
  quizAnswered = false;
  activeMixUid = "";
  if (rollingStudyDate || checkStudyDate()) return;
  prepareVocabQuizOpts(data);
  renderCurrentSubject();
  if (typeof syncAndroidChoiceVolInstant === "function") syncAndroidChoiceVolInstant();
  if (ui.mode !== "list" && queue.length && canAutoSpeakNow()) {
    setTimeout(() => { if (canAutoSpeakNow() && queue.length) speakWord(queue[0].w); }, 120);
  }
  if (typeof schedulePrefetchUpcomingVocabDeep === "function") {
    setTimeout(schedulePrefetchUpcomingVocabDeep, 260);
  }
  if (typeof maybeAutoGenerateDailyReadingPaper === "function") {
    maybeAutoGenerateDailyReadingPaper();
  }
}

function undoLastVocab() {
  flushPendingVocabCommit();
  if (!vocabHistory.length || !isVocabSubject()) return;
  const rec = vocabHistory.pop();
  lastVocabRecord = vocabHistory.length ? vocabHistory[vocabHistory.length - 1] : null;
  historyCursor = -1;
  const prog = state.vocabProg[state.subject];
  if (!prog.dayDone[rec.doneKey]) prog.dayDone[rec.doneKey] = {};
  if (rec.srsSnap && typeof revertVocabSrsRating === "function") {
    revertVocabSrsRating(state.subject, rec.item.uid, rec.srsSnap);
  }
  if (rec.restored) {
    delete prog.dayDone[rec.doneKey][rec.item.uid];
    delete prog.mastered[rec.item.uid];
    delete prog.wrong[rec.item.uid];
    delete prog.fuzzy[rec.item.uid];
  } else {
    if (rec.prevDayDone) prog.dayDone[rec.doneKey][rec.item.uid] = 1; else delete prog.dayDone[rec.doneKey][rec.item.uid];
    if (rec.prevMastered) prog.mastered[rec.item.uid] = 1; else delete prog.mastered[rec.item.uid];
    if (rec.prevWrong) prog.wrong[rec.item.uid] = 1; else delete prog.wrong[rec.item.uid];
    if (rec.prevFuzzy) prog.fuzzy[rec.item.uid] = 1; else delete prog.fuzzy[rec.item.uid];
  }
  queue = queue.filter(x => x.uid !== rec.item.uid);
  queue.unshift(rec.item);
  cardMode = "brief";
  cardMaxRevealStage = 0;
  playSfx("flip");
  haptic(14);
  persistVocabHistory(rec.doneKey);
  saveState();
  prepareVocabQuizOpts(DATA_CACHE[state.subject]);
  renderCurrentSubject();
}

function chooseVocabQuiz(idx) {
  if (checkStudyDate()) return;
  if (quizAnswered || !queue.length) return;
  if (isViewingReadOnlyVocabDay(DATA_CACHE[state.subject])) return;
  if (typeof resetChoiceKeySession === "function") resetChoiceKeySession();
  beginStudyAnswer();
  quizAnswered = true;
  const opt = quizOptions[idx];
  document.querySelectorAll(".q-opt").forEach((b, i) => {
    if (quizOptions[i].ok) b.classList.add("correct");
    else if (i === idx && !opt.ok) b.classList.add("wrong");
  });
  if (opt.ok) {
    playSfx("ok");
    haptic("ok", "touch");
    const picked = queue[0];
    const revealMs = getBriefRevealMs();
    if (revealMs <= 0) {
      markVocabCard("ok", true, true, "touch");
    } else {
      clearQuizCorrectAutoTimer();
      quizCorrectAutoTimer = setTimeout(() => {
        quizCorrectAutoTimer = null;
        if (queue[0] === picked && quizAnswered) markVocabCard("ok", true, true, "touch");
      }, revealMs);
    }
  } else {
    playSfx("no");
    haptic("no", "touch");
    const item = queue[0];
    state.vocabProg[state.subject].wrong[item.uid] = 1;
    saveState();
    const fb = document.getElementById("quizFeedback");
    if (fb) {
      fb.style.display = "block";
      const exHtml = item.ex ? `<div class="example-box" style="margin-top:8px"><div class="ex-en"><span>${highlightWordInEx(item.ex, item.w)}</span></div><div class="ex-cn">${esc(item.ex_cn || "")}</div></div>` : "";
      fb.innerHTML = `${exHtml}<div class="colloc" style="margin-top:8px"><b>已进错词本 · 搭配：</b>${esc(item.c)}</div>
        <button class="primary-btn" style="width:100%;margin:10px 0 0" onclick="markVocabCard('no', true, true)">记住了，4张后回炉重测 →</button>`;
    }
  }
}

/* ==================== QUIZ ENGINE (Math1 / Control816 / Politics) ==================== */
function getQuizFiltered(data) {
  const ui = state.quizUI[state.subject];
  const prog = state.quizProg[state.subject];
  if (ui.view === "plan") {
    const { tab } = quizStudyContext(data);
    if (tab.locked) return [];
    const map = new Map(data.questions.map(q => [String(q.id), q]));
    return interleaveRevAndNew(tab.revIds, tab.newIds).map(id => map.get(id)).filter(Boolean);
  }
  if (ui.view === "scan" && window.scanInk?.active && window.scanInk.subject === state.subject) {
    return window.scanInk.items || [];
  }
  if (ui.view === "cheatsheet" || ui.view === "scan" || ui.view === "exam") return [];
  let list = data.questions;
  if (ui.view === "wrong") list = list.filter(q => prog.wrong[q.id]);
  else if (ui.view === "practice") {
    list = list.filter(q => ui.types[q.qtype]);
    if (ui.setFilter !== "all") list = list.filter(q => q.set === ui.setFilter);
  }
  return list;
}

function toggleQuizType(tid) { state.quizUI[state.subject].types[tid] = !state.quizUI[state.subject].types[tid]; playSfx("flip"); saveState(); rebuildCurrentQueue(false); }
function setQuizView(v) {
  if (typeof exitScanInkMode === "function" && window.scanInk?.active) exitScanInkMode(false);
  if (typeof exitPracticeExamFullscreen === "function") exitPracticeExamFullscreen();
  if (typeof resetLpGraphUiState === "function") resetLpGraphUiState();
  const prevView = state.quizUI[state.subject]?.view || "plan";
  const nextView = v === "due" ? "plan" : v;
  const shouldMorph = prevView !== nextView && (prevView === "cheatsheet" || nextView === "cheatsheet") && prevView !== "scan" && nextView !== "scan";
  const morphSrc = shouldMorph ? captureStageMorphSource() : null;
  window._pendingStageMorph = Boolean(morphSrc);
  state.quizUI[state.subject].view = nextView;
  playSfx("flip");
  saveState();
  rebuildCurrentQueue(false);
  window._pendingStageMorph = false;
  if (morphSrc) playStageMagicMorph(morphSrc);
}
function setQuizSetFilter(sf) { state.quizUI[state.subject].setFilter = sf; saveState(); rebuildCurrentQueue(false); }

let quizCorrectAutoTimer = null;
function clearQuizCorrectAutoTimer() {
  if (quizCorrectAutoTimer) {
    clearTimeout(quizCorrectAutoTimer);
    quizCorrectAutoTimer = null;
  }
}
function scheduleQuizCorrectAutoAdvance(targetQId) {
  clearQuizCorrectAutoTimer();
  const dwellMs = getBriefRevealMs();
  if (dwellMs <= 0) {
    nextAfterObjective(false);
    return;
  }
  quizCorrectAutoTimer = setTimeout(() => {
    quizCorrectAutoTimer = null;
    if (!quizAnswered || quizTrail.live || !queue.length) return;
    if (String(queue[0].id) !== String(targetQId)) return;
    if (document.querySelector(".modal-bg.open")) return;
    nextAfterObjective(false);
  }, dwellMs);
}

function selectQuizOption(key) {
  if (quizTrail.live) return;
  if (checkStudyDate()) return;
  if (quizAnswered || !queue.length) return;
  const q = queue[0];
  if (!q.options?.[key] || !/^[A-Z]$/.test(key)) return;
  if (typeof resetChoiceKeySession === "function") resetChoiceKeySession();
  beginStudyAnswer();
  if (q.qtype === "multi") {
    if (multiSelected.has(key)) multiSelected.delete(key); else multiSelected.add(key);
    playSfx("flip");
    document.querySelectorAll("#stage .q-opt").forEach(el => el.classList.toggle("selected", multiSelected.has(el.dataset.key)));
    return;
  }
  quizAnswered = true; revealed = true;
  const isOk = (key === q.answer);
  playSfx(isOk ? "ok" : "no");
  haptic(isOk ? "ok" : "no", "touch");
  const prog = state.quizProg[state.subject];
  if (!isOk) { prog.wrong[q.id] = 1; delete prog.done[q.id]; }
  else { prog.done[q.id] = 1; }
  commitTopicUse(state.subject, q.id, isOk);
  if (typeof recordQuizSrsOutcome === "function") recordQuizSrsOutcome(state.subject, q.id, isOk);
  saveState();
  renderCurrentSubject(key);
  if (window.scanInk?.active && typeof setScanInkReviewExpand === "function") {
    requestAnimationFrame(() => setScanInkReviewExpand(!isOk, true));
  }
  if (isOk) scheduleQuizCorrectAutoAdvance(q.id);
}

function submitMultiChoice() {
  if (quizTrail.live) return;
  if (checkStudyDate()) return;
  if (quizAnswered || !queue.length) return;
  const q = queue[0];
  if (q.qtype !== "multi") return;
  const picked = Array.from(multiSelected).sort().join("");
  if (!picked) { alert("请先至少勾选一个选项！"); return; }
  quizAnswered = true; revealed = true;
  const isOk = (picked === q.answer);
  playSfx(isOk ? "ok" : "no");
  haptic(isOk ? "ok" : "no", "touch");
  const prog = state.quizProg[state.subject];
  if (!isOk) { prog.wrong[q.id] = 1; delete prog.done[q.id]; }
  else { prog.done[q.id] = 1; }
  commitTopicUse(state.subject, q.id, isOk);
  if (typeof recordQuizSrsOutcome === "function") recordQuizSrsOutcome(state.subject, q.id, isOk);
  saveState();
  renderCurrentSubject(picked);
  if (window.scanInk?.active && typeof setScanInkReviewExpand === "function") {
    requestAnimationFrame(() => setScanInkReviewExpand(!isOk, true));
  }
  if (isOk) scheduleQuizCorrectAutoAdvance(q.id);
}

let fillDraft = "";
function focusFillInput() {
  const inp = document.getElementById("fillAnswerInput");
  if (inp) { inp.focus(); inp.select && inp.select(); }
}
function onFillDraftInput(val) {
  fillDraft = String(val || "");
  document.querySelectorAll("#stage .fill-blank-slot").forEach(el => {
    const trimmed = fillDraft.trim();
    el.textContent = trimmed || "点击填写答案";
    el.classList.toggle("empty", !trimmed);
  });
}
function normalizeFillAnswer(s) {
  return String(s || "")
    .replace(/\$+/g, "")
    .replace(/\\left|\\right|\\,|\\;|\\quad|\\text\{([^}]*)\}/g, "$1")
    .replace(/（/g, "(").replace(/）/g, ")").replace(/，/g, ",").replace(/＝/g, "=").replace(/＋/g, "+").replace(/－/g, "-").replace(/。/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}
function isFillAnswerMatch(userText, ansText) {
  if (typeof window.smartLocalAnswerMatch === "function") {
    const res = window.smartLocalAnswerMatch(userText, ansText, "fill", []);
    if (res && res.ok) return true;
  }
  const u = normalizeFillAnswer(userText);
  if (!u) return false;
  const full = normalizeFillAnswer(ansText);
  if (full && u === full) return true;
  const mathParts = String(ansText || "").match(/\$[^$]+\$/g) || [];
  for (const seg of mathParts) {
    if (normalizeFillAnswer(seg) === u) return true;
  }
  return false;
}
function collapseQuizAnswer() {
  revealed = false;
  if (window.scanInk?.active && typeof setScanInkReviewExpand === "function") {
    setScanInkReviewExpand(false);
  }
  playSfx("flip");
  renderCurrentSubject();
}

function submitFillAnswer() {
  if (quizTrail.live || !queue.length) return;
  const inp = document.getElementById("fillAnswerInput");
  if (inp) fillDraft = String(inp.value || "");
  beginStudyAnswer();
  revealed = true;
  const q = queue[0];
  const isMatch = isFillAnswerMatch(fillDraft, q?.answer || "");
  playSfx(isMatch ? "ok" : "flip");
  haptic(isMatch ? "ok" : "flip", "touch");
  if (window.scanInk?.active) {
    if (isMatch) {
      const prog = state.quizProg[state.subject];
      prog.done[q.id] = 1;
      commitTopicUse(state.subject, q.id, true);
      if (typeof recordQuizSrsOutcome === "function") recordQuizSrsOutcome(state.subject, q.id, true);
      saveState();
      quizAnswered = true;
      renderCurrentSubject();
      scheduleQuizCorrectAutoAdvance(q.id);
      return;
    } else if (typeof setScanInkReviewExpand === "function") {
      renderCurrentSubject();
      requestAnimationFrame(() => setScanInkReviewExpand(true, true));
      return;
    }
  }
  renderCurrentSubject();
}

function markSubjectiveQ(ok, source = "touch") {
  if (quizTrail.live) return;
  if (checkStudyDate()) return;
  if (!queue.length) return;
  beginStudyAnswer();
  playSfx(ok ? "ok" : "no");
  haptic(ok ? "ok" : "no", source);
  if (window.scanInk?.active) {
    const q = queue[0];
    const prog = state.quizProg[state.subject];
    if (ok) { prog.done[q.id] = 1; }
    else { prog.wrong[q.id] = 1; delete prog.done[q.id]; }
    commitTopicUse(state.subject, q.id, ok);
    if (typeof recordQuizSrsOutcome === "function") recordQuizSrsOutcome(state.subject, q.id, ok);
    saveState();
    stepScanInk(1);
    return;
  }
  rememberQuizFrame(ok);
  const q = queue.shift();
  const prog = state.quizProg[state.subject];
  if (ok) { prog.done[q.id] = 1; }
  else { prog.wrong[q.id] = 1; delete prog.done[q.id]; queue.splice(Math.min(queue.length, 3), 0, q); }
  commitTopicUse(state.subject, q.id, ok);
  if (typeof recordQuizSrsOutcome === "function") recordQuizSrsOutcome(state.subject, q.id, ok);
  saveState();
  solutionDraft = null;
  fillDraft = "";
  revealed = false; hintOpen = false; quizAnswered = false; multiSelected.clear();
  renderQuizTurn(1);
}

function nextAfterObjective(wasWrong) {
  clearQuizCorrectAutoTimer();
  if (window.scanInk?.active) {
    stepScanInk(1);
    return;
  }
  if (checkStudyDate() || quizTrail.live || !queue.length || !quizAnswered) return;
  rememberQuizFrame(!wasWrong);
  const q = queue.shift();
  solutionDraft = null;
  fillDraft = "";
  if (wasWrong) queue.splice(Math.min(queue.length, 4), 0, q);
  revealed = false; hintOpen = false; quizAnswered = false; multiSelected.clear();
  renderQuizTurn(1);
}

/* ==================== QUEUE & RENDER ORCHESTRATOR ==================== */
function rebuildCurrentQueue(resetDone, resume = null) {
  const data = DATA_CACHE[state.subject];
  if (!data) return;
  clearQuizCorrectAutoTimer();
  cleanupPptGhost();
  flushPendingVocabCommit();
  waitingNext = null; activeReadingPaper = null; solutionDraft = null; fillDraft = "";
  if (typeof resetLpGraphUiState === "function") resetLpGraphUiState();
  if (typeof resetChoiceKeySession === "function") resetChoiceKeySession();
  revealed = false; hintOpen = false; quizAnswered = false; multiSelected.clear();
  vocabHistory = []; historyCursor = -1; lastVocabRecord = null; cardMode = "hidden"; cardMaxRevealStage = 0;
  if (typeof resetSrsSessionTrackers === "function") resetSrsSessionTrackers();
  if (isVocabSubject()) {
    const ui = state.vocabUI[state.subject];
    const prog = state.vocabProg[state.subject];
    if (!prog.history || typeof prog.history !== "object") prog.history = {};
    const { tab, filtered } = getVocabFiltered(data);
    const doneKey = studyHistoryKey(ui, prog);
    const dayRec = tab.dayNum ? prog.plan.days[prog.plan.lastActiveDay] : null;
    if (tab.locked) {
      queue = [];
      renderCurrentSubject();
      return;
    }
    if (resetDone) {
      prog.dayDone[doneKey] = {};
      prog.history[doneKey] = [];

      saveState();
      queue = filtered.slice();
    } else {
      const dm = Object.assign({}, dayRec ? {} : prog.dayDone[doneKey] || {}, (dayRec && dayRec.newDone) || {}, (dayRec && dayRec.revDone) || {});
      queue = filtered.filter(x => !dm[x.uid]);
      // Hydrate persistent study history across restarts (plus retroactively backfill previously studied words!)
      const byUid = new Map(filtered.map(x => [x.uid, x]));
      const savedHist = Array.isArray(prog.history[doneKey]) ? prog.history[doneKey] : [];
      const savedUids = new Set(savedHist.map(e => e && e.uid).filter(Boolean));
      const hydrated = [];
      // 1) Retroactive backfill for words already completed before history persistence existed (in natural frequency order)
      filtered.forEach(item => {
        if (dm[item.uid] && !savedUids.has(item.uid)) {
          const inferredLv = prog.wrong[item.uid] ? "no" : ((prog.fuzzy[item.uid] && !prog.mastered[item.uid]) ? "mid" : "ok");
          hydrated.push({
            item, level: inferredLv, doneKey, restored: true,
            prevDayDone: false, prevMastered: false, prevWrong: false, prevFuzzy: false,
          });
        }
      });
      // 2) Saved exact chronological history (deduplicated, latest wins)
      const seenIdx = new Map(hydrated.map((r, idx) => [r.item.uid, idx]));
      savedHist.forEach(e => {
        if (!e || !e.uid) return;
        const item = byUid.get(e.uid);
        if (!item) return;
        const rec = {
          item, level: e.level || "ok", doneKey, restored: true, srsSnap: e.srsSnap,
          prevDayDone: false, prevMastered: false, prevWrong: false, prevFuzzy: false,
        };
        if (seenIdx.has(e.uid)) {
          hydrated.splice(seenIdx.get(e.uid), 1);
          hydrated.push(rec);
          seenIdx.clear();
          hydrated.forEach((r, idx) => seenIdx.set(r.item.uid, idx));
        } else {
          seenIdx.set(e.uid, hydrated.length);
          hydrated.push(rec);
        }
      });
      vocabHistory = hydrated;
      lastVocabRecord = vocabHistory.length ? vocabHistory[vocabHistory.length - 1] : null;
    }
    if (resume) {
      const index = queue.findIndex(item => item.uid === resume.uid);
      if (index >= 0) {
        queue.unshift(queue.splice(index, 1)[0]);
        cardMode = resume.cardMode;
        waitingNext = resume.waitingNext;
      }
    }
    prepareVocabQuizOpts(data);
    renderCurrentSubject();
    if (ui.mode !== "list" && queue.length && canAutoSpeakNow()) speakWord(queue[0].w);
    if (ui.mode !== "list" && queue.length && typeof schedulePrefetchUpcomingVocabDeep === "function") {
      setTimeout(schedulePrefetchUpcomingVocabDeep, 450);
    }
  } else {
    resetQuizTrail();
    const ui = state.quizUI[state.subject];
    if (ui.view==='due' || (ui.view==='practice' && !data.isBook)) ui.view='plan';
    const prog = state.quizProg[state.subject];
    const list = getQuizFiltered(data);
    if (ui.view === 'plan') {
      const rec = prog.plan.days[prog.plan.lastActiveDay];
      queue = resetDone ? list : list.filter(q => !rec.newDone[q.id] && !rec.revDone[q.id]);
    } else if (resetDone) { queue = list.slice(); }
    else { queue = ui.view === "wrong" ? list.slice() : list.filter(q => !prog.done[q.id]); }
    renderCurrentSubject();
  }
}

function shuffleCurrentQueue() {
  if (isVocabSubject()) {
    changeVocabSort("rand");
    return;
  }
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  revealed = false; hintOpen = false; quizAnswered = false; multiSelected.clear();
  renderCurrentSubject();
}

function renderCurrentSubject(pickedKey) {
  clearQuizTransitions();
  if (checkStudyDate()) return;
  const data = DATA_CACHE[state.subject];
  if (!data) return;
  const stage = document.getElementById('stage');
  const vocab = isVocabSubject();
  const briefNow = typeof shouldRenderDailyBrief === 'function' && shouldRenderDailyBrief(data);
  document.body.classList.toggle('daily-brief-active', briefNow);
  const activeQuiz = !briefNow && !vocab && queue.length > 0 && state.quizUI[state.subject]?.view !== 'cheatsheet';
  const question = activeQuiz ? state.subject + '/' + queue[0].id : '';
  const changed = question !== (stage.dataset.question || '') ||
    (activeQuiz && !revealed && stage.dataset.revealed === 'true');
  const oldTop = changed || !activeQuiz ? 0 : stage.querySelector('.card')?.scrollTop || 0;
  quizCardObserver?.disconnect();
  stage.classList.toggle('quiz-stage', activeQuiz);
  if (!vocab) {
    stage.classList.remove("layout-prev-top", "layout-dock-top");
    stage.style.removeProperty("--dock-top-grow");
    stage.style.removeProperty("--dock-bot-grow");
  }
  stage.dataset.revealed = String(activeQuiz && revealed);
  stage.dataset.question = question;
  if (vocab) renderVocabSubject(data);
  else {
    if (!quizAnswered) lastQuizPick = null;
    if (pickedKey) lastQuizPick = pickedKey;
    renderQuizSubject(data, lastQuizPick);
    attachQuizTrail(stage);
  }
  refreshHandwriting();
  if (typeof syncReadingStudioLifecycle === 'function') syncReadingStudioLifecycle();
  if (!switchingSubjectNow || window.innerWidth >= 960) {
    if (changed || activeQuiz) stage.scrollTop = 0;
    if (changed) {
      stage.parentElement.scrollTop = 0;
      if (innerWidth < 960 && document.body.classList.contains('desk-zen')) window.scrollTo(0,0);
    }
  }
  if (activeQuiz) setupQuizScroll(stage, oldTop);
  document.getElementById('progWrap').classList.toggle('passive-progress',!inStudyPlan(state.subject));
  if (!vocab) showSelectedDay();
  if (typeof syncAndroidChoiceVolInstant === 'function') syncAndroidChoiceVolInstant();
  applyStageViewTransition(stage, vocab, briefNow);
}

let _lastStageViewKey = "";
let _stageAnimCleanTimer = null;
function computeStageViewKey(vocab, briefNow) {
  const sid = state.subject || "";
  if (vocab) {
    const m = state.vocabUI?.[sid]?.mode || "card";
    if (m === "list" || m === "reading") return `${sid}|vocab:${m}`;
    return `${sid}|vocab:${briefNow ? `brief:${m}` : m}`;
  }
  const v = state.quizUI?.[sid]?.view || "plan";
  if (v === "scan") {
    const ink = Boolean(window.scanInk?.active && window.scanInk.subject === sid);
    return `${sid}|quiz:${ink ? "scan_ink" : "scan"}`;
  }
  if (v === "cheatsheet") return `${sid}|quiz:cheatsheet`;
  return `${sid}|quiz:${briefNow ? `brief:${v}` : v}`;
}

function applyStageViewTransition(stage, vocab, briefNow) {
  if (!stage) return;
  const nextKey = computeStageViewKey(vocab, briefNow);
  const prevKey = _lastStageViewKey;
  _lastStageViewKey = nextKey;

  if (!prevKey || prevKey === nextKey) return;
  // Never interfere with Magic Morph, Daily Brief launch slide-away, Focus Zen transition, or reduced motion
  if (window._pendingStageMorph || _stageMorphEl) return;
  if (typeof dailyBriefDismissing !== "undefined" && dailyBriefDismissing) return;
  if (document.body.classList.contains("desk-zen-pre") || document.body.classList.contains("desk-zen-animating") || document.body.classList.contains("desk-zen-exiting")) return;
  if (document.body.classList.contains("no-micro-anim")) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Do not animate dismissing Daily Brief -> active study card (handled by daily-brief.js slide animation)
  const [prevSid, prevMode] = prevKey.split("|");
  const [nextSid, nextMode] = nextKey.split("|");
  const prevIsBrief = prevMode.startsWith("vocab:brief") || prevMode.startsWith("quiz:brief");
  const nextIsBrief = nextMode.startsWith("vocab:brief") || nextMode.startsWith("quiz:brief");
  if (prevSid === nextSid && prevIsBrief && !nextIsBrief && nextMode !== "vocab:list" && nextMode !== "vocab:reading" && nextMode !== "quiz:scan" && nextMode !== "quiz:cheatsheet" && nextMode !== "quiz:wrong") {
    return;
  }
  if (nextMode === "quiz:scan_ink") return;

  clearTimeout(_stageAnimCleanTimer);
  const clearClasses = () => {
    stage.querySelectorAll(".dd-rise-in, .dd-settle-in, .dd-brief-swap").forEach(el => {
      el.classList.remove("dd-rise-in", "dd-settle-in", "dd-brief-swap");
      el.style.removeProperty("--dd-delay");
    });
  };
  clearClasses();

  let targets = [];
  let cls = "dd-settle-in";

  if (nextMode === "quiz:scan") {
    cls = "dd-rise-in";
    const paper = stage.querySelector(".paper-scan");
    if (paper) {
      const f = paper.querySelector(".scan-filters");
      const c = paper.querySelector(".scan-count-bar");
      const qs = [...paper.querySelectorAll("#scanList > .scan-q")].slice(0, 7);
      targets = [f, c, ...qs].filter(Boolean);
    }
  } else if (nextMode === "quiz:cheatsheet") {
    cls = "dd-rise-in";
    const primary = stage.querySelector(".lp-gate-card, .lp-header-card, :scope > .cheat-box");
    const inner = primary ? [...primary.children].filter(el => el.nodeType === 1) : [];
    const siblings = [...stage.querySelectorAll(".lp-wrap > .lp-graph-card, .lp-wrap > .lp-roadmap-card, .lp-wrap > .lp-local-fallback")];
    targets = [...inner, ...siblings].slice(0, 9);
  } else if (nextMode === "vocab:list") {
    cls = "dd-rise-in";
    const tools = stage.querySelector(".list-tools");
    const items = [...stage.querySelectorAll(".list-wrap > .list-item")].slice(0, 8);
    targets = [tools, ...items].filter(Boolean);
  } else if (nextMode === "vocab:reading") {
    cls = "dd-rise-in";
    const direct = [...stage.children].filter(el => el.nodeType === 1);
    if (direct.length === 1 && direct[0].children.length > 1) {
      targets = [...direct[0].children].slice(0, 8);
    } else {
      targets = direct.slice(0, 8);
    }
  } else if (prevIsBrief && nextIsBrief) {
    cls = "dd-brief-swap";
    targets = [...stage.querySelectorAll(":scope > .db-card")].slice(0, 2);
  } else {
    cls = "dd-settle-in";
    targets = [...stage.querySelectorAll(":scope > .db-card, :scope > .card, :scope > .done-box, :scope > .prev-word-card, :scope > .dock")].slice(0, 5);
  }

  if (!targets.length) return;
  const stepMs = cls === "dd-rise-in" ? 36 : 40;
  targets.forEach((el, idx) => {
    el.style.setProperty("--dd-delay", Math.min(260, idx * stepMs) + "ms");
    el.classList.add(cls);
  });

  _stageAnimCleanTimer = setTimeout(clearClasses, 840);
}

function showSelectedDay(previousLeft = 0) {
  if (!dayDrawerOpen) return;
  const active = document.querySelector('#subToolbar .day-drawer .day-pill.active');
  if (!active) return;
  const row = active.parentElement;
  row.scrollLeft = previousLeft;
  if (active.offsetLeft < row.scrollLeft || active.offsetLeft + active.offsetWidth > row.scrollLeft + row.clientWidth) {
    row.scrollLeft = Math.max(0, active.offsetLeft - row.clientWidth / 3);
  }
}

// In desktop focus mode only the question card scrolls. Its sibling dock
// stays outside the clipped area, including during the focus transition.
let quizCardObserver = null;
function setupQuizScroll(stage, oldTop) {
  const card = stage.querySelector('.card');
  const explanation = card?.querySelector('.exp-box');
  const dock = stage.querySelector('.dock');
  if (!card || !dock) return;
  card.scrollTop = oldTop;
  if (!explanation) return;
  const jump = document.createElement('button');
  jump.type = 'button';
  jump.className = 'act-btn quiz-jump';
  const top = () => explanation.getBoundingClientRect().top - card.getBoundingClientRect().top + card.scrollTop;
  const atAnswer = () => card.scrollTop > 1 && card.scrollTop >= Math.min(top()-20, card.scrollHeight-card.clientHeight-2);
  const update = () => {
    const label=atAnswer() ? '↑ 回到题干' : '↓ 查看解析';
    if (jump.textContent !== label) jump.textContent = label;
  };
  const measure = () => {
    dock.classList.toggle('with-jump', card.scrollHeight > card.clientHeight + 2);
    update();
  };
  jump.onclick = () => {
    clearQuizCorrectAutoTimer();
    card.scrollTo({top:atAnswer()?0:Math.max(0,top()-12),
      behavior:state.animMaster===false || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  };
  card.addEventListener('scroll',update,{passive:true});
  dock.prepend(jump);
  if (typeof ResizeObserver !== 'undefined') {
    quizCardObserver = new ResizeObserver(measure);
    quizCardObserver.observe(card);
    quizCardObserver.observe(card.firstElementChild);
  }
  measure();
}

function renderVocabToolbar(data) {
  const previousLeft = document.querySelector('#subToolbar .day-drawer .scroll-row')?.scrollLeft || 0;
  const ui = state.vocabUI[state.subject];
  const prog = state.vocabProg[state.subject];
  const { tab, tabs, planMeta, filtered } = getVocabFiltered(data);
  const dayRec = tab.dayNum ? prog.plan.days[tab.locked ? tab.dayNum : prog.plan.lastActiveDay] : null;

  document.getElementById("progWrap").style.display = "block";
  const doneMap = Object.assign({}, dayRec ? {} : prog.dayDone[studyHistoryKey(ui, prog)] || {}, (dayRec && dayRec.newDone) || {}, (dayRec && dayRec.revDone) || {});
  const doneCnt = filtered.filter(x => doneMap[x.uid]).length;
  const wrongCnt = Object.keys(prog.wrong).length;
  document.getElementById("progLabel").textContent = `${data.name} · ${tab.title}`;
  document.getElementById("progNums").innerHTML = `已掌握 <b>${doneCnt}</b> / <b>${filtered.length}</b> · 错词 <b style="color:var(--red)">${wrongCnt}</b>`;
  if (typeof applyBottomProgressGlow === "function") {
    applyBottomProgressGlow(document.getElementById("progWrap"), document.getElementById("progBar"), filtered.length ? Math.round(doneCnt * 100 / filtered.length) : 0, true);
  }
  showPlanProgress(tab, planMeta);
  const toggleStCls = dayToggleClass(tab);
  const toggleExt = dayBadge(tab);
  const toggleDetail = tab.detailLabel || tab.sub;
  const rolloverBanner = (planMeta && planMeta.overdueCount > 0)
    ? `<div class="day-rollover-note"><span>⏳ 原计划 ${planMeta.baseDays} 天 · 前期未满额已顺延 +${planMeta.overdueCount} 天（橙虚线）</span></div>`
    : "";

  renderDesktopVocabChrome(data, { tab, tabs, planMeta, filtered, doneCnt, wrongCnt });
  document.getElementById("subToolbar").innerHTML = `
    <div class="control-row">
      <div class="mob-ctrl-top">
        <button class="day-toggle-btn ${toggleStCls} ${dayDrawerOpen ? 'open' : ''}" aria-expanded="${dayDrawerOpen}" onclick="toggleDayDrawer()">
          <span class="dt-label">${esc(tab.title)} · ${esc(toggleDetail)}${toggleExt}</span>
          <span class="arrow">▾</span>
        </button>
        ${!inStudyPlan(state.subject) ? '<button class="quick-plan-pill" onclick="quickJoinCurrentPlan()">＋ 加入计划</button>' : ''}
      </div>
      <div class="seg vocab-seg">
        <span class="mix-pair${ui.mode==='mix'?' both-on':''}">
          <button class="${ui.mode==='card'||ui.mode==='mix'?'active':''}" onclick="toggleVocabStudyMode('card')">刷卡</button>
          <button class="${ui.mode==='quiz'||ui.mode==='mix'?'active':''}" onclick="toggleVocabStudyMode('quiz')">四选一</button>
        </span>
        <button class="${ui.mode==='list'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;cardMode='hidden';state.vocabUI[state.subject].mode='list';saveState();renderCurrentSubject()">扫词表</button>
        <button data-mode="reading" class="${ui.mode==='reading'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;startGroupReadingExam(false)">阅读卷</button>
      </div>
    </div>
    ${dayDrawerOpen ? `
      <div class="day-drawer">
        ${rolloverBanner}
        <div class="scroll-row">
          ${tabs.map(t => {
            const pCls = (t.status && t.status !== "future" && t.status !== "neutral" && t.status !== "today") ? `day-status-${t.status}` : "";
            const pExt = dayBadge(t);
            return `<button class="day-pill ${pCls} ${t.id===ui.day?'active':''}" onclick="selectStudyDay('${t.id}')"><span class="day-pill-head">${esc(t.title)}${pExt}</span><small>${esc(t.sub)}</small></button>`;
          }).join("")}
        </div>
        ${tab.dayNum && !tab.isToday ? `<button class="today-link" onclick="selectStudyDay('d${planMeta.curDayNum}')">回到今天 · Day ${planMeta.displayDay} →</button>` : ''}
      </div>` : ""}`;

  showSelectedDay(previousLeft);
  return {ui, prog, tab, planMeta, filtered, doneMap, wrongCnt};
}

function renderVocabSubject(data) {
  const {ui, prog, tab, planMeta, filtered, doneMap, wrongCnt} = renderVocabToolbar(data);
  const st = document.getElementById("stage");
  applyMobileLayoutVars(st);
  if (typeof shouldRenderDailyBrief === "function" && shouldRenderDailyBrief(data)) {
    st.classList.remove("imm-desk-vocab-stage");
    st.innerHTML = renderDailyBriefCardHtml(data);
    if (typeof updateImmersiveBackdrop === "function") updateImmersiveBackdrop({ kind: "neutral", focused: true });
    return;
  }
  const effVocabMode = getEffectiveVocabStudyMode(ui);
  st.classList.toggle("imm-desk-vocab-stage", effVocabMode === "card" && (queue.length > 0 || historyCursor >= 0));
  if (ui.mode === "reading") {
    st.innerHTML = activeReadingPaper ? renderReadingExamHtml(activeReadingPaper) : readingEntryHtml();
    if (typeof updateImmersiveBackdrop === "function") updateImmersiveBackdrop({ kind: "neutral", focused: true });
    return;
  }
  if (ui.mode === "list") {
    if (typeof updateImmersiveBackdrop === "function") updateImmersiveBackdrop({ kind: "neutral", focused: true });
    const q = listSearch.trim().toLowerCase();
    const show = q ? filtered.filter(x => x.w.toLowerCase().includes(q) || x.m.toLowerCase().includes(q)) : filtered;
    const pageItems = show.slice(0, listLimit);
    const hasMore = show.length > listLimit;
    const buildListItemsHtml = () => (pageItems.length ? pageItems.map(x => {
      let stTag = "";
      if (tab.dayNum && !tab.isFinalReview) {
        if (doneMap[x.uid]) stTag = `<span class="li-status-tag done">已学</span>`;
        else if (tab.locked) stTag = `<span class="li-status-tag roll">已顺延</span>`;
        else if (x.kind === "rev") stTag = `<span class="li-status-tag rev">复习</span>`;
      }
      return `
      <div class="list-item ${state.listMasked?'li-masked':''}" onclick="this.classList.toggle('li-masked')">
        <div class="li-left">
          <div><span class="li-word">${esc(x.w)}</span><span class="pos-pill sm" style="margin-left:6px">${esc(formatPos(x))}</span>${stTag}<span class="li-meta">#${x.r} · ${esc(x.f)}</span></div>
          <div class="li-mean">${esc(x.m)}</div>
          ${x.ex ? `<div class="li-colloc" style="color:var(--text);opacity:.82">例：${esc(x.ex)} ${esc(x.ex_cn || "")}</div>` : ""}
          ${x.c ? `<div class="li-colloc">${esc(x.c)}</div>` : ""}
        </div>
        <div class="li-btns" onclick="event.stopPropagation()">
          <button class="mini-btn" onclick="speakWord('${esc(x.w).replace(/'/g,"\\'")}')">读</button>
          <button class="mini-btn ${prog.wrong[x.uid]?'starred':''}" onclick="toggleVocabStar('${x.uid}')">${prog.wrong[x.uid]?'已标错':'标错'}</button>
        </div>
      </div>`;
    }).join("") + (hasMore ? `
      <div style="padding:14px;text-align:center">
        <button class="pill-btn accent" style="padding:8px 18px;font-size:13px" onclick="listLimit+=200;renderCurrentSubject()">
          已显示 ${pageItems.length} / 共 ${show.length} 词 · 点击加载更多 (+200 词)
        </button>
      </div>` : (show.length > 50 ? `<div style="padding:12px;text-align:center;font-size:12px;color:var(--muted)">已全部显示 共 ${show.length} 词（${ui.sort==='desc'?'按真题词频严格降序（高→低）':(ui.sort==='rand'?'当前为随机乱序 · 与刷卡/四选一同步':'按真题词频严格升序（低→高）')}）</div>` : ""))
      : `<div style="padding:26px;text-align:center;color:var(--muted)">无匹配词条</div>`);

    const existingInput = st.querySelector(".search-in");
    const existingWrap = st.querySelector(".list-wrap");
    if (existingInput && existingWrap && document.activeElement === existingInput) {
      existingWrap.innerHTML = buildListItemsHtml();
      const cntEl = st.querySelector(".list-count-pill");
      if (cntEl) cntEl.textContent = `${show.length} 词`;
    } else {
      const sortMode = (ui.sort === "desc" || ui.sort === "rand") ? ui.sort : "asc";
      st.innerHTML = `
        <div class="list-tools">
          <input class="search-in" placeholder="搜索英文或中文（共 ${filtered.length} 词）..." value="${esc(listSearch)}" oninput="listSearch=this.value;listLimit=150;renderCurrentSubject()">
          <select class="list-sort-sel" id="selListSort" title="切换扫词表排序（降序/乱序同步至刷词）" onchange="changeVocabSort(this.value)">
            <option value="asc" ${sortMode==='asc'?'selected':''}>词频升序 ↑</option>
            <option value="desc" ${sortMode==='desc'?'selected':''}>词频降序 ↓</option>
            <option value="rand" ${sortMode==='rand'?'selected':''}>随机乱序 🔀</option>
          </select>
          ${sortMode === "rand" ? `<button class="pill-btn list-reshuffle-btn" onclick="changeVocabSort('rand')" title="重新生成一组随机顺序">换一组</button>` : ""}
          <span class="badge list-count-pill" style="white-space:nowrap">${show.length} 词</span>
          <button class="pill-btn" onclick="state.listMasked=!state.listMasked;saveState();renderCurrentSubject()">${state.listMasked?"显示全中文":"开启遮罩"}</button>
        </div>
        <div class="list-wrap">${buildListItemsHtml()}</div>`;
    }
    return;
  }

  if (tab.locked) {
    if (typeof updateImmersiveBackdrop === "function") updateImmersiveBackdrop({ kind: "neutral", focused: true });
    st.classList.remove("imm-desk-vocab-stage");
    st.innerHTML = archiveHtml(tab, planMeta, false);
    return;
  }

  if (!queue.length && historyCursor < 0) {
    if (typeof updateImmersiveBackdrop === "function") updateImmersiveBackdrop({ kind: "neutral", focused: true });
    const hasAnyStudied = Object.keys(prog.srs || {}).some(k => prog.srs[k]?.firstDay) || Object.keys(prog.mastered || {}).length > 0;
    const todayDayId = 'd' + (planMeta?.curDayNum || prog.plan?.lastActiveDay || 1);
    if (!filtered.length) {
      if (ui.day === 'wrong') {
        st.innerHTML = `<div class="done-box">
          <h2>${hasAnyStudied ? '当前没有待攻克的错词' : '错词本还是空的'}</h2>
          <p>${hasAnyStudied ? '你已经把本词库的错词全部消灭干净啦！继续推进今日新词吧。' : '你还没有开始背诵本词库，先去今日词表开刷，标为「不认识」的单词会自动收录到这里。'}</p>
          <button class="primary-btn" onclick="selectStudyDay('${todayDayId}')">前往今日 Day ${planMeta?.displayDay || 1} 开刷 →</button>
        </div>`;
        return;
      }
      if (ui.day === 'final') {
        st.innerHTML = `<div class="done-box">
          <h2>还没有可复习的已学词汇</h2>
          <p>你还没有刷过本词库的单词，先去今日词表背诵，学过的词与错词会自动汇总到「总复习」供集中回炉。</p>
          <button class="primary-btn" onclick="selectStudyDay('${todayDayId}')">前往今日 Day ${planMeta?.displayDay || 1} 开刷 →</button>
        </div>`;
        return;
      }
      st.innerHTML = `<div class="done-box">
        <h2>当前分组暂无单词</h2>
        <p>请切换到今日学习分组或全量词表开始背诵。</p>
        <button class="primary-btn" onclick="selectStudyDay('${todayDayId}')">前往今日 Day ${planMeta?.displayDay || 1} →</button>
      </div>`;
      return;
    }
    const allVocabFinished = inStudyPlan(state.subject) && studyIds(data).every(id => prog.srs?.[id]?.firstDay || prog.mastered?.[id]);
    st.innerHTML = `<div class="done-box">
      <h2>${ui.day==='wrong'?'错词本已清空！':(allVocabFinished ? '🎉 本词库全部单词已刷完！' : '本组词汇全部通关！')}</h2>
      ${tab.dayNum && !planMeta.strict ? '<button class="primary-btn" onclick="extendFreeQueue()">继续加练</button>' : ''}
      ${allVocabFinished ? '<button class="pill-btn leave-plan-btn" onclick="quickLeaveCurrentPlan()">退出学习计划</button>' : ''}
      <p>建议立刻来做一套「本组专属真题风阅读检验卷」（重点强化刚才标为<b>不认识</b>与<b>模糊</b>的词汇，含选词填空 + 仔细阅读）！</p>
      <div style="margin:12px 0 8px">
        <button class="primary-btn" style="padding:11px 18px;font-size:14.5px;background:#EA580C" onclick="startGroupReadingExam(true, true)">📝 开始本组真题风阅读检验卷 →</button>
      </div>
      <button class="primary-btn" onclick="rebuildCurrentQueue(true)">本组再刷一遍</button>
      ${vocabHistory.length ? `<button class="primary-btn" style="background:var(--primary-soft);color:var(--primary)" onclick="goHistoryBack()">← 回看上一词</button>` : ""}
      ${ui.day!=='wrong' && wrongCnt ? `<button class="primary-btn" style="background:var(--red);color:#fff" onclick="state.vocabUI[state.subject].day='wrong';saveState();rebuildCurrentQueue(false)">去清错词本 (${wrongCnt})</button>` : ""}
    </div>`;
    return;
  }

  const inHistory = (historyCursor >= 0 && vocabHistory[historyCursor]);
  const histRec = inHistory ? vocabHistory[historyCursor] : null;
  const item = inHistory ? histRec.item : queue[0];
  const posTag = formatPos(item);
  const stepsBack = inHistory ? (vocabHistory.length - historyCursor) : 0;
  const srsBadge = (!inHistory && typeof getVocabSrsBadgeInfo === "function")
    ? getVocabSrsBadgeInfo(state.subject, item.uid, item.kind, planMeta ? planMeta.curDayNum : 1)
    : null;
  const kindBadge = inHistory ? `<span class="badge rev">回看上 ${stepsBack} 词</span>`
                  : item.kind === "wrong" ? `<span class="badge wrong">错词回炉</span>`
                  : item.kind === "all" ? `<span class="badge ${srsBadge && srsBadge.cls === 'tag-srs' ? 'tag-srs' : 'new'}">${srsBadge && srsBadge.cls === 'tag-srs' ? esc(srsBadge.text) : '全量降序'}</span>`
                  : srsBadge ? `<span class="badge ${srsBadge.cls === 'tag-rev' ? 'rev' : (srsBadge.cls === 'tag-srs' ? 'tag-srs' : 'new')}">${esc(srsBadge.text)}</span>`
                  : item.kind === "rev" ? `<span class="badge rev">记忆复习</span>`
                  : item.kind === "new" ? `<span class="badge new">今日新词</span>`
                  : `<span class="badge rev">熟词僻义</span>`;
  const rankBadge = `<span class="badge">#${item.r} · ${esc(item.f)}</span>`;

  const prevCardHtml = lastVocabRecord ? (() => {
    const r = lastVocabRecord;
    const pItem = r.item;
    const tagTxt = r.level === "ok" ? "✓ 秒懂" : (r.level === "mid" ? "~ 模糊" : "✕ 不认识");
    const pPos = formatPos(pItem);
    const exLine = pItem.ex ? `${pItem.ex}（${pItem.ex_cn || ""}）` : (pItem.c || "");
    return `
      <div class="prev-word-card">
        <div class="pw-head">
          <div class="pw-left">
            <span class="pw-tag ${r.level}">${tagTxt}</span>
            <span class="pw-word">${esc(pItem.w)}</span>
            <span class="pos-pill sm">${esc(pPos)}</span>
          </div>
          <div class="pw-actions">
            <button class="pw-btn" onclick="speakWord('${esc(pItem.w).replace(/'/g,"\\'")}')">🔊</button>
            <button class="pw-btn undo" onclick="undoLastVocab()">↺ 撤回</button>
          </div>
        </div>
        <div class="pw-mean">${esc(pItem.m)}</div>
        ${exLine ? `<div class="pw-ex">${esc(exLine)}</div>` : ""}
      </div>`;
  })() : `<div class="prev-word-card empty">上一词释义将固定显示在这里 · 卡片右滑可回看并修改选项</div>`;

  if (effVocabMode === "card") {
    const exBlock = item.ex ? `
      <div class="example-box">
        <div class="ex-en">
          <span>${highlightWordInEx(item.ex, item.w)}</span>
          <button class="ex-speak" onclick="event.stopPropagation();speakWord('${esc(item.ex).replace(/'/g,"\\'")}')">读例句</button>
        </div>
        ${item.ex_cn ? `<div class="ex-cn">${esc(item.ex_cn)}</div>` : ""}
      </div>` : "";

    const dkNow = typeof getDeskKeybinds === "function" ? getDeskKeybinds() : { vocab: { no: "q", mid: "w", ok: "e", hint: "s", prev: "a", next: "d" } };
    const fkNow = typeof formatDeskKeyLabel === "function" ? formatDeskKeyLabel : (x => String(x || "").toUpperCase());
    const kvNow = dkNow.vocab;

    let bodyHtml = "";
    if (cardMode === "full") {
      bodyHtml = renderRichVocabFullBox(item, posTag, data);
    } else if (cardMode === "hint") {
      const hintBody = item.ex
        ? `<div class="example-box" style="margin-bottom:0">
            <div class="ex-en">
              <span>${highlightWordInEx(item.ex, item.w)}</span>
              <button class="ex-speak" onclick="event.stopPropagation();speakWord('${esc(item.ex).replace(/'/g,"\\'")}')">读例句</button>
            </div>
          </div>`
        : `<div class="hint-mask-line"><span class="pos-pill sm">${esc(posTag)}</span>${esc(buildMaskedHintMeaning(item.m))}</div>`;
      bodyHtml = `<div class="hint-box">
        <div class="hint-stage-head">
          <span class="hint-stage-tag">💡 语境提示（不剧透释义）</span>
          <span>结合语境回忆含义</span>
        </div>
        ${hintBody}
        <div class="hint-foot-row">
          ${item.c ? `<div class="colloc">${esc(item.c)}</div>` : `<div class="colloc">词性：${esc(posTag)}</div>`}
          <button type="button" class="hint-expand-full-btn" onclick="event.stopPropagation();expandVocabFullMeaning('touch')">展开完整释义 ↓${!ANDROID_MODE ? `<kbd class="hint-hold-kbd">长按 ${esc(fkNow(kvNow.hint))}</kbd>` : ""}</button>
        </div>
      </div>`;
    } else if (cardMode === "brief") {
      bodyHtml = `<div class="brief-box">
        <div class="brief-mean"><span class="pos-pill sm">${esc(posTag)}</span>${esc(item.m)}</div>
        <div class="brief-tip">${inHistory ? "单击卡片展开例句详情 · 点击下方按钮可修改选项" : ""}</div>
      </div>`;
    } else {
      bodyHtml = `<div class="reveal-hint">轻点卡片展开语境提示 · 点右下角按钮看完整释义${vocabHistory.length ? " · 右滑回看上一词" : ""}</div>`;
    }

    const chosenLv = inHistory ? histRec.level : "";
    const footHtml = inHistory
      ? `<div class="card-foot-bar">
          <span>正在回看 · 第 ${stepsBack} / ${vocabHistory.length} 词 · ${ANDROID_MODE ? "右滑更早 / 左滑较新" : `${esc(fkNow(kvNow.prev))} 更早 · ${esc(fkNow(kvNow.next))} 较新`}</span>
        </div>`
      : `<div class="card-foot-bar">
          <span>剩余待刷：${queue.length} 词${vocabHistory.length ? (ANDROID_MODE ? " · → 右滑回看上一词" : ` · ${esc(fkNow(kvNow.prev))} 回看上一词`) : ""}</span>
        </div>`;

    const enterCls = cardEnterAnim;
    cardEnterAnim = "";

    const prevRec = inHistory ? (historyCursor > 0 ? vocabHistory[historyCursor - 1] : null) : lastVocabRecord;
    const prevBlock = prevRec ? (() => {
      const r = prevRec, pItem = r.item;
      const tagTxt = r.level === "ok" ? "✓ 秒懂" : (r.level === "mid" ? "~ 模糊" : "✕ 不认识");
      const pPos = formatPos(pItem);
      const exLine = pItem.ex ? `${pItem.ex}（${pItem.ex_cn || ""}）` : (pItem.c || "");
      return `
        <div class="prev-word-card" id="prevCardDragEl">
          <span class="drag-badge">上一词区（可点击顶部互换）</span>
          <div class="pw-head">
            <div class="pw-left">
              <span class="pw-tag ${r.level}">${tagTxt}</span>
              <span class="pw-word">${esc(pItem.w)}</span>
              <span class="pos-pill sm">${esc(pPos)}</span>
            </div>
            <div class="pw-actions">
              <button class="pw-btn" onclick="speakWord('${esc(pItem.w).replace(/'/g,"\\'")}')">🔊</button>
              ${!inHistory ? '<button class="pw-btn undo" onclick="undoLastVocab()">↺ 撤回</button>' : ''}
            </div>
          </div>
          <div class="pw-mean">${esc(pItem.m)}</div>
          ${exLine ? `<div class="pw-ex">${esc(exLine)}</div>` : ""}
        </div>`;
    })() : `<div class="prev-word-card empty" id="prevCardDragEl"><span class="drag-badge">上一词区（可点击顶部互换）</span>${inHistory ? "已翻到最早刷过的一词 · 左滑返回较新词" : "上一词释义将固定显示在这里 · 卡片右滑可回看并修改选项"}</div>`;

    const isHoldOp = (typeof getKeyOpMode === "function" ? getKeyOpMode() : "hold") === "hold";
    const dockBlock = (waitingNext && !inHistory) ? `
      <div class="hold-next-wrap" id="dockDragEl">
        <div class="hold-status-row">
          <span class="hold-pill ${waitingNext.level}">${waitingNext.level === 'mid' ? '~ 已标模糊（9张后再测）' : '✕ 已标不认识（4张后回炉+进错词本）'}</span>
          <span>请先安心记牢释义与例句</span>
        </div>
        <button class="hold-next-btn" onclick="confirmWaitingNext()">
          记好了，继续下一词 →
          <small>${ANDROID_MODE && state.volKey ? (isHoldOp ? '短按音量下键直接切换下一个单词' : '单击音量下键直接切换下一个单词') : '按 空格 / Enter 或点击此按钮继续'}</small>
        </button>
      </div>` : `
      <div class="dock ${inHistory ? 'in-history' : ''}" id="dockDragEl">
        <span class="drag-badge">⠿ 上下拖动调整三键高度</span>
        <button class="act-btn btn-no ${chosenLv==='no'?'chosen':''}" onclick="markVocabCard('no')">${chosenLv==='no'?'✓ 不认识':'不认识'}<small>${chosenLv==='no'?'当前已选':(ANDROID_MODE?(isHoldOp?'常驻记忆 · 长按2阶':'常驻记忆 · 3击'):'4张后回炉')}</small></button>
        <button class="act-btn btn-mid ${chosenLv==='mid'?'chosen':''}" onclick="markVocabCard('mid')">${chosenLv==='mid'?'✓ 模糊':'模糊'}<small>${chosenLv==='mid'?'当前已选':(ANDROID_MODE?(isHoldOp?'常驻记忆 · 长按1阶':'常驻记忆 · 2击'):'9张后再测')}</small></button>
        <button class="act-btn btn-ok ${chosenLv==='ok'?'chosen':''}" onclick="markVocabCard('ok')">${chosenLv==='ok'?'✓ 秒懂':'秒懂'}<small>${chosenLv==='ok'?'当前已选':(ANDROID_MODE?(isHoldOp?'叮！过关 · 短按':'叮！过关 · 1击'):'叮！过关')}</small></button>
      </div>`;

    const backLatestHtml = inHistory ? `
      <button class="back-latest-btn" onclick="exitHistoryMode()">
        <span class="blb-main">${queue.length ? "⏭ 回到最新词" : "⏭ 返回通关总结页"}</span>
        <span class="blb-meta">${queue.length ? `距最新 ${stepsBack} 词` : `共 ${vocabHistory.length} 词`}<kbd class="kbd blb-kbd">G</kbd></span>
      </button>` : "";

    const volHintHtml = `<div class="vol-hint-bar">${ANDROID_MODE && state.volKey
      ? (isHoldOp
        ? "音量下：短按秒懂 · 长按模糊→不认识 ｜ 音量上：短按释义 · 长按上词（回看时长按下键前翻）"
        : "音量下：1秒懂 · 2模糊 · 3不认识 ｜ 音量上：1提示/再按释义 · 2上词 · 3下词")
      : `🎮 ${esc(fkNow(kvNow.no))}不认识 · ${esc(fkNow(kvNow.mid))}模糊 · ${esc(fkNow(kvNow.ok))}秒懂 ｜ ${esc(fkNow(kvNow.hint))}提示/释义 · ${esc(fkNow(kvNow.prev))}/${esc(fkNow(kvNow.next))}翻词 · R读词 · F例句 · Z撤回`}</div>`;

    const isInnerTextAnim = enterCls === "card-inner-in-right" || enterCls === "card-inner-in-left";
    const cardAnimCls = isInnerTextAnim ? "" : enterCls;
    const innerAnimCls = isInnerTextAnim ? enterCls : "";
    const isSplitOpen = isLandscapeSplitVocabEnv() && (cardMode === "hint" || cardMode === "full");

    const wrongExportHtml = (ui.day === "wrong" && !document.body.classList.contains("desk-zen") && typeof exportStudyNotebook === "function")
      ? `<div class="wrong-export-bar"><span>📒 当前生词 / 错词本（共 ${filtered.length} 词）</span><div class="wrong-export-acts"><button type="button" class="pill-btn" onclick="exportStudyNotebook('anki')">导出 Anki (.tsv)</button><button type="button" class="pill-btn" onclick="exportStudyNotebook('md')">导出 Markdown</button></div></div>`
      : "";

    st.innerHTML = `
      <div class="zen-top-spacer"></div>
      ${wrongExportHtml}
      <div class="card imm-vocab-card ${isSplitOpen ? 'vocab-split-active' : ''} ${inHistory ? 'history-card' : ''} ${cardAnimCls}" id="vocabCardEl" style="cursor:pointer" onclick="onVocabCardTap()">
        <div class="${innerAnimCls} vocab-card-shell">
          <div class="card-top">${kindBadge}${ui.mode === "mix" ? '<span class="mix-mode-pill">混合 · 刷卡</span>' : ''}<span class="imm-scene-tag" id="immSceneCaption">SCENE</span>${rankBadge}</div>
          <div class="vocab-card-body">
            <div class="vocab-split-left">
              <div class="word-area">
                <div class="word-text">${esc(item.w)}</div>
                <div class="word-sub"><span class="pos-pill">${esc(posTag)}</span>${item.ph ? `<span class="word-phonetic">/${esc(item.ph)}/</span>` : ""}<button class="speak-btn" onclick="event.stopPropagation();speakWord('${esc(item.w).replace(/'/g,"\\'")}')">朗读发音</button></div>
              </div>
              ${!isSplitOpen ? bodyHtml : ''}
            </div>
            ${isSplitOpen ? `<div class="vocab-split-right" onclick="event.stopPropagation()"><div class="vocab-split-right-inner">${bodyHtml}</div></div>` : ''}
          </div>
        </div>
        ${footHtml}
      </div>
      <div class="dock-spacer-top"></div>
      ${dockBlock}
      <div class="below-dock-slot">${inHistory ? backLatestHtml : volHintHtml}</div>
      <div class="dock-spacer-bot"></div>
      ${prevBlock}`;
    bindCardSwipe(document.getElementById("vocabCardEl"));
    if (layoutEditMode) bindLayoutDrag();
    if (deskLayoutEditMode) mountDeskZenEditOverlay();
    if (typeof updateImmersiveBackdrop === "function") {
      const curSubj = getAllSubjects().find(s => s.id === state.subject);
      updateImmersiveBackdrop({
        kind: "vocab",
        item,
        queue,
        isCustom: !!(curSubj && curSubj.isCustom),
        focused: cardMode !== "hidden" || !!waitingNext,
      });
    }
  } else {
    if (typeof updateImmersiveBackdrop === "function") {
      const curSubj = getAllSubjects().find(s => s.id === state.subject);
      updateImmersiveBackdrop({ kind: "vocab", item, queue, isCustom: !!(curSubj && curSubj.isCustom), focused: true });
    }
    const L = ["A", "B", "C", "D", "E", "F"];
    const vocabQKey = "v:" + state.subject + ":" + (item.uid || item.w || "");
    const vocabOptItems = quizOptions.map((o, i) => ({
      idx: i,
      key: L[i] || String(i + 1),
      cls: "q-opt",
      onclick: `chooseVocabQuiz(${i})`,
      innerHtml: `<b>${L[i] || (i + 1)}.</b> ${esc(o.m)}`,
    }));
    const vocabOptsHtml = typeof renderSplitChoiceOptsHtml === "function"
      ? renderSplitChoiceOptsHtml(vocabOptItems, vocabQKey, !!quizAnswered)
      : `<div class="quiz-opts">${vocabOptItems.map(it => `<button class="q-opt" onclick="${it.onclick}">${it.innerHtml}</button>`).join("")}</div>`;
    st.innerHTML = `
      <div class="card">
        <div>
          <div class="card-top">${kindBadge}${ui.mode === "mix" ? '<span class="mix-mode-pill">混合 · 四选一</span>' : ''}${rankBadge}</div>
          <div class="word-area" style="padding:10px 4px 4px">
            <div class="word-text" style="font-size:30px">${esc(item.w)}</div>
            <div class="word-sub"><span class="pos-pill">${esc(posTag)}</span>${item.ph ? `<span class="word-phonetic">/${esc(item.ph)}/</span>` : ""}<button class="speak-btn" onclick="speakWord('${esc(item.w).replace(/'/g,"\\'")}')">朗读发音</button></div>
          </div>
          ${vocabOptsHtml}
          <div id="quizFeedback" style="display:none"></div>
        </div>
        <div style="text-align:center;font-size:11.5px;color:var(--muted);margin-top:8px">剩余待测：${queue.length} 词</div>
      </div>
      ${prevCardHtml}`;
  }
}

function toggleVocabStar(uid) {
  const prog = state.vocabProg[state.subject];
  if (prog.wrong[uid]) delete prog.wrong[uid]; else prog.wrong[uid] = 1;
  playSfx("flip"); saveState(); renderCurrentSubject();
}

function renderQuizSubject(data, pickedKey) {
  const ui = state.quizUI[state.subject];
  const prog = (typeof ensureQuizSrsState === "function") ? ensureQuizSrsState(state.subject) : state.quizProg[state.subject];
  const setNames = Array.from(new Set(data.questions.map(q => q.set)));
  const wrongCnt = Object.keys(prog.wrong).length;
  const filtered = getQuizFiltered(data);
  const doneCnt = filtered.filter(q => prog.done[q.id]).length;
  const typeCounts = {};
  data.questions.forEach(q => { typeCounts[q.qtype] = (typeCounts[q.qtype] || 0) + 1; });
  renderDesktopQuizChrome(data, { setNames, wrongCnt, filtered, doneCnt, typeCounts });

  const mobViewNames = { plan: '刷题模式', scan: '扫卷模式', exam: '练习卷', wrong: '错题本', cheatsheet: data.isBook ? '目录与自测' : '学习路径' };
  document.getElementById("subToolbar").innerHTML = `
    <div class="control-row">
      ${(ui.view === 'plan' || !inStudyPlan(state.subject)) ? `<div class="mob-ctrl-top">
        ${ui.view === 'plan' ? quizDayToggleHtml(data) : `<span class="mob-subj-pill">${esc(data.name)} · ${mobViewNames[ui.view] || '学习'}</span>`}
        ${!inStudyPlan(state.subject) ? '<button class="quick-plan-pill" onclick="quickJoinCurrentPlan()">＋ 加入计划</button>' : ''}
      </div>` : ''}
      <div class="quiz-seg-split mob-quiz-split quiz-view-tabs">
        <div class="seg">
          <button class="${ui.view==='plan'?'active':''}" onclick="setQuizView('plan')">刷题模式</button>
          <button class="${ui.view==='scan'?'active':''}" onclick="setQuizView('scan')">扫卷模式</button>
        </div>
        <div class="seg">
          <button class="${ui.view==='exam'?'active':''}" onclick="setQuizView('exam')">练习卷</button>
          <button class="${ui.view==='wrong'?'active':''}" onclick="setQuizView('wrong')">错题本 (${wrongCnt})</button>
          <button class="${ui.view==='cheatsheet'?'active':''}" onclick="setQuizView('cheatsheet')">${data.isBook?'目录与自测':'学习路径'}</button>
        </div>
      </div>
      ${ui.view === 'practice' ? `
        <select class="pill-btn" onchange="setQuizSetFilter(this.value)">
          <option value="all" ${ui.setFilter==='all'?'selected':''}>全部 ${setNames.length} 套卷</option>
          ${setNames.map(sn => `<option value="${esc(sn)}" ${ui.setFilter===sn?'selected':''}>${esc(sn)}</option>`).join("")}
        </select>` : ""}
    </div>
    ${ui.view === 'plan' ? quizDayDrawerHtml(data) : ''}
    ${ui.view === 'practice' ? `
      <div class="type-toggles">
        <span class="lbl">题型开关：</span>
        ${data.qtypes.map(t => `<span class="chk-chip ${ui.types[t.id]?'on':''}" onclick="toggleQuizType('${t.id}')">${ui.types[t.id]?"✓":"+"} ${esc(t.label)} (${typeCounts[t.id]||0})</span>`).join("")}
      </div>` : ""}`;

  const st = document.getElementById("stage");
  st.classList.remove("imm-desk-vocab-stage");
  const isScanInkActive = Boolean(window.scanInk?.active && window.scanInk.subject === state.subject);
  if (ui.view === 'scan' && !isScanInkActive) {
    showScannedPaper(data,ui);
    return;
  }
  if (ui.view === 'exam') {
    document.getElementById("progWrap").style.display = "none";
    st.innerHTML = typeof renderPracticeExamHtml === "function"
      ? renderPracticeExamHtml(state.subject, data, prog)
      : '<div class="done-box"><h2>练习卷模块加载中…</h2></div>';
    renderKatexIn(st);
    if (typeof updateImmersiveBackdrop === "function") updateImmersiveBackdrop({ kind: "quiz", subject: state.subject, q: null, focused: true });
    return;
  }
  if (ui.view === "cheatsheet") {
    document.getElementById("progWrap").style.display = "none";
    st.innerHTML = data.isBook ? courseOverview(data,prog) : renderLearningPathView(data, prog);
    renderKatexIn(st);
    if (!data.isBook && typeof centerActiveLearningGraphNode === "function") {
      requestAnimationFrame(() => centerActiveLearningGraphNode(false));
    }
    if (typeof updateImmersiveBackdrop === "function") updateImmersiveBackdrop({ kind: "quiz", subject: state.subject, q: null, focused: true });
    return;
  }

  document.getElementById("progWrap").style.display = isScanInkActive ? "none" : "block";
  document.getElementById("progLabel").textContent = `${data.name} · ${(ui.view === 'wrong' ? '错题本' : '已选题型')}`;
  document.getElementById("progNums").innerHTML = `已过关 <b>${doneCnt}</b> / <b>${filtered.length}</b> · 错题 <b style="color:var(--red)">${wrongCnt}</b>`;
  if (typeof applyBottomProgressGlow === "function") {
    applyBottomProgressGlow(document.getElementById("progWrap"), document.getElementById("progBar"), filtered.length ? Math.round(doneCnt * 100 / filtered.length) : 0, inStudyPlan(state.subject));
  }
  showPlanProgress(null);
  if (ui.view === 'plan') {
    const { tab, planMeta } = quizStudyContext(data), m = tab.progress;
    showPlanProgress(tab, planMeta);
    renderDesktopStatsCard(m.totalDone, m.totalTarget, wrongCnt, quizTrail.live?.queue.length ?? queue.length, planTitle(tab, planMeta), m);
  }
  if (!isScanInkActive && typeof shouldRenderDailyBrief === "function" && shouldRenderDailyBrief(data)) {
    st.innerHTML = renderDailyBriefCardHtml(data);
    if (typeof updateImmersiveBackdrop === "function") updateImmersiveBackdrop({ kind: "neutral", focused: true });
    return;
  }
  if (ui.view === 'plan') {
    const { tab, planMeta } = quizStudyContext(data);
    if (tab.locked) { st.innerHTML = archiveHtml(tab, planMeta, true); return; }
    if (!queue.length) {
      const allQuizDone = inStudyPlan(state.subject) && data.questions.every(q => prog.done?.[q.id] || prog.srs?.[String(q.id)]?.firstDay);
      st.innerHTML = `<div class="done-box"><h2>${allQuizDone ? '🎉 本题库全部题目已刷完！' : '本组练习完成'}</h2>
        ${data.isBook?'<button class="primary-btn" onclick="startBookCheck()">已学自测</button>':''}
        ${!planMeta.strict ? '<button class="primary-btn" onclick="extendFreeQueue()">继续加练</button>' : ''}
        ${allQuizDone ? '<button class="pill-btn leave-plan-btn" onclick="quickLeaveCurrentPlan()">退出学习计划</button>' : ''}
        <button class="pill-btn" onclick="openRecords()">查看战绩</button></div>`;
      return;
    }
  }
  if (!filtered.length) {
    st.innerHTML = `<div class="done-box"><h2>${ui.view==='wrong'?'还没有错题':'请至少勾选一种题型'}</h2>
      <p>${ui.view==='wrong'?'错过一次就会保留，重做答对后仍可回看。':'在题型开关中选择想练的题型。'}</p></div>`;
    return;
  }
  if (!queue.length) {
    const allQuizDone = inStudyPlan(state.subject) && data.questions.every(q => prog.done?.[q.id] || prog.srs?.[String(q.id)]?.firstDay);
    st.innerHTML = `<div class="done-box">
      <h2>${allQuizDone ? '🎉 本题库全部题目已刷完通关！' : '所选题型已全部刷完通关！'}</h2>
      ${data.isBook?'<button class="primary-btn" onclick="startBookCheck()">已学自测</button>':''}
      <p>${ui.view==='wrong'?'错题会永久保留在本库，随时可以再练。':'完成本组后，可更换章节或再练一轮。'}</p>
      <button class="primary-btn" onclick="rebuildCurrentQueue(true)">再刷一遍</button>
      ${allQuizDone ? '<button class="pill-btn leave-plan-btn" onclick="quickLeaveCurrentPlan()">退出学习计划</button>' : ''}
      ${wrongCnt ? `<button class="primary-btn" style="background:var(--red);color:#fff" onclick="setQuizView('wrong')">去攻克错题本 (${wrongCnt})</button>` : ""}
    </div>`;
    return;
  }

  const q = queue[0];
  if (q.qtype === "card") {
    st.innerHTML = renderStudyFlashcard(q, prog);
    renderKatexIn(st);
    if (typeof activateQuestionVisual === "function") activateQuestionVisual(st);
    if (typeof updateImmersiveBackdrop === "function") updateImmersiveBackdrop({ kind:"quiz", subject:state.subject, q, focused:true });
    return;
  }
  const qtObj = data.qtypes.find(x => x.id === q.qtype) || { label: q.qtype };
  const isObj = (q.qtype === "choice" || q.qtype === "single" || q.qtype === "multi");
  const isFill = (q.qtype === "fill");
  const isMulti = (q.qtype === "multi");
  const isWrongNow = quizAnswered && pickedKey && (pickedKey !== q.answer);

  let stemHtml = renderMd(q.stem);
  if (isFill) {
    const trimmedDraft = (fillDraft || "").trim();
    const slotHtml = `<span class="fill-blank-slot${trimmedDraft ? "" : " empty"}" onclick="focusFillInput()" title="点击填写答案">${esc(trimmedDraft || "点击填写答案")}</span>`;
    stemHtml = stemHtml.replace(/_{3,}/g, slotHtml);
  }

  let fillBoxHtml = "";
  let fillCompareHtml = "";
  if (isFill) {
    if (!revealed) {
      fillBoxHtml = `<div class="fill-input-box">
        <input type="text" id="fillAnswerInput" class="fill-input" value="${esc(fillDraft)}" placeholder="点击上方横线或在此输入答案（回车核对）" oninput="onFillDraftInput(this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();submitFillAnswer();}">
        <button type="button" class="fill-check-btn" onclick="submitFillAnswer()">核对答案</button>
      </div>`;
    } else if ((fillDraft || "").trim()) {
      const matched = isFillAnswerMatch(fillDraft, q.answer);
      fillCompareHtml = `<div class="fill-user-compare ${matched ? "match" : "diff"}">
        <span>你的作答：<b>${esc(fillDraft.trim())}</b></span>
        <span class="fill-user-tag">${matched ? "✓ 与标准答案一致" : "请对照下方标准答案自判"}</span>
      </div>`;
    }
  }

  let optsHtml = "";
  if (isObj && q.options) {
    const optKeys = Object.keys(q.options).filter(k => /^[A-Z]$/.test(k) && q.options[k]);
    const quizQKey = "q:" + state.subject + ":" + q.id;
    const optItems = optKeys.map((k, idx) => {
      let cls = "q-opt";
      if (quizAnswered) {
        const inAns = q.answer.includes(k), inPick = pickedKey && pickedKey.includes(k);
        if (inAns) cls += " correct"; else if (inPick && !inAns) cls += " wrong";
      } else if (multiSelected.has(k)) cls += " selected";
      return {
        idx,
        key: k,
        cls,
        onclick: `selectQuizOption('${k}')`,
        innerHtml: `<b>${k}.</b> ${renderMd(q.options[k]).replace(/^<p[^>]*>|<\/p>$/g, "")}`,
      };
    });
    optsHtml = typeof renderSplitChoiceOptsHtml === "function"
      ? renderSplitChoiceOptsHtml(optItems, quizQKey, !!quizAnswered)
      : `<div class="quiz-opts">${optItems.map(it => `<button class="${it.cls}" data-key="${it.key}" onclick="${it.onclick}">${it.innerHtml}</button>`).join("")}</div>`;
    if (isMulti && !quizAnswered) optsHtml += `<button class="primary-btn" style="width:100%;margin:4px 0 8px" onclick="submitMultiChoice()">提交多选答案</button>`;
  }

  const qFigsHtml = (q.figures_q && q.figures_q.length) ? `<div class="q-figs">${q.figures_q.map(p => `<img src="${esc(p)}" alt="题图">`).join("")}</div>` : "";
  const aFigsHtml = (q.figures_a && q.figures_a.length) ? `<div class="q-figs">${q.figures_a.map(p => `<img src="${esc(p)}" alt="答案配图">`).join("")}</div>` : "";
  const graphBtnHtml = (typeof lessonGraphButton === "function") ? lessonGraphButton(q) : "";
  const hasHintBlock = Boolean(q.hint || graphBtnHtml);

  const scanInkTopHtml = isScanInkActive ? `
          <span class="badge scan-ink-badge">✍️ 扫卷手写 · ${window.scanInk.index + 1} / ${window.scanInk.items.length}</span>
          <span class="badge ${q.is_plot?'rev':'new'}">${esc(importTypes[q.kind] || qtObj.label)}</span>
          <span class="badge quiz-set-badge">${esc(q.set)} · 第 ${q.qnum} 题</span>` : `
          <span class="badge ${q.is_plot?'rev':'new'}">${esc(importTypes[q.kind] || qtObj.label)}</span>
          <span class="badge quiz-set-badge">${esc(q.set)} · 第 ${q.qnum} 题</span>
          <span class="badge quiz-rem-badge">剩余 ${quizTrail.live?.queue.length ?? queue.length} 题</span>`;

  const quizWrongExportHtml = (ui.view === "wrong" && !isScanInkActive && typeof exportStudyNotebook === "function")
    ? `<div class="wrong-export-bar"><span>📒 当前错题本（共 ${filtered.length} 题）</span><div class="wrong-export-acts"><button type="button" class="pill-btn" onclick="exportStudyNotebook('anki')">导出 Anki (.tsv)</button><button type="button" class="pill-btn" onclick="exportStudyNotebook('md')">导出 Markdown</button></div></div>`
    : "";

  st.innerHTML = `
    <div class="quiz-v-spacer top" aria-hidden="true"></div>
    ${quizWrongExportHtml}
    <div class="card">
      <div>
        <div class="card-top quiz-card-top">
          ${scanInkTopHtml}
        </div>
        <div class="q-stem">${stemHtml}</div>
        ${qFigsHtml}
        ${solutionPanel(q, prog)}
        ${hasHintBlock ? `
          <button class="hint-toggle" onclick="hintOpen=!hintOpen;playSfx('flip');renderCurrentSubject(${pickedKey ? `'${pickedKey}'` : ""})">
            ${hintOpen ? "▼ 收起零基础公式与解题提示" : "▶ 点击展开本题关键公式与零基础提示（不剧透答案）"}
          </button>
          ${hintOpen ? `<div class="hint-box">${q.hint ? renderMd(q.hint) : ""}${graphBtnHtml ? `<div class="hint-graph-slot">${graphBtnHtml}</div>` : ""}</div>` : ""}` : ""}
        ${optsHtml}
        ${isObj && quizAnswered && !revealed ? `
          <button type="button" class="hint-toggle exp-reopen-btn" onclick="revealed=true;playSfx('flip');renderCurrentSubject(${pickedKey ? `'${pickedKey}'` : ""})">▶ 重新展开标准答案与解析</button>` : ""}
        ${revealed ? `
          <div class="exp-box">
            ${fillCompareHtml}
            <div class="exp-head-row">
              <h4>${isObj ? (isWrongNow ? `答错了（你选 ${esc(pickedKey)}，正确答案：${esc(q.answer)} · 已进错题本）` : `叮！回答正确（标准答案：${esc(q.answer)}）`) : (q.answer ? `标准答案：${renderMd(q.answer).replace(/^<p[^>]*>|<\/p>$/g, "")}` : "标准答案与极致详尽解析")}</h4>
              <button type="button" class="exp-close-btn" onclick="collapseQuizAnswer()" title="收起答案与解析" aria-label="收起答案与解析">收起 ✕</button>
            </div>
            ${aFigsHtml}
            <div>${renderMd(q.explanation)}</div>
            ${typeof questionVisualHtml === "function" ? questionVisualHtml(q, state.subject) : ""}
          </div>` : ""}
        ${isScanInkActive ? `<div class="scan-ink-swipe-tip">↑ 上滑切下一题 · ↓ 下滑回上一题 · 写完选答即自动识别考点涨 XP</div>` : ""}
      </div>
    </div>
    ${fillBoxHtml}
    <div class="dock ${isObj ? '' : 'two'}">
      ${isObj ? (quizAnswered ? `
        <button class="act-btn btn-full" onclick="nextAfterObjective(${isWrongNow ? 'true' : 'false'})">
          ${isScanInkActive ? (isWrongNow ? "看懂解析了 → 下一题" : "下一题 →") : (isWrongNow ? "看懂解析了，4题后回炉重测 →" : "下一题 →")}
        </button>` : `<button class="act-btn btn-full" style="background:var(--border);color:var(--muted)" disabled>${isScanInkActive ? "在草稿区演算后点击上方选项作答" : "请先点击上方选项作答"}</button>`)
      : (revealed ? `
        <button class="act-btn btn-no" onclick="markSubjectiveQ(false)">没掌握 / 记不清<small>${isScanInkActive ? "进错题本 → 下一题" : "进错题本，3题后回炉"}</small></button>
        <button class="act-btn btn-ok" onclick="markSubjectiveQ(true)">思路与答案已掌握<small>叮！标记过关 → 下一题</small></button>`
      : `<button class="act-btn btn-full" onclick="revealed=true;playSfx('flip');renderCurrentSubject();if(window.scanInk?.active&&typeof setScanInkReviewExpand==='function')requestAnimationFrame(()=>setScanInkReviewExpand(true,true))">查看标准答案与零跳步详尽解析</button>`)}
    </div>
    <div class="quiz-v-spacer bot" aria-hidden="true"></div>`;
  renderKatexIn(st);
  if (typeof activateQuestionVisual === "function") activateQuestionVisual(st);
  if (typeof updateImmersiveBackdrop === "function") {
    updateImmersiveBackdrop({ kind: "quiz", subject: state.subject, q, focused: true });
  }
}

/* ==================== SETTINGS & GLOBAL ACTIONS ==================== */
window.__closeAnyModal = function () {
  if (typeof isMpencilWheelOpen === "function" && isMpencilWheelOpen()) { closeMpencilWheel(); return true; }
  if (pendingInkPrompt) { closeInkPrompt(); return true; }
  if (document.getElementById("aiModal").classList.contains("open")) { closeAISetup(); return true; }
  const lab = document.getElementById('curveLab');
  if (lab.classList.contains('open')) { lab.dismiss(); return true; }
  if (currentCheck) { closeBookCheck(); return true; }
  if (document.body.classList.contains("ink-work")) { closeHandwriting(); return true; }
  if (document.body.classList.contains("pe-fs") && typeof exitPracticeExamFullscreen === "function") { exitPracticeExamFullscreen(); return true; }
  if (document.getElementById("materialModal").classList.contains("open")) { closeMaterialImport(); return true; }
  if (document.getElementById("examModal").classList.contains("open")) { closeExamEditor(); return true; }
  if (typeof obActive !== "undefined" && obActive) { finishOnboardingGuide(); return true; }
  if (layoutEditMode) { finishLayoutEdit(); return true; }
  const openModals = document.querySelectorAll(".modal-bg.open");
  if (openModals.length > 0) { openModals.forEach(m => m.classList.remove("open")); return true; }
  if (document.body.classList.contains("desk-zen")) { exitDesktopZen(); return true; }
  return false;
};

function toggleTheme() { state.dark = !state.dark; applyVisualPrefs(); saveState(); }
function changeUiStyle(style) {
  const prev = state.uiStyle;
  state.uiStyle = (style === "immersive") ? "immersive" : "card";
  applyVisualPrefs();
  saveState();
  renderCurrentSubject();
  if (state.uiStyle === "immersive" && prev !== "immersive" && typeof promptVisualPackIfNeeded === "function") {
    closeSettings();
    promptVisualPackIfNeeded();
  } else {
    showKeyToast(state.uiStyle === "immersive" ? "已开启电影级沉浸视觉模式" : "已切回经典极简卡片风", "ok");
  }
}
function toggleOnlineCustomBg() {
  state.onlineCustomBg = (state.onlineCustomBg === false);
  applyVisualPrefs();
  saveState();
  showKeyToast(state.onlineCustomBg ? "自定义词库未命中时将自动联网补图" : "已关闭自定义词库联网补图（纯离线）", "");
}
function clearZenStageInline() {
  cleanupPptGhost();
  const st = document.getElementById("stage");
  if (st) {
    st.style.transition = "";
    st.style.transform = "";
    st.style.left = "";
    st.style.top = "";
    st.style.width = "";
    st.style.height = "";
    st.style.clipPath = "";
    const c = st.querySelector(":scope > .card");
    if (c) { c.style.paddingRight = ""; c.style.transition = ""; }
  }
  document.body.classList.remove("desk-zen-pre", "desk-zen-animating", "desk-zen-exiting", "desk-zen-exiting-start", "no-zen-trans");
}

function getMobileZenBars() {
  return [
    document.querySelector(".header.mobile-only"),
    document.getElementById("subToolbar"),
    document.getElementById("progWrap"),
    document.querySelector(".bottom-carousel-wrap"),
  ].filter(Boolean);
}

function clearMobileZenBarInline() {
  getMobileZenBars().forEach(el => {
    el.style.maxHeight = "";
    el.style.transition = "";
  });
}

function triggerDesktopZenIfEnabled() {
  if (document.body.classList.contains("ink-work")) return;
  if (state.autoFocusMode === false) return;
  if (layoutEditMode || deskLayoutEditMode) return;
  if (typeof obActive !== "undefined" && obActive) return;
  if (typeof applyDesktopZenLayoutVars === "function") applyDesktopZenLayoutVars();
  if (document.body.classList.contains("desk-zen")) return;
  finishInkMotion();

  if (!isZenMorphAnimEnabled()) {
    document.body.classList.add("desk-zen");
    return;
  }

  if (window.innerWidth < 960) {
    const mySeq = ++zenAnimSeq;
    clearTimeout(zenAnimTimer);
    const bars = getMobileZenBars();
    bars.forEach(el => {
      el.style.transition = "none";
      el.style.maxHeight = el.scrollHeight + "px";
    });
    document.body.classList.add("desk-zen", "desk-zen-pre");
    requestAnimationFrame(() => {
      if (mySeq !== zenAnimSeq) return;
      bars.forEach(el => { void el.offsetHeight; el.style.transition = ""; });
      requestAnimationFrame(() => {
        if (mySeq !== zenAnimSeq) return;
        document.body.classList.remove("desk-zen-pre");
        zenAnimTimer = setTimeout(() => {
          if (mySeq !== zenAnimSeq) return;
          clearMobileZenBarInline();
        }, 420);
      });
    });
    return;
  }

  // Desktop (>= 960px): Distortion-free FLIP Geometry Morph + zero-reflow GPU rail slide!
  const st = document.getElementById("stage");
  if (!st) {
    document.body.classList.add("desk-zen");
    return;
  }
  const mySeq = ++zenAnimSeq;
  clearTimeout(zenAnimTimer);
  const first = st.getBoundingClientRect();
  clearZenStageInline();

  // Frame 1: pin fixed stage at exact pre-Zen rect while rails & typography remain at normal size
  document.body.classList.add("desk-zen", "desk-zen-pre", "desk-zen-animating");
  st.style.transition = "none";
  st.style.left = first.left + "px";
  st.style.top = first.top + "px";
  st.style.width = first.width + "px";
  st.style.height = first.height + "px";

  // Frame 2: release inline box & pre-class together for synchronized 420ms morph (zero grid reflow!)
  requestAnimationFrame(() => {
    if (mySeq !== zenAnimSeq) return;
    void st.offsetWidth;
    requestAnimationFrame(() => {
      if (mySeq !== zenAnimSeq) return;
      st.style.transition = "";
      st.style.left = "";
      st.style.top = "";
      st.style.width = "";
      st.style.height = "";
      document.body.classList.remove("desk-zen-pre");
      zenAnimTimer = setTimeout(() => {
        if (mySeq !== zenAnimSeq) return;
        document.body.classList.remove("desk-zen-animating");
      }, 450);
    });
  });
}

function exitDesktopZen() {
  finishInkMotion();
  clearQuizTransitions();
  cleanupPptGhost();
  if (deskLayoutEditMode) finishDeskLayoutEdit();
  if (!document.body.classList.contains("desk-zen")) return;

  if (!isZenMorphAnimEnabled()) {
    clearZenStageInline();
    clearMobileZenBarInline();
    document.body.classList.remove("desk-zen");
    return;
  }

  if (window.innerWidth < 960) {
    const mySeq = ++zenAnimSeq;
    clearTimeout(zenAnimTimer);
    const bars = getMobileZenBars();
    // Synchronously measure each bar's exact natural height without flashing, then smoothly expand 0 -> exact px!
    document.body.classList.add("no-zen-trans");
    document.body.classList.remove("desk-zen", "desk-zen-pre");
    const heights = bars.map(el => {
      el.style.maxHeight = "none";
      const h = el.scrollHeight;
      el.style.maxHeight = "0px";
      return h;
    });
    document.body.classList.add("desk-zen");
    bars.forEach(el => { void el.offsetHeight; });
    document.body.classList.remove("no-zen-trans");
    requestAnimationFrame(() => {
      if (mySeq !== zenAnimSeq) return;
      document.body.classList.remove("desk-zen", "desk-zen-pre");
      bars.forEach((el, idx) => { el.style.maxHeight = heights[idx] + "px"; });
      zenAnimTimer = setTimeout(() => {
        if (mySeq !== zenAnimSeq) return;
        clearMobileZenBarInline();
      }, 420);
    });
    return;
  }

  const st = document.getElementById("stage");
  if (!st) {
    clearZenStageInline();
    document.body.classList.remove("desk-zen");
    return;
  }
  const mySeq = ++zenAnimSeq;
  clearTimeout(zenAnimTimer);

  // 1) Measure exact live Zen rect, scrollbar width & preserve inner card scroll offset if user scrolled answer
  const stageScroll = st.parentElement;
  const cardEl = st.querySelector(":scope > .card");
  const savedCardScroll = (cardEl && cardEl.scrollTop > 0) ? Math.round(cardEl.scrollTop) : 0;
  const cardSbW = cardEl ? Math.max(0, cardEl.offsetWidth - cardEl.clientWidth - 2) : 0;
  const cardZenPadR = (cardEl && cardSbW > 0) ? (parseFloat(getComputedStyle(cardEl).paddingRight) || 0) : 0;
  const fromRect = st.getBoundingClientRect();

  // 2) Synchronously measure exact normal-flow resting rect without painting a flash
  document.body.classList.add("no-zen-trans");
  document.body.classList.remove("desk-zen", "desk-zen-pre", "desk-zen-animating", "desk-zen-exiting", "desk-zen-exiting-start");
  st.style.transition = "";
  st.style.transform = "";
  st.style.left = "";
  st.style.top = "";
  st.style.width = "";
  st.style.height = "";
  st.style.clipPath = "";
  if (cardEl) { cardEl.style.paddingRight = ""; cardEl.style.transition = ""; }
  if (stageScroll) stageScroll.scrollTop = savedCardScroll;
  const toRect = st.getBoundingClientRect();
  const clipTopBoundary = stageScroll ? stageScroll.getBoundingClientRect().top : 58;

  // 3) Re-pin at fromRect with collapsed rails & Zen typography before first paint
  document.body.classList.add("desk-zen-exiting", "desk-zen-exiting-start");
  st.style.transition = "none";
  if (cardEl && cardSbW > 0) {
    cardEl.style.transition = "none";
    cardEl.style.paddingRight = (cardZenPadR + cardSbW) + "px";
  }
  if (savedCardScroll > 0 && cardEl) {
    cardEl.scrollTop = 0;
    st.style.left = fromRect.left + "px";
    st.style.top = (fromRect.top - savedCardScroll) + "px";
    st.style.width = fromRect.width + "px";
    st.style.height = (fromRect.height + savedCardScroll) + "px";
    st.style.clipPath = `inset(${savedCardScroll}px 0px 0px 0px round 22px)`;
  } else {
    st.style.left = fromRect.left + "px";
    st.style.top = fromRect.top + "px";
    st.style.width = fromRect.width + "px";
    st.style.height = fromRect.height + "px";
  }
  void st.offsetWidth;
  document.body.classList.remove("no-zen-trans");
  void st.offsetWidth;

  // 4) Animate rails gliding in (pure GPU!) + stage smoothly morphing into exact resting toRect!
  requestAnimationFrame(() => {
    if (mySeq !== zenAnimSeq) return;
    document.body.classList.remove("desk-zen-exiting-start");
    st.style.transition = "";
    if (cardEl && cardSbW > 0) {
      cardEl.style.transition = "";
      cardEl.style.paddingRight = "";
    }
    st.style.left = toRect.left + "px";
    st.style.top = toRect.top + "px";
    st.style.width = toRect.width + "px";
    st.style.height = toRect.height + "px";
    if (savedCardScroll > 0) {
      const endTopClip = Math.max(0, Math.round(clipTopBoundary - toRect.top));
      st.style.clipPath = `inset(${endTopClip}px 0px 0px 0px round 0px)`;
    }

    const finalize = () => {
      if (mySeq !== zenAnimSeq) return;
      clearTimeout(zenAnimTimer);
      st.removeEventListener("transitionend", onEnd);
      clearZenStageInline();
      if (stageScroll && savedCardScroll > 0) stageScroll.scrollTop = savedCardScroll;
    };
    const onEnd = (ev) => {
      if (ev.target === st && (ev.propertyName === "width" || ev.propertyName === "left" || ev.propertyName === "height")) {
        finalize();
      }
    };
    st.addEventListener("transitionend", onEnd);
    zenAnimTimer = setTimeout(finalize, 520);
  });
}
function toggleAutoFocus() {
  state.autoFocusMode = (state.autoFocusMode === false);
  if (!state.autoFocusMode) exitDesktopZen();
  applyVisualPrefs();
  saveState();
  showKeyToast(state.autoFocusMode ? "已开启自动进入专注沉浸模式" : "已关闭自动专注沉浸模式", "");
}
function toggleSfx() { state.sfx = !state.sfx; applyVisualPrefs(); saveState(); if (state.sfx) playSfx("ok"); }
function toggleVolKey() {
  state.volKey = !state.volKey;
  if (ANDROID_MODE && typeof window.AndroidBridge.setVolumeKeyEnabled === "function") {
    try { window.AndroidBridge.setVolumeKeyEnabled(!!state.volKey); } catch (e) {}
  }
  applyVisualPrefs(); saveState(); renderCurrentSubject();
}
function toggleSilentPeekCalib() {
  state.silentPeekCalib = (state.silentPeekCalib === false);
  applyVisualPrefs(); saveState();
  showKeyToast(state.silentPeekCalib ? "已开启：看提示/释义后后台静默巩固" : "已关闭后台静默巩固校正", "");
}
function toggleHapticTouch() {
  state.hapticTouch = (state.hapticTouch === false);
  applyVisualPrefs(); saveState();
  if (state.hapticTouch) haptic("ok", "touch");
  showKeyToast(state.hapticTouch ? "已开启手按屏幕分级震动" : "已关闭手按屏幕震动", "");
}
function toggleHapticVol() {
  state.hapticVol = (state.hapticVol === false);
  applyVisualPrefs(); saveState();
  if (state.hapticVol) haptic("ok", "vol");
  showKeyToast(state.hapticVol ? "已开启音量键盲刷分级震动" : "已关闭音量键盲刷震动", "");
}
function toggleAutoSpeak() { state.autoSpeak = !state.autoSpeak; applyVisualPrefs(); saveState(); }
function changeAccent(v) { state.accent = v; saveState(); }

function openSettings() {
  updateInkReminder();
  if (typeof applyInkHandClass === "function") applyInkHandClass();
  updateExamSummary();
  showScheduleSettings();
  if (typeof refreshDeckSeenXpSetting === "function") refreshDeckSeenXpSetting();
  if (typeof syncChoiceKeyModeUI === "function") syncChoiceKeyModeUI();
  if (typeof syncMpencilSettingsUI === "function") syncMpencilSettingsUI();
  if (typeof renderDeskKeybindSlots === "function") renderDeskKeybindSlots();
  if (typeof renderSettingsSyncStatus === "function") renderSettingsSyncStatus();
  if (typeof checkDesktopStorageHealth === "function") checkDesktopStorageHealth();
  if (typeof refreshVisualPackStatus === "function") refreshVisualPackStatus();
  if (typeof syncTranslateSettingsUI === "function") syncTranslateSettingsUI();
  document.getElementById("settingsModal").classList.add("open");
}
async function closeSettings() {
  const modal = document.getElementById("settingsModal");
  if (!modal || !modal.classList.contains("open")) return;
  if (typeof choiceRebindSlot !== "undefined") choiceRebindSlot = -1;
  if (typeof deskRebindTarget !== "undefined") deskRebindTarget = null;
  if (typeof applyScheduleFormIfDirty === "function") {
    const ok = await applyScheduleFormIfDirty();
    if (!ok) return;
  }
  modal.classList.remove("open");
}
function openLanModal() { if (typeof openSyncModal === "function") openSyncModal("lan"); }
function closeLanModal() { if (typeof closeSyncModal === "function") closeSyncModal(); }
function copyLanUrl() { if (navigator.clipboard) navigator.clipboard.writeText(LAN_URL).then(() => alert("网址已复制！")); }

function resetSubjectProgress() {
  if (!confirm("确定清空当前学科的已背/已刷进度、日程、战绩、成就与错题本吗？")) return;
  if (isVocabSubject()) {
    state.vocabProg[state.subject] = { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {}, srs: {}, plan: null };
    const s = getAllSubjects().find(x => x.id === state.subject);
    state.vocabUI[state.subject].day = (s && s.fullMode) ? "all" : "d1";
    state.vocabUI[state.subject].sub = "all";
  } else {
    state.quizProg[state.subject] = { done: {}, wrong: {}, srs: {}, startDate: "" };
  }
  saveState(); closeSettings(); rebuildCurrentQueue(false);
}

function exportProgress() {
  const jsonStr = JSON.stringify(state, null, 2);
  if (ANDROID_MODE && typeof window.AndroidBridge.copyText === "function") {
    window.AndroidBridge.copyText(jsonStr);
    alert("进度备份 JSON 已复制到手机剪贴板！你可以直接粘贴到微信文件传输助手或备忘录保存。");
    return;
  }
  const blob = new Blob([jsonStr], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "叮卡DingDeck_进度备份_" + new Date().toISOString().slice(0, 10) + ".json";
  a.click();
}

function triggerImportProgress() {
  if (ANDROID_MODE && typeof window.AndroidBridge.pasteText === "function") {
    const raw = window.AndroidBridge.pasteText();
    if (!raw || !raw.trim().startsWith("{")) { alert("请先复制之前导出的进度备份 JSON 文本，然后再点「导入恢复」！"); return; }
    try {
      const obj = JSON.parse(raw);
      if (obj && (obj.vocabProg || obj.quizProg)) {
        mergeState(obj); saveState(); applyVisualPrefs(); rebuildCurrentQueue(false);
        alert("全科进度已从剪贴板恢复成功！"); closeSettings();
      } else alert("剪贴板里的内容不是有效的叮卡 (DingDeck) 进度备份。");
    } catch (e) { alert("JSON 解析失败，请确认复制了完整的备份内容。"); }
    return;
  }
  document.getElementById("importFile").click();
}

function importProgress(ev) {
  const f = ev.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try { mergeState(JSON.parse(rd.result)); saveState(); applyVisualPrefs(); rebuildCurrentQueue(false); alert("全科进度恢复成功！"); closeSettings(); }
    catch (e) { alert("备份文件格式无效"); }
  };
  rd.readAsText(f);
}

function flashActionBtn(sel) {
  const b = document.querySelector(sel);
  if (!b) return;
  b.classList.add("key-hit");
  setTimeout(() => b.classList.remove("key-hit"), 120);
}

document.addEventListener("keydown", e => {
  if (typeof handleDeskKeyRebindEvent === "function" && handleDeskKeyRebindEvent(e)) return;
  if (typeof handleChoiceKeyRebindEvent === "function" && handleChoiceKeyRebindEvent(e)) return;
  if (pendingInkPrompt) { if (e.key==="Escape") closeInkPrompt(); return; }
  if (document.getElementById("aiModal").classList.contains("open")) {
    if (e.key === "Escape") { e.preventDefault(); closeAISetup(); }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = (e.key || "").toLowerCase();

  if (typeof obActive !== "undefined" && obActive) {
    if (e.code === "Space" || k === "s") { e.preventDefault(); window.handleOnboardingAction && window.handleOnboardingAction("key_space"); }
    else if (e.key === "3" || k === "e") { e.preventDefault(); window.handleOnboardingAction && window.handleOnboardingAction("key_3"); }
    else if (e.key === "ArrowLeft" || k === "a") { e.preventDefault(); window.handleOnboardingAction && window.handleOnboardingAction("key_left"); }
    else if (e.key === "Enter") { e.preventDefault(); window.handleOnboardingAction && window.handleOnboardingAction("key_enter"); }
    else if (e.key === "Escape") { e.preventDefault(); finishOnboardingGuide(); }
    return;
  }
  if (document.body.classList.contains("ink-work") && e.key === "Escape") { closeHandwriting();return; }
  if (currentCheck && e.key === "Escape") { closeBookCheck();return; }
  if (document.getElementById("materialModal").classList.contains("open")) {
    if (e.key === "Escape") { e.preventDefault(); closeMaterialImport(); }
    return;
  }
  if (document.getElementById("examModal").classList.contains("open")) {
    if (e.key === "Escape") { e.preventDefault(); closeExamEditor(); }
    return;
  }
  if (e.key === "Escape" && typeof lpGraphExpanded !== "undefined" && lpGraphExpanded) {
    e.preventDefault();
    toggleLpGraphExpand();
    return;
  }
  if (e.key === "Escape" && deskLayoutEditMode) {
    e.preventDefault();
    finishDeskLayoutEdit();
    return;
  }
  if (e.key === "Escape" && typeof cancelChoiceFocusIfActive === "function" && cancelChoiceFocusIfActive()) {
    e.preventDefault();
    return;
  }
  if (e.key === "Escape" && document.body.classList.contains("desk-zen")) {
    e.preventDefault();
    exitDesktopZen();
    return;
  }
  if (document.querySelector(".modal-bg.open") || layoutEditMode || deskLayoutEditMode) return;

  // Never hijack typing inside search inputs / textareas / selects
  const activeEl = document.activeElement;
  if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.tagName === "SELECT" || activeEl.isContentEditable)) {
    return;
  }

  if (window.dailyBriefOpen && document.getElementById("dailyBriefCard") && (e.key === "Enter" || e.code === "Space")) {
    e.preventDefault();
    if (typeof dismissDailyBrief === "function") dismissDailyBrief("touch", true);
    return;
  }

  const dk = typeof getDeskKeybinds === "function"
    ? getDeskKeybinds()
    : { vocab: { no: "q", mid: "w", ok: "e", hint: "s", prev: "a", next: "d" }, choice: { up: "w", down: "s", prev: "a", next: "d" } };
  const nk = typeof normalizeDeskKey === "function" ? normalizeDeskKey(e) : k;

  // Non-vocab quiz subjects: gaming shortcuts for objective & subjective questions
  if (!isVocabSubject()) {
    const ck = dk.choice;
    if (window.scanInk?.active) {
      if (nk === ck.prev || (e.key === "ArrowLeft" && ![ck.up, ck.down, ck.next].includes("arrowleft"))) {
        e.preventDefault(); if (!e.repeat) stepScanInk(-1); return;
      }
      if (!e.repeat && (nk === ck.next || e.key === "ArrowRight") && (quizAnswered || !["choice", "single", "multi"].includes(queue[0]?.qtype))) {
        e.preventDefault(); stepScanInk(1); return;
      }
    } else if (nk === ck.prev || (e.key === "ArrowLeft" && ![ck.up, ck.down, ck.next].includes("arrowleft"))) {
      e.preventDefault(); if (!e.repeat) moveQuizFrame(-1); return;
    }
    if (quizTrail.live) {
      if (!e.repeat && (nk === ck.next || ["ArrowRight", "Enter", " "].includes(e.key))) { e.preventDefault(); moveQuizFrame(1); }
      return;
    }
    const uiQ = state.quizUI[state.subject];
    if (!uiQ || uiQ.view === "cheatsheet" || (uiQ.view === "scan" && !window.scanInk?.active) || !queue.length) return;
    const q = queue[0];
    const isObj = (q.qtype === "choice" || q.qtype === "single" || q.qtype === "multi");
    if (isObj) {
      const cMode = typeof getChoiceKeyMode === "function" ? getChoiceKeyMode() : "binary";
      if (!quizAnswered && e.repeat && cMode !== "direct" && (nk === ck.up || nk === ck.down)) {
        e.preventDefault(); return;
      }
      if (!quizAnswered && !e.repeat) {
        if (cMode === "direct") {
          if (typeof handleChoiceDirectKey === "function" && handleChoiceDirectKey(k)) { e.preventDefault(); return; }
        } else if (nk === ck.up || nk === ck.down) {
          if (typeof handleChoiceDesktopKey === "function" && handleChoiceDesktopKey(nk === ck.up ? "up" : "down", nk)) { e.preventDefault(); return; }
        }
        if (q.qtype === "multi" && (e.code === "Space" || e.key === "Enter")) { e.preventDefault(); submitMultiChoice(); }
      } else if (quizAnswered && !e.repeat && (e.code === "Space" || e.key === "Enter" || nk === ck.next || nk === ck.down || nk === ck.up || e.key === "ArrowRight")) {
        if ((nk === ck.down || nk === ck.up) && typeof lastChoiceAutoSubmitAt === "number" && Date.now() - lastChoiceAutoSubmitAt < 380) { e.preventDefault(); return; }
        e.preventDefault();
        const nextBtn = document.querySelector(".dock .btn-full");
        if (nextBtn && !nextBtn.disabled) nextBtn.click();
      }
    } else if (!e.repeat) {
      const vk = dk.vocab;
      if (!revealed && (e.code === "Space" || nk === vk.hint || e.key === "Enter")) {
        e.preventDefault(); revealed = true; if (window.scanInk?.active && typeof setScanInkReviewExpand === "function") setScanInkReviewExpand(true); playSfx("flip"); renderCurrentSubject();
      } else if (revealed) {
        if (nk === vk.no || e.key === "1") { e.preventDefault(); markSubjectiveQ(false); }
        else if (nk === vk.ok || e.key === "3" || e.code === "Space" || e.key === "Enter") { e.preventDefault(); markSubjectiveQ(true); }
      }
    }
    return;
  }

  const ui = state.vocabUI[state.subject];
  const effKeyMode = getEffectiveVocabStudyMode(ui);
  // Vocab 4-choice quiz mode shortcuts (also active on 4-choice turns in Mixed Mode!)
  if (effKeyMode === "quiz" && queue.length) {
    const ck = dk.choice;
    const cMode = typeof getChoiceKeyMode === "function" ? getChoiceKeyMode() : "binary";
    if (!quizAnswered && e.repeat && cMode !== "direct" && (nk === ck.up || nk === ck.down)) {
      e.preventDefault(); return;
    }
    if (!quizAnswered && !e.repeat) {
      if (cMode === "direct") {
        if (typeof handleChoiceDirectKey === "function" && handleChoiceDirectKey(k)) { e.preventDefault(); return; }
      } else if (nk === ck.up || nk === ck.down) {
        if (typeof handleChoiceDesktopKey === "function" && handleChoiceDesktopKey(nk === ck.up ? "up" : "down", nk)) { e.preventDefault(); return; }
      } else if (nk === ck.prev) {
        e.preventDefault(); goHistoryBack(); return;
      } else if (nk === ck.next) {
        e.preventDefault(); goHistoryForward(); return;
      }
    } else if (quizAnswered && !e.repeat && (e.code === "Space" || e.key === "Enter" || nk === ck.down || nk === ck.up || nk === ck.next)) {
      if ((nk === ck.down || nk === ck.up) && typeof lastChoiceAutoSubmitAt === "number" && Date.now() - lastChoiceAutoSubmitAt < 380) { e.preventDefault(); return; }
      const fbBtn = document.querySelector("#quizFeedback .primary-btn");
      if (fbBtn) { e.preventDefault(); fbBtn.click(); }
    }
    return;
  }

  if (effKeyMode !== "card" || (!queue.length && historyCursor < 0)) return;

  const vk = dk.vocab;
  const vkBoundSet = new Set(Object.values(vk));

  // Blurry / Forgot persistent study state (waitingNext)
  if (waitingNext && historyCursor < 0) {
    if (e.code === "Space" || e.code === "Enter" || nk === vk.ok || e.key === "3" || nk === vk.next) {
      if (e.repeat) return;
      e.preventDefault(); confirmWaitingNext();
    } else if (nk === vk.no || e.key === "1") {
      if (e.repeat) return;
      e.preventDefault(); waitingNext.level = "no"; playSfx("no"); renderCurrentSubject();
    } else if (nk === vk.mid || e.key === "2") {
      if (e.repeat) return;
      e.preventDefault(); waitingNext.level = "mid"; playSfx("mid"); renderCurrentSubject();
    } else if (nk === vk.prev) {
      e.preventDefault(); goHistoryBack();
    } else if (k === "r" && !vkBoundSet.has("r") && !e.repeat) {
      if (queue[0]) speakWord(queue[0].w);
    } else if (k === "f" && !vkBoundSet.has("f") && !e.repeat) {
      if (queue[0] && queue[0].ex) speakWord(queue[0].ex);
    }
    return;
  }

  // Customizable Desktop Vocab Keybinds (QWE / Arrow Keys / WASD / Custom!)
  if (nk === vk.no || (!vkBoundSet.has("1") && e.key === "1")) {
    if (e.repeat) return;
    e.preventDefault(); flashActionBtn(".btn-no"); markVocabCard("no");
  } else if (nk === vk.mid || (!vkBoundSet.has("2") && e.key === "2")) {
    if (e.repeat) return;
    e.preventDefault(); flashActionBtn(".btn-mid"); markVocabCard("mid");
  } else if (nk === vk.ok || (!vkBoundSet.has("3") && e.key === "3")) {
    if (e.repeat) return;
    e.preventDefault(); flashActionBtn(".btn-ok"); markVocabCard("ok");
  } else if (nk === vk.hint || (!vkBoundSet.has("space") && e.code === "Space")) {
    e.preventDefault();
    if (e.repeat) return;
    if (typeof handleDeskVocabHintDown === "function") {
      handleDeskVocabHintDown(nk === vk.hint ? nk : "space");
    } else {
      onVocabCardTap();
    }
  } else if (nk === vk.prev || (!vkBoundSet.has("arrowleft") && e.key === "ArrowLeft")) {
    e.preventDefault(); goHistoryBack();
  } else if (nk === vk.next || (!vkBoundSet.has("arrowright") && e.key === "ArrowRight")) {
    e.preventDefault(); goHistoryForward();
  } else if (k === "r" && !vkBoundSet.has("r")) {
    if (e.repeat) return;
    e.preventDefault();
    const cur = historyCursor >= 0 ? vocabHistory[historyCursor]?.item : queue[0];
    if (cur) { speakWord(cur.w); showKeyToast("🔊 朗读单词: " + cur.w, ""); }
  } else if (k === "f" && !vkBoundSet.has("f")) {
    if (e.repeat) return;
    e.preventDefault();
    const cur = historyCursor >= 0 ? vocabHistory[historyCursor]?.item : queue[0];
    if (cur && cur.ex) { speakWord(cur.ex); showKeyToast("🔊 朗读例句", ""); }
    else showKeyToast("当前词暂无例句", "");
  } else if ((k === "g" && !vkBoundSet.has("g")) || e.key === "End") {
    if (e.repeat) return;
    if (historyCursor >= 0) { e.preventDefault(); exitHistoryMode(); }
  } else if (k === "z" && !vkBoundSet.has("z")) {
    if (e.repeat) return;
    e.preventDefault();
    if (vocabHistory.length) { undoLastVocab(); showKeyToast("↺ 已撤回上一词", ""); }
  }
});

/* ==================== LIVE HOMEPAGE LAYOUT CUSTOMIZER ==================== */
function applyMobileLayoutVars(stageEl) {
  if (!stageEl) return;
  const lay = state.layout || { order: "prev-top", dockPos: 38 };
  const isDockTop = lay.order === "dock-top";
  stageEl.classList.toggle("layout-prev-top", !isDockTop);
  stageEl.classList.toggle("layout-dock-top", isDockTop);
  const pos = Math.max(0, Math.min(100, Number(lay.dockPos ?? 38)));
  const topGrow = (pos / 100).toFixed(3);
  const botGrow = ((100 - pos) / 100).toFixed(3);
  stageEl.style.setProperty("--dock-top-grow", topGrow);
  stageEl.style.setProperty("--dock-bot-grow", botGrow);
}

function startLayoutEdit() {
  exitDesktopZen();
  closeSettings();
  if (!isVocabSubject()) {
    switchSubject("cet6_merged_full", true, true);
  } else if (state.vocabUI[state.subject].mode !== "card") {
    state.vocabUI[state.subject].mode = "card";
  }
  waitingNext = null;
  layoutEditMode = true;
  document.body.classList.add("layout-editing");
  renderCurrentSubject();
  showKeyToast("上下拖动三键调高度，或点互换上下", "");
}

function swapLayoutOrder() {
  if (!state.layout) state.layout = { order: "prev-top", dockPos: 38 };
  state.layout.order = state.layout.order === "prev-top" ? "dock-top" : "prev-top";
  if (state.layout.order === "dock-top") state.layout.dockPos = 15;
  else state.layout.dockPos = 38;
  playSfx("flip");
  haptic(14);
  applyMobileLayoutVars(document.getElementById("stage"));
}

function resetLayoutEdit() {
  state.layout = { order: "prev-top", dockPos: 38 };
  playSfx("flip");
  applyMobileLayoutVars(document.getElementById("stage"));
}

function finishLayoutEdit() {
  layoutEditMode = false;
  document.body.classList.remove("layout-editing");
  saveState();
  playSfx("ok");
  showKeyToast("主页布局已保存！", "ok");
  renderCurrentSubject();
}

/* ==================== DESKTOP ZEN BOX LIVE DRAG & RESIZE CUSTOMIZER ==================== */
const DEFAULT_DESK_ZEN_LAYOUT = { x: 9, y: 10, w: 82, h: 78 };

function applyDesktopZenLayoutVars() {
  const raw = state.deskZenLayout || DEFAULT_DESK_ZEN_LAYOUT;
  const w = Math.max(26, Math.min(96, Number(raw.w ?? 82)));
  const h = Math.max(30, Math.min(92, Number(raw.h ?? 78)));
  const x = Math.max(1, Math.min(99 - w, Number(raw.x ?? 9)));
  const y = Math.max(2, Math.min(98 - h, Number(raw.y ?? 10)));
  state.deskZenLayout = { x: +x.toFixed(1), y: +y.toFixed(1), w: +w.toFixed(1), h: +h.toFixed(1) };
  const root = document.documentElement;
  root.style.setProperty("--zen-x", state.deskZenLayout.x + "vw");
  root.style.setProperty("--zen-y", state.deskZenLayout.y + "vh");
  root.style.setProperty("--zen-w", state.deskZenLayout.w + "vw");
  root.style.setProperty("--zen-h", state.deskZenLayout.h + "vh");
  const sc = Math.max(0.54, Math.min(1.22, Math.min(w / 72, h / 66)));
  root.style.setProperty("--zen-scale", sc.toFixed(3));
  const badge = document.getElementById("deskZenDimBadge");
  if (badge) badge.textContent = `${Math.round(w)}% × ${Math.round(h)}%`;
}

function mountDeskZenEditOverlay() {
  const st = document.getElementById("stage");
  if (!st) return;
  let ov = st.querySelector(".desk-zen-edit-overlay");
  if (!ov) {
    ov = document.createElement("div");
    ov.className = "desk-zen-edit-overlay";
    ov.innerHTML = `
      <div class="dze-drag-hint">✥ 按住任意空白处拖动位置 · 拉动四角调整大小</div>
      <div class="dze-handle nw" data-dir="nw" title="缩放"></div>
      <div class="dze-handle ne" data-dir="ne" title="缩放"></div>
      <div class="dze-handle sw" data-dir="sw" title="缩放"></div>
      <div class="dze-handle se" data-dir="se" title="缩放"></div>`;
    st.appendChild(ov);

    const startDrag = (ev, mode, dir) => {
      if (!deskLayoutEditMode) return;
      ev.preventDefault();
      ev.stopPropagation();
      const vw = Math.max(320, window.innerWidth);
      const vh = Math.max(320, window.innerHeight);
      const sx = ev.clientX, sy = ev.clientY;
      const init = Object.assign({}, state.deskZenLayout || DEFAULT_DESK_ZEN_LAYOUT);

      const onMove = (me) => {
        const dxPct = ((me.clientX - sx) / vw) * 100;
        const dyPct = ((me.clientY - sy) / vh) * 100;
        let { x, y, w, h } = init;
        if (mode === "move") {
          x = Math.max(1, Math.min(99 - w, init.x + dxPct));
          y = Math.max(2, Math.min(98 - h, init.y + dyPct));
        } else {
          if (dir.includes("e")) w = Math.max(26, Math.min(99 - init.x, init.w + dxPct));
          if (dir.includes("s")) h = Math.max(30, Math.min(98 - init.y, init.h + dyPct));
          if (dir.includes("w")) {
            const maxRight = init.x + init.w;
            const nx = Math.max(1, Math.min(maxRight - 26, init.x + dxPct));
            w = maxRight - nx;
            x = nx;
          }
          if (dir.includes("n")) {
            const maxBot = init.y + init.h;
            const ny = Math.max(2, Math.min(maxBot - 30, init.y + dyPct));
            h = maxBot - ny;
            y = ny;
          }
        }
        state.deskZenLayout = { x, y, w, h };
        applyDesktopZenLayoutVars();
      };
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    };

    ov.addEventListener("mousedown", (e) => {
      const h = e.target.closest(".dze-handle");
      if (h) startDrag(e, "resize", h.dataset.dir);
      else startDrag(e, "move", "");
    });
  }
}

function startDeskLayoutEdit() {
  closeSettings();
  if (!isVocabSubject()) {
    switchSubject("cet6_merged_full", true, true);
  } else if (state.vocabUI[state.subject].mode !== "card") {
    state.vocabUI[state.subject].mode = "card";
  }
  clearTimeout(zenAnimTimer);
  zenAnimSeq++;
  clearZenStageInline();
  waitingNext = null;
  deskLayoutEditMode = true;
  document.body.classList.add("desk-zen", "desk-layout-editing");
  applyDesktopZenLayoutVars();
  renderCurrentSubject();
  mountDeskZenEditOverlay();
  showKeyToast("拖动框体移动位置，拖动四角调整大小", "");
}

function applyDeskZenPreset(preset) {
  if (preset === "tr") state.deskZenLayout = { x: 60, y: 4, w: 37, h: 46 };
  else if (preset === "bl") state.deskZenLayout = { x: 3, y: 48, w: 38, h: 46 };
  else state.deskZenLayout = Object.assign({}, DEFAULT_DESK_ZEN_LAYOUT);
  playSfx("flip");
  applyDesktopZenLayoutVars();
}

function resetDeskLayoutEdit() {
  state.deskZenLayout = Object.assign({}, DEFAULT_DESK_ZEN_LAYOUT);
  playSfx("flip");
  applyDesktopZenLayoutVars();
}

function finishDeskLayoutEdit() {
  deskLayoutEditMode = false;
  document.body.classList.remove("desk-layout-editing");
  const ov = document.querySelector(".desk-zen-edit-overlay");
  if (ov) ov.remove();
  applyDesktopZenLayoutVars();
  saveState();
  playSfx("ok");
  showKeyToast("电脑端专注区位置与大小已保存！", "ok");
  renderCurrentSubject();
}

function bindLayoutDrag() {
  const dock = document.getElementById("dockDragEl");
  const st = document.getElementById("stage");
  if (!dock || !st) return;
  let startY = 0, startPos = 38, dragging = false;

  function begin(y) {
    dragging = true;
    startY = y;
    startPos = Number((state.layout && state.layout.dockPos) ?? 38);
  }
  function move(y, ev) {
    if (!dragging) return;
    if (ev && ev.cancelable) ev.preventDefault();
    const topSp = st.querySelector(".dock-spacer-top");
    const botSp = st.querySelector(".dock-spacer-bot");
    const freeH = Math.max(80, (topSp ? topSp.offsetHeight : 0) + (botSp ? botSp.offsetHeight : 0));
    const deltaPct = ((y - startY) / freeH) * 100;
    state.layout.dockPos = Math.max(0, Math.min(100, Math.round(startPos + deltaPct)));
    applyMobileLayoutVars(st);
  }
  function end() { dragging = false; }

  dock.addEventListener("touchstart", e => { if (e.touches.length === 1) begin(e.touches[0].clientY); }, { passive: true });
  dock.addEventListener("touchmove", e => { if (e.touches.length === 1) move(e.touches[0].clientY, e); }, { passive: false });
  dock.addEventListener("touchend", end);
  dock.addEventListener("mousedown", e => {
    begin(e.clientY);
    const mm = ev => move(ev.clientY, ev);
    const mu = () => { window.removeEventListener("mousemove", mm); window.removeEventListener("mouseup", mu); end(); };
    window.addEventListener("mousemove", mm);
    window.addEventListener("mouseup", mu);
  });
}

/* ==================== ALL DECKS SHEET ("全部") & CUSTOM WORDLIST IMPORTER ==================== */
/* openAllDecksModal() is now implemented in store.js with My Decks + Official Download Center tabs */
function closeAllDecksModal() {
  document.getElementById("allDecksModal").classList.remove("open");
}

function openImportDeckModal() {
  if (typeof openMaterialImport === "function") {
    openMaterialImport("vocab");
    return;
  }
  document.getElementById("importDeckErr").style.display = "none";
  document.getElementById("importDeckModal").classList.add("open");
}

function closeImportDeckModal() {
  document.getElementById("importDeckModal").classList.remove("open");
}

const AI_DECK_PROMPT = `请把我发给你的单词表整理成「叮卡 DingDeck」专用的标准 JSON 格式，严格遵守以下要求：
1. 只输出一个纯 JSON 代码块，不要附加多余解释；
2. 顶层字段：
   - "name": 词表名称（不超过10个字，例如 "雅思核心词300"）
   - "meta": 简短描述（例如 "自定义词表 · 按词频降序"）
   - "vocab": 单词数组，按出现频率或重要度从高到低排列
3. "vocab" 数组中每个对象必须包含以下字段：
   - "r": 序号（从 1 开始的整数）
   - "w": 英文单词（小写原型）
   - "ph": 国际音标（如 "/ˈmɪtɪɡeɪt/"）
   - "p": 标准词性（如 "n."、"v."、"adj."、"v./n."）
   - "f": 词频或标签（如 "高频" 或 "18次"）
   - "m": 精准中文释义（多个义项用分号隔开）
   - "c": 词形变形与标签（如 "高频 · 变体：mitigated, mitigating, mitigation"，供刷词与成就墙快速初识变形）
   - "en": (可选推荐) 1 句简明英英释义（如 "v. to make something less severe or painful"）
   - "ex": 1 句自然地道的考场风英文例句（10-18词，务必包含该单词）
   - "ex_cn": 该例句的准确中文翻译
   - "deep": (强烈推荐) 深度精讲对象 {"mnemonic":"一句话词根/联想助记","collocs":["搭配1 中文","搭配2 中文"],"synonyms":"近义/形近词极简辨析"}，填写后刷词展开完整释义与成就墙预览均可秒出精讲、无需再等 AI
   - "scene": (可选) 2-4 个英文场景关键词（供沉浸模式自动配图，如 "mountain sunrise" 或 "modern laboratory"）
示例格式：
{"name":"自定义高频词","meta":"按重要度排序","vocab":[{"r":1,"w":"mitigate","ph":"/ˈmɪtɪɡeɪt/","p":"v.","f":"高频","m":"缓和；减轻","c":"高频 · 变体：mitigated, mitigating, mitigation","en":"v. to make something less harmful, unpleasant, or bad","ex":"Early policies can mitigate the economic impact of the crisis.","ex_cn":"早期政策可以减轻危机带来的经济影响。","deep":{"mnemonic":"mit(温和)+igate(使) → 使缓和减轻","collocs":["mitigate risks 降低风险","mitigate the impact 减轻影响"],"synonyms":"alleviate 侧重缓解痛苦；mitigate 侧重减轻危害程度"}}]}

现在请处理我接下来发给你的单词表：`;

function copyAiDeckPrompt() {
  const tip = "已复制单词制卡 AI 指令！把单词书发给任意 AI，粘回 JSON 即可导入词卡";
  if (ANDROID_MODE && typeof window.AndroidBridge.copyText === "function") {
    window.AndroidBridge.copyText(AI_DECK_PROMPT);
    showKeyToast(tip, "ok");
    return;
  }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(AI_DECK_PROMPT).then(() => showKeyToast(tip, "ok"));
  } else {
    alert(AI_DECK_PROMPT);
  }
}

function pasteDeckFromClipboard() {
  if (ANDROID_MODE && typeof window.AndroidBridge.pasteText === "function") {
    const raw = window.AndroidBridge.pasteText();
    if (raw) document.getElementById("importDeckInput").value = raw;
    else showKeyToast("剪贴板为空", "no");
    return;
  }
  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(t => { document.getElementById("importDeckInput").value = t; }).catch(() => alert("请直接在下方输入框内按 Ctrl+V 粘贴"));
  }
}

function onImportDeckFile(ev) {
  const f = ev.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => { document.getElementById("importDeckInput").value = String(rd.result || ""); };
  rd.readAsText(f, "utf-8");
}

function importVocabJsonText(rawInput, nameOverride = "") {
  let raw = String(rawInput || "").trim();
  if (!raw) return { ok: false, error: "请先粘贴 AI 生成的 JSON 文本或选择文件！" };

  // 智能剔除 ```json ... ``` 代码块外框或前后废话
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) raw = fence[1].trim();
  const firstBracket = raw.search(/[\[{]/);
  const lastBracket = Math.max(raw.lastIndexOf("}"), raw.lastIndexOf("]"));
  if (firstBracket >= 0 && lastBracket > firstBracket) raw = raw.slice(firstBracket, lastBracket + 1);

  let obj;
  try { obj = JSON.parse(raw); } catch (e) {
    return { ok: false, error: "JSON 格式解析失败：" + e.message + "（请确认完整复制了 AI 输出的代码块）" };
  }

  const arr = Array.isArray(obj) ? obj : (Array.isArray(obj?.vocab) ? obj.vocab : null);
  if (!arr || !arr.length) {
    return { ok: false, error: "未找到有效的 vocab 单词数组，请参照示例格式！" };
  }

  const cleaned = arr.filter(x => x && (x.w || x.word) && (x.m || x.meaning)).map((x, idx) => {
    const row = {
      r: Number(x.r) || (idx + 1),
      w: String(x.w || x.word).trim(),
      p: String(x.p || x.pos || "n./v.").trim(),
      f: String(x.f || x.freq || "自定义").trim(),
      m: String(x.m || x.meaning).trim(),
      c: String(x.c || x.colloc || "").trim(),
      ex: String(x.ex || x.example || "").trim(),
      ex_cn: String(x.ex_cn || x.example_cn || "").trim(),
      scene: String(x.scene || "").trim(),
      img: String(x.img || "").trim(),
    };
    if (x.ph || x.phonetic) row.ph = String(x.ph || x.phonetic).trim();
    if (x.en) row.en = String(x.en).trim();
    if (x.deep && typeof x.deep === "object") row.deep = x.deep;
    return row;
  });
  if (!cleaned.length) {
    return { ok: false, error: "词表里没有包含有效英文(w)与中文(m)的词条。" };
  }

  const palette = ["#EA580C", "#7C3AED", "#0284C7", "#059669", "#DB2777"];
  const id = "custom_" + Date.now();
  const chosenName = String(nameOverride || (obj && obj.name) || ("自定义词表" + ((state.customDecks || []).length + 1))).trim().slice(0, 16);
  const deck = {
    id,
    type: "vocab",
    name: chosenName,
    meta: String((obj && obj.meta) || `自定义导入 · 共 ${cleaned.length} 词`),
    updated: new Date().toISOString().slice(0, 10),
    color: palette[(state.customDecks || []).length % palette.length],
    vocab: cleaned,
    poly: Array.isArray(obj && obj.poly) ? obj.poly : [],
  };

  if (!Array.isArray(state.customDecks)) state.customDecks = [];
  state.customDecks.push(deck);
  state.vocabUI[id] = { day: "d1", sub: "all", mode: "card" };
  state.vocabProg[id] = { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, srs: {} };
  DATA_CACHE[id] = deck;
  if (typeof setPlanMembership === "function") setPlanMembership(id, deck, true);
  saveState();
  buildBottomCarousel();
  playSfx("ok");
  showKeyToast(`成功导入单词词库「${deck.name}」(${cleaned.length}词)！`, "ok");
  switchSubject(id, true);
  return { ok: true, deck, count: cleaned.length };
}

function submitImportDeck() {
  const errEl = document.getElementById("importDeckErr");
  errEl.style.display = "none";
  const res = importVocabJsonText(document.getElementById("importDeckInput").value);
  if (!res.ok) {
    errEl.textContent = res.error;
    errEl.style.display = "block";
    return;
  }
  document.getElementById("importDeckInput").value = "";
  closeImportDeckModal();
}

function deleteCustomDeck(id) {
  if (getAllSubjects().length <= 1) {
    showKeyToast("至少需要保留 1 个学科或词库哦！", "");
    return;
  }
  const isCloud = !!(state.cloudDeckMeta && state.cloudDeckMeta[id] && !SUBJECT_LIST.some(s => s.id === id));
  const label = isCloud ? (state.cloudDeckMeta[id].name || id) : "这个自定义库";
  const promptMsg = isCloud
    ? `确定卸载云端库「${label}」吗？\n\n已识别的知识点与攒下的经验值会永久保留在「成就墙」中，随时可在「官方下载中心」重新下载。`
    : "确定删除这个自定义库吗？\n\n已识别的知识点与攒下的经验值会永久保留在「成就墙」中，后续新导入含同名知识点的题库可继续累加。";
  if (!confirm(promptMsg)) return;
  const deckObj = (state.customDecks || []).find(d => d.id === id) || DATA_CACHE[id] || null;
  if (typeof archiveDeckToKnowledgeVault === "function") {
    try { archiveDeckToKnowledgeVault(id, deckObj); } catch (e) {}
  }
  state.customDecks = (state.customDecks || []).filter(d => d.id !== id);
  if (state.cloudDeckMeta && state.cloudDeckMeta[id]) {
    delete state.cloudDeckMeta[id];
    if (typeof removeCloudDeckFromIdb === "function") removeCloudDeckFromIdb(id);
  }
  delete state.vocabUI[id];
  delete state.vocabProg[id];
  delete state.quizUI[id];
  delete state.quizProg[id];
  delete DATA_CACHE[id];
  if (state.subject === id) state.subject = getAllSubjects()[0].id;
  saveState();
  buildBottomCarousel();
  if (typeof renderDesktopSidebarSubjects === "function") renderDesktopSidebarSubjects();
  if (document.getElementById("allDecksModal")?.classList.contains("open")) renderAllDecksModal();
  switchSubject(state.subject, true);
}

async function removeBuiltinDeck(id) {
  const meta = SUBJECT_LIST.find(s => s.id === id);
  if (!meta) return;
  if (getAllSubjects().length <= 1) {
    showKeyToast("至少需要保留 1 个学科或词库哦！", "");
    return;
  }
  if (!confirm(`确定移除官方内置库「${meta.label}」吗？\n\n已获得的知识点与经验值会永久保留在「成就墙」中，且随时可在「官方下载中心」一键重新添回！`)) return;
  let deckObj = DATA_CACHE[id] || null;
  if (!deckObj) {
    try { deckObj = await loadSubjectData(id); } catch (e) {}
  }
  if (typeof archiveDeckToKnowledgeVault === "function") {
    try { archiveDeckToKnowledgeVault(id, deckObj || { id, name: meta.label }); } catch (e) {}
  }
  if (!Array.isArray(state.hiddenBuiltinDecks)) state.hiddenBuiltinDecks = [];
  if (!state.hiddenBuiltinDecks.includes(id)) state.hiddenBuiltinDecks.push(id);
  delete state.vocabUI[id];
  delete state.vocabProg[id];
  delete state.quizUI[id];
  delete state.quizProg[id];
  delete DATA_CACHE[id];
  if (state.subject === id) state.subject = getAllSubjects()[0].id;
  saveState();
  buildBottomCarousel();
  if (typeof renderDesktopSidebarSubjects === "function") renderDesktopSidebarSubjects();
  if (document.getElementById("allDecksModal")?.classList.contains("open")) renderAllDecksModal();
  await switchSubject(state.subject, true);
  showKeyToast(`已移除「${meta.label}」（经验已保留，可在下载中心随时添回）`, "ok");
}

function ensureUsageTenureRecorded() {
  const today = getTodayDateStr();
  let changed = false;
  if (!state.activeDaysMap || typeof state.activeDaysMap !== "object") state.activeDaysMap = {};
  if (!state.activeDaysMap[today]) {
    state.activeDaysMap[today] = 1;
    changed = true;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.firstInstallDate || "")) {
    let earliest = today;
    for (const map of [state.vocabProg, state.quizProg]) {
      if (!map) continue;
      for (const p of Object.values(map)) {
        if (p?.journal) {
          for (const e of Object.values(p.journal)) {
            if (e && !e.deleted && /^\d{4}-\d{2}-\d{2}$/.test(e.date || "") && e.date < earliest) earliest = e.date;
          }
        }
        const sd = p?.plan?.startDate;
        if (/^\d{4}-\d{2}-\d{2}$/.test(sd || "") && sd < earliest) earliest = sd;
      }
    }
    state.firstInstallDate = earliest;
    changed = true;
  }
  if (changed) saveState();
}

function dismissBootCurtain() {
  const c = document.getElementById("bootCurtain");
  if (!c) return;
  requestAnimationFrame(() => {
    c.classList.add("hide");
    setTimeout(() => { if (c.parentNode) c.remove(); }, 300);
  });
}

// Native-style right-click Paste/Copy/Cut/Select-All menu for editable inputs in Desktop WebView2
// (pywebview disables the default Chromium context menu when debug=False).
(function initEditableContextMenu() {
  let menuEl = null;
  let targetEl = null;

  function isEditableInput(el) {
    if (!el || el.disabled) return false;
    if (el.tagName === "TEXTAREA") return true;
    if (el.tagName === "INPUT") {
      const t = String(el.type || "text").toLowerCase();
      return ["text", "search", "url", "email", "password", "number", "tel"].includes(t);
    }
    return false;
  }

  function closeMenu() {
    if (menuEl) menuEl.hidden = true;
    targetEl = null;
  }

  async function readClip() {
    try {
      if (window.pywebview?.api?.read_clipboard) {
        const res = await window.pywebview.api.read_clipboard();
        if (typeof res === "string") return res;
      }
    } catch {}
    try {
      if (ANDROID_MODE && typeof window.AndroidBridge?.pasteText === "function") {
        return String(window.AndroidBridge.pasteText() || "");
      }
    } catch {}
    try {
      if (navigator.clipboard?.readText) return await navigator.clipboard.readText();
    } catch {}
    return "";
  }

  async function writeClip(txt) {
    try {
      if (window.pywebview?.api?.write_clipboard) {
        await window.pywebview.api.write_clipboard(txt);
        return true;
      }
    } catch {}
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(txt);
        return true;
      }
    } catch {}
    return false;
  }

  function insertAtSelection(el, text) {
    if (!el || el.readOnly) return;
    el.focus();
    const val = String(el.value || "");
    const canSlice = typeof el.selectionStart === "number" && typeof el.selectionEnd === "number";
    const start = canSlice ? el.selectionStart : val.length;
    const end = canSlice ? el.selectionEnd : val.length;
    const next = val.slice(0, start) + text + val.slice(end);
    el.value = next;
    if (canSlice) {
      const pos = start + text.length;
      try { el.setSelectionRange(pos, pos); } catch {}
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function ensureMenu() {
    if (menuEl) return menuEl;
    menuEl = document.createElement("div");
    menuEl.id = "ddInputMenu";
    menuEl.className = "dd-ctx-menu";
    menuEl.hidden = true;
    menuEl.innerHTML = `
      <button type="button" data-act="paste">📋 粘贴</button>
      <button type="button" data-act="copy">📑 复制</button>
      <button type="button" data-act="cut">✂️ 剪切</button>
      <button type="button" data-act="all">☑️ 全选</button>`;
    menuEl.addEventListener("mousedown", e => e.preventDefault());
    menuEl.addEventListener("click", async e => {
      const btn = e.target.closest("button[data-act]");
      const el = targetEl;
      if (!btn || !el) { closeMenu(); return; }
      const act = btn.dataset.act;
      closeMenu();
      const val = String(el.value || "");
      const hasSel = typeof el.selectionStart === "number" && el.selectionEnd > el.selectionStart;
      const selTxt = hasSel ? val.slice(el.selectionStart, el.selectionEnd) : "";
      if (act === "paste") {
        const clip = await readClip();
        if (clip) insertAtSelection(el, clip);
        else if (typeof showKeyToast === "function") showKeyToast("剪贴板为空，也可直接按 Ctrl+V", "");
      } else if (act === "copy") {
        if (selTxt) await writeClip(selTxt);
      } else if (act === "cut") {
        if (selTxt && !el.readOnly) {
          await writeClip(selTxt);
          insertAtSelection(el, "");
        }
      } else if (act === "all") {
        el.focus();
        try { el.select(); } catch {}
      }
    });
    document.body.appendChild(menuEl);
    return menuEl;
  }

  document.addEventListener("contextmenu", e => {
    if (!window.pywebview && !SERVER_MODE) return;
    const el = e.target;
    if (!isEditableInput(el)) {
      closeMenu();
      return;
    }
    e.preventDefault();
    targetEl = el;
    el.focus();
    const m = ensureMenu();
    const hasSel = typeof el.selectionStart === "number" && el.selectionEnd > el.selectionStart;
    m.querySelector('[data-act="copy"]').disabled = !hasSel;
    m.querySelector('[data-act="cut"]').disabled = !hasSel || !!el.readOnly;
    m.querySelector('[data-act="paste"]').disabled = !!el.readOnly;
    m.querySelector('[data-act="all"]').disabled = !String(el.value || "").length;
    m.hidden = false;
    const mw = m.offsetWidth || 124, mh = m.offsetHeight || 138;
    const x = Math.min(window.innerWidth - mw - 8, Math.max(8, e.clientX));
    const y = Math.min(window.innerHeight - mh - 8, Math.max(8, e.clientY));
    m.style.left = x + "px";
    m.style.top = y + "px";
  });

  document.addEventListener("pointerdown", e => {
    if (menuEl && !menuEl.hidden && !menuEl.contains(e.target)) closeMenu();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && menuEl && !menuEl.hidden) closeMenu();
  });
  window.addEventListener("blur", closeMenu);
  window.addEventListener("scroll", closeMenu, true);
})();

(async function boot() {
  await initPersistence();
  ensureUsageTenureRecorded();
  await restoreAI();
  if (typeof refreshVisualPackStatus === "function") await refreshVisualPackStatus();

  if (!getAllSubjects().some(x => x.id === state.subject)) {
    if (state.subject === "cet4_listening") state.subject = "cet4_merged_full";
    else if (state.subject === "kaoyan_en1") state.subject = "kaoyan_en1_full";
    else state.subject = "cet6_merged_full";
  }

  const isFirstRun = typeof needsFirstLaunchFlow === "function" && needsFirstLaunchFlow();
  const hasMode = !!(state.defaultScheduleMode || (function () { try { return localStorage.getItem("dingdeck_mode_chosen_v1"); } catch (e) { return null; } })());

  if (isFirstRun && !hasMode && typeof openModeWelcomeScreen === "function") {
    // Open Mode Welcome BEFORE lifting curtain or rendering stage -> ZERO flash of main word card!
    openModeWelcomeScreen(true);
    dismissBootCurtain();
    buildBottomCarousel();
    await switchSubject(state.subject || "cet6_merged_full", true, true);
    if (typeof window.initSyncEngine === "function") window.initSyncEngine();
    return;
  }

  if (typeof initDailyBriefOnBoot === "function") initDailyBriefOnBoot();
  buildBottomCarousel();
  await switchSubject(state.subject || "cet6_merged_full", true, true);
  if (typeof window.initSyncEngine === "function") window.initSyncEngine();
  if (isFirstRun && typeof maybeStartFirstLaunchOnboarding === "function") {
    maybeStartFirstLaunchOnboarding(true);
  }
  dismissBootCurtain();
})();
