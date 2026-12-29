// Dates in charts are real study dates. Day detail also follows makeup links.
let records;
function openRecords() {
  flushPendingVocabCommit();
  const sid = state.subject, data = DATA_CACHE[sid];
  if (!data) return;
  const plan = ensureStudyPlan(sid, data), ui = studyUI(sid, data);
  const day = Number(/^d(\d+)$/.exec(ui.day)?.[1]) || plan.lastActiveDay;
  records = { sid, date: addDaysYmd(plan.startDate, day - 1), period: 'day', wall: false,
    limit: 24, focus: -1, search: '', items: [], groups: [] };
  document.getElementById('recordsModal').classList.add('open');
  renderRecords();
}

function closeRecords() {
  stopWallDemo?.();
  document.getElementById('recordsModal').classList.remove('open');
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.getElementById('recordsModal').classList.contains('open')) {
    e.stopImmediatePropagation();
    closeRecords();
  }
}, true);

function recordDecks() {
  return getAllSubjects().map(s => ({ ...s, quiz: s.type !== 'vocab',
    p: (s.type === 'vocab' ? state.vocabProg : state.quizProg)[s.id] }));
}

function getUsageTenureStats() {
  const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
  const activeSet = new Set();
  if (state.activeDaysMap && typeof state.activeDaysMap === 'object') {
    for (const d of Object.keys(state.activeDaysMap)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && state.activeDaysMap[d]) activeSet.add(d);
    }
  }
  activeSet.add(today);
  let earliest = /^\d{4}-\d{2}-\d{2}$/.test(state.firstInstallDate || '') ? state.firstInstallDate : today;
  for (const d of recordDecks()) {
    const j = d.p?.journal;
    if (j && typeof j === 'object') {
      for (const e of Object.values(j)) {
        if (!e || e.deleted || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) continue;
        activeSet.add(e.date);
        if (e.date < earliest) earliest = e.date;
      }
    }
    const sd = d.p?.plan?.startDate;
    if (/^\d{4}-\d{2}-\d{2}$/.test(sd || '') && sd < earliest) earliest = sd;
  }
  for (const d of activeSet) {
    if (d < earliest) earliest = d;
  }
  let installedDays = 1;
  try {
    const d0 = parseLocalYmd(earliest);
    const d1 = parseLocalYmd(today);
    installedDays = Math.max(1, Math.round((d1 - d0) / 86400000) + 1);
  } catch (e) {}
  const activeDays = Math.max(1, activeSet.size);
  return { installedDays, activeDays, firstDate: earliest };
}

function changeRecords(field, value) {
  if (value == null || value === '') return;
  records[field] = value;
  if (field === 'wall' && !value && records.sid === '__archived__') records.sid = '*';
  records.limit = 24;
  records.focus = -1;
  records.search = '';
  renderRecords();
}

function moveRecordDate(step) {
  const d = parseLocalYmd(records.date);
  if (records.period === 'year') d.setFullYear(d.getFullYear() + step, 0, 1);
  else if (records.period === 'month') d.setMonth(d.getMonth() + step, 1);
  else d.setDate(d.getDate() + step);
  changeRecords('date', [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'));
}

function hasArchivedVaultItems(activeDeckIds) {
  if (typeof state === 'undefined') return false;
  for (const v of Object.values(state.conceptVault || {})) {
    if (v && Object.keys(v.archivedByDeck || {}).some(did => !activeDeckIds.has(did))) return true;
  }
  for (const v of Object.values(state.vocabVault || {})) {
    if (v && Object.keys(v.archivedByDeck || {}).some(did => !activeDeckIds.has(did))) return true;
  }
  return false;
}

function renderRecords() {
  stopWallDemo?.();
  const r = records, el = document.getElementById('recordsContent');
  const decks = recordDecks();
  const activeDeckIds = new Set(decks.map(d => d.id));
  const showArchivedOpt = r.wall && (r.sid === '__archived__' || hasArchivedVaultItems(activeDeckIds));
  const range = decks.filter(d => r.sid === '*' || d.id === r.sid);
  el.innerHTML = `<div class="record-controls">
    <div class="seg"><button class="${!r.wall?'active':''}" onclick="changeRecords('wall',false)">学习记录</button><button class="${r.wall?'active':''}" onclick="changeRecords('wall',true)">成就墙</button></div>
    <select aria-label="选择词库或题库" onchange="changeRecords('sid',this.value)">
      <option value="*" ${r.sid==='*'?'selected':''}>全部词库与题库</option>
      ${showArchivedOpt ? `<option value="__archived__" ${r.sid==='__archived__'?'selected':''}>📦 已归档知识点（原库已删）</option>` : ''}
      ${decks.map(d=>`<option value="${esc(d.id)}" ${r.sid===d.id?'selected':''}>${esc(d.label)}</option>`).join('')}
    </select></div><div id="recordBody"></div>`;
  el.scrollTop = 0;
  initRecordsScrollGlow();
  if (r.wall) { loadWall(decks); return; }
  const length = {day:10,month:7,year:4}[r.period];
  const prefix = r.date.slice(0,length), dayView = r.period === 'day';
  const deck = range[0], plan = deck?.p?.plan;
  const events = [], sessions = new Map();
  let label = prefix, goal = '';
  if (dayView && r.sid !== '*' && plan && r.date >= plan.startDate) {
    const day = diffCalendarDays(plan.startDate,r.date) + 1;
    const number=planDayLabel(deck.p,day);
    if(number) label = 'Day ' + number + ' · ' + prefix;
    const rec = plan.days[day] || plan.forecast?.[day];
    if (rec && number) {
      const m = completionMetrics(rec, studyCredits(deck.p)[day]);
      goal = '计划进度 ' + m.totalDone + ' / ' + m.totalTarget;
    }
  }
  for (const d of range) {
    for (const e of Object.values(d.p?.journal || {})) {
      if (e.deleted) continue;
      const date = e.date;
      const group = e.credit || (e.group > e.day ? e.group : null);
      const linked = group && addDaysYmd(d.p.plan.startDate, group-1);
      if (date.startsWith(prefix)) events.push({ ...e, quiz: d.quiz });
      const credit = linked && linked.startsWith(prefix) && !date.startsWith(prefix);
      if (!date.startsWith(prefix) && !credit) continue;
      const time = e.at ? new Date(e.at).toTimeString().slice(0,5) : '';
      const key = [date, time, d.id, e.group, credit].join('/');
      if (!sessions.has(key)) sessions.set(key, { d, date, time, at: e.at, day:credit ? (e.groupNumber??group) : (e.planNumber===null?null:e.planNumber??e.day),
        type: group ? group < e.day ? '补刷' : '提前刷' : '学习', group:e.groupNumber??group, events: [] });
      sessions.get(key).events.push(e);
    }
  }
  r.groups = Array.from(sessions.values()).sort((a,b)=>a.date.localeCompare(b.date) || a.at-b.at);
  const words = events.filter(e => !e.quiz).length;
  const fresh = events.filter(e => e.kind === 'new').length;
  const totals = [['实学单词', words], ['实刷题目',events.length-words], ['新学',fresh], ['复习',events.length-fresh]];
  const done = r.groups.reduce((n,g)=>n+g.events.length,0);
  const tenure = getUsageTenureStats();
  document.getElementById('recordBody').innerHTML = `
    <div class="record-controls record-date"><div class="seg">${[['day','日'],['month','月'],['year','年']].map(([v,k])=>
      `<button class="${v===r.period?'active':''}" onclick="changeRecords('period','${v}')">${k}</button>`).join('')}</div>
      <div><button aria-label="上一期" onclick="moveRecordDate(-1)">‹</button><input aria-label="选择日期" type="date" value="${r.date}" onchange="changeRecords('date',this.value)"><button aria-label="下一期" onclick="moveRecordDate(1)">›</button></div>
    </div>
    <div class="record-summary"><div>${esc(label)} <span>${goal}</span></div>
      <div class="record-totals">${totals.map(([k,v])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
    </div>
    ${activityPlot(events)}
    <div class="record-heading"><span class="record-heading-main">学习明细 <span class="tenure-pill">已下载 ${tenure.installedDays} 天 · 使用 ${tenure.activeDays} 天</span></span><small>${done} 项${done > events.length ? ' · 含跨日补刷或提前刷，实际量只计一次' : ''}</small></div>
    ${r.groups.map((g,i)=>`<div class="study-session"><button onclick="toggleSession(${i})">
      <span><strong>${Number(g.date.slice(5,7))}月${Number(g.date.slice(8))}日 ${g.time}</strong> · ${g.type} ${g.events.length} ${g.d.quiz?'题':'词'}
      <small>${esc(g.d.label)}${g.day?' · Day '+g.day:' · 自由练习'}${g.group && g.day!==g.group ? ' → Day '+Number(g.group) : ''}</small></span>
      <span>详情 ›</span></button><div id="session${i}" hidden></div></div>`).join('') ||
      '<p class="record-note">这段时间还没有学习记录。</p>'}`;
  requestAnimationFrame(refreshRecordsScrollGlow);
}

async function toggleSession(index, limit = 5) {
  const g = records.groups[index], el = document.getElementById('session'+index);
  if (limit === 5 && !el.hidden) { el.hidden = true; return; }
  el.hidden = false;
  el.textContent = '正在加载…';
  try {
    const data = await loadSubjectData(g.d.id);
    const map = g.d.quiz ? new Map(data.questions.map(q => [String(q.id),q])) : getVocabMapByUid(data);
    el.innerHTML = g.events.slice(0, limit).map(e=>{
      const item = map.get(e.uid);
      const title = !item ? e.uid : g.d.quiz ? item.set+' · 第'+item.qnum+'题' : item.w;
      return `<p><b>${esc(title)}</b> · ${e.kind==='new'?'新学':'复习'}<small>${esc(item?.m || item?.stem || '')}</small></p>`;
    }).join('') + (limit < g.events.length ? `<button class="pill-btn" onclick="toggleSession(${index},${limit+5})">继续加载 5 项</button>` : '');
    if (g.d.quiz) renderKatexIn(el);
  } catch { el.textContent = '本库暂时无法加载，请稍后再试。'; }
}

function activityPlot(events) {
  const {period,date} = records;
  const d = parseLocalYmd(date), day = period==='day', year = period==='year';
  const n = day ? 24 : year ? 12 : new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  const bins = Array.from({length:n},()=>[0,0]);
  let unknown = 0;
  for (const e of events) {
    if (day && !e.at) { unknown++; continue; }
    const i = day ? new Date(e.at).getHours() : Number(e.date.slice(year?5:8,year?7:10))-1;
    bins[i][e.kind==='new'?0:1]++;
  }
  const max = Math.max(1,...bins.map(([a,b])=>a+b)), dx = 300/n;
  const x = i=> 27+dx*(i+.5), y = a=>101-a*90/max;
  const label = i => (day?i:i+1)+(day?'时':year?'月':'日');
  const peak = bins.findIndex(([a,b])=>a+b===max);
  return `<div class="activity-panel">
    <div class="record-heading">学习分布 <small><i></i> 新学　<i></i> 复习　━ 合计</small></div>
    <svg viewBox="0 0 334 125" role="img" aria-label="按${day?'小时':year?'月':'日'}显示新学和复习柱状图及总量折线图">
      ${[0,Math.ceil(max/2),max].filter((a,i,v)=>v.indexOf(a)===i).map(a=>`<path d="M27 ${y(a)}H327" stroke="var(--border)" stroke-dasharray="3 3"/><text x="22" y="${y(a)+3}" text-anchor="end">${a}</text>`).join('')}
      ${bins.map(([a,b],i)=>`<g><title>${label(i)} · 新学 ${a} · 复习 ${b}</title>
        <rect x="${x(i)-dx*.3}" y="${y(a)}" width="${dx*.6}" height="${101-y(a)}" fill="#4e91cf"/>
        <rect x="${x(i)-dx*.3}" y="${y(a+b)}" width="${dx*.6}" height="${101-y(b)}" rx="1" fill="#39bbac"/>
        ${i%Math.ceil(n/6)===0?`<text x="${x(i)}" y="117" text-anchor="middle">${label(i)}</text>`:''}</g>`).join('')}
      <polyline points="${bins.map(([a,b],i)=>x(i)+','+y(a+b)).join(' ')}" stroke="var(--primary)" stroke-width="1.7" fill="none" stroke-linejoin="round"/>
      ${peak>=0?`<circle cx="${x(peak)}" cy="11" r="3.5" fill="var(--primary)" stroke="var(--card)"/>`:''}
    </svg>
    <small>${peak>=0?'高峰在 '+label(peak)+'，共 '+max+' 项。':''}${unknown?'旧记录中有 '+unknown+' 项没有具体时间。':''}</small>
  </div>`;
}

// Milestones reward early discovery, then spaced reuse.
const masteryRanks = [
  [0, '初识', '#778ca7'], [8, '拾光', '#168775'], [24, '进阶', '#337acc'],
  [56, '精通', '#8655cb'], [112, '卓越', '#c36b18'], [200, '星耀', '#bc4467']
];

function rankMark(level) {
  const [, name, color] = masteryRanks[level];
  return `<svg class="rank-mark" viewBox="0 0 44 44" role="img" aria-label="${name}" style="color:${color}">
    <path d="M22 4L36 12V29L22 39 8 29V12Z" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="1.6"/>
    ${level>1 ? '<path d="M3 15v11l4 4M41 15v11l-4 4" stroke="currentColor" stroke-width="2" fill="none"/>' : ''}
    ${level>3 ? '<path d="M11 6l5-3 6 3 6-3 5 3M14 37l8 5 8-5" stroke="currentColor" stroke-width="2" fill="none"/>' : ''}
    <path d="M22 10L32 20 22 33 12 20Z" fill="currentColor"/>
    <path d="M12 20L22 10V20L32 20 22 33V20Z" fill="#fff" opacity=".38"/>
    ${level>0 ? '<path d="M22 14l2 5 5 1-5 2-2 5-2-5-5-2 5-1Z" fill="white"/>' : ''}
    ${level===3 || level===5 ? '<circle cx="22" cy="4" r="3" fill="#efae38"/>' : ''}
  </svg>`;
}

async function loadWall(allDecks) {
  const r = records, body = document.getElementById('recordBody');
  body.innerHTML = '<p class="record-note">正在整理成就…</p>';
  const items = [], concepts = new Map(), vocabMap = new Map();
  let failed = 0;
  const activeDeckIds = new Set(allDecks.map(d => d.id));
  const selectedDeck = (r.sid === '*' || r.sid === '__archived__') ? null : allDecks.find(d => d.id === r.sid);
  const needConcepts = r.sid === '*' || r.sid === '__archived__' || Boolean(selectedDeck?.quiz);
  const needVocab = r.sid === '*' || r.sid === '__archived__' || Boolean(selectedDeck && !selectedDeck.quiz);

  // 1) Deck-independent Concept Mastery: aggregate global XP across ALL quiz decks + archived conceptVault,
  //    then use the subject dropdown purely as a filter!
  if (needConcepts) {
    if (typeof seedConceptsFromVault === 'function') seedConceptsFromVault(concepts, activeDeckIds);
    for (const d of allDecks.filter(x => x.quiz)) {
      if (!body.isConnected) return;
      try {
        const data = await loadSubjectData(d.id);
        collectKnowledge(concepts, d, data);
      } catch { failed++; }
    }
    if (!body.isConnected) return;
    if (typeof finalizeKnowledgeMap === 'function') finalizeKnowledgeMap(concepts);
    for (const item of concepts.values()) {
      if (r.sid === '__archived__' && item.deckIds.size > 0) continue;
      if (selectedDeck?.quiz && !item.deckIds.has(selectedDeck.id)) continue;
      item.xp = knowledgeXP(item);
      const ev = typeof evaluateMasteryRank === 'function' ? evaluateMasteryRank(item, masteryRanks) : { level: masteryRanks.filter(([min]) => min <= item.xp).length - 1, gateChecks: [], xpMetWaitingGate: false };
      item.level = ev.level;
      item.gateChecks = ev.gateChecks;
      item.nextLv = ev.nextLv;
      item.xpMetWaitingGate = ev.xpMetWaitingGate;
      item.detail = item.sources.size
        ? '涉及 ' + item.sources.size + ' 道题' + (item.last ? '，最近记录于 ' + item.last : '')
        : (item.deckIds.size === 0 ? '原题库已删除 · 知识点与经验已永久保留' : '尚无学习记录');
      items.push(item);
    }
  }

  // 2) Deck-independent Vocab Mastery: combine word XP across vocab decks + archived vocabVault, filter by r.sid
  if (needVocab) {
    for (const [wKey, v] of Object.entries(state.vocabVault || {})) {
      if (!v || typeof v !== 'object') continue;
      const entry = {
        title: v.w || wKey, detail: v.m || '', s: 0, f: 0,
        days: new Set(), rec: null, d: null, uid: 'vault_' + wKey,
        wordData: { w: v.w || wKey, p: v.p || '', ph: v.ph || '', m: v.m || '', c: v.c || '', ex: v.ex || '', ex_cn: v.ex_cn || '', en: v.en || '', f: v.f || '', deep: v.deep || null },
        decks: new Set(), deckIds: new Set(), archivedDecks: new Set(), concept: false
      };
      for (const [did, snap] of Object.entries(v.archivedByDeck || {})) {
        if (!snap || activeDeckIds.has(did)) continue;
        entry.s += Number(snap.s) || 0;
        entry.f += Number(snap.f) || 0;
        for (const day of (snap.days || [])) if (day) entry.days.add(day);
        if (snap.rec && (!entry.rec || (snap.rec.stage || 0) > (entry.rec.stage || 0) || (snap.rec.updatedAt || 0) > (entry.rec.updatedAt || 0))) {
          entry.rec = snap.rec;
        }
        if (snap.label) entry.archivedDecks.add(snap.label);
      }
      if (entry.s > 0 || entry.f > 0 || entry.rec?.firstDay) vocabMap.set(wKey, entry);
    }
    for (const d of allDecks.filter(x => !x.quiz)) {
      if (!body.isConnected) return;
      try {
        const data = await loadSubjectData(d.id), seen = {}, filled = {}, daysByUid = {};
        for (const [expKey, xp] of Object.entries(d.p?.exposure || {})) {
          const dMatch = String(expKey).match(/(\d{4}-\d{2}-\d{2})/);
          const dayTag = dMatch ? dMatch[1] : (xp.updatedAt ? new Date(xp.updatedAt).toISOString().slice(0, 10) : expKey);
          for (const [uid, count] of Object.entries(xp.seen || {})) {
            seen[uid] = (seen[uid] || 0) + count;
            if (!daysByUid[uid]) daysByUid[uid] = new Set();
            daysByUid[uid].add(dayTag);
          }
          for (const [uid, count] of Object.entries(xp.filled || {})) {
            filled[uid] = (filled[uid] || 0) + count;
            if (!daysByUid[uid]) daysByUid[uid] = new Set();
            daysByUid[uid].add(dayTag);
          }
        }
        for (const x of data.vocab) {
          const uid = 'v_' + x.r;
          const title = x.w;
          const wKey = String(title || '').trim().toLowerCase();
          if (!wKey) continue;
          const s = seen[uid] || 0, f = filled[uid] || 0;
          const rec = d.p?.srs?.[uid];
          let it = vocabMap.get(wKey);
          if (!it) {
            it = {
              title, detail: x.m || x.stem || '', s: 0, f: 0,
              days: new Set(), rec: null, d, uid,
              wordData: { w: title, p: x.p || '', ph: x.ph || '', m: x.m || '', c: x.c || '', ex: x.ex || '', ex_cn: x.ex_cn || '', en: x.en || '', f: x.f || '', deep: x.deep || null },
              decks: new Set(), deckIds: new Set(), archivedDecks: new Set(), concept: false
            };
            vocabMap.set(wKey, it);
          } else if (it.wordData) {
            const wd = it.wordData;
            if (!wd.p && x.p) wd.p = x.p;
            if (!wd.ph && x.ph) wd.ph = x.ph;
            if (!wd.m && x.m) wd.m = x.m;
            if ((!wd.c || (x.c && x.c.includes('变体') && !wd.c.includes('变体'))) && x.c) wd.c = x.c;
            if (!wd.ex && x.ex) wd.ex = x.ex;
            if (!wd.ex_cn && x.ex_cn) wd.ex_cn = x.ex_cn;
            if (!wd.en && x.en) wd.en = x.en;
            if (!wd.f && x.f) wd.f = x.f;
            if (!wd.deep && x.deep) wd.deep = x.deep;
          }
          it.s += s;
          it.f += f;
          if (!it.detail && (x.m || x.stem)) it.detail = x.m || x.stem;
          if (daysByUid[uid]) for (const day of daysByUid[uid]) it.days.add(day);
          if (rec && (!it.rec || (rec.stage || 0) > (it.rec.stage || 0) || (rec.updatedAt || 0) > (it.rec.updatedAt || 0))) {
            it.rec = rec;
            it.d = d;
            it.uid = uid;
          } else if (!it.d || (selectedDeck && d.id === selectedDeck.id)) {
            it.d = d;
            it.uid = uid;
          }
          it.decks.add(d.label);
          it.deckIds.add(d.id);
        }
      } catch { failed++; }
    }
    if (!body.isConnected) return;
    for (const itemObj of vocabMap.values()) {
      if (r.sid === '__archived__' && itemObj.deckIds.size > 0) continue;
      if (selectedDeck && !selectedDeck.quiz && !itemObj.deckIds.has(selectedDeck.id)) continue;
      itemObj.xp = 2 * itemObj.s + 5 * itemObj.f;
      itemObj.daysCount = itemObj.days.size || (itemObj.rec?.firstDay ? 1 : 0);
      const ev = typeof evaluateMasteryRank === 'function' ? evaluateMasteryRank(itemObj, masteryRanks) : { level: masteryRanks.filter(([min]) => min <= itemObj.xp).length - 1, gateChecks: [], xpMetWaitingGate: false };
      itemObj.level = ev.level;
      itemObj.gateChecks = ev.gateChecks;
      itemObj.nextLv = ev.nextLv;
      itemObj.xpMetWaitingGate = ev.xpMetWaitingGate;
      items.push(itemObj);
    }
  }
  if (!body.isConnected) return;
  r.items = items.sort((a,b)=>b.xp-a.xp || (b.rec?.updatedAt||0)-(a.rec?.updatedAt||0));
  body.innerHTML = `<div class="rank-strip">${masteryRanks.map(([v,name],i)=>`<div>${rankMark(i)}<b>${name}</b><small>${v} XP</small></div>`).join('')}</div>
    ${failed ? `<p class="record-note">有 ${failed} 个库未能加载。</p>` : ''}
    <div class="wall-search-row">
      <input id="wallSearch" type="search" placeholder="搜索单词、释义或知识点" aria-label="搜索成就" oninput="records.search=this.value.trim().toLowerCase();records.focus=-1;records.limit=24;renderWall()">
      <button type="button" class="wall-help-btn" id="wallHelpBtn" aria-expanded="false" aria-controls="wallRulePop" title="经验与晋升规则" aria-label="查看经验与晋升规则" onclick="toggleWallRuleHelp(this)">?</button>
    </div>
    <div id="wallRulePop" class="wall-rule-pop" hidden>
      <div class="wall-rule-hd"><b>经验获取与六阶晋升规则</b><button type="button" class="wall-rule-close" aria-label="收起" onclick="toggleWallRuleHelp(document.getElementById('wallHelpBtn'),false)">✕</button></div>
      <ul class="wall-rule-list">
        <li><b>独立个人知识库</b>：知识点与经验归属于你本人、不与题库绑定；上方科目仅做筛选。删除旧题库后知识点与经验永久保留，未来新导入含同名知识点的题库可继续累加。</li>
        <li><b>遇见 +2 XP</b>：英语（每次刷词 / 阅读卷）与文科背诵类题库累加；数学、物理、自控等理工科需作答才计分。</li>
        <li><b>直答计分</b>：答对 <b>+3 XP</b> / 答错 <b>+2 XP</b>（无论是否连接 AI 均一致）。</li>
        <li><b>写思路 / 白板手写</b>：未连 AI 时思路 ≥8 字或白板写字再 <b>+1 XP</b>；连接 AI 后精准评审（答对 <b>+5</b> / 答错用对思路 <b>+3</b>）并认证高阶「完整充分运用」。</li>
        <li><b>六阶晋升</b>：前 3 阶（初识→进阶）纯看经验；高 3 阶（精通→星耀）经验照常累加，达标跨天复习、完整运用 / 记忆等级与正确率后自动晋升。</li>
      </ul>
      <div class="wall-rule-foot">✨ 接入 AI 后经验获取更精准。</div>
    </div>
    <div id="wallGrid"></div>`;
  renderWall();
}

function toggleWallRuleHelp(btn, force) {
  const pop = document.getElementById('wallRulePop');
  if (!pop) return;
  const open = typeof force === 'boolean' ? force : pop.hidden;
  pop.hidden = !open;
  if (btn) {
    btn.classList.toggle('active', open);
    btn.setAttribute('aria-expanded', String(open));
    if (!open && typeof btn.blur === 'function') btn.blur();
  }
}

function wallVocabPreviewHtml(x) {
  const wd = x.wordData || {};
  const word = String(x.title || wd.w || '').trim();
  const pos = String(wd.p || '').trim();
  const rawPh = String(wd.ph || '').trim();
  const ph = rawPh ? (rawPh.startsWith('/') ? rawPh : `/${rawPh}/`) : '';
  const meaning = String(wd.m || x.detail || '').trim();
  const formsLine = String(wd.c || '').trim();
  const ex = String(wd.ex || '').trim();
  const exCn = String(wd.ex_cn || '').trim();
  const enDef = String(wd.en || '').split('\n')[0].trim();
  const deep = wd.deep && typeof wd.deep === 'object' ? wd.deep : null;
  const safeWord = esc(word).replace(/'/g, "\\'");
  const safeEx = esc(ex).replace(/'/g, "\\'");

  // Highlight target word cleanly in example sentence
  let exHtml = esc(ex);
  if (ex && word && /^[a-zA-Z-]+$/.test(word)) {
    try {
      const re = new RegExp(`\\b(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*)\\b`, 'ig');
      exHtml = exHtml.replace(re, '<b>$1</b>');
    } catch {}
  }

  const collocs = Array.isArray(deep?.collocs) ? deep.collocs.filter(Boolean).slice(0, 3) : [];
  const mnemonic = String(deep?.mnemonic || '').trim();
  const synonyms = String(deep?.synonyms || '').trim();

  return `<div class="wv-card">
    <div class="wv-meta-row">
      ${pos ? `<span class="wv-pos">${esc(pos)}</span>` : ''}
      ${ph ? `<span class="wv-ph">${esc(ph)}</span>` : ''}
      ${word ? `<button type="button" class="wv-spk-btn" onclick="event.stopPropagation();if(typeof speakWord==='function')speakWord('${safeWord}')">🔊 朗读</button>` : ''}
      ${wd.f ? `<span class="wv-freq">${esc(wd.f)}</span>` : ''}
    </div>
    ${meaning ? `<div class="wv-meaning">${esc(meaning)}</div>` : ''}
    ${formsLine ? `<div class="wv-forms"><span class="wv-lbl">词形 / 标签</span><span>${esc(formsLine)}</span></div>` : ''}
    ${enDef ? `<div class="wv-en"><span class="wv-lbl">英英</span><span>${esc(enDef)}</span></div>` : ''}
    ${ex ? `<div class="wv-ex-box">
      <div class="wv-ex-en">${exHtml}<button type="button" class="wv-ex-spk" title="朗读例句" onclick="event.stopPropagation();if(typeof speakWord==='function')speakWord('${safeEx}')">🔊</button></div>
      ${exCn ? `<div class="wv-ex-cn">${esc(exCn)}</div>` : ''}
    </div>` : ''}
    ${(mnemonic || collocs.length || synonyms) ? `<div class="wv-deep">
      ${mnemonic ? `<div class="wv-deep-row"><b>💡 助记</b><span>${esc(mnemonic)}</span></div>` : ''}
      ${collocs.length ? `<div class="wv-deep-row"><b>🧩 搭配</b><span>${collocs.map(c => esc(c)).join(' · ')}</span></div>` : ''}
      ${synonyms ? `<div class="wv-deep-row"><b>⚖️ 辨析</b><span>${esc(synonyms)}</span></div>` : ''}
    </div>` : ''}
  </div>`;
}

function recallPlot(item) {
  const rec = item.rec;
  if (!rec?.firstDay) return '<div class="wall-recall-compact empty"><small>首次学习后显示紧凑记忆曲线</small></div>';
  if (!item.d?.p) return '<div class="wall-recall-compact empty"><small>📦 原词库已删除 · 经验与记忆等级已永久保留</small></div>';
  const age = Math.max(0,getCurrentPlanDayNum(item.d.p.plan || item.d.p)-rec.lastDay);
  const interval = Math.max(1, rec.dueDay-rec.lastDay);
  const horizon = Math.max(age,interval*2), px = t=>12+114*t/horizon;
  const py = t=>42-34*Math.exp(-0.69*t/interval);
  return `<div class="wall-recall-compact">
    <svg class="recall-plot-mini" viewBox="0 0 136 52" role="img" aria-label="记忆衰减示意，距上次学习 ${age} 天">
      <path d="M12 4V42H130" fill="none" stroke="var(--border)" stroke-width="1.2"/>
      <path d="M${px(interval).toFixed(1)} 6V42" stroke="var(--muted)" stroke-dasharray="2.5 2.5" stroke-width="1"/>
      <polyline fill="none" stroke="#26ac9b" stroke-width="2.2" points="${Array.from({length:25},(_,i)=>px(i*horizon/24).toFixed(1)+','+py(i*horizon/24).toFixed(1)).join(' ')}"/>
      <circle cx="${px(age).toFixed(1)}" cy="${py(age).toFixed(1)}" r="3.6" fill="#f98437" stroke="var(--card)" stroke-width="1"/>
      <text x="12" y="50" font-size="7.5" fill="var(--muted)">0</text>
      <text x="${px(interval).toFixed(1)}" y="50" text-anchor="middle" font-size="7.5" fill="var(--muted)">复习</text>
      <text x="130" y="50" text-anchor="end" font-size="7.5" fill="var(--muted)">${horizon}天</text>
    </svg>
    <div class="wall-recall-meta">
      <b>记忆曲线 · 第 ${age} 天</b>
      <small>间隔 ${interval} 天 · ${age>=interval?'今日已到期':'还剩 '+(interval-age)+' 天复习'}</small>
    </div>
  </div>`;
}

function renderWall() {
  stopWallDemo?.();
  const r = records, grid = document.getElementById('wallGrid');
  const found = r.search ? r.items.filter(x => (x.title+' '+x.detail).toLowerCase().includes(r.search)) : r.items;
  const cards = r.visible = found.slice(0,r.limit);
  let html = '';
  for (let i=0; i<cards.length; i+=2) {
    const side = r.focus===i ? 'left' : r.focus===i+1 ? 'right' : '';
    html += '<div class="wall-pair '+side+'">';
    cards.slice(i,i+2).forEach((x,j)=>{
      const open = r.focus === i + j;
      html += `<article class="wall-item ${open?'expanded':''}" aria-expanded="${open}" onclick="if(!event.target.closest('.wall-detail'))toggleWallItem(${i+j})">
        <button class="wall-toggle" type="button" aria-expanded="${open}" aria-label="${esc(x.title)}" aria-controls="wallDetail${i+j}">
        <span class="wall-summary">
          <span class="wall-title"><strong>${esc(x.title)}</strong>${rankMark(x.level)}</span>
          <span class="wall-meta">已使用 ${x.f} 次　已遇见 ${x.s} 次</span>
        </span>
        <span class="wall-spine" aria-hidden="true">${esc(x.title)}</span>
        </button>
        <div class="wall-detail" id="wallDetail${i+j}" onclick="event.stopPropagation()" ${open?'':'inert'}><div>${open ? wallDetail(x) : ''}</div></div>
      </article>`;
    });
    html += '</div>';
  }
  grid.innerHTML = html + (found.length>cards.length ? '<button class="pill-btn more-wall" onclick="records.limit+=24;renderWall()">继续加载</button>' :
    !cards.length ? '<p class="record-note">没有匹配的词或题目</p>' : '');
  if (cards[r.focus]?.concept) activateConceptDemo(grid.querySelector('.expanded'),cards[r.focus]);
  refreshRecordsScrollGlow();
}


function wallSrsBadge(x) {
  let rec = null, curDay = 1;
  if (x.concept) {
    if (!x.srsList?.length) return '';
    // Pick the most urgent (earliest due) studied record for this concept
    const sorted = x.srsList.slice().sort((a, b) => (a.dueDay - a.curDay) - (b.dueDay - b.curDay) || a.stage - b.stage);
    rec = sorted[0];
    curDay = rec.curDay;
  } else if (x.rec?.firstDay) {
    rec = x.rec;
    curDay = x.d?.p ? getCurrentPlanDayNum(x.d.p.plan || x.d.p) : (rec.lastDay || 1);
  }
  if (!rec) return '';
  const stg = Math.max(1, rec.stage || 1);
  const daysLeft = Math.max(0, (rec.dueDay || curDay) - curDay);
  const text = daysLeft <= 0 ? `记忆 Lv.${stg} · 今日待复` : `记忆 Lv.${stg} · ${daysLeft}天后复`;
  return `<span class="wall-srs-badge ${daysLeft <= 0 ? 'due' : ''}">${esc(text)}</span>`;
}

function wallDetail(x) {
  const [min,name,color] = masteryRanks[x.level], next = masteryRanks[x.level+1]?.[0], nextName = masteryRanks[x.level+1]?.[1];
  const srsBadge = wallSrsBadge(x);
  const usedXp = x.concept ? (x.f * conceptXP.used + (x.fWrong || 0) * conceptXP.usedWrong) : 0;
  const directXp = x.concept ? ((x.directRight || 0) * conceptXP.directRight + (x.directWrong || 0) * conceptXP.directWrong) : 0;
  const offWorkXp = x.concept ? ((x.offWork || 0) * conceptXP.offlineWork) : 0;
  const hasAI = typeof activeModel !== 'undefined' && !!activeModel;
  const needAICompleteTip = x.concept && !hasAI && x.gateChecks?.some(c => !c.ok && c.text.includes('完整充分运用'));
  const gateHtml = (x.gateChecks && x.gateChecks.length && nextName) ? `
    <div class="rank-gate-box ${x.xpMetWaitingGate ? 'waiting' : ''}">
      <div class="rank-gate-hd">${x.xpMetWaitingGate ? `🔒 经验已达标，完成以下实战条件即升「${esc(nextName)}」` : `🎯 晋升「${esc(nextName)}」达成条件`}</div>
      <div class="rank-gate-list">${x.gateChecks.map(c => `<span class="rank-gate-pill ${c.ok ? 'ok' : ''}">${c.ok ? '✓' : '○'} ${esc(c.text)}</span>`).join('')}</div>
      ${needAICompleteTip ? `<div class="rank-gate-ai-tip">💡 「完整充分运用」需连接 AI 自动评审手写/推导过程 <button type="button" class="rank-gate-ai-btn" onclick="event.stopPropagation();openAISetup()">去绑定 API →</button></div>` : ''}
    </div>` : '';
  const pct = next ? Math.min(100, Math.max(0, 100 * (x.xp - min) / (next - min))) : 100;
  const activeLabels = x.decks?.size ? [...x.decks].join(' · ') : (x.d?.label || '');
  const archLabels = x.archivedDecks?.size ? [...x.archivedDecks].filter(l => !x.decks?.has(l)).join('、') : '';
  const deckHeader = activeLabels
    ? (archLabels ? `${activeLabels} · 含已删库保留经验（${archLabels}）` : activeLabels)
    : (archLabels ? `📦 原库已删除（${archLabels}）· 经验永久保留` : '📦 已归档知识库 · 经验永久保留');
  return `<div class="mastery-body"><div class="wall-deck-row"><small>${esc(deckHeader)}</small>${srsBadge}</div>
    ${x.concept ? conceptDemoHtml(x) : wallVocabPreviewHtml(x)}
    ${x.concept ? `<p>${esc(x.detail)}</p>` : ''}
    ${x.concept ? `<small class="topic-breakdown">${x.seenXp > 0 ? `遇见 +${x.seenXp}` : '理工科实练计分'}${directXp ? `　直答 +${directXp}` : ''}${offWorkXp ? `　离线思路 +${offWorkXp}` : ''}${usedXp ? `　AI运用 +${usedXp}` : ''} XP${x.fWrong ? `（含答错思路 ${x.fWrong} 次）` : ''}</small>` : ''}
    <div class="record-heading" style="color:${color}">${name}<small>${x.xp}${next?' / '+next:''} XP</small></div>
    <div class="bar"><div class="bar-fill" style="background:${color};width:${pct}%"></div></div>
    ${gateHtml}
    ${x.concept ? `<div class="concept-sources">${[...x.sources].slice(-5).map(source=>'<small>'+esc(source)+'</small>').join('')}</div>` : recallPlot(x)}
    ${x.concept && typeof renderWallConceptFocusFooter === 'function' ? renderWallConceptFocusFooter(x) : ''}</div>`;
}

// Retain both buttons and their row so a second tap can reverse an active
// transition. Only the first expansion of a question needs math typesetting.
function toggleWallItem(index) {
  const grid = document.getElementById('wallGrid');
  stopWallDemo?.();
  const next = records.focus === index ? -1 : index;
  for (const i of [records.focus, next]) {
    if (i < 0) continue;
    const row = grid.children[Math.floor(i / 2)], button = row.children[i % 2];
    const open = i === next;
    if (open) {
      const detail = button.querySelector('.wall-detail > div');
      if (!detail.firstElementChild) {
        const item = records.visible[i];
        detail.innerHTML = wallDetail(item);
        if (item.d?.quiz && !item.concept) renderKatexIn(detail);
      }
    }
    row.classList.toggle(i % 2 ? 'right' : 'left', open);
    button.classList.toggle('expanded', open);
    button.setAttribute('aria-expanded', String(open));
    button.querySelector('.wall-toggle').setAttribute('aria-expanded',String(open));
    button.querySelector('.wall-detail').toggleAttribute('inert',!open);
    if (open && records.visible[i].concept) {
      activateConceptDemo(button,records.visible[i]);
      alignWallDemo(button);
    }
  }
  records.focus = next;
  setTimeout(refreshRecordsScrollGlow, 380);
}

let _recScrollGlowInited = false;
let _recScrollGlowTimer = null;
function refreshRecordsScrollGlow() {
  const sc = document.getElementById('recordsContent');
  const gl = document.getElementById('recordsScrollGlow');
  if (!sc || !gl) return;
  const scrollable = sc.scrollHeight > sc.clientHeight + 14;
  gl.classList.toggle('hidden', !scrollable);
  if (!scrollable) gl.classList.remove('active');
}
function initRecordsScrollGlow() {
  const sc = document.getElementById('recordsContent');
  const gl = document.getElementById('recordsScrollGlow');
  if (!sc || !gl) return;
  if (!_recScrollGlowInited) {
    _recScrollGlowInited = true;
    const pulse = (ms = 920) => {
      if (sc.scrollHeight <= sc.clientHeight + 14) { gl.classList.add('hidden'); return; }
      gl.classList.remove('hidden');
      gl.classList.add('active');
      clearTimeout(_recScrollGlowTimer);
      _recScrollGlowTimer = setTimeout(() => gl.classList.remove('active'), ms);
    };
    sc.addEventListener('scroll', () => pulse(920), { passive: true });
    sc.addEventListener('pointerdown', e => {
      const r = sc.getBoundingClientRect();
      if (r.right - e.clientX <= 42) pulse(1100);
    }, { passive: true });
    sc.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = sc.getBoundingClientRect();
      if (r.right - e.clientX <= 36) pulse(650);
    }, { passive: true });
  }
  requestAnimationFrame(refreshRecordsScrollGlow);
}

// Keep the selected row in view as its height grows and the previous one
// shrinks. Short filtered lists have no scroll range at the start.
function alignWallDemo(card) {
  const pane=document.getElementById('recordsContent');
  const offset=()=>card.getBoundingClientRect().top-pane.getBoundingClientRect().top;
  const initial=offset();
  const duration=document.body.classList.contains('no-micro-anim') || matchMedia('(prefers-reduced-motion:reduce)').matches ? 0:380;
  const started=performance.now();
  let interrupted=false;
  const cancel=()=>{interrupted=true;};
  pane.addEventListener('wheel',cancel,{passive:true});
  pane.addEventListener('pointerdown',cancel);
  function follow(now) {
    const t=duration?Math.min(1,Math.max(0,(now-started)/duration)):1;
    if (!interrupted && card.isConnected && card.classList.contains('expanded')) {
      pane.scrollTop+=offset()-(10+(initial-10)*(1-t)**3);
      if (t<1) {requestAnimationFrame(follow);return;}
    }
    pane.removeEventListener('wheel',cancel);
    pane.removeEventListener('pointerdown',cancel);
  }
  requestAnimationFrame(follow);
}
