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

function ensureStudyPlan(sid, data) {
  const p = studyProgress(sid, data);
  const today = getTodayDateStr();
  if (!p.schedule) {
    // Preserve the old strict itinerary for existing users.
    const old = p.plan;
    const daily = data.questions ? 10 : Number(state.daily) || 200;
    p.schedule = { mode: old ? 'strict' : 'free', daily, step: old?.dailyStep || daily,
      end: old?.baseDays || 1, showMakeup: true, updatedAt: 0 };
    if (!old) {
      for (const uid of Object.keys(p.mastered || p.done || {})) {
        if (!p.srs[uid]) p.srs[uid] = { firstDay: 1, lastDay: 1, stage: 1, dueDay: 2, updatedAt: Date.now() };
      }
    }
  }
  if (!p.plan) p.plan = { startDate: p.startDate || today, lastActiveDay: 0, days: {} };
  const plan = p.plan, cfg = p.schedule;
  const cur = getCurrentPlanDayNum(plan);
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
  if (plan.lastActiveDay !== cur || !plan.days[cur] || plan.days[cur].revision !== cfg.updatedAt) {
    const ids = studyIds(data);
    const unlearned = ids.filter(id => !p.srs[id]?.firstDay);
    const valid = new Set(ids);
    const start = Math.min(plan.lastActiveDay || 1, cur);
    for (let d = start; d <= cur; d++) {
      const prior = plan.days[d];
      if (prior && d < cur) continue;
      const due = computeDueReviewIdsForDay(p, valid, d);
      const newDone = prior?.newDone || {}, revDone = prior?.revDone || {};
      const n = Object.keys(newDone), r = Object.keys(revDone);
      const strict = cfg.mode === 'strict';
      const budget = Math.max(0, cfg.daily - n.length - r.length);
      // Reserve space for new material even with a large review backlog.
      const revIds = r.concat(strict ? due : due.slice(0, unlearned.length ? Math.floor(budget / 2) : budget));
      let count = strict ? strictQuota(cfg, d) : Math.max(0, cfg.daily - n.length - revIds.length);
      if (strict && cfg.from !== d) count = Math.max(0, count - n.length);
      const newIds = n.concat(unlearned.slice(0, count));
      const date = addDaysYmd(plan.startDate, d - 1);
      plan.days[d] = { dayNum: d, date, newIds, revIds, newDone, revDone,
        newTarget: newIds.length, revTarget: revIds.length, revision: cfg.updatedAt };
      if (prior?.revision == null && prior && !cfg.updatedAt) plan.days[d] = { ...prior, revision: 0 };
    }
    plan.lastActiveDay = cur;
    plan.dailyStep = cfg.mode === 'strict' ? cfg.step : cfg.daily;
    plan.baseDays = cfg.mode === 'strict' ? cfg.end : Math.max(1, Math.ceil(ids.length / cfg.daily));
    cacheStudyForecast(p, ids);
  }
  if (!plan.forecast) cacheStudyForecast(p, studyIds(data));
  return plan;
}

function strictQuota(cfg, d) {
  if (!cfg.from || d > cfg.end) return cfg.step;
  // Balanced integer slices, e.g. 10 over 3 days gives 4, 3, 3.
  const days = cfg.end - cfg.from + 1;
  return Math.floor(cfg.remaining / days) + (d - cfg.from < cfg.remaining % days ? 1 : 0);
}

// Forecast only. Project successful recalls to estimate review loads. Replace
// these projections with actual due dates on rollover, never write to SRS.
function cacheStudyForecast(p, ids) {
  const forecast = forecastStudyDays(p, ids);
  Object.defineProperty(p.plan, 'forecast', { configurable: true, writable: true, value: forecast });
  return forecast;
}

function forecastStudyDays(p, ids) {
  const plan = p.plan, cfg = p.schedule, cur = plan.lastActiveDay;
  const current = plan.days[cur], strict = cfg.mode === 'strict';
  const reserved = new Set([...current.newIds, ...current.revIds]);
  const pending = ids.filter(id => !reserved.has(id) && (!p.srs[id]?.firstDay || p.srs[id].firstDay === cur));
  const buckets = new Map();
  function schedule(id, due, stage) {
    if (!buckets.has(due)) buckets.set(due, []);
    buckets.get(due).push([id, stage]);
  }
  for (const id of ids) {
    const rec = p.srs[id];
    if (rec?.firstDay && (reserved.has(id) ? rec.lastDay === cur : rec.firstDay < cur)) {
      schedule(id, Math.max(cur + 1, rec.dueDay), rec.stage);
    } else if (reserved.has(id)) {
      const stage = Math.min(5, (rec?.stage || 0) + 1);
      schedule(id, cur + SRS_INTERVALS_OK[stage - 1], stage);
    }
  }
  const out = {};
  let index = 0, waiting = [];
  const end = strict ? cfg.end : Math.max(plan.baseDays, cfg.lastTag || 0);
  for (let d = cur + 1; index < pending.length || d <= end; d++) {
    waiting = waiting.concat(buckets.get(d) || []);
    const reviews = waiting.splice(0, strict ? waiting.length : index < pending.length ? Math.floor(cfg.daily / 2) : cfg.daily);
    const count = strict ? strictQuota(cfg, d) : cfg.daily - reviews.length;
    const newIds = pending.slice(index, index + count);
    index += newIds.length;
    const revIds = reviews.map(([id]) => id);
    out[d] = { newIds, revIds, newTarget: newIds.length, revTarget: revIds.length };
    for (const [id, level] of reviews) {
      const stage = Math.min(5, level + 1);
      schedule(id, d + SRS_INTERVALS_OK[stage - 1], stage);
    }
    for (const id of newIds) schedule(id, d + 1, 1);
  }
  return out;
}

function setStudyMode(sid, data, mode, value) {
  const plan = ensureStudyPlan(sid, data), p = studyProgress(sid, data);
  const cfg = p.schedule, cur = plan.lastActiveDay;
  if (!Number.isInteger(value) || value < 1 || value > 1000) return false;
  if (mode === 'strict') {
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
  const tag = selected || day;
  const event = { uid, date, day, kind, at: stamp?.at ?? Date.now() };
  if (tag !== day) {
    event.group = tag;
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
  for (let d = 1; d <= totalDays; d++) {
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
      id: 'd' + d, title: 'Day ' + d, dayNum: d, status, metrics: m, progress,
      isPast: past, isFuture: future, isToday: d === cur, isOverdueDay: extra,
      locked: strict && past && !window.DingDeckCapabilities.canMakeupPastDay(sid, d),
      makeup: p.schedule.showMakeup !== false && credits[d]?.makeup && status === 'done',
      newIds: active.newIds, revIds: active.revIds,
      sub: '复' + (past ? m.revDone : m.revTarget) + '+' + word + (past ? m.newDone : m.newTarget),
      detailLabel: '复' + progress.revDone + '/' + progress.revTarget + '+' + word + progress.newDone + '/' + progress.newTarget,
    });
  }
  return { tabs, planMeta: { strict, curDayNum: cur, baseDays: plan.baseDays, totalDays,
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
  ui.day = 'd' + (continuing ? plan.lastActiveDay : Math.max(1, plan.lastActiveDay - 1));
  ui.sub = 'all';
  if (data.questions) ui.view = 'plan';
  else ui.mode = 'card';
  dayDrawerOpen = true;
  saveState();
  return true;
}
