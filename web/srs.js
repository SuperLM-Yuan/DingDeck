// Adaptive SRS. Study plan and journal are in schedule.js.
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

// Golden 3:1 Flow Cadence: Low-frequency unfamiliar words first (75%), interleaved with
// high-frequency familiar "叮！秒懂" morale boosters (25%) every 4th card -> [低1,低2,低3,高1,...]
const _smartVocabCache = new WeakMap();
const _allUidsCache = new WeakMap();
const _vocabMapCache = new WeakMap();

function buildSmartLowFirstVocab(list) {
  if (!Array.isArray(list) || list.length <= 4) return (list || []).slice().reverse();
  const hit = _smartVocabCache.get(list);
  if (hit && hit.len === list.length) return hit.out;
  const sortedDesc = list.slice().sort((a, b) => (Number(a.r) || 0) - (Number(b.r) || 0));
  const n = sortedDesc.length;
  const highCount = Math.max(1, Math.floor(n * 0.25));
  const highPool = sortedDesc.slice(0, highCount);
  const lowPool = sortedDesc.slice(highCount).reverse();
  const out = [];
  let li = 0, hi = 0;
  while (li < lowPool.length || hi < highPool.length) {
    for (let k = 0; k < 3 && li < lowPool.length; k++) out.push(lowPool[li++]);
    if (hi < highPool.length) out.push(highPool[hi++]);
  }
  _smartVocabCache.set(list, { len: list.length, out });
  return out;
}

function getAllVocabUids(data) {
  if (!data || !Array.isArray(data.vocab)) return [];
  const hit = _allUidsCache.get(data);
  if (hit && hit.len === data.vocab.length) return hit.uids;
  const uids = buildSmartLowFirstVocab(data.vocab).map(x => "v_" + x.r);
  _allUidsCache.set(data, { len: data.vocab.length, uids });
  return uids;
}

function getVocabMapByUid(data) {
  if (!data) return new Map();
  const vLen = Array.isArray(data.vocab) ? data.vocab.length : 0;
  const pLen = Array.isArray(data.poly) ? data.poly.length : 0;
  const hit = _vocabMapCache.get(data);
  if (hit && hit.vLen === vLen && hit.pLen === pLen) return hit.map;
  const map = new Map();
  if (Array.isArray(data.vocab)) {
    data.vocab.forEach(x => map.set("v_" + x.r, x));
  }
  if (Array.isArray(data.poly)) {
    data.poly.forEach(x => map.set("p_" + x.r, x));
  }
  _vocabMapCache.set(data, { vLen, pLen, map });
  return map;
}

function getCurrentPlanDayNum(plan) {
  if (!plan || !plan.startDate) return 1;
  const today = getTodayDateStr();
  const elapsed = diffCalendarDays(plan.startDate, today);
  return Math.max(1, elapsed + 1);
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
function recordVocabSrsRating(sid, data, item, level, activeDayNum, stamp) {
  const prog = ensureVocabSrsSchema(sid);
  // Delayed reveals and slide animations belong to the day of the tap.
  const uid = item.uid, targetDayNum = stamp?.day || ensureStudyPlan(sid, data).lastActiveDay;
  const prevSrs = prog.srs[uid] ? { ...prog.srs[uid] } : null;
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

    if (prevSrs?.lastDay === targetDayNum && prevSrs.lastLevel === "ok" && !hadSessionWrong && !hadSessionFuzzy) {
      return { targetDayNum, prevSrs, hadSessionWrong, hadSessionFuzzy };
    }
    if (hadSessionWrong || (prevSrs?.lastDay === targetDayNum && prevSrs.lastLevel === "no")) {
      nextStage = 1;
      interval = 1;
      finalLevel = "no";
    } else if (hadSessionFuzzy || (prevSrs?.lastDay === targetDayNum && prevSrs.lastLevel === "mid")) {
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
    _srsSessionWrong.delete(uid);
    _srsSessionFuzzy.delete(uid);
  }
  const eventKey = level === "ok" && uid.startsWith("v_")
    ? recordStudyEvent(prog, uid, activeDayNum, prevSrs?.firstDay ? "rev" : "new", stamp) : null;
  return { targetDayNum, prevSrs, eventKey, hadSessionWrong, hadSessionFuzzy };
}

function revertVocabSrsRating(sid, uid, snap) {
  if (!snap) return;
  const prog = ensureVocabSrsSchema(sid);
  if (snap.prevSrs) prog.srs[uid] = snap.prevSrs;
  else delete prog.srs[uid];

  if (snap.eventKey && prog.journal?.[snap.eventKey]) {
    const event = prog.journal[snap.eventKey];
    const rec = prog.plan.days[event.day];
    delete rec[event.kind + "Done"][uid];
    prog.journal[snap.eventKey] = { deleted: true, at: Date.now(), uid, day: event.day };
  }
  if (prog.plan) prog.plan.forecast = null;
  if (snap.hadSessionWrong) _srsSessionWrong.add(uid); else _srsSessionWrong.delete(uid);
  if (snap.hadSessionFuzzy) _srsSessionFuzzy.add(uid); else _srsSessionFuzzy.delete(uid);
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
  if (!prog.mistakeHistoryReady) {
    for (const [id,item] of Object.entries(prog.srs)) if(item?.lapses>0)prog.wrong[id]=1;
    prog.mistakeHistoryReady=true;
  }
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
  const data = DATA_CACHE[sid];
  ensureStudyPlan(sid, data);
  const ui = state.quizUI[sid];
  const selected = ui.view === 'plan' ? Number(ui.day.slice(1)) : curDay;
  recordStudyEvent(prog, String(qid), selected, prev?.firstDay ? 'rev' : 'new');
  dayDrawerOpen = false;
  if (isOk && prev?.lastDay === curDay) {
    // A retry is not another spaced repetition. Preserve tomorrow's review.
    prog.srs[qid] = { ...prev, updatedAt: Date.now() };
    return;
  }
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
  if (typeof maybeAutoGenerateQuizExam === "function") {
    maybeAutoGenerateQuizExam();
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
