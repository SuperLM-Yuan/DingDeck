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
    STORE_CATALOG = { catalogVersion: "2.2.1", visualPack: {}, decks: [] };
  }

  if (forceRemote) {
    const candidates = [];
    if (typeof syncCfg !== "undefined" && syncCfg.cloudUrl) {
      candidates.push(normalizeBaseUrl(syncCfg.cloudUrl) + "/api/store/catalog");
    }
    if (STORE_CATALOG.remoteCatalogUrl) {
      candidates.push(STORE_CATALOG.remoteCatalogUrl);
    }
    for (const u of candidates) {
      try {
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const t = ctrl ? setTimeout(() => ctrl.abort(), 5000) : null;
        const r = await fetch(u, ctrl ? { signal: ctrl.signal, cache: "no-store" } : { cache: "no-store" });
        if (t) clearTimeout(t);
        if (r.ok) {
          const remote = await r.json();
          if (remote && Array.isArray(remote.decks)) {
            // Merge remote catalog entries while preserving built-in entries
            const mergedMap = new Map((STORE_CATALOG.decks || []).map(d => [d.id, d]));
            remote.decks.forEach(d => { if (d && d.id) mergedMap.set(d.id, d); });
            STORE_CATALOG = Object.assign({}, STORE_CATALOG, remote, { decks: Array.from(mergedMap.values()) });
            return { refreshed: true, source: u };
          }
        }
      } catch (e) {}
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
async function openAllDecksModal(initialTab) {
  if (initialTab === "store" || initialTab === "mine") allDecksTab = initialTab;
  renderAllDecksModal();
  document.getElementById("allDecksModal").classList.add("open");
  await loadStoreCatalog(false);
  await refreshVisualPackStatus();
  if (document.getElementById("allDecksModal")?.classList.contains("open")) {
    renderAllDecksModal();
  }
}

function switchAllDecksTab(tab) {
  allDecksTab = tab;
  renderAllDecksModal();
}

function isOfficialDeckInstalled(deckId) {
  if ((state.customDecks || []).some(d => d.id === deckId)) return true;
  if (SUBJECT_LIST.some(s => s.id === deckId)) {
    const hidden = Array.isArray(state.hiddenBuiltinDecks) ? state.hiddenBuiltinDecks : [];
    return !hidden.includes(deckId);
  }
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

  // Tab 2: Official Download Center ("官方下载中心") — includes all official built-in decks (removable & restorable) + expandable decks
  const catalogDecks = (STORE_CATALOG && STORE_CATALOG.decks) || [];
  const builtinEntries = SUBJECT_LIST.map(s => ({
    id: s.id,
    name: s.label,
    ico: s.ico,
    color: s.color,
    sizeLabel: `官方内置 · ${s.tag}`,
    badge: s.type === "vocab" ? "官方内置词库" : "官方内置题库",
    desc: s.desc || "",
    isBuiltinOfficial: true,
    isQuiz: s.type === "quiz",
    status: "available",
  }));
  const decks = [...builtinEntries, ...catalogDecks.filter(d => !SUBJECT_LIST.some(s => s.id === d.id))];
  listEl.innerHTML = `
    <div class="store-top-bar">
      <span>官方内置库可随时移除或一键添回（经验永久保留）</span>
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
      const actLabel = d.isQuiz ? "立即刷题" : "立即刷词";
      const dlBtnHtml = d.isBuiltinOfficial
        ? `<button class="sync-mini-btn primary" onclick="restoreBuiltinDeck('${esc(d.id)}')">⬇ 添回我的库</button>`
        : `<button class="sync-mini-btn primary" id="btnDlDeck_${esc(d.id)}" onclick="downloadOfficialDeck('${esc(d.id)}')">⬇ 下载词库</button>`;
      const uninstBtnHtml = d.isBuiltinOfficial
        ? `<button class="ad-del" onclick="removeBuiltinDeck('${esc(d.id)}')">移除</button>`
        : `<button class="ad-del" onclick="deleteCustomDeck('${esc(d.id)}')">卸载</button>`;
      return `
        <div class="store-card" id="storeCard_${esc(d.id)}">
          <div class="store-card-top">
            <div class="ad-ico" style="background:${esc(d.color || '#0284C7')}">${esc(d.ico || '词')}</div>
            <div class="ad-body">
              <div class="ad-title">${esc(d.name)}</div>
              <div class="ad-meta">${esc(d.sizeLabel)}</div>
            </div>
          </div>
          <div class="store-card-act-row">
            <span class="badge new">${esc(d.badge)}</span>
            ${installed ? `
              <div class="store-card-acts">
                <button class="sync-mini-btn primary" onclick="openDownloadedOfficialDeck('${esc(d.id)}')">${actLabel}</button>
                ${uninstBtnHtml}
              </div>` : dlBtnHtml}
          </div>
          <div class="store-desc">${esc(d.desc)}</div>
          <div class="store-prog" id="progDeck_${esc(d.id)}" style="display:none">
            <div class="bar"><div class="bar-fill" id="progFill_${esc(d.id)}" style="width:0%"></div></div>
            <div class="store-prog-txt" id="progTxt_${esc(d.id)}">准备下载…</div>
          </div>
        </div>`;
    }).join("")}`;
}

async function onRefreshStoreCatalog() {
  const btn = document.getElementById("btnRefreshStore");
  if (btn) { btn.disabled = true; btn.textContent = "检查中…"; }
  const res = await loadStoreCatalog(true);
  await refreshVisualPackStatus();
  renderAllDecksModal();
  showKeyToast(res.refreshed ? "已从云端刷新官方词库目录！" : "当前已是最新官方词库目录", res.refreshed ? "ok" : "");
}

async function downloadOfficialDeck(deckId) {
  const meta = ((STORE_CATALOG && STORE_CATALOG.decks) || []).find(d => d.id === deckId);
  if (!meta) return;
  const btn = document.getElementById("btnDlDeck_" + deckId);
  const progBox = document.getElementById("progDeck_" + deckId);
  const progFill = document.getElementById("progFill_" + deckId);
  const progTxt = document.getElementById("progTxt_" + deckId);
  if (btn) { btn.disabled = true; btn.textContent = "下载中…"; }
  if (progBox) progBox.style.display = "block";
  if (progFill) progFill.style.width = "22%";
  if (progTxt) progTxt.textContent = "正在下载词库与专属背景图索引…";

  try {
    let deckObj = null;
    // 1) If bundled locally via dataKey, install instantaneously with zero network wait;
    //    otherwise (future cloud-only decks) download directly from meta.downloadUrl!
    if (meta.dataKey) {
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
    if (!deckObj && meta.downloadUrl && /^https?:\/\//i.test(meta.downloadUrl)) {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const tm = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
      const r = await fetch(meta.downloadUrl, ctrl ? { signal: ctrl.signal, cache: "no-store" } : { cache: "no-store" });
      if (tm) clearTimeout(tm);
      if (!r.ok) throw new Error("词库下载失败 (HTTP " + r.status + ")");
      deckObj = await r.json();
    }
    if (!deckObj || !Array.isArray(deckObj.vocab) || !deckObj.vocab.length) {
      throw new Error("词库下载失败或格式无效，请检查网络连接");
    }

    // Preload bespoke per-word images with real progress feedback!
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

    if (progFill) progFill.style.width = "100%";
    if (progTxt) progTxt.textContent = "安装完成！";

    const cleanDeck = Object.assign({}, deckObj, {
      id: meta.id,
      type: "vocab",
      isOfficialPack: true,
      ico: meta.ico || (deckObj.name || "词").slice(0, 1),
      color: meta.color || deckObj.color || "#0284C7",
    });

    if (!Array.isArray(state.customDecks)) state.customDecks = [];
    state.customDecks = state.customDecks.filter(x => x.id !== cleanDeck.id);
    state.customDecks.push(cleanDeck);
    if (!state.vocabUI[cleanDeck.id]) state.vocabUI[cleanDeck.id] = { day: "d1", sub: "all", mode: "card" };
    if (!state.vocabProg[cleanDeck.id]) state.vocabProg[cleanDeck.id] = { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {} };
    DATA_CACHE[cleanDeck.id] = cleanDeck;
    saveState();
    buildBottomCarousel();
    renderDesktopSidebarSubjects();
    playSfx("ok");
    showKeyToast(`已下载「${cleanDeck.name}」（含 ${cleanDeck.vocab.length} 张专属一词一图）！`, "ok");
    setTimeout(() => renderAllDecksModal(), 260);
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = "重试下载"; }
    if (progTxt) progTxt.textContent = "✕ " + (e.message || "下载失败");
  }
}

function openDownloadedOfficialDeck(deckId) {
  closeAllDecksModal();
  onCarouselCardTap(deckId);
}
