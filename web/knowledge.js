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
  ['三重积分', /三重积分|\\iiint\b/], ['曲线积分', /曲线积分|\\oint\b/], ['曲面积分', /曲面积分|\\oiint\b/],
  ['格林公式', /格林公式/], ['空间解析几何', /空间解析几何|旋转曲面|点到空间直线|空间直线与平面|平面方程/],
  ['向量代数', /向量代数|向量积|叉积|混合积/], ['向量空间', /向量空间|过渡矩阵|基变换/],
  ['微分方程', /微分方程|欧拉方程/], ['幂级数', /幂级数/], ['傅里叶级数', /傅里叶级数|狄利克雷/],
  ['级数收敛性', /级数.{0,10}(收敛|发散)|敛散性/],
  ['特征值', /特征值|特征向量/], ['矩阵的秩', /矩阵.{0,5}秩|秩为|rank\(/i],
  ['行列式', /行列式|\\det\b|克拉默/], ['线性方程组', /线性方程组/], ['正交变换', /正交变换/],
  ['二次型', /二次型/], ['正态分布', /正态分布/], ['条件概率', /条件概率/],
  ['全概率公式', /全概率/], ['贝叶斯公式', /贝叶斯|Bayes/i], ['数学期望', /数学期望|期望值/],
  ['方差', /(?<!地)方差/], ['概率密度', /概率密度|分布函数/],
  ['大数定律', /大数定律|辛钦|依概率收敛/], ['中心极限定理', /中心极限定理|棣莫弗|列维/],
  ['抽样分布', /抽样分布|样本均值|样本方差|卡方分布|\\chi\^2/],
  ['参数估计', /参数估计|最大似然|矩估计|置信区间|无偏估计/], ['假设检验', /假设检验|两类错误|拒绝域|显著性水平/],
  ['传递函数', /传递函数/],
  ['负反馈', /负反馈/], ['开环控制', /开环控制/], ['闭环控制', /闭环控制/],
  ['二阶系统', /二阶系统/], ['阻尼比', /阻尼比/], ['超调量', /超调量/],
  ['拉普拉斯变换', /拉普拉斯|拉氏变换/], ['根轨迹', /根轨迹/], ['稳态误差', /稳态误差/],
  ['频率特性', /频率特性|伯德图|波特图|Bode/i], ['劳斯判据', /劳斯|赫尔维茨/], ['奈奎斯特判据', /奈奎斯特|Nyquist/i],
  ['串联校正', /串联校正|超前校正|滞后校正|PID|前馈校正|复合校正|前置滤波器/],
  ['离散系统', /离散系统|脉冲传递函数|朱利判据|最少拍|零阶保持器|\bz\s*变换/i],
  ['相平面法', /相平面|相轨迹|奇点|极限环/], ['状态空间', /状态空间|状态反馈|极点配置|状态观测器|全维观测器|能控性|能观性|完全能控|完全能观|内模原理|李雅普诺夫/],
  ['矛盾的普遍性与特殊性', /矛盾的普遍性|矛盾的特殊性/], ['具体问题具体分析', /具体问题具体分析/],
  ['物质与意识', /物质与意识|物质决定意识/], ['实践与认识', /实践决定认识|实践与认识/],
  ['劳动二重性', /劳动二重性/], ['商品二因素', /商品二因素|使用价值与价值/],
  ['剩余价值', /剩余价值|不变资本|可变资本/], ['生产力与生产关系', /生产力.{0,5}生产关系/],
  ['新质生产力', /新质生产力|高质量发展/], ['中国式现代化', /中国式现代化/],
  ['马克思主义基本特征', /马克思主义的?鲜明特征|马克思主义的?本质属性|马克思主义的?创立/],
  ['科学社会主义', /科学社会主义|共产党宣言|共产主义社会/],
  ['马克思主义中国化', /马克思主义中国化|两个结合/], ['毛泽东思想', /毛泽东思想/],
  ['新民主主义革命', /新民主主义革命|三大法宝|遵义会议|五四运动/],
  ['社会主义改造', /社会主义改造|一化三改|和平赎买|论十大关系|人民内部矛盾/],
  ['中国特色社会主义理论体系', /邓小平理论|三个代表|科学发展观|十一届三中全会/],
  ['习近平新时代中国特色社会主义思想', /十个明确|十四个坚持|六个必须坚持|两个确立|总体国家安全观|三个务必|自我革命/],
  ['以人民为中心', /以人民为中心|共同富裕|人民立场/],
  ['全过程人民民主', /全过程人民民主|人民代表大会制度/], ['全面依法治国', /全面依法治国|宪法/],
  ['近代早期探索', /洋务运动|资政新篇|天朝田亩制度|辛亥革命|近代中国/],
  ['人生观与理想信念', /人生观|人生目的|人生价值|理想信念/],
  ['社会主义核心价值观与道德法治', /社会主义核心价值观|中国精神|为人民服务|集体主义/],
  ['当代世界经济与政治', /新型国际关系|全球发展倡议|全人类共同价值|人类命运共同体/],
  ['英一完形填空', /完形填空/], ['英一阅读理解', /阅读理解|干扰项排雷|例证题|观点态度题/],
  ['英一核心语法', /非谓语动词|部分倒装|虚拟语气|同位语从句|定语从句/],
  ['长难句拆解', /长难句|三刀拆句法/], ['英一英译汉', /英译汉|划线句/],
  ['英一新题型', /新题型|七选五|段落排序/], ['英一小作文写作', /小作文/], ['英一大作文写作', /大作文/],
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

const conceptXP = { seen:2, directRight:3, directWrong:0, used:5, usedWrong:3, offlineWork:1 };

// Memorization / humanities / vocab subjects award +2 XP on encounter;
// STEM / calculation subjects (Math, Physics, Control, CS, etc.) require actual answering/derivation (0 seen XP).
const STEM_DECK_RE = /数学|高数|线代|线性代数|概率论|微积分|物理|力学|电磁|光学|电路|模电|数电|信号与系统|自控|自动控制|控制原理|控制工程|数据结构|算法|计组|计算机组成|操作系统|计网|408|编程|代码|化学|有机化学|无机化学|物理化学|材料力学|理论力学|流体力学|工程热力学|机械|通信原理|编译原理|离散数学|运筹学|统计学|计量经济|数一|数二|数三/i;
const HUMANITIES_DECK_RE = /政治|马原|毛中特|毛概|史纲|思修|肖秀荣|腿姐|历史|近代史|世界史|地理|语文|文学|哲学|法学|法考|民法|刑法|宪法|行政法|医学|中医|解剖|药理|病理|生理|护理|教育学|心理学|管理学|经济学|市场营销|新闻|传播|公考|申论|常识|英语|日语|德语|法语|俄语|韩语|词|背诵|简答|概念/i;

function deckAwardsSeenXp(deckMeta, deckData) {
  if (deckMeta?.type === 'vocab' || deckMeta?.quiz === false) return true;
  const id = String(deckMeta?.id || deckData?.id || '').toLowerCase();
  const rawId = String(deckMeta?.id || deckData?.id || '');
  if (typeof state !== 'undefined' && state?.deckSeenXpMap && typeof state.deckSeenXpMap[rawId] === 'boolean') {
    return state.deckSeenXpMap[rawId];
  }
  if (typeof deckData?.seenXp === 'boolean') return deckData.seenXp;
  if (id === 'politics' || id === 'kaoyan_en1_quiz') return true;
  if (id === 'math1' || id === 'control816') return false;
  const title = String(deckMeta?.label || deckData?.name || '');
  if (STEM_DECK_RE.test(title)) return false;
  if (HUMANITIES_DECK_RE.test(title)) return true;
  const qs = Array.isArray(deckData?.questions) ? deckData.questions : [];
  if (qs.length) {
    const mathLike = qs.filter(q => /\$[^$]+\$|\\(?:frac|int|lim|sum|sqrt|partial|matrix)/i.test(String(q.stem || '') + String(q.explanation || ''))).length;
    if (mathLike / qs.length >= 0.25) return false;
  }
  return true;
}

function refreshDeckSeenXpSetting() {
  const row = document.getElementById('rowDeckSeenXp');
  const sel = document.getElementById('selDeckSeenXp');
  const hint = document.getElementById('lblDeckSeenXpHint');
  if (!row || !sel) return;
  const vocab = typeof isVocabSubject === 'function' && isVocabSubject();
  row.style.display = vocab ? 'none' : '';
  if (vocab) return;
  const sid = state.subject;
  const data = typeof DATA_CACHE !== 'undefined' ? DATA_CACHE[sid] : null;
  const meta = typeof getAllSubjects === 'function' ? getAllSubjects().find(x => x.id === sid) : { id: sid, quiz: true };
  const isMem = deckAwardsSeenXp(meta, data);
  sel.value = isMem ? 'memorize' : 'stem';
  if (hint) {
    const src = (state?.deckSeenXpMap && typeof state.deckSeenXpMap[sid] === 'boolean')
      ? '已手动设定'
      : (typeof data?.seenXp === 'boolean' ? '导入时已设定' : '系统自动判定');
    hint.textContent = `${src} · ${isMem ? '遇见 +2 XP' : '仅作答计分'}`;
  }
}

function changeDeckSeenXp(mode) {
  const sid = state.subject;
  const isMem = mode === 'memorize';
  if (!state.deckSeenXpMap || typeof state.deckSeenXpMap !== 'object') state.deckSeenXpMap = {};
  state.deckSeenXpMap[sid] = isMem;
  const custom = Array.isArray(state.customDecks) ? state.customDecks.find(d => d.id === sid) : null;
  if (custom) custom.seenXp = isMem;
  if (typeof DATA_CACHE !== 'undefined' && DATA_CACHE[sid]) DATA_CACHE[sid].seenXp = isMem;
  saveState();
  refreshDeckSeenXpSetting();
  if (typeof renderWall === 'function' && document.getElementById('recordsModal')?.classList.contains('open') && typeof records !== 'undefined' && records?.wall) {
    renderRecords();
  }
  if (typeof showKeyToast === 'function') {
    showKeyToast(isMem ? '已设为「文科 / 背诵类」（遇见 +2 XP）' : '已设为「理工 / 实练类」（仅作答计分）', 'ok');
  }
}

function knowledgeXP(item) {
  const sXp = typeof item.seenXp === 'number' ? item.seenXp : (item.s * conceptXP.seen);
  return sXp
    + item.f * conceptXP.used
    + (item.fWrong || 0) * conceptXP.usedWrong
    + (item.directRight || 0) * conceptXP.directRight
    + (item.directWrong || 0) * conceptXP.directWrong
    + (item.offWork || 0) * conceptXP.offlineWork;
}

// High-rank mastery gates:
// First 3 tiers (初识/拾光/进阶) are pure XP for smooth early momentum.
// Top 3 tiers (精通/卓越/星耀) require XP + cross-day retention + AI-verified complete application (+ recent accuracy).
const CONCEPT_HIGH_GATES = {
  3: { xp: 56,  days: 2, complete: 1, acc: 0    }, // 精通
  4: { xp: 112, days: 4, complete: 2, acc: 0.75 }, // 卓越
  5: { xp: 200, days: 7, complete: 3, acc: 0.85 }, // 星耀
};
const VOCAB_HIGH_GATES = {
  3: { xp: 56,  days: 2, stage: 2 }, // 精通
  4: { xp: 112, days: 4, stage: 3 }, // 卓越
  5: { xp: 200, days: 7, stage: 4 }, // 星耀
};

function evaluateMasteryRank(item, ranks) {
  const xp = Number(item.xp) || 0;
  let level = 0;
  // Ranks 0, 1, 2: pure XP
  for (let i = 1; i <= 2 && i < ranks.length; i++) {
    if (xp >= ranks[i][0]) level = i;
  }
  const buildChecks = (targetLv) => {
    const reqXp = ranks[targetLv][0];
    if (item.concept) {
      const g = CONCEPT_HIGH_GATES[targetLv];
      const days = item.daysCount || 0;
      const comp = item.complete || 0;
      const graded = item.recentGraded || 0;
      const acc = item.recentAcc || 0;
      const checks = [
        { ok: xp >= reqXp, text: `经验 ${xp}/${reqXp} XP` },
        { ok: days >= g.days, text: `跨天练习 ${days}/${g.days} 天` },
        { ok: comp >= g.complete, text: `完整充分运用 ${comp}/${g.complete} 次` },
      ];
      if (g.acc > 0) {
        const pct = Math.round(g.acc * 100);
        const curPct = graded ? Math.round(acc * 100) : 0;
        checks.push({ ok: graded > 0 && acc >= g.acc, text: `近5次正确率 ${graded ? curPct + '%' : '待作答'}/${pct}%` });
      }
      return checks;
    } else {
      const g = VOCAB_HIGH_GATES[targetLv];
      const days = item.daysCount || 0;
      const stg = item.rec?.stage || 0;
      const checks = [
        { ok: xp >= reqXp, text: `经验 ${xp}/${reqXp} XP` },
        { ok: days >= g.days, text: `跨天遇见 ${days}/${g.days} 天` },
      ];
      if (targetLv === 3) {
        checks[1] = { ok: days >= g.days || stg >= g.stage, text: `跨天 ≥${g.days} 天或记忆 Lv.${g.stage}` };
      } else {
        checks.push({ ok: stg >= g.stage, text: `记忆稳固 Lv.${stg}/Lv.${g.stage}` });
      }
      return checks;
    }
  };

  if (level === 2) {
    for (let lv = 3; lv < ranks.length; lv++) {
      const checks = buildChecks(lv);
      if (checks.every(c => c.ok)) level = lv;
      else break;
    }
  }
  const nextLv = level + 1 < ranks.length ? level + 1 : -1;
  const gateChecks = (nextLv >= 3) ? buildChecks(nextLv) : [];
  const xpMetWaitingGate = nextLv >= 3 && xp >= ranks[nextLv][0] && gateChecks.some(c => !c.ok);
  return { level, nextLv, gateChecks, xpMetWaitingGate };
}

// Direct answering gives the exact same XP regardless of AI (+3 right / +2 wrong).
// Offline thought (>=8 chars) or whiteboard writing adds +1; AI mode upgrades to +5/+3 method credit + completeUsed.
function scoreTopicEntry(entry) {
  const seen = topicNames(entry.topics);
  const used = topicNames(entry.used);
  const targets = seen.length ? seen : used;
  const isRight = entry.correct === true || (entry.correct === undefined && entry.directCorrect === true);
  const isWrong = entry.correct === false;
  if (entry.offlineMode) {
    return {
      seen, used,
      directRight: isRight ? targets : [],
      directWrong: isWrong ? targets : [],
      offWork: entry.offlineWork ? targets : [],
      aiUsed: [], complete: [], offlineMode: true
    };
  }
  const hasAiUsed = used.length > 0;
  const directRight = (!hasAiUsed && isRight) ? seen : [];
  const directWrong = (!hasAiUsed && isWrong) ? seen : [];
  const complete = topicNames([
    ...(entry.completeUsed || []),
    ...(entry.typedComplete || []),
    ...(entry.inkComplete || []),
  ]).filter(t => used.includes(t));
  return {
    seen, used,
    directRight, directWrong, offWork: [],
    aiUsed: hasAiUsed ? used : [],
    complete, offlineMode: false
  };
}

function topicXpAmount(entry) {
  if (!entry) return 0;
  const s = scoreTopicEntry(entry);
  if (s.offlineMode) {
    return s.directRight.length * conceptXP.directRight
      + s.directWrong.length * conceptXP.directWrong
      + s.offWork.length * conceptXP.offlineWork;
  }
  const perUsed = entry.correct === false ? conceptXP.usedWrong : conceptXP.used;
  return s.directRight.length * conceptXP.directRight
    + s.directWrong.length * conceptXP.directWrong
    + s.aiUsed.length * perUsed;
}

function topicRewardLabel(entry) {
  const xp = topicXpAmount(entry);
  if (!entry || xp <= 0) return '未计经验';
  const s = scoreTopicEntry(entry);
  if (s.aiUsed.length > 0) {
    return `识别 ${s.aiUsed.length} 个知识点 · +${xp} 经验`;
  }
  if (s.directRight.length > 0 && s.offWork.length > 0) {
    return `答对+思路 · +${xp} 经验`;
  }
  if (s.directRight.length > 0) {
    return `直选答对 · +${xp} 经验（未写过程）`;
  }
  if (s.offWork.length > 0) {
    return `思路记录 · +${xp} 经验`;
  }
  return `+${xp} 经验`;
}

function shouldShowTopicXp(entry) {
  if (!entry) return false;
  if (topicXpAmount(entry) <= 0) return false;
  if (typeof quizAnswered !== 'undefined' && quizAnswered) return true;
  if (window.scanInk?.active && window.scanInk.answeredIds?.has(String(entry.uid))) return true;
  return false;
}

function refreshTopicReward(entry) {
  const pill = document.getElementById('topicRewardXp');
  const xp = topicXpAmount(entry);
  if (pill) {
    pill.textContent = topicRewardLabel(entry);
    pill.classList.toggle('earned', xp > 0);
    pill.hidden = !shouldShowTopicXp(entry);
  }
}

let solutionDraft;

function resolveConceptAttemptKey(q, prog) {
  const date = getTodayDateStr(), base = date + '/' + q.id;
  if (!prog.concepts) prog.concepts = {};
  // Keep the exact bound key when re-rendering the active attempt OR reviewing an earlier attempt via quizTrail
  if (solutionDraft && solutionDraft.question === q && solutionDraft.key && prog.concepts[solutionDraft.key]) {
    return solutionDraft.key;
  }
  // In scanInk paper review, swiping back to a question already answered in THIS paper session shows that completed attempt
  if (window.scanInk?.active && window.scanInk.answeredIds?.has(String(q.id))) {
    let lastCompleted = '';
    for (let k = 1; k < 1000; k++) {
      const cand = k === 1 ? base : (base + '#' + k);
      const ex = prog.concepts[cand];
      if (!ex) break;
      if (typeof ex.correct === 'boolean') lastCompleted = cand;
    }
    if (lastCompleted) return lastCompleted;
  }
  // Fresh attempt / retry (回炉重刷): find the first unanswered slot, or allocate #2/#3... if prior attempts are already answered
  for (let k = 1; k < 1000; k++) {
    const cand = k === 1 ? base : (base + '#' + k);
    const existing = prog.concepts[cand];
    if (!existing) return cand;
    if (typeof existing.correct !== 'boolean') return cand;
  }
  return base + '#' + Date.now();
}

function findActiveConceptKey(prog, qid) {
  const date = getTodayDateStr(), base = date + '/' + qid;
  if (!prog?.concepts) return base;
  let lastKey = base;
  for (let k = 1; k < 1000; k++) {
    const cand = k === 1 ? base : (base + '#' + k);
    if (!prog.concepts[cand]) break;
    lastKey = cand;
    if (typeof prog.concepts[cand].correct !== 'boolean') return cand;
  }
  return lastKey;
}

function conceptEntry(q, prog) {
  const date = getTodayDateStr();
  if (!prog.concepts) prog.concepts = {};
  const key = resolveConceptAttemptKey(q, prog);
  if (!prog.concepts[key]) {
    const m = /#(\d+)$/.exec(key);
    prog.concepts[key] = {
      date, uid:String(q.id), attempt: m ? Number(m[1]) : 1,
      topics:questionTopics(q), used:[], text:'', updatedAt:Date.now()
    };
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
  const showXp = shouldShowTopicXp(entry);
  const hasAI = typeof activeModel !== 'undefined' && !!activeModel;
  const hasSaved = !!(entry.used?.length || (entry.text && entry.text.trim()));
  const statusText = hasAI
    ? (quizAnswered
        ? (hasSaved ? '已自动记录思路，修改后自动更新 XP' : '未写推导过程：选对计基础分，答错 0 经验（补充思路自动识别知识点）')
        : '已连接 AI：写过程/手写自动识别知识点，答错且无有效推导 0 经验')
    : (quizAnswered
        ? '离线模式：选对计基础分，写思路(≥8字)再 +1，答错无过程 0 经验'
        : '离线模式：选对计基础分，写思路(≥8字)再 +1，答错无过程 0 经验');
  return `<details class="solution-panel" ${draft.open ? 'open' : ''} ontoggle="if(this.isConnected && solutionDraft) solutionDraft.open=this.open">
    <summary><span class="sol-sum-left">${q.qtype==='card'?'我的回忆':'我的解题过程'} <small>${revealed ? '查看 / 修改知识点' : '可选 · 支持打字或语音输入'}</small></span><span class="sol-xp-pill ${xp > 0 ? 'earned' : ''}" id="topicRewardXp" ${showXp ? '' : 'hidden'}>${topicRewardLabel(entry)}</span></summary>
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
  if (entry) {
    entry.text = text;
    if (entry.offlineMode) {
      const hasInkNow = typeof hasActiveInkForQuestion === 'function' && hasActiveInkForQuestion(state.subject, solutionDraft.question?.id);
      entry.offlineWork = text.trim().length >= 8 || hasInkNow;
      refreshTopicReward(entry);
      saveState();
    }
  }
  const localMatched = solutionTopics(text, entry.topics);
  const value = topicNames([...localMatched, ...(entry.inkUsed || [])]).join('、');
  const inp = document.getElementById('usedTopics');
  if (inp) inp.value = value;
  solutionDraft.manualDirty = false;
  updateUsedTopics(value, false);
}

function commitTopicUse(sid, qid, correct) {
  const prog = state.quizProg[sid];
  const key = (solutionDraft && solutionDraft.question?.id === qid && solutionDraft.key && prog?.concepts?.[solutionDraft.key])
    ? solutionDraft.key
    : findActiveConceptKey(prog, qid);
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
  const hasAI = typeof activeModel !== 'undefined' && !!activeModel;
  const textToAnalyze = String(entry.text || '').trim();
  if (typeof correct === 'boolean') {
    entry.correct = correct;
    if (window.scanInk?.active && window.scanInk.answeredIds) window.scanInk.answeredIds.add(String(qid));
    if (hasAI) {
      entry.offlineMode = false;
      if (entry.directCorrect === undefined) {
        const prior = prog.journal?.[key];
        entry.directCorrect = correct && (!prior || prior.deleted === true) &&
          !textToAnalyze && entry.used.length === 0 && !hasInkNow;
      }
    } else {
      // Offline basic scoring: right +2, wrong +1, plus +1 if typed >=8 chars OR wrote on whiteboard
      entry.offlineMode = true;
      entry.offlineWork = textToAnalyze.length >= 8 || hasInkNow;
    }
  } else if (!hasAI && entry.offlineMode) {
    entry.offlineWork = textToAnalyze.length >= 8 || hasInkNow;
  }
  entry.updatedAt = Date.now();
  refreshTopicReward(entry);

  // Automatic derivation & completeUsed evaluation strictly requires a bound AI API.
  if (textToAnalyze.length >= 2 && qObj) {
    if (hasAI) {
      autoAnalyzeSolutionBg(sid, qObj, key, textToAnalyze);
    } else {
      const msg = document.getElementById('solutionMessage');
      if (msg) {
        msg.textContent = textToAnalyze.length >= 8
          ? '离线模式：思路已达 8 字（+1 XP 书写加成已生效），连 AI 识别更精准'
          : '离线模式：输入满 8 字可享书写 +1 XP，连接 AI 识别更精准';
      }
    }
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
      '提取学习者实际写出或使用的方法（即使算错也保留，不要根据标准答案猜测），并严格判断哪些知识点在推导中得到了「完整且充分的运用」（不只是顺口提名字，而是真正写出了关键步骤或公式应用）。有同义词时优先使用候选知识点名称。返回 JSON 对象 {"used":["方法名"],"completeUsed":["完整充分运用的方法名"]}。',
      { 题干: q.stem, 解题过程: text, 候选: questionTopics(q) },
      config, null, null, { thinking: 'medium' }
    );
    if (!Array.isArray(result?.used)) return;
    const targetEntry = state.quizProg?.[sid]?.concepts?.[key];
    if (!targetEntry) return;
    if (targetEntry.manualEditedAt && targetEntry.manualEditedAt > startedAt) return;
    const aiUsed = topicNames(result.used);
    if (!aiUsed.length) return;
    const aiComplete = Array.isArray(result?.completeUsed)
      ? topicNames(result.completeUsed).filter(t => aiUsed.includes(t))
      : [];
    const prevSet = new Set(targetEntry.used || []);
    targetEntry.offlineMode = false;
    targetEntry.typedUsed = topicNames([...(targetEntry.typedUsed || []), ...aiUsed]);
    targetEntry.used = topicNames([...targetEntry.typedUsed, ...(targetEntry.inkUsed || [])]);
    if (aiComplete.length) {
      targetEntry.typedComplete = topicNames([...(targetEntry.typedComplete || []), ...aiComplete]);
      targetEntry.completeUsed = topicNames([...targetEntry.typedComplete, ...(targetEntry.inkComplete || [])]);
    }
    if (targetEntry.used.length > 0) targetEntry.directCorrect = false;
    targetEntry.updatedAt = Date.now();
    saveState();

    const added = targetEntry.used.filter(t => !prevSet.has(t));
    const viewingSame = state.subject === sid && solutionDraft?.key === key && queue?.[0]?.id === q.id;
    const compTag = aiComplete.length ? ` · 完整运用 ${aiComplete.length} 项` : '';
    if (viewingSame) {
      const mergedStr = targetEntry.used.join('、');
      if (!solutionDraft.manualDirty) {
        solutionDraft.used = mergedStr;
        const inp = document.getElementById('usedTopics');
        if (inp) inp.value = mergedStr;
      }
      refreshTopicReward(targetEntry);
      const msg = document.getElementById('solutionMessage');
      if (msg) msg.textContent = `✨ AI 已自动识别思路 (+${topicXpAmount(targetEntry)} XP${compTag})，可修改`;
    } else if (added.length && typeof showKeyToast === 'function') {
      showKeyToast(`✨ 已识别上题思路：${added.join('、')} (+${topicXpAmount(targetEntry)} XP${compTag})`, 'ok');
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
    const result = await personalModel('提取学习者实际写出或使用的方法（即使算错也保留，不要根据标准答案猜测），并严格判断哪些知识点在推导中得到了「完整且充分的运用」（不只是顺口提名字，而是真正写出了关键步骤或公式应用）。返回 JSON 对象 {"used":["方法名"],"completeUsed":["完整充分运用的方法名"]}。', {题干:q.stem, 解题过程:text, 候选:questionTopics(q)},config, null, null, { thinking: 'medium' });
    if (!button.isConnected || draft !== solutionDraft || draft.text !== text) return;
    if (!Array.isArray(result.used)) throw new Error('模型需要返回 used 数组');
    const usedList = topicNames(result.used);
    const compList = Array.isArray(result.completeUsed) ? topicNames(result.completeUsed).filter(t => usedList.includes(t)) : [];
    const entry = state.quizProg?.[state.subject]?.concepts?.[draft.key];
    if (entry) {
      entry.offlineMode = false;
      if (compList.length) {
        entry.typedComplete = topicNames([...(entry.typedComplete || []), ...compList]);
        entry.completeUsed = topicNames([...entry.typedComplete, ...(entry.inkComplete || [])]);
      }
    }
    const value = usedList.join('、');
    document.getElementById('usedTopics').value=value;
    updateUsedTopics(value, true);
    message.textContent = compList.length ? `✓ 分析完成（完整运用：${compList.join('、')}），已计入 XP` : '✓ 分析完成，已自动计入 XP，可手动修正';
  } catch(e) { message.textContent=e.message; }
  finally { button.disabled=false; }
}

function ensureConceptVaultEntry(name) {
  const title = String(name || '').trim();
  if (!title || typeof state === 'undefined') return null;
  if (!state.conceptVault || typeof state.conceptVault !== 'object') state.conceptVault = {};
  if (!state.conceptVault[title] || typeof state.conceptVault[title] !== 'object') {
    state.conceptVault[title] = {
      title,
      decks: [],
      archivedByDeck: {},
      customCard: null,
      updatedAt: Date.now()
    };
  }
  const v = state.conceptVault[title];
  if (!Array.isArray(v.decks)) v.decks = [];
  if (!v.archivedByDeck || typeof v.archivedByDeck !== 'object') v.archivedByDeck = {};
  return v;
}

function registerDeckConceptsToVault(deck) {
  if (!deck || !Array.isArray(deck.questions)) return;
  const label = String(deck.name || deck.label || deck.id || '').trim();
  const seenTopics = new Set();
  for (const q of deck.questions) {
    for (const name of questionTopics(q)) seenTopics.add(name);
  }
  if (deck.conceptCards && typeof deck.conceptCards === 'object') {
    for (const name of Object.keys(deck.conceptCards)) seenTopics.add(name);
  }
  for (const name of seenTopics) {
    const v = ensureConceptVaultEntry(name);
    if (!v) continue;
    if (label && !v.decks.includes(label)) v.decks.push(label);
    if (deck.conceptCards?.[name]) v.customCard = deck.conceptCards[name];
    v.updatedAt = Date.now();
  }
}

function archiveDeckToKnowledgeVault(id, deckObj) {
  if (!id || typeof state === 'undefined') return;
  const label = String(deckObj?.name || deckObj?.label || id).trim();
  // 1) Quiz / Book deck -> archive every recognized concept + all earned XP into state.conceptVault
  const qProg = state.quizProg?.[id];
  if (deckObj?.questions || qProg) {
    const tempMap = new Map();
    const deckMeta = { id, label, quiz: true, p: qProg || {} };
    if (deckObj?.questions) {
      collectKnowledge(tempMap, deckMeta, deckObj);
    } else if (qProg?.concepts) {
      // Fallback if deck questions aren't loaded: preserve every concept entry directly from progress
      const awardsSeen = deckAwardsSeenXp(deckMeta, { id, name: label, questions: [] });
      for (const e of Object.values(qProg.concepts)) {
        const isUnansweredRetry = Number(e.attempt) > 1 && typeof e.correct !== 'boolean' && !e.used?.length && !e.directCorrect;
        if (isUnansweredRetry) continue;
        const { seen, used, directRight, directWrong, offWork, aiUsed, complete } = scoreTopicEntry(e);
        const isWrong = e.correct === false;
        const hasGrade = typeof e.correct === 'boolean' || typeof e.ok === 'boolean';
        const gradeVal = typeof e.correct === 'boolean' ? e.correct : (typeof e.ok === 'boolean' ? e.ok : null);
        for (const name of new Set([...seen, ...used])) {
          if (!tempMap.has(name)) {
            tempMap.set(name, {
              title: name, decks: new Set([label]), deckIds: new Set([id]), archivedDecks: new Set(),
              sources: new Set(), examples: [], srsList: [], days: new Set(), outcomes: [],
              s: 0, seenXp: 0, f: 0, fWrong: 0, directRight: 0, directWrong: 0, offWork: 0, complete: 0, last: '', d: deckMeta, concept: true
            });
          }
          const item = tempMap.get(name);
          if (seen.includes(name)) { item.s++; if (awardsSeen) item.seenXp += conceptXP.seen; }
          if (directRight.includes(name)) item.directRight++;
          if (directWrong.includes(name)) item.directWrong++;
          if (offWork.includes(name)) item.offWork++;
          if (aiUsed.includes(name)) { if (isWrong) item.fWrong++; else item.f++; }
          if (complete.includes(name)) item.complete++;
          if (e.date) item.days.add(e.date);
          if (hasGrade && gradeVal !== null) item.outcomes.push({ t: e.updatedAt || e.at || 0, ok: !!gradeVal });
          if (e.date > item.last) item.last = e.date;
        }
      }
    }
    if (deckObj?.conceptCards && typeof deckObj.conceptCards === 'object') {
      for (const [name, card] of Object.entries(deckObj.conceptCards)) {
        const v = ensureConceptVaultEntry(name);
        if (v) {
          v.customCard = card;
          if (label && !v.decks.includes(label)) v.decks.push(label);
          v.updatedAt = Date.now();
        }
        if (typeof aiConceptCardCache !== 'undefined' && aiConceptCardCache instanceof Map && !aiConceptCardCache.has(name)) {
          aiConceptCardCache.set(name, card);
        }
      }
      if (typeof saveAiConceptCards === 'function') saveAiConceptCards();
    }
    for (const item of tempMap.values()) {
      const v = ensureConceptVaultEntry(item.title);
      if (!v) continue;
      if (label && !v.decks.includes(label)) v.decks.push(label);
      if (item.customCard) v.customCard = item.customCard;
      const archKey = id + '#arch_' + Date.now();
      v.archivedByDeck[archKey] = {
        origDeckId: id,
        label,
        s: item.s || 0,
        seenXp: item.seenXp || 0,
        f: item.f || 0,
        fWrong: item.fWrong || 0,
        directRight: item.directRight || 0,
        directWrong: item.directWrong || 0,
        offWork: item.offWork || 0,
        complete: item.complete || 0,
        days: [...item.days].sort(),
        outcomes: item.outcomes.slice().sort((a, b) => a.t - b.t).slice(-10),
        last: item.last || '',
        sources: [...item.sources].slice(-8),
        archivedAt: Date.now()
      };
      v.updatedAt = Date.now();
    }
    return;
  }

  // 2) Vocab deck -> archive every studied word (s > 0 || f > 0 || srs) into state.vocabVault with rich preview fields
  const vProg = state.vocabProg?.[id];
  if (deckObj?.vocab && vProg) {
    if (!state.vocabVault || typeof state.vocabVault !== 'object') state.vocabVault = {};
    const seen = {}, filled = {}, daysByUid = {};
    for (const [expKey, xp] of Object.entries(vProg.exposure || {})) {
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
    const archKey = id + '#arch_' + Date.now();
    for (const x of deckObj.vocab) {
      const uid = 'v_' + x.r;
      const s = seen[uid] || 0, f = filled[uid] || 0;
      const rec = vProg.srs?.[uid];
      if (!s && !f && !rec?.firstDay) continue;
      const wKey = String(x.w || '').trim().toLowerCase();
      if (!wKey) continue;
      if (!state.vocabVault[wKey] || typeof state.vocabVault[wKey] !== 'object') {
        state.vocabVault[wKey] = { w: x.w, m: x.m || '', decks: [], archivedByDeck: {}, updatedAt: Date.now() };
      }
      const v = state.vocabVault[wKey];
      if (!v.m && x.m) v.m = x.m;
      if (!v.p && x.p) v.p = x.p;
      if (!v.ph && x.ph) v.ph = x.ph;
      if (!v.c && x.c) v.c = x.c;
      if (!v.ex && x.ex) v.ex = x.ex;
      if (!v.ex_cn && x.ex_cn) v.ex_cn = x.ex_cn;
      if (!v.en && x.en) v.en = x.en;
      if (!v.f && x.f) v.f = x.f;
      if (!v.deep && x.deep) v.deep = x.deep;
      if (!Array.isArray(v.decks)) v.decks = [];
      if (label && !v.decks.includes(label)) v.decks.push(label);
      if (!v.archivedByDeck || typeof v.archivedByDeck !== 'object') v.archivedByDeck = {};
      v.archivedByDeck[archKey] = {
        origDeckId: id,
        label,
        s,
        f,
        days: daysByUid[uid] ? [...daysByUid[uid]].sort() : [],
        rec: rec ? { ...rec } : null,
        archivedAt: Date.now()
      };
      v.updatedAt = Date.now();
    }
  }
}

function seedConceptsFromVault(map, activeDeckIds) {
  if (typeof state === 'undefined' || !state?.conceptVault || typeof state.conceptVault !== 'object') return;
  for (const [rawKey, v] of Object.entries(state.conceptVault)) {
    if (!v || typeof v !== 'object') continue;
    const name = String(v.title || rawKey).trim();
    if (!name) continue;
    if (!map.has(name)) {
      map.set(name, {
        title: name, decks: new Set(), deckIds: new Set(), archivedDecks: new Set(),
        sources: new Set(), examples: [], srsList: [], days: new Set(), outcomes: [],
        s: 0, seenXp: 0, f: 0, fWrong: 0, directRight: 0, directWrong: 0, offWork: 0, complete: 0,
        last: '', d: null, concept: true, customCard: v.customCard || null
      });
    }
    const item = map.get(name);
    if (!item.customCard && v.customCard) item.customCard = v.customCard;
    for (const [deckId, snap] of Object.entries(v.archivedByDeck || {})) {
      if (!snap || (activeDeckIds && activeDeckIds.has(deckId))) continue;
      item.s += Number(snap.s) || 0;
      item.seenXp += Number(snap.seenXp) || 0;
      item.f += Number(snap.f) || 0;
      item.fWrong += Number(snap.fWrong) || 0;
      item.directRight += Number(snap.directRight) || 0;
      item.directWrong += Number(snap.directWrong) || 0;
      item.offWork += Number(snap.offWork) || 0;
      item.complete += Number(snap.complete) || 0;
      for (const day of (snap.days || [])) if (day) item.days.add(day);
      for (const oc of (snap.outcomes || [])) if (oc) item.outcomes.push(oc);
      if (snap.last && (!item.last || snap.last > item.last)) item.last = snap.last;
      for (const src of (snap.sources || [])) if (src) item.sources.add(src);
      if (snap.label) item.archivedDecks.add(snap.label);
    }
    // If concept was registered from a deck that is no longer installed (even with 0 XP), remember its historical deck label
    if (!item.archivedDecks.size && Array.isArray(v.decks)) {
      for (const lbl of v.decks) if (lbl) item.archivedDecks.add(lbl);
    }
  }
}

function finalizeKnowledgeMap(map) {
  for (const item of map.values()) {
    item.daysCount = item.days.size;
    const recent = item.outcomes.slice().sort((a, b) => a.t - b.t).slice(-5);
    item.recentGraded = recent.length;
    item.recentAcc = recent.length ? recent.filter(x => x.ok).length / recent.length : 0;
  }
}

// Combine by topic across questions and across all decks (unified personal mastery).
function collectKnowledge(map, d, data) {
  const byId = new Map(data.questions.map(q=>[String(q.id),q]));
  const entries = {...d.p?.concepts};
  for (const [key, old] of Object.entries(d.p?.journal || {})) {
    if (old.deleted || entries[key]) continue;
    const q = byId.get(String(old.uid));
    if (q) entries[key] = { ...old, topics:questionTopics(q), used:[] };
  }
  const awardsSeen = deckAwardsSeenXp(d, data);
  function topic(name) {
    if (!map.has(name)) map.set(name,{
      title:name, decks:new Set(), deckIds:new Set(), archivedDecks:new Set(), sources:new Set(), examples:[], srsList:[],
      days:new Set(), outcomes:[], s:0, seenXp:0, f:0, fWrong:0, directRight:0, directWrong:0, offWork:0, complete:0, last:'', d, concept:true
    });
    const item = map.get(name);
    if (!item.deckIds) item.deckIds = new Set();
    if (!item.archivedDecks) item.archivedDecks = new Set();
    item.decks.add(d.label);
    item.deckIds.add(d.id);
    if (!item.d) item.d = d;
    if (!item.customCard && data?.conceptCards?.[name]) item.customCard = data.conceptCards[name];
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
    const uidStr = String(e.uid || e.qid || '');
    const q = byId.get(uidStr);
    const isPracticeExam = Boolean(e.practiceExam || uidStr.startsWith('pe_'));
    if (!q && !isPracticeExam) continue;
    const isUnansweredRetry = Number(e.attempt) > 1 && typeof e.correct !== 'boolean' && !e.used?.length && !e.directCorrect;
    if (isUnansweredRetry) continue;
    const {seen,used,directRight,directWrong,offWork,aiUsed,complete}=scoreTopicEntry(e);
    const isWrong = e.correct === false;
    const hasGrade = typeof e.correct === 'boolean' || typeof e.ok === 'boolean';
    const gradeVal = typeof e.correct === 'boolean' ? e.correct : (typeof e.ok === 'boolean' ? e.ok : null);
    for (const name of new Set([...seen, ...used])) {
      const item = topic(name);
      if (q && !item.examples.length) item.examples.push({q,label:d.label});
      if (!isPracticeExam && seen.includes(name)) {
        item.s++;
        if (awardsSeen) item.seenXp += conceptXP.seen;
      }
      if (directRight.includes(name)) item.directRight++;
      if (directWrong.includes(name)) item.directWrong++;
      if (offWork.includes(name)) item.offWork++;
      if (aiUsed.includes(name)) {
        if (isWrong) item.fWrong++;
        else item.f++;
      }
      if (complete.includes(name)) item.complete++;
      if (e.date) item.days.add(e.date);
      if (hasGrade && gradeVal !== null) item.outcomes.push({ t: e.updatedAt || e.at || 0, ok: !!gradeVal });
      if (e.date > item.last) item.last = e.date;
      item.sources.add(q ? (d.label+' · '+q.set+' 第'+q.qnum+'题') : (d.label+' · 练习卷'+(e.qnum ? ' 第'+e.qnum+'题' : '')));
    }
  }
  finalizeKnowledgeMap(map);
}


function renderStudyFlashcard(q, prog) {
  return `<div class="card lesson-card">
    <div class="card-top quiz-card-top"><span class="badge new">${esc(q.lessonType || "知识卡")} · ${esc(q.set)}</span><span class="badge quiz-rem-badge">剩余 ${queue.length} 张</span></div>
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
