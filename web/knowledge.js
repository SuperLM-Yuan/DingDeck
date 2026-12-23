// Topic evidence is separate from SRS. Seeing the same card again on a
// render or retry must not award repeated XP for the same day and question.
const topicPatterns = [
  ['切线', /切线/], ['割线', /割线/], ['绝对值函数', /绝对值函数/], ['导数', /可导|差商|瞬时变化率/], ['连续性', /连续性|在该点连续/],
  ['泰勒展开', /泰勒|麦克劳林|Taylor/i], ['洛必达法则', /洛[必毕]达|洛皮塔|l.h[oô]pital/i],
  ['等价无穷小', /等价无穷小|无穷小替换/], ['极限', /极限|\\lim\b|lim[_\s(]/i],
  ['变限积分求导', /变限积分|积分上限函数/], ['分部积分法', /分部积分/],
  ['换元积分法', /换元积分|变量代换|换元法/], ['定积分', /定积分|\\int_/],
  ['导数', /求导|导数|微分法|[fgy]['′]\s*\(/], ['极值', /极值|极大值|极小值/],
  ['拐点', /拐点/], ['渐近线', /渐近线/], ['中值定理', /中值定理/],
  ['偏导数', /偏导|\\partial/], ['二重积分', /二重积分|\\iint\b/],
  ['微分方程', /微分方程/], ['幂级数', /幂级数/], ['级数收敛性', /级数.{0,10}(收敛|发散)|敛散性/],
  ['特征值', /特征值|特征向量/], ['矩阵的秩', /矩阵.{0,5}秩|秩为|rank\(/i],
  ['行列式', /行列式|\\det\b/], ['线性方程组', /线性方程组/], ['正交变换', /正交变换/],
  ['二次型', /二次型/], ['正态分布', /正态分布/], ['条件概率', /条件概率/],
  ['全概率公式', /全概率/], ['贝叶斯公式', /贝叶斯|Bayes/i], ['数学期望', /数学期望|期望值/],
  ['方差', /(?<!地)方差/], ['概率密度', /概率密度/], ['传递函数', /传递函数/],
  ['负反馈', /负反馈/], ['开环控制', /开环控制/], ['闭环控制', /闭环控制/],
  ['二阶系统', /二阶系统/], ['阻尼比', /阻尼比/], ['超调量', /超调量/],
  ['拉普拉斯变换', /拉普拉斯|拉氏变换/], ['根轨迹', /根轨迹/], ['稳态误差', /稳态误差/],
  ['频率特性', /频率特性|伯德图|波特图/], ['劳斯判据', /劳斯/], ['奈奎斯特判据', /奈奎斯特/],
  ['矛盾的普遍性与特殊性', /矛盾的普遍性|矛盾的特殊性/], ['具体问题具体分析', /具体问题具体分析/],
  ['物质与意识', /物质与意识|物质决定意识/], ['实践与认识', /实践决定认识|实践与认识/],
  ['劳动二重性', /劳动二重性/], ['商品二因素', /商品二因素|使用价值与价值/],
  ['剩余价值', /剩余价值/], ['生产力与生产关系', /生产力.{0,5}生产关系/],
  ['新质生产力', /新质生产力/], ['中国式现代化', /中国式现代化/],
  ['奇偶性', /奇数|偶数|奇偶性/], ['幂函数求导', /幂函数求导|幂法则/],
  ['泰勒展开', /(?:sin\s*x|e\^x)\s*(?:≈|=)\s*(?:x\s*-\s*x|1\s*\+\s*x)/i],
  ['消防安全', /消防员|消防工作|消防部队|灭火救援/],
  ['软件质量', /软件质量/], ['质量管理', /质量管理/], ['轨道电路', /轨道电路/],
  ['职业道德', /职业道德/], ['职业技能鉴定', /职业技能鉴定/]
];

function topicNames(value) {
  const parts = Array.isArray(value) ? value : String(value || '').split(/[,，、;；\n|｜]/);
  return [...new Set(parts.filter(x => typeof x === 'string').map(x => x.trim().replace(/\s+/g,' ')).filter(Boolean))];
}

function matchTopics(text) {
  return topicNames(topicPatterns.filter(([,re]) => re.test(text)).map(([name]) => name));
}

function questionTopics(q) {
  if (q.topics?.length) return topicNames(q.topics);
  const hint = String(q.hint || '').split('\n')[0].replace(/^.*?】\*{0,2}\s*/, '').split(/（对标|（背题|（真题/)[0];
  const source = [q.stem, hint, q.explanation].join('\n');
  const primary = matchTopics(hint+'\n'+q.stem);
  const found = topicNames([...primary, ...matchTopics(q.explanation || '')]);
  if (found.length) return found.slice(0,6);
  const named = source.match(/(?:知识点|考点|依据|运用|根据)[：:\s]*[「《“]?([\u4e00-\u9fa5]{2,15}?(?:定理|定律|原理|法则|公式|理论|方法|性质|概念|算法))/);
  if (named) return [named[1]];
  if (hint && q.hint?.includes('【')) {
    const tags = topicNames(hint.split('｜').pop().replace(/\$[^$]*\$/g,'').replace(/（.*?）/g,''));
    if (tags.length) return tags.filter(x=>x.length >= 2 && x.length<=30).slice(0,3);
  }
  const phrase = String(q.stem).match(/^(?:关于|什么是|如何理解|简述|解释|试述|请说明)?([\u4e00-\u9fa5A-Za-z]{2,14}?)(?:的|是指|是|具有|包括|分为|属于|指的是|[？?])/);
  return phrase && !/^(以下|下列|哪个|这些|这道题|关于)$/.test(phrase[1]) ? [phrase[1]] : [];
}

function solutionTopics(text, known) {
  const evidence = text.split(/[，。；;\n]/).filter(s => !/(?:不用|不使用|不需要|未用|没有用|不采用|排除|无需|不能用)/.test(s)).join(' ');
  return topicNames([...matchTopics(evidence), ...known.filter(name=>evidence.includes(name))]);
}

const conceptXP = { seen:3, direct:2, used:5 };

function knowledgeXP(item) {
  return item.s * conceptXP.seen + item.f * conceptXP.used + (item.direct || 0) * conceptXP.direct;
}

// The first submission decides direct credit. A later explanation can
// replace a small bonus with full method credit, never stack both.
function scoreTopicEntry(entry) {
  const seen=topicNames(entry.topics);
  const used=topicNames(entry.used);
  const direct=entry.directCorrect ? seen.filter(t=>!used.includes(t)) : [];
  return {seen, used, direct};
}

function topicXpAmount(entry) {
  if (!entry) return 0;
  const { used, direct } = scoreTopicEntry(entry);
  return direct.length * conceptXP.direct + used.length * conceptXP.used;
}

function refreshTopicReward(entry) {
  const pill = document.getElementById('topicRewardXp');
  const xp = topicXpAmount(entry);
  if (pill) {
    pill.textContent = '+' + xp + ' XP';
    pill.classList.toggle('earned', xp > 0);
    pill.hidden = !(quizAnswered || entry.inkUsed?.length);
  }
}

let solutionDraft;
function conceptEntry(q, prog) {
  const date = getTodayDateStr(), key = date + '/' + q.id;
  if (!prog.concepts) prog.concepts = {};
  if (!prog.concepts[key]) {
    prog.concepts[key] = { date, uid:String(q.id), topics:questionTopics(q), used:[], text:'', updatedAt:Date.now() };
    saveState();
  }
  const entry = prog.concepts[key];
  const mergedUsed = topicNames([...(entry.typedUsed ?? entry.used ?? []), ...(entry.inkUsed || [])]).join('、');
  if (solutionDraft?.question !== q || solutionDraft?.key !== key) {
    solutionDraft = { question:q, key, text:entry.text || '', used:mergedUsed, open:false, manualDirty:false };
  } else if (!solutionDraft.manualDirty && mergedUsed && mergedUsed !== solutionDraft.used) {
    solutionDraft.used = mergedUsed;
  }
  return entry;
}

function solutionPanel(q, prog) {
  const entry = conceptEntry(q, prog), draft = solutionDraft;
  const xp = topicXpAmount(entry);
  const showXp = !!(quizAnswered || entry.inkUsed?.length || entry.used?.length);
  const hasSaved = !!(entry.used?.length || (entry.text && entry.text.trim()));
  const statusText = quizAnswered
    ? (hasSaved ? '已自动记录思路，修改后自动更新 XP' : '补充思路或知识点后自动更新 XP')
    : '选答后自动识别计入 XP，回翻可修改；答错也计分';
  return `<details class="solution-panel" ${draft.open ? 'open' : ''} ontoggle="if(this.isConnected && solutionDraft) solutionDraft.open=this.open">
    <summary><span class="sol-sum-left">${q.qtype==='card'?'我的回忆':'我的解题过程'} <small>${revealed ? '查看 / 修改知识点' : '可选 · 支持打字或语音输入'}</small></span><span class="sol-xp-pill ${xp > 0 ? 'earned' : ''}" id="topicRewardXp" ${showXp ? '' : 'hidden'}>+${xp} XP</span></summary>
    ${revealed ? `<label>题目涉及的知识点<input id="seenTopics" value="${esc(entry.topics.join('、'))}" onchange="correctSeenTopics(this.value)"></label>` : ''}
    <textarea id="solutionText" rows="3" placeholder="写下或语音输入推导思路，如：用洛必达法则，分子分母分别求导…" oninput="editSolution(this.value)">${esc(draft.text)}</textarea>
    <label>已使用的知识点 · 选答后自动识别，可随时修改（用顿号分隔）
      <input id="usedTopics" value="${esc(draft.used)}" placeholder="选答后自动提取（联网 AI 时更精准），也可手动填写" oninput="updateUsedTopics(this.value, true)">
    </label>
    <div class="solution-actions"><button class="pill-btn" onclick="analyzeSolution(this)">AI 分析思路</button>
    <small id="solutionMessage">${statusText}</small></div>
  </details>`;
}

function correctSeenTopics(value) {
  const e = state.quizProg[state.subject].concepts[solutionDraft.key];
  e.topics = topicNames(value);
  e.updatedAt = Date.now();
  refreshTopicReward(e);
  saveState();
}

function updateUsedTopics(value, manual = false) {
  if (!solutionDraft) return;
  solutionDraft.used = value;
  if (manual) solutionDraft.manualDirty = true;
  if (quizAnswered) {
    const prog = state.quizProg[state.subject];
    const entry = prog?.concepts?.[solutionDraft.key];
    if (entry) {
      entry.typedUsed = topicNames(value);
      entry.used = topicNames([...entry.typedUsed, ...(entry.inkUsed || [])]);
      if (entry.used.length > 0) entry.directCorrect = false;
      if (manual) entry.manualEditedAt = Date.now();
      entry.updatedAt = Date.now();
      refreshTopicReward(entry);
      saveState();
      const msg = document.getElementById('solutionMessage');
      if (msg && manual) msg.textContent = '✓ 已保存并更新 XP';
    }
  }
}

function editSolution(text) {
  const entry = state.quizProg[state.subject].concepts[solutionDraft.key];
  solutionDraft.text = text;
  if (entry) entry.text = text;
  const localMatched = solutionTopics(text, entry.topics);
  const value = topicNames([...localMatched, ...(entry.inkUsed || [])]).join('、');
  const inp = document.getElementById('usedTopics');
  if (inp) inp.value = value;
  solutionDraft.manualDirty = false;
  updateUsedTopics(value, false);
}

function commitTopicUse(sid, qid, correct) {
  const prog = state.quizProg[sid];
  const key = getTodayDateStr() + '/' + qid;
  const entry = prog?.concepts?.[key];
  if (!entry) return;
  const draft = (solutionDraft && solutionDraft.question?.id === qid && solutionDraft.key === key) ? solutionDraft : null;
  const qObj = draft?.question || (typeof queue !== 'undefined' ? queue.find(x => x && x.id === qid) : null);
  if (draft) {
    entry.text = draft.text || '';
    const rawTyped = draft.used && draft.used.trim()
      ? topicNames(draft.used)
      : (entry.text.trim() ? solutionTopics(entry.text, entry.topics) : []);
    entry.typedUsed = rawTyped;
    entry.used = topicNames([...entry.typedUsed, ...(entry.inkUsed || [])]);
    if (entry.used.length > 0) entry.directCorrect = false;
  } else {
    entry.used = topicNames([...(entry.typedUsed || entry.used || []), ...(entry.inkUsed || [])]);
  }
  const hasInkNow = typeof hasActiveInkForQuestion === 'function' && hasActiveInkForQuestion(sid, qid);
  if (typeof correct === 'boolean' && entry.directCorrect === undefined) {
    // A journal row from an earlier version is already an attempt.
    const prior = prog.journal?.[key];
    entry.directCorrect = correct && (!prior || prior.deleted === true) &&
      !String(entry.text || '').trim() && entry.used.length === 0 && !hasInkNow;
  }
  entry.updatedAt = Date.now();
  refreshTopicReward(entry);

  // Seamless background auto-recognition on answer submit (Text/Voice + Handwriting across all devices!)
  const textToAnalyze = String(entry.text || '').trim();
  if (textToAnalyze.length >= 2 && qObj && typeof activeModel !== 'undefined' && activeModel) {
    autoAnalyzeSolutionBg(sid, qObj, key, textToAnalyze);
  }
  if (hasInkNow && qObj && typeof autoRecognizeInkOnAnswer === 'function') {
    autoRecognizeInkOnAnswer(sid, qObj, key);
  }
}

async function autoAnalyzeSolutionBg(sid, q, key, text) {
  const prog = state.quizProg?.[sid], entry = prog?.concepts?.[key];
  if (!entry || !activeModel || !text) return;
  if (entry._aiTextDone === text) return;
  const config = activeModel;
  const startedAt = Date.now();
  entry._aiTextDone = text;
  try {
    const result = await personalModel(
      '只提取学习者实际写出或使用的方法。即使算错也保留，不要根据标准答案猜测。有同义词时优先使用候选知识点名称。返回 JSON 对象 {"used":["方法名"]}。',
      { 题干: q.stem, 解题过程: text, 候选: questionTopics(q) },
      config
    );
    if (!Array.isArray(result?.used)) return;
    const targetEntry = state.quizProg?.[sid]?.concepts?.[key];
    if (!targetEntry) return;
    if (targetEntry.manualEditedAt && targetEntry.manualEditedAt > startedAt) return;
    const aiUsed = topicNames(result.used);
    if (!aiUsed.length) return;
    const prevSet = new Set(targetEntry.used || []);
    targetEntry.typedUsed = topicNames([...(targetEntry.typedUsed || []), ...aiUsed]);
    targetEntry.used = topicNames([...targetEntry.typedUsed, ...(targetEntry.inkUsed || [])]);
    if (targetEntry.used.length > 0) targetEntry.directCorrect = false;
    targetEntry.updatedAt = Date.now();
    saveState();

    const added = targetEntry.used.filter(t => !prevSet.has(t));
    const viewingSame = state.subject === sid && solutionDraft?.key === key && queue?.[0]?.id === q.id;
    if (viewingSame) {
      const mergedStr = targetEntry.used.join('、');
      if (!solutionDraft.manualDirty) {
        solutionDraft.used = mergedStr;
        const inp = document.getElementById('usedTopics');
        if (inp) inp.value = mergedStr;
      }
      refreshTopicReward(targetEntry);
      const msg = document.getElementById('solutionMessage');
      if (msg) msg.textContent = '✨ AI 已自动识别思路并计入 +' + topicXpAmount(targetEntry) + ' XP，可修改';
    } else if (added.length && typeof showKeyToast === 'function') {
      showKeyToast(`✨ 已自动识别上题思路：${added.join('、')} (+${topicXpAmount(targetEntry)} XP)`, 'ok');
    }
  } catch (e) {
    // Silent fallback: local keyword recognition already succeeded offline
  }
}

async function analyzeSolution(button) {
  const draft = solutionDraft, message = document.getElementById('solutionMessage');
  if (!draft.text.trim()) { message.textContent='请先写下解题过程'; return; }
  button.disabled = true;
  message.textContent='分析中…';
  try {
    const q = draft.question, text = draft.text;
    const config = await requireAI();
    if (!button.isConnected || draft !== solutionDraft || draft.text !== text) return;
    confirmModel(config,'这道题的题干、候选知识点与解题过程');
    const result = await personalModel('只提取学习者实际写出或使用的方法。即使算错也保留，不要根据标准答案猜测。返回 JSON 对象 {"used":["方法名"]}。', {题干:q.stem, 解题过程:text, 候选:questionTopics(q)},config);
    if (!button.isConnected || draft !== solutionDraft || draft.text !== text) return;
    if (!Array.isArray(result.used)) throw new Error('模型需要返回 used 数组');
    const value = topicNames(result.used).join('、');
    document.getElementById('usedTopics').value=value;
    updateUsedTopics(value, true);
    message.textContent = '✓ 分析完成，已自动计入 XP，可手动修正';
  } catch(e) { message.textContent=e.message; }
  finally { button.disabled=false; }
}

// Combine by topic across questions and, for the all-decks wall, across papers.
function collectKnowledge(map, d, data) {
  const byId = new Map(data.questions.map(q=>[String(q.id),q]));
  const entries = {...d.p?.concepts};
  for (const [key, old] of Object.entries(d.p?.journal || {})) {
    if (old.deleted || entries[key]) continue;
    const q = byId.get(String(old.uid));
    if (q) entries[key] = { ...old, topics:questionTopics(q), used:[] };
  }
  function topic(name) {
    if (!map.has(name)) map.set(name,{title:name, decks:new Set(), sources:new Set(), examples:[], srsList:[], s:0,f:0,direct:0,last:'',d,concept:true});
    const item = map.get(name);
    item.decks.add(d.label);
    return item;
  }
  const curDay = getCurrentPlanDayNum(d.p?.plan || d.p);
  for (const q of data.questions) {
    const qRec = d.p?.srs?.[String(q.id)];
    for (const name of questionTopics(q)) {
      const it = topic(name);
      it.examples.push({q,label:d.label});
      if (qRec && qRec.firstDay) it.srsList.push({ stage: qRec.stage || 1, dueDay: qRec.dueDay || curDay, curDay });
    }
  }
  for (const e of Object.values(entries)) {
    const q = byId.get(String(e.uid));
    if (!q) continue;
    const {seen,used,direct}=scoreTopicEntry(e);
    for (const name of new Set([...seen, ...used])) {
      const item = topic(name);
      if (!item.examples.length) item.examples.push({q,label:d.label});
      if (seen.includes(name)) item.s++;
      if (used.includes(name)) item.f++;
      if (direct.includes(name)) item.direct++;
      if (e.date > item.last) item.last = e.date;
      item.sources.add(d.label+' · '+q.set+' 第'+q.qnum+'题');
    }
  }
}


function renderStudyFlashcard(q, prog) {
  return `<div class="card lesson-card">
    <div class="card-top"><span class="badge new">${esc(q.lessonType || "知识卡")} · ${esc(q.set)}</span><span class="badge">剩余 ${queue.length} 张</span></div>
    <div class="lesson-face" role="button" tabindex="0" aria-expanded="${revealed}"
      onclick="revealed=!revealed;playSfx('flip');renderCurrentSubject()"
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();this.click()}">
      <div class="lesson-question">${renderMd(q.stem)}</div>
      ${revealed ? `<div class="lesson-answer">${renderMd(q.answer)}${renderMd(q.explanation)}</div>` : '<small>先回忆，再轻点查看答案</small>'}
    </div>
    ${revealed && typeof questionVisualHtml === "function" ? questionVisualHtml(q, state.subject) : ''}
    ${revealed || !['公式填空','语义挖空'].includes(q.lessonType) ? lessonGraphButton(q) : ''}
    ${revealed ? sourceDetail(q) : ''}
    ${solutionPanel(q,prog)}
  </div>
  <div class="dock ${revealed?'two':''}">
    ${revealed ? '<button class="act-btn btn-no" onclick="markSubjectiveQ(false)">再练一次<small>3 张后回炉</small></button><button class="act-btn btn-ok" onclick="markSubjectiveQ(true)">已掌握<small>下一张</small></button>' :
      '<button class="act-btn btn-full" onclick="revealed=true;playSfx(&quot;flip&quot;);renderCurrentSubject()">翻面核对</button>'}
  </div>`;
}
