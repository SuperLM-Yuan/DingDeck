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

function renderRecords() {
  stopWallDemo?.();
  const r = records, el = document.getElementById('recordsContent');
  const decks = recordDecks();
  const range = decks.filter(d => r.sid === '*' || d.id === r.sid);
  el.innerHTML = `<div class="record-controls">
    <div class="seg"><button class="${!r.wall?'active':''}" onclick="changeRecords('wall',false)">学习记录</button><button class="${r.wall?'active':''}" onclick="changeRecords('wall',true)">成就墙</button></div>
    <select aria-label="选择词库或题库" onchange="changeRecords('sid',this.value)">
      <option value="*">全部词库与题库</option>
      ${decks.map(d=>`<option value="${esc(d.id)}" ${r.sid===d.id?'selected':''}>${esc(d.label)}</option>`).join('')}
    </select></div><div id="recordBody"></div>`;
  el.scrollTop = 0;
  if (r.wall) { loadWall(range); return; }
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

async function loadWall(range) {
  const r = records, body = document.getElementById('recordBody');
  body.innerHTML = '<p class="record-note">正在整理成就…</p>';
  const items = [], concepts = new Map();
  let failed = 0;
  for (const d of range) {
    if (!body.isConnected) return;
    try {
      const data = await loadSubjectData(d.id), seen = {}, filled = {};
      if (d.quiz) {
        collectKnowledge(concepts, d, data);
        continue;
      }
      for (const xp of Object.values(d.p?.exposure || {})) {
        for (const [uid, count] of Object.entries(xp.seen)) seen[uid] = (seen[uid] || 0) + count;
        for (const [uid, count] of Object.entries(xp.filled)) filled[uid] = (filled[uid] || 0) + count;
      }
      for (const x of data.vocab) {
        const uid = 'v_' + x.r;
        const title = x.w;
        const s = seen[uid] || 0, f = filled[uid] || 0;
        const xp = 3*s + 5*f, level = masteryRanks.filter(([min]) => min<=xp).length - 1;
        const rec = d.p?.srs?.[uid];
        items.push({ title, detail: x.m || x.stem, s, f, xp, level, rec, d, uid });
      }
    } catch { failed++; }
  }
  if (!body.isConnected) return;
  for (const item of concepts.values()) {
    item.xp = knowledgeXP(item);
    item.level = masteryRanks.filter(([min]) => min <= item.xp).length - 1;
    item.detail = item.sources.size ? '涉及 ' + item.sources.size + ' 道题，最近记录于 ' + item.last : '尚无学习记录';
    items.push(item);
  }
  r.items = items.sort((a,b)=>b.xp-a.xp || (b.rec?.updatedAt||0)-(a.rec?.updatedAt||0));
  body.innerHTML = `<div class="rank-strip">${masteryRanks.map(([v,name],i)=>`<div>${rankMark(i)}<b>${name}</b><small>${v} XP</small></div>`).join('')}</div>
    <p class="record-note">遇见 +3 XP · 使用 +5 XP。选择题当日首次直答正确，每个考点 +2 XP，答错不加。写出的方法答错也计分，同一题同一考点当天只取较高的作答奖励。${failed?'有 '+failed+' 个库未能加载。':''}</p>
    <input id="wallSearch" type="search" placeholder="搜索单词、释义或知识点" aria-label="搜索成就" oninput="records.search=this.value.trim().toLowerCase();records.focus=-1;records.limit=24;renderWall()">
    <div id="wallGrid"></div>`;
  renderWall();
}

function recallPlot(item) {
  const rec = item.rec;
  if (!rec?.firstDay) return '<p>首次学习后显示记忆曲线</p>';
  const age = Math.max(0,getCurrentPlanDayNum(item.d.p.plan || item.d.p)-rec.lastDay);
  const interval = Math.max(1, rec.dueDay-rec.lastDay);
  const horizon = Math.max(age,interval*2), px = t=>19+213*t/horizon;
  const py = t=>76-66*Math.exp(-0.69*t/interval);
  return `<svg class="recall-plot" viewBox="0 0 248 98" role="img" aria-label="记忆衰减示意，距上次学习 ${age} 天">
    <path d="M19 5V76H240M15 10L19 5 23 10M235 72L240 76 235 80" fill="none" stroke="var(--muted)"/>
    <path d="M${px(interval)} 9V76" stroke="var(--muted)" stroke-dasharray="3 3"/>
    <polyline fill="none" stroke="#26ac9b" stroke-width="2.7" points="${Array.from({length:41},(_,i)=>px(i*horizon/40)+','+py(i*horizon/40)).join(' ')}"/>
    <circle cx="${px(age)}" cy="${py(age)}" r="4.5" fill="#f98437" stroke="var(--card)"/>
    <text x="8" y="87">0</text><text x="${px(interval)+3}" y="90">复习</text><text x="242" text-anchor="end" y="65">${horizon}天</text>
    </svg><small>记忆曲线示意 · 橙点为当前第 ${age} 天<br>复习间隔 ${interval} 天 · ${age>=interval?'已到期':(interval-age)+' 天后复习'}</small>`;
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
        <div class="wall-detail" id="wallDetail${i+j}" ${open?'':'inert'}><div>${open ? wallDetail(x) : ''}</div></div>
      </article>`;
    });
    html += '</div>';
  }
  grid.innerHTML = html + (found.length>cards.length ? '<button class="pill-btn more-wall" onclick="records.limit+=24;renderWall()">继续加载</button>' :
    !cards.length ? '<p class="record-note">没有匹配的词或题目</p>' : '');
  if (cards[r.focus]?.concept) activateConceptDemo(grid.querySelector('.expanded'),cards[r.focus]);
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
    curDay = getCurrentPlanDayNum(x.d?.p?.plan || x.d?.p);
  }
  if (!rec) return '';
  const stg = Math.max(1, rec.stage || 1);
  const daysLeft = Math.max(0, (rec.dueDay || curDay) - curDay);
  const text = daysLeft <= 0 ? `记忆 Lv.${stg} · 今日待复` : `记忆 Lv.${stg} · ${daysLeft}天后复`;
  return `<span class="wall-srs-badge ${daysLeft <= 0 ? 'due' : ''}">${esc(text)}</span>`;
}

function wallDetail(x) {
  const [min,name,color] = masteryRanks[x.level], next = masteryRanks[x.level+1]?.[0];
  const srsBadge = wallSrsBadge(x);
  return `<div class="mastery-body"><div class="wall-deck-row"><small>${esc(x.concept ? [...x.decks].join(' · ') : x.d.label)}</small>${srsBadge}</div>
    ${x.concept ? conceptDemoHtml(x) : ''}
    <p>${esc(x.detail)}</p>
    ${x.concept ? `<small class="topic-breakdown">遇见 +${x.s*conceptXP.seen}　直答 +${x.direct*conceptXP.direct}　使用 +${x.f*conceptXP.used} XP</small>` : ''}
    <div class="record-heading" style="color:${color}">${name}<small>${x.xp}${next?' / '+next:''} XP</small></div>
    <div class="bar"><div class="bar-fill" style="background:${color};width:${next?100*(x.xp-min)/(next-min):100}%"></div></div>
    ${x.concept ? `<div class="concept-sources">${[...x.sources].slice(-5).map(source=>'<small>'+esc(source)+'</small>').join('')}</div>` : recallPlot(x)}</div>`;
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
        if (item.d.quiz && !item.concept) renderKatexIn(detail);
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
