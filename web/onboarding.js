/* DingDeck (叮卡·全科词题速刷台) — Live-Reaction Interactive Spotlight Onboarding Tour (v2.4.0)
 * - Seamless single-layer SVG cutout mask (ZERO 1px horizontal white seam & ZERO 9999px GPU overflow!)
 * - Concise, step-focused copy across Desktop & Mobile (zero walls of text, zero premature spoilers)
 * - On Mobile, cleanly hides the popover during live card demos so the user sees the full card unobstructed!
 */
const ONBOARDING_KEY = "dingdeck_onboarding_done_v2";
const MODE_CHOSEN_KEY = "dingdeck_mode_chosen_v1";
let mwSelectedMode = "free";
let mwChainOnboarding = false;

let obActive = false;
let obStepIdx = 0;
let obActionPassed = false;
let obPreviewing = false;
let obAutoNextTimer = null;
let obPreviewTimer = null;
let obPreviewCleanup = null;
let obCurrentTargetEl = null;
let obMaskAnimRaf = 0;
let obMaskCur = { x: 0, y: 0, w: 0, h: 0, r: 16 };
let obMaskHasInit = false;

function isDesktopOnboarding() {
  return !ANDROID_MODE && window.innerWidth >= 960;
}

function getOnboardingSteps() {
  const steps = buildGuideSteps();
  if (!matchMedia('(min-width:960px)').matches) return steps;
  // A landscape Android tablet has physical volume keys and desktop controls.
  if (innerWidth < 1160 || ANDROID_MODE) {
    steps[2].selector = innerWidth >= 1160 ? '#deskHistoryCard' : '#vocabCardEl';
    steps[2].actionTip = ANDROID_MODE ? '双击音量上键或点高亮区域，回看上一词' : '按 A 或点词卡，回看上一词';
  }
  if (ANDROID_MODE) {
    Object.assign(steps[3], {selector:'#deskTopRight', desc:'右上角可切换刷卡、四选一、扫词表和阅读卷。扫词表里的排序也会用于刷卡。'});
    Object.assign(steps[4], {selector:'.sb-vol-wrap', title:'调音量与切换学科', desc:'左下角拖动滑杆调节音量。轻点左侧学科切换词库或题库。'});
    Object.assign(steps[5], {selector:'.sb-section-row .sb-add-btn', title:'下载中心与资料导入', desc:'轻点左上角的下载中心查看扩展包。旁边的导入按钮可添加试卷、教材或词表。',actionTip:'轻点「下载中心」预览扩展包'});
    steps[7].selector='#deskBtnSettings';
  }
  return steps;
}

function buildGuideSteps() {
  if (isDesktopOnboarding()) {
    return [
      {
        selector: "#vocabCardEl",
        accent: "#38BDF8",
        pad: 6,
        radius: 24,
        ico: "🃏",
        title: "轻点翻面 & 快捷键显隐",
        desc: "轻点词卡或按【S / 空格】显示或隐藏释义与例句；按【R】读单词、【F】读例句。",
        actionTip: "👉 点击词卡，或按【S / 空格】试一试",
        passText: "✓ 已展开释义与例句！正在进入下一步…",
        actions: ["click_target", "key_space"],
        runLive: () => {
          if (typeof cardMode !== "undefined" && cardMode !== "full") {
            cardMode = "full";
            playSfx("flip");
            renderCurrentSubject();
          }
        },
        holdMs: 1350,
      },
      {
        selector: ".btn-ok",
        accent: "#22C55E",
        pad: 6,
        radius: 17,
        ico: "🎮",
        title: "左手 Q / W / E 电竞盲刷",
        desc: "左手盲刷（兼容 1/2/3）：【Q】不认识、【W】模糊、【E】秒懂过关；正式开刷自动进入专注模式（Esc 展开）。",
        actionTip: "👉 点击【秒懂】或按【E / 3】体验真实滑切",
        passText: "✓ 叮！高光已聚焦词卡，请看释义停留与平滑翻页",
        actions: ["click_target", "key_3"],
        afterSelector: "#vocabCardEl",
        afterRadius: 22,
        runLive: () => {
          if (typeof cardMode !== "undefined") cardMode = "hidden";
          if (typeof markVocabCard === "function") markVocabCard("ok", false, false, "touch");
        },
        holdMs: 1850,
      },
      {
        selector: "#deskHistoryCard",
        accent: "#F59E0B",
        pad: 6,
        radius: 16,
        ico: "⏪",
        title: "A / D 上下翻词 & 回到最新词",
        desc: "已刷历史跨重启永久保存：【A / ←】上翻回看改选，【D / →】下翻，【G】一键回到最新词，【Z】撤回。",
        actionTip: "👉 按【A / ←】或点击右侧足迹回看上词",
        passText: "✓ 已翻回上一词！下方可一键「回到最新词」",
        actions: ["click_target", "key_left"],
        afterSelector: "#stage",
        afterRadius: 22,
        runLive: () => {
          if (typeof flushPendingVocabCommit === "function") flushPendingVocabCommit();
          if (typeof goHistoryBack === "function") goHistoryBack("touch");
        },
        onLeave: () => {
          if (typeof historyCursor !== "undefined" && historyCursor >= 0) {
            historyCursor = -1;
            cardMode = "hidden";
            renderCurrentSubject();
          }
        },
        holdMs: 1850,
      },
      {
        selector: "#deskTopRight",
        accent: "#0EA5E9",
        pad: 6,
        radius: 12,
        ico: "📋",
        title: "四模式 & 词表排序同步",
        desc: "随时切换刷卡、四选一、扫词表与阅读卷；扫词表切换「降序 / 升序 / 乱序」同步生效于刷卡和四选一。",
        actionTip: "👉 点击高亮区，预览扫词表与排序",
        actions: ["click_target"],
        preview: {
          banner: "✨ 扫词表：降序 / 升序 / 乱序全同步",
          durationMs: 2600,
          open: () => {
            if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
              state.vocabUI[state.subject].mode = "list";
              renderCurrentSubject();
            }
          },
          close: () => {
            if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
              state.vocabUI[state.subject].mode = "card";
              renderCurrentSubject();
            }
          },
        },
      },
      {
        selector: ".sb-section-row",
        accent: "#38BDF8",
        pad: 6,
        radius: 12,
        ico: "⬇️",
        title: "官方下载中心 & AI 录词",
        desc: "点「下载中心」获取一词一图词库与视觉包，点「导入」用 AI 指令一键导入自定义词表。",
        actionTip: "👉 点击高亮区，预览下载中心",
        actions: ["click_target"],
        preview: {
          banner: "✨ 官方下载中心：一词一图词库与视觉包",
          durationMs: 2800,
          open: () => { if (typeof openAllDecksModal === "function") openAllDecksModal("store"); },
          close: () => { if (typeof closeAllDecksModal === "function") closeAllDecksModal(); },
        },
      },
      {
        selector: "#deskBtnLan",
        accent: "#818CF8",
        pad: 6,
        radius: 12,
        ico: "☁️",
        title: "云账号 & 局域网免网页直连",
        desc: "支持同 Wi-Fi 自动发现手机免网页直连，或登录云账号跨网实时同步，断网静默保底本地存档。",
        actionTip: "👉 点击高亮区，预览多端同步",
        actions: ["click_target"],
        preview: {
          banner: "✨ 多端同步中心：云账号 & 局域网直连",
          durationMs: 2500,
          open: () => { if (typeof openSyncModal === "function") openSyncModal(); },
          close: () => { if (typeof closeSyncModal === "function") closeSyncModal(); },
        },
      },
      {
        selector: ".quiz-opts",
        accent: "#2563EB",
        pad: 8,
        radius: 18,
        ico: "🎯",
        title: "选择题分组单击（默认方案二）",
        desc: "选择题自动分为上下两组：按【W / S】先框选放大上半组或下半组，再单击一次即刻选中；选错组时只需长按 W 或 S 即可退回上一级（设置中可切方案一或电脑专属方案三自定义改键）。",
        actionTip: "👉 按【S】或点击高亮选项区，体验分组聚焦框",
        passText: "✓ 已框选放大下半组 {C | D}！单击 W/S 即刻选定，长按退回",
        actions: ["click_target", "key_space"],
        onEnter: () => {
          if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
            state.vocabUI[state.subject].mode = "quiz";
            if (typeof resetChoiceKeySession === "function") resetChoiceKeySession();
            renderCurrentSubject();
          }
        },
        runLive: () => {
          if (typeof choiceFocusRange !== "undefined" && typeof DATA_CACHE !== "undefined") {
            const qKey = "v:" + state.subject + ":" + (queue[0]?.uid || queue[0]?.w || "");
            choiceFocusRange = { qKey, start: 2, end: Math.max(4, quizOptions.length) };
            choiceFocusStack = [{ start: 0, end: Math.max(4, quizOptions.length) }];
            playSfx("flip");
            renderCurrentSubject();
          }
        },
        onLeave: () => {
          if (typeof resetChoiceKeySession === "function") resetChoiceKeySession();
          if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
            state.vocabUI[state.subject].mode = "card";
            renderCurrentSubject();
          }
        },
        holdMs: 2200,
      },
      {
        selector: "#deskBtnSettings",
        accent: "#FB923C",
        pad: 6,
        radius: 12,
        ico: "⚙️",
        title: "设置中心 · 沉浸与动效定制",
        desc: "切换电影沉浸风、拖拽专注区位置大小、选择整卡/文字滑切、调节停留与滑速、按需开关防卡顿动效。",
        actionTip: "👉 点击「设置」，预览个性化面板",
        actions: ["click_target"],
        preview: {
          banner: "✨ 设置中心：沉浸 · 专注区 · 动效定制",
          durationMs: 2600,
          open: () => { if (typeof openSettings === "function") openSettings(); },
          close: () => { if (typeof closeSettings === "function") closeSettings(); },
        },
      },
    ];
  }

  // Mobile / Android concise 7-step tour (hides popover during live card demos so the phone screen stays 100% clear!)
  return [
    {
      selector: "#vocabCardEl",
      accent: "#38BDF8",
      pad: 5,
      radius: 20,
      ico: "👆",
      title: "轻点翻面 & 音量上键控制",
      desc: "轻点词卡或单击【音量上键】，即可显示或隐藏中文释义与例句。",
      actionTip: "👉 轻点词卡，或按 1 下【音量上键】",
      actions: ["click_target", "vol_up_1"],
      hidePopOnDemo: true,
      demoToast: "✓ 已展开释义与例句",
      runLive: (src) => {
        if (typeof cardMode !== "undefined" && cardMode !== "full") {
          cardMode = "full";
          playSfx("flip");
          haptic("flip", src || "touch");
          renderCurrentSubject();
        }
      },
      holdMs: 1450,
    },
    {
      selector: ".btn-ok",
      accent: "#22C55E",
      pad: 6,
      radius: 16,
      ico: "🔊",
      title: "音量下键盲刷 & 分级震动",
      desc: "按【音量下键】盲刷：1 击秒懂、2 击模糊、3 击不认识，附带分级震动并自动进入专注模式。",
      actionTip: "👉 按 1 下【音量下键】或点【秒懂】",
      actions: ["click_target", "vol_down_1"],
      afterSelector: "#vocabCardEl",
      afterRadius: 20,
      hidePopOnDemo: true,
      demoToast: "✓ 叮！请看释义停留与平滑滑切",
      runLive: (src) => {
        if (typeof cardMode !== "undefined") cardMode = "hidden";
        if (typeof markVocabCard === "function") markVocabCard("ok", false, false, src || "touch");
      },
      holdMs: 1850,
    },
    {
      selector: "#prevCardDragEl",
      accent: "#F59E0B",
      pad: 5,
      radius: 16,
      ico: "⏪",
      title: "历史回翻 & 回到最新词",
      desc: "双击【音量上键】或右滑词卡回翻已刷词（重启不丢），三击【音量上键】下翻，下方可一键回到最新词。",
      actionTip: "👉 双击【音量上键】或点「上一词」",
      actions: ["click_target", "vol_up_2"],
      afterSelector: "#vocabCardEl",
      afterRadius: 20,
      hidePopOnDemo: true,
      demoToast: "✓ 已翻回上一词 · 下方可一键回到最新词",
      runLive: (src) => {
        if (typeof flushPendingVocabCommit === "function") flushPendingVocabCommit();
        if (typeof goHistoryBack === "function") goHistoryBack(src || "touch");
      },
      onLeave: () => {
        if (typeof historyCursor !== "undefined" && historyCursor >= 0) {
          historyCursor = -1;
          cardMode = "hidden";
          renderCurrentSubject();
        }
      },
      holdMs: 1850,
    },
    {
      selector: "#subToolbar",
      accent: "#0EA5E9",
      pad: 5,
      radius: 13,
      ico: "📋",
      title: "模式切换 & 词表排序同步",
      desc: "切换计划、四选一、扫词表与阅读卷；扫词表切换「降序 / 升序 / 乱序」自动同步到刷卡和四选一。",
      actionTip: "👉 轻点高亮栏，预览扫词表与排序",
      actions: ["click_target"],
      preview: {
        banner: "✨ 扫词表：降序 / 升序 / 乱序全同步",
        durationMs: 2600,
        open: () => {
          if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
            state.vocabUI[state.subject].mode = "list";
            renderCurrentSubject();
          }
        },
        close: () => {
          if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
            state.vocabUI[state.subject].mode = "card";
            renderCurrentSubject();
          }
        },
      },
    },
    {
      selector: "#mobileVolStrip",
      accent: "#38BDF8",
      pad: 6,
      radius: 10,
      ico: "🎚️",
      title: "底部音量与学科切换",
      desc: "拖动细线随时调音量（专注模式贴底保留）；左右滑动底部卡片切换六级、考研、数一、自控与政治。",
      actions: [],
    },
    {
      selector: ".all-decks-btn",
      accent: "#A78BFA",
      pad: 6,
      radius: 14,
      ico: "⬇️",
      title: "全部词库 & 官方下载中心",
      desc: "点「全部」查看学科、下载一词一图扩展包，或用 AI 一键导入自定义词表。",
      actionTip: "👉 轻点「全部」，预览下载中心",
      actions: ["click_target"],
      preview: {
        banner: "✨ 官方下载中心：一词一图词库与视觉包",
        durationMs: 2800,
        open: () => { if (typeof openAllDecksModal === "function") openAllDecksModal("store"); },
        close: () => { if (typeof closeAllDecksModal === "function") closeAllDecksModal(); },
      },
    },
    {
      selector: ".quiz-opts",
      accent: "#2563EB",
      pad: 6,
      radius: 18,
      ico: "🎯",
      title: "选择题音量键分组单击（默认方案二）",
      desc: "选择题自动分为上下两组：单击【音量上/下键】先框选放大对应组，再单击一次即刻选中；选错组时只需长按音量键即可退回上一级（设置中可切换方案一）。",
      actionTip: "👉 按 1 下【音量下键】或点选项区，体验分组聚焦框",
      actions: ["click_target", "vol_down_1"],
      hidePopOnDemo: true,
      demoToast: "✓ 已框选放大下半组 {C | D} · 单击即选 / 长按退回",
      onEnter: () => {
        if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
          state.vocabUI[state.subject].mode = "quiz";
          if (typeof resetChoiceKeySession === "function") resetChoiceKeySession();
          renderCurrentSubject();
        }
      },
      runLive: (src) => {
        if (typeof choiceFocusRange !== "undefined") {
          const qKey = "v:" + state.subject + ":" + (queue[0]?.uid || queue[0]?.w || "");
          choiceFocusRange = { qKey, start: 2, end: Math.max(4, quizOptions.length) };
          choiceFocusStack = [{ start: 0, end: Math.max(4, quizOptions.length) }];
          playSfx("flip");
          haptic("flip", src || "touch");
          renderCurrentSubject();
        }
      },
      onLeave: () => {
        if (typeof resetChoiceKeySession === "function") resetChoiceKeySession();
        if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
          state.vocabUI[state.subject].mode = "card";
          renderCurrentSubject();
        }
      },
      holdMs: 2200,
    },
    {
      selector: "#mobBtnSettings",
      accent: "#FB923C",
      pad: 6,
      radius: 12,
      ico: "⚙️",
      title: "设置中心 · 沉浸与动效定制",
      desc: "可设沉浸暗玻、独立双震动、整卡/文字滑切、停留与滑速滑块、低配机防卡顿动效开关及多端同步。",
      actionTip: "👉 轻点「设置」，预览个性化面板",
      actions: ["click_target"],
      preview: {
        banner: "✨ 设置中心：沉浸 · 震动 · 动效 · 同步",
        durationMs: 2600,
        open: () => { if (typeof openSettings === "function") openSettings(); },
        close: () => { if (typeof closeSettings === "function") closeSettings(); },
      },
    },
  ];
}

function hasAnyStudyHistory() {
  try {
    for (const k of Object.keys(state.vocabProg || {})) {
      const p = state.vocabProg[k];
      if (p && (Object.keys(p.mastered || {}).length > 0 || Object.keys(p.wrong || {}).length > 0)) return true;
    }
    for (const k of Object.keys(state.quizProg || {})) {
      const q = state.quizProg[k];
      if (q && (Object.keys(q.done || {}).length > 0 || Object.keys(q.wrong || {}).length > 0)) return true;
    }
  } catch (e) {}
  return false;
}

function openModeWelcomeScreen(chainOnboarding = false) {
  mwChainOnboarding = !!chainOnboarding;
  mwSelectedMode = (state.defaultScheduleMode === "strict") ? "strict" : "free";
  selectWelcomeMode(mwSelectedMode, true);
  const ov = document.getElementById("modeWelcomeOverlay");
  if (ov) {
    ov.classList.add("open");
    ov.setAttribute("aria-hidden", "false");
  }
}

function selectWelcomeMode(mode, silent = false) {
  mwSelectedMode = mode === "strict" ? "strict" : "free";
  const cFree = document.getElementById("mwCardFree");
  const cStrict = document.getElementById("mwCardStrict");
  if (cFree) cFree.classList.toggle("selected", mwSelectedMode === "free");
  if (cStrict) cStrict.classList.toggle("selected", mwSelectedMode === "strict");
  if (!silent && typeof playSfx === "function") playSfx("flip");
}

function confirmWelcomeMode() {
  state.defaultScheduleMode = mwSelectedMode;
  try { localStorage.setItem(MODE_CHOSEN_KEY, mwSelectedMode); } catch (e) {}
  // Apply chosen default mode to any untouched schedules
  for (const map of [state.vocabProg, state.quizProg]) {
    if (!map) continue;
    for (const p of Object.values(map)) {
      if (p?.schedule && !p.schedule.updatedAt) {
        p.schedule.mode = mwSelectedMode;
        if (p.plan) p.plan.forecast = null;
      }
    }
  }
  if (typeof saveState === "function") saveState();
  const ov = document.getElementById("modeWelcomeOverlay");
  const chainOb = mwChainOnboarding;
  mwChainOnboarding = false;
  if (typeof playSfx === "function") playSfx("flip");
  if (typeof renderCurrentSubject === "function") renderCurrentSubject();
  if (ov) {
    ov.classList.add("closing");
    setTimeout(() => {
      ov.classList.remove("open", "closing");
      ov.setAttribute("aria-hidden", "true");
      if (chainOb) {
        startOnboardingGuide(false);
      } else if (typeof showKeyToast === "function") {
        showKeyToast(`默认模式已设为：${mwSelectedMode === "strict" ? "严格顺延打卡模式" : "自由记忆模式"}`, "ok");
      }
    }, 240);
  } else if (chainOb) {
    startOnboardingGuide(false);
  }
}

function needsFirstLaunchFlow() {
  try {
    if (localStorage.getItem(ONBOARDING_KEY) === "1" || state.onboardingDone || hasAnyStudyHistory()) {
      if (!state.onboardingDone) { state.onboardingDone = true; }
      return false;
    }
  } catch (e) {}
  return true;
}

function maybeStartFirstLaunchOnboarding(instant = false) {
  if (!needsFirstLaunchFlow()) return false;
  const hasMode = !!(state.defaultScheduleMode || localStorage.getItem(MODE_CHOSEN_KEY));
  if (!hasMode) {
    if (instant) openModeWelcomeScreen(true);
    else setTimeout(() => openModeWelcomeScreen(true), 60);
  } else {
    if (instant) startOnboardingGuide(false);
    else setTimeout(() => startOnboardingGuide(false), 60);
  }
  return true;
}

function setSvgMaskHole(x, y, w, h, r) {
  const hole = document.getElementById("obMaskHole");
  if (!hole) return;
  hole.setAttribute("x", x.toFixed(1));
  hole.setAttribute("y", y.toFixed(1));
  hole.setAttribute("width", Math.max(0, w).toFixed(1));
  hole.setAttribute("height", Math.max(0, h).toFixed(1));
  hole.setAttribute("rx", Math.max(0, r).toFixed(1));
  hole.setAttribute("ry", Math.max(0, r).toFixed(1));
}

function animateSvgMaskHole(target, instant) {
  cancelAnimationFrame(obMaskAnimRaf);
  const noAnim = instant || !obMaskHasInit
    || document.body.classList.contains("no-all-anim")
    || document.body.classList.contains("no-micro-anim");
  if (noAnim) {
    obMaskCur = { x: target.x, y: target.y, w: target.w, h: target.h, r: target.r };
    obMaskHasInit = true;
    setSvgMaskHole(target.x, target.y, target.w, target.h, target.r);
    return;
  }
  const from = Object.assign({}, obMaskCur);
  const t0 = performance.now();
  const dur = 400;
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3.2);
    obMaskCur = {
      x: from.x + (target.x - from.x) * e,
      y: from.y + (target.y - from.y) * e,
      w: from.w + (target.w - from.w) * e,
      h: from.h + (target.h - from.h) * e,
      r: from.r + (target.r - from.r) * e,
    };
    setSvgMaskHole(obMaskCur.x, obMaskCur.y, obMaskCur.w, obMaskCur.h, obMaskCur.r);
    if (p < 1) obMaskAnimRaf = requestAnimationFrame(tick);
  };
  obMaskAnimRaf = requestAnimationFrame(tick);
}

function hideOnboardingPreviewBanner() {
  clearTimeout(obPreviewTimer);
  obPreviewTimer = null;
  const b = document.getElementById("obPreviewBanner");
  if (b) b.classList.remove("show");
  obPreviewing = false;
  if (typeof obPreviewCleanup === "function") {
    const fn = obPreviewCleanup;
    obPreviewCleanup = null;
    try { fn(); } catch (e) {}
  }
  const ov = document.getElementById("onboardingOverlay");
  if (ov) ov.classList.remove("preview-paused");
}

function finishOnboardingPreviewNow() {
  if (!obPreviewing) return;
  hideOnboardingPreviewBanner();
  if (obActive) nextOnboardingStep();
}

let obIsReplayRun = false;

async function startOnboardingGuide(isReplay = false) {
  obIsReplayRun = !!isReplay;
  closeSettings();
  if (typeof exitDesktopZen === "function") exitDesktopZen();
  if (!isVocabSubject()) {
    await switchSubject("cet6_merged_full", true, true);
  } else if (state.vocabUI[state.subject] && state.vocabUI[state.subject].mode !== "card") {
    state.vocabUI[state.subject].mode = "card";
    renderCurrentSubject();
  }
  obActive = true;
  obStepIdx = 0;
  obActionPassed = false;
  obPreviewing = false;
  obMaskHasInit = false;
  clearTimeout(obAutoNextTimer);
  hideOnboardingPreviewBanner();

  const ov = document.getElementById("onboardingOverlay");
  const spot = document.getElementById("obSpotlight");
  const pop = document.getElementById("onboardingCard");
  if (spot) spot.classList.add("no-anim");
  if (pop) pop.classList.add("no-anim");
  if (pop) pop.classList.remove("hide-for-demo");
  if (ov) {
    ov.classList.add("open");
    ov.classList.remove("preview-paused");
    ov.setAttribute("aria-hidden", "false");
  }
  renderOnboardingStep(true);
  setTimeout(() => {
    if (spot) spot.classList.remove("no-anim");
    if (pop) pop.classList.remove("no-anim");
  }, 60);
}

function finishOnboardingGuide() {
  const steps = getOnboardingSteps();
  if (steps[obStepIdx] && typeof steps[obStepIdx].onLeave === "function") {
    try { steps[obStepIdx].onLeave(); } catch (e) {}
  }
  hideOnboardingPreviewBanner();
  cancelAnimationFrame(obMaskAnimRaf);
  obActive = false;
  obCurrentTargetEl = null;
  clearTimeout(obAutoNextTimer);
  const ov = document.getElementById("onboardingOverlay");
  const spot = document.getElementById("obSpotlight");
  const pop = document.getElementById("onboardingCard");
  if (spot) spot.classList.remove("pulse", "success");
  if (pop) pop.classList.remove("hide-for-demo");
  if (ov) {
    ov.classList.remove("open", "preview-paused");
    ov.setAttribute("aria-hidden", "true");
  }
  try { localStorage.setItem(ONBOARDING_KEY, "1"); } catch (e) {}
  state.onboardingDone = true;
  saveState();
  if (typeof SERVER_MODE !== "undefined" && SERVER_MODE) {
    try {
      const payload = (typeof buildSyncStatePayload === "function") ? buildSyncStatePayload() : state;
      fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => {});
    } catch (e) {}
  }
  playSfx("flip");
  if (!obIsReplayRun && typeof openWelcomeBriefAfterOnboarding === "function") {
    openWelcomeBriefAfterOnboarding();
  } else {
    showKeyToast("交互引导完成，开始高效冲刺吧！", "ok");
  }
}

function nextOnboardingStep() {
  clearTimeout(obAutoNextTimer);
  hideOnboardingPreviewBanner();
  const steps = getOnboardingSteps();
  if (steps[obStepIdx] && typeof steps[obStepIdx].onLeave === "function") {
    try { steps[obStepIdx].onLeave(); } catch (e) {}
  }
  if (obStepIdx >= steps.length - 1) {
    finishOnboardingGuide();
    return;
  }
  obStepIdx++;
  obActionPassed = false;
  if (steps[obStepIdx] && typeof steps[obStepIdx].onEnter === "function") {
    try { steps[obStepIdx].onEnter(); } catch (e) {}
  }
  const pop = document.getElementById("onboardingCard");
  if (pop) pop.classList.remove("hide-for-demo");
  playSfx("flip");
  renderOnboardingStep();
}

function prevOnboardingStep() {
  clearTimeout(obAutoNextTimer);
  hideOnboardingPreviewBanner();
  const steps = getOnboardingSteps();
  if (steps[obStepIdx] && typeof steps[obStepIdx].onLeave === "function") {
    try { steps[obStepIdx].onLeave(); } catch (e) {}
  }
  if (obStepIdx > 0) {
    obStepIdx--;
    obActionPassed = false;
    if (steps[obStepIdx] && typeof steps[obStepIdx].onEnter === "function") {
      try { steps[obStepIdx].onEnter(); } catch (e) {}
    }
    const pop = document.getElementById("onboardingCard");
    if (pop) pop.classList.remove("hide-for-demo");
    playSfx("flip");
    renderOnboardingStep();
  }
}

function positionSpotlightAndPopover(step, instant = false) {
  const spot = document.getElementById("obSpotlight");
  const pop = document.getElementById("onboardingCard");
  const sTop = document.getElementById("obShieldTop");
  const sBot = document.getElementById("obShieldBottom");
  const sLeft = document.getElementById("obShieldLeft");
  const sRight = document.getElementById("obShieldRight");
  if (!spot || !pop) return;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const accent = step.accent || "#22C55E";
  spot.style.setProperty("--ob-accent", accent);
  pop.style.setProperty("--ob-accent", accent);

  const activeSel = (obActionPassed && step.afterSelector) ? step.afterSelector : step.selector;
  const el = activeSel ? document.querySelector(activeSel) : null;
  if (el && !obActionPassed) {
    const b=el.getBoundingClientRect();
    if (b.height && (b.bottom>vh-4 || b.top<4)) el.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  obCurrentTargetEl = el;

  let rect = null;
  if (el) {
    let r = el.getBoundingClientRect();
    if (el.id === "vocabCardEl" && el.classList.contains("ppt-slide-active")) {
      const stEl = document.getElementById("stage");
      if (stEl) {
        const sr = stEl.getBoundingClientRect();
        r = { top: r.top, left: sr.left, width: sr.width, height: r.height };
      }
    }
    if (r.width > 4 && r.height > 4) {
      const pad = step.pad ?? 6;
      const top = Math.max(4, r.top - pad);
      const left = Math.max(4, r.left - pad);
      const width = Math.min(vw - left - 4, r.width + pad * 2);
      const height = Math.min(vh - top - 4, r.height + pad * 2);
      rect = { top, left, width, height, right: left + width, bottom: top + height };
    }
  }

  if (rect) {
    const rad = (obActionPassed && step.afterRadius != null) ? step.afterRadius : (step.radius ?? 16);
    spot.style.display = "block";
    spot.style.top = rect.top + "px";
    spot.style.left = rect.left + "px";
    spot.style.width = rect.width + "px";
    spot.style.height = rect.height + "px";
    spot.style.borderRadius = rad + "px";
    spot.classList.toggle("pulse", !obActionPassed);
    spot.classList.toggle("success", obActionPassed);

    // Seamless single-layer SVG hole mask (zero 1px seams across high-DPI scaling!)
    animateSvgMaskHole({ x: rect.left, y: rect.top, w: rect.width, h: rect.height, r: rad }, instant);

    // 4 transparent click-shields around cutout
    if (sTop) Object.assign(sTop.style, { display: "block", top: "0px", left: "0px", width: vw + "px", height: Math.max(0, Math.round(rect.top)) + "px" });
    if (sBot) Object.assign(sBot.style, { display: "block", top: Math.round(rect.bottom) + "px", left: "0px", width: vw + "px", height: Math.max(0, Math.round(vh - rect.bottom)) + "px" });
    if (sLeft) Object.assign(sLeft.style, { display: "block", top: Math.round(rect.top) + "px", left: "0px", width: Math.max(0, Math.round(rect.left)) + "px", height: Math.max(0, Math.round(rect.bottom) - Math.round(rect.top)) + "px" });
    if (sRight) Object.assign(sRight.style, { display: "block", top: Math.round(rect.top) + "px", left: Math.round(rect.right) + "px", width: Math.max(0, Math.round(vw - rect.right)) + "px", height: Math.max(0, Math.round(rect.bottom) - Math.round(rect.top)) + "px" });

    // On Mobile, hide popover cleanly during live card demos (or whenever it would cover the highlighted element!)
    const shouldHideForDemo = !!(obActionPassed && step.hidePopOnDemo && vw < 960);
    pop.classList.toggle("hide-for-demo", shouldHideForDemo);
    if (shouldHideForDemo) return;

    const popW = pop.offsetWidth || Math.min(340, vw - 28);
    const popH = pop.offsetHeight || 185;
    const gap = 12;
    let pTop = 0, pLeft = 0;

    if (vw >= 960) {
      if (vw - rect.right >= popW + gap + 14) {
        pLeft = rect.right + gap;
        pTop = rect.top + (rect.height - popH) / 2;
      } else if (rect.left >= popW + gap + 14) {
        pLeft = rect.left - popW - gap;
        pTop = rect.top + (rect.height - popH) / 2;
      } else if (rect.top >= popH + gap + 14) {
        pTop = rect.top - popH - gap;
        pLeft = rect.left + (rect.width - popW) / 2;
      } else {
        pTop = rect.bottom + gap;
        pLeft = rect.left + (rect.width - popW) / 2;
      }
    } else {
      // Mobile: pick whichever side (below or above) has MORE free space so popover NEVER covers the highlighted card!
      const spaceAbove = rect.top - 12;
      const spaceBelow = vh - rect.bottom - 12;
      if (spaceBelow >= popH + gap) {
        pTop = rect.bottom + gap;
      } else if (spaceAbove >= popH + gap) {
        pTop = rect.top - popH - gap;
      } else if (spaceBelow >= spaceAbove) {
        pTop = Math.min(vh - popH - 12, rect.bottom + 8);
      } else {
        pTop = Math.max(12, rect.top - popH - 8);
      }
      pLeft = (vw - popW) / 2;
    }

    pTop = Math.max(12, Math.min(vh - popH - 12, pTop));
    pLeft = Math.max(12, Math.min(vw - popW - 12, pLeft));
    pop.style.top = Math.round(pTop) + "px";
    pop.style.left = Math.round(pLeft) + "px";
  } else {
    pop.classList.remove("hide-for-demo");
    spot.style.display = "none";
    animateSvgMaskHole({ x: vw / 2, y: vh / 2, w: 0, h: 0, r: 0 }, true);
    if (sTop) Object.assign(sTop.style, { display: "block", top: "0px", left: "0px", width: vw + "px", height: vh + "px" });
    [sBot, sLeft, sRight].forEach(s => { if (s) s.style.display = "none"; });
    const popW = pop.offsetWidth || 340;
    const popH = pop.offsetHeight || 200;
    pop.style.top = Math.max(16, (vh - popH) / 2) + "px";
    pop.style.left = Math.max(14, (vw - popW) / 2) + "px";
  }
}

function renderOnboardingStep(instant = false) {
  const pop = document.getElementById("onboardingCard");
  if (!pop) return;
  const steps = getOnboardingSteps();
  const s = steps[obStepIdx];
  const isLast = obStepIdx === steps.length - 1;
  const hasAction = Array.isArray(s.actions) && s.actions.length > 0;

  const dotsHtml = steps.map((_, i) =>
    `<span class="ob-dot ${i === obStepIdx ? 'active' : (i < obStepIdx ? 'done' : '')}"></span>`
  ).join("");

  const actionHtml = s.actionTip ? `
    <div class="ob-action-pill ${obActionPassed ? 'passed' : ''}">
      <span>${esc(obActionPassed ? (s.passText || "✓ 操作成功！") : s.actionTip)}</span>
    </div>` : "";

  pop.innerHTML = `
    <div class="ob-step-row">
      <div class="ob-dots">${dotsHtml}</div>
      <button class="ob-skip" onclick="finishOnboardingGuide()">跳过 (${obStepIdx + 1}/${steps.length})</button>
    </div>
    <div class="ob-title-row">
      <div class="ob-ico-sm">${s.ico}</div>
      <h3 class="ob-title">${esc(s.title)}</h3>
    </div>
    <p class="ob-desc">${esc(s.desc)}</p>
    ${actionHtml}
    <div class="ob-foot">
      <button class="pill-btn" style="padding:6px 12px;font-size:12px;visibility:${obStepIdx > 0 ? 'visible' : 'hidden'}" onclick="prevOnboardingStep()">上一步</button>
      <button class="primary-btn" style="margin:0;padding:7px 16px;font-size:12.5px" onclick="nextOnboardingStep()">
        ${isLast ? "立即开始刷词 ✓" : (hasAction && !obActionPassed ? "先跳过此步 →" : "下一步 →")}
      </button>
    </div>`;

  if (instant) {
    positionSpotlightAndPopover(s, true);
  } else {
    requestAnimationFrame(() => positionSpotlightAndPopover(s, false));
  }
}

function completeCurrentOnboardingAction(source = "touch") {
  if (!obActive || obActionPassed || obPreviewing) return;
  const steps = getOnboardingSteps();
  const cur = steps[obStepIdx];
  if (!cur) return;
  obActionPassed = true;

  // Live Preview Modal / View Step (Word List, Official Download Center, Sync Center, Settings):
  if (cur.preview) {
    obPreviewing = true;
    playSfx("flip");
    haptic("flip", source);
    const ov = document.getElementById("onboardingOverlay");
    const ban = document.getElementById("obPreviewBanner");
    const txt = document.getElementById("obPreviewText");
    if (ov) ov.classList.add("preview-paused");
    if (txt) txt.textContent = cur.preview.banner || "✨ 功能实景预览中";
    if (ban) ban.classList.add("show");
    obPreviewCleanup = cur.preview.close || null;
    try { cur.preview.open && cur.preview.open(); } catch (e) {}
    clearTimeout(obPreviewTimer);
    obPreviewTimer = setTimeout(() => {
      if (obActive && obPreviewing) finishOnboardingPreviewNow();
    }, cur.preview.durationMs || 2600);
    return;
  }

  // Real Live Action Step (Card Flip, Known rating with SFX/haptic/PPT-slide, History Back):
  if (typeof cur.runLive === "function") {
    try { cur.runLive(source); } catch (e) {}
  } else {
    playSfx((cur && cur.sfx) || "ok");
    haptic("ok", source);
  }
  if (cur.hidePopOnDemo && window.innerWidth < 960) {
    const pop = document.getElementById("onboardingCard");
    if (pop) pop.classList.add("hide-for-demo");
    if (cur.demoToast) showKeyToast(cur.demoToast, "ok");
  }
  renderOnboardingStep();
  clearTimeout(obAutoNextTimer);
  obAutoNextTimer = setTimeout(() => {
    if (obActive) nextOnboardingStep();
  }, cur.holdMs || 1400);
}

// Intercept clicks inside the highlighted spotlight cutout
document.addEventListener("click", e => {
  if (!obActive || obPreviewing) return;
  const pop = document.getElementById("onboardingCard");
  if (pop && pop.contains(e.target)) return;
  const steps = getOnboardingSteps();
  const cur = steps[obStepIdx];
  if (obCurrentTargetEl && obCurrentTargetEl.contains(e.target)) {
    e.preventDefault();
    e.stopPropagation();
    if (cur && cur.actions && cur.actions.includes("click_target")) {
      completeCurrentOnboardingAction("touch");
    } else {
      nextOnboardingStep();
    }
  }
}, true);

window.addEventListener("resize", () => {
  if (!obActive || obPreviewing) return;
  requestAnimationFrame(()=>{
    if (!obActive || obPreviewing) return;
    if (!obActionPassed) renderOnboardingStep(true);
    else positionSpotlightAndPopover(getOnboardingSteps()[obStepIdx],true);
  });
}, { passive: true });

window.handleOnboardingAction = function (kind, count) {
  if (!obActive) return false;
  if (obPreviewing) {
    if (kind === "key_enter") { finishOnboardingPreviewNow(); return true; }
    return true;
  }
  const steps = getOnboardingSteps();
  const cur = steps[obStepIdx];
  if (!cur) return true;
  const c = Number(count) || 1;
  let matched = false;
  if (cur.actions) {
    if (cur.actions.includes(kind)) matched = true;
    else if (kind === "vol_up" && cur.actions.includes("vol_up_" + Math.min(3, c))) matched = true;
    else if (kind === "vol_down" && cur.actions.includes("vol_down_" + Math.min(3, c))) matched = true;
  }
  if (matched) {
    const src = (kind === "vol_up" || kind === "vol_down") ? "vol" : "touch";
    completeCurrentOnboardingAction(src);
    return true;
  }
  if (kind === "key_enter") {
    nextOnboardingStep();
    return true;
  }
  return true;
};
