/* DingDeck (叮卡·全科词题速刷台) — Adaptive Ebbinghaus SRS & Dynamic Rollover Plan Engine
 * - Unified memory curve for BOTH vocabulary decks and multi-subject exam banks (Math I / Control 816 / Politics)
 * - Ebbinghaus intervals: Clean OK [+1, +3, +7, +15, +30] days; Fuzzy-recovered [+1, +2, +4, +8, +15] days; Forgot -> stage 1 (+1 day)
 * - Dynamic calendar-day plan rollover: unlearned new words smoothly roll into next day's new quota, pushing excess words into newly generated overdue days (Day N+1, ...)
 * - Clean capability hook `window.DingDeckCapabilities.canMakeupPastDay` reserved for future past-day makeup & live rebalance without coupling any UI
 */

const SRS_INTERVALS_OK = [1, 3, 7, 15, 30];
const SRS_INTERVALS_MID = [1, 2, 4, 8, 15];

// Policy hook reserved for future entitlement/account expansion (defaults to read-only historical archive)
window.DingDeckCapabilities = Object.assign({
  canMakeupPastDay(_subjectId, _dayNum) {
    return false;
  },
}, window.DingDeckCapabilities || {});

// Session-level trackers (reset per queue rebuild / day) to distinguish first-try OK vs recovered-from-fuzzy/wrong
const _srsSessionWrong = new Set();
const _srsSessionFuzzy = new Set();

function getTodayDateStr() {
  if (typeof window.__DINGDECK_MOCK_DATE === "string" && /^\d{4}-\d{2}-\d{2}$/.test(window.__DINGDECK_MOCK_DATE)) {
    return window.__DINGDECK_MOCK_DATE;
  }
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseLocalYmd(ymd) {
  const parts = String(ymd || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return new Date();
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function addDaysYmd(ymd, deltaDays) {
  const d = parseLocalYmd(ymd);
  d.setDate(d.getDate() + (Number(deltaDays) || 0));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function diffCalendarDays(startYmd, endYmd) {
  const a = parseLocalYmd(startYmd);
  const b = parseLocalYmd(endYmd);
  const diff = Math.round((b.getTime() - a.getTime()) / 86400000);
  return Math.max(0, diff);
}

function resetSrsSessionTrackers() {
  _srsSessionWrong.clear();
  _srsSessionFuzzy.clear();
}

function ensureVocabSrsSchema(sid) {
  if (!state.vocabProg[sid]) {
    state.vocabProg[sid] = { mastered: {}, wrong: {}, fuzzy: {}, dayDone: {}, history: {}, srs: {}, plan: null };
  }
  const prog = state.vocabProg[sid];
  if (!prog.mastered || typeof prog.mastered !== "object") prog.mastered = {};
  if (!prog.wrong || typeof prog.wrong !== "object") prog.wrong = {};
  if (!prog.fuzzy || typeof prog.fuzzy !== "object") prog.fuzzy = {};
  if (!prog.dayDone || typeof prog.dayDone !== "object") prog.dayDone = {};
  if (!prog.history || typeof prog.history !== "object") prog.history = {};
  if (!prog.srs || typeof prog.srs !== "object") prog.srs = {};
  return prog;
}

function getAllVocabUids(data) {
  if (!data || !Array.isArray(data.vocab)) return [];
  return data.vocab.map(x => "v_" + x.r);
}

function getVocabMapByUid(data) {
  const map = new Map();
  if (data && Array.isArray(data.vocab)) {
    data.vocab.forEach(x => map.set("v_" + x.r, x));
  }
  if (data && Array.isArray(data.poly)) {
    data.poly.forEach(x => map.set("p_" + x.r, x));
  }
  return map;
}

function getCurrentPlanDayNum(plan) {
  if (!plan || !plan.startDate) return 1;
  const today = getTodayDateStr();
  const elapsed = diffCalendarDays(plan.startDate, today);
  return Math.max(1, elapsed + 1);
}

/**
 * Ensures the subject's dynamic day plan exists, migrates any legacy mastered progress cleanly,
 * seals elapsed past days, and materializes today's review + rolled-over new word pools.
 */
function ensureVocabPlan(sid, data) {
  const prog = ensureVocabSrsSchema(sid);
  if (!data || !Array.isArray(data.vocab) || !data.vocab.length) return null;

  const todayStr = getTodayDateStr();
  const step = Math.max(10, Number(state.daily) || 200);
  const allUids = getAllVocabUids(data);
  const N = allUids.length;
  const baseDays = Math.max(1, Math.ceil(N / step));
  const validUidSet = new Set(allUids);

  if (!prog.plan || typeof prog.plan !== "object" || !prog.plan.startDate) {
    const firstNewIds = allUids.slice(0, Math.min(step, N));
    const newDone = {};
    const now = Date.now();
    // Migrate legacy mastered progress seamlessly into Day 1 + SRS stage 1
    firstNewIds.forEach(uid => {
      if (prog.mastered[uid]) {
        newDone[uid] = 1;
        if (!prog.srs[uid]) {
          prog.srs[uid] = {
            stage: 1,
            dueDay: 2,
            firstDay: 1,
            lastDay: 1,
            lapses: prog.wrong[uid] ? 1 : 0,
            fuzzyCount: prog.fuzzy[uid] ? 1 : 0,
            lastLevel: "ok",
            updatedAt: now,
          };
        }
      }
    });
    // Also migrate any mastered words beyond Day 1 into SRS so they aren't re-assigned as brand-new
    allUids.forEach(uid => {
      if (prog.mastered[uid] && !prog.srs[uid]) {
        prog.srs[uid] = {
          stage: 1,
          dueDay: 2,
          firstDay: 1,
          lastDay: 1,
          lapses: prog.wrong[uid] ? 1 : 0,
          fuzzyCount: prog.fuzzy[uid] ? 1 : 0,
          lastLevel: "ok",
          updatedAt: now,
        };
      }
    });

    prog.plan = {
      startDate: todayStr,
      dailyStep: step,
      baseDays,
      lastActiveDay: 1,
      days: {
        "1": {
          dayNum: 1,
          date: todayStr,
          newTarget: firstNewIds.length,
          revTarget: 0,
          newIds: firstNewIds,
          revIds: [],
          newDone,
          revDone: {},
          isOverdueDay: false,
          sealed: false,
        },
      },
    };
    return prog.plan;
  }

  const plan = prog.plan;
  if (!plan.days || typeof plan.days !== "object") plan.days = {};
  plan.baseDays = baseDays;

  const curDayNum = getCurrentPlanDayNum(plan);
  // If user has been away > 30 days with 0 progress on Day 1, rebase startDate cleanly
  const hasAnyLearned = Object.keys(prog.srs).some(u => prog.srs[u] && prog.srs[u].firstDay > 0);
  if (!hasAnyLearned && curDayNum > 1) {
    plan.startDate = todayStr;
    plan.dailyStep = step;
    plan.lastActiveDay = 1;
    const firstNewIds = allUids.slice(0, Math.min(step, N));
    plan.days = {
      "1": {
        dayNum: 1,
        date: todayStr,
        newTarget: firstNewIds.length,
        revTarget: 0,
        newIds: firstNewIds,
        revIds: [],
        newDone: {},
        revDone: {},
        isOverdueDay: false,
        sealed: false,
      },
    };
    return plan;
  }

  // Seal all past days (< curDayNum) and materialize any missed days cleanly (capped to avoid runaway loops)
  const effectiveCurDay = Math.min(curDayNum, Math.max(plan.lastActiveDay || 1, 1) + 45);
  for (let d = 1; d < effectiveCurDay; d++) {
    const dk = String(d);
    if (!plan.days[dk]) {
      // User skipped this day completely -> seal as missed day (0/target)
      const revIds = computeDueReviewIdsForDay(prog, validUidSet, d);
      const unlearned = computeUnlearnedIds(prog, allUids);
      const newIds = unlearned.slice(0, Math.min(step, unlearned.length));
      plan.days[dk] = {
        dayNum: d,
        date: addDaysYmd(plan.startDate, d - 1),
        newTarget: newIds.length,
        revTarget: revIds.length,
        newIds,
        revIds,
        newDone: {},
        revDone: {},
        isOverdueDay: d > baseDays,
        sealed: true,
      };
    } else {
      plan.days[dk].sealed = true;
      plan.days[dk].isOverdueDay = d > baseDays;
    }
  }

  // Ensure TODAY's day record exists (and adapt if user changed dailyStep before studying today)
  const todayKey = String(effectiveCurDay);
  if (!plan.days[todayKey]) {
    const revIds = computeDueReviewIdsForDay(prog, validUidSet, effectiveCurDay);
    const unlearned = computeUnlearnedIds(prog, allUids);
    const newIds = unlearned.slice(0, Math.min(step, unlearned.length));
    plan.days[todayKey] = {
      dayNum: effectiveCurDay,
      date: addDaysYmd(plan.startDate, effectiveCurDay - 1),
      newTarget: newIds.length,
      revTarget: revIds.length,
      newIds,
      revIds,
      newDone: {},
      revDone: {},
      isOverdueDay: effectiveCurDay > baseDays,
      sealed: false,
    };
  } else {
    const td = plan.days[todayKey];
    td.sealed = false;
    td.isOverdueDay = effectiveCurDay > baseDays;
    // If user changed dailyStep setting, dynamically adjust today's unstudied new tail
    if (plan.dailyStep !== step) {
      const doneNewList = td.newIds.filter(u => td.newDone && td.newDone[u]);
      const doneSet = new Set(doneNewList);
      const unlearned = computeUnlearnedIds(prog, allUids).filter(u => !doneSet.has(u));
      const needed = Math.max(0, step - doneNewList.length);
      td.newIds = doneNewList.concat(unlearned.slice(0, needed));
      td.newTarget = td.newIds.length;
    }
  }
  plan.dailyStep = step;
  plan.lastActiveDay = effectiveCurDay;
  return plan;
}

function computeDueReviewIdsForDay(prog, validUidSet, dayNum) {
  const due = [];
  const srs = prog.srs || {};
  Object.keys(srs).forEach(uid => {
    if (!validUidSet.has(uid)) return;
    const rec = srs[uid];
    if (!rec || !rec.firstDay) return;
    if (rec.firstDay < dayNum && rec.dueDay <= dayNum && rec.lastDay < dayNum) {
      due.push({ uid, dueDay: rec.dueDay, lapses: rec.lapses || 0, stage: rec.stage || 1 });
    }
  });
  // Prioritize most overdue & weakest (highest lapses / lowest stage) first
  due.sort((a, b) => (a.dueDay - b.dueDay) || (b.lapses - a.lapses) || (a.stage - b.stage));
  return due.map(x => x.uid);
}

function computeUnlearnedIds(prog, allUids) {
  const srs = prog.srs || {};
  return allUids.filter(uid => !srs[uid] || !srs[uid].firstDay);
}

function getDayCompletionMetrics(dayRec, isPast, isToday, isOverdueDay) {
  const newTarget = Number(dayRec.newTarget) || 0;
  const revTarget = Number(dayRec.revTarget) || 0;
  const newDone = dayRec.newDone ? Object.keys(dayRec.newDone).length : 0;
  const revDone = dayRec.revDone ? Object.keys(dayRec.revDone).length : 0;
  const totalTarget = newTarget + revTarget;
  const totalDone = newDone + revDone;
  const ratio = totalTarget > 0 ? (totalDone / totalTarget) : 1;

  let status = "future";
  if (isPast) {
    if (totalTarget === 0 || ratio >= 1) status = "done";
    else if (ratio >= 0.5) status = "mid";
    else status = "low";
  } else if (isToday) {
    if (totalTarget > 0 && totalDone >= totalTarget) status = "done";
    else if (isOverdueDay) status = "overdue";
    else status = "today";
  } else {
    status = isOverdueDay ? "overdue" : "future";
  }

  // Detailed split label (for top-left green box & desktop crumb)
  let detailLabel = "";
  if (isPast || isToday) {
    if (revTarget > 0 && newTarget > 0) detailLabel = `复${revDone}/${revTarget}+新${newDone}/${newTarget}`;
    else if (revTarget > 0) detailLabel = `复${revDone}/${revTarget}`;
    else detailLabel = `新${newDone}/${newTarget}`;
  } else {
    if (isOverdueDay) {
      if (revTarget > 0 && newTarget > 0) detailLabel = `复${revTarget}+延${newTarget}`;
      else if (newTarget > 0) detailLabel = `顺延${newTarget}`;
      else detailLabel = `延复${revTarget}`;
    } else {
      if (revTarget > 0 && newTarget > 0) detailLabel = `复${revTarget}+新${newTarget}`;
      else if (newTarget > 0) detailLabel = `新${newTarget}`;
      else detailLabel = `复${revTarget}`;
    }
  }

  // Merged summary label (for blue Day pill & desktop sidebar badge)
  let pillSub = "";
  if (isPast || isToday) {
    pillSub = (status === "done" && totalTarget > 0) ? `✓ ${totalDone}/${totalTarget}` : `${totalDone}/${totalTarget}`;
  } else {
    pillSub = detailLabel;
  }

  return { newTarget, revTarget, newDone, revDone, totalTarget, totalDone, ratio, status, detailLabel, pillSub };
}

/**
 * Builds the complete dynamic day-plan tabs for a vocab subject,
 * including sealed past days (colored by completion ratio), active Today,
 * projected future normal days, and dynamically generated orange-dashed Overdue days!
 */
function buildDynamicVocabDayTabs(sid, data) {
  const plan = ensureVocabPlan(sid, data);
  const prog = ensureVocabSrsSchema(sid);
  const allUids = getAllVocabUids(data);
  const N = allUids.length;
  const step = Math.max(10, Number(state.daily) || 200);
  const baseDays = Math.max(1, Math.ceil(N / step));
  const curDayNum = plan ? (plan.lastActiveDay || 1) : 1;

  const dayTabs = [];
  let overdueDayCount = 0;

  // 1. Past days (1 .. curDayNum - 1) & Today (curDayNum)
  for (let d = 1; d <= curDayNum; d++) {
    const rec = plan.days[String(d)];
    if (!rec) continue;
    const isPast = d < curDayNum;
    const isToday = d === curDayNum;
    const isOverdueDay = d > baseDays;
    if (isOverdueDay) overdueDayCount++;
    const m = getDayCompletionMetrics(rec, isPast, isToday, isOverdueDay);
    dayTabs.push({
      id: "d" + d,
      dayNum: d,
      title: "Day " + d,
      sub: m.pillSub,
      detailLabel: m.detailLabel,
      status: m.status,
      isPast,
      isToday,
      isFuture: false,
      isOverdueDay,
      newIds: rec.newIds || [],
      revIds: rec.revIds || [],
      metrics: m,
    });
  }

  // 2. Project future days dynamically from remaining unlearned words (not yet learned AND not in today's newIds)
  const todayRec = plan.days[String(curDayNum)];
  const todayAssignedNewSet = new Set((todayRec && todayRec.newIds) || []);
  const remainingUnlearned = computeUnlearnedIds(prog, allUids).filter(uid => !todayAssignedNewSet.has(uid));

  // Estimate future daily reviews gently (words due on day d + expected +1 review from previous day's new words)
  const futureNewDays = Math.ceil(remainingUnlearned.length / step);
  let cursor = 0;
  let prevDayNewCount = (todayRec && todayRec.newTarget) || 0;
  // Cap rendered future tabs to keep huge 6958-word decks snappy while always showing overdue rollover days clearly
  const maxFutureRender = Math.min(futureNewDays, 40);

  for (let offset = 1; offset <= maxFutureRender; offset++) {
    const d = curDayNum + offset;
    const slice = remainingUnlearned.slice(cursor, cursor + step);
    cursor += slice.length;
    const isOverdueDay = d > baseDays;
    if (isOverdueDay) overdueDayCount++;

    // Count actual scheduled SRS reviews due on day d + expected next-day review from day d-1's new words
    let scheduledDue = 0;
    Object.keys(prog.srs || {}).forEach(uid => {
      const r = prog.srs[uid];
      if (r && r.firstDay && r.dueDay === d) scheduledDue++;
    });
    const estRev = scheduledDue + (offset === 1 ? Math.max(0, prevDayNewCount - (todayRec ? Object.keys(todayRec.newDone || {}).length : 0)) : prevDayNewCount);
    const projRec = {
      dayNum: d,
      newTarget: slice.length,
      revTarget: estRev,
      newDone: {},
      revDone: {},
    };
    const m = getDayCompletionMetrics(projRec, false, false, isOverdueDay);
    dayTabs.push({
      id: "d" + d,
      dayNum: d,
      title: "Day " + d,
      sub: m.pillSub,
      detailLabel: m.detailLabel,
      status: m.status,
      isPast: false,
      isToday: false,
      isFuture: true,
      isOverdueDay,
      newIds: slice,
      revIds: [],
      metrics: m,
    });
    prevDayNewCount = slice.length;
  }

  // Final review tail day (Day last+1 终复)
  const totalScheduledDays = curDayNum + futureNewDays;
  const finalDayNum = totalScheduledDays + 1;
  const isFinalOverdue = totalScheduledDays > baseDays;
  const wrongCnt = Object.keys(prog.wrong || {}).length;
  dayTabs.push({
    id: "d_final",
    dayNum: finalDayNum,
    title: `Day ${finalDayNum} 终复`,
    sub: `总复+错词`,
    detailLabel: `记忆总复+错词(${wrongCnt})`,
    status: isFinalOverdue ? "overdue" : "future",
    isPast: false,
    isToday: false,
    isFuture: true,
    isOverdueDay: isFinalOverdue,
    isFinalReview: true,
    includeWrong: true,
    newIds: [],
    revIds: [],
    metrics: { newTarget: 0, revTarget: wrongCnt, newDone: 0, revDone: 0, totalTarget: wrongCnt, totalDone: 0, ratio: 0, status: isFinalOverdue ? "overdue" : "future" },
  });

  const allTab = { id: "all", title: "全量降序", sub: `${N}词`, detailLabel: `${N}词`, status: "neutral", isAll: true };
  const polyTab = (data.poly && data.poly.length) ? { id: "poly", title: "熟词僻义", sub: data.poly.length + "组", detailLabel: data.poly.length + "组", status: "neutral" } : null;
  const wrongTab = { id: "wrong", title: "错词本", sub: wrongCnt + "词", detailLabel: wrongCnt + "词", status: wrongCnt ? "low" : "neutral" };

  let tabs;
  if (data.fullMode) {
    tabs = [allTab, wrongTab];
    if (polyTab) tabs.push(polyTab);
    tabs = tabs.concat(dayTabs);
  } else {
    tabs = dayTabs.concat([allTab]);
    if (polyTab) tabs.push(polyTab);
    tabs.push(wrongTab);
  }

  return {
    tabs,
    planMeta: {
      baseDays,
      curDayNum,
      totalDays: totalScheduledDays,
      overdueCount: Math.max(0, totalScheduledDays - baseDays),
      startDate: plan ? plan.startDate : getTodayDateStr(),
    },
  };
}

/**
 * Interleaves review items and new items smoothly (proportional mixing) so the learner
 * reviews previously learned words organically while absorbing new words!
 */
function interleaveRevAndNew(revItems, newItems) {
  const rLen = revItems.length;
  const nLen = newItems.length;
  if (!rLen) return newItems.slice();
  if (!nLen) return revItems.slice();
  const out = [];
  const total = rLen + nLen;
  let ri = 0, ni = 0, rAcc = 0;
  for (let i = 0; i < total; i++) {
    rAcc += rLen;
    if (rAcc >= total && ri < rLen) {
      out.push(revItems[ri++]);
      rAcc -= total;
    } else if (ni < nLen) {
      out.push(newItems[ni++]);
    } else if (ri < rLen) {
      out.push(revItems[ri++]);
    }
  }
  return out;
}

/**
 * Records a vocab study rating into the adaptive Ebbinghaus SRS engine & daily ledger.
 * Returns a snapshot object so undoLastVocab() can cleanly revert every field.
 */
function recordVocabSrsRating(sid, data, item, level, activeDayNum) {
  const prog = ensureVocabSrsSchema(sid);
  const plan = ensureVocabPlan(sid, data);
  const uid = item.uid;
  const curDayNum = plan ? (plan.lastActiveDay || 1) : 1;
  const targetDayNum = activeDayNum || curDayNum;
  const dayRec = plan && plan.days ? plan.days[String(targetDayNum)] : null;

  const prevSrs = prog.srs[uid] ? Object.assign({}, prog.srs[uid]) : null;
  const prevNewDone = !!(dayRec && dayRec.newDone && dayRec.newDone[uid]);
  const prevRevDone = !!(dayRec && dayRec.revDone && dayRec.revDone[uid]);
  const hadSessionWrong = _srsSessionWrong.has(uid);
  const hadSessionFuzzy = _srsSessionFuzzy.has(uid);

  if (level === "no") {
    _srsSessionWrong.add(uid);
    const base = prevSrs || { stage: 0, dueDay: targetDayNum + 1, firstDay: 0, lastDay: 0, lapses: 0, fuzzyCount: 0 };
    prog.srs[uid] = {
      stage: 0,
      dueDay: targetDayNum + 1,
      firstDay: base.firstDay || 0,
      lastDay: targetDayNum,
      lapses: (base.lapses || 0) + 1,
      fuzzyCount: base.fuzzyCount || 0,
      lastLevel: "no",
      updatedAt: Date.now(),
    };
  } else if (level === "mid") {
    _srsSessionFuzzy.add(uid);
    const base = prevSrs || { stage: 0, dueDay: targetDayNum + 1, firstDay: 0, lastDay: 0, lapses: 0, fuzzyCount: 0 };
    prog.srs[uid] = {
      stage: base.stage || 0,
      dueDay: targetDayNum + 1,
      firstDay: base.firstDay || 0,
      lastDay: targetDayNum,
      lapses: base.lapses || 0,
      fuzzyCount: (base.fuzzyCount || 0) + 1,
      lastLevel: "mid",
      updatedAt: Date.now(),
    };
  } else if (level === "ok") {
    const prevStage = (prevSrs && prevSrs.stage) ? prevSrs.stage : 0;
    let nextStage = 1;
    let interval = 1;
    let finalLevel = "ok";

    if (hadSessionWrong) {
      nextStage = 1;
      interval = 1;
      finalLevel = "no";
    } else if (hadSessionFuzzy) {
      nextStage = Math.min(SRS_INTERVALS_MID.length, Math.max(1, prevStage + (prevStage === 0 ? 1 : 0)));
      interval = SRS_INTERVALS_MID[nextStage - 1];
      finalLevel = "mid";
    } else {
      nextStage = Math.min(SRS_INTERVALS_OK.length, prevStage + 1);
      interval = SRS_INTERVALS_OK[nextStage - 1];
      finalLevel = "ok";
    }

    prog.srs[uid] = {
      stage: nextStage,
      dueDay: targetDayNum + interval,
      firstDay: (prevSrs && prevSrs.firstDay) ? prevSrs.firstDay : targetDayNum,
      lastDay: targetDayNum,
      lapses: (prevSrs && prevSrs.lapses) || 0,
      fuzzyCount: (prevSrs && prevSrs.fuzzyCount) || 0,
      lastLevel: finalLevel,
      updatedAt: Date.now(),
    };

    // Update daily ledger (separating review vs new completions!)
    if (dayRec) {
      if (!dayRec.newDone) dayRec.newDone = {};
      if (!dayRec.revDone) dayRec.revDone = {};
      if (item.kind === "rev" || (dayRec.revIds && dayRec.revIds.includes(uid))) {
        dayRec.revDone[uid] = 1;
      } else if (item.kind === "new" || (dayRec.newIds && dayRec.newIds.includes(uid))) {
        dayRec.newDone[uid] = 1;
      }
    }
    _srsSessionWrong.delete(uid);
    _srsSessionFuzzy.delete(uid);

    // If future capability enabled makeup on a past day, automatically rebalance downstream rollover!
    if (targetDayNum < curDayNum && window.DingDeckCapabilities.canMakeupPastDay(sid, targetDayNum)) {
      rebalancePlanAfterMakeup(sid, targetDayNum, data);
    }
  }

  return {
    targetDayNum,
    prevSrs,
    prevNewDone,
    prevRevDone,
    hadSessionWrong,
    hadSessionFuzzy,
  };
}

function revertVocabSrsRating(sid, uid, snap) {
  if (!snap) return;
  const prog = ensureVocabSrsSchema(sid);
  if (snap.prevSrs) prog.srs[uid] = snap.prevSrs;
  else delete prog.srs[uid];

  const dayRec = prog.plan && prog.plan.days ? prog.plan.days[String(snap.targetDayNum)] : null;
  if (dayRec) {
    if (dayRec.newDone) {
      if (snap.prevNewDone) dayRec.newDone[uid] = 1;
      else delete dayRec.newDone[uid];
    }
    if (dayRec.revDone) {
      if (snap.prevRevDone) dayRec.revDone[uid] = 1;
      else delete dayRec.revDone[uid];
    }
  }
  if (snap.hadSessionWrong) _srsSessionWrong.add(uid); else _srsSessionWrong.delete(uid);
  if (snap.hadSessionFuzzy) _srsSessionFuzzy.add(uid); else _srsSessionFuzzy.delete(uid);
}

/**
 * Future-ready engine hook: when a past day receives makeup study via `DingDeckCapabilities.canMakeupPastDay`,
 * remove newly completed words from Today's unstudied newIds and pull fresh unlearned words forward so
 * downstream overdue days immediately shrink in real time!
 */
function rebalancePlanAfterMakeup(sid, makeupDayNum, data) {
  const prog = ensureVocabSrsSchema(sid);
  const plan = prog.plan;
  if (!plan || !plan.days) return;
  const curDayNum = plan.lastActiveDay || 1;
  if (makeupDayNum >= curDayNum) return;

  const todayRec = plan.days[String(curDayNum)];
  if (!todayRec) return;
  const allUids = getAllVocabUids(data);
  const step = Math.max(10, Number(state.daily) || 200);
  const srs = prog.srs || {};

  // Remove any word from today's unstudied newIds that was just mastered in the makeup day
  const keptNew = (todayRec.newIds || []).filter(uid => {
    if (todayRec.newDone && todayRec.newDone[uid]) return true;
    return !(srs[uid] && srs[uid].firstDay && srs[uid].firstDay < curDayNum);
  });
  const keptSet = new Set(keptNew);
  const freshUnlearned = computeUnlearnedIds(prog, allUids).filter(uid => !keptSet.has(uid));
  const needMore = Math.max(0, step - keptNew.length);
  todayRec.newIds = keptNew.concat(freshUnlearned.slice(0, needMore));
  todayRec.newTarget = todayRec.newIds.length;
}

function getVocabSrsBadgeInfo(sid, uid, kind, curDayNum) {
  const prog = state.vocabProg[sid];
  const rec = prog && prog.srs ? prog.srs[uid] : null;
  if (!rec || !rec.firstDay) {
    return { text: kind === "poly" ? "熟词僻义" : "今日新词", cls: "tag-new" };
  }
  const stg = Math.max(1, rec.stage || 1);
  const daysLeft = Math.max(0, (rec.dueDay || curDayNum) - curDayNum);
  if (kind === "rev" || (rec.dueDay <= curDayNum && rec.lastDay < curDayNum)) {
    return { text: `记忆复习 · Lv.${stg}`, cls: "tag-rev" };
  }
  return { text: daysLeft > 0 ? `已巩固 Lv.${stg} · ${daysLeft}天后复` : `记忆 Lv.${stg}`, cls: "tag-srs" };
}

/* ==================== QUIZ SRS ENGINE (Math1 / Control816 / Politics) ==================== */
function ensureQuizSrsState(sid) {
  if (!state.quizProg[sid]) state.quizProg[sid] = { done: {}, wrong: {}, srs: {}, startDate: getTodayDateStr() };
  const prog = state.quizProg[sid];
  if (!prog.done) prog.done = {};
  if (!prog.wrong) prog.wrong = {};
  if (!prog.srs || typeof prog.srs !== "object") prog.srs = {};
  if (!prog.startDate) {
    prog.startDate = getTodayDateStr();
    const now = Date.now();
    // Gracefully migrate previously done questions to stage 1
    Object.keys(prog.done).forEach(qid => {
      if (!prog.srs[qid]) {
        prog.srs[qid] = { stage: 1, dueDay: 2, firstDay: 1, lastDay: 1, lapses: prog.wrong[qid] ? 1 : 0, lastLevel: "ok", updatedAt: now };
      }
    });
  }
  return prog;
}

function getQuizCurrentDayNum(sid) {
  const prog = ensureQuizSrsState(sid);
  return Math.max(1, diffCalendarDays(prog.startDate, getTodayDateStr()) + 1);
}

function recordQuizSrsOutcome(sid, qid, isOk) {
  const prog = ensureQuizSrsState(sid);
  const curDay = getQuizCurrentDayNum(sid);
  const prev = prog.srs[qid];
  if (isOk) {
    const nextStage = Math.min(SRS_INTERVALS_OK.length, ((prev && prev.stage) || 0) + 1);
    const interval = SRS_INTERVALS_OK[nextStage - 1];
    prog.srs[qid] = {
      stage: nextStage,
      dueDay: curDay + interval,
      firstDay: (prev && prev.firstDay) ? prev.firstDay : curDay,
      lastDay: curDay,
      lapses: (prev && prev.lapses) || 0,
      lastLevel: "ok",
      updatedAt: Date.now(),
    };
  } else {
    prog.srs[qid] = {
      stage: 1,
      dueDay: curDay + 1,
      firstDay: (prev && prev.firstDay) ? prev.firstDay : curDay,
      lastDay: curDay,
      lapses: ((prev && prev.lapses) || 0) + 1,
      lastLevel: "no",
      updatedAt: Date.now(),
    };
  }
}

function getQuizDueList(sid, data) {
  if (!data || !Array.isArray(data.questions)) return [];
  const prog = ensureQuizSrsState(sid);
  const curDay = getQuizCurrentDayNum(sid);
  const out = [];
  data.questions.forEach(q => {
    const rec = prog.srs[q.id];
    if (rec && rec.firstDay && rec.dueDay <= curDay && rec.lastDay < curDay) {
      out.push({ q, rec });
    }
  });
  out.sort((a, b) => (a.rec.dueDay - b.rec.dueDay) || ((b.rec.lapses || 0) - (a.rec.lapses || 0)));
  return out.map(x => x.q);
}

function getQuizSrsBadgeInfo(sid, qid) {
  const prog = ensureQuizSrsState(sid);
  const curDay = getQuizCurrentDayNum(sid);
  const rec = prog.srs[qid];
  if (!rec || !rec.firstDay) return { text: "新题首刷", cls: "tag-new" };
  const stg = Math.max(1, rec.stage || 1);
  if (rec.dueDay <= curDay && rec.lastDay < curDay) {
    return { text: `记忆到期 · Lv.${stg}`, cls: "tag-rev" };
  }
  const left = Math.max(0, (rec.dueDay || curDay) - curDay);
  return { text: left > 0 ? `记忆 Lv.${stg} · ${left}天后复` : `记忆 Lv.${stg}`, cls: "tag-srs" };
}

/* ==================== DAILY FIRST-OPEN AUTO-SELECT & AUTO-EXPAND ==================== */
function applyDailyFirstOpenBehavior(sid, data) {
  if (!data || data.type !== "vocab") return false;
  const plan = ensureVocabPlan(sid, data);
  if (!plan) return false;
  const todayStr = getTodayDateStr();
  const ui = state.vocabUI[sid];
  const curDayNum = plan.lastActiveDay || 1;
  const isNewDayOpen = state.lastAutoOpenDate !== todayStr;

  if (isNewDayOpen) {
    // Auto-jump to latest Day N when starting a new calendar day (for day-plan decks or if user already uses Day plans)
    if (!data.fullMode || (ui && /^d\d+$/.test(ui.day))) {
      ui.day = "d" + curDayNum;
      ui.sub = "all";
    }
    state.lastAutoOpenDate = todayStr;
    // Auto-expand the mobile day drawer on first open of the day (unless first-launch onboarding is running)
    const obDone = !!state.onboardingDone || (function () {
      try { return !!localStorage.getItem("dingdeck_onboarding_done_v2"); } catch (e) { return false; }
    })();
    if (obDone && typeof dayDrawerOpen !== "undefined") {
      dayDrawerOpen = true;
    }
    if (typeof saveState === "function") saveState();
    return true;
  }
  return false;
}
