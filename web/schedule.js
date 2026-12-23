/* One calendar per deck. Only real dates advance SRS. A free Day is a
 * second pointer into the journal, never another learning event. */
function studyIds(data) {
  return data.questions ? data.questions.map(q => String(q.id)) : getAllVocabUids(data);
}

function studyProgress(sid, data) {
  return data.questions ? ensureQuizSrsState(sid) : ensureVocabSrsSchema(sid);
}

function studyUI(sid, data) {
  return (data.questions ? state.quizUI : state.vocabUI)[sid];
}

// Graded Day labels start with explicit enrollment. The internal calendar keeps
// its original origin so existing due dates and study evidence remain valid.
function inStudyPlan(sid) {
  return !!(state.quizProg?.[sid]?.schedule?.enrolled || state.vocabProg?.[sid]?.schedule?.enrolled);
}

function planDayLabel(p,day) {
  const start=p.schedule?.since || 1;
  return p.schedule?.enrolled && day>=start ? day-start+1 : null;
}

function getSmartDefaultDaily(sid, data) {
  if (data && data.questions) {
    if (sid === "politics") return 15;
    const totalQ = data.questions.length || 0;
    const choiceQ = data.questions.filter(q => q.qtype === "choice" || q.qtype === "single" || q.qtype === "multi").length;
    if (totalQ >= 90 && choiceQ / Math.max(1, totalQ) >= 0.7) return 15;
    return 6;
  }
  const totalV = studyIds(data).length;
  if (totalV <= 1200) return 50;
  if (totalV <= 2600) return 80;
  return 100;
}

function setPlanMembership(sid,data,enabled) {
  const plan=ensureStudyPlan(sid,data), p=studyProgress(sid,data), cfg=p.schedule;
  if(enabled===cfg.enrolled)return;
  if(enabled) {
    const defMode = (!cfg.updatedAt && typeof state !== 'undefined' && state.defaultScheduleMode) ? state.defaultScheduleMode : cfg.mode;
    const unlearnedCnt = studyIds(data).filter(id => !p.srs[id]?.firstDay).length;
    const defDaily = cfg.daily || getSmartDefaultDaily(sid, data);
    const duration = cfg.duration || Math.max(1, Math.ceil(Math.max(1, unlearnedCnt) / defDaily));
    setStudyMode(sid, data, defMode, defMode === 'strict' ? duration : defDaily);
  } else {
    cfg.enrolled=false;
    cfg.lastTag=0;
    cfg.updatedAt=Math.max(Date.now(),cfg.updatedAt+1);
    ensureStudyPlan(sid,data);
  }
  const ui=studyUI(sid,data);
  ui.day='d'+plan.lastActiveDay;
  ui.sub='all';
  if(data.questions)ui.view='plan';
}

const VOCAB_PRACTICE_BATCH = 50;

function ensureStudyPlan(sid, data) {
  const p = studyProgress(sid, data);
  const today = getTodayDateStr();
  if (!p.schedule) {
    // Preserve the old strict itinerary for existing users; new decks use chosen default mode & smart daily rhythm.
    const old = p.plan;
    const idsAll = studyIds(data);
    const daily = getSmartDefaultDaily(sid, data);
    const defDays = Math.max(1, Math.ceil(Math.max(1, idsAll.length) / daily));
    const defMode = old ? 'strict' : ((typeof state !== 'undefined' && state.defaultScheduleMode === 'strict') ? 'strict' : 'free');
    p.schedule = {
      mode: defMode,
      daily,
      step: old?.dailyStep || daily,
      duration: old?.baseDays || defDays,
      from: 1,
      end: old?.baseDays || defDays,
      remaining: idsAll.length,
      showMakeup: true,
      updatedAt: 0,
    };
    if (!old) {
      for (const uid of Object.keys(p.mastered || p.done || {})) {
        if (!p.srs[uid]) p.srs[uid] = { firstDay: 1, lastDay: 1, stage: 1, dueDay: 2, updatedAt: Date.now() };
      }
    }
  }
  if (!p.plan) p.plan = { startDate: p.startDate || today, lastActiveDay: 0, days: {} };
  const plan = p.plan, cfg = p.schedule;
  const cur = getCurrentPlanDayNum(plan);
  if (cfg.enrolled===undefined) cfg.enrolled=false;
  if (!p.journal) {
    p.journal = {};
    // Older archives only have the calendar date. Never invent a time.
    for (const [day, rec] of Object.entries(plan.days)) {
      for (const kind of ['new', 'rev']) {
        for (const uid of Object.keys(rec[kind + 'Done'] || {})) {
          const date = addDaysYmd(plan.startDate, Number(day) - 1);
          p.journal[date + '/' + uid] = { date, uid, kind, day: Number(day), at: 0 };
        }
      }
    }
  }
  if (plan.lastActiveDay !== cur || !plan.days[cur] || plan.days[cur].revision !== cfg.updatedAt || plan.days[cur].tracking !== cfg.enrolled) {
    const ids = studyIds(data);
    const unlearned = ids.filter(id => !p.srs[id]?.firstDay);
    const valid = new Set(ids);
    const start = cfg.enrolled ? Math.max(cfg.since||1,Math.min(plan.lastActiveDay||1,cur)) : cur;
    for (let d = start; d <= cur; d++) {
      const prior = plan.days[d];
      if (prior && d < cur) continue;
      const due = computeDueReviewIdsForDay(p, valid, d);
      const newDone = prior?.newDone || {}, revDone = prior?.revDone || {};
      const n = Object.keys(newDone), r = Object.keys(revDone);
      if(!cfg.enrolled) {
        // Unscheduled study has no target. Include every due item, then a
        // manageable batch of fresh material. No missed days are created.
        const batch = data.questions ? Math.max(1, cfg.daily || 10) : Math.max(1, cfg.daily || VOCAB_PRACTICE_BATCH);
        plan.days[d]={dayNum:d,date:addDaysYmd(plan.startDate,d-1),newDone,revDone,
          newIds:n.concat(unlearned.slice(0,batch)),revIds:r.concat(due),
          newTarget:0,revTarget:0,tracking:false,revision:cfg.updatedAt};
        continue;
      }
      const strict = cfg.mode === 'strict';
      // Reviews come strictly from actual due SRS items; daily new quota stays faithful to user's chosen pace.
      const revIds = r.concat(due);
      let count = strict ? strictQuota(cfg, d) : Math.max(0, cfg.daily - n.length);
      if (strict && cfg.from !== d) count = Math.max(0, count - n.length);
      const newIds = n.concat(unlearned.slice(0, count));
      const date = addDaysYmd(plan.startDate, d - 1);
      plan.days[d] = { dayNum: d, date, newIds, revIds, newDone, revDone,
        newTarget: newIds.length, revTarget: revIds.length, tracking:true, revision: cfg.updatedAt };
      if (prior?.revision == null && prior && !cfg.updatedAt) plan.days[d] = { ...prior, tracking:true, revision: 0 };
    }
    plan.lastActiveDay = cur;
    plan.dailyStep = cfg.mode === 'strict' ? cfg.step : cfg.daily;
    plan.baseDays = cfg.mode === 'strict' ? cfg.end : (cfg.since || 1) - 1 + Math.max(1, Math.ceil(ids.length / cfg.daily));
    cacheStudyForecast(p, ids, data);
  }
  if (!plan.forecast) cacheStudyForecast(p, studyIds(data), data);
  return plan;
}

function strictQuota(cfg, d) {
  if (!cfg.from || d > cfg.end) return cfg.step;
  // Balanced integer slices, e.g. 10 over 3 days gives 4, 3, 3.
  const days = cfg.end - cfg.from + 1;
  return Math.floor(cfg.remaining / days) + (d - cfg.from < cfg.remaining % days ? 1 : 0);
}

// Dynamic real-data forecast: future review counts come ONLY from items the
// user has actually studied (real SRS dueDay), never fabricated projections.
function cacheStudyForecast(p, ids, data) {
  const forecast = forecastStudyDays(p, ids, data);
  Object.defineProperty(p.plan, 'forecast', { configurable: true, writable: true, value: forecast });
  return forecast;
}

function forecastStudyDays(p, ids, data) {
  const plan = p.plan, cfg = p.schedule, cur = plan.lastActiveDay;
  const current = plan.days[cur], passive = !cfg.enrolled, strict = !passive && cfg.mode === 'strict';
  const passiveBatch = data?.questions ? Math.max(1, cfg.daily || 10) : Math.max(1, cfg.daily || VOCAB_PRACTICE_BATCH);
  const reserved = new Set([...current.newIds, ...current.revIds]);
  const pending = ids.filter(id => !reserved.has(id) && !p.srs[id]?.firstDay);
  const buckets = new Map();
  for (const id of ids) {
    const rec = p.srs[id];
    if (!rec?.firstDay) continue;
    if (rec.dueDay > cur) {
      if (!buckets.has(rec.dueDay)) buckets.set(rec.dueDay, []);
      buckets.get(rec.dueDay).push(id);
    }
  }
  const out = {};
  let index = 0;
  const end = passive ? cur : strict ? cfg.end : Math.max(plan.baseDays, cfg.lastTag || 0);
  const maxDay = cur + 60;
  for (let d = cur + 1; d <= maxDay; d++) {
    // Free mode NEVER creates rollover extension days past its planned end day;
    // Strict rollover mode adds orange extension days when unlearned items spill past cfg.end.
    if (!strict && !passive && d > end) break;
    if ((strict || passive) && index >= pending.length && d > end) break;
    const revIds = (buckets.get(d) || []).slice();
    const count = passive ? passiveBatch : strict ? strictQuota(cfg, d) : cfg.daily;
    const newIds = pending.slice(index, index + count);
    index += newIds.length;
    out[d] = { newIds, revIds, newTarget: newIds.length, revTarget: revIds.length };
  }
  return out;
}

function setStudyMode(sid, data, mode, value) {
  const plan = ensureStudyPlan(sid, data), p = studyProgress(sid, data);
  const cfg = p.schedule, cur = plan.lastActiveDay;
  if (!Number.isInteger(value) || value < 1 || value > 1000) return false;
  if (!cfg.enrolled) { cfg.enrolled=true; cfg.since=cur; cfg.lastTag=0; }
  if (mode === 'strict') {
    cfg.duration=value;
    const remaining = studyIds(data).filter(id => !p.srs[id]?.firstDay).length;
    Object.assign(cfg, { from: cur, end: cur + value - 1, remaining, step: Math.max(1, Math.ceil(remaining / value)) });
  } else {
    cfg.daily = value;
  }
  cfg.mode = mode;
  cfg.updatedAt = Math.max(Date.now(), cfg.updatedAt + 1);
  ensureStudyPlan(sid, data);
  return true;
}

function recordStudyEvent(p, uid, selected, kind, stamp) {
  const plan = p.plan, day = stamp?.day || plan.lastActiveDay, rec = plan.days[day];
  const date = rec.date || addDaysYmd(plan.startDate, day - 1), key = date + '/' + uid;
  if (p.journal[key] && !p.journal[key].deleted) return null;
  const tag = p.schedule.enrolled ? (selected || day) : day;
  const event = { uid, date, day, kind, at: stamp?.at ?? Date.now(), planNumber:planDayLabel(p,day) };
  if (tag !== day) {
    event.group = tag;
    event.groupNumber=planDayLabel(p,tag);
    const targetDay = plan.days[tag] || plan.forecast?.[tag];
    if ((p.schedule.mode === 'free' || tag < day) && targetDay &&
        completionMetrics(targetDay, studyCredits(p)[tag]).ratio < 1) {
      event.credit = tag;
      event.goal = [targetDay.newTarget, targetDay.revTarget];
      p.schedule.lastTag = Math.max(p.schedule.lastTag || 0, tag);
    }
  }
  p.journal[key] = event;
  rec[kind + 'Done'][uid] = 1;
  // Invalidate forecast so Day 2+ real review counts update immediately!
  if (p.plan) p.plan.forecast = null;
  return key;
}

function studyCredits(p) {
  const credits = {};
  for (const e of Object.values(p.journal)) {
    if (!e.credit || e.deleted) continue;
    const bucket = credits[e.credit] || (credits[e.credit] = { new: 0, rev: 0, goal: e.goal });
    bucket[e.kind]++;
    if (e.credit < e.day) bucket.makeup = true;
  }
  return credits;
}

function completionMetrics(rec, bonus) {
  let newTarget = rec.newTarget || 0, revTarget = rec.revTarget || 0;
  if (bonus?.goal && !bonus.makeup) [newTarget, revTarget] = bonus.goal;
  const newDone = Object.keys(rec.newDone || {}).length + (bonus?.new || 0);
  const revDone = Object.keys(rec.revDone || {}).length + (bonus?.rev || 0);
  const totalTarget = newTarget + revTarget, totalDone = newDone + revDone;
  const ratio = totalTarget ? totalDone / totalTarget : 1;
  return { newTarget, revTarget, newDone, revDone, totalTarget, totalDone, ratio };
}

function studyDayTabs(sid, data) {
  const plan = ensureStudyPlan(sid, data), p = studyProgress(sid, data);
  const strict = p.schedule.mode === 'strict', cur = plan.lastActiveDay;
  const credits = studyCredits(p), tabs = [];
  const today = plan.days[cur];
  if (!p.schedule.enrolled) {
    const m = completionMetrics(today);
    const detailLabel = '今日复' + m.revDone + '+新' + m.newDone;
    const forecast = plan.forecast || {};
    const last = cur + Object.keys(forecast).length;
    for (let d = 1; d <= last; d++) {
      const rec = plan.days[d] || forecast[d];
      if (!rec && d !== cur) continue;
      const past = d < cur;
      const pm = past ? completionMetrics(rec || {}) : null;
      const rev = past ? pm.revDone : (rec?.revIds?.length || 0);
      const fresh = past ? pm.newDone : (rec?.newIds?.length || 0);
      tabs.push({
        id: 'd' + d,
        dayNum: d,
        displayDay: d,
        title: 'Day ' + d,
        isToday: d === cur,
        isPast: past,
        isFuture: d > cur,
        passive: true,
        status: 'unplanned',
        metrics: m,
        progress: m,
        newIds: today.newIds,
        revIds: today.revIds,
        sub: '复' + rev + '+新' + fresh,
        detailLabel,
      });
    }
    return { tabs, planMeta: { strict: false, passive: true, curDayNum: cur, displayDay: cur, overdueCount: 0, startDate: plan.startDate } };
  }
  const first=p.schedule.since||1;
  const todayProgress = completionMetrics(today, credits[cur]);
  const forecast = plan.forecast;
  let totalDays = cur + Object.keys(forecast).length;
  if (strict && totalDays > plan.baseDays) {
    // Keep assigned groups stable during a session, but remove unnecessary
    // extension days when early study consumes their outstanding work.
    const remaining = studyIds(data).filter(id => !p.srs[id]?.firstDay).length;
    const slots = Math.max(0, today.newTarget - Object.keys(today.newDone).length);
    const tail = Math.max(0, remaining - slots);
    let capacity = 0;
    for (let d = cur + 1; d <= plan.baseDays; d++) capacity += strictQuota(p.schedule, d);
    const debt = Math.max(0, tail - capacity);
    const projected = Math.max(cur, plan.baseDays) + Math.ceil(debt / p.schedule.step);
    const selected = Number(studyUI(sid,data).day?.slice(1)) || 0;
    totalDays = Math.min(totalDays, Math.max(plan.baseDays, cur, projected, selected));
  }
  for (let d = first; d <= totalDays; d++) {
    const rec = plan.days[d] || forecast[d];
    if (!rec) continue;
    const past = d < cur, future = d > cur;
    const extra = strict && d > plan.baseDays && rec.newTarget > 0;
    const active = strict ? rec : today;
    const m = completionMetrics(rec, credits[d]);
    const progress = strict && future ? todayProgress : m;
    const status = future && !m.totalDone ? (extra ? 'overdue' : 'future') :
      m.ratio >= 1 ? 'done' : m.ratio >= 0.5 ? 'mid' : 'low';
    const word = extra ? '延' : '新';
    tabs.push({
      id: 'd' + d, title: 'Day ' + (d-first+1), dayNum: d, displayDay:d-first+1, status, metrics: m, progress,
      isPast: past, isFuture: future, isToday: d === cur, isOverdueDay: extra,
      locked: strict && past && !window.DingDeckCapabilities.canMakeupPastDay(sid, d),
      makeup: p.schedule.showMakeup !== false && credits[d]?.makeup && status === 'done',
      newIds: active.newIds, revIds: active.revIds,
      sub: '复' + (past ? m.revDone : m.revTarget) + '+' + word + (past ? m.newDone : m.newTarget),
      detailLabel: '复' + progress.revDone + '/' + progress.revTarget + '+' + word + progress.newDone + '/' + progress.newTarget,
    });
  }
  return { tabs, planMeta: { strict, curDayNum:cur, displayDay:cur-first+1, baseDays:plan.baseDays-first+1, totalDays:totalDays-first+1,
    startDate: plan.startDate, overdueCount: tabs.filter(t => t.isOverdueDay).length } };
}

function buildDynamicVocabDayTabs(sid, data) {
  const built = studyDayTabs(sid, data), list = built.tabs;
  const wrong = Object.keys(state.vocabProg[sid].wrong).length;
  list.push({ id: 'final', title: '总复习', sub: '错词+已学', isFinalReview: true });
  list.push({ id: 'all', title: '全量降序', sub: data.vocab.length + '词', isAll: true });
  if (data.poly?.length) list.push({ id: 'poly', title: '熟词僻义', sub: data.poly.length + '组' });
  list.push({ id: 'wrong', title: '错词本', sub: wrong + '词', status: wrong ? 'low' : 'neutral' });
  return built;
}

function applyDailyFirstOpenBehavior(sid, data, continuing = false) {
  const plan = ensureStudyPlan(sid, data), ui = studyUI(sid, data);
  const today = getTodayDateStr();
  if (ui.openDate === today) return false;
  ui.openDate = today;
  const cfg=studyProgress(sid,data).schedule;
  ui.day = 'd' + (continuing || !cfg.enrolled ? plan.lastActiveDay : Math.max(cfg.since||1,plan.lastActiveDay - 1));
  ui.sub = 'all';
  if (data.questions) ui.view = 'plan';
  else ui.mode = 'card';
  dayDrawerOpen = true;
  saveState();
  return true;
}
