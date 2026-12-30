/* ==================== CONCEPT FOCUS ARENA & PEAK COMPETITION (v2.8.3 · Plan A) ====================
 * - Entry: Plan A bottom capsule bar on every expanded Achievement Wall concept card ("专攻此点" + monthly Peak Score pill).
 * - Smooth FLIP morph transition from card into fullscreen workspace.
 * - Tab 1 (理解与回顾): Mines the learner's real historical attempts/errors across all decks + conceptVault,
 *   delivers warm, non-utilitarian plain-language understanding (offline fallback + AI tailored guide).
 * - Tab 2 (专项练习): Adaptive 3-tier exam (基础巩固 -> 易错辨析 -> 综合串联) + built-in infinite dot-grid whiteboard
 *   + unified native submit bar (填入答案判分 / 手写答案判分) + Peak Match mode (live timer + 0-20 settlement).
 * - Tab 3 (🏆 巅峰赛): Unlocked at Starlight (level >= 5), monthly resetting 0-20 score, anti-guess/anti-burnout rules,
 *   personal PB/streak/archive, 3-dimension global leaderboard (cloud-ready + transparent preview), and mutual-help study tips.
 */

const CF_STATE = {
  open: false,
  title: '',
  item: null,
  tab: 'guide',          // 'guide' | 'exam' | 'peak'
  tierFilter: 0,         // 0 = all tiers, 1|2|3 = single tier focus
  peakMatch: false,      // true when inside a timed Peak Match (official or practice preview)
  peakPracticeOnly: false, // true when < Starlight user tries a simulation match (earns XP only, not official rank)
  wbOpen: true,
  wbLeft: false,
  wbTool: 'answer',      // 'answer' | 'grade' | 'hl' | 'erase' | 'move'
  wbColor: '#0F172A',
  wbAnswerColor: '#0F172A',
  wbGradeColor: '#DC2626',
  wbHlColor: '#FACC15',
  wbLines: [],
  wbUndo: [],
  wbView: { x: 0, y: 0, z: 1 },
  wbKey: '',
  wbShowAnswer: false,
  guideBusy: false,
  examBusy: false,
  examReqSeq: 0,
  gradeBusy: false,
  rankTab: 'score',      // 'score' | 'speed' | 'streak'
  timerSec: 0,
  timerHandle: null,
  sourceRect: null,
};

/* ==================== PERSISTENCE & MONTHLY SEASON HELPERS ==================== */
function getCurrentPeakMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getPeakMonthCountdown() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
  const diff = Math.max(0, next.getTime() - now.getTime());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  return `${days} 天 ${String(hours).padStart(2, '0')} 小时`;
}

function ensureConceptFocusRoot() {
  if (typeof state === 'undefined' || !state) return {};
  if (!state.conceptFocusData || typeof state.conceptFocusData !== 'object') {
    state.conceptFocusData = {};
  }
  return state.conceptFocusData;
}

function getConceptFocusRecord(title, create = true) {
  const key = String(title || '').trim();
  const root = ensureConceptFocusRoot();
  if (!key) return null;
  if (!root[key]) {
    if (!create) return null;
    root[key] = {
      title: key,
      guide: null,
      exam: null,
      peakSeasons: {},      // { 'YYYY-MM': { score, matches, bestRun, fastestFull20Sec, streak, maxStreak, dailyCounts:{}, history:[] } }
      myTip: '',
      helpfulIds: [],
      updatedAt: Date.now(),
    };
  }
  const rec = root[key];
  if (!rec.peakSeasons || typeof rec.peakSeasons !== 'object') rec.peakSeasons = {};
  if (!Array.isArray(rec.helpfulIds)) rec.helpfulIds = [];
  return rec;
}

function getPeakSeasonStats(title, monthKey = getCurrentPeakMonthKey(), create = false) {
  const rec = getConceptFocusRecord(title, create);
  if (!rec) {
    return { monthKey, score: 0, matches: 0, bestRun: 0, fastestFull20Sec: null, bestSpeedSec: null, streak: 0, maxStreak: 0, dailyCounts: {}, history: [] };
  }
  if (!rec.peakSeasons[monthKey]) {
    if (!create) {
      return { monthKey, score: 0, matches: 0, bestRun: 0, fastestFull20Sec: null, bestSpeedSec: null, streak: 0, maxStreak: 0, dailyCounts: {}, history: [] };
    }
    rec.peakSeasons[monthKey] = {
      monthKey,
      score: 0,
      matches: 0,
      bestRun: 0,
      fastestFull20Sec: null,
      bestSpeedSec: null,
      streak: 0,
      maxStreak: 0,
      dailyCounts: {},
      history: [],
    };
  }
  return rec.peakSeasons[monthKey];
}

function resolvePeakHonorBadge(score, rankEst = null) {
  const s = Number(score) || 0;
  if (rankEst && rankEst <= 10 && s >= 160) return { label: '👑 巅峰十强', tier: 5 };
  if (rankEst && rankEst <= 100 && s >= 120) return { label: '💠 全球百强', tier: 4 };
  if (s >= 320) return { label: '🥇 金徽 · 通透', tier: 3 };
  if (s >= 160) return { label: '🥈 银徽 · 澄明', tier: 2 };
  if (s >= 60) return { label: '🥉 铜徽 · 微光', tier: 1 };
  return { label: s > 0 ? '✨ 启程切磋' : '待开赛', tier: 0 };
}

function formatFocusDuration(sec) {
  const n = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isStarlightMastered(item, titleOverride = '') {
  if (item && Number(item.level || 0) >= 5) {
    const key = titleOverride || item.title;
    if (key) {
      const rec = getConceptFocusRecord(key, false);
      if (rec && !rec.peakUnlocked) rec.peakUnlocked = true;
    }
    return true;
  }
  const key = titleOverride || item?.title || '';
  if (!key) return false;
  const rec = getConceptFocusRecord(key, false);
  if (rec?.peakUnlocked) return true;
  const curSeason = getPeakSeasonStats(key, getCurrentPeakMonthKey(), false);
  return Number(curSeason?.matches || 0) > 0;
}

/* ==================== ACHIEVEMENT WALL CARD FOOTER (PLAN A) ==================== */
function renderWallConceptFocusFooter(x) {
  if (!x || !x.concept) return '';
  const title = String(x.title || '').trim();
  if (!title) return '';
  const isStar = isStarlightMastered(x);
  const season = getPeakSeasonStats(title, getCurrentPeakMonthKey(), false);
  const scoreDisplay = Number(season.score || 0).toFixed(season.score % 1 ? 1 : 0);
  const safeTitle = esc(title).replace(/'/g, "\\'");
  const wrongCnt = Array.isArray(x.outcomes) ? x.outcomes.filter(o => o && o.ok === false).length : 0;

  let leftHtml = '';
  if (isStar) {
    const subTag = season.matches > 0
      ? `· ${season.matches} 局 · 本月重置`
      : '· 已解锁巅峰赛';
    leftHtml = `<button type="button" class="wall-peak-pill" onclick="event.stopPropagation();openConceptFocus('${safeTitle}','peak',this)" title="查看本知识点本月巅峰积分与巅峰赛">
      <span>🏆 巅峰积分</span><b>${esc(scoreDisplay)}</b><small>${esc(subTag)}</small>
    </button>`;
  } else {
    const hintTxt = wrongCnt > 0
      ? `近期有 ${wrongCnt} 次易错记录 · 满星耀解锁巅峰赛`
      : (x.xp > 0 ? `当前 ${x.xp} XP · 满星耀解锁巅峰赛` : '结合思路梳理与专项练习 · 满星耀解锁巅峰赛');
    leftHtml = `<span class="wall-focus-hint">${esc(hintTxt)}</span>`;
  }

  return `<div class="wall-focus-footer">
    <div class="wall-focus-meta">${leftHtml}</div>
    <button type="button" class="wall-focus-btn" onclick="event.stopPropagation();openConceptFocus('${safeTitle}','guide',this)">
      <span>专攻此点</span><span aria-hidden="true">→</span>
    </button>
  </div>`;
}
window.renderWallConceptFocusFooter = renderWallConceptFocusFooter;

/* ==================== PERSONAL HISTORY MINER (REAL DATA ACROSS ALL DECKS) ==================== */
function mineConceptHistory(title, item) {
  const attempts = [];
  const relatedQuestions = [];
  const qSeen = new Set();
  const decks = typeof recordDecks === 'function' ? recordDecks().filter(d => d.quiz) : [];

  for (const d of decks) {
    const data = typeof DATA_CACHE !== 'undefined' ? DATA_CACHE[d.id] : null;
    const byId = new Map((data?.questions || []).map(q => [String(q.id), q]));

    // Collect related questions from deck
    for (const q of (data?.questions || [])) {
      const ts = typeof questionTopics === 'function' ? questionTopics(q) : (Array.isArray(q.topics) ? q.topics : []);
      if (ts.includes(title) && !qSeen.has(`${d.id}:${q.id}`)) {
        qSeen.add(`${d.id}:${q.id}`);
        relatedQuestions.push({
          deckId: d.id,
          deckLabel: d.label,
          q,
          topics: ts,
          isWrong: Boolean(d.p?.wrong?.[q.id]),
          isDone: Boolean(d.p?.done?.[q.id]),
        });
      }
    }

    // Collect real attempt records involving this concept
    for (const [k, e] of Object.entries(d.p?.concepts || {})) {
      if (!e || typeof e !== 'object') continue;
      const seen = Array.isArray(e.topics) ? e.topics : [];
      const used = Array.isArray(e.used) ? e.used : [];
      if (!seen.includes(title) && !used.includes(title)) continue;
      const q = byId.get(String(e.uid || ''));
      attempts.push({
        key: k,
        deckId: d.id,
        deckLabel: d.label,
        date: e.date || '',
        updatedAt: Number(e.updatedAt || e.at || 0),
        correct: typeof e.correct === 'boolean' ? e.correct : null,
        used: used.includes(title),
        complete: Array.isArray(e.completeUsed) && e.completeUsed.includes(title),
        text: String(e.text || '').trim(),
        source: q ? `${d.label} · ${q.set || '题库'} 第${q.qnum}题` : (e.examTitle ? `${d.label} · ${e.examTitle} 第${e.qnum || ''}题` : `${d.label} · 专项练习`),
        stem: q ? String(q.stem || '').slice(0, 140) : '',
        answer: q ? String(q.answer || '').slice(0, 80) : '',
        explanation: q ? String(q.explanation || '').slice(0, 180) : '',
        allTopics: [...new Set([...seen, ...used])],
      });
    }
  }

  attempts.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const graded = attempts.filter(a => typeof a.correct === 'boolean');
  const recent5 = graded.slice(0, 5);
  const recentAccPct = recent5.length ? Math.round(recent5.filter(a => a.correct).length * 100 / recent5.length) : null;
  const wrongAttempts = attempts.filter(a => a.correct === false);
  const rightAttempts = attempts.filter(a => a.correct === true);
  const textNotes = attempts.filter(a => a.text.length >= 4).slice(0, 5);
  const completeCount = item?.complete ?? attempts.filter(a => a.complete).length;

  // Build fingerprint so cached AI guide knows if new attempts arrived
  const fingerprint = `${attempts.length}:${wrongAttempts.length}:${completeCount}:${item?.xp || 0}`;

  return {
    attempts,
    gradedCount: graded.length,
    wrongAttempts,
    rightAttempts,
    recentAccPct,
    completeCount,
    textNotes,
    relatedQuestions,
    fingerprint,
    primaryDeckId: item?.d?.id || relatedQuestions[0]?.deckId || state.subject,
    primaryDeckLabel: item?.decks?.size ? [...item.decks].join(' · ') : (item?.d?.label || relatedQuestions[0]?.deckLabel || '个人知识库'),
  };
}

function buildLocalFallbackGuide(title, item, history) {
  let essence = '';
  let tip1 = '';
  let tip2 = '';
  let tip3 = '';
  let boundary = '';

  if (typeof resolveStemGuide === 'function') {
    const g = resolveStemGuide(item || { title }, null);
    if (g && g.essence && !g.essence.includes('转化为可交互动态模型')) {
      essence = g.essence;
      if (g.diagram && !/3D\s*视角|切平面|滑块|拖动|蓝线|橙面|红点/.test(g.diagram)) {
        tip1 = g.diagram;
      }
      tip2 = g.key || '';
    }
  }
  if (!essence && typeof humanitiesConceptCard === 'function') {
    const hc = humanitiesConceptCard(item || { title });
    if (hc && hc.essence) {
      essence = String(hc.essence).replace(/\{\{([^}]+)\}\}/g, '$1');
      tip1 = hc.compare ? `${hc.compare.leftTitle || '要点一'}：${hc.compare.leftBody || ''}` : '';
      tip2 = hc.compare ? `${hc.compare.rightTitle || '要点二'}：${hc.compare.rightBody || ''}` : '';
      boundary = hc.trap || '';
    }
  }
  if (!essence) {
    const sample = history.relatedQuestions.find(x => x.q?.explanation)?.q;
    essence = sample
      ? `「${title}」常在「${history.primaryDeckLabel}」里作为核心抓手出现。你可以先把它的基本定义和适用前提想清楚，再对照具体题目看它怎样一步步把未知量转化成已知条件。`
      : `先把「${title}」的适用条件、核心关系和常见变形理顺，再通过几道由浅入深的题把直觉练出来。`;
  }

  let summary = '';
  if (history.gradedCount === 0) {
    summary = `你还没有在题库里正式交过「${title}」的作答记录。可以先花一分钟看看下面的核心思路，然后直接切到「专项练习」，从最纯粹的单点基础题开始找手感。`;
  } else if (history.wrongAttempts.length > 0 && (history.recentAccPct === null || history.recentAccPct < 80)) {
    summary = `你目前累计练过 ${history.gradedCount} 次「${title}」，近期正确率约 ${history.recentAccPct ?? 0}%，其中有 ${history.wrongAttempts.length} 次答错。建议先回看下面这几道曾卡住的题，把容易看岔的前提或步骤捋顺，再去做专项练习会轻松很多。`;
  } else {
    summary = `你已经累计练过 ${history.gradedCount} 次「${title}」（近期正确率 ${history.recentAccPct ?? 100}%），基础思路已经比较稳了。接下来可以通过综合串联题练练它在多知识点里的灵活运用，把每一步推导写得更利落。`;
  }

  const mistakes = history.wrongAttempts.slice(0, 3).map(w => ({
    source: w.source,
    tag: w.text ? '思路待校准' : '曾在此题答错',
    desc: w.text
      ? `当时写下的思路：「${w.text.slice(0, 70)}」。建议对照题目条件再核对关键一步。`
      : (w.stem ? `题干回顾：${w.stem.slice(0, 78)}…` : '当时未写下推导步骤，建议这次在草稿纸落笔理一遍过程。'),
  }));
  if (!mistakes.length && history.relatedQuestions.length) {
    const rq = history.relatedQuestions[0];
    mistakes.push({
      source: `${rq.deckLabel} · ${rq.q.set || ''} 第${rq.q.qnum}题`,
      tag: '代表例题',
      desc: String(rq.q.stem || '').slice(0, 88) + (String(rq.q.stem || '').length > 88 ? '…' : ''),
    });
  }

  const habits = [
    { title: '1. 先认清适用条件', body: tip1 || `动笔前先花两秒确认题目满足「${title}」的前提条件，避免条件不符直接套用。` },
    { title: '2. 把关键一步写完整', body: tip2 || `即便做选择题，也随手在草稿纸写下核心转化式，符号和系数不容易看岔。` },
    { title: '3. 做完回头核对边界', body: `求出结果后快速回代或检查特例、正负号与取值范围，能挡住大多数粗心丢分。` },
  ];

  return {
    isAi: false,
    summary,
    mistakes,
    coreIntuition: essence,
    habits,
    whenNotToUse: boundary || `当题目结构更直接（如一步即可等价化简或直接定义求解）时，不必强行绕道使用「${title}」，选择最省力清晰的思路即可。`,
  };
}

/* ==================== AI TAILORED PLAIN-LANGUAGE GUIDE ==================== */
async function generateConceptFocusGuideAi() {
  if (CF_STATE.guideBusy || !CF_STATE.title) return;
  if (typeof activeModel === 'undefined' || !activeModel || typeof personalModel !== 'function') {
    if (typeof showKeyToast === 'function') showKeyToast('请先绑定个人 AI Key 再生成定制梳理', 'mid');
    if (typeof openAISetup === 'function') openAISetup();
    return;
  }
  const title = CF_STATE.title;
  const history = mineConceptHistory(title, CF_STATE.item);
  CF_STATE.guideBusy = true;
  renderConceptFocusModal();

  try {
    const prompt = [
      `你是一位温和、真诚、极擅长把复杂概念讲明白的私教伙伴。请针对知识点「${title}」，结合学习者真实的过往做题轨迹，整理一份通俗好懂、接地气的个性化理解指南。`,
      '【风格与原则（严格遵守）】：',
      '1. 全程禁止提及任何排行榜、段位、头衔、冲榜、拿高分等功利措辞，只真诚围绕「如何真正听懂、如何顺手用出来、怎么避开自己曾踩过的坑」展开。',
      '2. 禁止出现生硬的 AI 营销词（禁止写“极致大白话”“降维打击”“1分钟打通”“防呆口诀”等标签），就像一位懂行又耐心的学长在桌边讲题一样自然。',
      '3. 数学公式请用标准 LaTeX 行内 $...$，避免出现裸 \\quad。',
      '4. 若输入中包含用户真实的错题或写过的推导片段，必须在 summary 与 mistakes 中有针对性地帮扶，指出根因与顺手的改进办法。',
      '严格返回 JSON（不要 markdown 围栏）：',
      '{"summary":"2-3句真诚回顾学习者一路走来对该点的掌握与卡点，语气平和鼓励","mistakes":[{"source":"题目来源或历史模式","tag":"2-6字短标签","desc":"具体易错原因与改进提示（50字内）"}],"coreIntuition":"用生活化、一眼听懂的直觉讲清这个知识点本质（80-130字）","habits":[{"title":"习惯1标题(8字内)","body":"具体可执行的做题小习惯(50字内)"},{"title":"习惯2标题","body":"..."},{"title":"习惯3标题","body":"..."}],"whenNotToUse":"一句实用提醒：什么情况下不用它或换别的方法更轻松"}'
    ].join('\n');

    const payload = {
      concept: title,
      subject: history.primaryDeckLabel,
      stats: {
        totalAttempts: history.gradedCount,
        wrongCount: history.wrongAttempts.length,
        recentAccuracyPct: history.recentAccPct,
        completeUseCount: history.completeCount,
      },
      recentWrongAttempts: history.wrongAttempts.slice(0, 4).map(w => ({
        source: w.source,
        stem: w.stem,
        learnerThought: w.text,
      })),
      recentLearnerThoughts: history.textNotes.slice(0, 4).map(t => ({
        source: t.source,
        correct: t.correct,
        thought: t.text,
      })),
      sampleDeckQuestions: history.relatedQuestions.slice(0, 3).map(r => ({
        stem: String(r.q.stem || '').slice(0, 120),
        topics: r.topics,
      })),
    };

    const res = await personalModel(prompt, payload, activeModel, null, null, { thinking: 'high' });
    if (!res || !res.coreIntuition) throw new Error('AI 未返回完整的理解梳理，请重试');

    if (reqSeq !== CF_STATE.examReqSeq) return;
    const rec = getConceptFocusRecord(title, true);
    rec.guide = {
      isAi: true,
      summary: String(res.summary || '').trim(),
      mistakes: Array.isArray(res.mistakes) ? res.mistakes.slice(0, 3).map(m => ({
        source: String(m.source || '历史练习').trim(),
        tag: String(m.tag || '注意细节').trim(),
        desc: String(m.desc || '').trim(),
      })) : [],
      coreIntuition: String(res.coreIntuition || '').trim(),
      habits: Array.isArray(res.habits) ? res.habits.slice(0, 3).map((h, i) => ({
        title: String(h.title || `${i + 1}. 实用小习惯`).trim(),
        body: String(h.body || '').trim(),
      })) : [],
      whenNotToUse: String(res.whenNotToUse || '').trim(),
      fingerprint: history.fingerprint,
      model: activeModel.model || activeModel.name || 'AI',
      updatedAt: Date.now(),
    };
    rec.updatedAt = Date.now();
    saveState();
    if (typeof showKeyToast === 'function') showKeyToast('✨ 已结合你的历史轨迹生成专属理解梳理', 'ok');
  } catch (e) {
    if (typeof showKeyToast === 'function') showKeyToast('生成梳理失败：' + (e?.message || '请稍后重试'), 'no');
  } finally {
    CF_STATE.guideBusy = false;
    if (CF_STATE.open && CF_STATE.title === title) renderConceptFocusModal();
  }
}

/* ==================== ADAPTIVE 3-TIER EXAM BUILDER (OFFLINE + AI) ==================== */
function buildOfflineTieredExam(title, item, history, isPeakMatch = false) {
  const pool = (history.relatedQuestions || []).slice();
  const isSingleChoice = q => q.qtype === 'choice' || q.qtype === 'single';
  const isMultiChoice = q => q.qtype === 'multi';
  const isFill = q => q.qtype === 'fill';

  // Classify deck questions into Tier 1 (pure single-concept), Tier 2 (wrong/trap/fill), Tier 3 (coupled/subjective)
  const scoreComplexity = (entry) => {
    const q = entry.q;
    let s = (entry.topics?.length || 1) * 2;
    if (isFill(q) || isMultiChoice(q)) s += 2;
    if (!isSingleChoice(q) && !isMultiChoice(q) && !isFill(q)) s += 4;
    if (entry.isWrong) s += 1;
    return s;
  };
  pool.sort((a, b) => scoreComplexity(a) - scoreComplexity(b));

  const chosen = [];
  const take = (pred, tier, tierLabel, goal) => {
    const idx = pool.findIndex(pred);
    if (idx >= 0) {
      const e = pool.splice(idx, 1)[0];
      const q = e.q;
      let qt = 'calc';
      if (isSingleChoice(q)) qt = 'single';
      else if (isMultiChoice(q)) qt = 'multi';
      else if (isFill(q)) qt = 'fill';
      let opts = [];
      if (qt === 'single' || qt === 'multi') {
        if (Array.isArray(q.options)) {
          opts = q.options.map((o, oi) => typeof o === 'string'
            ? { letter: 'ABCD'[oi] || String(oi + 1), text: o.replace(/^[A-F][\.\)\s、]+/, '') }
            : { letter: o.letter || 'ABCD'[oi], text: o.text || '' });
        } else if (q.options && typeof q.options === 'object') {
          opts = Object.entries(q.options).map(([k, v]) => ({ letter: String(k).toUpperCase(), text: String(v || '') }));
        }
      }
      const rawAns = String(q.answer || '').trim();
      const isProof = qt === 'calc' && (!rawAns || /^(?:证明|见解析|略|详见)/.test(rawAns) || /证明[：:]/i.test(String(q.stem || '')));
      chosen.push({
        qnum: chosen.length + 1,
        tier,
        tierLabel,
        tierGoal: goal,
        coupledTopics: e.topics.filter(t => t !== title).slice(0, 2),
        qtype: qt,
        isProof,
        topic: title,
        stem: String(q.stem || '').trim(),
        options: opts,
        answer: rawAns || (isProof ? '见下方完整证明步骤' : ''),
        keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
        explanation: String(q.explanation || q.analysis || '').trim(),
      });
      return true;
    }
    return false;
  };

  // Tier 1: pure/simplest matching question
  take(e => isSingleChoice(e.q) && e.topics.length <= 2, 1, '1 · 基础巩固', `只聚焦「${title}」本身，先把基本判定与展开手感练稳。`);
  if (!chosen.length) take(() => true, 1, '1 · 基础巩固', `先从一道贴近基础定义的题热身，把「${title}」的主线抓牢。`);

  // Tier 2: previously wrong or medium-complexity fill/choice
  take(e => e.isWrong, 2, '2 · 易错辨析', `这道题是你过往做错或容易犹豫的类型，重点留意条件与符号细节。`)
    || take(e => isFill(e.q) || isMultiChoice(e.q) || isSingleChoice(e.q), 2, '2 · 易错辨析', `在变形条件下辨析「${title}」，避免跳步和惯性套用。`);

  // Tier 3: multi-concept coupled or subjective calculation
  take(e => e.topics.length >= 2 && !isSingleChoice(e.q), 3, '3 · 综合串联', `多知识点综合出现，但最关键的破题一步依然要靠「${title}」。`)
    || take(e => !isSingleChoice(e.q), 3, '3 · 综合串联', `综合运用「${title}」完整推导，把关键步骤落到草稿纸上。`)
    || take(() => true, 3, '3 · 综合串联', `综合巩固「${title}」的解题节奏。`);

  // Add one extra Tier 2/3 if deck has plenty of questions
  if (pool.length && chosen.length < 4) {
    take(() => true, chosen.length >= 3 ? 3 : 2, chosen.length >= 3 ? '3 · 综合串联' : '2 · 易错辨析', `延伸变式训练，进一步巩固对「${title}」的熟练度。`);
  }

  // Always present questions strictly from easy -> medium -> coupled (Tier 1 -> 2 -> 3)
  chosen.sort((a, b) => a.tier - b.tier);
  chosen.forEach((q, idx) => { q.qnum = idx + 1; });

  return {
    id: 'cf_loc_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    concept: title,
    subjectId: history.primaryDeckId,
    subjectName: history.primaryDeckLabel,
    isAi: false,
    isPeakMatch: Boolean(isPeakMatch),
    title: `${title} · 阶梯专项练习卷`,
    parSec: Math.max(180, chosen.length * 105),
    questions: chosen,
    answers: {},
    submitted: false,
    elapsedSec: 0,
    score: null,
    peakSettlement: null,
    localEval: {},
    handwritingResults: null,
    aiFeedback: null,
    createdAt: Date.now(),
  };
}

async function generateConceptFocusExamAi(isPeakMatch = false) {
  if (CF_STATE.examBusy || !CF_STATE.title) return;
  if (typeof activeModel === 'undefined' || !activeModel || typeof personalModel !== 'function') {
    if (typeof showKeyToast === 'function') showKeyToast('绑定 AI Key 后可实时原创阶梯变式专攻卷（离线已自动为你组好本地卷）', 'mid');
    return;
  }
  const title = CF_STATE.title;
  const item = CF_STATE.item;
  const history = mineConceptHistory(title, item);
  const level = Number(item?.level || 0);
  const isMem = typeof deckAwardsSeenXp === 'function'
    ? deckAwardsSeenXp({ id: history.primaryDeckId, label: history.primaryDeckLabel, quiz: true }, DATA_CACHE?.[history.primaryDeckId])
    : false;

  CF_STATE.examBusy = true;
  const reqSeq = ++CF_STATE.examReqSeq;
  renderConceptFocusModal();

  try {
    const levelDesc = isPeakMatch
      ? '高阶巅峰赛模式：出 4 道全新动态变式题（1 道基础热身 + 1 道高频陷阱变式 + 2 道多知识点深度耦合压轴题），避免背题，保证计算与逻辑严谨，每道题最核心的破题一步必须依赖本知识点。'
      : (level <= 2
        ? '基础巩固与破卡模式：出 4 道由易到难的题（2 道纯单点基础题只用本知识点即可解出 + 1 道针对历史易错点的变式辨析 + 1 道轻度多知识点耦合题）。'
        : '进阶深化模式：出 4 道由浅入深的题（1 道纯单点热身 + 1 道针对易错细节的变式填空/选择 + 2 道多知识点综合耦合题，其中最关键的破局步骤必须使用本知识点）。');

    const typeDesc = isMem
      ? '学科偏文科/理解记忆：包含单选（single）、多选（multi）与 1 道材料分析/简答（calc）。'
      : '学科偏理工/推导计算：包含选择（single）、填空（fill）与 1–2 道计算/证明解答题（calc），所有公式严格用 LaTeX 行内 $...$，选择题留空用中文括号（ ）绝不输出 (\\quad)。';

    const prompt = [
      `你是《${history.primaryDeckLabel}》命题专家，请专门围绕核心知识点「${title}」原创一套由易到难的专项阶梯练习卷。`,
      levelDesc,
      typeDesc,
      '必须严格按 tier 1 → 2 → 3 递增排列：',
      '- tier=1（基础巩固）：主要知识点只需「' + title + '」就能独立解出；',
      '- tier=2（易错辨析）：结合学习者历史易错习惯设置针对性辨析与陷阱；',
      '- tier=3（综合串联）：耦合 1–2 个相邻知识点，但破题最关键的一步必须用到「' + title + '」。',
      '严格返回 JSON（不要 markdown 围栏）：',
      '{"title":"卷名（10-18字）","parSec":360,"questions":[{"tier":1,"tierGoal":"一句话说明这题练什么（平实自然）","coupledTopics":["若为tier3写出耦合的其他知识点名，否则空数组"],"qtype":"single|multi|fill|calc","stem":"题干","options":[{"letter":"A","text":"..."},{"letter":"B","text":"..."},{"letter":"C","text":"..."},{"letter":"D","text":"..."}],"answer":"单选填A，多选填ABC，填空/解答填标准答案","keyPoints":["关键步骤1","关键步骤2"],"explanation":"清晰分步解析，突出本知识点的关键一步"}]}'
    ].join('\n');

    const res = await personalModel(prompt, {
      concept: title,
      subject: history.primaryDeckLabel,
      masteryLevel: level,
      recentAccuracyPct: history.recentAccPct,
      pastWrongExamples: history.wrongAttempts.slice(0, 3).map(w => ({ stem: w.stem, learnerThought: w.text })),
      deckSampleStems: history.relatedQuestions.slice(0, 3).map(r => String(r.q.stem || '').slice(0, 120)),
    }, activeModel, null, null, { thinking: 'high' });

    if (!res || !Array.isArray(res.questions) || res.questions.length < 2) {
      throw new Error('AI 返回题目不完整，请重试');
    }

    const tierNames = { 1: '1 · 基础巩固', 2: '2 · 易错辨析', 3: '3 · 综合串联' };
    const questions = res.questions.slice(0, 5).map((q, idx) => {
      const tier = [1, 2, 3].includes(Number(q.tier)) ? Number(q.tier) : Math.min(3, idx + 1);
      const qt = ['single', 'multi', 'fill', 'calc'].includes(q.qtype) ? q.qtype : (Array.isArray(q.options) && q.options.length ? 'single' : 'calc');
      const opts = (qt === 'single' || qt === 'multi')
        ? (Array.isArray(q.options) ? q.options : []).slice(0, 4).map((o, oi) => {
          const lt = 'ABCD'[oi];
          if (typeof o === 'string') return { letter: lt, text: o.replace(/^[A-D][\.\)\s、]+/, '') };
          return { letter: String(o?.letter || lt).trim().toUpperCase()[0] || lt, text: String(o?.text || '').replace(/^[A-D][\.\)\s、]+/, '') };
        })
        : [];
      return {
        qnum: idx + 1,
        tier,
        tierLabel: tierNames[tier] || '专项训练',
        tierGoal: String(q.tierGoal || '').trim(),
        coupledTopics: Array.isArray(q.coupledTopics) ? q.coupledTopics.map(String).filter(x => x && x !== title).slice(0, 2) : [],
        qtype: qt,
        topic: title,
        stem: String(q.stem || '').trim(),
        options: opts,
        answer: String(q.answer || '').trim(),
        keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints.map(String) : [],
        explanation: String(q.explanation || '').trim(),
      };
    }).filter(x => x.stem);

    questions.sort((a, b) => a.tier - b.tier);
    questions.forEach((q, idx) => { q.qnum = idx + 1; });

    const exam = {
      id: 'cf_ai_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      concept: title,
      subjectId: history.primaryDeckId,
      subjectName: history.primaryDeckLabel,
      isAi: true,
      isPeakMatch: Boolean(isPeakMatch),
      title: String(res.title || `${title} · 阶梯专攻卷`).trim(),
      parSec: Math.max(180, Math.min(900, Number(res.parSec) || questions.length * 105)),
      questions,
      answers: {},
      submitted: false,
      elapsedSec: 0,
      score: null,
      peakSettlement: null,
      localEval: {},
      handwritingResults: null,
      aiFeedback: null,
      createdAt: Date.now(),
    };

    if (reqSeq !== CF_STATE.examReqSeq) return;
    const rec = getConceptFocusRecord(title, true);
    rec.exam = exam;
    rec.updatedAt = Date.now();
    CF_STATE.tierFilter = 0;
    CF_STATE.timerSec = 0;
    CF_STATE.wbShowAnswer = false;
    CF_STATE.wbLines = [];
    CF_STATE.wbUndo = [];
    CF_STATE.wbKey = `focus/${title}/${exam.id}`;
    saveState();
    startFocusTimer();
    if (typeof showKeyToast === 'function') {
      showKeyToast(isPeakMatch ? '🏆 巅峰赛动态变式卷已就绪，开始计时！' : '✨ 阶梯专攻练习卷已生成！', 'ok');
    }
  } catch (e) {
    if (reqSeq === CF_STATE.examReqSeq && typeof showKeyToast === 'function') {
      showKeyToast('生成专项卷失败：' + (e?.message || '请稍后重试'), 'no');
    }
  } finally {
    if (reqSeq === CF_STATE.examReqSeq) {
      CF_STATE.examBusy = false;
      if (CF_STATE.open && CF_STATE.title === title) renderConceptFocusModal();
    }
  }
}

/* ==================== 0-20 PEAK SCORING ENGINE ==================== */
function computePeakMatchScore(exam, evalSummary, elapsedSec, priorTodayMatches = 0) {
  const qs = exam.questions || [];
  const tierWeight = { 1: 1.0, 2: 1.3, 3: 1.65 };
  let totalW = 0, earnedW = 0;
  for (const q of qs) {
    const w = tierWeight[q.tier] || 1.0;
    totalW += w;
    if (evalSummary.perQCorrect[q.qnum]) earnedW += w;
  }
  const accRatio = totalW > 0 ? (earnedW / totalW) : 0;
  const sAcc = Number((accRatio * 10).toFixed(1));

  // Process integrity (0 - 6): verified derivation steps / written process
  const procRatio = Math.max(0, Math.min(1, Number(evalSummary.processRatio) || 0));
  const sProc = Number((procRatio * 6).toFixed(1));

  // Speed bonus (0 - 4): requires accuracy >= 80%; capped at 1.0 if process < 30% (anti-guess)
  const par = Math.max(180, Number(exam.parSec) || qs.length * 105);
  const sec = Math.max(12, Number(elapsedSec) || 0);
  let sSpeed = 0;
  let speedNote = '';
  if (accRatio < 0.8) {
    sSpeed = 0;
    speedNote = '正确率低于 80% 暂不计速度加分';
  } else if (procRatio < 0.3) {
    const fastTarget = par * 0.60;
    const slowLimit = par * 1.25;
    const rawSp = Math.max(0, Math.min(1, (slowLimit - sec) / Math.max(30, slowLimit - fastTarget)));
    sSpeed = Number((rawSp * 1.0).toFixed(1));
    speedNote = '缺少推导过程，速度分上限 1.0';
  } else {
    const fastTarget = par * 0.60;
    const slowLimit = par * 1.25;
    const rawSp = Math.max(0, Math.min(1, (slowLimit - sec) / Math.max(30, slowLimit - fastTarget)));
    sSpeed = Number((rawSp * 4).toFixed(1));
    speedNote = sSpeed >= 3.4 ? '极速流畅' : (sSpeed >= 2.0 ? '节奏稳健' : '从容推演');
  }

  const rawTotal = Math.min(20, Number((sAcc + sProc + sSpeed).toFixed(1)));
  // Daily anti-burnout curve: matches 1-3 = 100%, 4-5 = 50%, 6+ = 20%
  const decayMult = priorTodayMatches < 3 ? 1 : (priorTodayMatches < 5 ? 0.5 : 0.2);
  const credited = Number((rawTotal * decayMult).toFixed(1));

  return {
    rawTotal,
    credited,
    decayMult,
    sAcc,
    sProc,
    sSpeed,
    accPct: Math.round(accRatio * 100),
    procPct: Math.round(procRatio * 100),
    elapsedSec: sec,
    speedNote,
    isFull20: rawTotal >= 19.8,
    isFullProcess: procRatio >= 0.9,
  };
}

function recordConceptFocusXpAndPeak(exam, evalSummary, isAiGraded) {
  const title = CF_STATE.title;
  const sid = exam.subjectId || state.subject;
  const prog = state.quizProg?.[sid];
  const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel;

  // 1) Always credit real concept XP into prog.concepts (following exact strict zero-hallucination rules!)
  let totalXpGained = 0;
  if (prog) {
    if (!prog.concepts || typeof prog.concepts !== 'object') prog.concepts = {};
    for (const q of (exam.questions || [])) {
      const answered = Boolean(evalSummary.perQAnswered[q.qnum]);
      const isOk = Boolean(evalSummary.perQCorrect[q.qnum]);
      const hasDeriv = Boolean(evalSummary.perQHasDeriv[q.qnum]);
      if (!answered) continue;
      if (!isOk && !hasDeriv) continue; // Strict: wrong without real derivation = 0 XP!
      const cKey = `${today}/cf_${exam.id}_q${q.qnum}`;
      const usedTopics = hasDeriv ? [title, ...(q.coupledTopics || []).slice(0, 1)] : [];
      const entry = {
        date: today,
        uid: `cf_${exam.id}_q${q.qnum}`,
        practiceExam: true,
        examTitle: exam.title || `${title}专项卷`,
        qnum: q.qnum,
        topics: [title, ...(q.coupledTopics || [])],
        used: isAiGraded ? usedTopics : (hasDeriv ? [title] : []),
        typedUsed: (!isAiGraded && hasDeriv) ? [title] : [],
        inkUsed: (isAiGraded && hasDeriv) ? usedTopics : [],
        completeUsed: (isAiGraded && evalSummary.perQComplete[q.qnum]) ? [title] : [],
        correct: isOk,
        directCorrect: isOk && !hasDeriv,
        offlineMode: !hasAi || !isAiGraded,
        offlineWork: (!hasAi || !isAiGraded) && hasDeriv,
        updatedAt: Date.now(),
      };
      prog.concepts[cKey] = entry;
      if (typeof topicXpAmount === 'function') totalXpGained += topicXpAmount(entry);
    }
  }

  // 2) If in Peak Match mode: compute 0-20 score & persist into current month season when official (Starlight)!
  let settlement = null;
  if (CF_STATE.peakMatch || exam.isPeakMatch) {
    const official = isStarlightMastered(CF_STATE.item) && !CF_STATE.peakPracticeOnly;
    const monthKey = getCurrentPeakMonthKey();
    const season = getPeakSeasonStats(title, monthKey, official);
    const priorToday = official ? Number(season.dailyCounts?.[today] || 0) : 0;
    const calc = computePeakMatchScore(exam, evalSummary, CF_STATE.timerSec, priorToday);
    const prevScore = Number(season.score || 0);
    let newFastest = false;

    if (official) {
      season.score = Number((prevScore + calc.credited).toFixed(1));
      season.matches = (season.matches || 0) + 1;
      season.bestRun = Math.max(season.bestRun || 0, calc.rawTotal);
      if (calc.isFull20 && (!season.fastestFull20Sec || calc.elapsedSec < season.fastestFull20Sec)) {
        season.fastestFull20Sec = calc.elapsedSec;
        newFastest = true;
      }
      if (calc.accPct >= 80 && (!season.bestSpeedSec || calc.elapsedSec < season.bestSpeedSec)) {
        season.bestSpeedSec = calc.elapsedSec;
      }
      if (calc.isFullProcess && calc.accPct >= 80) {
        season.streak = (season.streak || 0) + 1;
        season.maxStreak = Math.max(season.maxStreak || 0, season.streak);
      } else {
        season.streak = 0;
      }
      if (!season.dailyCounts) season.dailyCounts = {};
      season.dailyCounts[today] = priorToday + 1;
      if (!Array.isArray(season.history)) season.history = [];
      season.history.unshift({
        at: Date.now(),
        date: today,
        raw: calc.rawTotal,
        credited: calc.credited,
        accPct: calc.accPct,
        procPct: calc.procPct,
        elapsedSec: calc.elapsedSec,
        examTitle: exam.title,
      });
      season.history = season.history.slice(0, 30);
    }

    settlement = {
      ...calc,
      official,
      prevScore,
      nextScore: official ? season.score : prevScore,
      newFastest,
      totalXpGained,
    };
    exam.peakSettlement = settlement;
  } else {
    exam.peakSettlement = { official: false, isStudyOnly: true, totalXpGained, elapsedSec: CF_STATE.timerSec };
  }

  saveState();
  return settlement;
}

/* ==================== GRADING (TYPED + HANDWRITING AI) ==================== */
async function submitConceptFocusExam(mode = 'typed') {
  const rec = getConceptFocusRecord(CF_STATE.title, false);
  const exam = rec?.exam;
  if (!exam || exam.submitted || CF_STATE.gradeBusy) return;

  const hasAi = typeof activeModel !== 'undefined' && !!activeModel && typeof personalModel === 'function';
  const hasInk = CF_STATE.wbLines.some(s => !s.erase);

  if (mode === 'handwriting') {
    if (!hasAi) {
      if (typeof showKeyToast === 'function') showKeyToast('手写答案判分需先绑定个人 AI Key（离线可点「填入答案判分」）', 'mid');
      if (typeof openAISetup === 'function') openAISetup();
      return;
    }
    const hasPaperAns = Object.values(exam.answers || {}).some(v => String(v || '').trim().length > 0);
    if (!hasInk && !hasPaperAns) {
      if (typeof showKeyToast === 'function') showKeyToast('请先在右侧无界草稿纸写下解题过程，或填选答案后再判分', 'mid');
      return;
    }
    await gradeConceptFocusHandwritingAi(exam);
    return;
  }

  // Typed / Local Smart Grading (uses shared smartLocalAnswerMatch!)
  stopFocusTimer();
  exam.submitted = true;
  exam.elapsedSec = CF_STATE.timerSec;
  exam.localEval = {};
  let right = 0, total = 0, derivCount = 0;
  const perQCorrect = {}, perQAnswered = {}, perQHasDeriv = {}, perQComplete = {};

  for (const q of (exam.questions || [])) {
    total++;
    const isObj = q.qtype === 'single' || q.qtype === 'multi';
    const raw = String(exam.answers?.[q.qnum] || '').trim();
    if (isObj) {
      const picked = raw.toUpperCase().replace(/[^A-F]/g, '').split('').sort().join('');
      const ans = String(q.answer || '').toUpperCase().replace(/[^A-F]/g, '').split('').sort().join('');
      const ok = Boolean(picked && picked === ans);
      perQAnswered[q.qnum] = Boolean(picked);
      perQCorrect[q.qnum] = ok;
      // Offline typed objective with whiteboard strokes gives partial process credit (conservative 0.55)
      perQHasDeriv[q.qnum] = Boolean(ok && hasInk);
      if (perQHasDeriv[q.qnum]) derivCount += 0.65;
      exam.localEval[q.qnum] = { answered: Boolean(picked), ok, detail: ok ? '选择正确' : '' };
      if (ok) right++;
    } else if (q.isProof || !String(q.answer || '').trim()) {
      // Offline proof / open-ended question without a short formula answer:
      // never penalize as wrong automatically; credit process if written/drawn and invite self-check (or AI handwriting grading)!
      const hasWrittenSteps = raw.length >= 10 || hasInk;
      perQAnswered[q.qnum] = raw.length >= 1 || hasInk;
      perQCorrect[q.qnum] = hasWrittenSteps;
      perQHasDeriv[q.qnum] = hasWrittenSteps;
      if (hasWrittenSteps) { derivCount += 0.85; right++; }
      exam.localEval[q.qnum] = {
        answered: raw.length >= 1 || hasInk,
        ok: hasWrittenSteps,
        mode: 'proof_self',
        detail: hasWrittenSteps ? '证明题已记录步骤（请对照下方解析核验，或接 AI 自动阅卷）' : '未写证明步骤',
      };
    } else {
      const matchFn = typeof smartLocalAnswerMatch === 'function'
        ? smartLocalAnswerMatch
        : ((u, r) => ({ ok: u.toLowerCase() === r.toLowerCase(), mode: 'exact', detail: '' }));
      const res = raw ? matchFn(raw, q.answer, q.qtype, q.keyPoints) : { ok: false, mode: 'empty', detail: '' };
      perQAnswered[q.qnum] = raw.length >= 1;
      perQCorrect[q.qnum] = Boolean(res.ok);
      const hasWrittenSteps = raw.length >= 10 || hasInk;
      perQHasDeriv[q.qnum] = Boolean(hasWrittenSteps && (res.ok || raw.length >= 14));
      if (raw.length >= 18 && res.ok) derivCount += 1;
      else if (perQHasDeriv[q.qnum]) derivCount += 0.65;
      exam.localEval[q.qnum] = { answered: raw.length >= 1, ...res };
      if (res.ok) right++;
    }
  }

  exam.score = { right, total, pct: total ? Math.round(right * 100 / total) : 0 };
  // Offline process ratio capped at 0.85 unless AI verifies handwritten derivation
  const procRatio = total ? Math.min(0.85, derivCount / total) : 0;
  recordConceptFocusXpAndPeak(exam, { perQCorrect, perQAnswered, perQHasDeriv, perQComplete, processRatio: procRatio }, false);
  if (typeof playSfx === 'function') playSfx(exam.score.pct >= 60 ? 'ok' : 'mid');
  refreshCurrentConceptItem();
  renderConceptFocusModal();
}

async function gradeConceptFocusHandwritingAi(exam) {
  CF_STATE.gradeBusy = true;
  renderConceptFocusModal();
  if (typeof showKeyToast === 'function') showKeyToast('✨ 正在识别草稿纸手写步骤与最终答案…', '');

  try {
    let imgData = null;
    if (CF_STATE.wbLines.some(s => !s.erase) && typeof inkImage === 'function') {
      try { imgData = inkImage(CF_STATE.wbLines); } catch {}
    }
    const qPayload = (exam.questions || []).map(q => ({
      qnum: q.qnum,
      tier: q.tier,
      qtype: q.qtype,
      stem: q.stem,
      options: (q.options || []).map(o => `${o.letter}) ${o.text}`),
      standard_answer: q.answer,
      key_points: q.keyPoints || [],
      paper_input: String(exam.answers?.[q.qnum] || '').trim(),
    }));

    const prompt = [
      `你是《${exam.subjectName}》资深阅卷专家，正在批改知识点「${exam.concept}」的专项阶梯卷。请结合卷面作答与草稿纸手写图片逐题严格判分：`,
      '1) 若草稿纸仅为空白或无意义涂鸦/波浪线，必须判定为未手写作答：answered 仅在 paper_input 非空时为 true，且 hasDerivation 必须为 false，derivationSnippet 必须为空字符串，processScore 必须为 0！',
      '2) 严禁凭题干脑补用户写了过程：只有亲眼看到具体数学公式、定理变换或有效文字步骤并原文摘录至 derivationSnippet，才允许 hasDerivation=true 并给 processScore（0-10，反映步骤严谨完整程度）。',
      '3) 忘记写题号时可依据公式内容语义匹配题目；填空与解答题只要过程合理且结论数学等价即判 correct: true。',
      '严格返回 JSON（不要 markdown 围栏）：',
      '{"results":[{"qnum":1,"answered":true,"recognizedAnswer":"识别到的选项或答案","hasDerivation":false,"derivationSnippet":"","processScore":0,"correct":true,"comment":"35字内平实点评"}]}'
    ].join('\n');

    const res = await personalModel(prompt, { concept: exam.concept, questions: qPayload }, activeModel, null, imgData, { thinking: 'high' });
    if (!res || !Array.isArray(res.results)) throw new Error('AI 未返回逐题判分结果，请重试');

    stopFocusTimer();
    exam.submitted = true;
    exam.elapsedSec = CF_STATE.timerSec;
    exam.handwritingResults = {};

    let right = 0, total = 0, procSum = 0;
    const perQCorrect = {}, perQAnswered = {}, perQHasDeriv = {}, perQComplete = {};
    const validDerivCheck = typeof hasValidAiDerivationEvidence === 'function'
      ? hasValidAiDerivationEvidence
      : (x => x?.hasDerivation === true && String(x?.derivationSnippet || '').trim().length >= 4);

    for (const q of (exam.questions || [])) {
      total++;
      const isObj = q.qtype === 'single' || q.qtype === 'multi';
      const r = res.results.find(x => Number(x.qnum) === q.qnum) || {};
      const paperAns = String(exam.answers?.[q.qnum] || '').trim();
      const recAns = String(r.recognizedAnswer || '').trim();
      const answered = Boolean(paperAns) || Boolean(r.answered);
      let ok = false;
      if (isObj) {
        let picked = paperAns.toUpperCase().replace(/[^A-F]/g, '').split('').sort().join('');
        if (!picked && answered && recAns) {
          picked = recAns.toUpperCase().replace(/[^A-F]/g, '').split('').sort().join('');
          if (picked) exam.answers[q.qnum] = picked;
        }
        const std = String(q.answer || '').toUpperCase().replace(/[^A-F]/g, '').split('').sort().join('');
        ok = Boolean(picked && std && picked === std);
      } else {
        ok = Boolean(answered && r.correct === true);
      }
      if (ok) right++;
      const validDeriv = validDerivCheck(r);
      const pScore = validDeriv ? Math.max(0, Math.min(10, Number(r.processScore) || (ok ? 8 : 5))) : 0;
      procSum += pScore / 10;

      perQAnswered[q.qnum] = answered;
      perQCorrect[q.qnum] = ok;
      perQHasDeriv[q.qnum] = validDeriv;
      perQComplete[q.qnum] = validDeriv && pScore >= 7.5;

      exam.handwritingResults[q.qnum] = {
        answered,
        recognizedAnswer: recAns || paperAns,
        correct: ok,
        hasDerivation: validDeriv,
        processScore: pScore,
        comment: String(r.comment || (answered ? '' : '未检测到本题作答')).trim(),
      };
    }

    exam.score = { right, total, pct: total ? Math.round(right * 100 / total) : 0 };
    const procRatio = total ? Math.min(1, procSum / total) : 0;
    recordConceptFocusXpAndPeak(exam, { perQCorrect, perQAnswered, perQHasDeriv, perQComplete, processRatio: procRatio }, true);
    if (typeof playSfx === 'function') playSfx(exam.score.pct >= 60 ? 'ok' : 'mid');
    if (typeof showKeyToast === 'function') showKeyToast(`✅ 手写答案判分完成：答对 ${right}/${total} 题`, 'ok');
    refreshCurrentConceptItem();
  } catch (e) {
    if (typeof showKeyToast === 'function') showKeyToast('手写判分失败：' + (e?.message || '请稍后重试'), 'no');
  } finally {
    CF_STATE.gradeBusy = false;
    if (CF_STATE.open) renderConceptFocusModal();
  }
}

/* ==================== FOCUS WHITEBOARD ENGINE (INFINITE DOT-GRID CANVAS) ==================== */
let cfWbObserver = null;

function cfWbRender() {
  const c = document.getElementById('cfWbCanvas');
  if (!c || !c.clientWidth || !c.clientHeight) return;
  const pxH = Math.max(1, Math.round(1200 * c.clientHeight / c.clientWidth));
  if (c.width !== 1200) c.width = 1200;
  if (c.height !== pxH) c.height = pxH;
  if (typeof paintInk === 'function') {
    paintInk(c, CF_STATE.wbView, false, CF_STATE.wbLines, false);
  }
  const paper = c.parentElement;
  if (paper) {
    const cssPerWorld = (c.clientWidth / 1200) * (CF_STATE.wbView.z || 1);
    let step = 28 * cssPerWorld;
    while (step < 11) step *= 2;
    while (step > 44) step /= 2;
    const ox = ((-CF_STATE.wbView.x * cssPerWorld) % step + step) % step;
    const oy = ((-CF_STATE.wbView.y * cssPerWorld) % step + step) % step;
    paper.style.backgroundSize = `${step.toFixed(2)}px ${step.toFixed(2)}px`;
    paper.style.backgroundPosition = `${ox.toFixed(2)}px ${oy.toFixed(2)}px`;
  }
  const zEl = document.getElementById('cfWbZoom');
  if (zEl) zEl.textContent = Math.round((CF_STATE.wbView.z || 1) * 100) + '%';
}

async function cfWbPersist() {
  if (!CF_STATE.wbKey || typeof inkDatabase !== 'function') return;
  try {
    const db = await inkDatabase();
    const tx = db.transaction('pages', 'readwrite');
    const store = tx.objectStore('pages');
    if (CF_STATE.wbLines.length) store.put({ lines: CF_STATE.wbLines.slice(), view: { ...CF_STATE.wbView } }, CF_STATE.wbKey);
    else store.delete(CF_STATE.wbKey);
  } catch {}
}

async function cfWbLoad(key) {
  CF_STATE.wbKey = key;
  CF_STATE.wbLines = [];
  CF_STATE.wbUndo = [];
  CF_STATE.wbView = { x: 0, y: 0, z: 1 };
  if (!key || typeof inkDatabase !== 'function') { cfWbRender(); return; }
  try {
    const db = await inkDatabase();
    const saved = await new Promise((ok) => {
      const req = db.transaction('pages', 'readonly').objectStore('pages').get(key);
      req.onsuccess = () => ok(req.result || null);
      req.onerror = () => ok(null);
    });
    if (CF_STATE.wbKey !== key) return;
    if (saved) {
      CF_STATE.wbLines = Array.isArray(saved) ? saved : (saved.lines || []);
      if (saved.view) CF_STATE.wbView = { ...saved.view };
    }
    cfWbRender();
  } catch { cfWbRender(); }
}

function cfWbMount() {
  const c = document.getElementById('cfWbCanvas');
  if (!c || c.dataset.cfBound === '1') { cfWbRender(); return; }
  c.dataset.cfBound = '1';
  const ctx = c.getContext('2d');
  let activeStroke = null;
  let drag = null;
  const touches = new Map();
  let raf = 0;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; cfWbRender(); }); };

  const toPixel = (e) => {
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * c.width / Math.max(1, r.width), y: (e.clientY - r.top) * c.height / Math.max(1, r.height) };
  };
  const touchXform = () => {
    const [a, b] = [...touches.values()];
    if (!b) return { ...a, d: 0 };
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y) };
  };
  const addPoint = (e) => {
    if (!activeStroke) return;
    const p = toPixel(e), { x, y, z } = CF_STATE.wbView;
    const pt = [Math.round(x + p.x / z), Math.round(y + p.y / z), Math.round((e.pressure || 0.5) * 20) / 20];
    activeStroke.points.push(pt);
    if (activeStroke.hl && !activeStroke.erase) {
      schedule();
      return;
    }
    if (typeof strokeSegment === 'function') {
      ctx.setTransform(z, 0, 0, z, -x * z, -y * z);
      const prev = activeStroke.points.length >= 2 ? activeStroke.points[activeStroke.points.length - 2] : pt;
      strokeSegment(ctx, prev, pt, activeStroke.erase, activeStroke.color, false, false);
    }
  };
  const finishStroke = (cancel = false) => {
    if (!activeStroke) return;
    const s = activeStroke;
    activeStroke = null;
    if (!cancel && s.points.length) {
      CF_STATE.wbLines.push({ points: s.points, erase: s.erase, color: s.color, ...(s.hl ? { hl: true } : {}) });
      CF_STATE.wbUndo = [];
      cfWbPersist();
    }
    schedule();
  };

  c.onpointerdown = (e) => {
    const isPen = e.pointerType === 'pen';
    const isTouch = e.pointerType === 'touch';
    if (isTouch && (activeStroke?.pen || e.width >= 38 || e.height >= 38)) return;
    if (isPen && activeStroke?.touch) finishStroke(true);
    e.preventDefault();
    try { c.setPointerCapture(e.pointerId); } catch {}
    if (isTouch) touches.set(e.pointerId, toPixel(e));
    if (CF_STATE.wbTool === 'move' || e.button === 1 || e.button === 2 || (isTouch && touches.size > 1)) {
      if (activeStroke?.touch) finishStroke(true);
      drag = { ...(isTouch ? touchXform() : toPixel(e)), view: { ...CF_STATE.wbView } };
      return;
    }
    const isErase = CF_STATE.wbTool === 'erase' || e.button === 5 || !!(e.buttons & 32);
    const isHl = !isErase && CF_STATE.wbTool === 'hl';
    activeStroke = { id: e.pointerId, pen: isPen, touch: isTouch, erase: isErase, hl: isHl, color: CF_STATE.wbColor, points: [] };
    addPoint(e);
  };
  c.onpointermove = (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, toPixel(e));
    if (drag) {
      const cur = touches.has(e.pointerId) ? touchXform() : (e.pointerType !== 'touch' && c.hasPointerCapture(e.pointerId) ? toPixel(e) : null);
      if (!cur) return;
      const old = drag.view;
      const nz = drag.d && cur.d ? Math.max(0.15, Math.min(4.5, old.z * cur.d / drag.d)) : old.z;
      CF_STATE.wbView = { x: old.x + drag.x / old.z - cur.x / nz, y: old.y + drag.y / old.z - cur.y / nz, z: nz };
      schedule();
      return;
    }
    if (!activeStroke || e.pointerId !== activeStroke.id) return;
    const list = e.getCoalescedEvents?.();
    if (list?.length) list.forEach(addPoint); else addPoint(e);
  };
  c.onpointerup = c.onpointercancel = c.onlostpointercapture = (e) => {
    if (activeStroke?.id === e.pointerId) finishStroke(e.type === 'pointercancel');
    if (touches.delete(e.pointerId) && drag && touches.size) {
      drag = { ...touchXform(), view: { ...CF_STATE.wbView } };
      return;
    }
    if (drag && !touches.size) { drag = null; cfWbPersist(); }
  };
  c.oncontextmenu = (e) => e.preventDefault();
  c.onwheel = (e) => {
    if (activeStroke) return;
    e.preventDefault();
    const p = toPixel(e), { x, y, z } = CF_STATE.wbView;
    if (e.ctrlKey || e.metaKey) {
      const nz = Math.max(0.15, Math.min(4.5, z * Math.exp(-e.deltaY * 0.002)));
      CF_STATE.wbView = { x: x + p.x / z - p.x / nz, y: y + p.y / z - p.y / nz, z: nz };
    } else {
      CF_STATE.wbView.x += (e.deltaX + (e.shiftKey ? e.deltaY : 0)) / z;
      if (!e.shiftKey) CF_STATE.wbView.y += e.deltaY / z;
    }
    schedule();
  };

  if (cfWbObserver) cfWbObserver.disconnect();
  cfWbObserver = new ResizeObserver(() => cfWbRender());
  cfWbObserver.observe(c);
  cfWbRender();
}

function setCfWbTool(tool) {
  CF_STATE.wbTool = tool;
  if (tool === 'answer') { CF_STATE.wbColor = CF_STATE.wbAnswerColor; CF_STATE.wbShowAnswer = false; }
  else if (tool === 'grade') {
    CF_STATE.wbColor = CF_STATE.wbGradeColor;
    if (!CF_STATE.peakMatch) CF_STATE.wbShowAnswer = true;
  } else if (tool === 'hl') {
    CF_STATE.wbColor = CF_STATE.wbHlColor;
  }
  renderConceptFocusModal();
}

function setCfWbColor(hex) {
  CF_STATE.wbColor = hex;
  if (CF_STATE.wbTool === 'grade') CF_STATE.wbGradeColor = hex;
  else if (CF_STATE.wbTool === 'hl') CF_STATE.wbHlColor = hex;
  else { CF_STATE.wbTool = 'answer'; CF_STATE.wbAnswerColor = hex; }
  renderConceptFocusModal();
}

function openCfWbWheel(btn) {
  const cw = window.DingColorWheel;
  if (!cw) return;
  const slotKey = CF_STATE.wbTool === 'grade' ? 'grade_pen' : (CF_STATE.wbTool === 'hl' ? 'highlighter' : 'board');
  const defaults = CF_STATE.wbTool === 'grade' ? ['#DC2626', '#15803D', '#EA580C', '#1D4ED8']
    : (CF_STATE.wbTool === 'hl' ? ['#FACC15', '#4ADE80', '#38BDF8', '#FB7185'] : cw.DEFAULT_BOARD_COLORS);
  cw.openWheelPopover({
    anchorBtn: btn,
    kindKey: 'cf-wb-' + CF_STATE.wbTool,
    title: '🎨 调色盘',
    sub: '新色自动顶入常用色',
    currentColor: CF_STATE.wbColor,
    onSelect: (hex) => {
      cw.pushQuickColor(slotKey, hex, defaults);
      setCfWbColor(hex);
    },
  });
}

function cfWbAction(act) {
  if (act === 'undo' && CF_STATE.wbLines.length) {
    CF_STATE.wbUndo.push(CF_STATE.wbLines.pop());
    cfWbRender(); cfWbPersist();
  } else if (act === 'clear' && CF_STATE.wbLines.length) {
    if (confirm('清空当前专项草稿纸的笔迹？')) {
      CF_STATE.wbLines = []; CF_STATE.wbUndo = [];
      cfWbRender(); cfWbPersist();
    }
  } else if (act === 'reset') {
    CF_STATE.wbView = { x: 0, y: 0, z: 1 };
    cfWbRender(); cfWbPersist();
  } else if (act === 'swap') {
    CF_STATE.wbLeft = !CF_STATE.wbLeft;
    renderConceptFocusModal();
  } else if (act === 'toggle') {
    CF_STATE.wbOpen = !CF_STATE.wbOpen;
    renderConceptFocusModal();
  }
}

/* ==================== TIMER & LIFECYCLE ==================== */
function startFocusTimer() {
  stopFocusTimer();
  CF_STATE.timerHandle = setInterval(() => {
    const rec = getConceptFocusRecord(CF_STATE.title, false);
    if (!CF_STATE.open || CF_STATE.tab !== 'exam' || !rec?.exam || rec.exam.submitted) return;
    CF_STATE.timerSec++;
    const el = document.getElementById('cfLiveTimer');
    if (el) el.textContent = '⏱ ' + formatFocusDuration(CF_STATE.timerSec);
  }, 1000);
}

function stopFocusTimer() {
  if (CF_STATE.timerHandle) {
    clearInterval(CF_STATE.timerHandle);
    CF_STATE.timerHandle = null;
  }
}

function refreshCurrentConceptItem() {
  if (!CF_STATE.title || typeof records === 'undefined' || !records?.items) return;
  const hit = records.items.find(x => x.concept && x.title === CF_STATE.title);
  if (hit) {
    // Re-evaluate live XP from current state without closing modal
    const decks = typeof recordDecks === 'function' ? recordDecks().filter(d => d.quiz) : [];
    const cmap = new Map();
    const activeIds = new Set(decks.map(d => d.id));
    if (typeof seedConceptsFromVault === 'function') seedConceptsFromVault(cmap, activeIds);
    for (const d of decks) {
      const data = typeof DATA_CACHE !== 'undefined' ? DATA_CACHE[d.id] : null;
      if (data && typeof collectKnowledge === 'function') collectKnowledge(cmap, d, data);
    }
    if (typeof finalizeKnowledgeMap === 'function') finalizeKnowledgeMap(cmap);
    const fresh = cmap.get(CF_STATE.title);
    if (fresh && typeof knowledgeXP === 'function' && typeof evaluateMasteryRank === 'function') {
      fresh.xp = knowledgeXP(fresh);
      const ev = evaluateMasteryRank(fresh, masteryRanks);
      fresh.level = ev.level;
      fresh.gateChecks = ev.gateChecks;
      fresh.nextLv = ev.nextLv;
      fresh.xpMetWaitingGate = ev.xpMetWaitingGate;
      CF_STATE.item = fresh;
      return;
    }
    CF_STATE.item = hit;
  }
}

function openConceptFocus(title, initialTab = 'guide', triggerEl = null) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) return;
  const wallItem = (typeof records !== 'undefined' && Array.isArray(records?.items))
    ? records.items.find(x => x.concept && x.title === cleanTitle)
    : null;

  CF_STATE.open = true;
  CF_STATE.title = cleanTitle;
  CF_STATE.item = wallItem || { title: cleanTitle, concept: true, level: 0, xp: 0, f: 0, s: 0, decks: new Set(), outcomes: [] };
  CF_STATE.tab = ['guide', 'exam', 'peak'].includes(initialTab) ? initialTab : 'guide';
  CF_STATE.tierFilter = 0;
  CF_STATE.peakMatch = false;
  CF_STATE.peakPracticeOnly = false;
  CF_STATE.wbOpen = window.innerWidth >= 900;
  CF_STATE.wbShowAnswer = false;
  CF_STATE.guideBusy = false;
  CF_STATE.examBusy = false;
  CF_STATE.gradeBusy = false;

  const cardEl = triggerEl?.closest?.('.wall-item') || triggerEl;
  CF_STATE.sourceRect = cardEl?.getBoundingClientRect ? cardEl.getBoundingClientRect() : null;

  // Ensure an offline tiered exam is ready if user goes to exam tab immediately
  const rec = getConceptFocusRecord(cleanTitle, true);
  if (rec.exam && !rec.exam.submitted) {
    CF_STATE.timerSec = Number(rec.exam.elapsedSec || 0);
    cfWbLoad(`focus/${cleanTitle}/${rec.exam.id}`);
  } else {
    CF_STATE.timerSec = 0;
  }

  const root = document.getElementById('conceptFocusModal');
  if (!root) return;
  root.classList.add('open');
  root.setAttribute('aria-hidden', 'false');
  renderConceptFocusModal();

  // Silky FLIP morph expansion from the Achievement Wall card
  const shell = root.querySelector('.cf-shell');
  const canAnim = shell && typeof shell.animate === 'function'
    && (typeof state === 'undefined' || state.animMaster !== false)
    && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (canAnim && CF_STATE.sourceRect && CF_STATE.sourceRect.width > 40) {
    const r0 = CF_STATE.sourceRect;
    const r1 = shell.getBoundingClientRect();
    const dx = r0.left - r1.left;
    const dy = r0.top - r1.top;
    const sx = Math.max(0.25, r0.width / Math.max(1, r1.width));
    const sy = Math.max(0.22, r0.height / Math.max(1, r1.height));
    shell.animate([
      { transformOrigin: 'top left', transform: `translate3d(${dx}px,${dy}px,0) scale(${sx},${sy})`, borderRadius: '18px', opacity: 0.72 },
      { transformOrigin: 'top left', transform: 'translate3d(0,0,0) scale(1,1)', borderRadius: '0px', opacity: 1 }
    ], { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }
  if (typeof playSfx === 'function') playSfx('flip');
}
window.openConceptFocus = openConceptFocus;

function closeConceptFocus() {
  if (!CF_STATE.open) return;
  stopFocusTimer();
  const rec = getConceptFocusRecord(CF_STATE.title, false);
  if (rec?.exam && !rec.exam.submitted) {
    rec.exam.elapsedSec = CF_STATE.timerSec;
    saveState();
  }
  const root = document.getElementById('conceptFocusModal');
  const shell = root?.querySelector('.cf-shell');
  CF_STATE.open = false;
  CF_STATE.peakMatch = false;
  if (cfWbObserver) { cfWbObserver.disconnect(); cfWbObserver = null; }

  const finishClose = () => {
    if (root) {
      root.classList.remove('open');
      root.setAttribute('aria-hidden', 'true');
      root.innerHTML = '';
    }
    // Refresh Achievement Wall seamlessly so newly earned XP & Peak Score appear immediately
    if (document.getElementById('recordsModal')?.classList.contains('open') && typeof records !== 'undefined' && records?.wall && typeof renderRecords === 'function') {
      const keepTitle = CF_STATE.title;
      loadWall?.(recordDecks()).then?.(() => {
        if (!keepTitle || !records?.visible) return;
        const idx = records.visible.findIndex(x => x.concept && x.title === keepTitle);
        if (idx >= 0 && typeof toggleWallItem === 'function') toggleWallItem(idx);
      });
    }
  };

  const canAnim = shell && typeof shell.animate === 'function'
    && (typeof state === 'undefined' || state.animMaster !== false)
    && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (canAnim) {
    const anim = shell.animate([
      { opacity: 1, transform: 'scale(1) translateY(0)' },
      { opacity: 0, transform: 'scale(0.96) translateY(16px)' }
    ], { duration: 210, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
    anim.onfinish = finishClose;
    anim.oncancel = finishClose;
  } else {
    finishClose();
  }
}
window.closeConceptFocus = closeConceptFocus;

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && CF_STATE.open) {
    e.stopImmediatePropagation();
    closeConceptFocus();
  }
}, true);

function switchConceptFocusTab(nextTab) {
  if (CF_STATE.peakMatch && nextTab === 'guide') {
    const rec = getConceptFocusRecord(CF_STATE.title, false);
    if (rec?.exam && !rec.exam.submitted) {
      if (typeof showKeyToast === 'function') showKeyToast('巅峰赛进行中已收起梳理笔记，交卷后自动恢复查看', 'mid');
      return;
    }
  }
  CF_STATE.tab = nextTab;
  if (nextTab === 'exam') {
    const rec = getConceptFocusRecord(CF_STATE.title, true);
    if (!rec.exam) {
      const hist = mineConceptHistory(CF_STATE.title, CF_STATE.item);
      rec.exam = buildOfflineTieredExam(CF_STATE.title, CF_STATE.item, hist, CF_STATE.peakMatch);
      CF_STATE.timerSec = 0;
      CF_STATE.wbKey = `focus/${CF_STATE.title}/${rec.exam.id}`;
      CF_STATE.wbLines = [];
      saveState();
    } else if (CF_STATE.wbKey !== `focus/${CF_STATE.title}/${rec.exam.id}`) {
      cfWbLoad(`focus/${CF_STATE.title}/${rec.exam.id}`);
    }
    if (!rec.exam.submitted) startFocusTimer();
  } else {
    stopFocusTimer();
  }
  renderConceptFocusModal();
}

function startConceptPeakMatch(practiceOnly = false) {
  const isStar = isStarlightMastered(CF_STATE.item);
  if (!isStar && !practiceOnly) {
    if (typeof showKeyToast === 'function') showKeyToast('达成「星耀」满级后正式解锁巅峰赛入榜，可先体验模拟局', 'mid');
    return;
  }
  CF_STATE.peakMatch = true;
  CF_STATE.peakPracticeOnly = !isStar || Boolean(practiceOnly);
  CF_STATE.tab = 'exam';
  CF_STATE.tierFilter = 0;
  CF_STATE.timerSec = 0;
  CF_STATE.wbShowAnswer = false;
  CF_STATE.wbLines = [];
  CF_STATE.wbUndo = [];

  const hasAi = typeof activeModel !== 'undefined' && !!activeModel && typeof personalModel === 'function';
  if (hasAi) {
    generateConceptFocusExamAi(true);
  } else {
    const hist = mineConceptHistory(CF_STATE.title, CF_STATE.item);
    const rec = getConceptFocusRecord(CF_STATE.title, true);
    rec.exam = buildOfflineTieredExam(CF_STATE.title, CF_STATE.item, hist, true);
    CF_STATE.wbKey = `focus/${CF_STATE.title}/${rec.exam.id}`;
    saveState();
    startFocusTimer();
    renderConceptFocusModal();
  }
}

function exitConceptPeakMatch() {
  CF_STATE.examReqSeq++;
  CF_STATE.examBusy = false;
  CF_STATE.peakMatch = false;
  CF_STATE.peakPracticeOnly = false;
  const rec = getConceptFocusRecord(CF_STATE.title, true);
  if (rec?.exam) {
    rec.exam.isPeakMatch = false;
  } else if (CF_STATE.title) {
    const hist = mineConceptHistory(CF_STATE.title, CF_STATE.item);
    rec.exam = buildOfflineTieredExam(CF_STATE.title, CF_STATE.item, hist, false);
    CF_STATE.wbKey = `focus/${CF_STATE.title}/${rec.exam.id}`;
    saveState();
  }
  CF_STATE.tab = 'exam';
  if (rec?.exam && !rec.exam.submitted) startFocusTimer();
  renderConceptFocusModal();
}

function cancelConceptPeakMatch() {
  CF_STATE.examReqSeq++;
  CF_STATE.examBusy = false;
  CF_STATE.peakMatch = false;
  CF_STATE.peakPracticeOnly = false;
  stopFocusTimer();
  CF_STATE.tab = 'peak';
  renderConceptFocusModal();
}

function cancelConceptExamGen() {
  CF_STATE.examReqSeq++;
  CF_STATE.examBusy = false;
  if (CF_STATE.peakMatch) {
    CF_STATE.peakMatch = false;
    CF_STATE.peakPracticeOnly = false;
    stopFocusTimer();
    CF_STATE.tab = 'peak';
  }
  renderConceptFocusModal();
}

function resetConceptFocusLocalExam() {
  const hist = mineConceptHistory(CF_STATE.title, CF_STATE.item);
  const rec = getConceptFocusRecord(CF_STATE.title, true);
  rec.exam = buildOfflineTieredExam(CF_STATE.title, CF_STATE.item, hist, CF_STATE.peakMatch);
  CF_STATE.tierFilter = 0;
  CF_STATE.timerSec = 0;
  CF_STATE.wbShowAnswer = false;
  CF_STATE.wbLines = [];
  CF_STATE.wbUndo = [];
  CF_STATE.wbKey = `focus/${CF_STATE.title}/${rec.exam.id}`;
  saveState();
  startFocusTimer();
  renderConceptFocusModal();
}

function pickCfExamOption(qnum, letter) {
  const rec = getConceptFocusRecord(CF_STATE.title, false);
  const exam = rec?.exam;
  if (!exam || exam.submitted) return;
  const q = (exam.questions || []).find(x => x.qnum === qnum);
  if (!q) return;
  if (!exam.answers) exam.answers = {};
  if (q.qtype === 'multi') {
    const cur = new Set(String(exam.answers[qnum] || '').split('').filter(Boolean));
    if (cur.has(letter)) cur.delete(letter); else cur.add(letter);
    exam.answers[qnum] = [...cur].sort().join('');
  } else {
    exam.answers[qnum] = letter;
  }
  if (typeof playSfx === 'function') playSfx('flip');
  saveState();
  renderConceptFocusModal();
}

function setCfExamText(qnum, val) {
  const rec = getConceptFocusRecord(CF_STATE.title, false);
  const exam = rec?.exam;
  if (!exam || exam.submitted) return;
  if (!exam.answers) exam.answers = {};
  exam.answers[qnum] = String(val || '');
  saveState();
}

function saveCfMyTip() {
  const inp = document.getElementById('cfMyTipInput');
  if (!inp) return;
  const rec = getConceptFocusRecord(CF_STATE.title, true);
  rec.myTip = inp.value.trim().slice(0, 120);
  rec.updatedAt = Date.now();
  saveState();
  if (typeof showKeyToast === 'function') showKeyToast(rec.myTip ? '✓ 你的互助心得已保存' : '已清空心得', 'ok');
  renderConceptFocusModal();
}

function toggleCfHelpful(peerId) {
  const rec = getConceptFocusRecord(CF_STATE.title, true);
  const idx = rec.helpfulIds.indexOf(peerId);
  if (idx >= 0) rec.helpfulIds.splice(idx, 1);
  else rec.helpfulIds.push(peerId);
  saveState();
  renderConceptFocusModal();
}

/* ==================== PEER LEADERBOARD PREVIEW & CLOUD ADAPTER ==================== */
function buildPeakBoardEntries(title, season, rec, tab) {
  const myScore = Number(season.score || 0);
  const myTip = String(rec?.myTip || '').trim();
  const isStar = isStarlightMastered(CF_STATE.item);

  // Transparent preview peers (cloud server will replace via /api/peak/leaderboard once commercial sync goes live)
  const samplePeers = {
    score: [
      { id: 'p_s1', name: '林知夏', badge: '👑 巅峰十强', lighthouse: true, val: 386, scoreText: '386 分', sub: '本月 20 局 · 均分 19.3 · 过程满分率 95%', tip: `遇到「${title}」先看清适用前提，再动手展开或代换，宁可多写半行草稿也别跳符号。`, likes: 128 },
      { id: 'p_s2', name: '北纬31度', badge: '👑 巅峰十强', lighthouse: true, val: 372, scoreText: '372 分', sub: '本月 19 局 · 均分 19.6 · 极速 02:29', tip: `把「${title}」最核心的 2 条变形写成手边小卡片，练一周就能形成自然反应。`, likes: 96 },
      { id: 'p_s3', name: '阿屿在自习', badge: '👑 巅峰十强', lighthouse: false, val: 354, scoreText: '354 分', sub: '本月 18 局 · 均分 19.7 · 极速 02:41', tip: `先观察对称性或边界条件再动笔，常常能直接省掉一半演算量。`, likes: 84 },
      { id: 'p_s4', name: '清风在刷题', badge: '🥈 银徽 · 澄明', lighthouse: false, val: 168, scoreText: '168 分', sub: '本月 10 局 · 均分 16.8', tip: `做错的题别急着翻页，在草稿纸重走一遍关键那一步，下次基本就稳了。`, likes: 24 },
      { id: 'p_s5', name: '南窗灯火', badge: '🥉 铜徽 · 微光', lighthouse: false, val: 76, scoreText: '76 分', sub: '本月 5 局 · 均分 15.2', tip: `每天抽 10 分钟专注磨透一个小考点，比漫无目的刷一整晚踏实得多。`, likes: 18 },
    ],
    speed: [
      { id: 'p_v1', name: '北纬31度', badge: '⚡ 满20极速', lighthouse: true, val: 149, scoreText: '02:29', sub: '20.0/20 满分 · 过程完整度 100%', tip: `先扫一眼题目目标阶数或约束条件再落笔，草稿只写关键式会快很多。`, likes: 73 },
      { id: 'p_v2', name: '阿屿在自习', badge: '⚡ 满20极速', lighthouse: false, val: 161, scoreText: '02:41', sub: '20.0/20 满分 · 过程完整度 98%', tip: `核心步骤熟练之后，速度是自然提上来的，不用为了快而跳步。`, likes: 54 },
      { id: 'p_v3', name: '南窗灯火', badge: '⚡ 满20极速', lighthouse: true, val: 175, scoreText: '02:55', sub: '20.0/20 满分 · 过程完整度 96%', tip: `遇到多点综合题先标出最关键的那一步转换，整题一下就通了。`, likes: 41 },
    ],
    streak: [
      { id: 'p_k1', name: '南窗灯火', badge: '🎯 严谨连胜', lighthouse: true, val: 22, scoreText: '22 连满', sub: '连续 22 局过程完整清晰', tip: `把每一步条件与余项写清楚，很多粗心错会在下笔时自动暴露。`, likes: 62 },
      { id: 'p_k2', name: '林知夏', badge: '🎯 严谨连胜', lighthouse: true, val: 18, scoreText: '18 连满', sub: '连续 18 局零跳步全过程满分', tip: `哪怕是选择题也随手落两行关键式子，真正想明白比猜对更快乐。`, likes: 49 },
    ],
  };

  const rows = (samplePeers[tab] || samplePeers.score).map(x => ({ ...x, me: false }));
  if (isStar) {
    const honor = resolvePeakHonorBadge(myScore);
    if (tab === 'score') {
      rows.push({
        id: 'me_row', me: true, name: '我（本机赛季记录）', badge: honor.label, lighthouse: false,
        val: myScore, scoreText: `${myScore.toFixed(myScore % 1 ? 1 : 0)} 分`,
        sub: season.matches > 0 ? `本月 ${season.matches} 局 · 最高单局 ${season.bestRun}/20` : '本月尚未开赛 · 点上方按钮开启第一局',
        tip: myTip, likes: 0,
      });
      rows.sort((a, b) => b.val - a.val);
    } else if (tab === 'speed') {
      rows.push({
        id: 'me_row', me: true, name: '我（个人极速纪录）', badge: season.fastestFull20Sec ? '⚡ 满20达成' : '冲刺满20', lighthouse: false,
        val: season.fastestFull20Sec || 99999,
        scoreText: season.fastestFull20Sec ? formatFocusDuration(season.fastestFull20Sec) : (season.bestSpeedSec ? formatFocusDuration(season.bestSpeedSec) + '*' : '暂无'),
        sub: season.fastestFull20Sec ? '20/20 满分极速纪录' : (season.bestSpeedSec ? '高分最佳用时（拿满 20/20 正式计入极速榜）' : '完成一局 20/20 满分即可上榜'),
        tip: myTip, likes: 0,
      });
      rows.sort((a, b) => a.val - b.val);
    } else {
      rows.push({
        id: 'me_row', me: true, name: '我（严谨连胜）', badge: season.streak > 0 ? '保持中' : '待开启', lighthouse: false,
        val: season.streak || 0, scoreText: `${season.streak || 0} 连满`,
        sub: `本月最高连胜 ${season.maxStreak || 0} 局`,
        tip: myTip, likes: 0,
      });
      rows.sort((a, b) => b.val - a.val);
    }
  }
  return rows.map((r, idx) => ({ ...r, rank: idx + 1 }));
}

/* ==================== RENDERERS ==================== */
function fmtCfMd(str) {
  const cleaned = String(str || '').replace(/[（(]\s*\\q?quad\s*[）)]/g, '（ ）');
  return typeof renderMd === 'function' ? renderMd(cleaned) : esc(cleaned);
}

function renderTabGuideHtml(title, item, rec, history) {
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel;
  const isStar = isStarlightMastered(item);
  const guide = rec?.guide?.isAi ? rec.guide : buildLocalFallbackGuide(title, item, history);
  const hasNewDataSinceAi = Boolean(rec?.guide?.isAi && rec.guide.fingerprint !== history.fingerprint);

  const inlineBusyHtml = CF_STATE.guideBusy ? `
    <div class="cf-inline-busy" role="status" aria-live="polite">
      <span class="cf-spinner-sm" aria-hidden="true"></span>
      <div class="cf-inline-busy-txt">
        <b>正在结合你一路以来的做题轨迹，整理专属讲解…</b>
        <small>无需全屏等待，可先阅读下方梳理，整理完成后自动刷新</small>
      </div>
    </div>` : '';

  return `<div class="cf-container">
    ${inlineBusyHtml}
    <!-- Card 1: Real Personal Footprint Review (Zero Rank Talk!) -->
    <section class="cf-card warm">
      <div class="cf-card-hd">
        <h3>你的解题足迹回顾（累计练习 ${history.gradedCount} 次）</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <span class="cf-chip">近 5 次正确率 ${history.recentAccPct !== null ? history.recentAccPct + '%' : '待作答'}</span>
          ${hasAi
            ? `<button type="button" class="cf-btn sm ${rec?.guide?.isAi && !hasNewDataSinceAi ? '' : 'primary'}" ${CF_STATE.guideBusy ? 'disabled' : ''} onclick="generateConceptFocusGuideAi()">${CF_STATE.guideBusy ? '⏳ 正在整理…' : (rec?.guide?.isAi ? (hasNewDataSinceAi ? '✨ 有新记录 · 更新梳理' : '🔄 重新整理') : '✨ 结合历史记录生成专属讲解')}</button>`
            : `<button type="button" class="cf-btn sm" onclick="openAISetup()">🔑 绑定 AI 定制专属讲解</button>`}
        </div>
      </div>
      <div class="cf-summary-text">${fmtCfMd(guide.summary)}</div>

      <div class="cf-stat-row">
        <div class="cf-stat-box"><small>累计使用 / 遇见</small><b>${item?.f || 0} / ${item?.s || 0}</b></div>
        <div class="cf-stat-box"><small>跨天练习</small><b>${item?.daysCount || 0} 天</b></div>
        <div class="cf-stat-box"><small>完整推导认证</small><b>${history.completeCount} 次</b></div>
        <div class="cf-stat-box"><small>关联题库真题</small><b>${history.relatedQuestions.length} 题</b></div>
      </div>

      ${guide.mistakes?.length ? `
        <div class="cf-mistake-grid">
          ${guide.mistakes.map(m => `
            <div class="cf-mistake-item">
              <div class="cf-mistake-top">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.source)}</span>
                <span class="cf-mistake-tag">${esc(m.tag)}</span>
              </div>
              <p>${fmtCfMd(m.desc)}</p>
            </div>`).join('')}
        </div>` : ''}

      ${history.attempts.length ? `
        <details class="cf-history-details">
          <summary>查看本机已记录的 ${history.attempts.length} 条真实历史轨迹</summary>
          <div class="cf-history-list">
            ${history.attempts.slice(0, 6).map(a => `
              <div class="cf-hist-row">
                <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
                  <b>${esc(a.source)}</b>
                  <span style="color:${a.correct === true ? 'var(--green)' : (a.correct === false ? 'var(--red)' : 'var(--muted)')};font-weight:700">${a.correct === true ? '✓ 答对' : (a.correct === false ? '✕ 答错' : '已浏览')}${a.date ? ' · ' + esc(a.date) : ''}</span>
                </div>
                ${a.text ? `<div style="margin-top:4px;color:var(--muted)">当时思路：${esc(a.text.slice(0, 120))}</div>` : ''}
              </div>`).join('')}
          </div>
        </details>` : ''}
    </section>

    <!-- Card 2: Plain-Language Understanding (Clean, Warm, Human) -->
    <section class="cf-card">
      <div class="cf-card-hd">
        <h3>换个好懂的方式理解「${esc(title)}」</h3>
        <span class="cf-chip ${guide.isAi ? 'primary' : ''}">${guide.isAi ? '已结合你的历史记录整理' : '本地基础梳理'}</span>
      </div>
      <div class="cf-intuition-box"><b>核心直觉：</b>${fmtCfMd(guide.coreIntuition)}</div>

      ${guide.habits?.length ? `
        <div class="cf-habit-grid">
          ${guide.habits.map(h => `
            <div class="cf-habit-card">
              <b>${esc(h.title)}</b>
              <p>${fmtCfMd(h.body)}</p>
            </div>`).join('')}
        </div>` : ''}

      ${guide.whenNotToUse ? `<div class="cf-boundary-note"><b>小提醒：</b>${fmtCfMd(guide.whenNotToUse)}</div>` : ''}
    </section>

    <!-- Footer Action Row -->
    <div class="cf-guide-actions">
      ${isStar ? `<button type="button" class="cf-btn peak" onclick="startConceptPeakMatch(false)">🏆 直接开启一局巅峰赛</button>` : ''}
      <button type="button" class="cf-btn primary" onclick="CF_STATE.peakMatch=false;switchConceptFocusTab('exam')">进入专项练习 →</button>
    </div>
  </div>`;
}

function renderTabExamHtml(title, item, rec) {
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel;
  const isStar = isStarlightMastered(item);
  const exam = rec?.exam;

  if (CF_STATE.examBusy) {
    const isPeakGen = Boolean(CF_STATE.peakMatch);
    return `<div class="cf-container"><div class="cf-card cf-busy-box">
      <div class="cf-spinner"></div>
      <b>${isPeakGen ? '🏆 正在命制本局巅峰赛动态变式卷…' : '✨ 正在为你智能编排由浅入深的阶梯专攻卷…'}</b>
      <small style="color:var(--muted)">从纯单点巩固 → 针对历史易错辨析 → 多知识点综合串联（核心破局步直指「${esc(title)}」）</small>
      ${isPeakGen ? `
        <div class="cf-peak-gen-brief">
          <span class="cf-chip peak">🏆 ${CF_STATE.peakPracticeOnly ? '巅峰模拟局（不入榜）' : '正式巅峰赛'}</span>
          <span>独立计时 · 已收起讲解提示 · 按正确率 + 过程完整度 + 速度结算（满 20 分）</span>
        </div>` : ''}
      <div class="cf-busy-acts">
        ${isPeakGen
          ? `<button type="button" class="cf-btn sm" onclick="exitConceptPeakMatch()">切回日常练习</button>
             <button type="button" class="cf-btn sm danger" onclick="cancelConceptPeakMatch()">退出本局</button>`
          : `<button type="button" class="cf-btn sm" onclick="cancelConceptExamGen()">退出生成</button>`}
      </div>
    </div></div>`;
  }

  if (!exam || !Array.isArray(exam.questions) || !exam.questions.length) {
    return `<div class="cf-container"><div class="cf-card cf-busy-box">
      <b>当前题库暂无直接匹配「${esc(title)}」的题目</b>
      <small style="color:var(--muted)">绑定个人 AI Key 后，系统可直接围绕该知识点即时命制从基础到综合的阶梯专攻卷！</small>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:6px">
        ${hasAi
          ? `<button type="button" class="cf-btn primary" onclick="generateConceptFocusExamAi(false)">✨ AI 生成阶梯专攻卷</button>`
          : `<button type="button" class="cf-btn primary" onclick="openAISetup()">🔑 去绑定 AI Key</button>`}
      </div>
    </div></div>`;
  }

  const sub = Boolean(exam.submitted);
  const inPeak = Boolean(CF_STATE.peakMatch || exam.isPeakMatch);
  const allTiers = [...new Set(exam.questions.map(q => q.tier))].sort();
  const visibleQs = CF_STATE.tierFilter ? exam.questions.filter(q => q.tier === CF_STATE.tierFilter) : exam.questions;
  const tierNames = { 1: '1 · 基础巩固', 2: '2 · 易错辨析', 3: '3 · 综合串联' };
  const cw = window.DingColorWheel;
  const wbSlot = CF_STATE.wbTool === 'grade' ? 'grade_pen' : (CF_STATE.wbTool === 'hl' ? 'highlighter' : 'board');
  const wbDef = CF_STATE.wbTool === 'grade' ? ['#DC2626', '#15803D', '#EA580C', '#1D4ED8']
    : (CF_STATE.wbTool === 'hl' ? ['#FACC15', '#4ADE80', '#38BDF8', '#FB7185'] : (cw ? cw.DEFAULT_BOARD_COLORS : ['#0F172A', '#1D4ED8', '#DC2626', '#15803D']));
  const quickColors = cw ? cw.getQuickColors(wbSlot, wbDef).slice(0, 4) : wbDef.slice(0, 4);

  const settle = sub ? exam.peakSettlement : null;
  let settleHtml = '';
  if (sub && settle) {
    if (inPeak && typeof settle.rawTotal === 'number') {
      const decayTip = settle.decayMult < 1 ? `（今日同点第 4+ 局衰减 ${Math.round(settle.decayMult * 100)}%，实计 +${settle.credited} 分）` : '';
      settleHtml = `<div class="cf-settle-card">
        <div class="cf-card-hd">
          <div>
            <small style="color:var(--muted);font-weight:700">🏆 ${settle.official ? '巅峰赛本局结算' : '巅峰赛体验局结算（未满星耀 · 不入正式榜）'} · 用时 ${formatFocusDuration(settle.elapsedSec)}</small>
            <div style="font-size:20px;font-weight:900;margin-top:2px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span>本局得分 ${settle.rawTotal.toFixed(1)} / 20</span>
              ${settle.official ? `<span class="cf-chip ok">本月累计 ${settle.prevScore} → ${settle.nextScore} 分</span>` : ''}
              ${settle.newFastest ? `<span class="cf-chip peak">⚡ 刷新 20 满分极速纪录</span>` : ''}
            </div>
            ${decayTip ? `<small style="color:var(--muted)">${esc(decayTip)}</small>` : ''}
          </div>
          <div style="display:flex;gap:7px;flex-wrap:wrap">
            <button type="button" class="cf-btn sm" onclick="switchConceptFocusTab('peak')">查看巅峰赛榜</button>
            <button type="button" class="cf-btn sm peak" onclick="startConceptPeakMatch(${!settle.official})">再来一局 →</button>
          </div>
        </div>
        <div class="cf-settle-grid">
          <div class="cf-settle-metric"><small>正确率分（含阶梯权重）</small><b>${settle.sAcc.toFixed(1)} / 10</b></div>
          <div class="cf-settle-metric"><small>过程完整度分</small><b>${settle.sProc.toFixed(1)} / 6</b></div>
          <div class="cf-settle-metric"><small>速度加分 · ${esc(settle.speedNote)}</small><b>${settle.sSpeed.toFixed(1)} / 4</b></div>
        </div>
      </div>`;
    } else {
      settleHtml = `<div class="cf-settle-card study">
        <div class="cf-card-hd">
          <div>
            <small style="color:var(--muted);font-weight:700">本次专项练习小结 · 用时 ${formatFocusDuration(settle.elapsedSec)}</small>
            <div style="font-size:18px;font-weight:850;margin-top:2px">
              答对 ${exam.score?.right || 0} / ${exam.score?.total || 0} 题（${exam.score?.pct || 0}%）${settle.totalXpGained > 0 ? ` · +${settle.totalXpGained} 经验已计入成就墙` : ''}
            </div>
          </div>
          <div style="display:flex;gap:7px;flex-wrap:wrap">
            ${hasAi
              ? `<button type="button" class="cf-btn sm primary" onclick="generateConceptFocusExamAi(false)">✨ AI 再出一套新卷</button>`
              : `<button type="button" class="cf-btn sm primary" onclick="resetConceptFocusLocalExam()">↺ 重新练习</button>`}
          </div>
        </div>
      </div>`;
    }
  }

  return `<div class="cf-exam-shell">
    <!-- Compact Exam Control Bar -->
    <div class="cf-exam-bar">
      <div class="cf-tier-pills">
        <button type="button" class="cf-tier-pill ${CF_STATE.tierFilter === 0 ? 'active' : ''}" onclick="CF_STATE.tierFilter=0;renderConceptFocusModal()">全部 (${exam.questions.length}题)</button>
        ${allTiers.map(t => `<button type="button" class="cf-tier-pill ${CF_STATE.tierFilter === t ? 'active' : ''}" onclick="CF_STATE.tierFilter=${t};renderConceptFocusModal()">${esc(tierNames[t] || ('阶段 ' + t))}</button>`).join('')}
      </div>
      <div class="cf-exam-bar-r">
        ${inPeak && !sub ? `<span class="cf-chip peak" style="padding:3px 9px;font-size:11.5px">🏆 ${CF_STATE.peakPracticeOnly ? '模拟局' : '巅峰赛'}</span>` : ''}
        <span class="cf-timer-pill" id="cfLiveTimer">⏱ ${formatFocusDuration(sub ? exam.elapsedSec : CF_STATE.timerSec)}</span>
        ${inPeak && !sub
          ? `<button type="button" class="cf-btn sm" onclick="exitConceptPeakMatch()">切回日常练习</button>
             <button type="button" class="cf-btn sm danger" onclick="cancelConceptPeakMatch()">退出本局</button>`
          : `${hasAi && !sub ? `<button type="button" class="cf-btn sm" onclick="generateConceptFocusExamAi(false)">✨ AI 换一套阶梯卷</button>` : ''}
             ${isStar && !sub ? `<button type="button" class="cf-btn sm peak" onclick="startConceptPeakMatch(false)">🏆 开启巅峰赛</button>` : ''}`}
        <button type="button" class="cf-btn sm" onclick="cfWbAction('toggle')">${CF_STATE.wbOpen ? '收起草稿纸' : '✍️ 展开草稿纸'}</button>
      </div>
    </div>

    <!-- Split Grid: Left Questions + Right Infinite Whiteboard -->
    <div class="cf-split-grid ${CF_STATE.wbLeft ? 'wb-left' : ''} ${CF_STATE.wbOpen ? '' : 'wb-hidden'}">
      <div class="cf-exam-col">
        ${settleHtml}
        ${visibleQs.map(q => {
          const isObj = q.qtype === 'single' || q.qtype === 'multi';
          const picked = String(exam.answers?.[q.qnum] || '');
          const pickedSet = new Set(picked.toUpperCase().split(''));
          const ansSet = new Set(String(q.answer || '').toUpperCase().split(''));
          const hw = exam.handwritingResults?.[q.qnum];
          const loc = exam.localEval?.[q.qnum];
          const typeLabel = q.qtype === 'multi' ? '多选' : (q.qtype === 'single' ? '选择' : (q.qtype === 'fill' ? '填空' : '解答 / 分析'));
          const coupledTxt = q.coupledTopics?.length ? `耦合：${q.coupledTopics.join(' + ')}` : '纯单点即可解';

          let verdict = '';
          if (sub && hw) {
            verdict = !hw.answered ? '<span class="cet-q-verdict bad">✕ 未作答</span>'
              : (hw.correct ? `<span class="cet-q-verdict ok">✓ 答对${hw.hasDerivation ? ` · 过程 ${hw.processScore}/10` : ''}</span>`
                : `<span class="cet-q-verdict bad">✕ 答错${hw.recognizedAnswer ? `（识别 ${esc(hw.recognizedAnswer)}）` : ''}</span>`);
          } else if (sub && loc) {
            verdict = !loc.answered ? '<span class="cet-q-verdict bad">✕ 未作答</span>'
              : (loc.ok ? `<span class="cet-q-verdict ok">✓ ${esc(loc.detail || '正确')}</span>`
                : `<span class="cet-q-verdict bad">✕ 请核对解析</span>`);
          }

          return `<article class="cf-q-card">
            <div class="cf-q-meta">
              <span class="cf-q-num">第 ${q.qnum} 题</span>
              <span class="cf-q-tier-tag t${q.tier}">${esc(q.tierLabel || tierNames[q.tier] || '专项')}</span>
              <span class="cf-chip">${esc(typeLabel)} · ${esc(coupledTxt)}</span>
              ${verdict}
            </div>
            ${q.tierGoal ? `<div style="font-size:12px;color:var(--muted)">${esc(q.tierGoal)}</div>` : ''}
            <div class="cf-q-stem">${fmtCfMd(q.stem)}</div>
            ${isObj ? `
              <div class="cf-opts-grid">
                ${(q.options || []).map(o => {
                  let cls = 'cf-opt-btn';
                  if (sub) {
                    if (ansSet.has(o.letter)) cls += ' ok';
                    else if (pickedSet.has(o.letter)) cls += ' bad';
                  } else if (pickedSet.has(o.letter)) cls += ' sel';
                  return `<button type="button" class="${cls}" ${sub ? 'disabled' : ''} onclick="pickCfExamOption(${q.qnum},'${o.letter}')">
                    <span class="cf-opt-letter">${esc(o.letter)}</span>
                    <span>${fmtCfMd(o.text)}</span>
                  </button>`;
                }).join('')}
              </div>` : `
              <textarea class="cf-textarea" rows="${q.qtype === 'calc' ? 4 : 2}" ${sub ? 'readonly' : ''} placeholder="${q.qtype === 'fill' ? '输入填空答案，或在右侧草稿纸手写演算…' : '写下推导思路与最终结论（支持数学等价判分），或直接在右侧无界草稿纸手写…'}" oninput="setCfExamText(${q.qnum},this.value)">${esc(picked)}</textarea>`}

            ${(sub || (CF_STATE.wbShowAnswer && !inPeak)) ? `
              <div class="cf-sol-box">
                <div><b>标准答案：</b>${fmtCfMd(q.answer)}</div>
                ${q.explanation ? `<div style="margin-top:5px"><b>思路解析：</b>${fmtCfMd(q.explanation)}</div>` : ''}
                ${q.keyPoints?.length ? `<div style="margin-top:5px;color:var(--muted)"><b>关键步骤：</b>${esc(q.keyPoints.join(' · '))}</div>` : ''}
                ${hw?.comment ? `<div style="margin-top:5px;color:var(--primary)"><b>AI 过程点评：</b>${esc(hw.comment)}</div>` : ''}
              </div>` : ''}
          </article>`;
        }).join('')}

        <!-- Unified Native Submit Bar (Same exact buttons as DingDeck Practice Exam!) -->
        ${!sub ? `
          <div class="cf-submit-bar">
            <div class="cf-submit-left">
              <button type="button" class="cf-btn primary" ${CF_STATE.gradeBusy ? 'disabled' : ''} onclick="submitConceptFocusExam('typed')">✅ 填入答案判分</button>
              ${hasAi
                ? `<button type="button" class="cf-btn" style="border-color:var(--primary);color:var(--primary)" ${CF_STATE.gradeBusy ? 'disabled' : ''} onclick="submitConceptFocusExam('handwriting')">${CF_STATE.gradeBusy ? '⏳ 正在识别手写…' : '✍️ 手写答案判分'}</button>`
                : `<div class="rs-hw-tip-wrap">
                     <button type="button" class="cf-btn" style="opacity:.62" onclick="event.stopPropagation();this.parentElement.classList.toggle('tip-open')">✍️ 手写答案判分</button>
                     <div class="rs-hw-tip-pop" role="tooltip">
                       <div class="rs-hw-tip-txt">🔑 接入个人 AI Key 后，可直接识别右侧无界草稿纸的手写推导并精准评估过程完整度！</div>
                       <button type="button" class="rs-hw-tip-link" onclick="event.stopPropagation();this.closest('.rs-hw-tip-wrap')?.classList.remove('tip-open');openAISetup()">去接入 AI →</button>
                     </div>
                   </div>`}
              ${!inPeak ? `<button type="button" class="cf-btn sm" onclick="CF_STATE.wbShowAnswer=!CF_STATE.wbShowAnswer;renderConceptFocusModal()">${CF_STATE.wbShowAnswer ? '收起参考答案' : '📋 对照参考答案'}</button>` : ''}
            </div>
            <small style="color:var(--muted)">${inPeak ? '交卷后生成 0–20 分巅峰结算战报' : '交卷后自动更新成就墙经验与足迹'}</small>
          </div>` : ''}
      </div>

      <!-- Right Column: Built-in Infinite Dot-Grid Whiteboard -->
      <aside class="cf-wb-col">
        <div class="cf-wb-hdr">
          <div class="cf-wb-tools">
            <button type="button" class="cf-wb-tool ${CF_STATE.wbTool === 'answer' ? 'active' : ''}" onclick="setCfWbTool('answer')">答题笔</button>
            <button type="button" class="cf-wb-tool ${CF_STATE.wbTool === 'grade' ? 'active' : ''}" onclick="setCfWbTool('grade')">批改笔</button>
            <button type="button" class="cf-wb-tool ${CF_STATE.wbTool === 'hl' ? 'active' : ''}" onclick="setCfWbTool('hl')">荧光笔</button>
            <span class="cf-wb-colors">
              ${quickColors.map(c => `<button type="button" class="cf-wb-swatch ${CF_STATE.wbColor.toUpperCase() === c.toUpperCase() && !['erase','move'].includes(CF_STATE.wbTool) ? 'active' : ''}" style="--sw:${c}" title="${c}" onclick="setCfWbColor('${c}')"></button>`).join('')}
              <button type="button" class="cf-wb-wheel-btn" title="自定义调色盘" onclick="openCfWbWheel(this)"></button>
            </span>
          </div>
          <div class="cf-wb-tools">
            <button type="button" class="cf-wb-tool ${CF_STATE.wbTool === 'erase' ? 'active' : ''}" onclick="setCfWbTool('erase')">橡皮</button>
            <button type="button" class="cf-wb-tool ${CF_STATE.wbTool === 'move' ? 'active' : ''}" onclick="setCfWbTool('move')">移动</button>
            <button type="button" class="cf-wb-tool" onclick="cfWbAction('undo')">撤销</button>
            <button type="button" class="cf-wb-tool" onclick="cfWbAction('reset')">回原点</button>
            <button type="button" class="cf-wb-tool" onclick="cfWbAction('clear')">清空</button>
            <button type="button" class="cf-wb-tool" onclick="cfWbAction('swap')" title="切换左右位置">⇄ 换边</button>
          </div>
        </div>
        <div class="cf-wb-paper">
          <canvas id="cfWbCanvas" class="cf-wb-canvas" width="1200" height="900"></canvas>
        </div>
        <div class="cf-wb-foot">
          <span>无界草稿纸 · 双指平移缩放 · 鼠标右键拖动 · Ctrl+滚轮缩放</span>
          <span id="cfWbZoom">100%</span>
        </div>
      </aside>
    </div>
  </div>`;
}

function renderTabPeakHtml(title, item, rec) {
  const isStar = isStarlightMastered(item);
  const monthKey = getCurrentPeakMonthKey();
  const [yr, mo] = monthKey.split('-');
  const season = getPeakSeasonStats(title, monthKey, false);
  const score = Number(season.score || 0);
  const honor = resolvePeakHonorBadge(score);
  const board = buildPeakBoardEntries(title, season, rec, CF_STATE.rankTab);
  const pastMonths = Object.entries(rec?.peakSeasons || {})
    .filter(([k, v]) => k !== monthKey && v && Number(v.score || 0) > 0)
    .sort((a, b) => b[0].localeCompare(a[0]));

  return `<div class="cf-container">
    <!-- Peak Season Hero -->
    <section class="cf-card peak-hero">
      <div class="cf-card-hd">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="cf-chip peak">🏆 ${Number(yr)}年${Number(mo)}月 巅峰赛</span>
            <small style="color:var(--muted)">距每月 1 日积分重置还有 <b>${esc(getPeakMonthCountdown())}</b></small>
          </div>
          <h3 style="font-size:18px;margin:6px 0 4px">「${esc(title)}」单点巅峰赛</h3>
          <p style="margin:0;font-size:12.5px;color:var(--muted);line-height:1.6">
            ${isStar
              ? '每局动态阶梯题组最高 20 分（正确率 10 + 过程完整度 6 + 速度 4），重理解、不拼熬夜（每日同点前 3 局全额计分）；每月清零轻装重赛。'
              : `知识点达到「星耀」满级（200 XP 及完整运用认证）后正式解锁巅峰赛积分与入榜。你现在可以先体验模拟局，也可以先逛逛同好分享的理解心得！`}
          </p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${isStar
            ? `<button type="button" class="cf-btn peak" onclick="startConceptPeakMatch(false)">⚔️ 开启一局巅峰赛</button>`
            : `<button type="button" class="cf-btn primary" onclick="startConceptPeakMatch(true)">🎮 体验巅峰模拟局</button>`}
        </div>
      </div>

      <!-- 4-Tile Personal Season Dashboard -->
      <div class="cf-stat-row">
        <div class="cf-stat-box"><small>本月巅峰积分</small><b>${isStar ? score.toFixed(score % 1 ? 1 : 0) : '待解锁'}</b></div>
        <div class="cf-stat-box"><small>当前赛季徽章</small><b style="font-size:14px">${isStar ? esc(honor.label) : '星耀解锁'}</b></div>
        <div class="cf-stat-box"><small>单局最高 / 最快满20</small><b style="font-size:14px">${season.bestRun ? `${season.bestRun}/20` : '—'} · ${season.fastestFull20Sec ? formatFocusDuration(season.fastestFull20Sec) : '—'}</b></div>
        <div class="cf-stat-box"><small>过程严谨连胜</small><b>${season.streak || 0} 局</b></div>
      </div>

      <!-- 5-Stage Season Honor Milestones -->
      <div class="cf-honor-strip">
        <div class="cf-honor-tile ${score >= 60 ? 'reached' : ''}"><b>🥉 铜徽 · 微光</b><small>月度 ≥ 60 分</small></div>
        <div class="cf-honor-tile ${score >= 160 ? 'reached' : ''}"><b>🥈 银徽 · 澄明</b><small>月度 ≥ 160 分</small></div>
        <div class="cf-honor-tile ${score >= 320 ? 'reached' : ''}"><b>🥇 金徽 · 通透</b><small>月度 ≥ 320 分</small></div>
        <div class="cf-honor-tile"><b>💠 全球百强</b><small>月度 Top 100</small></div>
        <div class="cf-honor-tile top"><b>👑 巅峰十强</b><small>Top 10 · 心得置顶</small></div>
      </div>
    </section>

    <!-- Mutual-Help Tip Box for Starlight Users -->
    ${isStar ? `
      <section class="cf-card">
        <div class="cf-card-hd">
          <b style="font-size:13.5px">🤝 留下你的巅峰互助心得（挂在你的榜单名片下，帮助后来者少走弯路）</b>
          <small style="color:var(--muted)">获赞可点亮「领航灯塔」副徽章</small>
        </div>
        <div class="cf-tip-bar">
          <input id="cfMyTipInput" class="cf-tip-input" type="text" maxlength="120" value="${esc(rec?.myTip || '')}" placeholder="写一句最帮到你真正理解「${esc(title)}」的小窍门…">
          <button type="button" class="cf-btn primary sm" onclick="saveCfMyTip()">保存心得</button>
        </div>
      </section>` : ''}

    <!-- Personal Local Match Log (100% Real Recorded Matches) -->
    ${season.history?.length ? `
      <section class="cf-card">
        <div class="cf-card-hd">
          <h3>本机本月巅峰战绩（共 ${season.matches} 局）</h3>
          <small style="color:var(--muted)">本机已自动保存</small>
        </div>
        <div class="cf-history-list" style="margin-top:10px">
          ${season.history.slice(0, 5).map(h => `
            <div class="cf-hist-row" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <span><b>${esc(h.date)}</b> · 正确率 ${h.accPct}% · 过程 ${h.procPct}% · 用时 ${formatFocusDuration(h.elapsedSec)}</span>
              <span class="cf-chip ok">+${h.credited} 分${h.credited !== h.raw ? `（原分 ${h.raw}）` : ''}</span>
            </div>`).join('')}
        </div>
      </section>` : ''}

    <!-- Past Monthly Seasons Archive -->
    ${pastMonths.length ? `
      <section class="cf-card">
        <div class="cf-card-hd"><h3>往期月度荣誉档案</h3><small style="color:var(--muted)">每月重置前的成绩永久珍藏</small></div>
        <div class="cf-mistake-grid" style="margin-top:10px">
          ${pastMonths.slice(0, 6).map(([mk, st]) => {
            const hb = resolvePeakHonorBadge(st.score);
            return `<div class="cf-mistake-item">
              <div class="cf-mistake-top"><span>${esc(mk)} 赛季</span><span class="cf-mistake-tag">${esc(hb.label)}</span></div>
              <p>累计 <b>${st.score} 分</b> · ${st.matches || 0} 局 · 最高 ${st.bestRun || 0}/20</p>
            </div>`;
          }).join('')}
        </div>
      </section>` : ''}

    <!-- 3-Dimension Global Leaderboard (Cloud-ready + Transparent Local Preview) -->
    <section class="cf-card">
      <div class="cf-card-hd" style="margin-bottom:12px">
        <div class="cf-seg">
          <button type="button" class="${CF_STATE.rankTab === 'score' ? 'active' : ''}" onclick="CF_STATE.rankTab='score';renderConceptFocusModal()">🏆 全球巅峰积分榜</button>
          <button type="button" class="${CF_STATE.rankTab === 'speed' ? 'active' : ''}" onclick="CF_STATE.rankTab='speed';renderConceptFocusModal()">⚡ 满20极速榜</button>
          <button type="button" class="${CF_STATE.rankTab === 'streak' ? 'active' : ''}" onclick="CF_STATE.rankTab='streak';renderConceptFocusModal()">🎯 过程严谨连胜</button>
        </div>
      </div>

      <div class="cf-board-list">
        ${board.map(r => {
          const liked = (rec?.helpfulIds || []).includes(r.id);
          return `<div class="cf-board-row ${r.me ? 'me' : ''}">
            <div class="cf-board-top">
              <div class="cf-board-left">
                <span class="cf-rank-num ${r.rank <= 3 ? 'top3' : ''}">#${r.rank}</span>
                <div style="min-width:0">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    <b style="font-size:13.5px">${esc(r.name)}</b>
                    <span class="cf-chip" style="padding:1px 7px;font-size:11px">${esc(r.badge)}</span>
                    ${r.lighthouse ? '<span class="cf-chip ok" style="padding:1px 7px;font-size:11px">🤝 领航灯塔</span>' : ''}
                  </div>
                  <small style="color:var(--muted);display:block;margin-top:2px">${esc(r.sub)}</small>
                </div>
              </div>
              <div class="cf-board-score">${esc(r.scoreText)}</div>
            </div>
            ${r.tip ? `
              <div class="cf-peer-tip">
                <span>💡 <b>心得：</b>「${esc(r.tip)}」</span>
                ${!r.me ? `<button type="button" class="cf-helpful-btn ${liked ? 'liked' : ''}" onclick="toggleCfHelpful('${esc(r.id)}')">👍 帮到我了 ${r.likes + (liked ? 1 : 0)}</button>` : ''}
              </div>` : ''}
          </div>`;
        }).join('')}
      </div>
    </section>
  </div>`;
}

function refreshConceptFocusIfOpen() {
  if (!CF_STATE.open) return;
  refreshCurrentConceptItem();
  renderConceptFocusModal();
}
window.refreshConceptFocusIfOpen = refreshConceptFocusIfOpen;

function renderConceptFocusModal() {
  const root = document.getElementById('conceptFocusModal');
  if (!root || !CF_STATE.open) return;
  const prevTab = root.dataset.cfTab || '';
  const prevBodyTop = document.getElementById('cfBodyScroll')?.scrollTop || 0;
  const prevExamTop = root.querySelector('.cf-exam-col')?.scrollTop || 0;
  const title = CF_STATE.title;
  const item = CF_STATE.item || { title, level: 0, xp: 0, f: 0, s: 0 };
  const rec = getConceptFocusRecord(title, true);
  const history = mineConceptHistory(title, item);
  const isStar = isStarlightMastered(item);
  const rankMeta = (typeof masteryRanks !== 'undefined' && masteryRanks[item.level || 0]) ? masteryRanks[item.level || 0] : [0, '初识', '#778ca7'];
  const season = getPeakSeasonStats(title, getCurrentPeakMonthKey(), false);
  const scoreTxt = Number(season.score || 0).toFixed(season.score % 1 ? 1 : 0);
  const inActivePeakRun = Boolean(CF_STATE.peakMatch && rec?.exam && !rec.exam.submitted);

  let bodyHtml = '';
  if (CF_STATE.tab === 'guide') bodyHtml = renderTabGuideHtml(title, item, rec, history);
  else if (CF_STATE.tab === 'exam') bodyHtml = renderTabExamHtml(title, item, rec);
  else bodyHtml = renderTabPeakHtml(title, item, rec);

  const lockExamScroll = CF_STATE.tab === 'exam' && !CF_STATE.examBusy && rec?.exam?.questions?.length;

  root.innerHTML = `<section class="cf-shell" role="dialog" aria-modal="true" aria-label="专攻知识点 ${esc(title)}">
    <header class="cf-topbar">
      <div class="cf-top-left">
        <button type="button" class="cf-back-btn" onclick="closeConceptFocus()">← 返回成就墙</button>
        <div class="cf-title-box">
          <div class="cf-title-row">
            <h2>${esc(title)}</h2>
            <span class="cf-rank-chip ${isStar ? 'star' : ''}">${esc(rankMeta[1])} · ${item.xp || 0} XP</span>
          </div>
          <div class="cf-sub-line">${esc(history.primaryDeckLabel)}</div>
        </div>
      </div>

      <nav class="cf-seg" aria-label="专攻模式切换">
        <button type="button" class="${CF_STATE.tab === 'guide' ? 'active' : ''}" ${inActivePeakRun ? 'disabled title="巅峰赛进行中已收起笔记"' : ''} onclick="switchConceptFocusTab('guide')">理解与回顾</button>
        <button type="button" class="${CF_STATE.tab === 'exam' ? 'active' : ''}" onclick="switchConceptFocusTab('exam')">专项练习${inActivePeakRun ? ' · 赛中' : ''}</button>
        <button type="button" class="peak-tab ${CF_STATE.tab === 'peak' ? 'active' : ''}" onclick="switchConceptFocusTab('peak')">🏆 巅峰赛${isStar ? ' · ' + scoreTxt : ''}</button>
      </nav>
    </header>

    <div class="cf-body ${lockExamScroll ? 'exam-split-lock' : ''}" id="cfBodyScroll">
      ${bodyHtml}
    </div>
  </section>`;

  root.dataset.cfTab = CF_STATE.tab;
  if (typeof renderKatexIn === 'function') renderKatexIn(root);
  if (prevTab === CF_STATE.tab) {
    const nb = document.getElementById('cfBodyScroll');
    if (nb) nb.scrollTop = prevBodyTop;
    const ne = root.querySelector('.cf-exam-col');
    if (ne) ne.scrollTop = prevExamTop;
  }
  if (CF_STATE.tab === 'exam' && CF_STATE.wbOpen && !CF_STATE.examBusy && rec?.exam?.questions?.length) {
    requestAnimationFrame(() => cfWbMount());
  }
}

// Unified M-Pencil Radial Function Wheel bridge for Concept Focus Embedded Whiteboard
window.DingConceptFocusInkBridge = {
  isActive() {
    const root = document.getElementById('conceptFocusModal');
    return Boolean(root && root.classList.contains('open') && CF_STATE.tab === 'exam' && !CF_STATE.examBusy);
  },
  getState() {
    const cw = window.DingColorWheel;
    const penKind = CF_STATE.wbTool === 'grade' ? 'grade' : (CF_STATE.wbTool === 'hl' ? 'hl' : 'answer');
    const slotKey = penKind === 'grade' ? 'grade_pen' : (penKind === 'hl' ? 'highlighter' : 'board');
    const defs = penKind === 'grade'
      ? ['#DC2626', '#15803D', '#EA580C', '#1D4ED8']
      : (penKind === 'hl' ? ['#FACC15', '#4ADE80', '#38BDF8', '#FB7185'] : (cw ? cw.DEFAULT_BOARD_COLORS : ['#0F172A', '#1D4ED8', '#DC2626', '#15803D']));
    const quickColors = cw ? cw.getQuickColors(slotKey, defs).slice(0, 4) : defs.slice(0, 4);
    const inPeak = Boolean(CF_STATE.peakMatch);
    return {
      surfaceLabel: '专攻草稿纸 · M-Pencil 圆盘',
      tool: CF_STATE.wbTool || 'answer',
      penKind,
      activeColor: CF_STATE.wbColor || defs[0],
      answerColor: CF_STATE.wbAnswerColor || '#0F172A',
      gradeColor: CF_STATE.wbGradeColor || '#DC2626',
      hlColor: CF_STATE.wbHlColor || '#FACC15',
      quickColors,
      canSwap: true,
      canAnswer: !inPeak,
      canGrade: true,
      canHl: true,
      canUndo: Array.isArray(CF_STATE.wbLines) && CF_STATE.wbLines.length > 0,
      answerOpen: Boolean(CF_STATE.wbShowAnswer),
      altSlot: inPeak
        ? { id: 'move', icon: '✋', label: '移动', active: CF_STATE.wbTool === 'move' }
        : { id: 'answer_toggle', icon: '📋', label: CF_STATE.wbShowAnswer ? '回草稿' : '对答案', active: Boolean(CF_STATE.wbShowAnswer) },
    };
  },
  setTool(kind) {
    if (!CF_STATE.wbOpen) CF_STATE.wbOpen = true;
    setCfWbTool(kind);
  },
  setColor(hex) {
    if (!hex) return;
    if (!CF_STATE.wbOpen) CF_STATE.wbOpen = true;
    setCfWbColor(hex);
  },
  undo() { cfWbAction('undo'); },
  swapSide() {
    if (!CF_STATE.wbOpen) CF_STATE.wbOpen = true;
    cfWbAction('swap');
  },
  toggleAnswer() {
    if (CF_STATE.peakMatch) { setCfWbTool('move'); return; }
    if (!CF_STATE.wbOpen) CF_STATE.wbOpen = true;
    CF_STATE.wbShowAnswer = !CF_STATE.wbShowAnswer;
    renderConceptFocusModal();
  },
  openPalette(anchorBtn) {
    if (!CF_STATE.wbOpen) { CF_STATE.wbOpen = true; renderConceptFocusModal(); }
    openCfWbWheel(anchorBtn);
  },
};
