function planTitle(tab, meta) {
  if (tab.passive) return '今日记录';
  if (meta.strict && tab.isFuture) return '今日计划 · 提前刷 Day ' + tab.displayDay;
  const offset = tab.dayNum - meta.curDayNum;
  return !offset ? '今日计划' : Math.abs(offset) + (offset < 0 ? ' 天前计划' : ' 天后计划');
}

function progressColor(m) {
  return m.ratio >= 1 ? '#10b981' : m.ratio >= .5 ? '#eab308' : '#ef4444';
}

function showPlanProgress(tab, meta) {
  const bar = document.getElementById('progBar');
  bar.style.background = '';
  if (!tab?.metrics) return;
  const m = tab.progress;
  if (tab.passive) {
    document.getElementById('progLabel').textContent='今日记录';
    document.getElementById('progNums').textContent='已学 '+m.totalDone+' 项 · 复习 '+m.revDone+' · 新学 '+m.newDone;
    bar.style.width='0%';
    return;
  }
  document.getElementById('progLabel').textContent = planTitle(tab, meta);
  document.getElementById('progNums').textContent = m.totalDone + ' / ' + m.totalTarget;
  bar.style.width = Math.min(100, 100 * m.ratio) + '%';
  bar.style.background = progressColor(m);
}

function dayToggleClass(tab) {
  if (!tab.progress || tab.passive) return '';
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

function quizDayButtons(data, desktop) {
  const { tab, tabs, planMeta } = quizStudyContext(data);
  if (planMeta.passive) return desktop ? '' : '<button class="pill-btn plan-invite" onclick="openSettings()">＋ 加入学习计划</button>';
  const name = desktop ? 'sb-plan-item' : 'day-pill';
  const banner = planMeta.overdueCount ? `<div class="day-rollover-note">原计划 ${planMeta.baseDays} 天 · 已顺延 +${planMeta.overdueCount} 天</div>` : '';
  const buttons = tabs.map(t => `<button class="${name} day-status-${t.status} ${t===tab?'active':''}" onclick="selectStudyDay('${t.id}')"><span class="day-pill-head">${t.title}${dayBadge(t)}</span><small>${t.sub}</small></button>`).join('');
  if (desktop) return banner + buttons;
  return `<button class="day-toggle-btn ${dayToggleClass(tab)} ${dayDrawerOpen?'open':''}" aria-expanded="${dayDrawerOpen}" onclick="toggleDayDrawer()">${tab.title} · ${tab.detailLabel}${dayBadge(tab)} <span class="arrow">▾</span></button>
    ${dayDrawerOpen ? '<div class="day-drawer">' + banner + '<div class="scroll-row">' + buttons + '</div></div>' : ''}`;
}

function showScheduleSettings() {
  const data = DATA_CACHE[state.subject];
  if (!data) return;
  const p = studyProgress(state.subject, data);
  ensureStudyPlan(state.subject, data);
  document.getElementById('scheduleName').textContent = data.name;
  document.getElementById('scheduleMode').value = p.schedule.mode;
  document.getElementById('makeupMark').checked = p.schedule.showMakeup !== false;
  document.getElementById('scheduleMember').checked=!!p.schedule.enrolled;
  document.getElementById('morePlans').open=false;
  document.getElementById('otherPlans').innerHTML=getAllSubjects().filter(x=>x.id!==state.subject).map(x=>
    `<label><input type="checkbox" value="${esc(x.id)}" ${inStudyPlan(x.id)?'checked':''} onchange="updatePlanHint()">${esc(x.label)}</label>`).join('');
  updateScheduleForm(false);
}

function updatePlanHint() {
  const current=document.getElementById('scheduleMember').checked;
  const total=document.querySelectorAll('#otherPlans input:checked').length+Number(current);
  document.getElementById('planCount').textContent='已选 '+total+' 个';
  const el=document.getElementById('scheduleHint');
  el.textContent=current?el.dataset.hint:'本库只记录实际学习量，不锁定、不顺延。勾选上方开关并保存即可开始计划。';
}
function enableThisPlan() {
  document.getElementById('scheduleMember').checked=true;
  updatePlanHint();
}

function updateScheduleForm(enroll=true) {
  const data = DATA_CACHE[state.subject], p = studyProgress(state.subject, data);
  const strict = document.getElementById('scheduleMode').value === 'strict';
  const input = document.getElementById('scheduleValue');
  document.getElementById('scheduleUnit').textContent = strict ? '几天刷完（含今天）' : '每日总量（复习 + 新学）';
  input.value = strict ? (p.schedule.enrolled?'':p.schedule.duration||'') : p.schedule.daily;
  input.placeholder = strict ? '输入天数' : '1–1000';
  const left = studyIds(data).filter(id => !p.srs[id]?.firstDay).length;
  document.getElementById('scheduleHint').dataset.hint = strict ?
    '还剩 ' + left + ' 个未学，按天分摊，另加到期复习。过去只读，未来可提前刷。' +
    (p.schedule.mode === 'strict' && p.schedule.enrolled ? ' 当前排至 Day ' + (p.schedule.end-(p.schedule.since||1)+1) + '，留空保留原计划。' : '') :
    '切换 Day 不换卡。补刷或提前刷同时计入今天和所选 Day，实际学习量只统计一次。';
  if (enroll) enableThisPlan(); else updatePlanHint();
}

async function saveScheduleForm() {
  flushPendingVocabCommit();
  const sid = state.subject, data = DATA_CACHE[sid], ui = studyUI(sid, data);
  const p = studyProgress(sid, data), cfg = p.schedule;
  const mode = document.getElementById('scheduleMode').value;
  const input = document.getElementById('scheduleValue');
  const enabled=document.getElementById('scheduleMember').checked;
  const changed=enabled!==cfg.enrolled || (enabled && (mode!==cfg.mode ||
    (mode==='strict' ? !!input.value : Number(input.value)!==cfg.daily)));
  const value=Number(input.value);
  if (enabled && changed && (!Number.isInteger(value) || value<1 || value>1000)) {
    input.focus();
    return alert('请输入 1 到 1000 的整数' + (mode === 'strict' ? '天数' : '学习量'));
  }
  const changes=[...document.querySelectorAll('#otherPlans input')].filter(x=>x.checked!==inStudyPlan(x.value));
  if (changes.length) {
    const button=document.querySelector('#scheduleForm button');
    button.disabled=true;
    try {
      const decks=await Promise.all(changes.map(x=>loadSubjectData(x.value)));
      if(state.subject!==sid || !document.getElementById('settingsModal').classList.contains('open'))return;
      changes.forEach((x,i)=>setPlanMembership(x.value,decks[i],x.checked));
    } catch(e) {alert('读取学科失败，请重试。'+e.message);return;}
    finally {button.disabled=false;}
  }
  if(changed) {
    if(enabled)setStudyMode(sid,data,mode,value);
    else setPlanMembership(sid,data,false);
  }
  cfg.showMakeup = document.getElementById('makeupMark').checked;
  cfg.prefAt = Date.now();
  if (changed) {
    if (!enabled || mode === 'strict' || Number(ui.day?.slice(1))<(cfg.since||1) || !/^d\d+$/.test(ui.day)) ui.day = 'd' + p.plan.lastActiveDay;
    ui.sub = 'all';
    if (data.questions) ui.view = 'plan';
    else ui.mode = 'card';
    dayDrawerOpen = true;
  }
  buildBottomCarousel();
  updateBottomCarouselActive(true,true);
  saveState();
  closeSettings();
  if (changed) rebuildCurrentQueue(false);
  else renderCurrentSubject();
  showKeyToast('已保存本库日程', 'ok');
}

// A running session crosses midnight into today's queue. Cold starts still
// open yesterday's report. Drain a pending grade before changing its plan.
let rollingStudyDate = false;
function checkStudyDate() {
  if (rollingStudyDate) return false;
  const sid = state.subject, data = DATA_CACHE[sid];
  const ui = data && studyUI(sid, data);
  if (!ui?.openDate || ui.openDate === getTodayDateStr()) return false;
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
