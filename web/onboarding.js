/* DingDeck (叮卡) — Interactive Spotlight Coach-Mark Onboarding Tour (Desktop & Android)
 * - Highlights real UI controls with a glowing cutout spotlight ring (box-shadow dimmer)
 * - Smoothly glides the spotlight frame & smart popover to the next teaching target
 * - Responds to real clicks on the highlighted control AND real keyboard / Volume keys!
 */
const ONBOARDING_KEY = "dingdeck_onboarding_done_v2";

let obActive = false;
let obStepIdx = 0;
let obActionPassed = false;
let obAutoNextTimer = null;
let obCurrentTargetEl = null;

function isDesktopOnboarding() {
  return !ANDROID_MODE && window.innerWidth >= 960;
}

function getOnboardingSteps() {
  if (isDesktopOnboarding()) {
    return [
      {
        selector: "#vocabCardEl",
        accent: "#38BDF8",
        pad: 6,
        radius: 24,
        ico: "🃏",
        title: "第一步：轻点卡片或按 S / 空格翻面",
        desc: "这是主刷词闪卡区。轻点卡片或按下键盘【S】/【空格 Space】，即可展开精准中文释义、考场例句与高频搭配。",
        actionTip: "👉 请直接点击上方高亮卡片，或按一下键盘【S】/【空格】试一试",
        passText: "✓ 很棒！卡片翻面已掌握，正在丝滑移向下一教学点…",
        actions: ["click_target", "key_space"],
        sfx: "flip",
      },
      {
        selector: ".btn-ok",
        accent: "#22C55E",
        pad: 6,
        radius: 17,
        ico: "⚡",
        title: "第二步：左手 Q / W / E 电竞手感秒刷",
        desc: "像打游戏一样左手盲刷：按【E】（或 3）秒懂过关；【W】（或 2）标模糊（9张后再测）；【Q】（或 1）标不认识（4张后回炉进错词本）。",
        actionTip: "👉 请直接点击绿框内的【秒懂】，或按一下键盘【E】/【3】",
        passText: "✓ 叮！盲刷节奏满分！正在移向下一教学点…",
        actions: ["click_target", "key_3"],
        sfx: "ok",
      },
      {
        selector: "#deskHistoryCard",
        accent: "#F59E0B",
        pad: 6,
        radius: 16,
        ico: "↺",
        title: "第三步：A / D 上下翻词 · G 回最新词",
        desc: "每刷过一个词都会永久记录！按【A / ←】随时上翻已刷历史词改选，按【D / →】向新词翻进，按【G】一键回到最新词；【R】读词、【F】读例句。",
        actionTip: "👉 按一下键盘【A】或【←】方向键，或点下方「下一步」继续",
        passText: "✓ 已触发回看快捷键！正在移向下一教学点…",
        actions: ["key_left"],
        sfx: "flip",
      },
      {
        selector: ".sb-section-row",
        accent: "#38BDF8",
        pad: 6,
        radius: 12,
        ico: "⬇️",
        title: "第四步：官方下载中心 & AI 录词",
        desc: "点「⬇ 下载中心」可一键下载官方自带独立一词一图的新词库与高清视觉包；点「＋ 导入」可用 AI 一键把你的词表转成叮卡词库。",
        actions: [],
      },
      {
        selector: "#deskBtnLan",
        accent: "#818CF8",
        pad: 6,
        radius: 12,
        ico: "☁️",
        title: "第五步：同 Wi-Fi 免网页直连 & 云同步",
        desc: "手机 App 同 Wi-Fi 下可自动发现电脑后台直连同步（无需开手机浏览器），也可登录自建云账号跨网实时同步，断网时也会静默保存本地存档。",
        actions: [],
      },
      {
        selector: "#deskBtnSettings",
        accent: "#FB923C",
        pad: 6,
        radius: 12,
        ico: "🎬",
        title: "第六步：电影沉浸模式与个性化设置",
        desc: "在这里切换「电影沉浸风（视觉记忆）」、调整每日新词量、查看头像右下角红/黄/绿同步健康点，随时可重温本交互教程！",
        actions: [],
      },
    ];
  }

  // Mobile / Android interactive spotlight tour
  return [
    {
      selector: "#vocabCardEl",
      accent: "#38BDF8",
      pad: 5,
      radius: 20,
      ico: "👆",
      title: "第一步：轻点翻面 & 音量上键控释义",
      desc: "轻点卡片即可展开/隐藏释义与例句；也支持手机侧面【音量上键】（单击显/隐释义 · 双击上翻一词 · 三击下翻一词），或卡片向右滑回看改选！",
      actionTip: "👉 请轻点高亮卡片，或按一下手机【音量上键】",
      passText: "✓ 翻牌手感已解锁！正在移向下一教学点…",
      actions: ["click_target", "vol_up"],
      sfx: "flip",
    },
    {
      selector: ".btn-ok",
      accent: "#22C55E",
      pad: 6,
      radius: 16,
      ico: "🔊",
      title: "第二步：音量下键单手盲刷「秒懂」",
      desc: "通勤排队不用盯按钮！按侧面【音量下键】1击=秒懂过关、2击=模糊常驻、3击=不认识回炉；当然也可以直接点绿框内的【秒懂】。",
      actionTip: "👉 请按一下手机【音量下键】，或直接点击绿框内的【秒懂】",
      passText: "✓ 叮！你已掌握单手盲刷核心节奏！",
      actions: ["click_target", "vol_down"],
      sfx: "ok",
    },
    {
      selector: "#mobileVolStrip",
      accent: "#38BDF8",
      pad: 6,
      radius: 10,
      ico: "🎚️",
      title: "第三步：极简分隔线音量滑块",
      desc: "这条发光细线就是音量调节条，左右拖动即可随时调整发音与“叮！”声大小，零额外占高。",
      actions: [],
    },
    {
      selector: ".all-decks-btn",
      accent: "#A78BFA",
      pad: 6,
      radius: 14,
      ico: "⬇️",
      title: "第四步：全部词库 & 官方下载中心",
      desc: "点左下角「全部」进入「官方下载中心」下载自带一词一图的新词库或 AI 导入词表；右侧卡片左右滑动即可丝滑切换学科。",
      actions: [],
    },
    {
      selector: "#mobBtnSettings",
      accent: "#FB923C",
      pad: 6,
      radius: 12,
      ico: "🎬",
      title: "第五步：沉浸视觉 · 拖移布局 · 多端同步",
      desc: "在「设置」里可切换「电影沉浸风」、自由拖动三键高度、同 Wi-Fi 自动发现电脑免网页直连，或登录云账号跨网实时同步！",
      actions: [],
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

function maybeStartFirstLaunchOnboarding() {
  try {
    if (localStorage.getItem(ONBOARDING_KEY) === "1" || state.onboardingDone || hasAnyStudyHistory()) {
      if (!state.onboardingDone) { state.onboardingDone = true; }
      return;
    }
  } catch (e) {}
  setTimeout(() => startOnboardingGuide(false), 500);
}

async function startOnboardingGuide(isReplay = false) {
  closeSettings();
  if (typeof exitDesktopZen === "function") exitDesktopZen();
  // Ensure we're on a vocab card stage so #vocabCardEl and .btn-ok are visible on screen!
  if (!isVocabSubject()) {
    await switchSubject("cet6", true, true);
  } else if (state.vocabUI[state.subject] && state.vocabUI[state.subject].mode !== "card") {
    state.vocabUI[state.subject].mode = "card";
    renderCurrentSubject();
  }
  obActive = true;
  obStepIdx = 0;
  obActionPassed = false;
  clearTimeout(obAutoNextTimer);

  const ov = document.getElementById("onboardingOverlay");
  const spot = document.getElementById("obSpotlight");
  const pop = document.getElementById("onboardingCard");
  const shields = ["obShieldTop", "obShieldBottom", "obShieldLeft", "obShieldRight"].map(id => document.getElementById(id)).filter(Boolean);
  if (spot) spot.classList.add("no-anim");
  if (pop) pop.classList.add("no-anim");
  shields.forEach(s => s.classList.add("no-anim"));
  if (ov) {
    ov.classList.add("open");
    ov.setAttribute("aria-hidden", "false");
  }
  renderOnboardingStep(true);
  setTimeout(() => {
    if (spot) spot.classList.remove("no-anim");
    if (pop) pop.classList.remove("no-anim");
    shields.forEach(s => s.classList.remove("no-anim"));
  }, 60);
}

function finishOnboardingGuide() {
  obActive = false;
  obCurrentTargetEl = null;
  clearTimeout(obAutoNextTimer);
  const ov = document.getElementById("onboardingOverlay");
  const spot = document.getElementById("obSpotlight");
  if (spot) spot.classList.remove("pulse", "success");
  if (ov) {
    ov.classList.remove("open");
    ov.setAttribute("aria-hidden", "true");
  }
  try { localStorage.setItem(ONBOARDING_KEY, "1"); } catch (e) {}
  state.onboardingDone = true;
  saveState();
  // Immediately flush to desktop disk so closing right after tutorial never loses onboardingDone!
  if (typeof SERVER_MODE !== "undefined" && SERVER_MODE) {
    try {
      const payload = (typeof buildSyncStatePayload === "function") ? buildSyncStatePayload() : state;
      fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => {});
    } catch (e) {}
  }
  playSfx("ok");
  showKeyToast("交互引导完成，开始高效冲刺吧！", "ok");
}

function nextOnboardingStep() {
  clearTimeout(obAutoNextTimer);
  const steps = getOnboardingSteps();
  if (obStepIdx >= steps.length - 1) {
    finishOnboardingGuide();
    return;
  }
  obStepIdx++;
  obActionPassed = false;
  playSfx("flip");
  renderOnboardingStep();
}

function prevOnboardingStep() {
  clearTimeout(obAutoNextTimer);
  if (obStepIdx > 0) {
    obStepIdx--;
    obActionPassed = false;
    playSfx("flip");
    renderOnboardingStep();
  }
}

function positionSpotlightAndPopover(step) {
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

  const el = step.selector ? document.querySelector(step.selector) : null;
  obCurrentTargetEl = el;

  let rect = null;
  if (el) {
    const r = el.getBoundingClientRect();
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
    spot.style.display = "block";
    spot.style.top = rect.top + "px";
    spot.style.left = rect.left + "px";
    spot.style.width = rect.width + "px";
    spot.style.height = rect.height + "px";
    spot.style.borderRadius = (step.radius ?? 16) + "px";
    spot.classList.toggle("pulse", !obActionPassed);
    spot.classList.toggle("success", obActionPassed);

    // 4 GPU-safe dimmed shields around cutout: dim outside & block stray clicks while allowing clicks INSIDE cutout!
    if (sTop) Object.assign(sTop.style, { display: "block", top: "0px", left: "0px", width: vw + "px", height: Math.max(0, Math.round(rect.top)) + "px" });
    if (sBot) Object.assign(sBot.style, { display: "block", top: Math.round(rect.bottom) + "px", left: "0px", width: vw + "px", height: Math.max(0, Math.round(vh - rect.bottom)) + "px" });
    if (sLeft) Object.assign(sLeft.style, { display: "block", top: Math.round(rect.top) + "px", left: "0px", width: Math.max(0, Math.round(rect.left)) + "px", height: Math.max(0, Math.round(rect.bottom) - Math.round(rect.top)) + "px" });
    if (sRight) Object.assign(sRight.style, { display: "block", top: Math.round(rect.top) + "px", left: Math.round(rect.right) + "px", width: Math.max(0, Math.round(vw - rect.right)) + "px", height: Math.max(0, Math.round(rect.bottom) - Math.round(rect.top)) + "px" });

    // Smart popover placement beside the spotlight without clipping off-screen!
    const popW = pop.offsetWidth || Math.min(350, vw - 28);
    const popH = pop.offsetHeight || 210;
    const gap = 14;
    let pTop = 0, pLeft = 0;

    if (vw >= 960) {
      // Desktop: prefer right -> left -> above -> below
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
      // Mobile: prefer above -> below -> centered
      if (rect.top >= popH + gap + 12) {
        pTop = rect.top - popH - gap;
      } else if (vh - rect.bottom >= popH + gap + 12) {
        pTop = rect.bottom + gap;
      } else {
        pTop = Math.max(14, (vh - popH) / 2);
      }
      pLeft = (vw - popW) / 2;
    }

    pTop = Math.max(12, Math.min(vh - popH - 12, pTop));
    pLeft = Math.max(12, Math.min(vw - popW - 12, pLeft));
    pop.style.top = Math.round(pTop) + "px";
    pop.style.left = Math.round(pLeft) + "px";
  } else {
    // Fallback center card if element isn't rendered
    spot.style.display = "none";
    if (sTop) Object.assign(sTop.style, { display: "block", top: "0px", left: "0px", width: vw + "px", height: vh + "px" });
    [sBot, sLeft, sRight].forEach(s => { if (s) s.style.display = "none"; });
    const popW = pop.offsetWidth || 340;
    const popH = pop.offsetHeight || 220;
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
    positionSpotlightAndPopover(s);
  } else {
    requestAnimationFrame(() => positionSpotlightAndPopover(s));
  }
}

function completeCurrentOnboardingAction() {
  if (!obActive || obActionPassed) return;
  const steps = getOnboardingSteps();
  const cur = steps[obStepIdx];
  obActionPassed = true;
  playSfx((cur && cur.sfx) || "ok");
  haptic(18);
  renderOnboardingStep();
  clearTimeout(obAutoNextTimer);
  obAutoNextTimer = setTimeout(() => {
    if (obActive) nextOnboardingStep();
  }, 950);
}

// Intercept clicks inside the highlighted spotlight cutout so clicking the real button completes the step without altering progress!
document.addEventListener("click", e => {
  if (!obActive) return;
  const pop = document.getElementById("onboardingCard");
  if (pop && pop.contains(e.target)) return; // allow clicking popover buttons normally
  const steps = getOnboardingSteps();
  const cur = steps[obStepIdx];
  if (obCurrentTargetEl && obCurrentTargetEl.contains(e.target)) {
    e.preventDefault();
    e.stopPropagation();
    if (cur && cur.actions && cur.actions.includes("click_target")) {
      completeCurrentOnboardingAction();
    } else {
      nextOnboardingStep();
    }
  }
}, true);

window.addEventListener("resize", () => {
  if (!obActive) return;
  const steps = getOnboardingSteps();
  if (steps[obStepIdx]) positionSpotlightAndPopover(steps[obStepIdx]);
}, { passive: true });

window.handleOnboardingAction = function (kind) {
  if (!obActive) return false;
  const steps = getOnboardingSteps();
  const cur = steps[obStepIdx];
  if (!cur) return true;
  if (cur.actions && cur.actions.includes(kind)) {
    completeCurrentOnboardingAction();
    return true;
  }
  if (kind === "key_enter") {
    nextOnboardingStep();
    return true;
  }
  return true; // swallow stray keys while tour is open
};
