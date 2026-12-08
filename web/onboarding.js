/* DingDeck (叮卡) — Interactive First-Launch Guided Onboarding (Android & Desktop)
 * - Triggers automatically on first launch; replayable anytime from Settings
 * - Hands-on interactive steps: Android guides real Volume-Down / Volume-Up presses;
 *   Desktop guides real Space / 1-2-3 keyboard rhythm presses without altering study progress!
 */
const ONBOARDING_KEY = "dingdeck_onboarding_done_v1";

let obActive = false;
let obStepIdx = 0;
let obActionPassed = false;
let obAutoNextTimer = null;

function isDesktopOnboarding() {
  return !ANDROID_MODE && window.innerWidth >= 960;
}

function getOnboardingSteps() {
  if (isDesktopOnboarding()) {
    return [
      {
        ico: "🚀",
        title: "欢迎来到 叮卡 DingDeck 桌面工作台",
        desc: "三栏沉浸式冲刺界面：左侧切换 5 大学科与学习计划、中间专注刷词刷题、右侧实时追踪倒计时与刷词足迹。",
        chips: ["真题词频降序", "全科离线存档", "多端实时同步"],
      },
      {
        ico: "⌨️",
        title: "动手试一试：键盘极速盲刷节奏",
        desc: "在桌面端刷词全程无需鼠标！按 1（不认识）、2（模糊）、3（秒懂）、空格（显隐释义），一按即「叮」。",
        practice: "👉 请现在按一下键盘上的【空格 Space】或【数字键 3】感受清脆“叮！”声节奏",
        passText: "✓ 太棒了！你已掌握桌面极速盲刷节奏（1不认识 · 2模糊 · 3秒懂 · 空格翻面）",
        action: "desk_key",
        simLabel: "点此模拟按键体验",
      },
      {
        ico: "↺",
        title: "随时回看改选 & 真题例句朗读",
        desc: "不小心手滑点错了？按键盘 ← 方向键（或点击右侧足迹任意一词）即可瞬间回看并重新标选；按 R 朗读单词、E 朗读考场例句。",
        chips: ["← / → 上词与返回", "R 读词 · E 读例句", "右滑卡片也能回看"],
      },
      {
        ico: "🎬",
        title: "电影沉浸模式 & 官方下载中心",
        desc: "在「设置」里可切换「电影沉浸风（视觉记忆）」体验毛玻璃专注台；点击左侧栏顶部「⬇ 下载中心」可下载官方一词一图新词库与高清视觉包。",
        chips: ["沉浸视觉记忆", "官方一词一图体验包", "AI 一键导入自定义词表"],
      },
      {
        ico: "☁️",
        title: "手机同 Wi-Fi 免网页直连 & 云端同步",
        desc: "点击左下角「多端同步 / 云账号」：同 Wi-Fi 下手机 App 自动发现本机直连同步，也可登录自建云账号跨网实时同步。断网时仍默默保存本地存档，联网自动上传。",
        chips: ["绿色点=已同步", "黄色点=同步中", "红色点=网络/文件异常"],
      },
    ];
  }

  // Android / Mobile interactive onboarding
  return [
    {
      ico: "🚀",
      title: "欢迎来到 叮卡 DingDeck",
      desc: "专为六级与考研打造的真题词频降序刷词刷题神器！左右滑动底部卡片切学科，点左下角「全部」可进入官方下载中心。",
      chips: ["真题词频降序", "原生离线存储", "全科刷题"],
    },
    {
      ico: "🔊",
      title: "动手试一试：音量下键单手盲刷",
      desc: "通勤、排队、睡前不用盯按钮！用手机侧面【音量下键】就能盲刷背词：1 击秒懂过关、2 击标模糊（常驻中文）、3 击标不认识（4 张后回炉）。",
      practice: "👉 请现在按一下手机侧面的【音量下键】，听一声清脆的“叮！”",
      passText: "✓ 完美！你已解锁音量下键单手盲刷（1击秒懂 · 2击模糊 · 3击不认识）",
      action: "vol_down",
      simLabel: "不便按键？点此试听体验",
    },
    {
      ico: "👆",
      title: "音量上键 & 卡片右滑回看改选",
      desc: "按手机【音量上键】可快速控制释义：1 击展开翻译、2 击隐藏释义、3 击回看上一词！也可以直接向右滑动单词卡片回看并修改选项。",
      practice: "👉 试着按一下【音量上键】或点下方按钮体验翻牌手感",
      passText: "✓ 已掌握！音量上键（1展·2隐·3上词）+ 卡片右滑随时改选",
      action: "vol_up",
      simLabel: "点此体验翻牌",
    },
    {
      ico: "🎬",
      title: "电影沉浸模式 · 布局自由定制 · 下载中心",
      desc: "点右上角「设置」可切换「电影沉浸风（视觉记忆）」、自由上下拖动三键高度；点左下角「全部 → 官方下载中心」即可一键下载含专属一词一图的新词库！",
      chips: ["电影沉浸视觉", "主页三键自由拖移", "官方下载中心"],
    },
    {
      ico: "📶",
      title: "同 Wi-Fi 免网页同步 & 离线安心存档",
      desc: "在「设置」顶部可同 Wi-Fi 自动发现电脑直连同步，或登录云账号跨网实时同步。无网时本机自动离线存档，联网后自动补传，进度永不丢失。",
      chips: ["绿点=同步完成", "黄点=待同步", "红点=网络/文件异常"],
    },
  ];
}

function maybeStartFirstLaunchOnboarding() {
  try {
    if (localStorage.getItem(ONBOARDING_KEY) === "1" || state.onboardingDone) return;
  } catch (e) {}
  setTimeout(() => startOnboardingGuide(false), 450);
}

function startOnboardingGuide(isReplay = false) {
  closeSettings();
  obActive = true;
  obStepIdx = 0;
  obActionPassed = false;
  clearTimeout(obAutoNextTimer);
  renderOnboardingStep();
  const ov = document.getElementById("onboardingOverlay");
  if (ov) ov.classList.add("open");
}

function finishOnboardingGuide() {
  obActive = false;
  clearTimeout(obAutoNextTimer);
  const ov = document.getElementById("onboardingOverlay");
  if (ov) ov.classList.remove("open");
  try { localStorage.setItem(ONBOARDING_KEY, "1"); } catch (e) {}
  if (!state.onboardingDone) {
    state.onboardingDone = true;
    saveState();
  }
  playSfx("ok");
  showKeyToast("新手引导完成，开始高效冲刺吧！", "ok");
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

function renderOnboardingStep() {
  const card = document.getElementById("onboardingCard");
  if (!card) return;
  const steps = getOnboardingSteps();
  const s = steps[obStepIdx];
  const isLast = obStepIdx === steps.length - 1;

  const dotsHtml = steps.map((_, i) =>
    `<span class="ob-dot ${i === obStepIdx ? 'active' : (i < obStepIdx ? 'done' : '')}"></span>`
  ).join("");

  const chipsHtml = (s.chips && s.chips.length)
    ? `<div class="ob-kbd-row">${s.chips.map(c => `<span class="ob-key-chip">${esc(c)}</span>`).join("")}</div>`
    : "";

  const practiceHtml = s.practice ? `
    <div class="ob-practice ${obActionPassed ? 'passed' : ''}" id="obPracticeBox">
      <div>${esc(obActionPassed ? s.passText : s.practice)}</div>
      ${!obActionPassed && s.simLabel ? `
        <div style="margin-top:8px">
          <button class="sync-mini-btn primary" onclick="triggerOnboardingAction('${s.action}', true)">${esc(s.simLabel)}</button>
        </div>` : ""}
    </div>` : "";

  card.innerHTML = `
    <div class="ob-step-row">
      <div class="ob-dots">${dotsHtml}</div>
      <button class="ob-skip" onclick="finishOnboardingGuide()">跳过教程 (${obStepIdx + 1}/${steps.length})</button>
    </div>
    <div class="ob-ico">${s.ico}</div>
    <h3 class="ob-title">${esc(s.title)}</h3>
    <p class="ob-desc">${esc(s.desc)}</p>
    ${chipsHtml}
    ${practiceHtml}
    <div class="ob-foot">
      <button class="pill-btn" style="padding:8px 14px;visibility:${obStepIdx > 0 ? 'visible' : 'hidden'}" onclick="prevOnboardingStep()">上一步</button>
      <button class="primary-btn" style="margin:0;padding:9px 20px" onclick="nextOnboardingStep()">
        ${isLast ? "立即开始刷词 →" : (s.action && !obActionPassed ? "下一步 →" : "继续下一步 →")}
      </button>
    </div>`;
}

function triggerOnboardingAction(kind, fromButton = false) {
  if (!obActive) return false;
  const steps = getOnboardingSteps();
  const cur = steps[obStepIdx];
  if (!cur || cur.action !== kind) return true; // consume key while tutorial overlay is open
  if (obActionPassed) return true;

  obActionPassed = true;
  playSfx(kind === "vol_up" ? "flip" : "ok");
  haptic(18);
  renderOnboardingStep();
  clearTimeout(obAutoNextTimer);
  obAutoNextTimer = setTimeout(() => {
    if (obActive && obStepIdx < steps.length - 1) nextOnboardingStep();
  }, fromButton ? 900 : 1250);
  return true;
}

window.handleOnboardingAction = function (kind) {
  if (!obActive) return false;
  return triggerOnboardingAction(kind, false);
};
