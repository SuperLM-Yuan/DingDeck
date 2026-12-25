/* ==================== SPLIT-GROUP & DIRECT CHOICE KEY ENGINE (v2.7.2) ==================== */
// Supports 3 schemes selectable in Settings (`state.choiceKeyMode`, default = "binary"):
//   - "binary"   (方案二 · 默认): Always single-tap with ZERO confirm delay! Press Up/Down
//       (Vol-Up/Down or W/S) to focus & gently scale up that group (extra odd option always
//       in lower group, recursive inner divider), then single-tap to pick immediately.
//       Selected wrong group? Long-press (~380ms) Up or Down to backtrack one level!
//   - "multitap" (方案一): Up/Down single & multi-tap from divider (Down: C,D,E; Up: B,A).
//       Every tap immediately hops the highlight and resets the sweeping bottom blue bar (450ms).
//       Rapid switching between options NEVER auto-submits mid-switch; selection commits only
//       when you stop on an option and let the blue confirmation bar finish filling!
//   - "direct"   (方案三 · 仅电脑端): Press dedicated bound keys (default A/B/C/D/E, customizable to
//       A/S/D/F/G or 1/2/3/4/5 in Desktop Settings) to pick options directly with keycap badges.

const DEFAULT_CHOICE_DIRECT_KEYS = ["a", "b", "c", "d", "e"];
const DEFAULT_SCHEME1_CONFIRM_MS = 750; // Scheme 1 default blue-glow dwell duration before auto-confirm
const SCHEME2_BACKTRACK_HOLD_MS = 380;  // Scheme 2: long-press duration to pop back one focus level
const DEFAULT_DESK_KEYBINDS = {
  vocab: { no: "q", mid: "w", ok: "e", hint: "s", prev: "a", next: "d" },
  choice: { up: "w", down: "s", prev: "a", next: "d" },
};

let choiceFocusRange = null;  // { qKey, start, end }
let choiceFocusStack = [];    // [{ start, end }, ...]
let scheme1Pending = null;    // { qKey, dir, count, idx, timer } — single unified Scheme 1 dwell timer
let lastChoiceAutoSubmitAt = 0; // Guard against stray tap right after Scheme 1 auto-submit flipping next page
let deskHoldState = null;     // { key, dir, qKey, triggered, timer } — Desktop Scheme 2 long-press state
let choiceDirectTimer = null; // Brief tactile flash timer for Scheme 3 direct pick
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
    showKeyToast(`方案一选定前等待时长：${formatChoiceConfirmLabel(getChoiceConfirmMs())}`, "ok");
  }
}

function isDesktopChoiceEnv() {
  return (typeof ANDROID_MODE === "undefined" || !ANDROID_MODE) && window.innerWidth >= 960;
}

function getChoiceKeyMode() {
  const raw = state && state.choiceKeyMode;
  if (raw === "multitap") return "multitap";
  if (raw === "direct" && isDesktopChoiceEnv()) return "direct";
  return "binary"; // Default = Scheme 2!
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

function showChoiceHoldVisual(ms) {
  const grp = document.querySelector(".opt-focus-group");
  if (!grp) return;
  grp.classList.remove("backtrack-holding");
  void grp.offsetWidth;
  grp.style.setProperty("--hold-ms", (ms || SCHEME2_BACKTRACK_HOLD_MS) + "ms");
  grp.classList.add("backtrack-holding");
}

function clearChoiceTimersOnly() {
  if (scheme1Pending) {
    clearTimeout(scheme1Pending.timer);
    scheme1Pending = null;
  }
  if (deskHoldState) {
    clearTimeout(deskHoldState.timer);
    deskHoldState = null;
  }
  if (choiceDirectTimer) {
    clearTimeout(choiceDirectTimer);
    choiceDirectTimer = null;
  }
  clearChoiceHoldVisual();
}

function resetChoiceKeySession() {
  choiceFocusRange = null;
  choiceFocusStack = [];
  clearChoiceTimersOnly();
  document.querySelectorAll(".q-opt.opt-tap-preview, .q-opt.opt-tap-locked, .q-opt.opt-confirm-pending")
    .forEach(el => el.classList.remove("opt-tap-preview", "opt-tap-locked", "opt-confirm-pending"));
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
  const seg = document.getElementById("segChoiceKeyMode");
  if (seg) {
    seg.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.val === mode));
  }
  const confirmRow = document.getElementById("rowChoiceConfirmMs");
  if (confirmRow) {
    confirmRow.style.display = (mode === "multitap") ? "flex" : "none";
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
      binary: "方案二：分组聚焦单击（长按可退回）",
      multitap: "方案一：上下分组单多击（蓝条满确认）",
      direct: "方案三：专属字母/自定义键位直选",
    };
    showKeyToast(msgs[state.choiceKeyMode] || msgs.binary, "ok");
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

// ==================== SCHEME 1: RESETTABLE BLUE-BAR DWELL CONFIRMATION ====================
function resolveMultiTapIndex(n, dir, count) {
  const mid = computeChoiceSplit(0, n);
  if (mid === null) return 0;
  const c = Math.max(1, Number(count) || 1);
  if (dir === "down") {
    const lowerLen = n - mid;
    return mid + Math.min(lowerLen - 1, c - 1);
  }
  return Math.max(0, mid - c);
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

// ==================== ANDROID NATIVE VOLUME HOOKS ====================
window.__onChoiceHoldStart = function (dir, ms) {
  const ctx = getActiveChoiceContext();
  if (!ctx || ctx.answered || getChoiceKeyMode() !== "binary" || !isBinaryInFocusGroup(ctx)) return;
  showChoiceHoldVisual(ms || SCHEME2_BACKTRACK_HOLD_MS);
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

// Instant 0ms volume press entry called by MainActivity in Scheme 1 (mode 1) and Scheme 2 (mode 2/3 release)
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
    // If invoked via legacy batched count (e.g. count=2), advance to that target directly with blue bar
    const n = ctx.keys.length;
    const mid = computeChoiceSplit(0, n);
    const maxForDir = mid === null ? 1 : (dir === "up" ? mid : (n - mid));
    const c = Math.min(maxForDir, Math.max(1, Number(count) || 1));
    if (c <= 1) return handleScheme1Press(ctx, dir, "vol");
    if (scheme1Pending) { clearTimeout(scheme1Pending.timer); scheme1Pending = null; }
    scheme1Pending = { qKey: ctx.qKey, dir, count: c - 1, idx: 0, timer: null };
    return handleScheme1Press(ctx, dir, "vol");
  }
  return false;
}

// ==================== DESKTOP KEYBOARD ENTRY POINTS ====================
// Keydown entry for Desktop Up / Down choice key (default W/S, customizable to ↑/↓ etc.) — active in Scheme 1 & Scheme 2 ONLY
function handleChoiceDesktopKey(dir, keyId) {
  const ctx = getActiveChoiceContext();
  if (!ctx) return false;
  if (ctx.answered) {
    if (Date.now() - lastChoiceAutoSubmitAt < 380) return true; // Guard stray late tap right after auto-submit
    return ctx.advanceAfterAnswer();
  }
  const mode = getChoiceKeyMode();
  if (mode === "direct") return false; // In Scheme 3, Up/Down are not split controls (S may be bound to Option B!)

  if (mode === "multitap") {
    return handleScheme1Press(ctx, dir, "touch");
  }

  // Scheme 2 (binary):
  // - At root (no focus group yet): narrow immediately on keydown (0ms latency!)
  // - Inside a focus group: wait on keydown — release < 380ms picks instantly with ZERO delay;
  //   hold >= 380ms backtracks cleanly to parent focus level!
  if (!isBinaryInFocusGroup(ctx)) {
    return handleChoiceBinaryStep(ctx, dir, "touch");
  }

  if (deskHoldState) {
    clearTimeout(deskHoldState.timer);
    deskHoldState = null;
    clearChoiceHoldVisual();
  }

  const dkChoice = getDeskKeybinds().choice;
  const keyChar = keyId || ((dir === "up") ? dkChoice.up : dkChoice.down);
  const targetQKey = ctx.qKey;
  showChoiceHoldVisual(SCHEME2_BACKTRACK_HOLD_MS);

  const holdObj = {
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
  }, SCHEME2_BACKTRACK_HOLD_MS);
  deskHoldState = holdObj;
  return true;
}

// Keyup handler completes Desktop Scheme 2 short-tap (instant selection with 0ms delay!)
document.addEventListener("keyup", e => {
  if (!deskHoldState) return;
  const k = normalizeDeskKey(e) || (e.key || "").toLowerCase();
  if (k !== deskHoldState.key) return;

  const hold = deskHoldState;
  clearTimeout(hold.timer);
  deskHoldState = null;
  clearChoiceHoldVisual();

  if (hold.triggered) return; // Long-press backtrack already fired -> consume keyup!
  const live = getActiveChoiceContext();
  if (!live || live.answered || live.qKey !== hold.qKey || getChoiceKeyMode() !== "binary") return;
  handleChoiceBinaryStep(live, hold.dir, "touch");
});

window.addEventListener("blur", () => {
  if (deskHoldState) {
    clearTimeout(deskHoldState.timer);
    deskHoldState = null;
    clearChoiceHoldVisual();
  }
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
    clearTimeout(deskHoldState.timer);
    deskHoldState = null;
    clearChoiceHoldVisual();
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
