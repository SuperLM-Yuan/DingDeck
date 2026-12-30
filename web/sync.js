/* DingDeck (叮卡) — Dual-Engine Sync Client (v2.2.0)
 * Engine A: Native App <-> Desktop LAN Direct Sync (HTTP + SSE + Android UDP Auto-Discovery, zero mobile browser needed!)
 * Engine B: Cloud Account Real-Time Sync (Register/Login + JWT + Smart Merge + SSE real-time push)
 * Settings Status Row: Avatar + Login/Connection state + newline Data Sync state
 */
const SYNC_CFG_KEY = "dingdeck_sync_cfg_v1";
// ★ 官方云端同步服务器默认地址（正式上线服务器后只需把这一行改为你的官方域名，如 "https://api.dingdeck.cn"）
const OFFICIAL_CLOUD_SERVER = "https://api.dingdeck.app";

function genDeviceId() {
  return "dd_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);
}

let syncCfg = {
  mode: "none",         // "none" | "lan" | "cloud"
  lanUrl: "",           // e.g. "http://10.52.200.222:18765"
  lanHost: "",
  useCustomServer: false,
  customCloudUrl: "",   // geek self-hosted server override
  cloudUrl: "",         // active endpoint cached for display/compat
  token: "",
  user: null,           // { id, username, nickname, avatarColor }
  lastRev: 0,
  lastSyncAt: 0,
  deviceId: genDeviceId(),
};

function getActiveCloudServerUrl() {
  if (syncCfg.useCustomServer && syncCfg.customCloudUrl) {
    return normalizeBaseUrl(syncCfg.customCloudUrl);
  }
  return normalizeBaseUrl(OFFICIAL_CLOUD_SERVER);
}

let syncRuntime = {
  conn: "offline",       // "offline" | "connecting" | "connected" | "error"
  dataStatus: "local",   // "local" | "synced" | "syncing" | "pending" | "error"
  errorMsg: "",
  localStorageOk: true,
  localStorageErr: "",
  localPending: false,
  activeTab: "cloud",    // "cloud" | "lan"
  authMode: "login",     // "login" | "register"
  dirty: false,
  offlineNotified: false,
};

let netToastTimer = null;
function showNetBottomToast(text, cls = "") {
  const el = document.getElementById("netToast");
  if (!el) return;
  el.textContent = text;
  el.className = "net-toast show " + cls;
  clearTimeout(netToastTimer);
  netToastTimer = setTimeout(() => { el.classList.remove("show"); }, 6500);
}

window.setLocalStorageHealth = function (ok, errMsg = "", pending = false) {
  syncRuntime.localStorageOk = !!ok;
  syncRuntime.localStorageErr = ok ? "" : (errMsg || "本地进度文件读取失败");
  syncRuntime.localPending = !!pending;
  renderSettingsSyncStatus();
};

async function checkDesktopStorageHealth() {
  if (!SERVER_MODE) return true;
  try {
    const r = await fetch("/api/health/storage", { cache: "no-store" });
    if (r.ok) {
      const d = await r.json();
      syncRuntime.localStorageOk = !!d.ok;
      syncRuntime.localStorageErr = d.ok ? "" : (d.error || "本地存档读取失败");
      renderSettingsSyncStatus();
      return !!d.ok;
    }
  } catch (e) {
    syncRuntime.localStorageOk = false;
    syncRuntime.localStorageErr = "本地磁盘服务连接中断";
    renderSettingsSyncStatus();
    return false;
  }
  return true;
}

let syncEventSource = null;
let syncPushTimer = null;
let syncReconnectTimer = null;
let syncInFlight = false;
let localDesktopSse = null;

function loadSyncCfg() {
  try {
    const raw = localStorage.getItem(SYNC_CFG_KEY);
    if (raw) {
      const obj = JSON.parse(raw);
      syncCfg = Object.assign(syncCfg, obj);
      if (!syncCfg.deviceId) syncCfg.deviceId = genDeviceId();
    }
  } catch (e) {}
}

function saveSyncCfg() {
  try { localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(syncCfg)); } catch (e) {}
}

function normalizeBaseUrl(raw) {
  let u = String(raw || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) u = "http://" + u;
  u = u.replace(/\/index\.html.*$/i, "").replace(/\/+$/, "");
  return u;
}

function formatSyncTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const diff = Date.now() - ts;
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  if (diff < 60000) return `刚刚 (${hh}:${mm})`;
  return `${hh}:${mm}`;
}

/* Expose optional high-res word_scenes base URL to immersive.js */
window.getSyncAssetBaseUrl = function () {
  const cUrl = getActiveCloudServerUrl();
  if (syncCfg.mode === "cloud" && cUrl) {
    return cUrl + "/assets/word_scenes/";
  }
  if (syncCfg.mode === "lan" && syncCfg.lanUrl && syncRuntime.conn === "connected") {
    return normalizeBaseUrl(syncCfg.lanUrl) + "/api/word-scene/";
  }
  return "";
};

window.getSyncManifestUrl = function () {
  const cUrl = getActiveCloudServerUrl();
  if (syncCfg.mode === "cloud" && cUrl) {
    return cUrl + "/assets/word_art_manifest.json";
  }
  if (syncCfg.mode === "lan" && syncCfg.lanUrl && syncRuntime.conn === "connected") {
    return normalizeBaseUrl(syncCfg.lanUrl) + "/api/data/word_art_manifest";
  }
  return "";
};

function mergeStudyFields(cur, inc) {
  const result = {};
  const configs = [cur.schedule, inc.schedule].filter(Boolean);
  if (configs.length) result.schedule = configs.sort((a,b) =>
    b.updatedAt-a.updatedAt || (b.prefAt||0)-(a.prefAt||0))[0];
  for (const [name,stamp] of [['journal','at'],['concepts','updatedAt'],['exposure','updatedAt'],['papers','updatedAt']]) {
    if (!cur[name] && !inc[name]) continue;
    const merged = { ...cur[name] };
    for (const [id, entry] of Object.entries(inc[name] || {})) {
      if (!merged[id] || (entry[stamp]||0) > (merged[id][stamp]||0)) merged[id] = entry;
    }
    result[name] = merged;
  }
  const plans = [cur.plan,inc.plan].filter(Boolean);
  if (plans.length) {
    const plan = { ...plans.sort((a,b)=>b.lastActiveDay-a.lastActiveDay)[0], days: {} };
    for (const source of plans) {
      for (const [day,rec] of Object.entries(source.days)) {
        const other = plan.days[day] || {};
        const base = (rec.revision || 0) >= (other.revision || 0) ? rec : other;
        plan.days[day] = { ...base, newDone: { ...other.newDone,...rec.newDone },
          revDone: { ...other.revDone,...rec.revDone } };
      }
    }
    for (const e of Object.values(result.journal || {})) {
      if (e.deleted && plan.days[e.day]) {
        delete plan.days[e.day].newDone[e.uid];
        delete plan.days[e.day].revDone[e.uid];
      }
    }
    result.plan = plan;
  }
  return result;
}


/* Smart client-side monotonic merge (preserves local device prefs like volume/layout/dark!) */
function applyRemoteStateSafely(remoteState) {
  if (!remoteState || typeof remoteState !== "object") return false;
  const prevSnap = JSON.stringify({ vp: state.vocabProg, qp: state.quizProg, cd: (state.customDecks || []).length, cv: Object.keys(state.conceptVault || {}).length, vv: Object.keys(state.vocabVault || {}).length, daily: state.daily, exams: state.examCountdowns });

  // Preserve per-device UI prefs (dark, volume, volKey, keyOpMode, layout, uiStyle, sfx)
  const localPrefs = {
    dark: state.dark,
    uiStyle: state.uiStyle,
    sfx: state.sfx,
    volKey: state.volKey,
    choiceKeyMode: state.choiceKeyMode,
    keyOpMode: state.keyOpMode,
    holdStage1Ms: state.holdStage1Ms,
    holdStage2Ms: state.holdStage2Ms,
    choiceConfirmMs: state.choiceConfirmMs,
    mpencilDoubleTap: state.mpencilDoubleTap,
    mpencilWheelSide: state.mpencilWheelSide,
    volume: state.volume,
    layout: state.layout ? Object.assign({}, state.layout) : undefined,
    deskZenLayout: state.deskZenLayout ? Object.assign({}, state.deskZenLayout) : undefined,
    briefRevealMs: state.briefRevealMs,
    slideAnimMs: state.slideAnimMs,
    cardSlideStyle: state.cardSlideStyle,
    animMaster: state.animMaster,
    animCardSlide: state.animCardSlide,
    animZenMorph: state.animZenMorph,
    animBackdrop: state.animBackdrop,
    animUiMicro: state.animUiMicro,
    onlineCustomBg: state.onlineCustomBg,
    cloudDeckMeta: state.cloudDeckMeta ? Object.assign({}, state.cloudDeckMeta) : {},
  };

  // Monotonic merge of vocabProg
  if (remoteState.vocabProg && typeof remoteState.vocabProg === "object") {
    Object.keys(remoteState.vocabProg).forEach(sid => {
      const inc = remoteState.vocabProg[sid] || {};
      const cur = state.vocabProg[sid] || { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} };
      const mastered = Object.assign({}, cur.mastered || {}, inc.mastered || {});
      const fuzzy = Object.assign({}, cur.fuzzy || {}, inc.fuzzy || {});
      const wrong = Object.assign({}, cur.wrong || {}, inc.wrong || {});
      Object.keys(mastered).forEach(k => { if (inc.mastered && inc.mastered[k] && !(inc.wrong && inc.wrong[k])) delete wrong[k]; });
      const dayDone = {};
      const allDays = new Set([...Object.keys(cur.dayDone || {}), ...Object.keys(inc.dayDone || {})]);
      allDays.forEach(dk => {
        dayDone[dk] = Object.assign({}, (cur.dayDone || {})[dk] || {}, (inc.dayDone || {})[dk] || {});
      });
      const history = {};
      const allHistKeys = new Set([...Object.keys(cur.history || {}), ...Object.keys(inc.history || {})]);
      allHistKeys.forEach(dk => {
        const merged = [];
        const seen = new Map();
        const pushEntry = (e) => {
          if (!e || !e.uid) return;
          if (seen.has(e.uid)) {
            const idx = seen.get(e.uid);
            merged[idx] = { ...e, uid: e.uid, level: e.level || merged[idx].level || "ok" };
          } else {
            seen.set(e.uid, merged.length);
            merged.push({ ...e, uid: e.uid, level: e.level || "ok" });
          }
        };
        ((cur.history || {})[dk] || []).forEach(pushEntry);
        ((inc.history || {})[dk] || []).forEach(pushEntry);
        if (merged.length) history[dk] = merged.slice(-2500);
      });
      // Merge SRS memory curve monotonically (prefer newer updatedAt per uid)
      const srs = Object.assign({}, cur.srs || {});
      Object.keys(inc.srs || {}).forEach(uid => {
        const a = srs[uid], b = (inc.srs || {})[uid];
        if (!b || typeof b !== "object") return;
        if (!a || (Number(b.updatedAt) || 0) >= (Number(a.updatedAt) || 0)) srs[uid] = Object.assign({}, b);
      });
      state.vocabProg[sid] = { mastered, wrong, fuzzy, dayDone, history, srs, ...mergeStudyFields(cur, inc) };
    });
  }

  // Monotonic merge of quizProg
  if (remoteState.quizProg && typeof remoteState.quizProg === "object") {
    Object.keys(remoteState.quizProg).forEach(sid => {
      const inc = remoteState.quizProg[sid] || {};
      const cur = state.quizProg[sid] || { done: {}, wrong: {}, srs: {}, startDate: "" };
      const done = Object.assign({}, cur.done || {}, inc.done || {});
      const wrong = Object.assign({}, cur.wrong || {}, inc.wrong || {});
      // A correct retry keeps the original mistake available for review.
      const srs = Object.assign({}, cur.srs || {});
      Object.keys(inc.srs || {}).forEach(qid => {
        const a = srs[qid], b = (inc.srs || {})[qid];
        if (!b || typeof b !== "object") return;
        if (!a || (Number(b.updatedAt) || 0) >= (Number(a.updatedAt) || 0)) srs[qid] = Object.assign({}, b);
      });
      const startDate = (cur.startDate && inc.startDate)
        ? (inc.startDate < cur.startDate ? inc.startDate : cur.startDate)
        : (cur.startDate || inc.startDate || "");
      state.quizProg[sid] = { done, wrong, srs, startDate, ...mergeStudyFields(cur, inc) };
    });
  }

  // Merge custom decks by id
  if (Array.isArray(remoteState.customDecks) && remoteState.customDecks.length) {
    const byId = new Map((state.customDecks || []).map(d => [d.id, d]));
    remoteState.customDecks.forEach(d => {
      if (d && d.id) {
        byId.set(d.id, d);
        if (d.questions) { initializeQuizDeck(d); return; }
        if (!state.vocabUI[d.id]) state.vocabUI[d.id] = { day: "d1", sub: "all", mode: "card" };
        if (!state.vocabProg[d.id]) state.vocabProg[d.id] = { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {} };
      }
    });
    state.customDecks = Array.from(byId.values());
  }

  // Merge deck-independent conceptVault & vocabVault monotonically by archivedByDeck
  for (const vaultKey of ["conceptVault", "vocabVault"]) {
    const incVault = remoteState[vaultKey];
    if (!incVault || typeof incVault !== "object") continue;
    if (!state[vaultKey] || typeof state[vaultKey] !== "object") state[vaultKey] = {};
    for (const [k, rv] of Object.entries(incVault)) {
      if (!rv || typeof rv !== "object") continue;
      const lv = state[vaultKey][k];
      if (!lv) {
        state[vaultKey][k] = Object.assign({}, rv);
      } else {
        lv.decks = [...new Set([...(lv.decks || []), ...(rv.decks || [])])];
        lv.archivedByDeck = Object.assign({}, rv.archivedByDeck || {}, lv.archivedByDeck || {});
        if (vaultKey === "conceptVault" && !lv.customCard && rv.customCard) lv.customCard = rv.customCard;
        if (vaultKey === "vocabVault" && !lv.m && rv.m) lv.m = rv.m;
        lv.updatedAt = Math.max(Number(lv.updatedAt) || 0, Number(rv.updatedAt) || 0);
      }
    }
  }

  if (Array.isArray(remoteState.hiddenBuiltinDecks)) {
    state.hiddenBuiltinDecks = [...new Set([...(state.hiddenBuiltinDecks || []), ...remoteState.hiddenBuiltinDecks])];
  }
  const exams = readExamCountdowns(remoteState.examCountdowns);
  if (exams && exams.updatedAt > (state.examCountdowns?.updatedAt ?? -1)) {
    state.examCountdowns = exams;
  }
  if (remoteState.daily && Number.isFinite(Number(remoteState.daily))) {
    state.daily = Number(remoteState.daily);
  }

  Object.assign(state, localPrefs);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  if (ANDROID_MODE) {
    try { window.AndroidBridge.saveProgress(JSON.stringify(state)); } catch (e) {}
  }

  const nextSnap = JSON.stringify({ vp: state.vocabProg, qp: state.quizProg, cd: (state.customDecks || []).length, cv: Object.keys(state.conceptVault || {}).length, vv: Object.keys(state.vocabVault || {}).length, daily: state.daily, exams: state.examCountdowns });
  return prevSnap !== nextSnap;
}

function buildSyncStatePayload() {
  const copy = JSON.parse(JSON.stringify(state));
  delete copy.cloudDeckMeta;
  copy._syncMeta = {
    rev: syncCfg.lastRev || 0,
    updatedAt: Date.now(),
    deviceId: syncCfg.deviceId,
  };
  return copy;
}

/* ==================== RENDER SETTINGS STATUS CARD + HEADER BADGE ==================== */
function getSyncStatusViewModel() {
  const hasCloudAccount = !!(syncCfg.token && syncCfg.user);
  const nick = hasCloudAccount ? (syncCfg.user.nickname || syncCfg.user.username) : "";
  const uname = hasCloudAccount ? syncCfg.user.username : "";
  const avatarText = hasCloudAccount ? nick.slice(0, 1).toUpperCase() : "";
  const avatarColor = hasCloudAccount ? (syncCfg.user.avatarColor || "#2563EB") : "#1F4E79";

  const localBroken = !syncRuntime.localStorageOk;
  const isRemoteSyncPending = syncRuntime.dataStatus === "syncing" || syncRuntime.dataStatus === "pending" || syncRuntime.dirty;
  const isLocalSaving = syncRuntime.localPending;

  // Strict 3-color status dot rule:
  // RED (err)   : network connection failed OR local file read/write failed (e.g. deleted json)
  // YELLOW (warn): LAN ready or logged in, but file/data sync is NOT finished yet
  // GREEN (ok)  : LAN ready or logged in AND data sync is complete
  let dotCls = "ok";
  let line1 = "";
  let line2 = "";
  let line2Cls = "";
  let badgeText = "";

  if (syncCfg.mode === "cloud" && hasCloudAccount) {
    // Logged in -> ALWAYS display concise "账号已登录" (never clipped!)
    line1 = "账号已登录";
    if (localBroken || syncRuntime.conn === "error" || syncRuntime.dataStatus === "error") {
      dotCls = "err";
      badgeText = `云端连接失败 · @${uname}`;
      line2 = localBroken
        ? `本地存档读取失败（${syncRuntime.localStorageErr}）`
        : "网络连接失败 · 已加载本地存档，联网后自动同步";
      line2Cls = "err";
    } else if (syncRuntime.conn === "connecting" || isRemoteSyncPending || isLocalSaving) {
      dotCls = "warn";
      badgeText = `同步中 · @${uname}`;
      line2 = syncRuntime.dataStatus === "syncing" || syncRuntime.conn === "connecting"
        ? "正在同步云端数据…"
        : "有本地新进度未完成同步";
      line2Cls = "warn";
    } else {
      dotCls = "ok";
      badgeText = `云端已同步 · @${uname}`;
      const tStr = formatSyncTime(syncCfg.lastSyncAt);
      line2 = `数据已同步${tStr ? " · " + tStr : ""}`;
      line2Cls = "ok";
    }
  } else if (syncCfg.mode === "lan" && syncCfg.lanUrl) {
    const shortHost = syncCfg.lanHost || syncCfg.lanUrl.replace(/^https?:\/\//i, "");
    if (localBroken || syncRuntime.conn === "error" || syncRuntime.dataStatus === "error") {
      dotCls = "err";
      line1 = "本地局域网连接失败";
      badgeText = "局域网连接失败";
      line2 = localBroken ? syncRuntime.localStorageErr : "无法连到电脑，已使用本机存档";
      line2Cls = "err";
    } else if (syncRuntime.conn === "connecting" || isRemoteSyncPending || isLocalSaving) {
      dotCls = "warn";
      line1 = "本地局域网已连接";
      badgeText = `局域网同步中 · ${shortHost}`;
      line2 = "正在与电脑同步进度…";
      line2Cls = "warn";
    } else {
      dotCls = "ok";
      line1 = "本地局域网已连接";
      badgeText = `局域网已同步 · ${shortHost}`;
      const tStr = formatSyncTime(syncCfg.lastSyncAt);
      line2 = `数据已同步${tStr ? " · " + tStr : ""}`;
      line2Cls = "ok";
    }
  } else if (SERVER_MODE) {
    // Desktop local LAN server mode (not logged in): ONLY show "本地局域网服务已就绪"
    line1 = "本地局域网服务已就绪";
    if (localBroken) {
      dotCls = "err";
      badgeText = "本地存档读取失败";
      line2 = syncRuntime.localStorageErr || "本地 JSON 文件读取失败";
      line2Cls = "err";
    } else if (isLocalSaving) {
      dotCls = "warn";
      badgeText = "正在保存本地存档…";
      line2 = "本地进度尚未同步写入完成…";
      line2Cls = "warn";
    } else {
      dotCls = "ok";
      badgeText = "磁盘持久化 · 局域网就绪";
      line2 = "本机存档已同步";
      line2Cls = "ok";
    }
  } else {
    line1 = "本地离线存档已就绪";
    if (localBroken) {
      dotCls = "err";
      badgeText = "本地存档读取失败";
      line2 = syncRuntime.localStorageErr || "本地进度读取失败";
      line2Cls = "err";
    } else if (isLocalSaving) {
      dotCls = "warn";
      badgeText = "正在写入本地存档…";
      line2 = "正在写入本机进度…";
      line2Cls = "warn";
    } else {
      dotCls = "ok";
      badgeText = ANDROID_MODE ? "原生离线存储 · 音量键盲刷" : "本地浏览器持久记忆";
      line2 = "本机存档已同步";
      line2Cls = "ok";
    }
  }

  return { hasCloudAccount, avatarText, avatarColor, dotCls, line1, line2, line2Cls, badgeText };
}

function renderSettingsSyncStatus() {
  const vm = getSyncStatusViewModel();
  const card = document.getElementById("settingsSyncCard");
  if (card) {
    const avatarHtml = vm.hasCloudAccount
      ? `<div class="sync-avatar" style="background:${esc(vm.avatarColor)}">${esc(vm.avatarText)}</div>`
      : `<div class="sync-avatar"><img src="icon.png" alt="叮卡"></div>`;
    const canQuickSync = (syncCfg.mode === "cloud" && vm.hasCloudAccount) || (syncCfg.mode === "lan" && syncCfg.lanUrl);
    const rightBtnHtml = vm.hasCloudAccount
      ? `<button class="sync-mini-btn danger" onclick="cloudLogout()">退出登录</button>`
      : `<button class="sync-mini-btn primary" onclick="openSyncModal()">登录/注册</button>`;
    card.innerHTML = `
      <div class="sync-avatar-wrap">
        ${avatarHtml}
        <span class="sync-avatar-dot ${vm.dotCls}"></span>
      </div>
      <div class="sync-status-body">
        <div class="sync-status-line1">${esc(vm.line1)}</div>
        <div class="sync-status-line2 ${vm.line2Cls}">${esc(vm.line2)}</div>
      </div>
      <div class="sync-status-actions" onclick="event.stopPropagation()">
        ${canQuickSync ? `<button class="sync-mini-btn" title="立即同步" onclick="syncNow('manual')">↻</button>` : ""}
        ${rightBtnHtml}
      </div>`;
  }

  const sb = document.getElementById("syncBadge");
  if (sb && vm.badgeText) sb.textContent = vm.badgeText;
  const dsb = document.getElementById("deskSyncBadge");
  if (dsb && vm.badgeText) dsb.textContent = vm.badgeText;

  // Update Settings "自建服务器连接" row subtitle
  const csSub = document.getElementById("lblCustomServerStat");
  if (csSub) {
    if (syncCfg.useCustomServer && syncCfg.customCloudUrl) {
      csSub.textContent = `已启用自建节点：${syncCfg.customCloudUrl}`;
      csSub.style.color = "var(--primary)";
    } else {
      csSub.textContent = "默认直连官方云服务器；极客用户可切换私有节点";
      csSub.style.color = "var(--muted)";
    }
  }
}

/* ==================== CORE SYNC OPERATIONS (LAN & CLOUD) ==================== */
async function syncFetchJson(url, opts = {}, timeoutMs = 10000) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const resp = await fetch(url, Object.assign({}, opts, ctrl ? { signal: ctrl.signal } : {}));
    const data = await resp.json().catch(() => ({}));
    return { ok: resp.ok, status: resp.status, data };
  } catch (e) {
    return { ok: false, status: 0, error: e.name === "AbortError" ? "连接超时(10s)" : "无法连接服务器" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function syncNow(reason = "auto") {
  if (syncInFlight) return false;
  if (syncCfg.mode === "none") {
    renderSettingsSyncStatus();
    return false;
  }
  syncInFlight = true;
  if (syncRuntime.conn !== "connected") syncRuntime.conn = "connecting";
  syncRuntime.dataStatus = "syncing";
  syncRuntime.errorMsg = "";
  renderSettingsSyncStatus();

  try {
    if (syncCfg.mode === "cloud") {
      const base = getActiveCloudServerUrl();
      if (!base || !syncCfg.token) {
        syncRuntime.conn = "offline";
        syncRuntime.dataStatus = "local";
        return false;
      }
      const headers = { "Content-Type": "application/json", "Authorization": "Bearer " + syncCfg.token };

      // 1. Pull latest from cloud if we haven't pulled yet or triggered by remote SSE
      if (reason === "sse" || reason === "init" || !syncRuntime.dirty) {
        const pull = await syncFetchJson(base + "/api/sync/pull", { headers });
        if (!pull.ok) {
          if (pull.status === 401) {
            syncRuntime.conn = "error";
            syncRuntime.dataStatus = "error";
            syncRuntime.errorMsg = "登录已过期，请重新登录";
            return false;
          }
          throw new Error(pull.error || pull.data?.error || "拉取失败");
        }
        syncRuntime.conn = "connected";
        const rRev = Number(pull.data.rev || 0);
        if (pull.data.state && Object.keys(pull.data.state).length) {
          const changed = applyRemoteStateSafely(pull.data.state);
          syncCfg.lastRev = Math.max(syncCfg.lastRev || 0, rRev);
          if (changed && typeof rebuildCurrentQueue === "function" && reason === "sse") {
            buildBottomCarousel();
            rebuildCurrentQueue(false);
            showKeyToast("已自动同步其他设备的最新进度", "ok");
          }
        }
        // If cloud is empty (rev 0) or local has unsynced edits, push now!
        if (rRev === 0 || syncRuntime.dirty || reason === "manual") {
          const push = await syncFetchJson(base + "/api/sync/push", {
            method: "POST",
            headers,
            body: JSON.stringify({
              baseRev: syncCfg.lastRev || 0,
              deviceId: syncCfg.deviceId,
              state: buildSyncStatePayload(),
            }),
          });
          if (!push.ok) throw new Error(push.error || push.data?.error || "上传失败");
          syncCfg.lastRev = Number(push.data.rev || syncCfg.lastRev);
          if (push.data.merged && push.data.state) {
            applyRemoteStateSafely(push.data.state);
          }
        }
      } else {
        // Push local changes directly (server auto-merges if baseRev is behind!)
        const push = await syncFetchJson(base + "/api/sync/push", {
          method: "POST",
          headers,
          body: JSON.stringify({
            baseRev: syncCfg.lastRev || 0,
            deviceId: syncCfg.deviceId,
            state: buildSyncStatePayload(),
          }),
        });
        if (!push.ok) throw new Error(push.error || push.data?.error || "上传失败");
        syncRuntime.conn = "connected";
        syncCfg.lastRev = Number(push.data.rev || syncCfg.lastRev);
        if (push.data.merged && push.data.state) {
          applyRemoteStateSafely(push.data.state);
        }
      }

      const wasOffline = syncRuntime.offlineNotified;
      syncRuntime.dirty = false;
      syncRuntime.offlineNotified = false;
      syncRuntime.dataStatus = "synced";
      syncCfg.lastSyncAt = Date.now();
      saveSyncCfg();
      if (reason === "manual") showKeyToast("云端数据双向同步完成！", "ok");
      else if (wasOffline) showNetBottomToast("网络已恢复，本地进度已自动上传同步到云端", "ok");
      return true;
    }

    if (syncCfg.mode === "lan") {
      const base = normalizeBaseUrl(syncCfg.lanUrl);
      if (!base) return false;
      const push = await syncFetchJson(base + "/api/sync/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: syncCfg.deviceId,
          state: buildSyncStatePayload(),
        }),
      }, 5000);
      if (!push.ok || !push.data.ok) {
        throw new Error(push.error || push.data?.error || "请确认电脑已打开叮卡且在同一 Wi-Fi");
      }
      syncRuntime.conn = "connected";
      syncCfg.lastRev = Number(push.data.rev || syncCfg.lastRev);
      if (push.data.state && Object.keys(push.data.state).length) {
        const changed = applyRemoteStateSafely(push.data.state);
        if (changed && typeof rebuildCurrentQueue === "function" && (reason === "sse" || reason === "manual")) {
          buildBottomCarousel();
          rebuildCurrentQueue(false);
        }
      }
      syncRuntime.dirty = false;
      syncRuntime.dataStatus = "synced";
      syncCfg.lastSyncAt = Date.now();
      saveSyncCfg();
      if (reason === "manual") showKeyToast("局域网双向同步完成！", "ok");
      return true;
    }
  } catch (e) {
    syncRuntime.conn = "error";
    syncRuntime.dataStatus = "error";
    syncRuntime.errorMsg = e.message || "网络异常";
    if (syncCfg.mode === "cloud" && syncCfg.token && !syncRuntime.offlineNotified) {
      syncRuntime.offlineNotified = true;
      showNetBottomToast("网络状态不好，已加载本地进度存档，联网后将自动上传同步", "warn");
    } else if (reason === "manual") {
      showKeyToast("同步失败：" + syncRuntime.errorMsg, "no");
    }
    return false;
  } finally {
    syncInFlight = false;
    renderSettingsSyncStatus();
  }
}

/* ==================== REAL-TIME SSE STREAM (CLOUD + LAN + DESKTOP SELF-LISTEN) ==================== */
function stopRealtimeStream() {
  if (syncEventSource) {
    try { syncEventSource.close(); } catch (e) {}
    syncEventSource = null;
  }
  clearTimeout(syncReconnectTimer);
}

function startRealtimeStream() {
  stopRealtimeStream();
  if (typeof EventSource === "undefined") return;

  let sseUrl = "";
  if (syncCfg.mode === "cloud" && syncCfg.token) {
    const base = getActiveCloudServerUrl();
    if (base) sseUrl = base + "/api/sync/events?token=" + encodeURIComponent(syncCfg.token);
  } else if (syncCfg.mode === "lan" && syncCfg.lanUrl) {
    sseUrl = normalizeBaseUrl(syncCfg.lanUrl) + "/api/sync/events";
  } else {
    return;
  }

  try {
    const es = new EventSource(sseUrl);
    syncEventSource = es;
    es.addEventListener("ready", () => {
      syncRuntime.conn = "connected";
      renderSettingsSyncStatus();
    });
    es.addEventListener("sync", ev => {
      try {
        const msg = JSON.parse(ev.data || "{}");
        if (msg.deviceId && msg.deviceId === syncCfg.deviceId) return;
        syncNow("sse");
      } catch (e) {}
    });
    es.onerror = () => {
      if (syncEventSource !== es) return;
      try { es.close(); } catch (e) {}
      syncEventSource = null;
      syncRuntime.conn = "error";
      if (syncRuntime.dirty) syncRuntime.dataStatus = "pending";
      renderSettingsSyncStatus();
      clearTimeout(syncReconnectTimer);
      syncReconnectTimer = setTimeout(() => {
        if (syncCfg.mode !== "none") startRealtimeStream();
      }, 6000);
    };
  } catch (e) {}
}

function startDesktopLocalLanListener() {
  if (!SERVER_MODE || typeof EventSource === "undefined" || localDesktopSse) return;
  try {
    const es = new EventSource("/api/sync/events");
    localDesktopSse = es;
    es.addEventListener("sync", async ev => {
      try {
        const msg = JSON.parse(ev.data || "{}");
        if (msg.deviceId && msg.deviceId === syncCfg.deviceId) return;
        const r = await fetch("/api/progress", { cache: "no-store" });
        if (r.ok) {
          const disk = await r.json();
          const changed = applyRemoteStateSafely(disk);
          if (changed && typeof rebuildCurrentQueue === "function") {
            buildBottomCarousel();
            rebuildCurrentQueue(false);
            showKeyToast("已实时收到手机端局域网同步进度！", "ok");
          }
        }
      } catch (e) {}
    });
  } catch (e) {}
}

/* Called by app.js saveState() */
window.onLocalStateSaved = function () {
  if (syncCfg.mode === "none") return;
  syncRuntime.dirty = true;
  if (syncRuntime.dataStatus !== "syncing") {
    syncRuntime.dataStatus = "pending";
    renderSettingsSyncStatus();
  }
  clearTimeout(syncPushTimer);
  syncPushTimer = setTimeout(() => { syncNow("push"); }, 900);
};

/* Called by app.js boot() after initPersistence() */
window.initSyncEngine = async function () {
  loadSyncCfg();
  if (SERVER_MODE) startDesktopLocalLanListener();
  if (syncCfg.mode === "cloud" && syncCfg.token) {
    renderSettingsSyncStatus();
    await syncNow("init");
    startRealtimeStream();
  } else if (syncCfg.mode === "lan" && syncCfg.lanUrl) {
    renderSettingsSyncStatus();
    await syncNow("init");
    startRealtimeStream();
  } else {
    renderSettingsSyncStatus();
  }
};

window.addEventListener("online", () => {
  if (syncCfg.mode !== "none") {
    syncNow("auto");
    startRealtimeStream();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && syncCfg.mode !== "none") {
    syncNow("auto");
  }
});

/* ==================== UNIFIED SYNC CENTER MODAL UI ==================== */
function openSyncModal(defaultTab) {
  closeSettings();
  if (defaultTab) syncRuntime.activeTab = defaultTab;
  else if (syncCfg.mode === "lan") syncRuntime.activeTab = "lan";
  else syncRuntime.activeTab = "cloud";
  renderSyncModalBody();
  document.getElementById("syncModal").classList.add("open");
}

function closeSyncModal() {
  document.getElementById("syncModal").classList.remove("open");
}

function switchSyncTab(tab) {
  syncRuntime.activeTab = tab;
  renderSyncModalBody();
}

function setSyncMsg(text, cls = "muted") {
  const el = document.getElementById("syncModalMsg");
  if (!el) return;
  el.textContent = text || "";
  el.className = "sync-msg " + cls;
}

function renderSyncModalBody() {
  const box = document.getElementById("syncModalBody");
  if (!box) return;
  const tab = syncRuntime.activeTab;
  const tabsHtml = `
    <div class="sync-tabs">
      <button class="sync-tab ${tab==='cloud'?'active':''}" onclick="switchSyncTab('cloud')">☁️ 云端账号实时同步</button>
      <button class="sync-tab ${tab==='lan'?'active':''}" onclick="switchSyncTab('lan')">📶 局域网直连（免网页）</button>
    </div>`;

  if (tab === "cloud") {
    const loggedIn = !!(syncCfg.token && syncCfg.user);
    const isCustomNode = !!(syncCfg.useCustomServer && syncCfg.customCloudUrl);
    const nodeNoteHtml = isCustomNode
      ? `<div class="sync-node-banner custom">
          <span>🔧 当前连接自建服务器：<b>${esc(syncCfg.customCloudUrl)}</b></span>
          <button class="sync-link-btn" onclick="closeSyncModal();openCustomServerModal()">更改</button>
        </div>`
      : `<div class="sync-node-banner">
          <span>☁️ 叮卡官方云同步 · 全端实时加密漫游</span>
        </div>`;

    if (loggedIn) {
      const vm = getSyncStatusViewModel();
      box.innerHTML = tabsHtml + nodeNoteHtml + `
        <div class="sync-box">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
            <div class="sync-avatar" style="background:${esc(vm.avatarColor)};width:38px;height:38px;font-size:15px">${esc(vm.avatarText)}</div>
            <div style="flex:1;min-width:0">
              <div style="font-weight:800;font-size:14px">${esc(syncCfg.user.nickname)} <span style="font-weight:500;color:var(--muted)">@${esc(syncCfg.user.username)}</span></div>
              <div style="font-size:12px;color:var(--muted)">${isCustomNode ? "自建私有云节点" : "叮卡官方云端账号"}</div>
            </div>
            <span class="sync-live-pill ${syncRuntime.conn==='connected'?'':(syncRuntime.conn==='error'?'err':'warn')}">
              ${syncRuntime.conn==='connected'?'已连接':(syncRuntime.conn==='error'?'连接失败':'连接中')}
            </span>
          </div>
          <div style="font-size:12.5px;color:var(--muted)">${esc(vm.line2)}</div>
        </div>
        <div id="syncModalMsg" class="sync-msg muted"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="primary-btn" style="flex:1;margin:0" onclick="syncNow('manual')">↻ 立即双向同步</button>
          <button class="pill-btn" style="padding:8px 13px;color:var(--red);border-color:var(--red)" onclick="cloudLogout()">退出登录</button>
        </div>`;
    } else {
      const isReg = syncRuntime.authMode === "register";
      box.innerHTML = tabsHtml + nodeNoteHtml + `
        <div class="sync-field">
          <label>用户名（3–24 位字母/数字/下划线）</label>
          <input id="inAuthUser" class="sync-input" autocomplete="username" placeholder="请输入用户名">
        </div>
        ${isReg ? `
        <div class="sync-field">
          <label>昵称（可选，用于显示头像）</label>
          <input id="inAuthNick" class="sync-input" placeholder="例如 袁同学">
        </div>` : ""}
        <div class="sync-field">
          <label>密码（至少 6 位）</label>
          <input id="inAuthPass" type="password" class="sync-input" autocomplete="${isReg?'new-password':'current-password'}" placeholder="请输入密码">
        </div>
        <div id="syncModalMsg" class="sync-msg muted">登录叮卡账号即可在手机与电脑之间实时同步背词进度与错词本（离线自动暂存本地）。</div>
        <div style="display:flex;gap:8px;align-items:center;margin-top:8px">
          <button class="primary-btn" style="flex:1;margin:0" onclick="submitCloudAuth()">${isReg ? "注册并开启云同步" : "登录并实时同步"}</button>
          <button class="pill-btn" style="padding:8px 12px" onclick="syncRuntime.authMode='${isReg?'login':'register'}';renderSyncModalBody()">${isReg ? "已有账号？去登录" : "没有账号？去注册"}</button>
        </div>`;
    }
  } else {
    // LAN Direct Sync Tab
    if (SERVER_MODE && !ANDROID_MODE) {
      const lanBase = (LAN_URL || "").replace(/\/index\.html.*$/i, "");
      box.innerHTML = tabsHtml + `
        <div class="sync-box">
          <div style="font-weight:800;margin-bottom:4px">本机电脑局域网同步服务已启动</div>
          <div style="color:var(--muted);margin-bottom:8px">
            手机与电脑连在同一个 Wi-Fi 时，直接打开<b>手机叮卡 App → 设置 → 局域网直连</b>，点击「自动发现电脑」或填入下方地址，<b>无需打开手机浏览器</b>即可与电脑实时双向同步！
          </div>
          <div style="background:var(--card);border:1px solid var(--border);border-radius:9px;padding:9px 11px;font-family:Consolas,monospace;font-size:14.5px;font-weight:800;color:var(--primary);word-break:break-all;text-align:center">${esc(lanBase || LAN_URL)}</div>
          <div style="display:flex;gap:8px;margin-top:9px">
            <button class="primary-btn" style="flex:1;margin:0" onclick="copyTextGeneric('${esc(lanBase || LAN_URL)}','已复制局域网直连地址！')">复制 App 直连地址</button>
            <button class="pill-btn" style="padding:8px 11px" onclick="copyTextGeneric('${esc(LAN_URL)}','已复制手机浏览器网址！')">复制网页版地址</button>
          </div>
        </div>
        <div style="font-size:12px;color:var(--muted);line-height:1.55">
          • 电脑端已自动开启 <b>UDP 同网发现 (18769)</b> 与 <b>SSE 实时接收</b>，手机一刷词电脑进度条立刻跟着走。
        </div>`;
    } else {
      const isLanOn = syncCfg.mode === "lan" && !!syncCfg.lanUrl;
      box.innerHTML = tabsHtml + `
        <div class="sync-box">
          <div style="font-weight:800;margin-bottom:4px">同 Wi-Fi 电脑直连（无需开手机浏览器）</div>
          <div style="color:var(--muted)">
            确保电脑已打开叮卡桌面版且手机与电脑在同一 Wi-Fi 下，点击下方自动发现或填入电脑地址，手机 App 即可在后台与电脑双向同步进度。
          </div>
        </div>
        <div class="sync-field">
          <label>电脑局域网地址</label>
          <div style="display:flex;gap:6px">
            <input id="inLanUrl" class="sync-input" placeholder="例如 http://10.52.200.222:18765" value="${esc(syncCfg.lanUrl || '')}">
            ${ANDROID_MODE ? `<button class="pill-btn" style="white-space:nowrap;padding:0 11px" onclick="discoverLanDesktop()">🔍 自动发现</button>` : ""}
          </div>
        </div>
        <div id="syncModalMsg" class="sync-msg muted">${isLanOn ? "当前已配置局域网直连：" + esc(syncCfg.lanUrl) : ""}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          <button class="primary-btn" style="flex:1;margin:0" onclick="connectLanDesktop()">连接电脑并立即同步</button>
          ${isLanOn ? `<button class="pill-btn" style="padding:8px 12px;color:var(--red);border-color:var(--red)" onclick="disconnectSync()">断开局域网</button>` : ""}
        </div>`;
    }
  }
}

function copyTextGeneric(txt, toast) {
  if (!txt) return;
  if (ANDROID_MODE && typeof window.AndroidBridge.copyText === "function") {
    window.AndroidBridge.copyText(txt);
    showKeyToast(toast || "已复制", "ok");
    return;
  }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(txt).then(() => showKeyToast(toast || "已复制", "ok"));
  } else {
    alert(txt);
  }
}

async function submitCloudAuth() {
  const base = getActiveCloudServerUrl();
  const username = (document.getElementById("inAuthUser")?.value || "").trim();
  const password = document.getElementById("inAuthPass")?.value || "";
  const nickname = (document.getElementById("inAuthNick")?.value || "").trim();
  if (!username || !password) { setSyncMsg("请输入用户名和密码", "err"); return; }

  const endpoint = syncRuntime.authMode === "register" ? "/api/auth/register" : "/api/auth/login";
  setSyncMsg(syncRuntime.authMode === "register" ? "正在连接服务器注册账号…" : "正在连接服务器登录…", "muted");
  const r = await syncFetchJson(base + endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password, nickname }),
  }, 10000);
  if (!r.ok || !r.data || !r.data.ok) {
    const errTxt = r.status === 0
      ? "官方云端服务器暂未连通（若为私有部署请前往「设置 → 自建服务器连接」配置节点）"
      : (r.data?.error || r.error || "操作失败");
    setSyncMsg("✕ " + errTxt, "err");
    return;
  }
  syncCfg.mode = "cloud";
  syncCfg.cloudUrl = base;
  syncCfg.token = r.data.token;
  syncCfg.user = r.data.user;
  syncCfg.lastRev = Number(r.data.rev || 0);
  saveSyncCfg();
  syncRuntime.conn = "connected";
  await syncNow("manual");
  startRealtimeStream();
  renderSyncModalBody();
}

/* ==================== SELF-HOSTED SERVER SUB-PAGE & BUILT-IN ILLUSTRATED GUIDE ==================== */
function openCustomServerModal() {
  closeSettings();
  const inp = document.getElementById("inCustomServerUrl");
  if (inp) inp.value = syncCfg.customCloudUrl || "";
  const badge = document.getElementById("csActiveBadge");
  if (badge) {
    badge.textContent = (syncCfg.useCustomServer && syncCfg.customCloudUrl)
      ? `当前使用自建节点：${syncCfg.customCloudUrl}`
      : "当前使用默认官方云服务器";
  }
  const msg = document.getElementById("csModalMsg");
  if (msg) { msg.textContent = ""; msg.className = "sync-msg muted"; }
  const rst = document.getElementById("btnResetOfficialSrv");
  if (rst) rst.style.display = (syncCfg.useCustomServer && syncCfg.customCloudUrl) ? "inline-block" : "none";
  document.getElementById("customServerModal").classList.add("open");
}

function closeCustomServerModal() {
  document.getElementById("customServerModal").classList.remove("open");
}

async function testCustomServerConn() {
  const raw = document.getElementById("inCustomServerUrl")?.value || "";
  const base = normalizeBaseUrl(raw);
  const msg = document.getElementById("csModalMsg");
  if (!base) {
    if (msg) { msg.textContent = "✕ 请先输入自建服务器地址"; msg.className = "sync-msg err"; }
    return;
  }
  if (msg) { msg.textContent = "正在检测服务器连通性…"; msg.className = "sync-msg muted"; }
  const r = await syncFetchJson(base + "/api/health", {}, 6000);
  if (r.ok && r.data && r.data.ok) {
    if (msg) { msg.textContent = `✓ 连接成功！节点：${r.data.service || 'DingDeck'} v${r.data.version || ''}`; msg.className = "sync-msg ok"; }
  } else {
    if (msg) { msg.textContent = `✕ 连接失败（${r.error || '请检查域名、端口 18770 与安全组放行'}）`; msg.className = "sync-msg err"; }
  }
}

function saveCustomServerUrl() {
  const base = normalizeBaseUrl(document.getElementById("inCustomServerUrl")?.value || "");
  const msg = document.getElementById("csModalMsg");
  if (!base) {
    if (msg) { msg.textContent = "✕ 请输入有效的 http(s) 服务器地址"; msg.className = "sync-msg err"; }
    return;
  }
  const changed = syncCfg.customCloudUrl !== base || !syncCfg.useCustomServer;
  syncCfg.useCustomServer = true;
  syncCfg.customCloudUrl = base;
  syncCfg.cloudUrl = base;
  if (changed && syncCfg.token) {
    // Switching backend server invalidates previous server's token
    stopRealtimeStream();
    syncCfg.token = "";
    syncCfg.user = null;
    syncCfg.mode = "none";
    syncCfg.lastRev = 0;
  }
  saveSyncCfg();
  renderSettingsSyncStatus();
  closeCustomServerModal();
  playSfx("ok");
  showKeyToast("已切换至自建私有服务器，请重新登录或注册账号", "ok");
  openSyncModal("cloud");
}

function resetToOfficialServer() {
  stopRealtimeStream();
  syncCfg.useCustomServer = false;
  syncCfg.cloudUrl = OFFICIAL_CLOUD_SERVER;
  if (syncCfg.mode === "cloud") {
    syncCfg.token = "";
    syncCfg.user = null;
    syncCfg.mode = "none";
    syncCfg.lastRev = 0;
  }
  saveSyncCfg();
  renderSettingsSyncStatus();
  closeCustomServerModal();
  playSfx("flip");
  showKeyToast("已恢复默认连接叮卡官方云服务器", "ok");
}

function openServerGuideModal() {
  document.getElementById("serverGuideModal").classList.add("open");
}

function closeServerGuideModal() {
  document.getElementById("serverGuideModal").classList.remove("open");
}

function cloudLogout() {
  if (!confirm("确定退出当前云端账号吗？（本机已有进度会完整保留）")) return;
  stopRealtimeStream();
  syncCfg.mode = "none";
  syncCfg.token = "";
  syncCfg.user = null;
  syncCfg.lastRev = 0;
  saveSyncCfg();
  syncRuntime.conn = "offline";
  syncRuntime.dataStatus = "local";
  syncRuntime.dirty = false;
  renderSettingsSyncStatus();
  renderSyncModalBody();
  showKeyToast("已退出云端账号", "");
}

function discoverLanDesktop() {
  if (!ANDROID_MODE || typeof window.AndroidBridge.discoverLanHostAsync !== "function") {
    setSyncMsg("当前环境不支持 UDP 自动发现，请手动填入电脑显示的局域网地址。", "muted");
    return;
  }
  setSyncMsg("🔍 正在扫描同 Wi-Fi 下的叮卡电脑端…", "muted");
  window.AndroidBridge.discoverLanHostAsync();
}

window.__onLanDiscovered = function (jsonStr) {
  if (!jsonStr) {
    setSyncMsg("未自动发现电脑（请确认电脑已打开叮卡且防火墙未拦截局域网 UDP 18769，也可直接手填 IP）。", "err");
    return;
  }
  try {
    const info = JSON.parse(jsonStr);
    const inp = document.getElementById("inLanUrl");
    if (inp && info.url) inp.value = info.url;
    syncCfg.lanHost = info.host || info.ip || "";
    setSyncMsg(`✓ 已发现电脑：${info.host || ""}（${info.url}），正在自动连接…`, "ok");
    connectLanDesktop();
  } catch (e) {
    setSyncMsg("发现结果解析失败，请手动输入地址。", "err");
  }
};

async function connectLanDesktop() {
  const base = normalizeBaseUrl(document.getElementById("inLanUrl")?.value || "");
  if (!base) { setSyncMsg("请填写电脑局域网地址，例如 http://10.52.200.222:18765", "err"); return; }
  setSyncMsg("正在连接电脑端…", "muted");
  const ping = await syncFetchJson(base + "/api/sync/ping", {}, 4500);
  if (!ping.ok || !ping.data || !ping.data.ok) {
    syncCfg.mode = "lan";
    syncCfg.lanUrl = base;
    saveSyncCfg();
    syncRuntime.conn = "error";
    syncRuntime.dataStatus = "error";
    syncRuntime.errorMsg = ping.error || "连接失败";
    renderSettingsSyncStatus();
    setSyncMsg("✕ 连接失败：请确认电脑已打开叮卡且与手机连接同一 Wi-Fi（并放行 Windows 防火墙）", "err");
    return;
  }
  syncCfg.mode = "lan";
  syncCfg.lanUrl = base;
  syncCfg.lanHost = ping.data.host || ping.data.lan_ip || "";
  saveSyncCfg();
  syncRuntime.conn = "connected";
  await syncNow("manual");
  startRealtimeStream();
  setSyncMsg(`✓ 已连接电脑「${syncCfg.lanHost}」并完成双向同步！`, "ok");
  renderSettingsSyncStatus();
}

function disconnectSync() {
  stopRealtimeStream();
  syncCfg.mode = "none";
  saveSyncCfg();
  syncRuntime.conn = "offline";
  syncRuntime.dataStatus = "local";
  syncRuntime.dirty = false;
  renderSettingsSyncStatus();
  renderSyncModalBody();
  showKeyToast("已断开局域网同步", "");
}
