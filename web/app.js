/* DingDeck (叮卡·全科词题速刷台) Multi-Subject Study Engine v2.7.0 */
const STORAGE_KEY = "examsprint_state_v1";
const SUBJECT_LIST = [
  { id: "cet6", label: "英语六级", ico: "六", color: "#1F4E79", total: 800, tag: "精选800词+60僻义", desc: "1990–2026 99套真题精选冲刺 · 自由记忆与严格顺延", type: "vocab" },
  { id: "cet6_merged_full", label: "六级卷听全量", ico: "合", color: "#1D4ED8", total: 6958, tag: "6958词·卷听合并", desc: "1990–2026 六级99套卷面+103套听力全量去重合并（按总词频降序）", type: "vocab", fullMode: true },
  { id: "cet6_full", label: "六级全量词频", ico: "全", color: "#0369A1", total: 6201, tag: "6201词·频次降序", desc: "1990–2026 99套六级历年真题完整全量词库（按词频降序）", type: "vocab", fullMode: true },
  { id: "cet6_listening", label: "六级听力全量", ico: "听", color: "#0284C7", total: 4503, tag: "4503词·103套音频", desc: "1991–2026 103套六级真题听力完整全量词库（按词频降序）", type: "vocab", fullMode: true },
  { id: "cet4_listening", label: "四级听力全量", ico: "四", color: "#0891B2", total: 1992, tag: "1992词·42套音频", desc: "1993–2026 42套四级真题听力完整全量词库（按词频降序）", type: "vocab", fullMode: true },
  { id: "kaoyan_en1", label: "考研英一", ico: "英", color: "#4F46E5", total: 800, tag: "精选800词+50僻义", desc: "1986–2026 历年全量真题精选冲刺 · 刷卡/四选一/扫词表", type: "vocab" },
  { id: "kaoyan_en1_full", label: "英一全量词频", ico: "一", color: "#6D28D9", total: 4033, tag: "4033词·频次降序", desc: "1986–2026 考研英语一历年真题完整全量词库（按词频降序）", type: "vocab", fullMode: true },
  { id: "kaoyan_en2_full", label: "英二全量词频", ico: "二", color: "#7C3AED", total: 2259, tag: "2259词·频次降序", desc: "2010–2026 考研英语二历年真题完整全量词库（按词频降序）", type: "vocab", fullMode: true },
  { id: "math1", label: "考研数一", ico: "数", color: "#0D9488", total: 66, tag: "66题·选/填/大题", desc: "3套全真母题卷 · 100%验算 · 题型自由开关", type: "quiz" },
  { id: "control816", label: "自控原理816", ico: "控", color: "#D97706", total: 63, tag: "63题·选/简/绘图", desc: "重交816 3套卷 · 含13张高清工程配图与公式卡", type: "quiz" },
  { id: "politics", label: "考研政治", ico: "政", color: "#DC2626", total: 114, tag: "114题·单/多/分析", desc: "3套冲刺卷含2025时政 · 单选/多选/大题开关", type: "quiz" },
];

let DATA_CACHE = {};
let SERVER_MODE = false;
let ANDROID_MODE = (typeof window.AndroidBridge === "object" && window.AndroidBridge !== null);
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
let cardMode = "hidden"; // 'hidden' | 'brief' | 'full'
let cardSwipeDidMove = false;
let cardEnterAnim = ""; // '' | 'anim-from-left' | 'anim-from-right'
let waitingNext = null; // null | { level: 'mid' | 'no' } — 模糊/不认识常驻释义，待再次单击音量下键切下一词！
let layoutEditMode = false;
let deskLayoutEditMode = false;
let zenAnimTimer = null;
let zenAnimSeq = 0;

function getAllSubjects() {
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
  return [...SUBJECT_LIST, ...custom];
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
  // 安卓端优先走原生 AudioTrack PCM 铃声：零延迟、不依赖首次触屏即可直接用音量下键叮叮叮！
  if (ANDROID_MODE && typeof window.AndroidBridge.playSfx === "function") {
    try { window.AndroidBridge.playSfx(kind); return; } catch (e) {}
  }
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const volScale = Math.max(0.02, Math.min(1.0, (Number(state.volume ?? 75)) / 100));
    if (kind === "ok") {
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
    } else if (kind === "mid") {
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
    } else if (kind === "no") {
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
  subject: "cet6",
  uiStyle: "card", // 'card' | 'immersive'
  autoFocusMode: true, // Desktop: auto-collapse surrounding rails & scale up study stage upon first rating/answer
  onlineCustomBg: true,
  onboardingDone: false,
  dark: false,
  sfx: true,
  volKey: true,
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
  customDecks: [],
  vocabUI: {
    cet6: { day: "d1", sub: "all", mode: "card" },
    cet6_merged_full: { day: "all", sub: "all", mode: "card" },
    cet6_full: { day: "all", sub: "all", mode: "card" },
    cet6_listening: { day: "all", sub: "all", mode: "card" },
    cet4_listening: { day: "all", sub: "all", mode: "card" },
    kaoyan_en1: { day: "d1", sub: "all", mode: "card" },
    kaoyan_en1_full: { day: "all", sub: "all", mode: "card" },
    kaoyan_en2_full: { day: "all", sub: "all", mode: "card" },
  },
  vocabProg: {
    cet6: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    cet6_merged_full: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    cet6_full: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    cet6_listening: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    cet4_listening: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    kaoyan_en1: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    kaoyan_en1_full: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
    kaoyan_en2_full: { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} },
  },
  quizUI: {
    math1: { view: "practice", setFilter: "all", types: { choice: true, fill: true, big: false } },
    control816: { view: "practice", setFilter: "all", types: { choice: true, short: true, big: false, plot: false } },
    politics: { view: "practice", setFilter: "all", types: { single: true, multi: true, big: false } },
  },
  quizProg: {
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
let listLimit = 150;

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
  for (const k of ["subject", "uiStyle", "autoFocusMode", "onlineCustomBg", "onboardingDone", "modeChosen", "defaultScheduleMode", "dailyBriefMeta", "dark", "sfx", "volKey", "hapticTouch", "hapticVol", "volume", "daily", "briefRevealMs", "slideAnimMs", "cardSlideStyle", "animMaster", "animCardSlide", "animZenMorph", "animBackdrop", "animUiMicro", "autoSpeak", "accent", "listMasked"]) {
    if (saved[k] !== undefined) state[k] = saved[k];
  }
  if (readExamCountdowns(saved.examCountdowns)) state.examCountdowns = saved.examCountdowns;
  if (saved.layout && typeof saved.layout === "object") {
    state.layout = Object.assign({ order: "prev-top", dockPos: 38 }, saved.layout);
  }
  if (saved.deskZenLayout && typeof saved.deskZenLayout === "object") {
    state.deskZenLayout = Object.assign({ x: 9, y: 10, w: 82, h: 78 }, saved.deskZenLayout);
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

function saveState() {
  let localOk = true;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { localOk = false; }
  if (ANDROID_MODE) {
    try {
      const ok = window.AndroidBridge.saveProgress(JSON.stringify(state));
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

async function loadSubjectData(id) {
  if (DATA_CACHE[id]) return DATA_CACHE[id];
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
    if (carouselSuppress) return;
    clearTimeout(carouselScrollTimer);
    carouselScrollTimer = setTimeout(() => {
      if (carouselSuppress || !wrap.clientWidth) return;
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
  if (typeof lpRegenOpen !== "undefined") lpRegenOpen = false;
  state.subject = id;
  listSearch = "";
  listLimit = 150;
  if (isVocabSubject()) ensureVocabState(id);
  else if (!state.quizUI[id]) initializeQuizDeck(state.customDecks.find(d => d.id === id));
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
  showKeyToast(state.briefRevealMs === 0 ? "已关闭秒懂后释义停留（直接切下一词）" : `秒懂后释义停留：${formatBriefRevealLabel(state.briefRevealMs)}`, "ok");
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

function cleanupPptGhost() {
  clearTimeout(activePptTimer);
  activePptTimer = null;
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
  if (!isVocabSubject() || !ui || ui.mode !== "card") return null;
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
  activePptGhost = ghost;
  return { ghost, useWholeStage, outX, inStartX, seq: ++pptSlideSeq };
}

function animatePptPush(snap) {
  if (!snap || snap.seq !== pptSlideSeq) return;
  const durMs = getSlideAnimMs();
  if (durMs <= 0) { cleanupPptGhost(); return; }
  const inEl = snap.useWholeStage ? document.getElementById("stage") : document.getElementById("vocabCardEl");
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
    activePptTimer = setTimeout(() => {
      if (snap.seq !== pptSlideSeq) return;
      cleanupPptGhost();
    }, durMs + 30);
  });
}

function flushPendingVocabCommit() {
  if (pendingCommit) {
    clearTimeout(pendingCommit.timer);
    const { level: lv, stamp } = pendingCommit;
    const src = pendingCommit.source || "touch";
    pendingCommit = null;
    const snap = capturePptOutgoingGhost("next");
    if (!snap && isCardSlideAnimEnabled() && state.cardSlideStyle === "text-fade") {
      cardEnterAnim = "card-inner-in-right";
    }
    commitVocabCardNow(lv, true, src, stamp);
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
  if (window.dailyBriefOpen && typeof dismissDailyBrief === "function") {
    dismissDailyBrief("vol", true);
    return;
  }
  if (!prepareStudyInput()) return;

  if (isVocabSubject()) {
    const ui = state.vocabUI[state.subject];
    if (ui.mode !== "card" || (!queue.length && historyCursor < 0)) return;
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
  if (isVocabSubject() && state.vocabUI[state.subject].mode === "card") {
    const curItem = historyCursor >= 0 ? vocabHistory[historyCursor]?.item : queue[0];
    if (!curItem) return;
    if (c >= 3) {
      goHistoryForward("vol");
    } else if (c === 2) {
      goHistoryBack("vol");
    } else {
      if (cardMode === "full") {
        cardMode = historyCursor >= 0 ? "brief" : "hidden";
        showKeyToast("已隐藏释义", "");
      } else {
        cardMode = "full";
        showKeyToast("显示释义与例句", "");
      }
      playSfx("flip"); haptic("flip", "vol");
      renderCurrentSubject();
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

function changeVocabSort(mode) {
  if (!isVocabSubject()) return;
  const ui = state.vocabUI[state.subject];
  ui.sort = (mode === "asc" || mode === "rand") ? mode : "desc";
  if (ui.sort === "rand") {
    ui.randSeed = ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) || 1337;
  }
  listLimit = 150;
  playSfx("flip");
  saveState();
  rebuildCurrentQueue(false);
  const label = ui.sort === "asc" ? "词频升序 ↑" : (ui.sort === "rand" ? "随机乱序 🔀" : "词频降序 ↓");
  showKeyToast(`已切换「${label}」，已同步至扫词表、刷卡与四选一`, "ok");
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
  const sortMode = ui.sort || "desc";

  let revItems = [];
  let newItems = [];
  let items = [];
  const seen = new Set();

  if (tab.id === "all") {
    data.vocab.forEach(x => items.push({ ...x, uid: "v_" + x.r, kind: "all" }));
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

  const hasBoth = revItems.length > 0 && newItems.length > 0;
  let filtered;
  if (hasBoth) {
    if (sortMode === "rand") {
      if (!ui.randSeed) ui.randSeed = ((Date.now() ^ 0x5A17) >>> 0) || 1337;
      filtered = seededShuffle(items, ui.randSeed);
    } else if (sortMode === "asc") {
      filtered = (typeof interleaveRevAndNew === "function")
        ? interleaveRevAndNew(revItems.slice().reverse(), newItems.slice().reverse())
        : revItems.slice().reverse().concat(newItems.slice().reverse());
    } else {
      // Organic interleaved mixing of reviews & new words (潜移默化混刷)
      filtered = (typeof interleaveRevAndNew === "function")
        ? interleaveRevAndNew(revItems, newItems)
        : items;
    }
  } else {
    filtered = items;
    if (sortMode === "asc") {
      filtered = filtered.slice().reverse();
    } else if (sortMode === "rand") {
      if (!ui.randSeed) ui.randSeed = ((Date.now() ^ 0x5A17) >>> 0) || 1337;
      filtered = seededShuffle(filtered, ui.randSeed);
    }
  }
  return { tab, tabs, planMeta, filtered };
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

function onVocabCardTap() {
  if (cardSwipeDidMove) { cardSwipeDidMove = false; return; }
  // 如果正处在秒懂简明释义停留期，点击卡片立刻暂停切词并展开例句详情方便核对！
  if (pendingCommit) {
    if (pendingCommit.phase === "slide") return;
    clearTimeout(pendingCommit.timer);
    pendingCommit = null;
    cardMode = "full";
    playSfx("flip");
    renderCurrentSubject();
    return;
  }
  if (historyCursor >= 0) {
    // 回看历史单词：在「简明中文(不变形)」与「展开例句详情」之间切换
    cardMode = (cardMode === "full") ? "brief" : "full";
  } else {
    // 当前待刷单词：点击展开释义与例句，再次点击隐藏！
    cardMode = (cardMode === "full") ? "hidden" : "full";
  }
  playSfx("flip");
  renderCurrentSubject();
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
      <div class="bar"><div class="bar-fill" style="width:${pct}%;background:${metrics ? progressColor(metrics) : "var(--primary)"}"></div></div>
    </div>`;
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
        <button class="${ui.mode==='card'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;cardMode='hidden';state.vocabUI[state.subject].mode='card';saveState();renderCurrentSubject()">刷卡记忆</button>
        <button class="${ui.mode==='quiz'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;cardMode='hidden';state.vocabUI[state.subject].mode='quiz';saveState();renderCurrentSubject()">四选一</button>
        <button class="${ui.mode==='list'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;cardMode='hidden';state.vocabUI[state.subject].mode='list';saveState();renderCurrentSubject()">扫词表</button>
        <button class="${ui.mode==='reading'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;startGroupReadingExam(false)">阅读卷</button>
      </div>`;
  }

  const st = document.getElementById("stage");
  if (st) {
    st.classList.toggle("wide-stage", ui.mode === "list" || ui.mode === "reading");
    st.classList.remove("lp-wide");
  }
  document.body.classList.remove("desk-lp-mode");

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
    kc.innerHTML = `
      <div class="ins-title-row" style="margin-bottom:6px"><span class="ins-title">🎮 电竞手感快捷键</span></div>
      <div class="key-grid">
        <div class="key-item"><kbd class="kbd">Q</kbd><kbd class="kbd">W</kbd><kbd class="kbd">E</kbd><span>标难易</span></div>
        <div class="key-item"><kbd class="kbd">A</kbd><kbd class="kbd">D</kbd><span>上/下翻词</span></div>
        <div class="key-item"><kbd class="kbd">S</kbd><kbd class="kbd">空格</kbd><span>显隐释义</span></div>
        <div class="key-item"><kbd class="kbd">R</kbd><span>读词</span><kbd class="kbd">F</kbd><span>例句</span></div>
        <div class="key-item"><kbd class="kbd">G</kbd><span>回到最新词</span></div>
        <div class="key-item"><kbd class="kbd">Z</kbd><span>撤回</span><kbd class="kbd">Esc</kbd><span>侧栏</span></div>
      </div>`;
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
  const viewName = planTab ? `<span class="crumb-status-pill ${dayToggleClass(planTab)}">${esc(planTab.title)} · ${esc(planTab.detailLabel)}${dayBadge(planTab)}</span>` : ui.view === "scan" ? "扫卷模式" : (ui.view === "wrong" ? "错题本" : (ui.view === "cheatsheet" ? (data.isBook ? "教材目录与自测" : "学习路径与总览") : "章节练习"));
  if (crumb) crumb.innerHTML = `${esc(data.name)}<span>/</span>${viewName}`;
  const dr = document.getElementById("deskTopRight");
  if (dr) {
    dr.innerHTML = `
      ${ui.view === "practice" ? `
        <select class="pill-btn" style="margin-right:6px" onchange="setQuizSetFilter(this.value)">
          <option value="all" ${ui.setFilter==='all'?'selected':''}>全部 ${setNames.length} 套卷</option>
          ${setNames.map(sn => `<option value="${esc(sn)}" ${ui.setFilter===sn?'selected':''}>${esc(sn)}</option>`).join("")}
        </select>` : ""}
      <div class="seg">
        <button class="${ui.view==='plan'?'active':''}" onclick="setQuizView('plan')">刷题模式</button>
        <button class="${ui.view==='scan'?'active':''}" onclick="setQuizView('scan')">扫卷模式</button>
        <button class="${ui.view==='wrong'?'active':''}" onclick="setQuizView('wrong')">错题本${wrongCnt ? ` (${wrongCnt})` : ''}</button>
        <button class="${ui.view==='cheatsheet'?'active':''}" onclick="setQuizView('cheatsheet')">${data.isBook ? '目录与自测' : '学习路径'}</button>
      </div>`;
  }

  const isLpStudio = ui.view === "cheatsheet" && !data.isBook;
  const st = document.getElementById("stage");
  if (st) {
    st.classList.toggle("wide-stage", ui.view === "cheatsheet" || ui.view === "scan");
    st.classList.toggle("lp-wide", isLpStudio);
  }
  document.body.classList.toggle("desk-lp-mode", isLpStudio);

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
    kc.innerHTML = `
      <div class="ins-title-row" style="margin-bottom:6px"><span class="ins-title">刷题提示</span></div>
      <div style="font-size:11.5px;color:var(--muted);line-height:1.6">
        • 题卡右滑回看，左滑返回当前题<br>
        • 错题会保留，再次答对也能回顾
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

function transitionToNextVocabCard(level, silent, source = "touch", stamp = vocabRatingStamp()) {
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
        stamp,
        source,
        phase: "slide",
        timer: setTimeout(() => {
          pendingCommit = null;
          cardEnterAnim = "card-inner-in-right";
          commitVocabCardNow(level, true, source, stamp);
        }, outMs),
      };
      return;
    }
  }
  // 风格 A：PPT 同款整卡双卡同步推入（或关闭动效时直接瞬切）
  const snap = capturePptOutgoingGhost("next");
  cardEnterAnim = "";
  commitVocabCardNow(level, true, source, stamp);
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
  if (!skipFlash && ui.mode === "card" && (level === "mid" || level === "no")) {
    if (!silent) {
      playSfx(level);
      haptic(level, source);
    }
    cardMode = "full";
    waitingNext = { level };
    renderCurrentSubject();
    return;
  }

  // 【秒懂】：按用户设置的停留时长（默认 0.55 秒；0 秒则关闭）先展示简明中文，再以 PPT 平滑推入滑出切下一词！
  const briefMs = getBriefRevealMs();
  if (!skipFlash && ui.mode === "card" && cardMode === "hidden" && briefMs > 0) {
    if (!silent) {
      playSfx(level);
      haptic(level, source);
    }
    cardMode = "brief";
    renderCurrentSubject();
    const stamp = vocabRatingStamp();
    pendingCommit = {
      level,
      stamp,
      source,
      phase: "brief",
      timer: setTimeout(() => {
        pendingCommit = null;
        transitionToNextVocabCard(level, true, source, stamp);
      }, briefMs),
    };
    return;
  }
  if (!skipFlash && ui.mode === "card") {
    transitionToNextVocabCard(level, silent, source);
    return;
  }
  commitVocabCardNow(level, silent, source);
}

function commitVocabCardNow(level, silent, source = "touch", stamp) {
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

  const activeDayMatch = String(ui.day || "").match(/^d(\d+)$/);
  const activeDayNum = activeDayMatch ? Number(activeDayMatch[1]) : 0;
  const srsSnap = (typeof recordVocabSrsRating === "function")
    ? recordVocabSrsRating(state.subject, data, item, level, activeDayNum, stamp)
    : null;

  const rec = {
    item,
    level,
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

  if (level === "ok") {
    prog.dayDone[doneKey][item.uid] = 1;
    prog.mastered[item.uid] = 1;
    if (ui.day === "wrong") delete prog.wrong[item.uid];
  } else if (level === "mid") {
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
  revealed = false;
  quizAnswered = false;
  if (rollingStudyDate || checkStudyDate()) return;
  prepareVocabQuizOpts(data);
  renderCurrentSubject();
  if (ui.mode !== "list" && queue.length && state.autoSpeak) {
    setTimeout(() => speakWord(queue[0].w), 120);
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
    setTimeout(() => {
      if (queue[0] === picked && quizAnswered) markVocabCard("ok", true, true, "touch");
    }, 420);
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
  if (ui.view === "cheatsheet" || ui.view === "scan") return [];
  let list = data.questions;
  if (ui.view === "wrong") list = list.filter(q => prog.wrong[q.id]);
  else if (ui.view === "practice") {
    list = list.filter(q => ui.types[q.qtype]);
    if (ui.setFilter !== "all") list = list.filter(q => q.set === ui.setFilter);
  }
  return list;
}

function toggleQuizType(tid) { state.quizUI[state.subject].types[tid] = !state.quizUI[state.subject].types[tid]; playSfx("flip"); saveState(); rebuildCurrentQueue(false); }
function setQuizView(v) { if (typeof resetLpGraphUiState === "function") resetLpGraphUiState(); state.quizUI[state.subject].view = v==='due'?'plan':v; playSfx("flip"); saveState(); rebuildCurrentQueue(false); }
function setQuizSetFilter(sf) { state.quizUI[state.subject].setFilter = sf; saveState(); rebuildCurrentQueue(false); }

function selectQuizOption(key) {
  if (quizTrail.live) return;
  if (checkStudyDate()) return;
  if (quizAnswered || !queue.length) return;
  const q = queue[0];
  if (!q.options?.[key] || !/^[A-Z]$/.test(key)) return;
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
}

function markSubjectiveQ(ok, source = "touch") {
  if (quizTrail.live) return;
  if (checkStudyDate()) return;
  if (!queue.length) return;
  beginStudyAnswer();
  playSfx(ok ? "ok" : "no");
  haptic(ok ? "ok" : "no", source);
  rememberQuizFrame(ok);
  const q = queue.shift();
  const prog = state.quizProg[state.subject];
  if (ok) { prog.done[q.id] = 1; }
  else { prog.wrong[q.id] = 1; delete prog.done[q.id]; queue.splice(Math.min(queue.length, 3), 0, q); }
  commitTopicUse(state.subject, q.id);
  if (typeof recordQuizSrsOutcome === "function") recordQuizSrsOutcome(state.subject, q.id, ok);
  saveState();
  solutionDraft = null;
  revealed = false; hintOpen = false; quizAnswered = false; multiSelected.clear();
  renderQuizTurn(1);
}

function nextAfterObjective(wasWrong) {
  if (checkStudyDate() || quizTrail.live || !queue.length || !quizAnswered) return;
  rememberQuizFrame(!wasWrong);
  const q = queue.shift();
  solutionDraft = null;
  if (wasWrong) queue.splice(Math.min(queue.length, 4), 0, q);
  revealed = false; hintOpen = false; quizAnswered = false; multiSelected.clear();
  renderQuizTurn(1);
}

/* ==================== QUEUE & RENDER ORCHESTRATOR ==================== */
function rebuildCurrentQueue(resetDone, resume = null) {
  const data = DATA_CACHE[state.subject];
  if (!data) return;
  cleanupPptGhost();
  flushPendingVocabCommit();
  waitingNext = null; activeReadingPaper = null; solutionDraft = null;
  if (typeof resetLpGraphUiState === "function") resetLpGraphUiState();
  revealed = false; hintOpen = false; quizAnswered = false; multiSelected.clear();
  vocabHistory = []; historyCursor = -1; lastVocabRecord = null; cardMode = "hidden";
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
    if (!window.dailyBriefOpen && ui.mode !== "list" && queue.length && state.autoSpeak) speakWord(queue[0].w);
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
  if (window.dailyBriefOpen && !briefNow) window.dailyBriefOpen = false;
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
  jump.onclick = () => card.scrollTo({top:atAnswer()?0:Math.max(0,top()-12),
    behavior:state.animMaster===false || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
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
  document.getElementById("progBar").style.width = (filtered.length ? Math.round(doneCnt * 100 / filtered.length) : 0) + "%";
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
      <button class="day-toggle-btn ${toggleStCls} ${dayDrawerOpen ? 'open' : ''}" aria-expanded="${dayDrawerOpen}" onclick="toggleDayDrawer()">
        <span class="dt-label">${esc(tab.title)} · ${esc(toggleDetail)}${toggleExt}</span>
        <span class="arrow">▾</span>
      </button>
      <div class="seg">
        <button class="${ui.mode==='card'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;cardMode='hidden';state.vocabUI[state.subject].mode='card';saveState();renderCurrentSubject()">刷卡</button>
        <button class="${ui.mode==='quiz'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;cardMode='hidden';state.vocabUI[state.subject].mode='quiz';saveState();renderCurrentSubject()">四选一</button>
        <button class="${ui.mode==='list'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;cardMode='hidden';state.vocabUI[state.subject].mode='list';saveState();renderCurrentSubject()">扫词表</button>
        <button class="${ui.mode==='reading'?'active':''}" onclick="flushPendingVocabCommit();waitingNext=null;historyCursor=-1;startGroupReadingExam(false)">阅读卷</button>
      </div>
      ${!inStudyPlan(state.subject) ? '<button class="quick-plan-pill" onclick="quickJoinCurrentPlan()">＋ 加入计划</button>' : ''}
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
  st.classList.toggle("imm-desk-vocab-stage", ui.mode === "card" && (queue.length > 0 || historyCursor >= 0));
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
      </div>` : (show.length > 50 ? `<div style="padding:12px;text-align:center;font-size:12px;color:var(--muted)">已全部显示 共 ${show.length} 词（${ui.sort==='asc'?'按真题词频升序排列':(ui.sort==='rand'?'当前为随机乱序 · 与刷卡/四选一同步':'按真题词频严格降序')}）</div>` : ""))
      : `<div style="padding:26px;text-align:center;color:var(--muted)">无匹配词条</div>`);

    const existingInput = st.querySelector(".search-in");
    const existingWrap = st.querySelector(".list-wrap");
    if (existingInput && existingWrap && document.activeElement === existingInput) {
      existingWrap.innerHTML = buildListItemsHtml();
      const cntEl = st.querySelector(".list-count-pill");
      if (cntEl) cntEl.textContent = `${show.length} 词`;
    } else {
      const sortMode = ui.sort || "desc";
      st.innerHTML = `
        <div class="list-tools">
          <input class="search-in" placeholder="搜索英文或中文（共 ${filtered.length} 词）..." value="${esc(listSearch)}" oninput="listSearch=this.value;listLimit=150;renderCurrentSubject()">
          <select class="list-sort-sel" id="selListSort" title="切换排序（同步应用于扫词表、刷卡与四选一）" onchange="changeVocabSort(this.value)">
            <option value="desc" ${sortMode==='desc'?'selected':''}>词频降序 ↓</option>
            <option value="asc" ${sortMode==='asc'?'selected':''}>词频升序 ↑</option>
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

  if (ui.mode === "card") {
    const exBlock = item.ex ? `
      <div class="example-box">
        <div class="ex-en">
          <span>${highlightWordInEx(item.ex, item.w)}</span>
          <button class="ex-speak" onclick="event.stopPropagation();speakWord('${esc(item.ex).replace(/'/g,"\\'")}')">读例句</button>
        </div>
        ${item.ex_cn ? `<div class="ex-cn">${esc(item.ex_cn)}</div>` : ""}
      </div>` : "";

    let bodyHtml = "";
    if (cardMode === "full") {
      bodyHtml = `<div class="reveal-box">
        <div class="meaning"><span class="pos-pill sm">${esc(posTag)}</span>${esc(item.m)}</div>
        ${exBlock}
        ${item.c ? `<div class="colloc">${esc(item.c)}</div>` : ""}
      </div>`;
    } else if (cardMode === "brief") {
      bodyHtml = `<div class="brief-box">
        <div class="brief-mean"><span class="pos-pill sm">${esc(posTag)}</span>${esc(item.m)}</div>
        <div class="brief-tip">${inHistory ? "单击卡片展开例句详情 · 点击下方按钮可修改选项" : ""}</div>
      </div>`;
    } else {
      bodyHtml = `<div class="reveal-hint">轻点卡片展开/隐藏释义与例句${vocabHistory.length ? " · 右滑回看上一词" : ""}</div>`;
    }

    const chosenLv = inHistory ? histRec.level : "";
    const footHtml = inHistory
      ? `<div class="card-foot-bar">
          <span>正在回看 · 第 ${stepsBack} / ${vocabHistory.length} 词 · ${ANDROID_MODE ? "右滑更早 / 左滑较新" : "A / ← 更早 · D / → 较新"}</span>
        </div>`
      : `<div class="card-foot-bar">
          <span>剩余待刷：${queue.length} 词${vocabHistory.length ? (ANDROID_MODE ? " · → 右滑回看上一词" : " · A / ← 回看上一词") : ""}</span>
        </div>`;

    const enterCls = cardEnterAnim;
    cardEnterAnim = "";

    const prevBlock = lastVocabRecord ? (() => {
      const r = lastVocabRecord, pItem = r.item;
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
              <button class="pw-btn undo" onclick="undoLastVocab()">↺ 撤回</button>
            </div>
          </div>
          <div class="pw-mean">${esc(pItem.m)}</div>
          ${exLine ? `<div class="pw-ex">${esc(exLine)}</div>` : ""}
        </div>`;
    })() : `<div class="prev-word-card empty" id="prevCardDragEl"><span class="drag-badge">上一词区（可点击顶部互换）</span>上一词释义将固定显示在这里 · 卡片右滑可回看并修改选项</div>`;

    const dockBlock = (waitingNext && !inHistory) ? `
      <div class="hold-next-wrap" id="dockDragEl">
        <div class="hold-status-row">
          <span class="hold-pill ${waitingNext.level}">${waitingNext.level === 'mid' ? '~ 已标模糊（9张后再测）' : '✕ 已标不认识（4张后回炉+进错词本）'}</span>
          <span>请先安心记牢释义与例句</span>
        </div>
        <button class="hold-next-btn" onclick="confirmWaitingNext()">
          记好了，继续下一词 →
          <small>${ANDROID_MODE && state.volKey ? '单击音量下键直接切换下一个单词' : '按 空格 / Enter 或点击此按钮继续'}</small>
        </button>
      </div>` : `
      <div class="dock ${inHistory ? 'in-history' : ''}" id="dockDragEl">
        <span class="drag-badge">⠿ 上下拖动调整三键高度</span>
        <button class="act-btn btn-no ${chosenLv==='no'?'chosen':''}" onclick="markVocabCard('no')">${chosenLv==='no'?'✓ 不认识':'不认识'}<small>${chosenLv==='no'?'当前已选':(ANDROID_MODE?'常驻记忆 · 3击':'4张后回炉')}</small></button>
        <button class="act-btn btn-mid ${chosenLv==='mid'?'chosen':''}" onclick="markVocabCard('mid')">${chosenLv==='mid'?'✓ 模糊':'模糊'}<small>${chosenLv==='mid'?'当前已选':(ANDROID_MODE?'常驻记忆 · 2击':'9张后再测')}</small></button>
        <button class="act-btn btn-ok ${chosenLv==='ok'?'chosen':''}" onclick="markVocabCard('ok')">${chosenLv==='ok'?'✓ 秒懂':'秒懂'}<small>${chosenLv==='ok'?'当前已选':(ANDROID_MODE?'叮！过关 · 1击':'叮！过关')}</small></button>
      </div>`;

    const backLatestHtml = inHistory ? `
      <button class="back-latest-btn" onclick="exitHistoryMode()">
        <span class="blb-main">${queue.length ? "⏭ 回到最新词" : "⏭ 返回通关总结页"}</span>
        <span class="blb-meta">${queue.length ? `距最新 ${stepsBack} 词` : `共 ${vocabHistory.length} 词`}<kbd class="kbd blb-kbd">G</kbd></span>
      </button>` : "";

    const isInnerTextAnim = enterCls === "card-inner-in-right" || enterCls === "card-inner-in-left";
    const cardAnimCls = isInnerTextAnim ? "" : enterCls;
    const innerAnimCls = isInnerTextAnim ? enterCls : "";

    st.innerHTML = `
      <div class="zen-top-spacer"></div>
      <div class="card imm-vocab-card ${inHistory ? 'history-card' : ''} ${cardAnimCls}" id="vocabCardEl" style="cursor:pointer" onclick="onVocabCardTap()">
        <div class="${innerAnimCls}">
          <div class="card-top">${kindBadge}<span class="imm-scene-tag" id="immSceneCaption">SCENE</span>${rankBadge}</div>
          <div class="word-area">
            <div class="word-text">${esc(item.w)}</div>
            <div class="word-sub"><span class="pos-pill">${esc(posTag)}</span><button class="speak-btn" onclick="event.stopPropagation();speakWord('${esc(item.w).replace(/'/g,"\\'")}')">朗读发音</button></div>
          </div>
          ${bodyHtml}
        </div>
        ${footHtml}
      </div>
      <div class="dock-spacer-top"></div>
      ${dockBlock}
      ${backLatestHtml}
      <div class="vol-hint-bar">${ANDROID_MODE && state.volKey
        ? (inHistory ? "回看中：下键1/2/3改选 · 上键2上词/3下词 · 或点上方「回到最新词」" : "音量下：1秒懂 · 2模糊 · 3不认识 ｜ 音量上：1显隐 · 2上词 · 3下词")
        : (inHistory ? "回看修改中：Q/W/E 改选 · A/D 上下翻词 · G 回到最新词 · S/空格显隐" : "🎮 Q不认识 · W模糊 · E秒懂 ｜ A/D上下翻词 · S/空格显隐 · R读词 · F读例句 · Z撤回")}</div>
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
    const L = ["A", "B", "C", "D"];
    st.innerHTML = `
      <div class="card">
        <div>
          <div class="card-top">${kindBadge}${rankBadge}</div>
          <div class="word-area" style="padding:10px 4px 4px">
            <div class="word-text" style="font-size:30px">${esc(item.w)}</div>
            <div class="word-sub"><span class="pos-pill">${esc(posTag)}</span><button class="speak-btn" onclick="speakWord('${esc(item.w).replace(/'/g,"\\'")}')">朗读发音</button></div>
          </div>
          <div class="quiz-opts">
            ${quizOptions.map((o, i) => `<button class="q-opt" onclick="chooseVocabQuiz(${i})"><b>${L[i]}.</b> ${esc(o.m)}</button>`).join("")}
          </div>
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

  document.getElementById("subToolbar").innerHTML = `
    <div class="control-row">
      ${ui.view === 'plan' ? quizDayToggleHtml(data) : ''}
      <div class="seg quiz-view-tabs">
        <button class="${ui.view==='plan'?'active':''}" onclick="setQuizView('plan')">刷题模式</button>
        <button class="${ui.view==='scan'?'active':''}" onclick="setQuizView('scan')">扫卷模式</button>
        <button class="${ui.view==='wrong'?'active':''}" onclick="setQuizView('wrong')">错题本 (${wrongCnt})</button>
        <button class="${ui.view==='cheatsheet'?'active':''}" onclick="setQuizView('cheatsheet')">${data.isBook?'目录与自测':'学习路径'}</button>
      </div>
      ${!inStudyPlan(state.subject) ? '<button class="quick-plan-pill" onclick="quickJoinCurrentPlan()">＋ 加入计划</button>' : ''}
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
  if (ui.view === 'scan') {
    showScannedPaper(data,ui);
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

  document.getElementById("progWrap").style.display = "block";
  document.getElementById("progLabel").textContent = `${data.name} · ${(ui.view === 'wrong' ? '错题本' : '已选题型')}`;
  document.getElementById("progNums").innerHTML = `已过关 <b>${doneCnt}</b> / <b>${filtered.length}</b> · 错题 <b style="color:var(--red)">${wrongCnt}</b>`;
  document.getElementById("progBar").style.width = (filtered.length ? Math.round(doneCnt * 100 / filtered.length) : 0) + "%";
  showPlanProgress(null);
  if (ui.view === 'plan') {
    const { tab, planMeta } = quizStudyContext(data), m = tab.progress;
    showPlanProgress(tab, planMeta);
    renderDesktopStatsCard(m.totalDone, m.totalTarget, wrongCnt, quizTrail.live?.queue.length ?? queue.length, planTitle(tab, planMeta), m);
  }
  if (typeof shouldRenderDailyBrief === "function" && shouldRenderDailyBrief(data)) {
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
  const isMulti = (q.qtype === "multi");
  const isWrongNow = quizAnswered && pickedKey && (pickedKey !== q.answer);

  let optsHtml = "";
  if (isObj && q.options) {
    optsHtml = `<div class="quiz-opts">` + Object.keys(q.options).filter(k => /^[A-Z]$/.test(k) && q.options[k]).map(k => {
      let cls = "q-opt";
      if (quizAnswered) {
        const inAns = q.answer.includes(k), inPick = pickedKey && pickedKey.includes(k);
        if (inAns) cls += " correct"; else if (inPick && !inAns) cls += " wrong";
      } else if (multiSelected.has(k)) cls += " selected";
      return `<button class="${cls}" data-key="${k}" onclick="selectQuizOption('${k}')"><b>${k}.</b> ${renderMd(q.options[k]).replace(/^<p[^>]*>|<\/p>$/g, "")}</button>`;
    }).join("") + `</div>`;
    if (isMulti && !quizAnswered) optsHtml += `<button class="primary-btn" style="width:100%;margin:4px 0 8px" onclick="submitMultiChoice()">提交多选答案</button>`;
  }

  const qFigsHtml = (q.figures_q && q.figures_q.length) ? `<div class="q-figs">${q.figures_q.map(p => `<img src="${esc(p)}" alt="题图">`).join("")}</div>` : "";
  const aFigsHtml = (q.figures_a && q.figures_a.length) ? `<div class="q-figs">${q.figures_a.map(p => `<img src="${esc(p)}" alt="答案配图">`).join("")}</div>` : "";

  st.innerHTML = `
    <div class="card">
      <div>
        <div class="card-top">
          <span class="badge ${q.is_plot?'rev':'new'}">${esc(importTypes[q.kind] || qtObj.label)}</span>
          <span class="badge">${esc(q.set)} · 第 ${q.qnum} 题</span>
          <span class="badge" style="background:var(--bg);color:var(--muted)">剩余 ${quizTrail.live?.queue.length ?? queue.length} 题</span>
        </div>
        <div class="q-stem">${renderMd(q.stem)}</div>
        ${qFigsHtml}
        ${lessonGraphButton(q)}
        ${solutionPanel(q, prog)}
        ${q.hint ? `
          <button class="hint-toggle" onclick="hintOpen=!hintOpen;playSfx('flip');renderCurrentSubject(${pickedKey ? `'${pickedKey}'` : ""})">
            ${hintOpen ? "▼ 收起零基础公式与解题提示" : "▶ 点击展开本题关键公式与零基础提示（不剧透答案）"}
          </button>
          ${hintOpen ? `<div class="hint-box">${renderMd(q.hint)}</div>` : ""}` : ""}
        ${optsHtml}
        ${revealed ? `
          <div class="exp-box">
            <h4>${isObj ? (isWrongNow ? `答错了（你选 ${esc(pickedKey)}，正确答案：${esc(q.answer)} · 已进错题本）` : `叮！回答正确（标准答案：${esc(q.answer)}）`) : (q.answer ? `标准答案：${renderMd(q.answer).replace(/^<p[^>]*>|<\/p>$/g, "")}` : "标准答案与极致详尽解析")}</h4>
            ${aFigsHtml}
            <div>${renderMd(q.explanation)}</div>
            ${typeof questionVisualHtml === "function" ? questionVisualHtml(q, state.subject) : ""}
          </div>` : ""}
      </div>
    </div>
    <div class="dock ${isObj ? '' : 'two'}">
      ${isObj ? (quizAnswered ? `
        <button class="act-btn btn-full" onclick="nextAfterObjective(${isWrongNow ? 'true' : 'false'})">
          ${isWrongNow ? "看懂解析了，4题后回炉重测 →" : "下一题 →"}
        </button>` : `<button class="act-btn btn-full" style="background:var(--border);color:var(--muted)" disabled>请先点击上方选项作答</button>`)
      : (revealed ? `
        <button class="act-btn btn-no" onclick="markSubjectiveQ(false)">没掌握 / 记不清<small>进错题本，3题后回炉</small></button>
        <button class="act-btn btn-ok" onclick="markSubjectiveQ(true)">思路与答案已掌握<small>叮！标记过关 → 下一题</small></button>`
      : `<button class="act-btn btn-full" onclick="revealed=true;playSfx('flip');renderCurrentSubject()">查看标准答案与零跳步详尽解析</button>`)}
    </div>`;
  renderKatexIn(st);
  if (typeof activateQuestionVisual === "function") activateQuestionVisual(st);
  if (typeof updateImmersiveBackdrop === "function") {
    updateImmersiveBackdrop({ kind: "quiz", subject: state.subject, q, focused: true });
  }
}

/* ==================== SETTINGS & GLOBAL ACTIONS ==================== */
window.__closeAnyModal = function () {
  if (pendingInkPrompt) { closeInkPrompt(); return true; }
  if (document.getElementById("aiModal").classList.contains("open")) { closeAISetup(); return true; }
  const lab = document.getElementById('curveLab');
  if (lab.classList.contains('open')) { lab.dismiss(); return true; }
  if (currentCheck) { closeBookCheck(); return true; }
  if (document.body.classList.contains("ink-work")) { closeHandwriting(); return true; }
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
    st.style.left = "";
    st.style.top = "";
    st.style.width = "";
    st.style.height = "";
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

  // Desktop (>= 960px): True FLIP Geometry Morph so stage smoothly expands from exact pre-Zen box in lockstep with rail collapse!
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

  // Frame 2 (after any synchronous renderCurrentSubject): release inline box & pre-class together for 460ms synchronized morph!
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
      }, 480);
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

  // 1) Measure exact live Zen rect (even if mid-animation)
  const fromRect = st.getBoundingClientRect();

  // 2) Synchronously measure exact resting normal-flow rect without painting a flash
  document.body.classList.add("no-zen-trans");
  document.body.classList.remove("desk-zen", "desk-zen-pre", "desk-zen-exiting", "desk-zen-exiting-start");
  st.style.transition = "";
  st.style.left = "";
  st.style.top = "";
  st.style.width = "";
  st.style.height = "";
  const toRect = st.getBoundingClientRect();

  // 3) Re-pin at fromRect with collapsed rails & Zen typography before first paint
  document.body.classList.add("desk-zen-exiting", "desk-zen-exiting-start");
  st.style.transition = "none";
  st.style.left = fromRect.left + "px";
  st.style.top = fromRect.top + "px";
  st.style.width = fromRect.width + "px";
  st.style.height = fromRect.height + "px";
  void st.offsetWidth;
  document.body.classList.remove("no-zen-trans");
  void st.offsetWidth;

  // 4) Animate rails sliding back in + stage smoothly gliding/shrinking into exact normal-flow toRect!
  requestAnimationFrame(() => {
    if (mySeq !== zenAnimSeq) return;
    document.body.classList.remove("desk-zen-exiting-start");
    st.style.transition = "";
    st.style.left = toRect.left + "px";
    st.style.top = toRect.top + "px";
    st.style.width = toRect.width + "px";
    st.style.height = toRect.height + "px";

    zenAnimTimer = setTimeout(() => {
      if (mySeq !== zenAnimSeq) return;
      clearZenStageInline();
    }, 480);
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
  updateExamSummary();
  showScheduleSettings();
  if (typeof renderSettingsSyncStatus === "function") renderSettingsSyncStatus();
  if (typeof checkDesktopStorageHealth === "function") checkDesktopStorageHealth();
  if (typeof refreshVisualPackStatus === "function") refreshVisualPackStatus();
  document.getElementById("settingsModal").classList.add("open");
}
async function closeSettings() {
  const modal = document.getElementById("settingsModal");
  if (!modal || !modal.classList.contains("open")) return;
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

  if (window.dailyBriefOpen && (e.key === "Enter" || e.code === "Space")) {
    e.preventDefault();
    if (typeof dismissDailyBrief === "function") dismissDailyBrief("touch", true);
    return;
  }

  // Non-vocab quiz subjects: gaming shortcuts for objective & subjective questions
  if (!isVocabSubject()) {
    if (e.key==='ArrowLeft') {e.preventDefault();if(!e.repeat)moveQuizFrame(-1);return;}
    if (quizTrail.live) {
      if(!e.repeat && ['ArrowRight','Enter',' '].includes(e.key)) {e.preventDefault();moveQuizFrame(1);}
      return;
    }
    const uiQ = state.quizUI[state.subject];
    if (!uiQ || uiQ.view === "cheatsheet" || !queue.length) return;
    const q = queue[0];
    const isObj = (q.qtype === "choice" || q.qtype === "single" || q.qtype === "multi");
    if (isObj) {
      if (!quizAnswered && !e.repeat) {
        const map = { "1": "A", "2": "B", "3": "C", "4": "D", a: "A", b: "B", c: "C", d: "D" };
        if (map[k] && q.options && q.options[map[k]]) { e.preventDefault(); selectQuizOption(map[k]); }
        else if (q.qtype === "multi" && (e.code === "Space" || e.key === "Enter")) { e.preventDefault(); submitMultiChoice(); }
      } else if (quizAnswered && !e.repeat && (e.code === "Space" || e.key === "Enter" || k === "d" || e.key === "ArrowRight")) {
        e.preventDefault();
        const nextBtn = document.querySelector(".dock .btn-full");
        if (nextBtn && !nextBtn.disabled) nextBtn.click();
      }
    } else if (!e.repeat) {
      if (!revealed && (e.code === "Space" || k === "s" || e.key === "Enter")) {
        e.preventDefault(); revealed = true; playSfx("flip"); renderCurrentSubject();
      } else if (revealed) {
        if (k === "q" || e.key === "1") { e.preventDefault(); markSubjectiveQ(false); }
        else if (k === "e" || e.key === "3" || e.code === "Space" || e.key === "Enter") { e.preventDefault(); markSubjectiveQ(true); }
      }
    }
    return;
  }

  const ui = state.vocabUI[state.subject];
  // Vocab 4-choice quiz mode shortcuts
  if (ui.mode === "quiz" && queue.length) {
    if (!quizAnswered && !e.repeat) {
      const idxMap = { "1": 0, "2": 1, "3": 2, "4": 3, q: 0, w: 1, e: 2, r: 3, a: 0, b: 1, c: 2, d: 3 };
      if (idxMap[k] !== undefined && quizOptions[idxMap[k]]) { e.preventDefault(); chooseVocabQuiz(idxMap[k]); }
    } else if (quizAnswered && !e.repeat && (e.code === "Space" || e.key === "Enter")) {
      const fbBtn = document.querySelector("#quizFeedback .primary-btn");
      if (fbBtn) { e.preventDefault(); fbBtn.click(); }
    }
    return;
  }

  if (ui.mode !== "card" || (!queue.length && historyCursor < 0)) return;

  // Blurry / Forgot persistent study state (waitingNext)
  if (waitingNext && historyCursor < 0) {
    if (e.code === "Space" || e.code === "Enter" || k === "e" || e.key === "3" || k === "d" || e.key === "ArrowRight") {
      if (e.repeat) return;
      e.preventDefault(); confirmWaitingNext();
    } else if (k === "q" || e.key === "1") {
      if (e.repeat) return;
      e.preventDefault(); waitingNext.level = "no"; playSfx("no"); renderCurrentSubject();
    } else if (k === "w" || e.key === "2") {
      if (e.repeat) return;
      e.preventDefault(); waitingNext.level = "mid"; playSfx("mid"); renderCurrentSubject();
    } else if (k === "a" || e.key === "ArrowLeft") {
      e.preventDefault(); goHistoryBack();
    } else if (k === "r" && !e.repeat) {
      if (queue[0]) speakWord(queue[0].w);
    } else if (k === "f" && !e.repeat) {
      if (queue[0] && queue[0].ex) speakWord(queue[0].ex);
    }
    return;
  }

  // Gamer Left-Hand Layout:
  //   Q / 1 = 不认识 | W / 2 = 模糊 | E / 3 = 秒懂
  //   A / ← = 上一词 | S / Space = 显隐释义 | D / → = 下一词
  //   R = 读词 | F = 读例句 | G / End = 回到最新词 | Z = 撤回上词
  if (e.code === "Space" || k === "s") {
    if (e.repeat) return;
    e.preventDefault(); onVocabCardTap();
  } else if (e.key === "ArrowLeft" || k === "a") {
    e.preventDefault(); goHistoryBack();
  } else if (e.key === "ArrowRight" || k === "d") {
    e.preventDefault(); goHistoryForward();
  } else if (k === "q" || e.key === "1") {
    if (e.repeat) return;
    e.preventDefault(); flashActionBtn(".btn-no"); markVocabCard("no");
  } else if (k === "w" || e.key === "2") {
    if (e.repeat) return;
    e.preventDefault(); flashActionBtn(".btn-mid"); markVocabCard("mid");
  } else if (k === "e" || e.key === "3") {
    if (e.repeat) return;
    e.preventDefault(); flashActionBtn(".btn-ok"); markVocabCard("ok");
  } else if (k === "r") {
    if (e.repeat) return;
    e.preventDefault();
    const cur = historyCursor >= 0 ? vocabHistory[historyCursor]?.item : queue[0];
    if (cur) { speakWord(cur.w); showKeyToast("🔊 朗读单词: " + cur.w, ""); }
  } else if (k === "f") {
    if (e.repeat) return;
    e.preventDefault();
    const cur = historyCursor >= 0 ? vocabHistory[historyCursor]?.item : queue[0];
    if (cur && cur.ex) { speakWord(cur.ex); showKeyToast("🔊 朗读例句", ""); }
    else showKeyToast("当前词暂无例句", "");
  } else if (k === "g" || e.key === "End") {
    if (e.repeat) return;
    if (historyCursor >= 0) { e.preventDefault(); exitHistoryMode(); }
  } else if (k === "z") {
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
    switchSubject("cet6", true, true);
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
    switchSubject("cet6", true, true);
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
   - "p": 标准词性（如 "n."、"v."、"adj."、"v./n."）
   - "f": 词频或标签（如 "高频" 或 "18次"）
   - "m": 精准中文释义（多个义项用分号隔开）
   - "c": 1-2 个高频英文搭配及中文
   - "ex": 1 句自然地道的考场风英文例句（10-18词，务必包含该单词）
   - "ex_cn": 该例句的准确中文翻译
   - "scene": (可选) 2-4 个英文场景关键词（供沉浸模式自动配图，如 "mountain sunrise" 或 "modern laboratory"）
示例格式：
{"name":"自定义高频词","meta":"按重要度排序","vocab":[{"r":1,"w":"mitigate","p":"v.","f":"高频","m":"缓和；减轻","c":"mitigate risks 降低风险","ex":"Early policies can mitigate the economic impact of the crisis.","ex_cn":"早期政策可以减轻危机带来的经济影响。"}]}

现在请处理我接下来发给你的单词表：`;

function copyAiDeckPrompt() {
  if (ANDROID_MODE && typeof window.AndroidBridge.copyText === "function") {
    window.AndroidBridge.copyText(AI_DECK_PROMPT);
    showKeyToast("已复制 AI 转换指令！快发给 AI 吧", "ok");
    return;
  }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(AI_DECK_PROMPT).then(() => showKeyToast("已复制 AI 转换指令！", "ok"));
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

function submitImportDeck() {
  const errEl = document.getElementById("importDeckErr");
  errEl.style.display = "none";
  let raw = (document.getElementById("importDeckInput").value || "").trim();
  if (!raw) { errEl.textContent = "请先粘贴 AI 生成的 JSON 文本或选择文件！"; errEl.style.display = "block"; return; }

  // 智能剔除 ```json ... ``` 代码块外框或前后废话
  const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) raw = fence[1].trim();
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) raw = raw.slice(firstBrace, lastBrace + 1);

  let obj;
  try { obj = JSON.parse(raw); } catch (e) {
    errEl.textContent = "JSON 格式解析失败：" + e.message + "（请确认完整复制了 AI 输出的代码块）";
    errEl.style.display = "block";
    return;
  }

  const arr = Array.isArray(obj) ? obj : (Array.isArray(obj.vocab) ? obj.vocab : null);
  if (!arr || !arr.length) {
    errEl.textContent = "未找到有效的 vocab 单词数组，请参照示例格式！";
    errEl.style.display = "block";
    return;
  }

  const cleaned = arr.filter(x => x && (x.w || x.word) && (x.m || x.meaning)).map((x, idx) => ({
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
  }));
  if (!cleaned.length) {
    errEl.textContent = "词表里没有包含有效英文(w)与中文(m)的词条。";
    errEl.style.display = "block";
    return;
  }

  const palette = ["#EA580C", "#7C3AED", "#0284C7", "#059669", "#DB2777"];
  const id = "custom_" + Date.now();
  const deck = {
    id,
    type: "vocab",
    name: String((obj && obj.name) || ("自定义词表" + ((state.customDecks || []).length + 1))).slice(0, 16),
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

  document.getElementById("importDeckInput").value = "";
  closeImportDeckModal();
  buildBottomCarousel();
  playSfx("ok");
  showKeyToast(`成功导入「${deck.name}」(${cleaned.length}词)！`, "ok");
  switchSubject(id, true);
}

function deleteCustomDeck(id) {
  if (!confirm("确定删除这个自定义库及其学习进度吗？")) return;
  state.customDecks = (state.customDecks || []).filter(d => d.id !== id);
  delete state.vocabUI[id];
  delete state.vocabProg[id];
  delete state.quizUI[id];
  delete state.quizProg[id];
  delete DATA_CACHE[id];
  if (state.subject === id) state.subject = "cet6";
  saveState();
  buildBottomCarousel();
  openAllDecksModal();
  switchSubject(state.subject, true);
}

(async function boot() {
  await initPersistence();
  await restoreAI();
  if (typeof refreshVisualPackStatus === "function") await refreshVisualPackStatus();
  if (typeof initDailyBriefOnBoot === "function") initDailyBriefOnBoot();
  buildBottomCarousel();
  await switchSubject(state.subject || "cet6", true, true);
  if (typeof window.initSyncEngine === "function") window.initSyncEngine();
  if (typeof maybeStartFirstLaunchOnboarding === "function") maybeStartFirstLaunchOnboarding();
})();
