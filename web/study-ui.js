function planTitle(tab, meta) {
  if (tab.passive) return '今日记录';
  if (meta.strict && tab.isFuture) return '今日计划 · 提前刷 Day ' + tab.displayDay;
  const offset = tab.dayNum - meta.curDayNum;
  return !offset ? '今日计划' : Math.abs(offset) + (offset < 0 ? ' 天前计划' : ' 天后计划');
}

function progressColor(m) {
  return m.ratio >= 1 ? '#10b981' : m.ratio >= .5 ? '#eab308' : '#ef4444';
}

function progressGlowRgb(ratio) {
  const r = Math.max(0, Math.min(1, Number(ratio) || 0));
  if (r <= 0) return '148, 163, 184';
  if (r < 0.35) {
    const t = r / 0.35;
    return `${Math.round(225 + 9 * t)}, ${Math.round(29 + 59 * t)}, ${Math.round(72 - 60 * t)}`;
  }
  if (r < 0.75) {
    const t = (r - 0.35) / 0.40;
    return `${Math.round(234 - 17 * t)}, ${Math.round(88 + 70 * t)}, ${Math.round(12 - 1 * t)}`;
  }
  const t = (r - 0.75) / 0.25;
  return `${Math.round(16 + 5 * t)}, ${Math.round(185 - 57 * t)}, ${Math.round(129 - 68 * t)}`;
}

function applyBottomProgressGlow(cardEl, fillEl, pct, active = true) {
  if (!cardEl) return;
  const p = active ? Math.max(0, Math.min(100, Number(pct) || 0)) : 0;
  cardEl.classList.add('dd-glow-card');
  cardEl.style.setProperty('--pg-rgb', progressGlowRgb(p / 100));
  cardEl.classList.toggle('dd-glow-zero', p <= 0);
  if (fillEl) {
    fillEl.style.background = '';
    fillEl.style.width = p.toFixed(1) + '%';
    fillEl.classList.toggle('full', p >= 99.5);
  }
}

function showPlanProgress(tab, meta) {
  const wrap = document.getElementById('progWrap');
  const bar = document.getElementById('progBar');
  if (!tab?.metrics) return;
  const m = tab.progress;
  if (tab.passive) {
    document.getElementById('progLabel').textContent='今日记录';
    document.getElementById('progNums').textContent='已学 '+m.totalDone+' 项 · 复习 '+m.revDone+' · 新学 '+m.newDone;
    applyBottomProgressGlow(wrap, bar, 0, false);
    return;
  }
  document.getElementById('progLabel').textContent = planTitle(tab, meta);
  document.getElementById('progNums').textContent = m.totalDone + ' / ' + m.totalTarget;
  applyBottomProgressGlow(wrap, bar, Math.min(100, 100 * m.ratio), true);
}

function dayToggleClass(tab) {
  if (!tab?.progress) return '';
  if (tab.passive) return 'day-status-unplanned';
  return 'day-status-' + (tab.progress.ratio >= 1 ? 'done' : tab.progress.ratio >= .5 ? 'mid' : 'low');
}

function dayBadge(tab) {
  return (tab.isOverdueDay ? '<span class="day-ext-tag">延</span>' : '') +
    (tab.makeup ? '<span class="makeup-tag">补</span>' : '');
}

function toggleDayDrawer() {
  if (checkStudyDate()) return;
  dayDrawerOpen = !dayDrawerOpen;
  playSfx('flip');
  if (isVocabSubject()) renderVocabToolbar(DATA_CACHE[state.subject]);
  else renderCurrentSubject();
}

function beginStudyAnswer() {
  // Some answers update the existing card in place (especially a wrong
  // four-choice answer). Collapse the visible drawer even without a render.
  if (dayDrawerOpen) {
    dayDrawerOpen = false;
    const bar = document.getElementById('subToolbar');
    bar.querySelector('.day-drawer')?.remove();
    const button = bar.querySelector('.day-toggle-btn');
    button?.classList.remove('open');
    button?.setAttribute('aria-expanded','false');
  }
  triggerDesktopZenIfEnabled();
}

function selectStudyDay(id) {
  if (checkStudyDate()) return;
  flushPendingVocabCommit();
  const sid = state.subject, data = DATA_CACHE[sid], p = studyProgress(sid, data);
  const ui = studyUI(sid, data);
  const keep = (!p.schedule.enrolled || p.schedule.mode === 'free') && /^d\d+$/.test(id) && /^d\d+$/.test(ui.day) &&
    (!data.questions || ui.view === 'plan');
  ui.day = id;
  if (data.questions) ui.view = 'plan';
  if (!keep) {
    ui.sub = 'all';
    listLimit = 150;
    listSearch = '';
    if (ui.mode === 'reading') ui.mode = 'card';
  }
  saveState();
  // Switching a free label must not even reshuffle a partially answered card.
  if (keep && !data.questions) renderVocabToolbar(data);
  else if (keep) renderCurrentSubject();
  else rebuildCurrentQueue(false);
}

function studyHistoryKey(ui, p) {
  return (/^d\d+$/.test(ui.day) ? 'd' + p.plan.lastActiveDay : ui.day) + '_' + ui.sub;
}

function historyName(n) {
  if (n === 1) return '昨天';
  if (n <= 5) return '大'.repeat(n - 2) + '前天';
  if (n <= 12) return '大 × ' + (n - 2) + ' 前天';
  return '大<sup>' + (n - 2) + '</sup>前天';
}

function archiveHtml(tab, meta, quiz) {
  const m = tab.metrics, left = Math.max(0, m.totalTarget - m.totalDone);
  const when = historyName(meta.curDayNum - tab.dayNum);
  const result = left ? when + '你偷懒了！还有 ' + left + ' 个没完成！' : when + '你没偷懒！全部完成！';
  const info = left && meta.overdueCount ? '整体背诵天数已延长至 ' + meta.totalDays + ' 天！' :
    left ? '未完成的内容已纳入后续计划。' : '这一页已经点亮，继续保持。';
  return `<div class="day-archive-card">
    <div class="day-archive-badge day-status-${tab.status}">${tab.title} · ${addDaysYmd(meta.startDate, tab.dayNum - 1)}</div>
    <h2 class="day-archive-title">${result}</h2>
    <div class="day-archive-stats">${[['复习',m.revDone,m.revTarget],['新学',m.newDone,m.newTarget],['合计',m.totalDone,m.totalTarget]].map(([label,a,b]) =>
      `<div class="day-archive-stat"><b>${a}/${b}</b><span>${label}</span></div>`).join('')}</div>
    <p class="day-archive-note">${info}</p>
    <div class="day-archive-actions">
      <button class="primary-btn" onclick="selectStudyDay('d${meta.curDayNum}')">前往今日 Day ${meta.displayDay} →</button>
      <button class="pill-btn" onclick="openRecords()">查看战绩</button>
      ${quiz ? '' : '<button class="pill-btn" onclick="state.vocabUI[state.subject].mode=\'list\';renderCurrentSubject()">查看当日词表</button>'}
    </div></div>`;
}

function quizStudyContext(data) {
  const built = studyDayTabs(state.subject, data), ui = state.quizUI[state.subject];
  const tab = built.tabs.find(t => t.id === ui.day) || built.tabs.find(t => t.isToday);
  ui.day = tab.id;
  return { ...built, tab };
}

function quizDayToggleHtml(data) {
  const { tab } = quizStudyContext(data);
  return `<button class="day-toggle-btn ${dayToggleClass(tab)} ${dayDrawerOpen ? 'open' : ''}" aria-expanded="${dayDrawerOpen}" onclick="toggleDayDrawer()">
    <span class="dt-label">${esc(tab.title)} · ${esc(tab.detailLabel)}${dayBadge(tab)}</span>
    <span class="arrow">▾</span>
  </button>`;
}

function quizDayDrawerHtml(data) {
  if (!dayDrawerOpen) return '';
  const { tab, tabs, planMeta } = quizStudyContext(data);
  const banner = planMeta.overdueCount ? `<div class="day-rollover-note"><span>⏳ 原计划 ${planMeta.baseDays} 天 · 已顺延 +${planMeta.overdueCount} 天（橙虚线）</span></div>` : '';
  const buttons = tabs.map(t => {
    const pCls = t.status && t.status !== 'future' && t.status !== 'neutral' && t.status !== 'today' ? `day-status-${t.status}` : '';
    return `<button class="day-pill ${pCls} ${t === tab ? 'active' : ''}" onclick="selectStudyDay('${t.id}')"><span class="day-pill-head">${esc(t.title)}${dayBadge(t)}</span><small>${esc(t.sub)}</small></button>`;
  }).join('');
  const backToday = tab.dayNum && !tab.isToday ? `<button class="today-link" onclick="selectStudyDay('d${planMeta.curDayNum}')">回到今天 · Day ${planMeta.displayDay} →</button>` : '';
  return `<div class="day-drawer">${banner}<div class="scroll-row">${buttons}</div>${backToday}</div>`;
}

function quizDayButtons(data, desktop) {
  const { tab, tabs, planMeta } = quizStudyContext(data);
  const banner = planMeta.overdueCount ? `<div class="day-rollover-note sb-note"><span>⏳ 原定 ${planMeta.baseDays} 天 · 已顺延 +${planMeta.overdueCount} 天（橙虚线）</span></div>` : '';
  if (desktop) {
    const buttons = tabs.map(t => {
      const pCls = t.status && t.status !== 'future' && t.status !== 'neutral' && t.status !== 'today' ? `day-status-${t.status}` : '';
      return `<button class="sb-plan-item ${pCls} ${t === tab ? 'active' : ''}" onclick="selectStudyDay('${t.id}')"><span class="day-pill-head">${esc(t.title)}${dayBadge(t)}</span><span class="sb-plan-badge">${esc(t.sub)}</span></button>`;
    }).join('');
    return banner + buttons;
  }
  return quizDayToggleHtml(data) + quizDayDrawerHtml(data);
}

let scheduleFormDirty = false;
function markScheduleDirty() { scheduleFormDirty = true; }

function showScheduleSettings() {
  const data = DATA_CACHE[state.subject];
  if (!data) return;
  scheduleFormDirty = false;
  const p = studyProgress(state.subject, data);
  ensureStudyPlan(state.subject, data);
  document.getElementById('scheduleName').textContent = data.name;
  document.getElementById('scheduleMode').value = p.schedule.mode;
  document.getElementById('makeupMark').checked = p.schedule.showMakeup !== false;
  document.getElementById('scheduleMember').checked=!!p.schedule.enrolled;
  document.getElementById('morePlans').open=false;
  document.getElementById('otherPlans').innerHTML=getAllSubjects().filter(x=>x.id!==state.subject).map(x=>
    `<label><input type="checkbox" value="${esc(x.id)}" ${inStudyPlan(x.id)?'checked':''} onchange="markScheduleDirty();updatePlanHint()">${esc(x.label)}</label>`).join('');
  updateScheduleForm(false);
}

function updatePlanHint() {
  const current=document.getElementById('scheduleMember').checked;
  const total=document.querySelectorAll('#otherPlans input:checked').length+Number(current);
  document.getElementById('planCount').textContent='已选 '+total+' 个';
  const el=document.getElementById('scheduleHint');
  el.textContent=current?el.dataset.hint:'本库只记录实际学习量，不锁定、不顺延。勾选上方开关并点击右下角「完成」即可生效。';
}
function enableThisPlan() {
  scheduleFormDirty = true;
  document.getElementById('scheduleMember').checked=true;
  updatePlanHint();
}

function updateScheduleForm(enroll=true) {
  const data = DATA_CACHE[state.subject], p = studyProgress(state.subject, data);
  const strict = document.getElementById('scheduleMode').value === 'strict';
  const input = document.getElementById('scheduleValue');
  document.getElementById('scheduleUnit').textContent = strict ? '几天刷完（含今天）' : '每日新学量';
  const left = studyIds(data).filter(id => !p.srs[id]?.firstDay).length;
  const defDays = Math.max(1, Math.ceil(Math.max(1, left) / (p.schedule.daily || (data.questions ? 10 : 200))));
  input.value = strict ? (p.schedule.duration || defDays) : p.schedule.daily;
  input.placeholder = strict ? '输入天数' : '1–1000';
  document.getElementById('scheduleHint').dataset.hint = strict ?
    '还剩 ' + left + ' 个未学，按天均分新学，复习按实际已学动态生成；未完成自动顺延新增「延」天。点右下角「完成」自动保存。' :
    '每天按设定量新学，复习量随真实已学动态更新，不新增延期天。点右下角「完成」自动保存。';
  if (enroll) { scheduleFormDirty = true; enableThisPlan(); } else updatePlanHint();
}

async function applyScheduleFormIfDirty() {
  const sid = state.subject, data = DATA_CACHE[sid];
  if (!data) return true;
  const p = studyProgress(sid, data), cfg = p.schedule;
  const memberEl = document.getElementById('scheduleMember');
  const modeEl = document.getElementById('scheduleMode');
  const input = document.getElementById('scheduleValue');
  const makeupEl = document.getElementById('makeupMark');
  if (!memberEl || !modeEl || !input) return true;

  const mode = modeEl.value;
  const enabled = memberEl.checked;
  const rawVal = Number(input.value);
  const left = studyIds(data).filter(id => !p.srs[id]?.firstDay).length;
  const defDaily = cfg.daily || (data.questions ? 10 : 200);
  const defVal = mode === 'strict' ? Math.max(1, Math.ceil(Math.max(1, left) / defDaily)) : defDaily;
  const value = input.value === '' ? (cfg.duration || defVal) : rawVal;

  const curChanged = enabled !== !!cfg.enrolled || (enabled && (mode !== cfg.mode ||
    (mode === 'strict' ? value !== (cfg.duration || defVal) : value !== cfg.daily)));
  const makeupChanged = makeupEl && makeupEl.checked !== (cfg.showMakeup !== false);
  const otherChanges = [...document.querySelectorAll('#otherPlans input')].filter(x => x.checked !== inStudyPlan(x.value));

  if (!scheduleFormDirty && !curChanged && !makeupChanged && !otherChanges.length) return true;

  if (enabled && curChanged && (!Number.isInteger(value) || value < 1 || value > 1000)) {
    input.focus();
    alert('请输入 1 到 1000 的整数' + (mode === 'strict' ? '天数' : '学习量'));
    return false;
  }

  flushPendingVocabCommit();
  const ui = studyUI(sid, data);
  if (otherChanges.length) {
    try {
      const decks = await Promise.all(otherChanges.map(x => loadSubjectData(x.value)));
      otherChanges.forEach((x, i) => setPlanMembership(x.value, decks[i], x.checked));
    } catch (e) {
      alert('读取学科失败，请重试。' + e.message);
      return false;
    }
  }
  if (curChanged) {
    if (enabled) setStudyMode(sid, data, mode, value);
    else setPlanMembership(sid, data, false);
  }
  if (makeupEl) {
    cfg.showMakeup = makeupEl.checked;
    cfg.prefAt = Date.now();
  }
  if (curChanged) {
    if (!enabled || mode === 'strict' || Number(ui.day?.slice(1)) < (cfg.since || 1) || !/^d\d+$/.test(ui.day)) ui.day = 'd' + p.plan.lastActiveDay;
    ui.sub = 'all';
    if (data.questions) ui.view = 'plan';
    else ui.mode = 'card';
    dayDrawerOpen = true;
  }
  scheduleFormDirty = false;
  buildBottomCarousel();
  updateBottomCarouselActive(true, true);
  saveState();
  if (curChanged) rebuildCurrentQueue(false);
  else renderCurrentSubject();
  showKeyToast('学习计划已自动保存', 'ok');
  return true;
}

async function saveScheduleForm() {
  if (await applyScheduleFormIfDirty()) {
    document.getElementById('settingsModal')?.classList.remove('open');
  }
}

function quickJoinCurrentPlan() {
  const sid = state.subject, data = DATA_CACHE[sid];
  if (!data || inStudyPlan(sid)) return;
  flushPendingVocabCommit();
  setPlanMembership(sid, data, true);
  const p = studyProgress(sid, data);
  const ui = studyUI(sid, data);
  ui.day = 'd' + p.plan.lastActiveDay;
  dayDrawerOpen = true;
  buildBottomCarousel();
  updateBottomCarouselActive(true, true);
  saveState();
  rebuildCurrentQueue(false);
  const mTxt = p.schedule.mode === 'strict' ? '严格顺延模式' : '自由记忆模式';
  showKeyToast(`已加入学习计划（${mTxt}）`, 'ok');
}

function quickLeaveCurrentPlan() {
  const sid = state.subject, data = DATA_CACHE[sid];
  if (!data || !inStudyPlan(sid)) return;
  flushPendingVocabCommit();
  setPlanMembership(sid, data, false);
  buildBottomCarousel();
  updateBottomCarouselActive(true, true);
  saveState();
  rebuildCurrentQueue(false);
  showKeyToast('已退出本库学习计划', 'ok');
}

// A running session crosses midnight into today's queue. Cold starts still
// open yesterday's report. Drain a pending grade before changing its plan.
// NEVER yank the user out of an active reading exam, practice exam, or handwriting canvas at 00:00!
let rollingStudyDate = false;
let midnightDeferNoticeDate = '';
function isInActiveExamOrHandwriting() {
  if (typeof isReadingStudioFullscreen === 'function' && isReadingStudioFullscreen()) return true;
  if (document.body.classList.contains('reading-fs') ||
      document.body.classList.contains('pe-fs') ||
      document.body.classList.contains('pe-ink-mode') ||
      document.body.classList.contains('ink-work')) return true;
  const sid = state.subject, data = DATA_CACHE[sid];
  const ui = data && studyUI(sid, data);
  const hasPaper = Boolean(document.querySelector('#stage .cet-paper'));
  if (hasPaper && ((typeof isVocabSubject === 'function' && isVocabSubject() && ui?.mode === 'reading') ||
      (typeof isVocabSubject === 'function' && !isVocabSubject() && ui?.view === 'exam'))) {
    return true;
  }
  return false;
}
function checkStudyDate() {
  if (rollingStudyDate) return false;
  const sid = state.subject, data = DATA_CACHE[sid];
  const ui = data && studyUI(sid, data);
  const today = getTodayDateStr();
  if (!ui?.openDate || ui.openDate === today) return false;
  if (isInActiveExamOrHandwriting()) {
    if (midnightDeferNoticeDate !== today) {
      midnightDeferNoticeDate = today;
      if (typeof showKeyToast === 'function') {
        showKeyToast('🌙 已跨入新的一天，当前试卷不受打断（退出试卷后自动同步今日计划）', '');
      }
    }
    return false;
  }
  rollingStudyDate = true;
  try {
    flushPendingVocabCommit();
    const resume = ui.mode === 'card' && historyCursor < 0 && queue[0]
      ? { uid: queue[0].uid, cardMode, waitingNext } : null;
    if (!applyDailyFirstOpenBehavior(sid, data, true)) return false;
    rebuildCurrentQueue(false, resume);
    return true;
  } finally {
    rollingStudyDate = false;
  }
}

// The OS may suspend all timers. Reconcile before handling the very first
// physical key or tap and never grade a replacement card the user hasn't seen.
function prepareStudyInput() {
  const before = historyCursor >= 0 ? vocabHistory[historyCursor]?.item : queue[0];
  const pending = !!pendingCommit;
  if (!checkStudyDate()) return true;
  if (pending || (before && queue[0] && (before.uid || before.id) === (queue[0].uid || queue[0].id))) return true;
  showKeyToast('已切换至今日计划，请查看当前内容', '');
  return false;
}

let studyMidnightTimer;
function scheduleStudyMidnight() {
  clearTimeout(studyMidnightTimer);
  const next = new Date();
  next.setHours(24, 0, 0, 0);
  studyMidnightTimer = setTimeout(resumeStudyClock, Math.max(50, next.getTime() - Date.now() + 30));
}
function resumeStudyClock() {
  if (document.hidden) return;
  checkStudyDate();
  scheduleStudyMidnight();
}
document.addEventListener('visibilitychange', resumeStudyClock);
window.addEventListener('focus', resumeStudyClock);
window.addEventListener('pageshow', resumeStudyClock);
scheduleStudyMidnight();

function extendFreeQueue() {
  const sid = state.subject, data = DATA_CACHE[sid], p = studyProgress(sid, data);
  const plan = p.plan, rec = plan.days[plan.lastActiveDay];
  const used = new Set([...rec.newIds, ...rec.revIds]);
  const ids = studyIds(data);
  const due = computeDueReviewIdsForDay(p, new Set(ids), plan.lastActiveDay).filter(id => !used.has(id));
  const reviews = due.slice(0, p.schedule.daily);
  const fresh = ids.filter(id => !used.has(id) && !p.srs[id]?.firstDay).slice(0, p.schedule.daily - reviews.length);
  if (!reviews.length && !fresh.length) {
    const extra = ids.filter(id => !used.has(id) && !rec.newDone[id] && !rec.revDone[id])
      .sort((a,b)=>p.srs[a].dueDay - p.srs[b].dueDay);
    reviews.push(...extra.slice(0,p.schedule.daily));
  }
  if (!reviews.length && !fresh.length) return showKeyToast('全库今天已刷完', 'ok');
  rec.revIds.push(...reviews);
  rec.newIds.push(...fresh);
  studyUI(sid, data).sub = 'all';
  saveState();
  rebuildCurrentQueue(false);
}
