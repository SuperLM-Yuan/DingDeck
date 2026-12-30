/* DingDeck (叮卡) — Official Download Center & On-Demand Visual Resource Pack Manager (v2.2.1)
 * - Immersive mode on-demand visual pack download prompt with graceful fallback to built-in 24 scenes
 * - Official Download Center integrated inside the "全部" modal (Mobile & Desktop)
 * - Supports future remote official decks (with bespoke per-word HD images) & visual pack ZIPs
 */
let STORE_CATALOG = null;
let allDecksTab = "mine"; // "mine" | "store"
let visualPackStatus = { installed: false, count: 0, sizeBytes: 0 };
let visualPackDownloading = false;
let visualPackPollTimer = null;
let lastRemoteCatalogCheckAt = 0;

/* ==================== INDEXEDDB CLOUD DECK STORE (ZERO localStorage QUOTA LIMIT) ==================== */
const CLOUD_DECK_DB = "DingDeckCloudDecks";
const CLOUD_DECK_STORE = "decks";

function openCloudDeckIdb() {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(CLOUD_DECK_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CLOUD_DECK_STORE)) {
          db.createObjectStore(CLOUD_DECK_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) {
      reject(e);
    }
  });
}

async function saveCloudDeckToIdb(deckObj) {
  const db = await openCloudDeckIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CLOUD_DECK_STORE, "readwrite");
    tx.objectStore(CLOUD_DECK_STORE).put(deckObj);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function loadCloudDeckFromIdb(deckId) {
  try {
    const db = await openCloudDeckIdb();
    return await new Promise((resolve) => {
      const tx = db.transaction(CLOUD_DECK_STORE, "readonly");
      const req = tx.objectStore(CLOUD_DECK_STORE).get(deckId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (e) {
    return null;
  }
}

async function removeCloudDeckFromIdb(deckId) {
  try {
    const db = await openCloudDeckIdb();
    return await new Promise((resolve) => {
      const tx = db.transaction(CLOUD_DECK_STORE, "readwrite");
      tx.objectStore(CLOUD_DECK_STORE).delete(deckId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) {
    return false;
  }
}

window.saveCloudDeckToIdb = saveCloudDeckToIdb;
window.loadCloudDeckFromIdb = loadCloudDeckFromIdb;
window.removeCloudDeckFromIdb = removeCloudDeckFromIdb;

function getStoreCloudBaseUrl() {
  if (typeof syncCfg !== "undefined") {
    if (syncCfg.useCustomServer && syncCfg.customCloudUrl) return normalizeBaseUrl(syncCfg.customCloudUrl);
    if (syncCfg.cloudUrl) return normalizeBaseUrl(syncCfg.cloudUrl);
    if (typeof OFFICIAL_CLOUD_SERVER === "string" && OFFICIAL_CLOUD_SERVER && OFFICIAL_CLOUD_SERVER !== "https://api.dingdeck.app") {
      return normalizeBaseUrl(OFFICIAL_CLOUD_SERVER);
    }
    if (syncCfg.mode === "cloud" && typeof getActiveCloudServerUrl === "function") return getActiveCloudServerUrl();
  }
  return "";
}

function classifyMirrorLabel(url) {
  const u = String(url || "");
  if (/raw\.githubusercontent\.com|github\.com/i.test(u)) return "GitHub 源站";
  if (/jsdelivr\.net/i.test(u)) return "国内加速镜像";
  if (/oss-|myqcloud\.com|cos\.|cdn\.|pages\.dev|vercel\.app/i.test(u)) return "国内镜像源";
  return "云服务器源";
}

function appendCacheBustIfNeeded(url) {
  const u = String(url || "");
  // jsDelivr @branch edge cache works best without random query strings; rely on fetch cache:no-store
  if (/jsdelivr\.net/i.test(u)) return u;
  return u + (u.includes("?") ? "&" : "?") + "_t=" + Date.now();
}

function expandUrlToMirrorCandidates(rawUrl, sourceBaseUrl = "") {
  const out = [];
  const seen = new Set();
  const pushUrl = (u, label) => {
    const clean = String(u || "").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push({ url: clean, label: label || classifyMirrorLabel(clean) });
  };

  const raw = String(rawUrl || "").trim();
  if (!raw) return out;

  // Relative server path (e.g. /assets/packs/math1.json)
  if (!/^https?:\/\//i.test(raw)) {
    const base = sourceBaseUrl || getStoreCloudBaseUrl();
    if (base) {
      pushUrl(base.replace(/\/+$/, "") + (raw.startsWith("/") ? raw : "/" + raw), "云服务器源");
    }
    return out;
  }

  // Match raw.githubusercontent.com/{owner}/{repo}/{branch}/{path} -> prioritize domestic mirrors first, GitHub last!
  const gh = raw.match(/^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/i);
  if (gh) {
    const [, owner, repo, branch, relPath] = gh;
    const mirrorBases = (STORE_CATALOG && Array.isArray(STORE_CATALOG.mirrorBaseUrls)) ? STORE_CATALOG.mirrorBaseUrls : [];
    for (const mb of mirrorBases) {
      if (mb && /^https?:\/\//i.test(mb)) {
        pushUrl(mb.replace(/\/+$/, "") + "/" + relPath.replace(/^\/+/, ""), "国内官方镜像");
      }
    }
    pushUrl(`https://fastly.jsdelivr.net/gh/${owner}/${repo}@${branch}/${relPath}`, "国内加速镜像 #1");
    pushUrl(`https://gcore.jsdelivr.net/gh/${owner}/${repo}@${branch}/${relPath}`, "国内加速镜像 #2");
    pushUrl(raw, "GitHub 源站");
    return out;
  }

  pushUrl(raw, classifyMirrorLabel(raw));
  return out;
}

function resolveDeckDownloadCandidates(meta) {
  if (!meta) return [];
  const out = [];
  const seen = new Set();
  const addList = (list) => {
    for (const item of list) {
      if (!item || !item.url || seen.has(item.url)) continue;
      seen.add(item.url);
      out.push(item);
    }
  };

  // 1) Explicit per-deck mirrors (e.g. OSS / COS / custom CDN) come first
  if (Array.isArray(meta.mirrorUrls)) {
    for (const mu of meta.mirrorUrls) {
      addList(expandUrlToMirrorCandidates(mu, meta._sourceBaseUrl));
    }
  }
  // 2) Relative cloudRelPath on user's server
  if (meta.cloudRelPath) {
    addList(expandUrlToMirrorCandidates(meta.cloudRelPath, meta._sourceBaseUrl));
  }
  // 3) Primary downloadUrl (auto-expanded to domestic mirrors -> GitHub fallback if GitHub Raw)
  if (meta.downloadUrl) {
    addList(expandUrlToMirrorCandidates(meta.downloadUrl, meta._sourceBaseUrl));
  }
  // 4) Optional explicit fallbackUrl
  if (meta.fallbackUrl) {
    addList(expandUrlToMirrorCandidates(meta.fallbackUrl, meta._sourceBaseUrl));
  }
  return out;
}

function resolveDeckDownloadUrl(meta) {
  const list = resolveDeckDownloadCandidates(meta);
  return list.length ? list[0].url : "";
}

async function fetchJsonWithMirrorFallback(candidates, opts = {}) {
  const timeoutMs = Number(opts.timeoutMs) || 12000;
  const onAttempt = typeof opts.onAttempt === "function" ? opts.onAttempt : null;
  const errors = [];
  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    if (onAttempt) {
      try { onAttempt(i, candidates.length, cand); } catch (e) {}
    }
    try {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const tm = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      const reqUrl = appendCacheBustIfNeeded(cand.url);
      const r = await fetch(reqUrl, ctrl ? { signal: ctrl.signal, cache: "no-store" } : { cache: "no-store" });
      if (tm) clearTimeout(tm);
      if (!r.ok) {
        errors.push(`${cand.label}: HTTP ${r.status}`);
        continue;
      }
      const data = await r.json();
      return { data, url: cand.url, label: cand.label, attempt: i + 1, total: candidates.length };
    } catch (e) {
      errors.push(`${cand.label}: ${e && e.name === "AbortError" ? "超时" : (e?.message || "连接失败")}`);
    }
  }
  throw new Error("所有下载源均连接失败（" + errors.slice(0, 3).join("；") + "）");
}

function getInstalledDeckVersion(deckId) {
  const cm = state.cloudDeckMeta && state.cloudDeckMeta[deckId];
  if (cm && (cm.version || cm.updated)) return String(cm.version || cm.updated);
  const custom = (state.customDecks || []).find(d => d.id === deckId);
  if (custom && (custom.version || custom.updated)) return String(custom.version || custom.updated);
  const bv = STORE_CATALOG && STORE_CATALOG.builtinVersions && STORE_CATALOG.builtinVersions[deckId];
  return bv ? String(bv) : "";
}

function getInstalledDeckTotal(deckId) {
  const cm = state.cloudDeckMeta && state.cloudDeckMeta[deckId];
  if (cm && Number(cm.total) > 0) return Number(cm.total);
  const custom = (state.customDecks || []).find(d => d.id === deckId);
  if (custom) return (custom.questions || custom.vocab || []).length;
  const builtin = SUBJECT_LIST.find(s => s.id === deckId);
  return builtin ? Number(builtin.total) || 0 : 0;
}

function hasRemoteDeckUpdate(meta) {
  if (!meta || !meta._fromRemote) return false;
  if (!resolveDeckDownloadUrl(meta)) return false;
  const remoteVer = String(meta.version || meta.updated || "").trim();
  const localVer = getInstalledDeckVersion(meta.id);
  const remoteCount = Number(meta.questionCount || meta.wordCount || 0);
  const localCount = getInstalledDeckTotal(meta.id);
  if (remoteVer && localVer && remoteVer !== localVer) {
    const rDate = remoteVer.split("@")[0];
    const lDate = localVer.split("@")[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(rDate) && /^\d{4}-\d{2}-\d{2}$/.test(lDate)) {
      if (rDate > lDate) return true;
      if (rDate < lDate) return false;
      if (remoteVer.includes("@") && remoteVer !== localVer) return true;
    } else if (remoteVer > localVer) {
      return true;
    }
  }
  if (remoteCount > 0 && localCount > 0 && remoteCount !== localCount) {
    return true;
  }
  return false;
}

function formatBytes(b) {
  const n = Number(b) || 0;
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  return (n / (1024 * 1024)).toFixed(1) + " MB";
}

async function loadStoreCatalog(forceRemote = false) {
  if (!STORE_CATALOG) {
    try {
      if (ANDROID_MODE && typeof window.AndroidBridge.readData === "function") {
        const raw = window.AndroidBridge.readData("store_catalog");
        if (raw) STORE_CATALOG = JSON.parse(raw);
      }
      if (!STORE_CATALOG) {
        const url = SERVER_MODE ? "/api/data/store_catalog" : "data/store_catalog.json";
        const r = await fetch(url, { cache: "no-store" });
        if (r.ok) STORE_CATALOG = await r.json();
      }
    } catch (e) {}
  }
  if (!STORE_CATALOG) {
    STORE_CATALOG = { catalogVersion: "2.8.6", visualPack: {}, decks: [], builtinVersions: {} };
  }

  if (forceRemote) {
    lastRemoteCatalogCheckAt = Date.now();
    const privateCandidates = [];
    if (typeof syncCfg !== "undefined" && syncCfg.mode === "lan" && syncCfg.lanUrl) {
      privateCandidates.push({ url: normalizeBaseUrl(syncCfg.lanUrl) + "/api/store/catalog", label: "局域网主机" });
    }
    const cloudBase = getStoreCloudBaseUrl();
    if (cloudBase) {
      privateCandidates.push({ url: cloudBase + "/api/store/catalog", label: "云服务器源" });
    }

    // Build public mirror chain: custom domestic mirrorBaseUrls -> remoteCatalogUrls (jsDelivr mirrors -> GitHub raw) -> remoteCatalogUrl
    const publicCandidates = [];
    const seenPub = new Set();
    const addPub = (u, lbl) => {
      const clean = String(u || "").trim();
      if (!clean || seenPub.has(clean)) return;
      seenPub.add(clean);
      publicCandidates.push({ url: clean, label: lbl || classifyMirrorLabel(clean) });
    };
    if (Array.isArray(STORE_CATALOG.mirrorBaseUrls)) {
      STORE_CATALOG.mirrorBaseUrls.forEach(mb => {
        if (mb && /^https?:\/\//i.test(mb)) addPub(mb.replace(/\/+$/, "") + "/data/store_catalog.json", "国内官方镜像");
      });
    }
    if (Array.isArray(STORE_CATALOG.remoteCatalogUrls)) {
      STORE_CATALOG.remoteCatalogUrls.forEach(u => addPub(u));
    }
    if (STORE_CATALOG.remoteCatalogUrl) {
      expandUrlToMirrorCandidates(STORE_CATALOG.remoteCatalogUrl).forEach(c => addPub(c.url, c.label));
    }

    let anyRefreshed = false;
    let firstSource = "";
    let firstLabel = "";
    const mergedDeckMap = new Map((STORE_CATALOG.decks || []).map(d => [d.id, d]));
    const mergedDictMap = new Map((STORE_CATALOG.dictPacks || []).map(p => [p.id, p]));
    const lockedDeckIds = new Set();
    const lockedDictIds = new Set();

    const applyRemoteCatalog = (remote, u, label) => {
      if (!remote || (!Array.isArray(remote.decks) && !Array.isArray(remote.dictPacks))) return false;
      const origin = (() => { try { return new URL(u).origin; } catch (e) { return ""; } })();
      if (Array.isArray(remote.mirrorBaseUrls) && remote.mirrorBaseUrls.length) {
        STORE_CATALOG.mirrorBaseUrls = remote.mirrorBaseUrls;
      }
      (remote.decks || []).forEach(d => {
        if (!d || !d.id || lockedDeckIds.has(d.id)) return;
        const prev = mergedDeckMap.get(d.id) || {};
        mergedDeckMap.set(d.id, Object.assign({}, prev, d, { _fromRemote: true, _sourceBaseUrl: origin }));
        lockedDeckIds.add(d.id);
      });
      (remote.dictPacks || []).forEach(p => {
        if (!p || !p.id || lockedDictIds.has(p.id)) return;
        const prev = mergedDictMap.get(p.id) || {};
        mergedDictMap.set(p.id, Object.assign({}, prev, p, { _fromRemote: true, _sourceBaseUrl: origin }));
        lockedDictIds.add(p.id);
      });
      if (remote.visualPack && typeof remote.visualPack === "object" && !anyRefreshed) {
        STORE_CATALOG.visualPack = Object.assign({}, STORE_CATALOG.visualPack || {}, remote.visualPack);
      }
      if (remote.catalogVersion && !anyRefreshed) STORE_CATALOG.catalogVersion = remote.catalogVersion;
      anyRefreshed = true;
      if (!firstSource) { firstSource = u; firstLabel = label || classifyMirrorLabel(u); }
      return true;
    };

    // Layer A: User's own LAN / Cloud server (highest priority)
    for (const c of privateCandidates) {
      try {
        const res = await fetchJsonWithMirrorFallback([c], { timeoutMs: 4500 });
        applyRemoteCatalog(res.data, res.url, res.label);
      } catch (e) {}
    }

    // Layer B: Public mirrors (domestic CDN priority -> GitHub fallback, stop on first working mirror!)
    if (publicCandidates.length) {
      try {
        const res = await fetchJsonWithMirrorFallback(publicCandidates, { timeoutMs: 5000 });
        applyRemoteCatalog(res.data, res.url, res.label);
      } catch (e) {}
    }

    if (anyRefreshed) {
      STORE_CATALOG.decks = Array.from(mergedDeckMap.values());
      if (mergedDictMap.size) STORE_CATALOG.dictPacks = Array.from(mergedDictMap.values());
      return { refreshed: true, source: firstSource, label: firstLabel };
    }
    return { refreshed: false };
  }
  return { refreshed: false };
}

async function refreshVisualPackStatus() {
  try {
    if (ANDROID_MODE && typeof window.AndroidBridge.getVisualPackStatus === "function") {
      const raw = window.AndroidBridge.getVisualPackStatus();
      if (raw) visualPackStatus = Object.assign({ installed: false, count: 0, sizeBytes: 0 }, JSON.parse(raw));
    } else if (SERVER_MODE) {
      const r = await fetch("/api/packs/visual/status", { cache: "no-store" });
      if (r.ok) visualPackStatus = await r.json();
    } else {
      visualPackStatus = { installed: false, count: 0, sizeBytes: 0 };
    }
  } catch (e) {}
  updateSettingsVisualPackBadge();
  return visualPackStatus;
}

function updateSettingsVisualPackBadge() {
  const el = document.getElementById("lblVisualPackStat");
  if (!el) return;
  if (visualPackStatus.installed) {
    el.textContent = `已下载 ${visualPackStatus.count} 张高清原图（${formatBytes(visualPackStatus.sizeBytes)}）`;
    el.style.color = "var(--green)";
  } else {
    el.textContent = "未下载（当前使用轻量内置图库）";
    el.style.color = "var(--muted)";
  }
}

function resolveDefaultVisualPackUrl() {
  const vp = (STORE_CATALOG && STORE_CATALOG.visualPack) || {};
  if (typeof syncCfg !== "undefined" && syncCfg.cloudUrl && vp.cloudRelPath) {
    return normalizeBaseUrl(syncCfg.cloudUrl) + vp.cloudRelPath;
  }
  return vp.zipUrl || "https://github.com/SuperLM-Yuan/DingDeck/releases/download/assets-visual-v1/official-visual-pack.zip";
}

/* ==================== IMMERSIVE MODE SWITCH PROMPT ==================== */
async function promptVisualPackIfNeeded() {
  await loadStoreCatalog(false);
  const st = await refreshVisualPackStatus();
  if (st.installed) return;
  openVisualPackModal(true);
}

async function openVisualPackModal(fromSwitch = false) {
  await loadStoreCatalog(false);
  await refreshVisualPackStatus();
  const vp = (STORE_CATALOG && STORE_CATALOG.visualPack) || {};
  const urlIn = document.getElementById("inVisualPackUrl");
  if (urlIn && !urlIn.value) urlIn.value = resolveDefaultVisualPackUrl();

  const descEl = document.getElementById("vpackDesc");
  if (descEl) {
    descEl.textContent = vp.desc || "官方高清一词一图视觉记忆资源包，按需下载到本地，不占安装包体积；暂不下载将自动使用轻量内置图库。";
  }
  const statEl = document.getElementById("vpackStatLine");
  if (statEl) {
    statEl.innerHTML = visualPackStatus.installed
      ? `<span style="color:var(--green);font-weight:700">✓ 已安装本地高清资源包：${visualPackStatus.count} 张原图（${formatBytes(visualPackStatus.sizeBytes)}）</span>`
      : `<span>当前状态：尚未下载高清资源包（可先试用内置轻量图库，或在官方上线资源包后一键下载）</span>`;
  }
  const declineBtn = document.getElementById("btnVpackDecline");
  if (declineBtn) {
    declineBtn.textContent = fromSwitch ? "暂不下载（使用轻量内置图库）" : "关闭";
  }
  const clearBtn = document.getElementById("btnVpackClear");
  if (clearBtn) clearBtn.style.display = visualPackStatus.installed ? "inline-block" : "none";

  setVisualPackUiProgress(0, "", false);
  document.getElementById("immPackModal").classList.add("open");
}

function closeVisualPackModal(degradeToast = false) {
  document.getElementById("immPackModal").classList.remove("open");
  if (degradeToast && !visualPackStatus.installed) {
    showKeyToast("已启用轻量内置图库（可随时在设置或下载中心获取高清包）", "");
  }
}

function setVisualPackUiProgress(pct, msg, showBar) {
  const wrap = document.getElementById("vpackProgWrap");
  const fill = document.getElementById("vpackProgFill");
  const txt = document.getElementById("vpackProgMsg");
  if (wrap) wrap.style.display = showBar ? "block" : "none";
  if (fill) fill.style.width = Math.max(0, Math.min(100, pct || 0)) + "%";
  if (txt) txt.textContent = msg || "";
}

async function startDownloadVisualPack() {
  if (visualPackDownloading) return;
  const url = (document.getElementById("inVisualPackUrl")?.value || resolveDefaultVisualPackUrl()).trim();
  if (!/^https?:\/\//i.test(url)) {
    setVisualPackUiProgress(0, "请输入有效的 http(s) 资源包 ZIP 下载地址", true);
    return;
  }

  if (!ANDROID_MODE && !SERVER_MODE) {
    setVisualPackUiProgress(0, "纯静态网页版不支持本地解压资源包，请在桌面版 .exe 或安卓 App 中下载，或先使用轻量内置图库。", true);
    return;
  }

  visualPackDownloading = true;
  const btn = document.getElementById("btnVpackDownload");
  if (btn) { btn.disabled = true; btn.textContent = "下载中…"; }
  setVisualPackUiProgress(5, "正在连接资源包服务器…", true);

  if (ANDROID_MODE && typeof window.AndroidBridge.downloadVisualPackAsync === "function") {
    window.AndroidBridge.downloadVisualPackAsync(url);
    return;
  }

  // Desktop EXE native download + extract
  try {
    const r = await fetch("/api/packs/visual/download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error(d.error || "启动下载失败");
    clearInterval(visualPackPollTimer);
    visualPackPollTimer = setInterval(async () => {
      try {
        const pr = await fetch("/api/packs/visual/progress", { cache: "no-store" });
        const p = await pr.json();
        if (p.state === "downloading") {
          const sz = p.total > 0 ? `${formatBytes(p.downloaded)} / ${formatBytes(p.total)}` : formatBytes(p.downloaded);
          setVisualPackUiProgress(p.pct, `正在下载高清视觉资源包… ${p.pct}% (${sz})`, true);
        } else if (p.state === "extracting") {
          setVisualPackUiProgress(95, "下载完成，正在解压到本地图库…", true);
        } else if (p.state === "done") {
          clearInterval(visualPackPollTimer);
          onVisualPackInstallFinished(true, p.count || 0, "");
        } else if (p.state === "error") {
          clearInterval(visualPackPollTimer);
          onVisualPackInstallFinished(false, 0, p.error || "下载失败");
        }
      } catch (e) {}
    }, 350);
  } catch (e) {
    onVisualPackInstallFinished(false, 0, e.message || "下载失败");
  }
}

window.__onVisualPackProgress = function (pct, dl, total, phase) {
  if (phase === "extracting") {
    setVisualPackUiProgress(95, "下载完成，正在解压到手机本地目录…", true);
  } else {
    const sz = total > 0 ? `${formatBytes(dl)} / ${formatBytes(total)}` : formatBytes(dl);
    setVisualPackUiProgress(pct, `正在下载高清视觉资源包… ${pct}% (${sz})`, true);
  }
};

window.__onVisualPackDone = function (ok, count, err) {
  onVisualPackInstallFinished(!!ok, Number(count) || 0, err || "");
};

async function onVisualPackInstallFinished(ok, count, errMsg) {
  visualPackDownloading = false;
  const btn = document.getElementById("btnVpackDownload");
  if (btn) { btn.disabled = false; btn.textContent = "⬇ 立即下载高清资源包"; }
  await refreshVisualPackStatus();

  if (ok) {
    setVisualPackUiProgress(100, `✓ 安装成功！已载入 ${count} 张官方专属高清背景图`, true);
    if (typeof window.reloadVisualArtManifest === "function") await window.reloadVisualArtManifest();
    renderCurrentSubject();
    if (document.getElementById("allDecksModal")?.classList.contains("open")) renderAllDecksModal();
    playSfx("ok");
    showKeyToast(`高清视觉包已就绪（${count} 张原图）！`, "ok");
  } else {
    const friendly = /404|not found/i.test(errMsg)
      ? "官方完整视觉包尚未发布到该链接，已为你保持轻量内置图库模式（你可先去「下载中心」体验含专属配图的官方体验词库！）"
      : `下载失败（${errMsg}），已自动保持轻量内置图库模式。`;
    setVisualPackUiProgress(0, friendly, true);
  }
}

async function clearDownloadedVisualPack() {
  if (!confirm("确定清理已下载的高清视觉资源包缓存吗？（清理后将自动降级为轻量内置图库，不影响任何学习进度）")) return;
  try {
    if (ANDROID_MODE && typeof window.AndroidBridge.clearVisualPack === "function") {
      window.AndroidBridge.clearVisualPack();
    } else if (SERVER_MODE) {
      await fetch("/api/packs/visual/clear", { method: "POST" });
    }
  } catch (e) {}
  await refreshVisualPackStatus();
  if (typeof window.reloadVisualArtManifest === "function") await window.reloadVisualArtManifest();
  renderCurrentSubject();
  if (document.getElementById("allDecksModal")?.classList.contains("open")) renderAllDecksModal();
  openVisualPackModal(false);
  showKeyToast("已清理高清资源包，已切回轻量内置图库", "");
}

/* ==================== UNIFIED "全部" + 官方下载中心 MODAL ==================== */
let downloadedDictPackIds = new Set();

async function refreshDownloadedDictPackIds() {
  try {
    if (typeof listDownloadedDictPacksFromIdb === "function") {
      const list = await listDownloadedDictPacksFromIdb();
      downloadedDictPackIds = new Set(list.map(x => x.id));
    }
  } catch {}
}

async function openAllDecksModal(initialTab) {
  if (initialTab === "store" || initialTab === "mine") allDecksTab = initialTab;
  await refreshDownloadedDictPackIds();
  renderAllDecksModal();
  document.getElementById("allDecksModal").classList.add("open");
  await loadStoreCatalog(false);
  await refreshVisualPackStatus();
  await refreshDownloadedDictPackIds();
  if (document.getElementById("allDecksModal")?.classList.contains("open")) {
    renderAllDecksModal();
  }
  // Auto-check cloud server / remote catalog silently when viewing Download Center (throttled to 60s)
  if (allDecksTab === "store" && Date.now() - lastRemoteCatalogCheckAt > 60000) {
    loadStoreCatalog(true).then(res => {
      if (res && res.refreshed && document.getElementById("allDecksModal")?.classList.contains("open")) {
        renderAllDecksModal();
      }
    }).catch(() => {});
  }
}

function switchAllDecksTab(tab) {
  allDecksTab = tab;
  renderAllDecksModal();
  if (tab === "store" && Date.now() - lastRemoteCatalogCheckAt > 60000) {
    loadStoreCatalog(true).then(res => {
      if (res && res.refreshed && document.getElementById("allDecksModal")?.classList.contains("open")) {
        renderAllDecksModal();
      }
    }).catch(() => {});
  }
}

function isOfficialDeckInstalled(deckId) {
  if (SUBJECT_LIST.some(s => s.id === deckId)) {
    const hidden = Array.isArray(state.hiddenBuiltinDecks) ? state.hiddenBuiltinDecks : [];
    return !hidden.includes(deckId);
  }
  if (state.cloudDeckMeta && state.cloudDeckMeta[deckId]) return true;
  if ((state.customDecks || []).some(d => d.id === deckId)) return true;
  return false;
}

function restoreBuiltinDeck(deckId) {
  const meta = SUBJECT_LIST.find(s => s.id === deckId);
  if (!meta) return;
  state.hiddenBuiltinDecks = (state.hiddenBuiltinDecks || []).filter(x => x !== deckId);
  if (meta.type === "vocab") {
    if (typeof ensureVocabState === "function") ensureVocabState(deckId);
  } else {
    if (!state.quizUI[deckId]) state.quizUI[deckId] = { view: "practice", setFilter: "all", types: { single: true, multi: true, choice: true, fill: true, short: true, big: false, plot: false } };
    if (!state.quizProg[deckId]) state.quizProg[deckId] = { done: {}, wrong: {} };
  }
  saveState();
  buildBottomCarousel();
  if (typeof renderDesktopSidebarSubjects === "function") renderDesktopSidebarSubjects();
  playSfx("ok");
  showKeyToast(`已添回官方库「${meta.label}」！`, "ok");
  renderAllDecksModal();
}

function renderAllDecksModal() {
  const listEl = document.getElementById("allDecksList");
  const tabsEl = document.getElementById("allDecksTabs");
  if (tabsEl) {
    tabsEl.innerHTML = `
      <button class="sync-tab ${allDecksTab==='mine'?'active':''}" onclick="switchAllDecksTab('mine')">📚 我的学科与词库</button>
      <button class="sync-tab ${allDecksTab==='store'?'active':''}" onclick="switchAllDecksTab('store')">⬇️ 官方下载中心</button>`;
  }
  if (!listEl) return;

  if (allDecksTab === "mine") {
    const all = getAllSubjects();
    listEl.innerHTML = all.map(s => {
      let done = 0;
      if (s.type === "vocab") {
        const m = (state.vocabProg[s.id] && state.vocabProg[s.id].mastered) || {};
        done = Object.keys(m).filter(k => k.startsWith("v_")).length;
      } else {
        const d = (state.quizProg[s.id] && state.quizProg[s.id].done) || {};
        done = Object.keys(d).length;
      }
      const typeTag = s.isOfficialPack
        ? `<span class="badge new" style="margin-left:5px">官方扩展·一词一图</span>`
        : (s.isCustom ? `<span class="badge" style="margin-left:5px">自定义</span>` : "");
      const canRemove = all.length > 1;
      const delBtn = canRemove
        ? (s.isCustom
            ? `<button class="ad-del" onclick="event.stopPropagation();deleteCustomDeck('${s.id}')">${s.isOfficialPack ? '卸载' : '删除'}</button>`
            : `<button class="ad-del" onclick="event.stopPropagation();removeBuiltinDeck('${s.id}')">移除</button>`)
        : "";
      return `
        <div class="ad-item ${s.id === state.subject ? 'active' : ''}" onclick="closeAllDecksModal();onCarouselCardTap('${s.id}')">
          <div class="ad-ico" style="background:${s.color}">${esc(s.ico)}</div>
          <div class="ad-body">
            <div class="ad-title">${esc(s.label)} ${planRibbon(s.id)} ${s.id === state.subject ? '<span class="badge rev" style="margin-left:5px">使用中</span>' : ''}${typeTag}</div>
            <div class="ad-meta">${esc(s.tag)} · 已掌握 ${done} / ${s.total}</div>
          </div>
          ${delBtn}
        </div>`;
    }).join("");
    return;
  }

  // Tab 2: Official Download Center ("官方下载中心") — supports built-in decks (removable, restorable & cloud hot-updatable) + cloud-published vocab & quiz decks
  const catalogDecks = (STORE_CATALOG && STORE_CATALOG.decks) || [];
  const remoteById = new Map(catalogDecks.map(d => [d.id, d]));
  const builtinEntries = SUBJECT_LIST.map(s => {
    const remoteMeta = remoteById.get(s.id);
    const localMeta = state.cloudDeckMeta && state.cloudDeckMeta[s.id];
    return Object.assign({
      id: s.id,
      name: (localMeta && localMeta.name) || s.label,
      ico: s.ico,
      color: s.color,
      type: s.type,
      sizeLabel: (localMeta && localMeta.tag) ? `云端已更新 · ${localMeta.tag}` : `官方内置 · ${s.tag}`,
      badge: s.type === "vocab" ? "官方内置词库" : "官方内置题库",
      desc: (localMeta && localMeta.desc) || s.desc || "",
      isBuiltinOfficial: true,
      isQuiz: s.type === "quiz",
      status: "available",
    }, remoteMeta ? {
      version: remoteMeta.version,
      updated: remoteMeta.updated,
      questionCount: remoteMeta.questionCount,
      wordCount: remoteMeta.wordCount,
      downloadUrl: remoteMeta.downloadUrl,
      cloudRelPath: remoteMeta.cloudRelPath,
      mirrorUrls: remoteMeta.mirrorUrls,
      fallbackUrl: remoteMeta.fallbackUrl,
      _fromRemote: remoteMeta._fromRemote,
      _sourceBaseUrl: remoteMeta._sourceBaseUrl,
      remoteSizeLabel: remoteMeta.sizeLabel,
      remoteDesc: remoteMeta.desc,
    } : {});
  });
  const extraDecks = catalogDecks
    .filter(d => !SUBJECT_LIST.some(s => s.id === d.id))
    .map(d => Object.assign({}, d, { isQuiz: d.type === "quiz" || Boolean(d.questionCount) }));
  const decks = [...builtinEntries, ...extraDecks];
  listEl.innerHTML = `
    <div class="store-top-bar">
      <span>支持免发版在线上新与热更新词库/题库（进度与经验永久保留）</span>
      <button class="sync-mini-btn" id="btnRefreshStore" onclick="onRefreshStoreCatalog()">↻ 检查更新</button>
    </div>
    ${decks.map(d => {
      if (d.isVisualPackEntry) {
        const inst = visualPackStatus.installed;
        return `
          <div class="store-card">
            <div class="store-card-top">
              <div class="ad-ico" style="background:${esc(d.color || '#7C3AED')}">${esc(d.ico || '图')}</div>
              <div class="ad-body">
                <div class="ad-title">${esc(d.name)}</div>
                <div class="ad-meta">${inst ? `已安装 ${visualPackStatus.count} 张原图` : esc(d.sizeLabel)}</div>
              </div>
            </div>
            <div class="store-card-act-row">
              <span class="badge">${esc(d.badge)}</span>
              <button class="sync-mini-btn primary" onclick="closeAllDecksModal();openVisualPackModal(false)">${inst ? '管理/清理' : '下载资源包'}</button>
            </div>
            <div class="store-desc">${esc(d.desc)}</div>
          </div>`;
      }
      if (d.status === "coming_soon") {
        return `
          <div class="store-card soon">
            <div class="store-card-top">
              <div class="ad-ico" style="background:${esc(d.color || '#0D9488')}">${esc(d.ico || '词')}</div>
              <div class="ad-body">
                <div class="ad-title">${esc(d.name)}</div>
                <div class="ad-meta">${esc(d.sizeLabel)}</div>
              </div>
            </div>
            <div class="store-card-act-row">
              <span class="badge">${esc(d.badge)}</span>
              <span class="badge">敬请期待</span>
            </div>
            <div class="store-desc">${esc(d.desc)}</div>
          </div>`;
      }
      const installed = isOfficialDeckInstalled(d.id);
      const hasUpdate = installed && hasRemoteDeckUpdate(d);
      const actLabel = d.isQuiz ? "立即刷题" : "立即刷词";
      const dlNoun = d.isQuiz ? "题库" : "词库";
      const dlBtnHtml = d.isBuiltinOfficial
        ? `<button class="sync-mini-btn primary" onclick="restoreBuiltinDeck('${esc(d.id)}')">⬇ 添回我的库</button>`
        : `<button class="sync-mini-btn primary" id="btnDlDeck_${esc(d.id)}" onclick="downloadOfficialDeck('${esc(d.id)}')">⬇ 下载${dlNoun}</button>`;
      const updateBtnHtml = hasUpdate
        ? `<button class="sync-mini-btn primary" id="btnDlDeck_${esc(d.id)}" onclick="downloadOfficialDeck('${esc(d.id)}',{forceRemote:true})">⬆ 更新${dlNoun}</button>`
        : "";
      const uninstBtnHtml = d.isBuiltinOfficial
        ? `<button class="ad-del" onclick="removeBuiltinDeck('${esc(d.id)}')">移除</button>`
        : `<button class="ad-del" onclick="deleteCustomDeck('${esc(d.id)}')">卸载</button>`;
      const displayMeta = hasUpdate && d.remoteSizeLabel ? `${d.sizeLabel} → 新版：${d.remoteSizeLabel}` : d.sizeLabel;
      const badgeHtml = hasUpdate
        ? `<span class="badge rev">发现新版 · 可热更新</span>`
        : `<span class="badge new">${esc(d.badge || (d.isQuiz ? '云端题库' : '云端词库'))}</span>`;
      return `
        <div class="store-card" id="storeCard_${esc(d.id)}">
          <div class="store-card-top">
            <div class="ad-ico" style="background:${esc(d.color || '#0284C7')}">${esc(d.ico || (d.isQuiz ? '题' : '词'))}</div>
            <div class="ad-body">
              <div class="ad-title">${esc(d.name)}</div>
              <div class="ad-meta">${esc(displayMeta || '')}</div>
            </div>
          </div>
          <div class="store-card-act-row">
            ${badgeHtml}
            ${installed ? `
              <div class="store-card-acts">
                ${updateBtnHtml}
                <button class="sync-mini-btn ${hasUpdate ? '' : 'primary'}" onclick="openDownloadedOfficialDeck('${esc(d.id)}')">${actLabel}</button>
                ${uninstBtnHtml}
              </div>` : dlBtnHtml}
          </div>
          <div class="store-desc">${esc(hasUpdate && d.remoteDesc ? d.remoteDesc : (d.desc || ''))}</div>
          <div class="store-prog" id="progDeck_${esc(d.id)}" style="display:none">
            <div class="bar"><div class="bar-fill" id="progFill_${esc(d.id)}" style="width:0%"></div></div>
            <div class="store-prog-txt" id="progTxt_${esc(d.id)}">准备下载…</div>
          </div>
        </div>`;
    }).join("")}
    ${renderOfflineDictPacksSection()}`;
}

function renderOfflineDictPacksSection() {
  const dictPacks = (STORE_CATALOG && Array.isArray(STORE_CATALOG.dictPacks) && STORE_CATALOG.dictPacks.length)
    ? STORE_CATALOG.dictPacks
    : [{
        id: "offline_dict_en", lang: "en", name: "全量英汉离线词典（ECDICT 精选）",
        ico: "英", color: "#1F4E79", sizeLabel: "4.55 MB · 58,226词 + 词形还原",
        badge: "内置默认 · MIT 开源", builtin: true,
        desc: "随软件内置的轻量全量英汉离线词典，完全断网也能秒查生词；不需要时可在此移除，随时恢复。"
      }];
  return `
    <div class="store-top-bar" style="margin-top:14px">
      <span>📖 离线词典包（英汉内置可删 · 其他语种按需下载）</span>
    </div>
    ${dictPacks.map(p => {
      const isBuiltin = !!p.builtin;
      const installed = isBuiltin
        ? (typeof isOfflineDictEnabled === "function" ? isOfflineDictEnabled(p.id) : true)
        : downloadedDictPackIds.has(p.id);
      const actBtns = isBuiltin
        ? (installed
            ? `<div class="store-card-acts"><span class="badge new">已内置启用</span><button class="ad-del" onclick="removeOfflineDictPack('${esc(p.id)}')">删除</button></div>`
            : `<button class="sync-mini-btn primary" onclick="restoreOfflineDictPack('${esc(p.id)}')">⬇ 恢复内置词典</button>`)
        : (installed
            ? `<div class="store-card-acts"><span class="badge new">已下载</span><button class="ad-del" onclick="removeOfflineDictPack('${esc(p.id)}')">删除</button></div>`
            : `<div class="store-card-acts">
                <button class="sync-mini-btn primary" id="btnDlDict_${esc(p.id)}" onclick="downloadOfflineDictPack('${esc(p.id)}')">⬇ 下载</button>
                <button class="sync-mini-btn" onclick="importLocalOfflineDictPack('${esc(p.id)}','${esc(p.lang || '')}')">导入 JSON</button>
              </div>`);
      return `
        <div class="store-card" id="storeDict_${esc(p.id)}">
          <div class="store-card-top">
            <div class="ad-ico" style="background:${esc(p.color || '#1F4E79')}">${esc(p.ico || '词')}</div>
            <div class="ad-body">
              <div class="ad-title">${esc(p.name)}</div>
              <div class="ad-meta">${esc(p.sizeLabel || '')}</div>
            </div>
          </div>
          <div class="store-card-act-row">
            <span class="badge">${esc(p.badge || '离线词典')}</span>
            ${actBtns}
          </div>
          <div class="store-desc">${esc(p.desc || '')}</div>
        </div>`;
    }).join("")}`;
}

async function removeOfflineDictPack(packId) {
  const p = ((STORE_CATALOG && STORE_CATALOG.dictPacks) || []).find(x => x.id === packId);
  const label = p ? p.name : packId;
  if (!confirm(`确定删除离线词典「${label}」吗？\n删除后将不再加载该离线词典（随时可在下载中心一键恢复/重下）。`)) return;
  if (packId === "offline_dict_en") {
    if (!Array.isArray(state.removedOfflineDicts)) state.removedOfflineDicts = [];
    if (!state.removedOfflineDicts.includes(packId)) state.removedOfflineDicts.push(packId);
    if (typeof unloadOfflineEnglishDict === "function") unloadOfflineEnglishDict();
    saveState();
  } else {
    if (typeof removeDownloadedDictPackFromIdb === "function") await removeDownloadedDictPackFromIdb(packId);
    if (p?.lang && typeof unregisterExtraOfflineDictPack === "function") unregisterExtraOfflineDictPack(p.lang);
    downloadedDictPackIds.delete(packId);
  }
  showKeyToast(`已移除离线词典「${label}」`, "");
  renderAllDecksModal();
}

async function restoreOfflineDictPack(packId) {
  if (!Array.isArray(state.removedOfflineDicts)) state.removedOfflineDicts = [];
  state.removedOfflineDicts = state.removedOfflineDicts.filter(x => x !== packId);
  saveState();
  if (packId === "offline_dict_en" && typeof ensureOfflineEnglishDictLoaded === "function") {
    await ensureOfflineEnglishDictLoaded();
  }
  playSfx("ok");
  showKeyToast("已恢复内置全量英汉离线词典（58,226 词）！", "ok");
  renderAllDecksModal();
}

async function downloadOfflineDictPack(packId) {
  const p = ((STORE_CATALOG && STORE_CATALOG.dictPacks) || []).find(x => x.id === packId);
  if (!p) return;
  const btn = document.getElementById("btnDlDict_" + packId);
  if (btn) { btn.disabled = true; btn.textContent = "下载中…"; }
  try {
    const candidates = resolveDeckDownloadCandidates(p);
    if (!candidates.length) throw new Error("该语种云端词典包正在制作中，可点右侧「导入 JSON」导入自定义离线词典");
    const res = await fetchJsonWithMirrorFallback(candidates, {
      timeoutMs: 15000,
      onAttempt: (i, total, cand) => {
        if (btn && i > 0) btn.textContent = `切换源(${i + 1}/${total})…`;
      },
    });
    const obj = res.data;
    const entries = obj?.entries || obj;
    if (!entries || typeof entries !== "object" || !Object.keys(entries).length) throw new Error("词典包格式无效");
    const packObj = { id: p.id, lang: p.lang || "other", name: p.name, entries, count: Object.keys(entries).length, updatedAt: Date.now() };
    if (typeof saveDownloadedDictPackToIdb === "function") await saveDownloadedDictPackToIdb(packObj);
    if (typeof registerExtraOfflineDictPack === "function") registerExtraOfflineDictPack(packObj.lang, entries);
    downloadedDictPackIds.add(p.id);
    playSfx("ok");
    showKeyToast(`已通过${res.label}下载「${p.name}」（${packObj.count} 词条）！`, "ok");
    renderAllDecksModal();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = "⬇ 下载"; }
    showKeyToast(e.message || "词典包下载失败", "mid");
  }
}

function importLocalOfflineDictPack(packId, lang) {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = ".json,application/json";
  inp.onchange = async () => {
    const file = inp.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const obj = JSON.parse(txt);
      const entries = (obj && typeof obj.entries === "object") ? obj.entries : obj;
      if (!entries || typeof entries !== "object" || Array.isArray(entries) || !Object.keys(entries).length) {
        throw new Error('JSON 需为 {"词条": ["音标", "中文释义"]} 或 {"entries": {...}} 格式');
      }
      const packObj = { id: packId, lang: lang || "custom", name: file.name, entries, count: Object.keys(entries).length, updatedAt: Date.now() };
      if (typeof saveDownloadedDictPackToIdb === "function") await saveDownloadedDictPackToIdb(packObj);
      if (typeof registerExtraOfflineDictPack === "function") registerExtraOfflineDictPack(packObj.lang, entries);
      downloadedDictPackIds.add(packId);
      playSfx("ok");
      showKeyToast(`已导入离线词典（${packObj.count} 词条）！`, "ok");
      renderAllDecksModal();
    } catch (e) {
      showKeyToast("导入失败：" + (e.message || "JSON 格式错误"), "no");
    }
  };
  inp.click();
}

async function onRefreshStoreCatalog() {
  const btn = document.getElementById("btnRefreshStore");
  if (btn) { btn.disabled = true; btn.textContent = "检查中…"; }
  const res = await loadStoreCatalog(true);
  await refreshVisualPackStatus();
  renderAllDecksModal();
  const updCount = ((STORE_CATALOG && STORE_CATALOG.decks) || []).filter(d => isOfficialDeckInstalled(d.id) && hasRemoteDeckUpdate(d)).length;
  const srcNote = res && res.label ? `（${res.label}）` : "";
  const msg = res.refreshed
    ? (updCount > 0 ? `已刷新目录${srcNote}：发现 ${updCount} 个库可热更新！` : `已刷新官方词库与题库目录${srcNote}！`)
    : "当前已是最新官方目录（离线模式）";
  showKeyToast(msg, res.refreshed ? "ok" : "");
}

async function downloadOfficialDeck(deckId, opts = {}) {
  const meta = ((STORE_CATALOG && STORE_CATALOG.decks) || []).find(d => d.id === deckId);
  if (!meta) return;
  const forceRemote = !!(opts && opts.forceRemote) || hasRemoteDeckUpdate(meta);
  const btn = document.getElementById("btnDlDeck_" + deckId);
  const progBox = document.getElementById("progDeck_" + deckId);
  const progFill = document.getElementById("progFill_" + deckId);
  const progTxt = document.getElementById("progTxt_" + deckId);
  if (btn) { btn.disabled = true; btn.textContent = forceRemote ? "更新中…" : "下载中…"; }
  if (progBox) progBox.style.display = "block";
  if (progFill) progFill.style.width = "22%";
  if (progTxt) progTxt.textContent = forceRemote ? "正在拉取最新版内容…" : "正在下载词库/题库内容…";

  try {
    let deckObj = null;
    let usedMirrorLabel = "";
    const remoteCandidates = resolveDeckDownloadCandidates(meta);
    const onMirrorAttempt = (i, total, cand) => {
      if (progTxt) {
        progTxt.textContent = i === 0
          ? `正在连接${cand.label}${forceRemote ? "拉取新版" : "下载"}…`
          : `主源不可达，自动切换备用源 (${i + 1}/${total} · ${cand.label})…`;
      }
      if (progFill) progFill.style.width = Math.min(60, 20 + i * 12) + "%";
    };

    // 1) For hot-updates or remote-first decks, fetch via domestic mirror priority -> GitHub fallback
    if (forceRemote && remoteCandidates.length) {
      const res = await fetchJsonWithMirrorFallback(remoteCandidates, { timeoutMs: 20000, onAttempt: onMirrorAttempt });
      deckObj = res.data;
      usedMirrorLabel = res.label;
    }

    // 2) If not hot-updating and bundled locally via dataKey, install instantaneously with zero network wait
    if (!deckObj && meta.dataKey && !forceRemote) {
      try {
        if (ANDROID_MODE && typeof window.AndroidBridge.readData === "function") {
          const raw = window.AndroidBridge.readData(meta.dataKey);
          if (raw) deckObj = JSON.parse(raw);
        }
        if (!deckObj) {
          const url = SERVER_MODE ? `/api/data/${meta.dataKey}` : `data/${meta.dataKey}.json`;
          const r = await fetch(url, { cache: "no-store" });
          if (r.ok) deckObj = await r.json();
        }
      } catch (localErr) {
        deckObj = null;
      }
    }

    // 3) Fallback / cloud-only remote download via multi-mirror auto-fallback
    if (!deckObj && remoteCandidates.length) {
      const res = await fetchJsonWithMirrorFallback(remoteCandidates, { timeoutMs: 20000, onAttempt: onMirrorAttempt });
      deckObj = res.data;
      usedMirrorLabel = res.label;
    }

    const isQuiz = !!(deckObj && Array.isArray(deckObj.questions) && deckObj.questions.length);
    const isVocab = !!(deckObj && Array.isArray(deckObj.vocab) && deckObj.vocab.length);
    if (!isQuiz && !isVocab) {
      throw new Error("内容格式无效（需包含 vocab 或 questions 列表），请检查服务器文件");
    }

    // Preload bespoke per-word images if present
    if (isVocab) {
      const imgs = deckObj.vocab.map(x => x.img).filter(Boolean);
      if (imgs.length) {
        let loaded = 0;
        await Promise.all(imgs.map(src => new Promise(resolve => {
          const im = new Image();
          const done = () => {
            loaded++;
            const pct = Math.round(25 + (loaded / imgs.length) * 70);
            if (progFill) progFill.style.width = pct + "%";
            if (progTxt) progTxt.textContent = `正在缓存专属高清配图 (${loaded}/${imgs.length})…`;
            resolve();
          };
          im.onload = done;
          im.onerror = done;
          im.src = src;
          setTimeout(done, 1500);
        })));
      }
    }

    if (progFill) progFill.style.width = "88%";
    if (progTxt) progTxt.textContent = "正在写入本地离线存储…";

    // Auto-derive qtypes for quiz decks if missing
    if (isQuiz && (!Array.isArray(deckObj.qtypes) || !deckObj.qtypes.length)) {
      const seenQt = Array.from(new Set(deckObj.questions.map(q => q.qtype || "choice")));
      const labelMap = { single: "单选题", multi: "多选题", choice: "选择题", fill: "填空题", short: "简答题", big: "综合大题", plot: "画图题" };
      deckObj.qtypes = seenQt.map(qt => ({ id: qt, label: labelMap[qt] || qt }));
    }

    const total = isQuiz ? deckObj.questions.length : deckObj.vocab.length;
    const isBuiltin = SUBJECT_LIST.some(s => s.id === meta.id);
    const builtinRef = isBuiltin ? SUBJECT_LIST.find(s => s.id === meta.id) : null;
    const verStr = String(meta.version || meta.updated || deckObj.version || deckObj.updated || new Date().toISOString().slice(0, 10));

    const cleanDeck = Object.assign({}, deckObj, {
      id: meta.id,
      name: deckObj.name || meta.name || (builtinRef && builtinRef.label) || meta.id,
      type: isQuiz ? "quiz" : "vocab",
      isOfficialPack: true,
      ico: meta.ico || (builtinRef && builtinRef.ico) || (deckObj.name || meta.name || "库").slice(0, 1),
      color: meta.color || (builtinRef && builtinRef.color) || deckObj.color || (isQuiz ? "#0D9488" : "#0284C7"),
      version: verStr,
      updated: deckObj.updated || meta.updated || verStr,
    });

    // Persist full payload into IndexedDB (zero localStorage quota blowup!)
    let storedInIdb = false;
    try {
      await saveCloudDeckToIdb(cleanDeck);
      storedInIdb = true;
    } catch (idbErr) {
      storedInIdb = false;
    }

    if (!state.cloudDeckMeta || typeof state.cloudDeckMeta !== "object") state.cloudDeckMeta = {};
    if (storedInIdb) {
      state.cloudDeckMeta[cleanDeck.id] = {
        id: cleanDeck.id,
        name: cleanDeck.name,
        ico: cleanDeck.ico,
        color: cleanDeck.color,
        type: cleanDeck.type,
        isBook: Boolean(cleanDeck.isBook),
        total,
        tag: isQuiz ? (cleanDeck.isBook ? `${total}张·教材卡` : `${total}题·云端同步`) : `${total}词·云端同步`,
        desc: meta.desc || cleanDeck.meta || "",
        version: verStr,
        updated: cleanDeck.updated,
        isBuiltinOverride: isBuiltin,
        isOfficialPack: true,
        downloadedAt: Date.now(),
      };
      // Remove any legacy duplicate from state.customDecks to keep localStorage tiny
      if (Array.isArray(state.customDecks)) {
        state.customDecks = state.customDecks.filter(x => x.id !== cleanDeck.id);
      }
    } else if (!isBuiltin) {
      // Fallback only if IndexedDB is unavailable in an exotic webview
      if (!Array.isArray(state.customDecks)) state.customDecks = [];
      state.customDecks = state.customDecks.filter(x => x.id !== cleanDeck.id);
      state.customDecks.push(cleanDeck);
    }

    // Unhide if it was a hidden built-in deck
    if (isBuiltin && Array.isArray(state.hiddenBuiltinDecks)) {
      state.hiddenBuiltinDecks = state.hiddenBuiltinDecks.filter(x => x !== cleanDeck.id);
    }

    // Initialize UI & progress containers WITHOUT wiping existing user progress!
    if (isQuiz) {
      if (typeof initializeQuizDeck === "function" && !state.quizUI[cleanDeck.id]) {
        initializeQuizDeck(cleanDeck);
      } else {
        if (!state.quizUI[cleanDeck.id]) state.quizUI[cleanDeck.id] = { day: "d1", view: "plan", types: {}, setFilter: "all" };
        if (!state.quizUI[cleanDeck.id].types) state.quizUI[cleanDeck.id].types = {};
        cleanDeck.qtypes.forEach(t => {
          if (state.quizUI[cleanDeck.id].types[t.id] === undefined) state.quizUI[cleanDeck.id].types[t.id] = true;
        });
        if (!state.quizProg[cleanDeck.id]) state.quizProg[cleanDeck.id] = { done: {}, wrong: {}, srs: {} };
      }
    } else {
      if (!state.vocabUI[cleanDeck.id]) state.vocabUI[cleanDeck.id] = { day: "d1", sub: "all", mode: "card" };
      if (!state.vocabProg[cleanDeck.id]) state.vocabProg[cleanDeck.id] = { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {} };
    }

    DATA_CACHE[cleanDeck.id] = cleanDeck;
    // Hydrate deck's bespoke conceptCards & register concepts into Achievement Wall vault
    if (cleanDeck.conceptCards && typeof cleanDeck.conceptCards === "object" && typeof aiConceptCardCache !== "undefined" && aiConceptCardCache instanceof Map) {
      for (const [k, card] of Object.entries(cleanDeck.conceptCards)) {
        if (k && card && typeof card === "object") aiConceptCardCache.set(k, card);
      }
      if (typeof saveAiConceptCards === "function") saveAiConceptCards();
    }
    if (isQuiz && typeof registerDeckConceptsToVault === "function") {
      try { registerDeckConceptsToVault(cleanDeck); } catch (e) {}
    }
    if (progFill) progFill.style.width = "100%";
    if (progTxt) progTxt.textContent = forceRemote ? "已热更新至最新版！" : "安装完成！";

    saveState();
    buildBottomCarousel();
    renderDesktopSidebarSubjects();
    if (state.subject === cleanDeck.id) {
      try { rebuildCurrentQueue(false); } catch (e) {}
    }
    playSfx("ok");
    const unit = isQuiz ? "题" : "词";
    const via = usedMirrorLabel ? `（${usedMirrorLabel}）` : "";
    showKeyToast(`${forceRemote ? "已更新" : "已下载"}「${cleanDeck.name}」${via}：共 ${total} ${unit}，原有进度完整保留！`, "ok");
    setTimeout(() => renderAllDecksModal(), 260);
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = forceRemote ? "重试更新" : "重试下载"; }
    if (progTxt) progTxt.textContent = "✕ " + (e.message || "下载失败");
  }
}

function openDownloadedOfficialDeck(deckId) {
  closeAllDecksModal();
  onCarouselCardTap(deckId);
}
