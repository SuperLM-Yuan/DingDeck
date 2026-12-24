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
let obDemoHiding = false;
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

function isTabletOnboarding() {
  const minDim = Math.min(window.innerWidth, window.innerHeight);
  const maxDim = Math.max(window.innerWidth, window.innerHeight);
  if (ANDROID_MODE && minDim >= 560 && maxDim >= 720) return true;
  if (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches && minDim >= 600) return true;
  return false;
}

let obPrevSubjForProcess = "";
let obWallPollTimer = null;

function formatObRichInline(raw) {
  const safe = esc(String(raw || ""));
  return safe
    .replace(/\[([^\]\n:]+?)(?::([rgbop]))?\]/g, (_, lbl, clr) =>
      `<kbd class="ob-key${clr ? " " + clr : ""}">${lbl}</kbd>`)
    .replace(/\{([rgbop]):([^\}\n]+?)\}/g, (_, clr, txt) =>
      `<strong class="ob-hl ${clr}">${txt}</strong>`);
}

function formatObRich(raw) {
  return String(raw || "").split("\n")
    .map(ln => `<span class="ob-line">${formatObRichInline(ln)}</span>`)
    .join("");
}

function showObReactBubble(bubble, rect) {
  const el = document.getElementById("obReactBubble");
  if (!el || !bubble) return;
  const stepKey = String(obStepIdx);
  const alreadyShown = el.classList.contains("show") && el.dataset.obStep === stepKey;
  if (alreadyShown) return;
  el.dataset.obStep = stepKey;
  el.innerHTML = `<span class="ob-react-main">${esc(bubble.main || "✓ 操作成功！")}</span>` +
    (bubble.sub ? `<span class="ob-react-sub">${esc(bubble.sub)}</span>` : "");
  const vw = window.innerWidth, vh = window.innerHeight;
  const cx = rect ? Math.max(120, Math.min(vw - 120, rect.left + rect.width / 2)) : vw / 2;
  let top = rect ? rect.bottom + 14 : vh * 0.65;
  if (rect && vh - rect.bottom < 78) {
    top = Math.max(14, rect.top - 72);
  }
  top = Math.max(14, Math.min(vh - 72, top));
  el.style.left = Math.round(cx) + "px";
  el.style.top = Math.round(top) + "px";
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
}

function hideObReactBubble() {
  const el = document.getElementById("obReactBubble");
  if (el) {
    el.classList.remove("show");
    delete el.dataset.obStep;
  }
}

function buildProcessInkStep() {
  const isTab = isTabletOnboarding();
  return {
    id: "process_ink",
    selector: ".solution-panel",
    asyncTarget: true,
    accent: "#14B8A6",
    pad: 6,
    radius: 14,
    ico: isTab ? "✍️" : "🎙️",
    title: isTab ? "手写草稿 / 语音写思路 · 选答涨 XP" : "写下或语音输入思路 · 选答自动涨 XP",
    desc: isTab
      ? "做理科/专业课时，平板提笔即开 {b:手写草稿纸}，也可在此 {g:打字或语音输入} 思路。\n选完选项自动识别知识点 {r:+5 XP}（答错也计分），往回翻随时可改！"
      : "做理科/专业课时，可在此 {b:打字} 或直接 {g:语音输入} 推导思路（右上角也支持 [✎ 手写:b]）。\n选完选项自动识别知识点 {r:+5 XP}（答错也计分），往回翻随时可改！",
    actions: [],
    onEnter: () => {
      obPrevSubjForProcess = state.subject || "cet6_merged_full";
      const openPanelAndPos = () => {
        if (!obActive) return;
        const steps = getOnboardingSteps();
        if (steps[obStepIdx]?.id !== "process_ink") return;
        const det = document.querySelector("#stage .solution-panel");
        if (det) {
          det.open = true;
          if (typeof solutionDraft !== "undefined" && solutionDraft) solutionDraft.open = true;
        }
        requestAnimationFrame(() => {
          if (!obActive) return;
          const curSteps = getOnboardingSteps();
          if (curSteps[obStepIdx]?.id !== "process_ink") return;
          positionSpotlightAndPopover(curSteps[obStepIdx], false);
        });
      };
      if (typeof switchSubject === "function") {
        Promise.resolve(switchSubject("math1", true, true)).then(() => {
          if (!obActive) return;
          if (state.quizUI?.math1 && state.quizUI.math1.view !== "plan") {
            state.quizUI.math1.view = "plan";
            if (typeof rebuildCurrentQueue === "function") rebuildCurrentQueue(false);
          } else if (typeof queue !== "undefined" && !queue.length && typeof rebuildCurrentQueue === "function") {
            rebuildCurrentQueue(true);
          }
          openPanelAndPos();
        });
      } else {
        openPanelAndPos();
      }
    },
    onLeave: () => {
      if (typeof closeHandwriting === "function" && document.body.classList.contains("ink-work")) {
        closeHandwriting();
      }
      if (typeof solutionDraft !== "undefined" && solutionDraft) solutionDraft.open = false;
      if (obPrevSubjForProcess && state.subject !== obPrevSubjForProcess && typeof switchSubject === "function") {
        switchSubject(obPrevSubjForProcess, true, true);
      }
    },
  };
}

function ensureObSettingsOpen(scrollSel) {
  const modal = document.getElementById("settingsModal");
  if (modal && !modal.classList.contains("open")) {
    if (typeof openSettings === "function") openSettings();
    else modal.classList.add("open");
  }
  if (scrollSel) {
    const el = document.querySelector(scrollSel);
    if (el) {
      try { el.scrollIntoView({ block: "center", behavior: "instant" }); } catch (e) {}
    }
  }
}

function closeObSettingsIfOpen() {
  const modal = document.getElementById("settingsModal");
  if (modal && modal.classList.contains("open")) {
    if (typeof closeSettings === "function") closeSettings();
    else modal.classList.remove("open");
  }
}

function openObAchievementWallRanks() {
  closeObSettingsIfOpen();
  clearInterval(obWallPollTimer);
  obWallPollTimer = null;
  document.body.classList.add("ob-records-active");
  if (typeof openRecords === "function") openRecords();
  if (typeof records !== "undefined" && records) {
    records.sid = "math1";
    records.wall = true;
    records.limit = 24;
    records.focus = -1;
    records.search = "";
    if (typeof renderRecords === "function") renderRecords();
  } else if (typeof changeRecords === "function") {
    changeRecords("wall", true);
  }
  let tries = 0;
  obWallPollTimer = setInterval(() => {
    tries++;
    if (!obActive) {
      clearInterval(obWallPollTimer);
      obWallPollTimer = null;
      return;
    }
    const strip = document.querySelector("#recordsModal .rank-strip");
    if (strip && strip.getBoundingClientRect().height > 20) {
      clearInterval(obWallPollTimer);
      obWallPollTimer = null;
      const rc = document.getElementById("recordsContent");
      if (rc) rc.scrollTop = 0;
      const repositionRanks = () => {
        if (!obActive) return;
        const steps = getOnboardingSteps();
        if (steps[obStepIdx]?.id !== "wall_ranks") return;
        positionSpotlightAndPopover(steps[obStepIdx], false);
      };
      setTimeout(repositionRanks, 60);
      setTimeout(repositionRanks, 200);
    } else if (tries >= 30) {
      clearInterval(obWallPollTimer);
      obWallPollTimer = null;
    }
  }, 55);
}

function openObAchievementWallCurve() {
  closeObSettingsIfOpen();
  clearInterval(obWallPollTimer);
  obWallPollTimer = null;
  document.body.classList.add("ob-records-active");
  const modal = document.getElementById("recordsModal");
  if (!modal || !modal.classList.contains("open")) {
    if (typeof openRecords === "function") openRecords();
  }
  if (typeof records !== "undefined" && records && (!records.wall || records.sid !== "math1")) {
    records.sid = "math1";
    records.wall = true;
    records.limit = 24;
    records.focus = -1;
    records.search = "";
    if (typeof renderRecords === "function") renderRecords();
  }
  let tries = 0;
  obWallPollTimer = setInterval(() => {
    tries++;
    if (!obActive) {
      clearInterval(obWallPollTimer);
      obWallPollTimer = null;
      return;
    }
    const items = (typeof records !== "undefined" && records?.visible) ? records.visible : [];
    const grid = document.getElementById("wallGrid");
    if (items.length > 0 && grid && grid.querySelector(".wall-item")) {
      clearInterval(obWallPollTimer);
      obWallPollTimer = null;
      let idx = items.findIndex(x => x.title === "泰勒展开");
      if (idx < 0) idx = items.findIndex(x => x.concept && typeof conceptDemoHtml === "function" && conceptDemoHtml(x));
      if (idx < 0) idx = 0;
      if (typeof toggleWallItem === "function" && records.focus !== idx) {
        toggleWallItem(idx);
      }
      // Wait for alignWallDemo (380ms) to settle completely, then glide spotlight & popover ONCE (zero drift/bounce!)
      setTimeout(() => {
        if (!obActive) return;
        const steps = getOnboardingSteps();
        if (steps[obStepIdx]?.id !== "wall_curve") return;
        positionSpotlightAndPopover(steps[obStepIdx], false);
      }, 430);
    } else if (tries >= 30) {
      clearInterval(obWallPollTimer);
      obWallPollTimer = null;
    }
  }, 60);
}

function closeObRecordsIfOpen() {
  clearInterval(obWallPollTimer);
  obWallPollTimer = null;
  document.body.classList.remove("ob-records-active");
  const modal = document.getElementById("recordsModal");
  if (modal && modal.classList.contains("open")) {
    if (typeof closeRecords === "function") closeRecords();
    else modal.classList.remove("open");
  }
}

function getOnboardingSteps() {
  const steps = buildGuideSteps();
  const storeIdx = steps.findIndex(s => s.id === "store");
  if (storeIdx >= 0) steps.splice(storeIdx, 0, buildProcessInkStep());
  if (!matchMedia('(min-width:960px)').matches) return steps;
  // A landscape Android tablet has physical volume keys and desktop controls.
  if (ANDROID_MODE) {
    const byId = Object.fromEntries(steps.map(s => [s.id, s]));
    if (byId.mix) Object.assign(byId.mix, { selector: '#deskTopRight .mix-pair' });
    if (byId.reading) Object.assign(byId.reading, { selector: '#deskTopRight button[data-mode="reading"]' });
    if (byId.history) Object.assign(byId.history, {
      selector: innerWidth >= 1160 ? '#deskHistoryCard' : '#vocabCardEl',
      actionTip: '👉 双击 [音量上键:b] 或轻点高亮区回看上一词',
    });
    if (byId.wall_ranks) Object.assign(byId.wall_ranks, { selector: '#deskSidebar .sb-logo' });
    if (byId.wall_curve) Object.assign(byId.wall_curve, { selector: '#recordsModal .wall-item.expanded' });
    if (byId.store) Object.assign(byId.store, {
      selector: '.sb-section-row',
      title: '全科题库 · 下载中心与导入',
      desc: '内置四六级、考研全量词库与数一/自控/政治。\n[下载中心:b] 拓展词库，[+ 导入:g] 支持试卷与 {r:扫描教材制卡}！',
      actionTip: '👉 点击高亮区，预览下载中心',
    });
    if (byId.set_entry) Object.assign(byId.set_entry, { selector: '#deskBtnSettings' });
  } else if (innerWidth < 1160) {
    const hist = steps.find(s => s.id === "history");
    if (hist) {
      hist.selector = '#vocabCardEl';
      hist.actionTip = '👉 按键盘 [A:b] 键回看上一词';
    }
  }
  return steps;
}

function buildGuideSteps() {
  if (isDesktopOnboarding()) {
    return [
      {
        id: "hint",
        selector: "#vocabCardEl",
        autoAdvance: true,
        accent: "#38BDF8",
        pad: 6,
        radius: 24,
        ico: "🃏",
        title: "两阶渐进提示 & 静默巩固",
        desc: "按 [S:b] / [空格:b] 或轻点词卡：先看 {b:真题语境提示}，再按展开完整释义。\n看过提示仍选秒懂？后台自动 {r:静默巩固}，考场不翻车！",
        actionTip: "👉 点击词卡，或按 [S:b] / [空格:b] 查看提示",
        reactBubble: { main: "💡 已展开语境提示！", sub: "再按可看完整释义 · 后台静默防遗忘" },
        actions: ["click_target", "key_space"],
        runLive: () => {
          if (typeof cardMode !== "undefined") {
            cardMode = "hint";
            playSfx("flip");
            renderCurrentSubject();
          }
        },
        onLeave: () => {
          if (typeof cardMode !== "undefined") {
            cardMode = "hidden";
            if (typeof cardMaxRevealStage !== "undefined") cardMaxRevealStage = 0;
            renderCurrentSubject();
          }
        },
        holdMs: 1850,
      },
      {
        id: "rate",
        selector: ".btn-ok",
        autoAdvance: true,
        accent: "#22C55E",
        pad: 6,
        radius: 17,
        ico: "🎮",
        title: "三键盲刷 & 专注模式",
        desc: "[Q:r] {r:不认识}　[W:o] {o:模糊}　[E:g] {g:秒懂}\n开刷自动隐藏侧栏进入 {b:专注模式}，按 [Esc:b] 随时展开。",
        actionTip: "👉 按 [E:g] 键或点击 [秒懂:g] 体验平滑切词",
        reactBubble: { main: "✨ 叮！丝滑翻入下一词", sub: "全键盘盲刷手感已就绪" },
        actions: ["click_target", "key_3"],
        afterSelector: "#vocabCardEl",
        afterRadius: 22,
        runLive: () => {
          if (typeof cardMode !== "undefined") cardMode = "hidden";
          if (typeof cardMaxRevealStage !== "undefined") cardMaxRevealStage = 0;
          if (typeof markVocabCard === "function") markVocabCard("ok", false, false, "touch");
        },
        holdMs: 1900,
      },
      {
        id: "mix",
        selector: "#deskTopRight .mix-pair",
        autoAdvance: true,
        accent: "#6366F1",
        pad: 6,
        radius: 12,
        ico: "🔀",
        title: "刷卡 · 四选一合体混合刷",
        desc: "同时点亮 {b:刷卡记忆} 与 {p:四选一} 即可合体穿插练习！\n{o:扫词表排序}（升序/降序/乱序）会同步作用于刷词队列。",
        actionTip: "👉 点击高亮区，体验双模式合体效果",
        reactBubble: { main: "🔀 已合体混合刷！", sub: "刷卡与四选一自动交替穿插" },
        actions: ["click_target"],
        runLive: () => {
          if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
            state.vocabUI[state.subject].mode = "mix";
            if (typeof activeMixUid !== "undefined") { activeMixUid = ""; mixStepSeq = 0; }
            playSfx("flip");
            renderCurrentSubject();
          }
        },
        onLeave: () => {
          if (typeof state !== "undefined" && state.vocabUI[state.subject] && state.vocabUI[state.subject].mode === "mix") {
            state.vocabUI[state.subject].mode = "card";
            renderCurrentSubject();
          }
        },
        holdMs: 1850,
      },
      {
        id: "reading",
        selector: '#deskTopRight button[data-mode="reading"]',
        afterSelector: "#stage .done-box, #stage .read-paper, #stage > div",
        afterRadius: 22,
        accent: "#0EA5E9",
        pad: 6,
        radius: 12,
        ico: "📰",
        title: "记忆曲线自适应阅读卷",
        desc: "系统按 {b:艾宾浩斯平衡窗口}，把已刷词汇自动串成 {r:真题风格阅读卷}。\n也可随时点击 {g:「直接生成阅读卷」}，立刻在语境里实战检验！",
        actionTip: "👉 点击高亮的 [阅读卷:b] 看一看",
        passText: "✓ 已打开阅读卷！可按曲线窗口或随时一键出卷",
        actions: ["click_target"],
        runLive: () => {
          if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
            state.vocabUI[state.subject].mode = "reading";
            playSfx("flip");
            renderCurrentSubject();
          }
        },
        onLeave: () => {
          if (typeof state !== "undefined" && state.vocabUI[state.subject] && state.vocabUI[state.subject].mode === "reading") {
            state.vocabUI[state.subject].mode = "card";
            renderCurrentSubject();
          }
        },
      },
      {
        id: "choice",
        selector: ".quiz-opts",
        autoAdvance: true,
        accent: "#2563EB",
        pad: 14,
        radius: 20,
        ico: "🎯",
        title: "选择题分组快选",
        desc: "选项自动分上下两组：按 [W:b] / [S:b] 先框选目标组，{g:再按一次即选}！\n选错组时只需 {r:长按退回} 上一级（设置里也可切键位直选）。",
        actionTip: "👉 按 [S:b] 键体验分组聚焦框",
        reactBubble: { main: "🎯 选中下半组啦！", sub: "再按即选 · 长按退回" },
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
        holdMs: 2050,
      },
      {
        id: "history",
        selector: "#deskHistoryCard",
        autoAdvance: true,
        accent: "#F59E0B",
        pad: 6,
        radius: 16,
        ico: "⏪",
        title: "历史回翻 & 一键回到最新",
        desc: "[A:b] {b:上翻改选}　[D:b] {b:下翻}　[G:g] {g:回到最新词}　[Z:o] {o:撤回}\n刷词足迹跨重启永久保存，随时可回看修改选项。",
        actionTip: "👉 按键盘 [A:b] 键，体验翻回上一词",
        reactBubble: { main: "⏪ 已翻回上一词！", sub: "按 G 或点下方按钮一键回到最新词" },
        actions: ["key_left"],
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
        holdMs: 1900,
      },
      {
        id: "wall_ranks",
        selector: "#deskSidebar .sb-logo",
        afterSelector: "#recordsModal .rank-strip",
        afterRadius: 14,
        inRecords: true,
        accent: "#F59E0B",
        pad: 6,
        radius: 16,
        ico: "🏆",
        title: "点左上角头像 · 六阶成就墙",
        desc: "点左上角 {o:「叮卡」头像} 随时打开战绩与成就墙：\n单词与考点按 XP 从 {p:初识 → 星耀} 六阶晋升！\n{g:文科/词遇见 +2} · {b:直答对 +3 / 错 +2} · {r:写出方法 +5}，还能看遗忘曲线与使用天数。",
        actionTip: "👉 点击左上角 [叮卡头像:o]，查看六阶成就徽章",
        passText: "✓ 已打开成就墙！初识 → 星耀六阶熟练度实时成长",
        actions: ["click_target"],
        runLive: () => {
          openObAchievementWallRanks();
          playSfx("flip");
        },
      },
      {
        id: "wall_curve",
        selector: "#recordsModal .wall-item.expanded",
        asyncTarget: true,
        inRecords: true,
        allowInteract: true,
        accent: "#3B82F6",
        pad: 6,
        radius: 16,
        ico: "📈",
        title: "成就墙 · 交互式数学动态图解",
        desc: "点开任意数理/自控考点，内置 {b:可拖动交互曲线} 与 {o:动态演示}！\n现在就可以直接拖动 {r:「展开阶数 n」} 滑块或点 [播放:b] 亲自体验～",
        actions: [],
        onEnter: () => openObAchievementWallCurve(),
        onLeave: () => closeObRecordsIfOpen(),
      },
      {
        id: "store",
        selector: ".sb-section-row",
        accent: "#0EA5E9",
        pad: 6,
        radius: 12,
        ico: "⬇️",
        title: "全科题库 · 下载中心与导入",
        desc: "内置四六级、考研全量词库及数一/自控/政治（含填空、交互图解与 {p:AI 学习路径图谱}）。\n[下载中心:b] 拓展词库，[+ 导入:g] 支持试卷与 {r:扫描教材拍照制卡}！",
        actionTip: "👉 点击高亮区，预览官方下载中心",
        actions: ["click_target"],
        preview: {
          banner: "✨ 官方下载中心：扩展词库与一词一图视觉包",
          durationMs: 2500,
          open: () => { if (typeof openAllDecksModal === "function") openAllDecksModal("store"); },
          close: () => { if (typeof closeAllDecksModal === "function") closeAllDecksModal(); },
        },
      },
      {
        id: "set_entry",
        selector: "#deskBtnSettings",
        autoAdvance: true,
        accent: "#818CF8",
        pad: 6,
        radius: 12,
        ico: "⚙️",
        title: "进入设置中心",
        desc: "点击左下角 [设置:p]，接下来带你快速了解 {p:AI 接口}、{g:分库计划} 与 {o:游戏式改键}。",
        actionTip: "👉 点击左下角 [设置:p] 打开配置面板",
        passText: "✓ 已打开设置中心，带你依次查看核心选项…",
        actions: ["click_target"],
        runLive: () => {
          ensureObSettingsOpen("#settingsModal .ai-entry");
          playSfx("flip");
        },
        holdMs: 550,
      },
      {
        id: "set_ai",
        selector: "#settingsModal .ai-entry",
        inSettings: true,
        accent: "#818CF8",
        pad: 6,
        radius: 14,
        ico: "🤖",
        title: "设置 · 绑定 AI 接口",
        desc: "填入自有 {p:API Key}（支持 {b:一键拉取模型} 与 {g:测试连接}）：\n解锁 {r:思路/笔迹自动识别}、学习路径图谱、扫描教材制卡与智能录词。",
        actions: [],
        onEnter: () => ensureObSettingsOpen("#settingsModal .ai-entry"),
      },
      {
        id: "set_plan",
        selector: "#scheduleForm",
        inSettings: true,
        accent: "#10B981",
        pad: 6,
        radius: 14,
        ico: "📅",
        title: "设置 · 分库独立计划",
        desc: "每个词库与题库都可单独设置 {g:自由记忆} 或 {o:严格顺延} 模式与每日目标。\n加入计划后，Day 卡片将按每日真实完成度 {r:红 / 黄 / 绿} 动态变色提醒！",
        actions: [],
        onEnter: () => ensureObSettingsOpen("#scheduleForm"),
      },
      {
        id: "set_keys",
        selector: "#rowDeskKeybinds",
        inSettings: true,
        accent: "#FB923C",
        pad: 6,
        radius: 14,
        ico: "⌨️",
        title: "设置 · 游戏式改键与同步",
        desc: "支持为 {b:背词} 与 {p:选择题} 分别改键（内置 [QWE:g]、[方向键:b]、[WASD:o] 预设）。\n还可微调释义停留时长、防卡顿动效开关与 {g:多端云同步}。",
        actions: [],
        onEnter: () => ensureObSettingsOpen("#rowDeskKeybinds"),
      },
    ];
  }

  // Mobile / Android rich interactive tour
  return [
    {
      id: "hint",
      selector: "#vocabCardEl",
      autoAdvance: true,
      accent: "#38BDF8",
      pad: 5,
      radius: 20,
      ico: "👆",
      title: "两阶渐进提示 & 静默巩固",
      desc: "轻点词卡或单击 [音量上键:b]：先看 {b:真题语境提示}，再按展开完整释义。\n看过提示仍选秒懂？后台自动 {r:静默巩固}！",
      actionTip: "👉 轻点词卡，或按 1 下 [音量上键:b]",
      reactBubble: { main: "💡 已展开语境提示！", sub: "点右下角可看完整释义" },
      actions: ["click_target", "vol_up_1"],
      runLive: (src) => {
        if (typeof cardMode !== "undefined") {
          cardMode = "hint";
          playSfx("flip");
          haptic("flip", src || "touch");
          renderCurrentSubject();
        }
      },
      onLeave: () => {
        if (typeof cardMode !== "undefined") {
          cardMode = "hidden";
          if (typeof cardMaxRevealStage !== "undefined") cardMaxRevealStage = 0;
          renderCurrentSubject();
        }
      },
      holdMs: 1850,
    },
    {
      id: "rate",
      selector: ".btn-ok",
      autoAdvance: true,
      accent: "#22C55E",
      pad: 6,
      radius: 16,
      ico: "🔊",
      title: "音量下键盲刷 & 专注模式",
      desc: "按 [音量下键:g] 单手盲刷：[1击:g] {g:秒懂} · [2击:o] {o:模糊} · [3击:r] {r:不认识}\n附带 {b:分级手感震动}，开刷自动进入专注模式！",
      actionTip: "👉 按 1 下 [音量下键:g] 或轻点 [秒懂:g]",
      reactBubble: { main: "✨ 叮！丝滑翻入下一词", sub: "单手盲刷手感已就绪" },
      actions: ["click_target", "vol_down_1"],
      afterSelector: "#vocabCardEl",
      afterRadius: 20,
      runLive: (src) => {
        if (typeof cardMode !== "undefined") cardMode = "hidden";
        if (typeof cardMaxRevealStage !== "undefined") cardMaxRevealStage = 0;
        if (typeof markVocabCard === "function") markVocabCard("ok", false, false, src || "touch");
      },
      holdMs: 1900,
    },
    {
      id: "mix",
      selector: "#subToolbar .mix-pair",
      autoAdvance: true,
      accent: "#6366F1",
      pad: 5,
      radius: 12,
      ico: "🔀",
      title: "刷卡 · 四选一合体混合刷",
      desc: "同时选中 {b:刷卡} 与 {p:四选一} 即可合体穿插刷词！\n{o:扫词表排序} 会同步作用于刷词队列。",
      actionTip: "👉 轻点高亮区，体验混合模式合体",
      reactBubble: { main: "🔀 已合体混合刷！", sub: "刷卡与四选一自动交替穿插" },
      actions: ["click_target"],
      runLive: (src) => {
        if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
          state.vocabUI[state.subject].mode = "mix";
          if (typeof activeMixUid !== "undefined") { activeMixUid = ""; mixStepSeq = 0; }
          playSfx("flip");
          haptic("flip", src || "touch");
          renderCurrentSubject();
        }
      },
      onLeave: () => {
        if (typeof state !== "undefined" && state.vocabUI[state.subject] && state.vocabUI[state.subject].mode === "mix") {
          state.vocabUI[state.subject].mode = "card";
          renderCurrentSubject();
        }
      },
      holdMs: 1850,
    },
    {
      id: "reading",
      selector: '#subToolbar button[data-mode="reading"]',
      afterSelector: "#stage .done-box, #stage .read-paper, #stage > div",
      afterRadius: 20,
      accent: "#0EA5E9",
      pad: 5,
      radius: 12,
      ico: "📰",
      title: "记忆曲线自适应阅读卷",
      desc: "按 {b:艾宾浩斯平衡窗口} 把已刷词汇自动串成 {r:真题阅读卷}。\n也可随时点 {g:「直接生成阅读卷」} 立刻实战！",
      actionTip: "👉 轻点高亮的 [阅读卷:b] 看一看",
      passText: "✓ 已打开阅读卷！可按曲线窗口或随时一键出卷",
      actions: ["click_target"],
      hidePopOnDemo: true,
      demoToast: "✓ 已打开记忆曲线阅读卷 · 随时可一键直接生成",
      runLive: (src) => {
        if (typeof state !== "undefined" && state.vocabUI[state.subject]) {
          state.vocabUI[state.subject].mode = "reading";
          playSfx("flip");
          haptic("flip", src || "touch");
          renderCurrentSubject();
        }
      },
      onLeave: () => {
        if (typeof state !== "undefined" && state.vocabUI[state.subject] && state.vocabUI[state.subject].mode === "reading") {
          state.vocabUI[state.subject].mode = "card";
          renderCurrentSubject();
        }
      },
    },
    {
      id: "choice",
      selector: ".quiz-opts",
      autoAdvance: true,
      accent: "#2563EB",
      pad: 12,
      radius: 20,
      ico: "🎯",
      title: "选择题音量键分组快选",
      desc: "选项自动分上下两组：单击 [音量上/下键:b] 先框选目标组，{g:再按一次即选}！\n选错组时只需 {r:长按退回} 上一级。",
      actionTip: "👉 按 1 下 [音量下键:b] 体验分组聚焦",
      reactBubble: { main: "🎯 选中下半组啦！", sub: "再按即选 · 长按退回" },
      actions: ["click_target", "vol_down_1"],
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
      holdMs: 2050,
    },
    {
      id: "history",
      selector: "#prevCardDragEl",
      autoAdvance: true,
      accent: "#F59E0B",
      pad: 5,
      radius: 16,
      ico: "⏪",
      title: "历史回翻 & 回到最新词",
      desc: "双击 [音量上键:b] 或 {b:右滑词卡} 回看上一词，三击下翻。\n回看时随时可一键 {g:「回到最新词」}！",
      actionTip: "👉 双击 [音量上键:b] 或轻点「上一词」",
      reactBubble: { main: "⏪ 已翻回上一词！", sub: "下方可一键回到最新词" },
      actions: ["click_target", "vol_up_2"],
      afterSelector: "#vocabCardEl",
      afterRadius: 20,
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
      holdMs: 1900,
    },
    {
      id: "wall_ranks",
      selector: ".header .brand-logo",
      afterSelector: "#recordsModal .rank-strip",
      afterRadius: 14,
      inRecords: true,
      accent: "#F59E0B",
      pad: 5,
      radius: 14,
      ico: "🏆",
      title: "点左上角头像 · 六阶成就墙",
      desc: "轻点左上角 {o:「叮卡」头像} 打开战绩与成就墙：\n按 XP 从 {p:初识 → 星耀} 六阶晋升（{g:文科/词遇见+2} · {b:直答+3} · {r:写方法+5}），还能看遗忘曲线与使用天数！",
      actionTip: "👉 轻点左上角 [叮卡头像:o]，查看六阶成就徽章",
      passText: "✓ 已打开成就墙！初识 → 星耀六阶熟练度实时成长",
      actions: ["click_target"],
      runLive: (src) => {
        openObAchievementWallRanks();
        playSfx("flip");
        haptic("flip", src || "touch");
      },
    },
    {
      id: "wall_curve",
      selector: "#recordsModal .wall-item.expanded .concept-demo",
      asyncTarget: true,
      inRecords: true,
      allowInteract: true,
      accent: "#3B82F6",
      pad: 6,
      radius: 14,
      ico: "📈",
      title: "成就墙 · 交互式数学动态图解",
      desc: "点开任意数理/自控考点，内置 {b:可拖动交互曲线} 与 {o:动态演示}！\n现在就能拖动 {r:「展开阶数 n」} 滑块或点 [播放:b] 体验～",
      actions: [],
      onEnter: () => openObAchievementWallCurve(),
      onLeave: () => closeObRecordsIfOpen(),
    },
    {
      id: "store",
      selector: ".all-decks-btn",
      accent: "#0EA5E9",
      pad: 6,
      radius: 14,
      ico: "⬇️",
      title: "全科题库 & 下载中心",
      desc: "左右滑底部切换全科（含填空、交互图解与 {p:学习路径图谱}）。\n点 [全部:b] 进下载中心拓展词库，或导入试卷与 {r:扫描教材制卡}！",
      actionTip: "👉 轻点 [全部:b]，预览官方下载中心",
      actions: ["click_target"],
      preview: {
        banner: "✨ 官方下载中心：扩展词库与一词一图视觉包",
        durationMs: 2500,
        open: () => { if (typeof openAllDecksModal === "function") openAllDecksModal("store"); },
        close: () => { if (typeof closeAllDecksModal === "function") closeAllDecksModal(); },
      },
    },
    {
      id: "set_entry",
      selector: "#mobBtnSettings",
      autoAdvance: true,
      accent: "#818CF8",
      pad: 5,
      radius: 12,
      ico: "⚙️",
      title: "进入设置中心",
      desc: "轻点右上角 [设置:p]，快速了解 {p:AI 接口}、{g:分库计划} 与 {o:手感定制}。",
      actionTip: "👉 轻点 [设置:p] 打开配置面板",
      passText: "✓ 已打开设置中心，带你依次查看核心选项…",
      actions: ["click_target"],
      runLive: (src) => {
        ensureObSettingsOpen("#settingsModal .ai-entry");
        playSfx("flip");
        haptic("flip", src || "touch");
      },
      holdMs: 550,
    },
    {
      id: "set_ai",
      selector: "#settingsModal .ai-entry",
      inSettings: true,
      accent: "#818CF8",
      pad: 6,
      radius: 14,
      ico: "🤖",
      title: "设置 · 绑定 AI 接口",
      desc: "填入自有 {p:API Key}（支持 {b:一键拉取模型} 与 {g:测试连接}）：\n解锁 {r:思路/笔迹自动识别}、学习路径图谱与扫描教材制卡。",
      actions: [],
      onEnter: () => ensureObSettingsOpen("#settingsModal .ai-entry"),
    },
    {
      id: "set_plan",
      selector: "#scheduleForm",
      inSettings: true,
      accent: "#10B981",
      pad: 6,
      radius: 14,
      ico: "📅",
      title: "设置 · 分库独立计划",
      desc: "每个词库与题库均可单独设置 {g:自由记忆} 或 {o:严格顺延} 模式与每日目标。\n加入计划后，Day 卡片按每日完成度 {r:红 / 黄 / 绿} 自动变色提醒！",
      actions: [],
      onEnter: () => ensureObSettingsOpen("#scheduleForm"),
    },
    {
      id: "set_tune",
      selector: "#rowChoiceKeyMode",
      inSettings: true,
      accent: "#FB923C",
      pad: 6,
      radius: 14,
      ico: "⚙️",
      title: "设置 · 选答方案与手感定制",
      desc: "可切换 {b:选择题选答方案}、独立开关 {g:触屏/音量键震动}。\n还支持调节翻页滑速、沉浸风格、防卡顿动效与 {p:多端云同步}。",
      actions: [],
      onEnter: () => ensureObSettingsOpen("#rowChoiceKeyMode"),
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

let _obMaskLastDims = "";
function syncObMaskViewport(forceRebind = false) {
  const vw = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
  const vh = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
  if (!vw || !vh) return;
  const key = vw + "x" + vh;
  const changed = forceRebind || key !== _obMaskLastDims;
  _obMaskLastDims = key;
  const svg = document.getElementById("obMaskSvg");
  if (svg) {
    svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
    svg.setAttribute("width", String(vw));
    svg.setAttribute("height", String(vh));
  }
  const mask = document.getElementById("obHoleMask");
  if (mask) {
    mask.setAttribute("x", "0");
    mask.setAttribute("y", "0");
    mask.setAttribute("width", String(vw));
    mask.setAttribute("height", String(vh));
  }
  const bg = document.getElementById("obMaskBg");
  if (bg) { bg.setAttribute("width", String(vw)); bg.setAttribute("height", String(vh)); }
  const ov = document.getElementById("obMaskOverlay");
  if (ov) {
    ov.setAttribute("width", String(vw));
    ov.setAttribute("height", String(vh));
    if (changed) {
      // Force Android WebView / Chromium to discard stale pre-rotation SVG mask bitmap!
      ov.removeAttribute("mask");
      void ov.getBoundingClientRect();
      ov.setAttribute("mask", "url(#obHoleMask)");
    }
  }
}

function setSvgMaskHole(x, y, w, h, r) {
  syncObMaskViewport(false);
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
  closeObRecordsIfOpen();
  if (typeof exitDesktopZen === "function") exitDesktopZen();
  if (!isVocabSubject()) {
    await switchSubject("cet6_merged_full", true, true);
  } else if (state.vocabUI[state.subject] && state.vocabUI[state.subject].mode !== "card") {
    state.vocabUI[state.subject].mode = "card";
    renderCurrentSubject();
  }
  obActive = true;
  obStepIdx = 0;
  obLastDesktopMode = isDesktopOnboarding();
  obActionPassed = false;
  obPreviewing = false;
  obMaskHasInit = false;
  clearTimeout(obAutoNextTimer);
  hideObReactBubble();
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
  closeObSettingsIfOpen();
  closeObRecordsIfOpen();
  hideObReactBubble();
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
  hideObReactBubble();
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
  obDemoHiding = false;
  if (!steps[obStepIdx]?.inSettings) closeObSettingsIfOpen();
  if (!steps[obStepIdx]?.inRecords) closeObRecordsIfOpen();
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
  hideObReactBubble();
  hideOnboardingPreviewBanner();
  const steps = getOnboardingSteps();
  if (steps[obStepIdx] && typeof steps[obStepIdx].onLeave === "function") {
    try { steps[obStepIdx].onLeave(); } catch (e) {}
  }
  if (obStepIdx > 0) {
    obStepIdx--;
    obActionPassed = false;
    obDemoHiding = false;
    if (!steps[obStepIdx]?.inSettings) closeObSettingsIfOpen();
  if (!steps[obStepIdx]?.inRecords) closeObRecordsIfOpen();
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
  let el = activeSel ? document.querySelector(activeSel) : null;
  if (!el && step.inRecords && step.id !== "wall_curve" && (obActionPassed || !step.actions?.length)) {
    el = document.querySelector("#recordsModal .wall-item.expanded") || document.querySelector("#recordsModal .rank-strip");
  }
  if (!el && step.asyncTarget) {
    // Target is still mounting asynchronously (e.g. switching to math1 or expanding Taylor card) — hold steady instead of flashing to screen center!
    return;
  }
  if (el && !obActionPassed) {
    if (step.inSettings) {
      el.scrollIntoView({ block: "center", behavior: "instant" });
    } else {
      const b = el.getBoundingClientRect();
      if (b.height && (b.bottom > vh - 4 || b.top < 4)) el.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }
  obCurrentTargetEl = el;

  let rect = null;
  if (el) {
    let r = el.getBoundingClientRect();
    // Union with any scaled .opt-focus-group inside .quiz-opts so the green spotlight NEVER clips the zoomed box!
    if (el.classList && el.classList.contains("quiz-opts")) {
      let minL = r.left, minT = r.top, maxR = r.right, maxB = r.bottom;
      el.querySelectorAll(".opt-focus-group").forEach(fg => {
        const fr = fg.getBoundingClientRect();
        if (fr.width > 4 && fr.height > 4) {
          minL = Math.min(minL, fr.left);
          minT = Math.min(minT, fr.top);
          maxR = Math.max(maxR, fr.right);
          maxB = Math.max(maxB, fr.bottom);
        }
      });
      r = { left: minL, top: minT, width: maxR - minL, height: maxB - minT };
    }
    if (step.inSettings || (step.inRecords && (obActionPassed || !step.actions?.length))) {
      const sb = step.inSettings
        ? document.querySelector("#settingsModal .set-sheet-body")
        : document.querySelector("#recordsContent");
      if (sb) {
        const sbr = sb.getBoundingClientRect();
        const cTop = Math.max(r.top, sbr.top + 4);
        const cBot = Math.min(r.bottom, sbr.bottom - 4);
        if (cBot > cTop + 16) {
          r = { top: cTop, left: r.left, width: r.width, height: cBot - cTop };
        }
      }
    }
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

    // If a live action step shows a celebratory Floating Reaction Bubble, hide the heavy popover & anchor bubble right below the spotlight!
    if (obActionPassed && step.reactBubble) {
      pop.classList.add("hide-for-demo");
      showObReactBubble(step.reactBubble, rect);
      return;
    }
    hideObReactBubble();

    // On Mobile, briefly hide popover during live card motion so the phone screen stays clear, then bring it back for manual Next!
    const shouldHideForDemo = !!(obActionPassed && obDemoHiding && step.hidePopOnDemo && vw < 960);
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
      <span>${formatObRichInline(obActionPassed ? (s.passText || "✓ 操作成功！") : s.actionTip)}</span>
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
    <div class="ob-desc">${formatObRich(s.desc)}</div>
    ${actionHtml}
    <div class="ob-foot">
      <button class="pill-btn" style="padding:6px 12px;font-size:12px;visibility:${obStepIdx > 0 ? 'visible' : 'hidden'}" onclick="prevOnboardingStep()">上一步</button>
      <button class="primary-btn" style="margin:0;padding:7px 16px;font-size:12.5px" onclick="nextOnboardingStep()">
        ${isLast ? "立即开始刷词 ✓" : (hasAction && !obActionPassed ? "先跳过此步 →" : "下一步 →")}
      </button>
    </div>`;

  if (instant) {
    positionSpotlightAndPopover(s, true);
  } else if (!s.asyncTarget) {
    requestAnimationFrame(() => {
      positionSpotlightAndPopover(s, false);
      if (s.inSettings || (s.inRecords && s.id !== "wall_curve")) {
        setTimeout(() => { if (obActive) positionSpotlightAndPopover(s, false); }, 100);
      }
    });
  }
}

function completeCurrentOnboardingAction(source = "touch") {
  if (!obActive || obActionPassed || obPreviewing) return;
  const steps = getOnboardingSteps();
  const cur = steps[obStepIdx];
  if (!cur) return;
  obActionPassed = true;

  // Live Preview Modal / View Step (Official Download Center, etc.): stay open until user clicks 「继续下一步 →」!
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
    return;
  }

  // Real Live Action Step: perform live demo, then WAIT for user to click 「下一步 →」 (no forced auto-skip!)
  if (typeof cur.runLive === "function") {
    try { cur.runLive(source); } catch (e) {}
  } else {
    playSfx((cur && cur.sfx) || "ok");
    haptic("ok", source);
  }
  const shouldBriefHideMob = !!(cur.hidePopOnDemo && window.innerWidth < 960);
  obDemoHiding = shouldBriefHideMob;
  if (shouldBriefHideMob) {
    const pop = document.getElementById("onboardingCard");
    if (pop) pop.classList.add("hide-for-demo");
    if (cur.demoToast) showKeyToast(cur.demoToast, "ok");
  }
  // If a step uses a Floating Reaction Bubble with an animated target (e.g. scaled choice group or sliding card),
  // wait 90ms for the target rect to settle before showing the bubble ONCE so it NEVER drifts or double-pops!
  if (cur.reactBubble && (cur.id === "choice" || cur.afterSelector)) {
    const pop = document.getElementById("onboardingCard");
    if (pop) pop.classList.add("hide-for-demo");
    setTimeout(() => {
      if (obActive) positionSpotlightAndPopover(getOnboardingSteps()[obStepIdx], false);
    }, 100);
  } else {
    renderOnboardingStep();
    if (cur && (cur.id === "choice" || cur.afterSelector)) {
      setTimeout(() => {
        if (obActive) positionSpotlightAndPopover(getOnboardingSteps()[obStepIdx], false);
      }, 90);
    }
  }
  clearTimeout(obAutoNextTimer);
  if (cur.autoAdvance) {
    obAutoNextTimer = setTimeout(() => {
      if (obActive) nextOnboardingStep();
    }, cur.holdMs || 550);
  } else if (shouldBriefHideMob) {
    // Re-reveal popover after brief animation beat so mobile user can read & tap 「下一步 →」 at their own pace!
    obAutoNextTimer = setTimeout(() => {
      if (!obActive) return;
      obDemoHiding = false;
      const pop = document.getElementById("onboardingCard");
      if (pop) pop.classList.remove("hide-for-demo");
      positionSpotlightAndPopover(getOnboardingSteps()[obStepIdx], false);
    }, 1150);
  }
}

// Intercept clicks inside the highlighted spotlight cutout
document.addEventListener("click", e => {
  if (!obActive || obPreviewing) return;
  const pop = document.getElementById("onboardingCard");
  if (pop && pop.contains(e.target)) return;
  const steps = getOnboardingSteps();
  const cur = steps[obStepIdx];
  if (obCurrentTargetEl && obCurrentTargetEl.contains(e.target)) {
    if (cur && (cur.allowInteract || (obActionPassed && cur.allowInteractAfterPass))) return;
    e.preventDefault();
    e.stopPropagation();
    if (!obActionPassed && cur && cur.actions && cur.actions.includes("click_target")) {
      completeCurrentOnboardingAction("touch");
    }
  }
}, true);

let obResizeTimer = null;
let obResizeSettleTimer = null;
let obLastDesktopMode = null;

function handleOnboardingViewportChange() {
  if (!obActive || obPreviewing) return;
  const prevSteps = getOnboardingSteps();
  const prevId = (prevSteps[obStepIdx] && prevSteps[obStepIdx].id) || "";
  clearTimeout(obResizeTimer);
  clearTimeout(obResizeSettleTimer);
  obResizeTimer = setTimeout(() => {
    if (!obActive || obPreviewing) return;
    const nowDesktop = isDesktopOnboarding();
    const newSteps = getOnboardingSteps();
    if (prevId) {
      const mapped = newSteps.findIndex(s => s.id === prevId);
      if (mapped >= 0) obStepIdx = mapped;
      else if (obStepIdx >= newSteps.length) obStepIdx = Math.max(0, newSteps.length - 1);
    }
    obMaskHasInit = false;
    syncObMaskViewport(true);
    const modeFlipped = (obLastDesktopMode !== null && obLastDesktopMode !== nowDesktop);
    obLastDesktopMode = nowDesktop;
    if (modeFlipped || !obActionPassed) {
      renderOnboardingStep(true);
    } else {
      positionSpotlightAndPopover(newSteps[obStepIdx], true);
    }
    // Second settle pass for Android WebView orientation reflow
    obResizeSettleTimer = setTimeout(() => {
      if (!obActive || obPreviewing) return;
      obMaskHasInit = false;
      syncObMaskViewport(true);
      const cur = getOnboardingSteps()[obStepIdx];
      if (cur) positionSpotlightAndPopover(cur, true);
    }, 260);
  }, 150);
}

window.addEventListener("resize", handleOnboardingViewportChange, { passive: true });
window.addEventListener("orientationchange", handleOnboardingViewportChange, { passive: true });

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
