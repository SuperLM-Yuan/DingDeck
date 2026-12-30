/* ==================== M-PENCIL DOUBLE-TAP RADIAL FUNCTION WHEEL (v2.8.5) ==================== */
(function () {
  let overlayEl = null;
  let anchorEl = null;
  let wheelOpen = false;
  let wheelAnchorPos = { x: 0, y: 0 };
  let activeAdapter = null;
  let lastTriggerAt = 0;
  let lastNonEraserTool = "answer";
  let lastPenPointer = { x: -1, y: -1, at: 0 };

  function getMpencilMode() {
    const raw = (typeof state === "object" && state) ? state.mpencilDoubleTap : "wheel";
    if (raw === "eraser" || raw === "off") return raw;
    return "wheel";
  }

  function getWheelCornerSide() {
    return (typeof state === "object" && state && state.mpencilWheelSide === "left") ? "left" : "right";
  }

  function setWheelCornerSide(side) {
    const next = side === "left" ? "left" : "right";
    if (typeof state === "object" && state) {
      state.mpencilWheelSide = next;
      if (typeof saveState === "function") saveState();
    }
    return next;
  }

  function computeCornerAnchorPos(side) {
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const isNarrow = vw <= 420;
    const ringW = isNarrow ? 244 : 272;
    const marginX = isNarrow ? 18 : 28;
    const marginBot = isNarrow ? 18 : 24;
    // Anchor centers the whole stack (chip ~28px + gap 10 + ring + gap 10 + pill ~42px) cleanly in the chosen bottom corner
    const halfW = ringW / 2;
    const totalH = (isNarrow ? 334 : 368);
    const halfH = totalH / 2;
    const x = side === "left"
      ? Math.max(halfW + marginX, Math.min(vw - halfW - marginX, halfW + marginX))
      : Math.max(halfW + marginX, Math.min(vw - halfW - marginX, vw - halfW - marginX));
    const y = Math.max(halfH + 14, vh - halfH - marginBot);
    return { x: Math.round(x), y: Math.round(y) };
  }

  function toggleWheelCornerSide() {
    const next = setWheelCornerSide(getWheelCornerSide() === "right" ? "left" : "right");
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof haptic === "function") haptic("hold1", "touch");
    if (wheelOpen && anchorEl) {
      const pos = computeCornerAnchorPos(next);
      wheelAnchorPos = pos;
      anchorEl.style.left = pos.x + "px";
      anchorEl.style.top = pos.y + "px";
      renderWheelContent();
    }
  }

  function syncAndroidStylusDoubleTap() {
    if (typeof ANDROID_MODE === "undefined" || !ANDROID_MODE) return;
    if (window.AndroidBridge && typeof window.AndroidBridge.setStylusDoubleTapEnabled === "function") {
      try { window.AndroidBridge.setStylusDoubleTapEnabled(getMpencilMode() !== "off"); } catch (e) {}
    }
  }

  function syncMpencilSettingsUI() {
    const sel = document.getElementById("selMpencilMode");
    if (sel) sel.value = getMpencilMode();
    syncAndroidStylusDoubleTap();
  }

  window.setMpencilDoubleTapMode = function (mode) {
    const m = (mode === "eraser" || mode === "off") ? mode : "wheel";
    if (typeof state === "object" && state) state.mpencilDoubleTap = m;
    syncMpencilSettingsUI();
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof saveState === "function") saveState();
    if (typeof showKeyToast === "function") {
      const labels = {
        wheel: "M-Pencil 双击：显示功能圆盘",
        eraser: "M-Pencil 双击：快速切换橡皮 / 画笔",
        off: "已关闭 M-Pencil 双击响应",
      };
      showKeyToast(labels[m], "ok");
    }
  };

  window.syncMpencilSettingsUI = syncMpencilSettingsUI;

  // Detect the top-most active handwriting surface (or auto-openable canvas)
  function resolveInkAdapter() {
    // 1. Reading Studio Writing Zoom Overlay or Fullscreen Reading Studio
    const rsBridge = window.DingReadingStudioInkBridge;
    if (rsBridge && typeof rsBridge.isActive === "function" && rsBridge.isActive()) {
      return rsBridge;
    }
    // 2. Achievement Wall Concept Focus Embedded Whiteboard
    const cfBridge = window.DingConceptFocusInkBridge;
    if (cfBridge && typeof cfBridge.isActive === "function" && cfBridge.isActive()) {
      return cfBridge;
    }
    // 3. Universal Handwriting Whiteboard (Scan Ink / Practice Exam / Single Quiz Question)
    const hwBridge = window.DingHandwritingInkBridge;
    if (hwBridge && typeof hwBridge.isActive === "function" && hwBridge.isActive()) {
      return hwBridge;
    }
    // 4. Reading Paper not yet fullscreen -> auto-enter fullscreen studio!
    if (document.querySelector("#stage .cet-paper:not(.pe-paper)") && typeof window.enterReadingStudio === "function") {
      return {
        name: "阅读卷全屏手写（点画笔即展开）",
        standby: true,
        getState() {
          return {
            surfaceLabel: "阅读卷 · 点画笔展开全屏手写",
            tool: "",
            penKind: "answer",
            activeColor: "#1D4ED8",
            answerColor: "#1D4ED8",
            gradeColor: "#DC2626",
            hlColor: "#FACC15",
            quickColors: ["#0F172A", "#1D4ED8", "#DC2626", "#15803D"],
            canSwap: true,
            canAnswer: true,
            canGrade: true,
            canHl: true,
            canUndo: false,
            answerOpen: false,
            altSlot: { id: "answer_toggle", icon: "📋", label: "对答案" },
          };
        },
        setTool(kind) {
          window.enterReadingStudio(true);
          setTimeout(() => window.DingReadingStudioInkBridge?.setTool(kind), 80);
        },
        setColor(hex) {
          window.enterReadingStudio(true);
          setTimeout(() => window.DingReadingStudioInkBridge?.setColor(hex), 80);
        },
        undo() { window.enterReadingStudio(true); },
        swapSide() {
          window.enterReadingStudio(true);
          setTimeout(() => window.DingReadingStudioInkBridge?.swapSide(), 120);
        },
        toggleAnswer() {
          window.enterReadingStudio(true);
          setTimeout(() => window.DingReadingStudioInkBridge?.toggleAnswer(), 120);
        },
        openPalette(btn) {
          window.enterReadingStudio(true);
          setTimeout(() => window.DingReadingStudioInkBridge?.openPalette(btn), 120);
        },
      };
    }
    // 5. Standby Auto-Open Adapter for quiz/practice whiteboard
    if (hwBridge && typeof hwBridge.canAutoOpen === "function" && hwBridge.canAutoOpen()) {
      return {
        name: "手写草稿纸（点画笔即展开）",
        standby: true,
        getState() {
          const st = hwBridge.getState();
          return Object.assign({}, st, { tool: "", standby: true });
        },
        setTool(kind) {
          hwBridge.autoOpen();
          setTimeout(() => hwBridge.setTool(kind), 30);
        },
        setColor(hex) {
          hwBridge.autoOpen();
          setTimeout(() => hwBridge.setColor(hex), 30);
        },
        undo() { hwBridge.autoOpen(); },
        swapSide() { hwBridge.swapSide(); },
        toggleAnswer() {
          hwBridge.autoOpen();
          setTimeout(() => hwBridge.toggleAnswer(), 40);
        },
        openPalette(btn) {
          hwBridge.autoOpen();
          setTimeout(() => hwBridge.openPalette(btn), 80);
        },
      };
    }
    return null;
  }

  // Fallback preview adapter (when user clicks "预览圆盘" from Settings with no active canvas)
  function createPreviewAdapter() {
    const mock = {
      tool: "answer",
      penKind: "answer",
      answerColor: "#1D4ED8",
      gradeColor: "#DC2626",
      hlColor: "#FACC15",
      answerOpen: false,
    };
    return {
      isPreview: true,
      getState() {
        const cw = window.DingColorWheel;
        const slotKey = mock.penKind === "grade" ? "grade_pen" : (mock.penKind === "hl" ? "highlighter" : "board");
        const defs = mock.penKind === "grade"
          ? ["#DC2626", "#15803D", "#EA580C", "#1D4ED8"]
          : (mock.penKind === "hl" ? ["#FACC15", "#4ADE80", "#38BDF8", "#FB7185"] : (cw ? cw.DEFAULT_BOARD_COLORS : ["#0F172A", "#1D4ED8", "#DC2626", "#15803D"]));
        const quickColors = cw ? cw.getQuickColors(slotKey, defs).slice(0, 4) : defs.slice(0, 4);
        const activeColor = mock.penKind === "grade" ? mock.gradeColor : (mock.penKind === "hl" ? mock.hlColor : mock.answerColor);
        return {
          surfaceLabel: "M-Pencil 功能圆盘 · 交互预览",
          tool: mock.tool,
          penKind: mock.penKind,
          activeColor,
          answerColor: mock.answerColor,
          gradeColor: mock.gradeColor,
          hlColor: mock.hlColor,
          quickColors,
          canSwap: true,
          canAnswer: true,
          canGrade: true,
          canHl: true,
          canUndo: true,
          answerOpen: mock.answerOpen,
          altSlot: { id: "answer_toggle", icon: "📋", label: "对答案" },
        };
      },
      setTool(kind) {
        mock.tool = kind;
        if (kind === "answer" || kind === "grade" || kind === "hl") mock.penKind = kind;
        if (typeof showKeyToast === "function") {
          const names = { answer: "✏️ 已切换：答题笔", grade: "🖍️ 已切换：批改笔", hl: "✨ 已切换：荧光笔", erase: "🧹 已切换：橡皮" };
          showKeyToast(names[kind] || "已切换工具", "ok");
        }
      },
      setColor(hex) {
        if (mock.penKind === "grade") mock.gradeColor = hex;
        else if (mock.penKind === "hl") mock.hlColor = hex;
        else mock.answerColor = hex;
        if (typeof showKeyToast === "function") showKeyToast(`🎨 已切换画笔颜色 ${hex}`, "ok");
      },
      undo() {
        if (typeof showKeyToast === "function") showKeyToast("↶ 撤销上一笔（预览）", "");
      },
      swapSide() {
        if (typeof showKeyToast === "function") showKeyToast("⇄ 左右手分屏换边（预览）", "ok");
      },
      toggleAnswer() {
        mock.answerOpen = !mock.answerOpen;
        if (typeof showKeyToast === "function") showKeyToast(mock.answerOpen ? "📋 展开参考答案（预览）" : "📝 切回草稿纸（预览）", "");
      },
      openPalette(btn) {
        const cw = window.DingColorWheel;
        if (!cw) return;
        const slotKey = mock.penKind === "grade" ? "grade_pen" : (mock.penKind === "hl" ? "highlighter" : "board");
        const defs = mock.penKind === "grade"
          ? ["#DC2626", "#15803D", "#EA580C", "#1D4ED8"]
          : (mock.penKind === "hl" ? ["#FACC15", "#4ADE80", "#38BDF8", "#FB7185"] : cw.DEFAULT_BOARD_COLORS);
        cw.openWheelPopover({
          anchorBtn: btn,
          kindKey: "mpw-preview-" + mock.penKind,
          title: "🎨 M-Pencil 调色盘",
          sub: "新色自动顶入常用色",
          currentColor: mock.penKind === "grade" ? mock.gradeColor : (mock.penKind === "hl" ? mock.hlColor : mock.answerColor),
          slotKey,
          defaults: defs,
          showSwatches: false,
          onLive: (hex) => {
            if (mock.penKind === "grade") mock.gradeColor = hex;
            else if (mock.penKind === "hl") mock.hlColor = hex;
            else mock.answerColor = hex;
          },
          onCommit: (hex) => {
            if (mock.penKind === "grade") mock.gradeColor = hex;
            else if (mock.penKind === "hl") mock.hlColor = hex;
            else mock.answerColor = hex;
          },
        });
      },
    };
  }

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    overlayEl = document.createElement("div");
    overlayEl.id = "mpencilWheelOverlay";
    overlayEl.className = "mpw-overlay";
    overlayEl.hidden = true;
    overlayEl.setAttribute("role", "dialog");
    overlayEl.setAttribute("aria-label", "M-Pencil 快捷功能圆盘");
    overlayEl.innerHTML = `<div class="mpw-anchor" id="mpwAnchor"></div>`;
    overlayEl.addEventListener("pointerdown", (e) => {
      if (e.target === overlayEl) {
        e.preventDefault();
        closeMpencilWheel();
      }
    });
    document.body.appendChild(overlayEl);
    anchorEl = overlayEl.querySelector("#mpwAnchor");
    return overlayEl;
  }

  function polar(cx, cy, r, deg) {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function buildSectorPath(cx, cy, rIn, rOut, startDeg, endDeg) {
    const p1 = polar(cx, cy, rOut, startDeg);
    const p2 = polar(cx, cy, rOut, endDeg);
    const p3 = polar(cx, cy, rIn, endDeg);
    const p4 = polar(cx, cy, rIn, startDeg);
    const large = (endDeg - startDeg) > 180 ? 1 : 0;
    return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${rOut} ${rOut} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)} A ${rIn} ${rIn} 0 ${large} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)} Z`;
  }

  function buildWheelSectors(st) {
    const alt = st.altSlot || { id: "answer_toggle", icon: "📋", label: st.answerOpen ? "回草稿" : "对答案" };
    return [
      { id: "answer", icon: "✏️", label: "答题笔", active: st.tool === "answer", dot: st.answerColor || "#1D4ED8", disabled: false },
      { id: "grade", icon: "🖍️", label: "批改笔", active: st.tool === "grade", dot: st.gradeColor || "#DC2626", disabled: st.canGrade === false },
      { id: "hl", icon: "✨", label: "荧光笔", active: st.tool === "hl", dot: st.hlColor || "#FACC15", disabled: st.canHl === false },
      { id: "erase", icon: "🧹", label: "橡皮", active: st.tool === "erase", disabled: false },
      { id: "undo", icon: "↶", label: "撤销", active: false, disabled: st.canUndo === false },
      { id: "palette", icon: "🎨", label: "调色盘", active: false, disabled: false },
      { id: "swap", icon: "⇄", label: "换边", active: false, disabled: st.canSwap === false },
      { id: alt.id, icon: alt.icon, label: alt.label, active: !!alt.active || (alt.id === "answer_toggle" && !!st.answerOpen), disabled: alt.id === "answer_toggle" && st.canAnswer === false },
    ];
  }

  function getToolDisplayMeta(st) {
    if (st.standby) return { icon: "✍️", label: "开写白板", sub: "选画笔展开" };
    if (st.tool === "grade") return { icon: "🖍️", label: "批改笔", sub: "点中心关闭" };
    if (st.tool === "hl") return { icon: "✨", label: "荧光笔", sub: "点中心关闭" };
    if (st.tool === "erase") return { icon: "🧹", label: "橡皮", sub: "点中心关闭" };
    if (st.tool === "move") return { icon: "✋", label: "移动", sub: "点中心关闭" };
    if (st.tool === "select") return { icon: "📖", label: "纯阅读", sub: "点中心关闭" };
    return { icon: "✏️", label: "答题笔", sub: "点中心关闭" };
  }

  function clampWheelPosition(x, y) {
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const padX = vw <= 420 ? 136 : 156;
    const padTop = vw <= 420 ? 136 : 154;
    const padBot = vw <= 420 ? 184 : 206;
    let tx = Number.isFinite(x) && x > 0 ? x : vw * 0.5;
    let ty = Number.isFinite(y) && y > 0 ? y : vh * 0.48;
    tx = Math.max(padX, Math.min(vw - padX, tx));
    ty = Math.max(padTop, Math.min(vh - padBot, ty));
    return { x: Math.round(tx), y: Math.round(ty) };
  }

  function renderWheelContent() {
    if (!anchorEl || !activeAdapter) return;
    const st = activeAdapter.getState();
    const sectors = buildWheelSectors(st);
    const hub = getToolDisplayMeta(st);
    const cx = 136, cy = 136, rIn = 46, rOut = 124;
    const step = 360 / sectors.length; // 45 deg each
    const gap = 2.4;

    const svgPaths = sectors.map((sec, i) => {
      const centerDeg = -90 + i * step;
      const startDeg = centerDeg - step / 2 + gap / 2;
      const endDeg = centerDeg + step / 2 - gap / 2;
      const d = buildSectorPath(cx, cy, rIn, rOut, startDeg, endDeg);
      // Place every sector's centroid at r=87 and uniformly stack icon above label (never cramped horizontally!)
      const midPos = polar(cx, cy, 87, centerDeg);
      const icoX = midPos.x;
      const icoY = midPos.y - 9;
      const lblX = midPos.x;
      const lblY = midPos.y + 11.5;
      const cls = ["mpw-sector", sec.active ? "active" : "", sec.disabled ? "disabled" : ""].filter(Boolean).join(" ");
      return `
        <g class="${cls}" data-mpw-act="${sec.id}" tabindex="0" role="button" aria-label="${sec.label}">
          <path class="mpw-sector-path" d="${d}"></path>
          <text class="mpw-sector-ico" x="${icoX.toFixed(1)}" y="${icoY.toFixed(1)}">${sec.icon}</text>
          ${sec.dot ? `<circle class="mpw-color-dot" cx="${(icoX + 12.5).toFixed(1)}" cy="${(icoY - 6.5).toFixed(1)}" r="4.2" fill="${sec.dot}"></circle>` : ""}
          <text class="mpw-sector-lbl" x="${lblX.toFixed(1)}" y="${lblY.toFixed(1)}">${sec.label}</text>
        </g>`;
    }).join("");

    const penKindLabel = st.penKind === "grade" ? "批改色" : (st.penKind === "hl" ? "荧光色" : "答题色");
    const activeColUpper = String(st.activeColor || "").toUpperCase();
    const quickSwatches = (st.quickColors || ["#0F172A", "#1D4ED8", "#DC2626", "#15803D"]).slice(0, 4).map(hex => {
      const isAct = String(hex).toUpperCase() === activeColUpper && st.tool !== "erase" && st.tool !== "move" && st.tool !== "select";
      return `<button type="button" class="mpw-cp-dot ${isAct ? "active" : ""}" data-mpw-color="${hex}" style="--sw:${hex}" title="${hex}" aria-label="切换颜色 ${hex}"></button>`;
    }).join("");

    const cornerSide = getWheelCornerSide();
    const arrowIsLeft = cornerSide === "right";
    const cornerArrowBtn = `
      <button type="button" class="mpw-corner-arrow ${arrowIsLeft ? "pos-left" : "pos-right"}" id="mpwCornerSwitchBtn" title="${arrowIsLeft ? "移至左下角" : "移至右下角"}" aria-label="${arrowIsLeft ? "切换圆盘至左下角" : "切换圆盘至右下角"}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          ${arrowIsLeft
            ? '<line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline>'
            : '<line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline>'}
        </svg>
      </button>`;

    anchorEl.innerHTML = `
      <div class="mpw-surface-chip">${st.surfaceLabel || "M-Pencil 快捷功能圆盘"}</div>
      <div class="mpw-ring-wrap">
        <div class="mpw-backdrop-blur"></div>
        <svg class="mpw-svg" viewBox="0 0 272 272" aria-hidden="false">
          ${svgPaths}
        </svg>
        <button type="button" class="mpw-hub" id="mpwHubBtn" title="关闭功能圆盘">
          ${st.activeColor && st.tool !== "erase" && st.tool !== "move" && st.tool !== "select" ? `<span class="mpw-hub-swatch" style="background:${st.activeColor}"></span>` : ""}
          <span class="mpw-hub-ico" id="mpwHubIco">${hub.icon}</span>
          <span class="mpw-hub-lbl" id="mpwHubLbl">${hub.label}</span>
          <span class="mpw-hub-sub" id="mpwHubSub">${hub.sub}</span>
        </button>
        ${cornerArrowBtn}
      </div>
      <div class="mpw-color-pill" id="mpwColorPill">
        <span class="mpw-cp-tag">${penKindLabel}</span>
        <div class="mpw-cp-swatches">${quickSwatches}</div>
        <button type="button" class="mpw-cp-wheel-btn" id="mpwFullWheelBtn" title="打开全彩调色盘" aria-label="打开全彩调色盘"></button>
      </div>`;

    const hubIco = anchorEl.querySelector("#mpwHubIco");
    const hubLbl = anchorEl.querySelector("#mpwHubLbl");
    const hubSub = anchorEl.querySelector("#mpwHubSub");
    const restoreHub = () => {
      if (hubIco) hubIco.textContent = hub.icon;
      if (hubLbl) hubLbl.textContent = hub.label;
      if (hubSub) hubSub.textContent = hub.sub;
    };

    anchorEl.querySelectorAll(".mpw-sector").forEach(g => {
      const act = g.dataset.mpwAct;
      const secObj = sectors.find(s => s.id === act);
      if (!secObj || secObj.disabled) return;
      g.addEventListener("pointerenter", () => {
        if (hubIco) hubIco.textContent = secObj.icon;
        if (hubLbl) hubLbl.textContent = secObj.label;
        if (hubSub) hubSub.textContent = "点击执行";
      });
      g.addEventListener("pointerleave", restoreHub);
      g.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        e.preventDefault();
        executeWheelAction(act, g);
      });
    });

    anchorEl.querySelector("#mpwHubBtn")?.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      e.preventDefault();
      closeMpencilWheel();
    });

    anchorEl.querySelector("#mpwCornerSwitchBtn")?.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      e.preventDefault();
      toggleWheelCornerSide();
    });

    anchorEl.querySelectorAll("[data-mpw-color]").forEach(btn => {
      btn.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        e.preventDefault();
        const hex = btn.dataset.mpwColor;
        if (!hex || !activeAdapter) return;
        activeAdapter.setColor(hex);
        if (typeof playSfx === "function") playSfx("flip");
        if (typeof haptic === "function") haptic("hold1", "touch");
        closeMpencilWheel();
      });
    });

    anchorEl.querySelector("#mpwFullWheelBtn")?.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      e.preventDefault();
      executeWheelAction("palette", e.currentTarget);
    });
  }

  function executeWheelAction(act, triggerEl) {
    if (!activeAdapter) return;
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof haptic === "function") haptic("hold1", "touch");

    if (act === "answer" || act === "grade" || act === "hl" || act === "erase" || act === "move" || act === "select") {
      if (act === "answer" || act === "grade" || act === "hl") lastNonEraserTool = act;
      activeAdapter.setTool(act);
      closeMpencilWheel();
      return;
    }
    if (act === "undo") {
      activeAdapter.undo();
      if (triggerEl) {
        triggerEl.classList.add("pulse");
        setTimeout(() => triggerEl.classList.remove("pulse"), 220);
      }
      // Keep wheel open on Undo so user can easily undo multiple strokes!
      setTimeout(() => { if (wheelOpen) renderWheelContent(); }, 40);
      return;
    }
    if (act === "swap") {
      closeMpencilWheel();
      activeAdapter.swapSide();
      return;
    }
    if (act === "answer_toggle") {
      closeMpencilWheel();
      activeAdapter.toggleAnswer();
      return;
    }
    if (act === "palette") {
      const adapter = activeAdapter;
      const pos = Object.assign({}, wheelAnchorPos);
      closeMpencilWheel();
      // Create a tiny temporary invisible anchor at the exact wheel position so DingColorWheel opens right there!
      const ghost = document.createElement("button");
      ghost.type = "button";
      ghost.style.cssText = `position:fixed;left:${pos.x}px;top:${pos.y}px;width:2px;height:2px;opacity:0;pointer-events:none;z-index:25999;`;
      document.body.appendChild(ghost);
      try {
        adapter.openPalette(ghost);
      } finally {
        setTimeout(() => ghost.remove(), 400);
      }
    }
  }

  function openMpencilWheel(clientX, clientY, allowPreview = false) {
    let adapter = resolveInkAdapter();
    if (!adapter) {
      if (allowPreview) {
        adapter = createPreviewAdapter();
      } else {
        if (typeof showKeyToast === "function") {
          showKeyToast("✏️ 进入扫卷/手写白板或阅读卷后，双击 M-Pencil 即可呼出功能圆盘", "");
        }
        return false;
      }
    }
    activeAdapter = adapter;
    const ov = ensureOverlay();
    // Always dock cleanly to user's chosen bottom corner (default bottom-right, toggleable to bottom-left)
    const pos = computeCornerAnchorPos(getWheelCornerSide());
    wheelAnchorPos = pos;
    anchorEl.style.left = pos.x + "px";
    anchorEl.style.top = pos.y + "px";
    renderWheelContent();
    ov.hidden = false;
    void ov.offsetWidth;
    ov.classList.add("open");
    wheelOpen = true;
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof haptic === "function") haptic("hold1", "touch");
    return true;
  }

  function closeMpencilWheel() {
    if (!wheelOpen || !overlayEl) return false;
    wheelOpen = false;
    overlayEl.classList.remove("open");
    const ov = overlayEl;
    setTimeout(() => {
      if (!wheelOpen && ov) ov.hidden = true;
    }, 170);
    return true;
  }

  function handleQuickEraserToggle() {
    const adapter = resolveInkAdapter();
    if (!adapter || adapter.standby) {
      if (typeof showKeyToast === "function") showKeyToast("✏️ 请先展开手写白板后再切换橡皮", "");
      return false;
    }
    const st = adapter.getState();
    if (st.tool === "erase") {
      const target = lastNonEraserTool || "answer";
      adapter.setTool(target);
      if (typeof showKeyToast === "function") {
        const nm = target === "grade" ? "批改笔" : (target === "hl" ? "荧光笔" : "答题笔");
        showKeyToast(`✏️ M-Pencil 切回${nm}`, "ok");
      }
    } else {
      if (st.tool === "answer" || st.tool === "grade" || st.tool === "hl") lastNonEraserTool = st.tool;
      adapter.setTool("erase");
      if (typeof showKeyToast === "function") showKeyToast("🧹 M-Pencil 切换橡皮", "");
    }
    if (typeof playSfx === "function") playSfx("flip");
    if (typeof haptic === "function") haptic("hold1", "touch");
    return true;
  }

  // Primary entry point invoked by MainActivity.java on Huawei M-Pencil / Android stylus double-tap
  window.__onStylusDoubleTap = function (normX, normY, srcTag) {
    const mode = getMpencilMode();
    if (mode === "off") return false;
    const now = Date.now();
    if (now - lastTriggerAt < 260) return true;
    lastTriggerAt = now;

    if (mode === "eraser") {
      return handleQuickEraserToggle();
    }
    if (wheelOpen) {
      closeMpencilWheel();
      return true;
    }
    let cx = -1, cy = -1;
    if (Number.isFinite(normX) && normX >= 0 && normX <= 1 && Number.isFinite(normY) && normY >= 0 && normY <= 1) {
      cx = normX * window.innerWidth;
      cy = normY * window.innerHeight;
    } else if (Date.now() - lastPenPointer.at < 15000 && lastPenPointer.x > 0) {
      cx = lastPenPointer.x;
      cy = lastPenPointer.y;
    }
    return openMpencilWheel(cx, cy, false);
  };

  window.openMpencilWheel = openMpencilWheel;
  window.closeMpencilWheel = closeMpencilWheel;
  window.isMpencilWheelOpen = () => wheelOpen;
  window.toggleMpencilWheelCorner = toggleWheelCornerSide;
  window.previewMpencilWheelFromSettings = function () {
    if (typeof closeSettings === "function") closeSettings();
    setTimeout(() => {
      openMpencilWheel(window.innerWidth * 0.5, window.innerHeight * 0.48, true);
    }, 80);
  };

  // Track pen hover/touch pointer position + catch WebView-level stylus barrel button fallback
  let lastWebStylusBtn = 0;
  function onGlobalPenPointer(e) {
    if (!e || e.pointerType !== "pen") return;
    lastPenPointer = { x: e.clientX, y: e.clientY, at: Date.now() };
    if (getMpencilMode() === "off") return;
    // Standard PointerEvent stylus barrel button bit (buttons & 32 = eraser/barrel, or button === 5)
    const barrelDown = ((e.buttons & 32) !== 0) || e.button === 5;
    if (barrelDown && !lastWebStylusBtn) {
      lastWebStylusBtn = 1;
      const nx = window.innerWidth > 0 ? e.clientX / window.innerWidth : -1;
      const ny = window.innerHeight > 0 ? e.clientY / window.innerHeight : -1;
      window.__onStylusDoubleTap(nx, ny, "web_stylus_btn");
    } else if (!barrelDown) {
      lastWebStylusBtn = 0;
    }
  }
  document.addEventListener("pointermove", onGlobalPenPointer, { passive: true });
  document.addEventListener("pointerdown", onGlobalPenPointer, { passive: true });

  // Escape closes wheel; Alt+M opens wheel on desktop when writing
  document.addEventListener("keydown", (e) => {
    if (wheelOpen && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeMpencilWheel();
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && String(e.key || "").toLowerCase() === "m") {
      const adapter = resolveInkAdapter();
      if (adapter || wheelOpen) {
        e.preventDefault();
        if (wheelOpen) closeMpencilWheel();
        else openMpencilWheel(window.innerWidth * 0.5, window.innerHeight * 0.48, false);
      }
    }
  }, true);

  window.addEventListener("resize", () => {
    if (wheelOpen) closeMpencilWheel();
  });
})();
