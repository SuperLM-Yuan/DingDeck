/* ==================== SPLIT-GROUP, HOLD-STAGE & DIRECT CHOICE KEY ENGINE (v2.8.4) ==================== */
// Orthogonal 2×2 design (+ Desktop Direct Keys):
//   Axis 1 — 选项选择方式 (`state.choiceKeyMode`, default = "binary"):
//     - "binary"   (① 系统自动分组 · 默认): Up/Down focuses & gently scales that half (odd extra option
//         always goes to lower group), recursive inner divider, then select immediately; hold to backtrack.
//     - "multitap" (② 系统不分组): Divider still separates upper/lower halves (4 opts: Up=B,A / Down=C,D;
//         5 opts: Up=B,A / Down=C,D,E). Works with BOTH ③ multi-tap AND ④ press-and-hold!
//     - "direct"   (仅电脑端 · 键位直选): Press bound keys (A/B/C/D/E, ASDFG, 12345) directly.
//   Axis 2 — 按键操作逻辑 (`state.keyOpMode`, default = "hold"):
//     - "multitap" (③ 单、二、三击): Classic 1/2/3-tap recognition (and blue-bar dwell in ungrouped choices).
//     - "hold"     (④ 单按与长按 · 默认): Short tap picks Stage 1 instantly on release; holding past
//         `holdStage1Ms` shifts highlight to Stage 2 (or flips prev/next word / backtracks group);
//         holding past `holdStage2Ms` shifts highlight to Stage 3; release commits immediately!

const DEFAULT_CHOICE_DIRECT_KEYS = ["a", "b", "c", "d", "e"];
const DEFAULT_SCHEME1_CONFIRM_MS = 750; // 不分组 + 单多击 选定前蓝光蓄力等待时长
const SCHEME2_BACKTRACK_HOLD_MS = 380;  // 单多击模式下：分组退回默认长按时长
const DEFAULT_HOLD_STAGE1_MS = 280;     // 单按与长按：第1阶长按默认时长（0.28秒）
const DEFAULT_HOLD_STAGE2_MS = 580;     // 单按与长按：第2阶长按默认时长（0.58秒）
const HOLD_STAGE_MIN_GAP_MS = 160;      // 第2阶与第1阶最小间隔（防误滑档）
const DEFAULT_DESK_KEYBINDS = {
  vocab: { no: "q", mid: "w", ok: "e", hint: "s", prev: "a", next: "d" },
  choice: { up: "w", down: "s", prev: "a", next: "d" },
};

let choiceFocusRange = null;  // { qKey, start, end }
let choiceFocusStack = [];    // [{ start, end }, ...]
let scheme1Pending = null;    // { qKey, dir, count, idx, timer } — ungrouped + multitap dwell timer
let lastChoiceAutoSubmitAt = 0; // Guard against stray tap right after auto-submit flipping next page
let deskHoldState = null;     // Desktop keyboard hold state (binary backtrack OR ungrouped hold-stage)
let volHoldSession = null;    // Android raw volume-key hold-stage session
let choiceDirectTimer = null; // Brief tactile flash timer for Desktop direct pick
let choiceRebindSlot = -1;    // Settings desktop keybind listener slot (0..4)
let deskRebindTarget = null;  // { group: 'vocab'|'choice', action: string }

function normalizeDeskKey(e) {
  if (!e) return "";
  if (e.code === "Space" || e.key === " ") return "space";
  const raw = String(e.key || "");
  if (!raw || raw === "Shift" || raw === "Control" || raw === "Alt" || raw === "Meta" || raw === "Escape" || raw === "Tab" || raw === "CapsLock") return "";
  const low = raw.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", "pageup", "pagedown", "enter", "backspace"].includes(low)) return low;
  if (low.length === 1 && /^[a-z0-9\[\],.;'\/\-=`]$/.test(low)) return low;
  return "";
}

function formatDeskKeyLabel(k) {
  const map = {
    arrowup: "↑", arrowdown: "↓", arrowleft: "←", arrowright: "→",
    space: "空格", pageup: "PgUp", pagedown: "PgDn", enter: "Enter", backspace: "⌫",
  };
  const low = String(k || "").toLowerCase();
  return map[low] || low.toUpperCase();
}

function getDeskKeybinds() {
  const raw = (typeof state === "object" && state && state.deskKeybinds && typeof state.deskKeybinds === "object")
    ? state.deskKeybinds : {};
  const v = Object.assign({}, DEFAULT_DESK_KEYBINDS.vocab, raw.vocab || {});
  const c = Object.assign({}, DEFAULT_DESK_KEYBINDS.choice, raw.choice || {});
  return { vocab: v, choice: c };
}

function renderDeskKeybindSlots() {
  const dk = getDeskKeybinds();
  const vBox = document.getElementById("deskVocabKeySlots");
  if (vBox) {
    const vItems = [
      ["no", "不认识"], ["mid", "模糊"], ["ok", "秒懂"],
      ["hint", "提示 / 释义"], ["prev", "向上翻页"], ["next", "向下翻页"],
    ];
    vBox.innerHTML = vItems.map(([act, lbl]) => {
      const listening = deskRebindTarget && deskRebindTarget.group === "vocab" && deskRebindTarget.action === act;
      return `<button type="button" class="dk-bind-btn ${listening ? "listening" : ""}" onclick="startDeskKeyRebind('vocab','${act}')">
        <span class="dk-act-lbl">${lbl}</span>
        <span class="dk-key-cap">${listening ? "请按键…" : formatDeskKeyLabel(dk.vocab[act])}</span>
      </button>`;
    }).join("");
  }
  const cBox = document.getElementById("deskChoiceKeySlots");
  if (cBox) {
    const cItems = [
      ["up", "向上选择"], ["down", "向下选择"], ["prev", "向上翻页"], ["next", "向下翻页"],
    ];
    cBox.innerHTML = cItems.map(([act, lbl]) => {
      const listening = deskRebindTarget && deskRebindTarget.group === "choice" && deskRebindTarget.action === act;
      return `<button type="button" class="dk-bind-btn ${listening ? "listening" : ""}" onclick="startDeskKeyRebind('choice','${act}')">
        <span class="dk-act-lbl">${lbl}</span>
        <span class="dk-key-cap">${listening ? "请按键…" : formatDeskKeyLabel(dk.choice[act])}</span>
      </button>`;
    }).join("");
  }
}

function startDeskKeyRebind(group, action) {
  choiceRebindSlot = -1;
  renderChoiceKeyMapSlots();
  deskRebindTarget = (deskRebindTarget && deskRebindTarget.group === group && deskRebindTarget.action === action)
    ? null : { group, action };
  renderDeskKeybindSlots();
  if (deskRebindTarget && typeof showKeyToast === "function") {
    showKeyToast("请按下键盘任意键（支持 ↑↓←→ / 字母 / 空格，Esc 取消）", "");
  }
}

function applyDeskKeyPreset(group, preset) {
  deskRebindTarget = null;
  const dk = getDeskKeybinds();
  let label = "";
  if (group === "vocab") {
    if (preset === "arrows") {
      dk.vocab = { no: "arrowleft", mid: "arrowdown", ok: "arrowright", hint: "arrowup", prev: "[", next: "]" };
      label = "背词预设：方向键流（←不认识 ↓模糊 →秒懂 ↑提示）";
    } else if (preset === "wasd") {
      dk.vocab = { no: "a", mid: "s", ok: "d", hint: "w", prev: "q", next: "e" };
      label = "背词预设：WASD 流（A不认识 S模糊 D秒懂 W提示）";
    } else {
      dk.vocab = Object.assign({}, DEFAULT_DESK_KEYBINDS.vocab);
      label = "背词预设：QWE 电竞默认";
    }
  } else if (group === "choice") {
    if (preset === "arrows") {
      dk.choice = { up: "arrowup", down: "arrowdown", prev: "arrowleft", next: "arrowright" };
      label = "选择题预设：方向键 ↑↓ 选答 · ←→ 翻页";
    } else {
      dk.choice = Object.assign({}, DEFAULT_DESK_KEYBINDS.choice);
      label = "选择题预设：WASD 默认";
    }
  }
  state.deskKeybinds = dk;
  if (typeof saveState === "function") saveState();
  renderDeskKeybindSlots();
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof showKeyToast === "function" && label) showKeyToast(label, "ok");
}

function handleDeskKeyRebindEvent(e) {
  if (!deskRebindTarget) return false;
  const modal = document.getElementById("settingsModal");
  if (!modal || !modal.classList.contains("open")) {
    deskRebindTarget = null;
    return false;
  }
  e.preventDefault();
  e.stopPropagation();
  if (e.key === "Escape") {
    deskRebindTarget = null;
    renderDeskKeybindSlots();
    if (typeof showKeyToast === "function") showKeyToast("已取消改键", "");
    return true;
  }
  const nk = normalizeDeskKey(e);
  if (!nk) {
    if (typeof showKeyToast === "function") showKeyToast("请按字母、数字、方向键 ↑↓←→ 或空格键", "");
    return true;
  }
  const { group, action } = deskRebindTarget;
  const dk = getDeskKeybinds();
  const grpObj = dk[group];
  const prevKey = grpObj[action];
  for (const k of Object.keys(grpObj)) {
    if (k !== action && grpObj[k] === nk) grpObj[k] = prevKey;
  }
  grpObj[action] = nk;
  state.deskKeybinds = dk;
  deskRebindTarget = null;
  if (typeof saveState === "function") saveState();
  renderDeskKeybindSlots();
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof showKeyToast === "function") showKeyToast(`已绑定为 [${formatDeskKeyLabel(nk)}]`, "ok");
  return true;
}

function getChoiceConfirmMs() {
  const v = Number(state && state.choiceConfirmMs);
  if (!Number.isFinite(v)) return DEFAULT_SCHEME1_CONFIRM_MS;
  return Math.max(300, Math.min(2000, Math.round(v / 50) * 50));
}

function formatChoiceConfirmLabel(ms) {
  const sec = (ms / 1000).toFixed(2).replace(/\.?0+$/, "");
  return `${sec} 秒`;
}

function syncChoiceConfirmUI() {
  const ms = getChoiceConfirmMs();
  const rng = document.getElementById("rngChoiceConfirmMs");
  const lbl = document.getElementById("lblChoiceConfirmVal");
  if (rng) {
    rng.value = String(ms);
    rng.style.setProperty("--vol-pct", (((ms - 300) / (2000 - 300)) * 100).toFixed(1) + "%");
  }
  if (lbl) lbl.textContent = formatChoiceConfirmLabel(ms);
}

function onChoiceConfirmInput(val) {
  const ms = Math.max(300, Math.min(2000, Math.round(Number(val) / 50) * 50));
  state.choiceConfirmMs = ms;
  syncChoiceConfirmUI();
}

function onChoiceConfirmCommit(val) {
  onChoiceConfirmInput(val);
  if (typeof saveState === "function") saveState();
  if (typeof showKeyToast === "function") {
    showKeyToast(`不分组单多击等待时长：${formatChoiceConfirmLabel(getChoiceConfirmMs())}`, "ok");
  }
}

function getKeyOpMode() {
  return (state && state.keyOpMode === "multitap") ? "multitap" : "hold";
}

function getHoldStage1Ms() {
  const v = Number(state && state.holdStage1Ms);
  if (!Number.isFinite(v)) return DEFAULT_HOLD_STAGE1_MS;
  return Math.max(180, Math.min(800, Math.round(v / 20) * 20));
}

function getHoldStage2Ms() {
  const s1 = getHoldStage1Ms();
  const minS2 = Math.max(360, s1 + HOLD_STAGE_MIN_GAP_MS);
  const v = Number(state && state.holdStage2Ms);
  if (!Number.isFinite(v)) return Math.max(minS2, DEFAULT_HOLD_STAGE2_MS);
  return Math.max(minS2, Math.min(1500, Math.round(v / 20) * 20));
}

function getChoiceBacktrackHoldMs() {
  return getKeyOpMode() === "hold" ? getHoldStage1Ms() : SCHEME2_BACKTRACK_HOLD_MS;
}

function formatHoldSecLabel(ms) {
  return (ms / 1000).toFixed(2) + " 秒";
}

function syncKeyHoldTimingUI() {
  const s1 = getHoldStage1Ms();
  const s2 = getHoldStage2Ms();
  const gap = Math.max(0, s2 - s1);
  const rng1 = document.getElementById("rngHoldStage1Ms");
  const lbl1 = document.getElementById("lblHoldStage1Val");
  if (rng1) {
    rng1.value = String(s1);
    rng1.style.setProperty("--vol-pct", (((s1 - 180) / (800 - 180)) * 100).toFixed(1) + "%");
  }
  if (lbl1) lbl1.textContent = formatHoldSecLabel(s1);

  const rng2 = document.getElementById("rngHoldStage2Ms");
  const lbl2 = document.getElementById("lblHoldStage2Val");
  if (rng2) {
    rng2.value = String(s2);
    rng2.style.setProperty("--vol-pct", (((s2 - 360) / (1500 - 360)) * 100).toFixed(1) + "%");
  }
  if (lbl2) lbl2.textContent = `${formatHoldSecLabel(s2)} · +${(gap / 1000).toFixed(2)}s`;

  const tl = document.getElementById("holdTimelineBar");
  if (tl) {
    const total = Math.max(s2 + 240, 900);
    const p1 = Math.max(18, Math.min(52, (s1 / total) * 100));
    const p2 = Math.max(20, Math.min(54, ((s2 - s1) / total) * 100));
    const p3 = Math.max(18, 100 - p1 - p2);
    tl.innerHTML = `
      <div class="htl-track">
        <div class="htl-seg s0" style="width:${p1.toFixed(1)}%"><span>短按 · 第1档</span><em>&lt;${(s1 / 1000).toFixed(2)}s</em></div>
        <div class="htl-seg s1" style="width:${p2.toFixed(1)}%"><span>长按1阶 · 第2档</span><em>${(s1 / 1000).toFixed(2)}s</em></div>
        <div class="htl-seg s2" style="width:${p3.toFixed(1)}%"><span>长按2阶 · 第3档</span><em>${(s2 / 1000).toFixed(2)}s+</em></div>
      </div>`;
  }

  document.querySelectorAll("#holdTimingPresets .ck-preset-btn").forEach(btn => {
    const p = btn.dataset.preset;
    const match = (p === "fast" && s1 === 220 && s2 === 460)
      || (p === "balanced" && s1 === 280 && s2 === 580)
      || (p === "relaxed" && s1 === 400 && s2 === 820);
    btn.classList.toggle("active", match);
  });
}

function onHoldStage1Input(val) {
  const s1 = Math.max(180, Math.min(800, Math.round(Number(val) / 20) * 20));
  state.holdStage1Ms = s1;
  if (!Number.isFinite(Number(state.holdStage2Ms)) || Number(state.holdStage2Ms) < s1 + HOLD_STAGE_MIN_GAP_MS) {
    state.holdStage2Ms = Math.min(1500, s1 + 240);
  }
  syncKeyHoldTimingUI();
}

function onHoldStage1Commit(val) {
  onHoldStage1Input(val);
  if (typeof saveState === "function") saveState();
  if (typeof showKeyToast === "function") {
    showKeyToast(`长按第 1 阶时长：${formatHoldSecLabel(getHoldStage1Ms())}`, "ok");
  }
}

function onHoldStage2Input(val) {
  const s1 = getHoldStage1Ms();
  const minS2 = Math.max(360, s1 + HOLD_STAGE_MIN_GAP_MS);
  const s2 = Math.max(minS2, Math.min(1500, Math.round(Number(val) / 20) * 20));
  state.holdStage2Ms = s2;
  syncKeyHoldTimingUI();
}

function onHoldStage2Commit(val) {
  onHoldStage2Input(val);
  if (typeof saveState === "function") saveState();
  if (typeof showKeyToast === "function") {
    showKeyToast(`长按第 2 阶时长：${formatHoldSecLabel(getHoldStage2Ms())}`, "ok");
  }
}

function applyHoldTimingPreset(preset) {
  if (preset === "fast") {
    state.holdStage1Ms = 220;
    state.holdStage2Ms = 460;
  } else if (preset === "relaxed") {
    state.holdStage1Ms = 400;
    state.holdStage2Ms = 820;
  } else {
    state.holdStage1Ms = DEFAULT_HOLD_STAGE1_MS;
    state.holdStage2Ms = DEFAULT_HOLD_STAGE2_MS;
  }
  syncKeyHoldTimingUI();
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof saveState === "function") saveState();
  if (typeof showKeyToast === "function") {
    showKeyToast(`长按节奏：${formatHoldSecLabel(state.holdStage1Ms)} / ${formatHoldSecLabel(state.holdStage2Ms)}`, "ok");
  }
}

function isDesktopChoiceEnv() {
  return (typeof ANDROID_MODE === "undefined" || !ANDROID_MODE) && window.innerWidth >= 960;
}

function getChoiceKeyMode() {
  const raw = state && state.choiceKeyMode;
  if (raw === "multitap") return "multitap";
  if (raw === "direct" && isDesktopChoiceEnv()) return "direct";
  return "binary"; // Default = ① 系统自动分组
}

function getChoiceDirectKeys() {
  const arr = Array.isArray(state && state.choiceDirectKeys) ? state.choiceDirectKeys : [];
  const out = DEFAULT_CHOICE_DIRECT_KEYS.slice();
  for (let i = 0; i < 5; i++) {
    const ch = String(arr[i] || "").trim().toLowerCase();
    if (/^[a-z0-9]$/.test(ch)) out[i] = ch;
  }
  return out;
}

function clearChoiceHoldVisual() {
  document.querySelectorAll(".opt-focus-group.backtrack-holding")
    .forEach(el => el.classList.remove("backtrack-holding"));
}

function clearVolHoldVisuals() {
  document.querySelectorAll(".act-btn.vol-hold-active, .act-btn.vol-hold-max, .hold-next-btn.vol-hold-active, .hold-next-btn.vol-hold-max, .back-latest-btn.vol-hold-active, .back-latest-btn.vol-hold-max")
    .forEach(el => el.classList.remove("vol-hold-active", "vol-hold-max"));
  document.querySelectorAll(".quiz-opts .q-opt.opt-hold-active, .quiz-opts .q-opt.opt-hold-max")
    .forEach(el => el.classList.remove("opt-hold-active", "opt-hold-max"));
  document.querySelectorAll(".hint-expand-full-btn.hint-hold-active")
    .forEach(el => el.classList.remove("hint-hold-active"));
  clearChoiceHoldVisual();
}

function applyHintHoldVisual(ms) {
  const btn = document.querySelector(".hint-expand-full-btn");
  if (!btn) return;
  btn.classList.remove("hint-hold-active");
  void btn.offsetWidth;
  btn.style.setProperty("--hold-ms", (ms || getHoldStage1Ms()) + "ms");
  btn.classList.add("hint-hold-active");
}

function applyBtnHoldVisual(selector, nextDurMs, isMax) {
  document.querySelectorAll(".act-btn.vol-hold-active, .act-btn.vol-hold-max, .hold-next-btn.vol-hold-active, .hold-next-btn.vol-hold-max, .back-latest-btn.vol-hold-active, .back-latest-btn.vol-hold-max")
    .forEach(el => el.classList.remove("vol-hold-active", "vol-hold-max"));
  const el = document.querySelector(selector);
  if (!el) return;
  void el.offsetWidth;
  if (!isMax && nextDurMs > 0) {
    el.style.setProperty("--hold-ms", nextDurMs + "ms");
  } else {
    el.style.removeProperty("--hold-ms");
  }
  el.classList.add("vol-hold-active");
  if (isMax) el.classList.add("vol-hold-max");
}

function applyChoiceOptHoldVisual(idx, nextDurMs, isMax) {
  document.querySelectorAll(".quiz-opts .q-opt.opt-tap-preview, .quiz-opts .q-opt.opt-tap-locked, .quiz-opts .q-opt.opt-confirm-pending, .quiz-opts .q-opt.opt-hold-active, .quiz-opts .q-opt.opt-hold-max")
    .forEach(el => el.classList.remove("opt-tap-preview", "opt-tap-locked", "opt-confirm-pending", "opt-hold-active", "opt-hold-max"));
  const btn = document.querySelector(`.quiz-opts .q-opt[data-opt-idx="${idx}"]`);
  if (!btn) return;
  void btn.offsetWidth;
  if (!isMax && nextDurMs > 0) {
    btn.style.setProperty("--hold-ms", nextDurMs + "ms");
  } else {
    btn.style.removeProperty("--hold-ms");
  }
  btn.classList.add("opt-hold-active");
  if (isMax) btn.classList.add("opt-hold-max");
}

function showChoiceHoldVisual(ms) {
  const grp = document.querySelector(".opt-focus-group");
  if (!grp) return;
  grp.classList.remove("backtrack-holding");
  void grp.offsetWidth;
  grp.style.setProperty("--hold-ms", (ms || getChoiceBacktrackHoldMs()) + "ms");
  grp.classList.add("backtrack-holding");
}

function cancelVolRawHoldSession() {
  if (volHoldSession) {
    if (Array.isArray(volHoldSession.timers)) {
      volHoldSession.timers.forEach(id => clearTimeout(id));
    }
    volHoldSession = null;
  }
  clearVolHoldVisuals();
}

function clearDeskHoldSession() {
  if (deskHoldState) {
    if (deskHoldState.timer) clearTimeout(deskHoldState.timer);
    if (Array.isArray(deskHoldState.timers)) {
      deskHoldState.timers.forEach(id => clearTimeout(id));
    }
    deskHoldState = null;
  }
  clearVolHoldVisuals();
}

function clearChoiceTimersOnly() {
  if (scheme1Pending) {
    clearTimeout(scheme1Pending.timer);
    scheme1Pending = null;
  }
  clearDeskHoldSession();
  cancelVolRawHoldSession();
  if (choiceDirectTimer) {
    clearTimeout(choiceDirectTimer);
    choiceDirectTimer = null;
  }
}

function resetChoiceKeySession() {
  choiceFocusRange = null;
  choiceFocusStack = [];
  clearChoiceTimersOnly();
  document.querySelectorAll(".q-opt.opt-tap-preview, .q-opt.opt-tap-locked, .q-opt.opt-confirm-pending, .q-opt.opt-hold-active, .q-opt.opt-hold-max")
    .forEach(el => el.classList.remove("opt-tap-preview", "opt-tap-locked", "opt-confirm-pending", "opt-hold-active", "opt-hold-max"));
  syncAndroidChoiceVolInstant();
}

function computeChoiceSplit(start, end) {
  const len = end - start;
  if (len < 2) return null;
  // Floor ensures that when len is odd (5 -> 2+3, 3 -> 1+2), extra option ALWAYS goes to lower group!
  return start + Math.floor(len / 2);
}

function getActiveChoiceContext() {
  if (window.dailyBriefOpen) return null;
  if (document.querySelector(".modal-bg.open")) return null;
  if ((typeof layoutEditMode !== "undefined" && layoutEditMode) || (typeof deskLayoutEditMode !== "undefined" && deskLayoutEditMode)) return null;
  if (typeof quizTrail !== "undefined" && quizTrail.live) return null;
  if (!queue || !queue.length) return null;

  if (isVocabSubject()) {
    const ui = state.vocabUI?.[state.subject];
    const effMode = (typeof getEffectiveVocabStudyMode === "function") ? getEffectiveVocabStudyMode(ui) : ui?.mode;
    if (!ui || effMode !== "quiz") return null;
    if (!Array.isArray(quizOptions) || quizOptions.length < 2) return null;
    const L = ["A", "B", "C", "D", "E", "F"];
    const keys = quizOptions.map((_, i) => L[i] || String(i + 1));
    const qKey = "v:" + state.subject + ":" + (queue[0].uid || queue[0].w || "");
    return {
      kind: "vocab",
      qKey,
      keys,
      answered: !!quizAnswered,
      isMulti: false,
      selectByIndex(idx) {
        if (idx >= 0 && idx < quizOptions.length) chooseVocabQuiz(idx);
      },
      advanceAfterAnswer() {
        const fbBtn = document.querySelector("#quizFeedback .primary-btn");
        if (fbBtn) { fbBtn.click(); return true; }
        return false;
      },
    };
  }

  const uiQ = state.quizUI?.[state.subject];
  if (!uiQ || uiQ.view === "cheatsheet" || (uiQ.view === "scan" && !window.scanInk?.active)) return null;
  const q = queue[0];
  if (!q || !q.options) return null;
  const isObj = (q.qtype === "choice" || q.qtype === "single" || q.qtype === "multi");
  if (!isObj) return null;
  const keys = Object.keys(q.options).filter(k => /^[A-Z]$/.test(k) && q.options[k]);
  if (keys.length < 2) return null;
  const qKey = "q:" + state.subject + ":" + q.id;
  return {
    kind: "quiz",
    qKey,
    keys,
    answered: !!quizAnswered,
    isMulti: q.qtype === "multi",
    selectByIndex(idx) {
      if (idx >= 0 && idx < keys.length) selectQuizOption(keys[idx]);
    },
    advanceAfterAnswer() {
      const nextBtn = document.querySelector(".dock .btn-full");
      if (nextBtn && !nextBtn.disabled) { nextBtn.click(); return true; }
      return false;
    },
  };
}

// Sync Android volume-key state machine mode:
//   0 = Normal (vocab cards, answered questions, subjective) -> Java 320ms 1/2/3-tap recognizer
//   1 = Scheme 1 active unanswered choice -> Java fires instant ACTION_DOWN into JS blue-bar dwell engine
//   2 = Scheme 2 active unanswered choice at root -> Java fires instant ACTION_DOWN (0ms focus group)
//   3 = Scheme 2 active unanswered choice inside focus group -> Java runs 380ms hold-to-backtrack + instant release select
function syncAndroidChoiceVolInstant() {
  if (typeof ANDROID_MODE === "undefined" || !ANDROID_MODE) return;
  if (!window.AndroidBridge) return;
  const opMode = getKeyOpMode();
  try {
    if (typeof window.AndroidBridge.setVolOpMode === "function") {
      window.AndroidBridge.setVolOpMode(opMode);
    }
  } catch (e) {}
  if (opMode === "hold") return; // In raw hold mode, Java forwards ACTION_DOWN/UP directly to JS!

  const ctx = getActiveChoiceContext();
  let modeCode = 0;
  if (ctx && !ctx.answered) {
    const m = getChoiceKeyMode();
    if (m === "multitap") {
      modeCode = 1;
    } else if (m === "binary") {
      const inFocus = !!(choiceFocusRange && choiceFocusRange.qKey === ctx.qKey &&
        (choiceFocusRange.end - choiceFocusRange.start) >= 2 &&
        (choiceFocusRange.end - choiceFocusRange.start) < ctx.keys.length);
      modeCode = inFocus ? 3 : 2;
    }
  }
  try {
    if (typeof window.AndroidBridge.setChoiceVolMode === "function") {
      window.AndroidBridge.setChoiceVolMode(modeCode);
    } else if (typeof window.AndroidBridge.setChoiceInstantVol === "function") {
      window.AndroidBridge.setChoiceInstantVol(modeCode > 0);
    }
  } catch (e) {}
}

function renderChoiceKeyMapSlots() {
  const box = document.getElementById("choiceKeyMapSlots");
  if (!box) return;
  const keys = getChoiceDirectKeys();
  const labels = ["A", "B", "C", "D", "E"];
  box.innerHTML = labels.map((lbl, idx) => {
    const waiting = (choiceRebindSlot === idx);
    return `<button type="button" class="ck-bind-btn ${waiting ? "listening" : ""}" onclick="startChoiceKeyRebind(${idx})">
      <span class="ck-opt-lbl">选项 ${lbl}</span>
      <kbd class="ck-key-val">${waiting ? "按键…" : esc(keys[idx].toUpperCase())}</kbd>
    </button>`;
  }).join("");
}

function startChoiceKeyRebind(slotIdx) {
  choiceRebindSlot = (choiceRebindSlot === slotIdx) ? -1 : slotIdx;
  renderChoiceKeyMapSlots();
  if (choiceRebindSlot >= 0 && typeof showKeyToast === "function") {
    showKeyToast(`请按下键盘字母或数字，绑定为选项 ${["A","B","C","D","E"][slotIdx]}`, "");
  }
}

function applyChoiceDirectPreset(preset) {
  choiceRebindSlot = -1;
  if (preset === "asdfg") state.choiceDirectKeys = ["a", "s", "d", "f", "g"];
  else if (preset === "12345") state.choiceDirectKeys = ["1", "2", "3", "4", "5"];
  else state.choiceDirectKeys = DEFAULT_CHOICE_DIRECT_KEYS.slice();
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof saveState === "function") saveState();
  renderChoiceKeyMapSlots();
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
  if (typeof showKeyToast === "function") {
    showKeyToast("已切换键位预设：" + state.choiceDirectKeys.map(x => x.toUpperCase()).join(" "), "ok");
  }
}

function handleChoiceKeyRebindEvent(e) {
  if (choiceRebindSlot < 0) return false;
  if (!document.getElementById("settingsModal")?.classList.contains("open")) {
    choiceRebindSlot = -1;
    return false;
  }
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.key === "Escape") {
    choiceRebindSlot = -1;
    renderChoiceKeyMapSlots();
    return true;
  }
  const ch = String(e.key || "").trim().toLowerCase();
  if (!/^[a-z0-9]$/.test(ch)) {
    if (typeof showKeyToast === "function") showKeyToast("请按单个字母（A–Z）或数字（0–9）", "no");
    return true;
  }
  const keys = getChoiceDirectKeys();
  const prev = keys[choiceRebindSlot];
  const dupIdx = keys.indexOf(ch);
  if (dupIdx >= 0 && dupIdx !== choiceRebindSlot) keys[dupIdx] = prev;
  keys[choiceRebindSlot] = ch;
  state.choiceDirectKeys = keys;
  const boundOpt = ["A", "B", "C", "D", "E"][choiceRebindSlot];
  choiceRebindSlot = -1;
  if (typeof playSfx === "function") playSfx("ok");
  if (typeof saveState === "function") saveState();
  renderChoiceKeyMapSlots();
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
  if (typeof showKeyToast === "function") showKeyToast(`选项 ${boundOpt} 已绑定为 [${ch.toUpperCase()}]`, "ok");
  return true;
}

function syncChoiceKeyModeUI() {
  const mode = getChoiceKeyMode();
  const opMode = getKeyOpMode();
  const seg = document.getElementById("segChoiceKeyMode");
  if (seg) {
    seg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.val === mode));
  }
  const opSeg = document.getElementById("segKeyOpMode");
  if (opSeg) {
    opSeg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.val === opMode));
  }
  const volSub = document.querySelector("#rowVolKey .set-sub");
  if (volSub) {
    volSub.textContent = opMode === "hold"
      ? "下键 短按秒懂 / 长按模糊→不认识 ｜ 上键 短按释义 / 长按上词"
      : "下键 1/2/3 标难易 · 上键 1显隐/2上词/3下词";
  }
  const comboEl = document.getElementById("keyComboSummary");
  if (comboEl) {
    const modeName = mode === "binary" ? "系统自动分组" : (mode === "multitap" ? "系统不分组" : "键位直选");
    const opName = opMode === "hold" ? "单按与长按" : "单、二、三击";
    const choiceDesc = mode === "direct"
      ? "选择题：直接按绑定键（A/B/C/D/E 或自定义）一键选答"
      : (mode === "binary"
        ? (opMode === "hold"
          ? "选择题：按上/下先框选对应分组，组内短按即选 · 选错组长按退回"
          : "选择题：按上/下先框选对应分组，组内单击即选 · 选错组长按退回")
        : (opMode === "hold"
          ? "选择题：分割线上下分选 · 上键短按 B / 长按 A · 下键短按 C / 长按1阶 D / 长按2阶 E（松手即选）"
          : "选择题：分割线上下分选 · 上1=B / 上2=A · 下1=C / 下2=D / 下3=E（蓝条蓄满确认）"));
    const vocabDesc = opMode === "hold"
      ? "背单词（音量键）：下键短按秒懂 · 长按1阶高亮模糊 · 长按2阶高亮不认识（松手即选）；上键短按显/隐释义 · 长按上翻一词；回看时长按下键前翻下一词"
      : "背单词（音量键）：下键 1秒懂 / 2模糊 / 3不认识 · 上键 1显隐释义 / 2上翻一词 / 3下翻一词";
    comboEl.innerHTML = `<div class="kcs-head">当前搭配：<b>${modeName}</b> ＋ <b>${opName}</b></div><div class="kcs-line">${choiceDesc}</div><div class="kcs-line">${vocabDesc}</div>`;
  }
  const holdRow = document.getElementById("rowKeyHoldTiming");
  if (holdRow) {
    holdRow.style.display = (opMode === "hold") ? "flex" : "none";
  }
  syncKeyHoldTimingUI();
  const confirmRow = document.getElementById("rowChoiceConfirmMs");
  if (confirmRow) {
    confirmRow.style.display = (mode === "multitap" && opMode === "multitap") ? "flex" : "none";
  }
  syncChoiceConfirmUI();
  const mapRow = document.getElementById("rowChoiceKeyMap");
  if (mapRow) {
    mapRow.style.display = (isDesktopChoiceEnv() && mode === "direct") ? "flex" : "none";
  }
  renderChoiceKeyMapSlots();
  renderDeskKeybindSlots();
  syncAndroidChoiceVolInstant();
}

function changeChoiceKeyMode(mode) {
  choiceRebindSlot = -1;
  if (mode === "multitap") state.choiceKeyMode = "multitap";
  else if (mode === "direct" && isDesktopChoiceEnv()) state.choiceKeyMode = "direct";
  else state.choiceKeyMode = "binary";
  resetChoiceKeySession();
  syncChoiceKeyModeUI();
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof saveState === "function") saveState();
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
  if (typeof showKeyToast === "function") {
    const msgs = {
      binary: "选项方式：系统自动分组（长按可退回）",
      multitap: "选项方式：系统不分组（分割线上下直选）",
      direct: "选项方式：专属字母 / 自定义键位直选",
    };
    showKeyToast(msgs[state.choiceKeyMode] || msgs.binary, "ok");
  }
}

function changeKeyOpMode(opMode) {
  state.keyOpMode = (opMode === "multitap") ? "multitap" : "hold";
  resetChoiceKeySession();
  syncChoiceKeyModeUI();
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof saveState === "function") saveState();
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
  if (typeof showKeyToast === "function") {
    showKeyToast(
      state.keyOpMode === "hold"
        ? "操作逻辑：单按与长按（短按第1档，长按滑档松手即选）"
        : "操作逻辑：单、二、三击（经典连按模式）",
      "ok"
    );
  }
}

function renderSplitChoiceOptsHtml(items, qKey, answered) {
  const n = items.length;
  if (!n) return "";

  const mode = getChoiceKeyMode();
  const directKeys = mode === "direct" ? getChoiceDirectKeys() : null;

  const renderBtn = (it, extraCls = "") => {
    const isS1Pend = !answered && mode === "multitap" && scheme1Pending && scheme1Pending.qKey === qKey && scheme1Pending.idx === it.idx;
    const cls = [it.cls || "q-opt", extraCls, isS1Pend ? "opt-confirm-pending" : ""].filter(Boolean).join(" ");
    const keyBadge = (!answered && directKeys && directKeys[it.idx])
      ? `<kbd class="opt-key-cap">${esc(directKeys[it.idx].toUpperCase())}</kbd>`
      : "";
    return `<button class="${cls}" data-key="${esc(it.key)}" data-opt-idx="${it.idx}" onclick="${it.onclick}"><span class="opt-txt">${it.innerHtml}</span>${keyBadge}</button>`;
  };

  // Scheme 3 (Desktop Direct Keys): clean option list with keycap badges, no split divider!
  if (mode === "direct") {
    return `<div class="quiz-opts direct-mode" data-choice-qkey="${esc(qKey)}">${items.map(it => renderBtn(it, "")).join("")}</div>`;
  }

  const hasFocus = !answered && mode === "binary" && choiceFocusRange &&
    choiceFocusRange.qKey === qKey &&
    choiceFocusRange.start >= 0 && choiceFocusRange.end <= n &&
    (choiceFocusRange.end - choiceFocusRange.start) >= 2 &&
    (choiceFocusRange.end - choiceFocusRange.start) < n;

  const dividerHtml = (isInner) =>
    `<div class="opt-split-line${isInner ? " inner" : ""}" aria-hidden="true"><span></span></div>`;

  if (hasFocus) {
    const { start, end } = choiceFocusRange;
    const subMid = computeChoiceSplit(start, end);
    const out = [];
    for (let i = 0; i < start; i++) out.push(renderBtn(items[i], "opt-dimmed"));

    const innerParts = [];
    for (let i = start; i < end; i++) {
      if (subMid !== null && i === subMid) innerParts.push(dividerHtml(true));
      innerParts.push(renderBtn(items[i], "opt-in-focus"));
    }
    const labelRange = items[start].key + "–" + items[end - 1].key;
    out.push(`<div class="opt-focus-group" data-focus-range="${esc(labelRange)}">${innerParts.join("")}</div>`);

    for (let i = end; i < n; i++) out.push(renderBtn(items[i], "opt-dimmed"));
    return `<div class="quiz-opts has-focus-group" data-choice-qkey="${esc(qKey)}">${out.join("")}</div>`;
  }

  const rootMid = computeChoiceSplit(0, n);
  const out = [];
  for (let i = 0; i < n; i++) {
    if (rootMid !== null && i === rootMid) out.push(dividerHtml(false));
    out.push(renderBtn(items[i], ""));
  }
  return `<div class="quiz-opts" data-choice-qkey="${esc(qKey)}">${out.join("")}</div>`;
}

// ==================== SCHEME 2: INSTANT BINARY FOCUS + LONG-PRESS BACKTRACK ====================
function isBinaryInFocusGroup(ctx) {
  return !!(ctx && !ctx.answered && choiceFocusRange && choiceFocusRange.qKey === ctx.qKey &&
    choiceFocusRange.start >= 0 && choiceFocusRange.end <= ctx.keys.length &&
    (choiceFocusRange.end - choiceFocusRange.start) >= 2 &&
    (choiceFocusRange.end - choiceFocusRange.start) < ctx.keys.length);
}

function popChoiceFocusLevel(ctx, source, toRoot = false) {
  clearChoiceHoldVisual();
  const live = ctx || getActiveChoiceContext();
  if (!live || live.answered) return false;
  const n = live.keys.length;
  if (!choiceFocusRange || choiceFocusRange.qKey !== live.qKey) return false;

  if (toRoot) {
    choiceFocusStack = [];
    choiceFocusRange = null;
  } else {
    const parent = choiceFocusStack.length ? choiceFocusStack.pop() : null;
    if (!parent || (parent.start === 0 && parent.end >= n)) {
      choiceFocusRange = null;
    } else {
      choiceFocusRange = { qKey: live.qKey, start: parent.start, end: parent.end };
    }
  }
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof haptic === "function") haptic("flip", source || "touch");
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
  if (typeof showKeyToast === "function") {
    const lbl = choiceFocusRange
      ? `↩ 退回 ${live.keys.slice(choiceFocusRange.start, choiceFocusRange.end).join(" / ")}`
      : "↩ 已退回全部选项";
    showKeyToast(lbl, "");
  }
  syncAndroidChoiceVolInstant();
  return true;
}

// Instant single-tap binary step — ZERO confirmation delay!
function handleChoiceBinaryStep(ctx, dir, source) {
  clearChoiceHoldVisual();
  const n = ctx.keys.length;
  let start = 0, end = n;
  if (isBinaryInFocusGroup(ctx)) {
    start = choiceFocusRange.start;
    end = choiceFocusRange.end;
  } else {
    choiceFocusRange = null;
    choiceFocusStack = [];
  }

  const mid = computeChoiceSplit(start, end);
  if (mid === null) {
    choiceFocusRange = null;
    choiceFocusStack = [];
    ctx.selectByIndex(start);
    syncAndroidChoiceVolInstant();
    return true;
  }

  const nextStart = (dir === "up") ? start : mid;
  const nextEnd = (dir === "up") ? mid : end;
  const nextLen = nextEnd - nextStart;

  // Target is a single leaf option -> submit IMMEDIATELY with zero delay!
  if (nextLen <= 1) {
    const pickedIdx = nextStart;
    choiceFocusRange = null;
    choiceFocusStack = [];
    ctx.selectByIndex(pickedIdx);
    syncAndroidChoiceVolInstant();
    return true;
  }

  // Narrow into sub-group (>= 2 options) & push parent onto backtrack stack!
  choiceFocusStack.push({ start, end });
  choiceFocusRange = { qKey: ctx.qKey, start: nextStart, end: nextEnd };
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof haptic === "function") haptic("flip", source || "touch");
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
  const grpText = ctx.keys.slice(nextStart, nextEnd).join(" / ");
  if (typeof showKeyToast === "function") {
    if (choiceFocusStack.length >= 2) {
      const hint = (typeof ANDROID_MODE !== "undefined" && ANDROID_MODE) ? "长按上退一级 / 下回全部" : "长按 W 退一级 / S 回全部";
      showKeyToast(`聚焦 ${grpText} · ${hint}`, "");
    } else {
      showKeyToast(`聚焦 ${grpText} · 单击选定 / 长按退回`, "");
    }
  }
  syncAndroidChoiceVolInstant();
  return true;
}

// ==================== UNGROUPED OPTION SEQUENCE & DWELL ENGINE ====================
function getUngroupedOptionSequence(n, dir) {
  const mid = computeChoiceSplit(0, n);
  if (mid === null) return [0];
  const out = [];
  if (dir === "down") {
    for (let i = mid; i < n; i++) out.push(i);
  } else {
    for (let i = mid - 1; i >= 0; i--) out.push(i);
  }
  return out.length ? out : [0];
}

function resolveMultiTapIndex(n, dir, count) {
  const seq = getUngroupedOptionSequence(n, dir);
  const c = Math.max(1, Number(count) || 1);
  return seq[Math.min(seq.length - 1, c - 1)];
}

function showScheme1BarHighlight(idx, dwellMs) {
  document.querySelectorAll(".quiz-opts .q-opt.opt-tap-preview, .quiz-opts .q-opt.opt-tap-locked, .quiz-opts .q-opt.opt-confirm-pending")
    .forEach(el => el.classList.remove("opt-tap-preview", "opt-tap-locked", "opt-confirm-pending"));
  const btn = document.querySelector(`.quiz-opts .q-opt[data-opt-idx="${idx}"]`);
  if (btn) {
    void btn.offsetWidth; // Force reflow so the blue progress bar cleanly restarts from 0% on every press!
    btn.style.setProperty("--confirm-ms", dwellMs + "ms");
    btn.classList.add("opt-confirm-pending");
  }
}

// Unified Scheme 1 press handler for BOTH Desktop (W/S) AND Android (Vol-Up/Down):
// Every press immediately hops highlight and resets the 450ms sweeping blue bar.
// Rapidly switching options NEVER auto-commits; only pausing on an option until the bar fills confirms it!
function handleScheme1Press(ctx, dir, source) {
  const n = ctx.keys.length;
  const mid = computeChoiceSplit(0, n);
  const maxForDir = mid === null ? 1 : (dir === "up" ? mid : (n - mid));

  let nextCount = 1;
  if (scheme1Pending) {
    clearTimeout(scheme1Pending.timer);
    if (scheme1Pending.qKey === ctx.qKey && scheme1Pending.dir === dir) {
      nextCount = Math.min(maxForDir, scheme1Pending.count + 1);
    }
    scheme1Pending = null;
  }

  const idx = resolveMultiTapIndex(n, dir, nextCount);
  const pickedKey = ctx.keys[idx];
  const dwellMs = getChoiceConfirmMs();
  // Visual sync: subtract ~55ms paint-frame lead so the blue glow visibly reaches 100% right before commit!
  const visualMs = Math.max(180, dwellMs - 55);
  showScheme1BarHighlight(idx, visualMs);
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof haptic === "function") haptic("flip", source || "touch");
  if (typeof showKeyToast === "function") {
    showKeyToast(`选中 ${pickedKey}`, "ok");
  }

  const targetQKey = ctx.qKey;
  const pendObj = { qKey: targetQKey, dir, count: nextCount, idx, timer: null };
  pendObj.timer = setTimeout(() => {
    if (scheme1Pending !== pendObj) return;
    scheme1Pending = null;
    document.querySelectorAll(".quiz-opts .q-opt.opt-confirm-pending")
      .forEach(el => el.classList.remove("opt-confirm-pending"));
    const live = getActiveChoiceContext();
    if (!live || live.answered || live.qKey !== targetQKey) return;
    lastChoiceAutoSubmitAt = Date.now();
    live.selectByIndex(idx);
    syncAndroidChoiceVolInstant();
  }, dwellMs);
  scheme1Pending = pendObj;
  return true;
}

// ==================== ANDROID RAW VOLUME HOLD ENGINE (④ 单按与长按) ====================
window.__onVolRawCancel = function () {
  cancelVolRawHoldSession();
};

window.__onVolRawDown = function (dir) {
  cancelVolRawHoldSession();
  const s1 = getHoldStage1Ms();
  const s2 = getHoldStage2Ms();
  const gap = Math.max(100, s2 - s1);

  // 1. Interactive Onboarding active
  if (typeof obActive !== "undefined" && obActive) {
    const sess = { dir, kind: "onboarding", stage: 0, firedOnHold: false, timers: [] };
    sess.timers.push(setTimeout(() => {
      if (volHoldSession !== sess) return;
      sess.stage = 1;
      if (typeof haptic === "function") haptic("hold1", "vol");
      if (dir === "up" && typeof window.handleOnboardingAction === "function") {
        sess.firedOnHold = true;
        window.handleOnboardingAction("vol_up", 2);
      }
    }, s1));
    sess.timers.push(setTimeout(() => {
      if (volHoldSession !== sess) return;
      sess.stage = 2;
      if (typeof haptic === "function") haptic("hold2", "vol");
    }, s2));
    volHoldSession = sess;
    return true;
  }

  if (document.querySelector(".modal-bg.open") || (typeof layoutEditMode !== "undefined" && layoutEditMode)) return false;

  // 2. Daily Brief dismiss
  if (window.dailyBriefOpen && document.getElementById("dailyBriefCard") && typeof dismissDailyBrief === "function") {
    if (dir === "down") dismissDailyBrief("vol", true);
    volHoldSession = { dir, kind: "consumed", firedOnHold: true, timers: [] };
    return true;
  }

  if (typeof prepareStudyInput === "function" && !prepareStudyInput()) return false;

  // 3. Quiz history trail (non-latest quiz question)
  if (typeof isVocabSubject === "function" && !isVocabSubject() && typeof quizTrail !== "undefined" && quizTrail.live) {
    const sess = { dir, kind: dir === "up" ? "quiz_trail_up" : "quiz_trail_down", stage: 0, firedOnHold: false, timers: [] };
    sess.timers.push(setTimeout(() => {
      if (volHoldSession !== sess) return;
      sess.firedOnHold = true;
      if (typeof haptic === "function") haptic("hold1", "vol");
      if (typeof moveQuizFrame === "function") moveQuizFrame(dir === "up" ? -1 : 1);
    }, s1));
    volHoldSession = sess;
    return true;
  }

  // 4. Objective choice context (Vocab 4-choice OR Quiz 4/5-choice)
  const ctx = getActiveChoiceContext();
  if (ctx) {
    if (ctx.answered) {
      if (dir === "down") {
        if (Date.now() - lastChoiceAutoSubmitAt >= 320) ctx.advanceAfterAnswer();
        volHoldSession = { dir, kind: "consumed", firedOnHold: true, timers: [] };
        return true;
      }
      const sess = { dir, kind: "choice_answered_up", ctxKind: ctx.kind, stage: 0, firedOnHold: false, timers: [] };
      sess.timers.push(setTimeout(() => {
        if (volHoldSession !== sess) return;
        sess.firedOnHold = true;
        if (typeof haptic === "function") haptic("hold1", "vol");
        if (ctx.kind === "vocab" && typeof goHistoryBack === "function") goHistoryBack("vol");
        else if (typeof moveQuizFrame === "function") moveQuizFrame(-1);
      }, s1));
      volHoldSession = sess;
      return true;
    }

    const cMode = getChoiceKeyMode();
    if (cMode === "binary") {
      // ① 系统自动分组 + ④ 单按与长按
      if (!isBinaryInFocusGroup(ctx)) {
        // Root: instant 0ms group focus!
        handleChoiceBinaryStep(ctx, dir, "vol");
        volHoldSession = { dir, kind: "consumed", firedOnHold: true, timers: [] };
        return true;
      }
      // Inside focused group: short press picks immediately on release; hold s1 backtracks!
      const targetQKey = ctx.qKey;
      showChoiceHoldVisual(s1);
      const sess = { dir, kind: "choice_binary_focus", qKey: targetQKey, stage: 0, firedOnHold: false, timers: [] };
      sess.timers.push(setTimeout(() => {
        if (volHoldSession !== sess) return;
        sess.firedOnHold = true;
        clearChoiceHoldVisual();
        const live = getActiveChoiceContext();
        if (live && !live.answered && live.qKey === targetQKey && getChoiceKeyMode() === "binary") {
          if (typeof haptic === "function") haptic("hold1", "vol");
          popChoiceFocusLevel(live, "vol", dir === "down");
        }
      }, s1));
      volHoldSession = sess;
      return true;
    }

    // ② 系统不分组 + ④ 单按与长按 (4 opts: Up=B→A / Down=C→D; 5 opts: Up=B→A / Down=C→D→E)
    const seq = getUngroupedOptionSequence(ctx.keys.length, dir);
    const targetQKey = ctx.qKey;
    const sess = { dir, kind: "choice_ungrouped", qKey: targetQKey, seq, stage: 0, firedOnHold: false, timers: [] };
    applyChoiceOptHoldVisual(seq[0], seq.length >= 2 ? s1 : 0, seq.length <= 1);
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof showKeyToast === "function") {
      showKeyToast(seq.length >= 2 ? `松手选 ${ctx.keys[seq[0]]} · 按住→${ctx.keys[seq[1]]}` : `松手选 ${ctx.keys[seq[0]]}`, "ok");
    }
    if (seq.length >= 2) {
      sess.timers.push(setTimeout(() => {
        if (volHoldSession !== sess) return;
        const live = getActiveChoiceContext();
        if (!live || live.answered || live.qKey !== targetQKey) { cancelVolRawHoldSession(); return; }
        sess.stage = 1;
        applyChoiceOptHoldVisual(seq[1], seq.length >= 3 ? gap : 0, seq.length <= 2);
        if (typeof haptic === "function") haptic("hold1", "vol");
        if (typeof playSfx === "function") playSfx("flip");
        if (typeof showKeyToast === "function") {
          showKeyToast(seq.length >= 3 ? `松手选 ${live.keys[seq[1]]} · 继续按住→${live.keys[seq[2]]}` : `松手选 ${live.keys[seq[1]]}`, "ok");
        }
      }, s1));
    }
    if (seq.length >= 3) {
      sess.timers.push(setTimeout(() => {
        if (volHoldSession !== sess) return;
        const live = getActiveChoiceContext();
        if (!live || live.answered || live.qKey !== targetQKey) { cancelVolRawHoldSession(); return; }
        sess.stage = 2;
        applyChoiceOptHoldVisual(seq[2], 0, true);
        if (typeof haptic === "function") haptic("hold2", "vol");
        if (typeof playSfx === "function") playSfx("flip");
        if (typeof showKeyToast === "function") {
          showKeyToast(`松手选 ${live.keys[seq[2]]}`, "ok");
        }
      }, s2));
    }
    volHoldSession = sess;
    return true;
  }

  // 5. Vocab Card Mode
  if (typeof isVocabSubject === "function" && isVocabSubject()) {
    const ui = state.vocabUI?.[state.subject];
    const effMode = (typeof getEffectiveVocabStudyMode === "function") ? getEffectiveVocabStudyMode(ui) : ui?.mode;
    if (effMode !== "card" || (!queue.length && historyCursor < 0)) return false;

    if (dir === "up") {
      // Short tap: show/toggle/hide translation; Hold s1: flip back to previous word!
      const sess = { dir, kind: "vocab_up", stage: 0, firedOnHold: false, timers: [] };
      sess.timers.push(setTimeout(() => {
        if (volHoldSession !== sess) return;
        sess.firedOnHold = true;
        if (typeof haptic === "function") haptic("hold1", "vol");
        if (typeof goHistoryBack === "function") goHistoryBack("vol");
      }, s1));
      volHoldSession = sess;
      return true;
    }

    // Vol-Down on non-latest word page (historyCursor >= 0):
    // Hold s1 -> automatically flip forward to next word! Short tap -> mark ok.
    if (historyCursor >= 0) {
      const sess = { dir, kind: "vocab_hist_down", stage: 0, firedOnHold: false, timers: [] };
      applyBtnHoldVisual(".back-latest-btn", s1, false);
      sess.timers.push(setTimeout(() => {
        if (volHoldSession !== sess) return;
        sess.firedOnHold = true;
        clearVolHoldVisuals();
        if (typeof haptic === "function") haptic("hold1", "vol");
        if (typeof goHistoryForward === "function") goHistoryForward("vol");
      }, s1));
      volHoldSession = sess;
      return true;
    }

    // Vol-Down on waitingNext (persistent meaning after mid/no):
    // Short tap -> continue next word; Hold s1 -> mid; Hold s2 -> no
    if (typeof waitingNext !== "undefined" && waitingNext) {
      const sess = { dir, kind: "vocab_wait_down", stage: 0, firedOnHold: false, timers: [] };
      applyBtnHoldVisual(".hold-next-btn", s1, false);
      sess.timers.push(setTimeout(() => {
        if (volHoldSession !== sess) return;
        sess.stage = 1;
        if (typeof haptic === "function") haptic("hold1", "vol");
        if (typeof playSfx === "function") playSfx("flip");
        if (typeof showKeyToast === "function") showKeyToast("~ 松手改标模糊 · 继续按住→不认识", "mid");
      }, s1));
      sess.timers.push(setTimeout(() => {
        if (volHoldSession !== sess) return;
        sess.stage = 2;
        if (typeof haptic === "function") haptic("hold2", "vol");
        if (typeof playSfx === "function") playSfx("flip");
        if (typeof showKeyToast === "function") showKeyToast("✕ 松手改标不认识", "no");
      }, s2));
      volHoldSession = sess;
      return true;
    }

    // Vol-Down on normal latest vocab card:
    // Stage 0 (t=0): highlight 秒懂 -> Stage 1 (s1): highlight 模糊 -> Stage 2 (s2): highlight 不认识 -> release commits!
    const sess = { dir, kind: "vocab_down", stage: 0, firedOnHold: false, timers: [] };
    applyBtnHoldVisual(".dock .btn-ok", s1, false);
    sess.timers.push(setTimeout(() => {
      if (volHoldSession !== sess) return;
      sess.stage = 1;
      applyBtnHoldVisual(".dock .btn-mid", gap, false);
      if (typeof haptic === "function") haptic("hold1", "vol");
      if (typeof playSfx === "function") playSfx("flip");
      if (typeof showKeyToast === "function") showKeyToast("~ 模糊 · 松手选定 / 继续按住→不认识", "mid");
    }, s1));
    sess.timers.push(setTimeout(() => {
      if (volHoldSession !== sess) return;
      sess.stage = 2;
      applyBtnHoldVisual(".dock .btn-no", 0, true);
      if (typeof haptic === "function") haptic("hold2", "vol");
      if (typeof playSfx === "function") playSfx("flip");
      if (typeof showKeyToast === "function") showKeyToast("✕ 不认识 · 松手选定", "no");
    }, s2));
    volHoldSession = sess;
    return true;
  }

  // 6. Non-vocab Subjective / Fill / Big Questions
  if (queue && queue.length) {
    const q = queue[0];
    const isObj = q && (q.qtype === "choice" || q.qtype === "single" || q.qtype === "multi");
    if (!isObj) {
      if (dir === "up") {
        const sess = { dir, kind: "subj_up", stage: 0, firedOnHold: false, timers: [] };
        sess.timers.push(setTimeout(() => {
          if (volHoldSession !== sess) return;
          sess.firedOnHold = true;
          if (typeof haptic === "function") haptic("hold1", "vol");
          if (typeof moveQuizFrame === "function") moveQuizFrame(-1);
        }, s1));
        volHoldSession = sess;
        return true;
      }
      const isRev = !!(typeof revealed !== "undefined" && revealed);
      if (isRev) {
        const sess = { dir, kind: "subj_down_rev", stage: 0, firedOnHold: false, timers: [] };
        applyBtnHoldVisual(".dock .btn-ok", s1, false);
        sess.timers.push(setTimeout(() => {
          if (volHoldSession !== sess) return;
          sess.stage = 1;
          applyBtnHoldVisual(".dock .btn-no", 0, true);
          if (typeof haptic === "function") haptic("hold1", "vol");
          if (typeof playSfx === "function") playSfx("flip");
          if (typeof showKeyToast === "function") showKeyToast("✕ 松手标：没掌握 / 进错题本", "no");
        }, s1));
        volHoldSession = sess;
        return true;
      }
      const sess = { dir, kind: "subj_down_hide", stage: 0, firedOnHold: false, timers: [] };
      applyBtnHoldVisual(".dock .btn-full", s1, false);
      sess.timers.push(setTimeout(() => {
        if (volHoldSession !== sess) return;
        sess.firedOnHold = true;
        clearVolHoldVisuals();
        revealed = true;
        if (typeof playSfx === "function") playSfx("no");
        if (typeof haptic === "function") haptic("hold1", "vol");
        if (typeof renderCurrentSubject === "function") renderCurrentSubject();
        if (typeof showKeyToast === "function") showKeyToast("已展开解析 · 短按过关 / 长按进错题本", "");
      }, s1));
      volHoldSession = sess;
      return true;
    }
  }
  return false;
};

window.__onVolRawUp = function (dir) {
  const sess = volHoldSession;
  if (!sess || sess.dir !== dir) {
    cancelVolRawHoldSession();
    return false;
  }
  if (Array.isArray(sess.timers)) sess.timers.forEach(id => clearTimeout(id));
  volHoldSession = null;
  clearVolHoldVisuals();

  if (sess.firedOnHold) return true;

  if (sess.kind === "onboarding") {
    if (typeof window.handleOnboardingAction === "function") {
      window.handleOnboardingAction(dir === "up" ? "vol_up" : "vol_down", sess.stage + 1);
    }
    return true;
  }
  if (sess.kind === "quiz_trail_down") {
    if (typeof moveQuizFrame === "function") moveQuizFrame(1);
    return true;
  }
  if (sess.kind === "quiz_trail_up") {
    return true;
  }
  if (sess.kind === "choice_answered_up") {
    const live = getActiveChoiceContext();
    if (!live || !live.answered) return true;
    if (sess.ctxKind === "quiz") {
      revealed = !revealed;
      if (typeof playSfx === "function") playSfx("flip");
      if (typeof renderCurrentSubject === "function") renderCurrentSubject();
    } else {
      live.advanceAfterAnswer();
    }
    return true;
  }
  if (sess.kind === "choice_binary_focus") {
    const live = getActiveChoiceContext();
    if (!live || live.answered || live.qKey !== sess.qKey || getChoiceKeyMode() !== "binary") return false;
    return handleChoiceBinaryStep(live, dir, "vol");
  }
  if (sess.kind === "choice_ungrouped") {
    const live = getActiveChoiceContext();
    if (!live || live.answered || live.qKey !== sess.qKey) return false;
    const idx = sess.seq[Math.min(sess.stage, sess.seq.length - 1)];
    lastChoiceAutoSubmitAt = Date.now();
    live.selectByIndex(idx);
    syncAndroidChoiceVolInstant();
    return true;
  }
  if (sess.kind === "vocab_up") {
    if (typeof stepVocabCardReveal === "function") stepVocabCardReveal("vol");
    return true;
  }
  if (sess.kind === "vocab_hist_down") {
    if (typeof markVocabCard === "function") markVocabCard("ok", false, false, "vol");
    return true;
  }
  if (sess.kind === "vocab_wait_down") {
    if (!waitingNext) return false;
    if (sess.stage === 0) {
      if (typeof confirmWaitingNext === "function") confirmWaitingNext("vol");
    } else if (sess.stage === 1) {
      waitingNext.level = "mid";
      if (typeof playSfx === "function") playSfx("mid");
      if (typeof haptic === "function") haptic("mid", "vol");
      if (typeof showKeyToast === "function") showKeyToast("已改为模糊 · 短按音量下键切下一词", "mid");
      if (typeof renderCurrentSubject === "function") renderCurrentSubject();
    } else {
      waitingNext.level = "no";
      if (typeof playSfx === "function") playSfx("no");
      if (typeof haptic === "function") haptic("no", "vol");
      if (typeof showKeyToast === "function") showKeyToast("已改为不认识 · 短按音量下键切下一词", "no");
      if (typeof renderCurrentSubject === "function") renderCurrentSubject();
    }
    return true;
  }
  if (sess.kind === "vocab_down") {
    const level = sess.stage === 0 ? "ok" : (sess.stage === 1 ? "mid" : "no");
    if (typeof markVocabCard === "function") markVocabCard(level, false, false, "vol");
    return true;
  }
  if (sess.kind === "subj_up") {
    revealed = !revealed;
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof haptic === "function") haptic("flip", "vol");
    if (typeof renderCurrentSubject === "function") renderCurrentSubject();
    return true;
  }
  if (sess.kind === "subj_down_rev") {
    if (typeof markSubjectiveQ === "function") markSubjectiveQ(sess.stage === 0, "vol");
    return true;
  }
  if (sess.kind === "subj_down_hide") {
    if (typeof showKeyToast === "function") showKeyToast("叮！已掌握过关", "ok");
    if (typeof markSubjectiveQ === "function") markSubjectiveQ(true, "vol");
    return true;
  }
  return false;
};

// ==================== ANDROID NATIVE VOLUME HOOKS (③ 单、二、三击兼容入口) ====================
window.__onChoiceHoldStart = function (dir, ms) {
  const ctx = getActiveChoiceContext();
  if (!ctx || ctx.answered || getChoiceKeyMode() !== "binary" || !isBinaryInFocusGroup(ctx)) return;
  showChoiceHoldVisual(ms || getChoiceBacktrackHoldMs());
};

window.__onChoiceHoldCancel = function () {
  clearChoiceHoldVisual();
};

window.__onChoiceBacktrack = function (source, dir) {
  const ctx = getActiveChoiceContext();
  if (!ctx || ctx.answered || getChoiceKeyMode() !== "binary") {
    clearChoiceHoldVisual();
    return false;
  }
  return popChoiceFocusLevel(ctx, source || "vol", dir === "down");
};

// Instant 0ms volume press entry called by MainActivity in ③ multitap mode
window.__onChoiceVolPress = function (dir) {
  const ctx = getActiveChoiceContext();
  if (!ctx) return false;
  if (ctx.answered) {
    if (Date.now() - lastChoiceAutoSubmitAt < 380) return true; // Guard stray late tap right after auto-submit
    return ctx.advanceAfterAnswer();
  }
  const mode = getChoiceKeyMode();
  if (mode === "binary") return handleChoiceBinaryStep(ctx, dir, "vol");
  if (mode === "multitap") return handleScheme1Press(ctx, dir, "vol");
  return false;
};

// Backwards-compatible fallback entry point (`__onVolumeUpTap` / `__onVolumeDownTap`)
function handleChoiceVolumeKey(dir, count) {
  const ctx = getActiveChoiceContext();
  if (!ctx) return false;
  if (ctx.answered) {
    if (Date.now() - lastChoiceAutoSubmitAt < 380) return true; // Guard stray late tap right after auto-submit
    return ctx.advanceAfterAnswer();
  }
  const mode = getChoiceKeyMode();
  if (mode === "binary") return handleChoiceBinaryStep(ctx, dir, "vol");
  if (mode === "multitap") {
    const n = ctx.keys.length;
    const seq = getUngroupedOptionSequence(n, dir);
    const c = Math.min(seq.length, Math.max(1, Number(count) || 1));
    if (c <= 1) return handleScheme1Press(ctx, dir, "vol");
    if (scheme1Pending) { clearTimeout(scheme1Pending.timer); scheme1Pending = null; }
    scheme1Pending = { qKey: ctx.qKey, dir, count: c - 1, idx: 0, timer: null };
    return handleScheme1Press(ctx, dir, "vol");
  }
  return false;
}

// ==================== DESKTOP KEYBOARD ENTRY POINTS ====================
// Keydown entry for Desktop Up / Down choice key (default W/S, customizable to ↑/↓ etc.)
function handleChoiceDesktopKey(dir, keyId) {
  const ctx = getActiveChoiceContext();
  if (!ctx) return false;
  if (ctx.answered) {
    if (Date.now() - lastChoiceAutoSubmitAt < 380) return true; // Guard stray late tap right after auto-submit
    return ctx.advanceAfterAnswer();
  }
  const mode = getChoiceKeyMode();
  if (mode === "direct") return false; // In Direct mode, Up/Down are not split controls (S may be bound to Option B!)

  const dkChoice = getDeskKeybinds().choice;
  const keyChar = keyId || ((dir === "up") ? dkChoice.up : dkChoice.down);

  // ② 系统不分组:
  if (mode === "multitap") {
    // ③ 单、二、三击 -> sweeping blue dwell confirmation
    if (getKeyOpMode() === "multitap") {
      return handleScheme1Press(ctx, dir, "touch");
    }
    // ④ 单按与长按 -> press highlights 1st option, hold shifts to 2nd/3rd, release commits immediately!
    clearDeskHoldSession();
    const seq = getUngroupedOptionSequence(ctx.keys.length, dir);
    const s1 = getHoldStage1Ms();
    const s2 = getHoldStage2Ms();
    const gap = Math.max(100, s2 - s1);
    const targetQKey = ctx.qKey;
    const holdObj = { kind: "ungrouped", key: keyChar, dir, qKey: targetQKey, seq, stage: 0, timers: [] };
    applyChoiceOptHoldVisual(seq[0], seq.length >= 2 ? s1 : 0, seq.length <= 1);
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof showKeyToast === "function") {
      showKeyToast(seq.length >= 2 ? `松手选 ${ctx.keys[seq[0]]} · 按住→${ctx.keys[seq[1]]}` : `松手选 ${ctx.keys[seq[0]]}`, "ok");
    }
    if (seq.length >= 2) {
      holdObj.timers.push(setTimeout(() => {
        if (deskHoldState !== holdObj) return;
        const live = getActiveChoiceContext();
        if (!live || live.answered || live.qKey !== targetQKey) { clearDeskHoldSession(); return; }
        holdObj.stage = 1;
        applyChoiceOptHoldVisual(seq[1], seq.length >= 3 ? gap : 0, seq.length <= 2);
        if (typeof playSfx === "function") playSfx("flip");
        if (typeof showKeyToast === "function") {
          showKeyToast(seq.length >= 3 ? `松手选 ${live.keys[seq[1]]} · 继续按住→${live.keys[seq[2]]}` : `松手选 ${live.keys[seq[1]]}`, "ok");
        }
      }, s1));
    }
    if (seq.length >= 3) {
      holdObj.timers.push(setTimeout(() => {
        if (deskHoldState !== holdObj) return;
        const live = getActiveChoiceContext();
        if (!live || live.answered || live.qKey !== targetQKey) { clearDeskHoldSession(); return; }
        holdObj.stage = 2;
        applyChoiceOptHoldVisual(seq[2], 0, true);
        if (typeof playSfx === "function") playSfx("flip");
        if (typeof showKeyToast === "function") {
          showKeyToast(`松手选 ${live.keys[seq[2]]}`, "ok");
        }
      }, s2));
    }
    deskHoldState = holdObj;
    return true;
  }

  // ① 系统自动分组:
  // - At root (no focus group yet): narrow immediately on keydown (0ms latency!)
  // - Inside a focus group: wait on keydown — short release picks instantly with ZERO delay;
  //   hold >= backtrack threshold backtracks cleanly to parent focus level!
  if (!isBinaryInFocusGroup(ctx)) {
    return handleChoiceBinaryStep(ctx, dir, "touch");
  }

  clearDeskHoldSession();
  const targetQKey = ctx.qKey;
  const holdMs = getChoiceBacktrackHoldMs();
  showChoiceHoldVisual(holdMs);

  const holdObj = {
    kind: "binary",
    key: keyChar,
    dir,
    qKey: targetQKey,
    triggered: false,
    timer: null,
  };
  holdObj.timer = setTimeout(() => {
    if (deskHoldState !== holdObj) return;
    holdObj.triggered = true;
    clearChoiceHoldVisual();
    const live = getActiveChoiceContext();
    if (live && !live.answered && live.qKey === targetQKey && getChoiceKeyMode() === "binary") {
      // Long-press Up -> step back 1 level (e.g. D/E -> C/D/E); Long-press Down -> reset to ALL options!
      popChoiceFocusLevel(live, "touch", holdObj.dir === "down");
    }
  }, holdMs);
  deskHoldState = holdObj;
  return true;
}

// Desktop Vocab Card hint key (vk.hint: default S / W / ↑ or any custom key, plus unbound Space):
// - From hidden: immediately expands 1st-stage context hint (0ms); keep holding past holdStage1Ms -> expands full meaning!
// - From hint: brief hold (>= holdStage1Ms) expands full meaning (with live fill on「展开完整释义 ↓」); short tap collapses back to hidden!
// - From full: short tap collapses back to hidden.
function handleDeskVocabHintDown(keyId) {
  if (typeof pendingCommit !== "undefined" && pendingCommit) {
    if (typeof onVocabCardTap === "function") onVocabCardTap();
    return true;
  }
  if (typeof historyCursor !== "undefined" && historyCursor >= 0) {
    if (typeof onVocabCardTap === "function") onVocabCardTap();
    return true;
  }
  if (typeof cardMode === "undefined") {
    if (typeof onVocabCardTap === "function") onVocabCardTap();
    return true;
  }
  if (cardMode === "full") {
    if (typeof collapseVocabCard === "function") collapseVocabCard("touch");
    return true;
  }

  clearDeskHoldSession();
  const holdMs = getHoldStage1Ms();
  const curUid = (typeof queue !== "undefined" && queue && queue[0]) ? (queue[0].uid || queue[0].w || "") : "";
  const fromHidden = (cardMode === "hidden");

  if (fromHidden) {
    // 0ms instant reveal of context hint; continuing to hold seamlessly expands full meaning!
    cardMode = "hint";
    if (typeof cardMaxRevealStage !== "undefined") cardMaxRevealStage = Math.max(cardMaxRevealStage, 1);
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof haptic === "function") haptic("flip", "touch");
    if (typeof renderVocabWithSplitMorph === "function") renderVocabWithSplitMorph();
  }

  const holdObj = {
    kind: "vocab_hint",
    key: keyId,
    fromHidden,
    uid: curUid,
    triggered: false,
    timer: null,
  };
  requestAnimationFrame(() => {
    if (deskHoldState === holdObj) applyHintHoldVisual(holdMs);
  });
  holdObj.timer = setTimeout(() => {
    if (deskHoldState !== holdObj) return;
    holdObj.triggered = true;
    clearVolHoldVisuals();
    const liveUid = (typeof queue !== "undefined" && queue && queue[0]) ? (queue[0].uid || queue[0].w || "") : "";
    if (liveUid !== holdObj.uid || (typeof historyCursor !== "undefined" && historyCursor >= 0)) return;
    if (cardMode === "hint" && typeof expandVocabFullMeaning === "function") {
      expandVocabFullMeaning("touch");
      if (typeof showKeyToast === "function") showKeyToast("📖 已展开完整释义", "ok");
    }
  }, holdMs);
  deskHoldState = holdObj;
  return true;
}

// Keyup handler completes Desktop binary short-tap, ungrouped hold-stage, OR vocab hint short-tap
document.addEventListener("keyup", e => {
  if (!deskHoldState) return;
  const k = normalizeDeskKey(e) || (e.key || "").toLowerCase();
  if (k !== deskHoldState.key) return;

  const hold = deskHoldState;
  clearDeskHoldSession();

  if (hold.kind === "vocab_hint") {
    if (hold.triggered) return; // Hold already expanded full meaning -> consume keyup!
    if (hold.fromHidden) return; // Short tap from hidden already revealed context hint -> stay on hint!
    // Short tap while already on hint -> collapse back to hidden (anti-spoiler toggle)
    const liveUid = (typeof queue !== "undefined" && queue && queue[0]) ? (queue[0].uid || queue[0].w || "") : "";
    if (liveUid === hold.uid && cardMode === "hint" && typeof collapseVocabCard === "function") {
      collapseVocabCard("touch");
    }
    return;
  }

  if (hold.kind === "ungrouped") {
    const live = getActiveChoiceContext();
    if (!live || live.answered || live.qKey !== hold.qKey || getChoiceKeyMode() !== "multitap") return;
    const idx = hold.seq[Math.min(hold.stage, hold.seq.length - 1)];
    lastChoiceAutoSubmitAt = Date.now();
    live.selectByIndex(idx);
    return;
  }

  if (hold.triggered) return; // Long-press backtrack already fired -> consume keyup!
  const live = getActiveChoiceContext();
  if (!live || live.answered || live.qKey !== hold.qKey || getChoiceKeyMode() !== "binary") return;
  handleChoiceBinaryStep(live, hold.dir, "touch");
});

window.addEventListener("blur", () => {
  clearDeskHoldSession();
  cancelVolRawHoldSession();
});

// Entry point for Desktop Scheme 3 (Direct Keybindings, e.g. A/B/C/D/E or A/S/D/F/G)
function handleChoiceDirectKey(ch) {
  if (getChoiceKeyMode() !== "direct") return false;
  const ctx = getActiveChoiceContext();
  if (!ctx || ctx.answered) return false;
  const keys = getChoiceDirectKeys();
  const idx = keys.indexOf(String(ch || "").toLowerCase());
  if (idx < 0 || idx >= ctx.keys.length) return false;
  if (choiceDirectTimer) { clearTimeout(choiceDirectTimer); choiceDirectTimer = null; }
  document.querySelectorAll(".quiz-opts .q-opt.opt-tap-locked").forEach(el => el.classList.remove("opt-tap-locked"));
  const btn = document.querySelector(`.quiz-opts .q-opt[data-opt-idx="${idx}"]`);
  if (btn) btn.classList.add("opt-tap-locked");
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof showKeyToast === "function") showKeyToast(`✓ 选中 ${ctx.keys[idx]}`, "ok");
  const targetQKey = ctx.qKey;
  choiceDirectTimer = setTimeout(() => {
    choiceDirectTimer = null;
    document.querySelectorAll(".quiz-opts .q-opt.opt-tap-locked").forEach(el => el.classList.remove("opt-tap-locked"));
    const live = getActiveChoiceContext();
    if (!live || live.answered || live.qKey !== targetQKey) return;
    live.selectByIndex(idx);
  }, 130);
  return true;
}

function cancelChoiceFocusIfActive() {
  let didCancel = false;
  if (scheme1Pending) {
    clearTimeout(scheme1Pending.timer);
    scheme1Pending = null;
    document.querySelectorAll(".quiz-opts .q-opt.opt-confirm-pending").forEach(el => el.classList.remove("opt-confirm-pending"));
    didCancel = true;
  }
  if (deskHoldState) {
    clearDeskHoldSession();
    didCancel = true;
  }
  if (volHoldSession) {
    cancelVolRawHoldSession();
    didCancel = true;
  }
  if (choiceFocusRange) {
    choiceFocusRange = null;
    choiceFocusStack = [];
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof renderCurrentSubject === "function") renderCurrentSubject();
    syncAndroidChoiceVolInstant();
    return true;
  }
  if (didCancel) {
    if (typeof playSfx === "function") playSfx("flip");
    return true;
  }
  return false;
}
