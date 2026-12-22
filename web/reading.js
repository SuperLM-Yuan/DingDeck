/* DingDeck (叮卡) — Authentic CET-6 Style Post-Group Reading Comprehension Engine
 * Generates Section A (Banked Cloze 选词填空) + Section C (Careful Reading 仔细阅读)
 * Strictly weighted: 不认识 (Wrong) >> 模糊 (Fuzzy) > 秒懂 (Mastered)
 */
let activeReadingPaper = null;
let activeBlankIdx = 0;

function pickWeightedReadingWords(filtered, prog) {
  const wrong = [], fuzzy = [], ok = [];
  filtered.forEach(item => {
    if (!item || !item.w) return;
    if (prog.wrong[item.uid]) wrong.push(item);
    else if (prog.fuzzy[item.uid]) fuzzy.push(item);
    else ok.push(item);
  });
  function shuf(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  return { wrong: shuf(wrong), fuzzy: shuf(fuzzy), ok: shuf(ok) };
}

function getSentenceForWord(item) {
  if (item.ex && item.ex.trim().length > 12) return item.ex.trim();
  const w = item.w.trim();
  return `Recent studies highlight the practical importance of ${w} in modern society.`;
}

function getCnForWord(item) {
  if (item.ex_cn && item.ex_cn.trim().length > 4) return item.ex_cn.trim();
  return `近期研究强调了“${item.m}”在现代社会中的实际意义。`;
}

function blankTargetInSentence(sentence, word) {
  const base = String(word || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!base) return null;
  const stem = base.length > 4 && /[ey]$/i.test(base) ? base.slice(0, -1) : base;
  try {
    const re = new RegExp(`\\b(${base}[a-z]*|${stem}[a-z]{1,4})\\b`, "i");
    const m = sentence.match(re);
    if (!m) return null;
    return {
      matchedForm: m[1],
      before: sentence.slice(0, m.index),
      after: sentence.slice(m.index + m[0].length),
    };
  } catch (e) {
    return null;
  }
}

function buildReadingExamPaper(data, tab, filtered, prog) {
  const { wrong, fuzzy, ok } = pickWeightedReadingWords(filtered, prog);
  const allPool = [...wrong, ...fuzzy, ...ok];
  if (!allPool.length) return null;

  // Assign priority tier tag for transparent feedback
  const tierOf = (item) => prog.wrong[item.uid] ? "no" : (prog.fuzzy[item.uid] ? "mid" : "ok");

  // 1. Pick words for Section C (Careful Reading, 5 pivot questions) FIRST — prioritize 不认识!
  const secCWords = [];
  const usedUids = new Set();
  for (const item of [...wrong, ...fuzzy, ...ok]) {
    if (secCWords.length >= 5) break;
    if (item.ex && !usedUids.has(item.uid)) {
      usedUids.add(item.uid);
      secCWords.push(item);
    }
  }
  while (secCWords.length < 5 && secCWords.length < allPool.length) {
    const cand = allPool.find(x => !usedUids.has(x.uid));
    if (!cand) break;
    usedUids.add(cand.uid);
    secCWords.push(cand);
  }

  // 2. Pick words for Section A (Banked Cloze, up to 8 blanks) — prioritize remaining 不认识 > 模糊 > 秒懂
  //    If wrong/fuzzy pool is small, allow reusing top wrong words in Section A too so they get double reinforcement!
  const secAItems = [];
  const secASeen = new Set();
  const secACandidates = [
    ...wrong.filter(x => !usedUids.has(x.uid)),
    ...fuzzy.filter(x => !usedUids.has(x.uid)),
    ...wrong,
    ...fuzzy,
    ...ok.filter(x => !usedUids.has(x.uid)),
    ...ok,
  ];
  for (const item of secACandidates) {
    if (secAItems.length >= 8) break;
    if (secASeen.has(item.uid)) continue;
    const sent = getSentenceForWord(item);
    const hit = blankTargetInSentence(sent, item.w);
    if (hit) {
      secASeen.add(item.uid);
      secAItems.push({
        qnum: 26 + secAItems.length,
        item,
        tier: tierOf(item),
        sentence: sent,
        cn: getCnForWord(item),
        matchedForm: hit.matchedForm,
        before: hit.before,
        after: hit.after,
      });
    }
  }

  // Build Section A Word Bank (all blank answers + 4 distractors from fuzzy/wrong/ok -> up to 12 choices A-L)
  const bankWords = secAItems.map(b => ({ word: b.matchedForm, base: b.item.w, pos: formatPos(b.item), mean: b.item.m, uid: b.item.uid }));
  const bankFormSet = new Set(bankWords.map(x => x.word.toLowerCase()));
  const bankBaseSet = new Set(bankWords.map(x => x.base.toLowerCase()));
  for (const cand of [...fuzzy, ...wrong, ...ok]) {
    if (bankWords.length >= Math.min(12, secAItems.length + 4)) break;
    const lw = cand.w.toLowerCase();
    if (!bankFormSet.has(lw) && !bankBaseSet.has(lw)) {
      bankFormSet.add(lw);
      bankBaseSet.add(lw);
      bankWords.push({ word: cand.w, base: cand.w, pos: formatPos(cand), mean: cand.m, uid: cand.uid });
    }
  }
  for (let i = bankWords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bankWords[i], bankWords[j]] = [bankWords[j], bankWords[i]];
  }
  const LETTERS = "ABCDEFGHIJKLMNO";
  bankWords.forEach((b, idx) => { b.letter = LETTERS[idx]; });
  secAItems.forEach(b => {
    const hit = bankWords.find(bw => bw.word.toLowerCase() === b.matchedForm.toLowerCase());
    b.ansLetter = hit ? hit.letter : "A";
  });

  // Cohesive CET-6 academic paragraph connectors for Section A
  const connectorsA = [
    "", "In recent years, ", "Moreover, ", "At the same time, ",
    "", "However, observers point out a further challenge: ", "Consequently, ", "Ultimately, "
  ];
  const secAParagraphs = [[], []];
  secAItems.forEach((b, idx) => {
    const pIdx = idx < Math.ceil(secAItems.length / 2) ? 0 : 1;
    let lead = connectorsA[idx] || "";
    let beforeTxt = b.before;
    if (lead && beforeTxt && /^[A-Z][a-z]/.test(beforeTxt)) {
      beforeTxt = beforeTxt[0].toLowerCase() + beforeTxt.slice(1);
    }
    secAParagraphs[pIdx].push({ idx, qnum: b.qnum, lead, before: beforeTxt, after: b.after });
  });

  // 3. Build Section C (Careful Reading, Passage One + Questions 46 to 50)
  //    Group sentences into 3 clean CET-6 paragraphs and build comprehension questions that hinge on each pivot word!
  const secCConnectors = [
    "Contemporary scholars have closely examined how society adapts to rapid structural shifts. ",
    "In addition, empirical evidence reinforces this view from another angle: ",
    "Equally important is the practical impact observed across institutions. ",
    "Nevertheless, critics caution that overlooking key details can carry hidden costs. ",
    "Looking ahead, experts generally agree on one decisive takeaway: "
  ];

  const secCParagraphs = [];
  const secCQuestions = [];
  const distractorPool = [...wrong, ...fuzzy, ...ok];

  secCWords.forEach((item, idx) => {
    const sent = getSentenceForWord(item);
    const cn = getCnForWord(item);
    const tier = tierOf(item);
    const lead = secCConnectors[idx] || "";
    const paraNum = idx < 2 ? 1 : (idx < 4 ? 2 : 3);

    if (!secCParagraphs[paraNum - 1]) secCParagraphs[paraNum - 1] = [];
    secCParagraphs[paraNum - 1].push({ lead, sent, word: item.w, qnum: 46 + idx });

    // Build 3 high-quality distractors from other words in the group
    const others = distractorPool.filter(x => x.uid !== item.uid && x.m !== item.m);
    const picks = [];
    const seenM = new Set([item.m, cn]);
    for (let guard = 0; picks.length < 3 && guard < 180 && others.length; guard++) {
      const c = others[Math.floor(Math.random() * others.length)];
      if (idx % 2 === 0) {
        // Meaning-in-context comprehension question -> distractors use other words' exam Chinese meanings
        if (!seenM.has(c.m)) { seenM.add(c.m); picks.push({ text: `${formatPos(c)} ${c.m}`, ok: false, uid: c.uid }); }
      } else {
        // Sentence-comprehension paraphrase question -> distractors use other words' authentic sentences' Chinese meanings!
        const cCn = getCnForWord(c);
        if (!seenM.has(cCn)) { seenM.add(cCn); picks.push({ text: cCn, ok: false, uid: c.uid }); }
      }
    }

    let stem = "";
    if (idx % 2 === 0) {
      stem = `${46 + idx}. What does the word "<u>${esc(item.w)}</u>" in Paragraph ${paraNum} most likely mean in this context?`;
      picks.push({ text: `${formatPos(item)} ${item.m}`, ok: true, uid: item.uid });
    } else {
      stem = `${46 + idx}. Based on the key sentence containing "<u>${esc(item.w)}</u>" in Paragraph ${paraNum}, which statement accurately reflects the author's point?`;
      picks.push({ text: cn, ok: true, uid: item.uid });
    }
    for (let i = picks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [picks[i], picks[j]] = [picks[j], picks[i]];
    }
    const ansIdx = picks.findIndex(p => p.ok);
    secCQuestions.push({
      qnum: 46 + idx,
      paraNum,
      item,
      tier,
      stem,
      options: picks.map((p, oi) => ({ letter: ["A", "B", "C", "D"][oi], text: p.text, ok: p.ok, uid: p.uid })),
      ansLetter: ["A", "B", "C", "D"][ansIdx],
      sent,
      cn,
    });
  });

  // Compute composition counts for transparent badge display
  const testedAll = [...secAItems.map(x => x.tier), ...secCQuestions.map(x => x.tier)];
  const stats = {
    no: testedAll.filter(t => t === "no").length,
    mid: testedAll.filter(t => t === "mid").length,
    ok: testedAll.filter(t => t === "ok").length,
  };

  return {
    subjectName: data.name,
    tabTitle: tab.title,
    secAItems,
    secAParagraphs,
    bankWords,
    secCParagraphs,
    secCQuestions,
    stats,
    wrongWords: wrong.slice(0, 15).map(x => x.w),
    fuzzyWords: fuzzy.slice(0, 12).map(x => x.w),
    answersA: {},   // qnum -> letter
    answersC: {},   // qnum -> letter
    submitted: false,
  };
}

function computeSrsReadingTarget(prog, todayItems, data) {
  const deckSize = (data && data.vocab) ? data.vocab.length : 0;
  const cur = prog.plan ? prog.plan.lastActiveDay : 1;
  const today = (prog.plan && prog.plan.days && prog.plan.days[cur]) || { newTarget: 0, revTarget: 0, newIds: [], revIds: [] };
  const srsMap = prog.srs || {};

  // Build telemetry sample: prefer today's studied words; if < 6 words today, blend in recent SRS history
  let sampleUids = todayItems.map(x => x.uid);
  let fromHistory = false;
  if (sampleUids.length < 6) {
    const histUids = Object.keys(srsMap).filter(uid => !sampleUids.includes(uid));
    if (histUids.length) {
      histUids.sort((a, b) => (srsMap[b]?.lastSeenDay || 0) - (srsMap[a]?.lastSeenDay || 0));
      sampleUids = [...sampleUids, ...histUids.slice(0, 30 - sampleUids.length)];
      fromHistory = true;
    }
  }

  let wrongCnt = 0, fuzzyCnt = 0, lowStageCnt = 0;
  for (const uid of sampleUids) {
    if (prog.wrong && prog.wrong[uid]) wrongCnt++;
    else if (prog.fuzzy && prog.fuzzy[uid]) fuzzyCnt++;
    const st = srsMap[uid] ? Number(srsMap[uid].stage || 0) : 0;
    if (st <= 1) lowStageCnt++;
  }
  const n = sampleUids.length;
  const weakRatio = n ? (wrongCnt * 1.45 + fuzzyCnt * 0.85) / n : 0.25;
  const lowRatio = n ? lowStageCnt / n : 0.6;
  const rawDaily = prog.schedule && prog.schedule.enrolled
    ? (today.newTarget || 0) + (today.revTarget || 0)
    : (prog.schedule?.daily || (today.newIds?.length || 0) + (today.revIds?.length || 0) || 30);
  const dailyGoal = Math.max(12, Math.min(200, rawDaily || 30));

  let target, reason, badge;
  if (n >= 4 && weakRatio >= 0.45) {
    target = 12;
    badge = '高频抢救窗口';
    reason = `记忆曲线监测：生词/错词占比偏高（${wrongCnt} 错 · ${fuzzyCnt} 模糊），建议每 12 词趁热做语境阅读防遗忘`;
  } else if (n >= 4 && (weakRatio >= 0.26 || lowRatio >= 0.72)) {
    target = 16;
    badge = '新词巩固窗口';
    reason = `记忆曲线监测：初学低阶词（Lv.0–1）与模糊词较多，推荐 16 词触发阅读回捞，短时转化长时记忆`;
  } else if (n === 0 || weakRatio >= 0.14 || lowRatio >= 0.45) {
    target = 20;
    badge = '艾宾浩斯平衡窗口';
    reason = n === 0
      ? '记忆曲线初始推荐：先刷 20 词进入黄金语境检验区（随答题熟练度动态浮动）'
      : '记忆曲线稳态区间：20 词搭配语境阅读，兼顾刷词心流与高留存率';
  } else {
    target = Math.min(30, Math.max(24, Math.round(dailyGoal * 0.15)));
    badge = '高熟度扩容窗口';
    reason = `当前熟词率高、记忆曲线稳健，自动扩容至 ${target} 词以生成更高密度语境阅读卷`;
  }

  const maxAllowed = deckSize ? Math.min(deckSize, Math.max(12, dailyGoal)) : target;
  target = deckSize < 6 ? Math.max(1, deckSize) : Math.max(6, Math.min(target, maxAllowed));
  return { target, reason, badge, wrongCnt, fuzzyCnt, lowStageCnt, sampleSize: n, fromHistory };
}

function getHistoricalStudiedWords(data, prog, excludeUids) {
  const map = getVocabMapByUid(data);
  const srsMap = prog.srs || {};
  const seenSet = new Set(excludeUids || []);
  const candUids = new Set();

  for (const uid of Object.keys(prog.wrong || {})) if (prog.wrong[uid]) candUids.add(uid);
  for (const uid of Object.keys(prog.fuzzy || {})) if (prog.fuzzy[uid]) candUids.add(uid);
  for (const uid of Object.keys(srsMap)) candUids.add(uid);
  for (const e of Object.values(prog.journal || {})) if (e && !e.deleted && e.uid) candUids.add(e.uid);
  for (const uid of Object.keys(prog.done || {})) if (prog.done[uid]) candUids.add(uid);

  const list = [];
  for (const uid of candUids) {
    if (seenSet.has(uid) || !map.has(uid)) continue;
    const srs = srsMap[uid];
    const isWrong = !!(prog.wrong && prog.wrong[uid]);
    const isFuzzy = !!(prog.fuzzy && prog.fuzzy[uid]);
    const tier = isWrong ? 0 : (isFuzzy ? 1 : 2);
    const stage = srs ? Number(srs.stage || 0) : 1;
    const dueDay = srs && Number.isFinite(srs.dueDay) ? srs.dueDay : 9999;
    list.push({ item: { ...map.get(uid), uid }, tier, stage, dueDay, jitter: Math.random() * 0.35 });
  }
  // Prioritize: wrong > fuzzy > lowest SRS stage > earliest dueDay (most urgent memory-curve review)
  list.sort((a, b) => (a.tier - b.tier) || (a.stage - b.stage) || (a.dueDay - b.dueDay) || (a.jitter - b.jitter));
  return list.map(x => x.item);
}

function buildInstantReadingPool(data, prog, todayItems, minCount) {
  const desired = Math.min(data.vocab.length, Math.max(minCount || 12, 12));
  const selected = todayItems.slice();
  const used = new Set(selected.map(x => x.uid));

  let historySupCount = 0;
  if (selected.length < desired) {
    const hist = getHistoricalStudiedWords(data, prog, used);
    for (const item of hist) {
      if (selected.length >= desired) break;
      used.add(item.uid);
      selected.push(item);
      historySupCount++;
    }
  }

  let deckSupCount = 0;
  if (selected.length < desired) {
    for (const v of data.vocab) {
      if (selected.length >= desired) break;
      const uid = 'v_' + v.r;
      if (used.has(uid)) continue;
      used.add(uid);
      selected.push({ ...v, uid });
      deckSupCount++;
    }
  }

  return {
    items: selected,
    todayCount: todayItems.length,
    historySupCount,
    deckSupCount,
    desired,
  };
}

function readingPool() {
  const sid = state.subject, data = DATA_CACHE[sid], prog = state.vocabProg[sid];
  const { tab, filtered } = getVocabFiltered(data);
  const free = !prog.schedule.enrolled || prog.schedule.mode === 'free';
  const cur = prog.plan.lastActiveDay;
  const ids = free ? Object.values(prog.journal || {}).filter(e => e.day === cur && !e.deleted).map(e => e.uid)
    : tab.dayNum ? [...tab.newIds, ...tab.revIds] : filtered.map(x => x.uid);
  const map = getVocabMapByUid(data);
  const items = [...new Set(ids)].filter(id => map.has(id)).map(uid => ({ ...map.get(uid), uid }));
  const key = free ? 'free/' + getTodayDateStr() : 'strict/' + tab.id;
  const srsRec = free ? computeSrsReadingTarget(prog, items, data) : {
    target: 1,
    badge: '严格分组模式',
    reason: '按当前分组全部词汇智能加权出题（错词与模糊词优先）。',
  };
  const threshold = free ? srsRec.target : 1;
  const historyAvail = getHistoricalStudiedWords(data, prog, items.map(x => x.uid)).length;
  return { data, prog, key, items, threshold, free, srsRec, historyAvail, title: free ? '今日所学' : tab.title };
}

function readingEntryHtml() {
  const { data, items, threshold, free, srsRec, historyAvail } = readingPool();
  const missing = Math.max(0, threshold - items.length);
  const desired = Math.min(data.vocab.length, Math.max(12, threshold));
  if (!free && !items.length) {
    return `<div class="done-box"><h2>这组没有可出题的词</h2><p>切换到有词的 Day 即可生成阅读卷，或直接用往期已学词汇抽卷。</p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px">
        <button class="primary-btn" style="margin:0" onclick="startGroupReadingExam(true, true)">⚡ 直接生成阅读卷</button>
      </div></div>`;
  }
  const pct = threshold ? Math.min(100, Math.round(items.length * 100 / threshold)) : 100;
  let directTip = '';
  if (missing > 0) {
    if (items.length > 0 && historyAvail > 0) {
      const needMore = Math.max(0, desired - items.length);
      const fromHist = Math.min(historyAvail, needMore);
      const fromDeck = Math.max(0, needMore - fromHist);
      directTip = `直出说明：将收录今日已学 ${items.length} 词 + 往期易忘词补齐 ${fromHist} 词${fromDeck ? ` + 高频词 ${fromDeck} 词` : ''}。`;
    } else if (items.length === 0 && historyAvail > 0) {
      const fromHist = Math.min(historyAvail, desired);
      const fromDeck = Math.max(0, desired - fromHist);
      directTip = `今日尚未开刷：直接生成将优先抽取以往刷过的 ${fromHist} 个错词/待复习词${fromDeck ? `（不足补 ${fromDeck} 个高频词）` : ''}。`;
    } else {
      directTip = `当前已刷历史词较少：直接生成将从本词库高频词自动补齐至 ${desired} 词，立即开练！`;
    }
  }
  return `<div class="done-box reading-entry-box">
    <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:var(--primary-soft);color:var(--primary);font-size:12px;font-weight:700;margin-bottom:8px">
      🧠 记忆曲线自适应 · ${esc(srsRec.badge)}（推荐 ${threshold} 词）
    </div>
    <h2 style="margin:4px 0 8px">${missing > 0 ? `再学 ${missing} 个词达最佳记忆窗口` : '今日阅读卷已达最佳记忆窗口'}</h2>
    <p style="margin:0 0 10px;line-height:1.55">${esc(srsRec.reason)}</p>
    <div style="max-width:340px;margin:0 auto 10px;text-align:left">
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-bottom:4px">
        <span>今日已学 <b style="color:var(--text)">${items.length}</b> / ${threshold} 词</span>
        <span>往期可补 <b>${historyAvail}</b> 词</span>
      </div>
      <div style="height:8px;border-radius:999px;background:var(--border);overflow:hidden">
        <div style="height:100%;width:${pct}%;background:var(--primary);border-radius:999px;transition:width .35s"></div>
      </div>
    </div>
    ${directTip ? `<p style="font-size:12px;color:var(--muted);margin:6px auto 12px;max-width:360px;line-height:1.5">${esc(directTip)}</p>` : ''}
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:10px">
      ${missing > 0
        ? `<button class="primary-btn" style="margin:0" onclick="startGroupReadingExam(true, true)">⚡ 直接生成阅读卷</button>
           <button class="pill-btn" style="padding:10px 16px" onclick="state.vocabUI[state.subject].mode='card';saveState();renderCurrentSubject()">继续刷词</button>`
        : `<button class="primary-btn" style="margin:0" onclick="startGroupReadingExam(false, false)">进入阅读卷</button>
           <button class="pill-btn" style="padding:10px 16px" onclick="startGroupReadingExam(true, true)">⚡ 直接重新组卷</button>`}
    </div>
  </div>`;
}

function saveReadingAnswer(uid) {
  const paper = activeReadingPaper;
  paper.started = true;
  paper.updatedAt = Date.now();
  if (uid) {
    const xp = state.vocabProg[state.subject].exposure[paper.id];
    xp.filled[uid] = (xp.filled[uid] || 0) + 1;
    xp.updatedAt = Date.now();
  }
  saveState();
}

// Count literal occurrences in displayed English text. Ignore hidden cloze
// answers and render passes. Each new version owns one immutable exposure id.
function countReadingText(data, xp, text) {
  const counts = new Map();
  for (const token of text.toLowerCase().match(/[a-z]+(?:['-][a-z]+)*/g) || []) {
    counts.set(token, (counts.get(token) || 0) + 1);
  }
  for (const item of data.vocab) {
    const word = item.w.toLowerCase().trim(), id = 'v_' + item.r;
    const count = word.includes(' ') ? text.toLowerCase().split(word).length - 1 : counts.get(word);
    if (count) xp.seen[id] = (xp.seen[id] || 0) + count;
  }
  xp.updatedAt = Date.now();
}

function startGroupReadingExam(forceNew, allowSupplement) {
  if (!isVocabSubject()) return;
  const { data, prog, key, items, threshold, srsRec, title } = readingPool();
  const ui = state.vocabUI[state.subject];
  ui.mode = 'reading';
  dayDrawerOpen = false;
  if (!prog.papers) prog.papers = {};
  if (!prog.exposure) prog.exposure = {};
  let paper = prog.papers[key];
  const canResume = !forceNew && paper && (paper.started || paper.sourceMeta?.direct);
  const directMode = !!allowSupplement;

  if (!directMode && !canResume && (!items.length || items.length < threshold)) {
    activeReadingPaper = null;
    renderCurrentSubject();
    return;
  }

  let effectiveItems = items;
  let sourceMeta = null;
  if (directMode && items.length < Math.max(12, threshold)) {
    const built = buildInstantReadingPool(data, prog, items, Math.max(12, threshold));
    effectiveItems = built.items;
    sourceMeta = {
      direct: true,
      todayCount: built.todayCount,
      historySupCount: built.historySupCount,
      deckSupCount: built.deckSupCount,
      srsTarget: threshold,
      srsBadge: srsRec.badge,
    };
  } else if (directMode) {
    sourceMeta = {
      direct: true,
      todayCount: items.length,
      historySupCount: 0,
      deckSupCount: 0,
      srsTarget: threshold,
      srsBadge: srsRec.badge,
    };
  }

  if (!effectiveItems.length && !canResume) {
    activeReadingPaper = null;
    renderCurrentSubject();
    return;
  }

  const covered = new Set(paper?.covered || []);
  const fresh = items.filter(x => !covered.has(x.uid));
  const rebuild = !paper || forceNew || (!paper.started && !paper.sourceMeta?.direct && fresh.length);
  if (rebuild) {
    const paperTitle = sourceMeta && (sourceMeta.historySupCount > 0 || sourceMeta.deckSupCount > 0)
      ? `${title}·智能补齐卷`
      : title;
    paper = buildReadingExamPaper(data, { title: paperTitle }, effectiveItems, prog);
    if (!paper) {
      activeReadingPaper = null;
      renderCurrentSubject();
      return;
    }
    paper.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    paper.covered = [];
    paper.extra = [];
    paper.sourceMeta = sourceMeta || {
      direct: false,
      todayCount: effectiveItems.length,
      historySupCount: 0,
      deckSupCount: 0,
      srsTarget: threshold,
      srsBadge: srsRec.badge,
    };
    prog.papers[key] = paper;
    const xp = prog.exposure[paper.id] = { seen: {}, filled: {} };
    const text = [
      ...paper.secAParagraphs.flat().map(x => x.lead + x.before + ' ' + x.after),
      ...paper.secCParagraphs.flat().map(x => x.lead + x.sent),
      ...paper.secCQuestions.map(q => q.stem.replace(/<[^>]+>/g, '')),
    ].join(' ');
    countReadingText(data, xp, text);
  }
  const poolForExtra = rebuild ? effectiveItems : fresh;
  if (rebuild || fresh.length) {
    // Compact supplemental questions reference the source deck by uid.
    // Once started, all previously numbered questions stay in place.
    const used = new Set([...paper.secAItems, ...paper.secCQuestions].map(q => q.item.uid));
    const added = poolForExtra.filter(x => !used.has(x.uid));
    const distractorBase = effectiveItems.length >= 4
      ? effectiveItems
      : (items.length >= 4 ? items : data.vocab.slice(0, 24).map(v => ({ ...v, uid: 'v_' + v.r })));
    for (const item of added) {
      const choices = [item.uid];
      const meanings = new Set([item.m]);
      const offset = Math.floor(Math.random() * Math.max(1, distractorBase.length));
      for (let i = 0; i < distractorBase.length && choices.length < 4; i++) {
        const other = distractorBase[(i + offset) % distractorBase.length];
        if (!meanings.has(other.m)) { meanings.add(other.m); choices.push(other.uid); }
      }
      const index = Math.floor(Math.random() * choices.length);
      [choices[0], choices[index]] = [choices[index], choices[0]];
      paper.extra.push({ uid: item.uid, choices, qnum: 51 + paper.extra.length });
    }
    if (added.length) countReadingText(data, prog.exposure[paper.id], added.map(x => x.w).join(' '));
    paper.covered.push(...poolForExtra.map(x => x.uid));
    paper.updatedAt = Date.now();
    if (added.length && !rebuild) paper.submitted = false;
  }
  activeReadingPaper = paper;
  activeBlankIdx = 0;
  saveState();
  renderCurrentSubject();
}

function extraReadingHtml(paper) {
  if (!paper.extra.length) return '';
  const map = getVocabMapByUid(DATA_CACHE[state.subject]);
  return '<div class="cet-sec-title">Section D &nbsp; 词义加练 · ' + paper.extra.length + ' 题</div>' +
    paper.extra.map(q => {
      const item = map.get(q.uid);
      if (!item) return '';
      return `<div class="cet-q-block"><div class="cet-q-stem">${q.qnum}. 选择 <b>${esc(item.w)}</b> 的词义</div>
        ${q.choices.map((uid,i) => {
          const picked = paper.answersC[q.qnum] === uid;
          const cls = paper.submitted ? uid === q.uid ? 'ok' : picked ? 'bad' : '' : picked ? 'sel' : '';
          return `<button class="cet-opt ${cls}" onclick="pickExtraReading(${q.qnum},${i})">${'ABCD'[i]}. ${esc(map.get(uid)?.m)}</button>`;
        }).join('')}</div>`;
    }).join('');
}

function pickExtraReading(num, index) {
  if (!activeReadingPaper || activeReadingPaper.submitted) return;
  const q = activeReadingPaper.extra.find(x => x.qnum === num);
  const uid = q.choices[index];
  if (activeReadingPaper.answersC[num] === uid) return;
  activeReadingPaper.answersC[num] = uid;
  saveReadingAnswer(uid);
  renderCurrentSubject();
}


function selectReadingBlank(idx) {
  if (!activeReadingPaper || activeReadingPaper.submitted) return;
  const b = activeReadingPaper.secAItems[idx];
  if (!b) return;
  // Tapping an already-filled active blank clears it; otherwise activates it
  if (activeBlankIdx === idx && activeReadingPaper.answersA[b.qnum]) {
    delete activeReadingPaper.answersA[b.qnum];
    saveReadingAnswer();
    playSfx("flip");
  } else {
    activeBlankIdx = idx;
    playSfx("flip");
  }
  renderCurrentSubject();
}

function pickBankWord(letter) {
  if (!activeReadingPaper || activeReadingPaper.submitted) return;
  const items = activeReadingPaper.secAItems;
  if (!items.length) return;
  if (activeBlankIdx < 0 || activeBlankIdx >= items.length) activeBlankIdx = 0;
  const target = items[activeBlankIdx];
  if (activeReadingPaper.answersA[target.qnum] === letter) return;
  // If this letter was used in another blank, move it cleanly
  for (const k of Object.keys(activeReadingPaper.answersA)) {
    if (activeReadingPaper.answersA[k] === letter) delete activeReadingPaper.answersA[k];
  }
  activeReadingPaper.answersA[target.qnum] = letter;
  saveReadingAnswer(activeReadingPaper.bankWords.find(w => w.letter === letter)?.uid);
  playSfx("flip");
  haptic(10);
  // Auto-advance cursor to next unfilled blank
  const nextEmpty = items.findIndex((it, i) => i > activeBlankIdx && !activeReadingPaper.answersA[it.qnum]);
  if (nextEmpty >= 0) activeBlankIdx = nextEmpty;
  else {
    const anyEmpty = items.findIndex(it => !activeReadingPaper.answersA[it.qnum]);
    if (anyEmpty >= 0) activeBlankIdx = anyEmpty;
  }
  renderCurrentSubject();
}

function pickReadingChoice(qnum, letter) {
  if (!activeReadingPaper || activeReadingPaper.submitted) return;
  if (activeReadingPaper.answersC[qnum] === letter) return;
  const q = activeReadingPaper.secCQuestions.find(q => q.qnum === qnum);
  activeReadingPaper.answersC[qnum] = letter;
  saveReadingAnswer(q?.options.find(o => o.letter === letter)?.uid);
  playSfx("flip");
  haptic(10);
  renderCurrentSubject();
}

function submitReadingExam() {
  if (!activeReadingPaper || activeReadingPaper.submitted) return;
  activeReadingPaper.submitted = true;
  activeReadingPaper.started = true;
  activeReadingPaper.updatedAt = Date.now();
  const prog = state.vocabProg[state.subject];
  let right = 0, total = activeReadingPaper.secAItems.length + activeReadingPaper.secCQuestions.length + activeReadingPaper.extra.length;
  activeReadingPaper.secAItems.forEach(b => {
    if (activeReadingPaper.answersA[b.qnum] === b.ansLetter) right++;
    else prog.wrong[b.item.uid] = 1;
  });
  activeReadingPaper.secCQuestions.forEach(q => {
    if (activeReadingPaper.answersC[q.qnum] === q.ansLetter) right++;
    else prog.wrong[q.item.uid] = 1;
  });
  for (const q of activeReadingPaper.extra) {
    if (activeReadingPaper.answersC[q.qnum] === q.uid) right++;
    else prog.wrong[q.uid] = 1;
  }
  activeReadingPaper.score = { right, total, pct: total ? Math.round(right * 100 / total) : 0 };
  playSfx(activeReadingPaper.score.pct >= 70 ? "ok" : "mid");
  haptic(25);
  saveState();
  renderCurrentSubject();
  const sc = document.querySelector(".stage-scroll");
  if (sc) sc.scrollTo({ top: 0, behavior: "smooth" });
}

function copyAiReadingPrompt() {
  if (!activeReadingPaper) return;
  const noList = activeReadingPaper.wrongWords.join(", ") || "（暂无）";
  const midList = activeReadingPaper.fuzzyWords.join(", ") || "（暂无）";
  const prompt = `请你仿照大学英语六级（CET-6）真题 Part III Reading Comprehension 的出题风格，为我创作一套包含「Section A 选词填空（8空+12词库）」和「Section C 仔细阅读（1篇短文+5道四选一选择题）」的英语阅读巩固卷：\n1. 重点考察以下【不认识单词】（务必放在决定句意与解题的关键理解点，不认识就无法做对题目）：${noList}\n2. 次重点融入以下【模糊单词】：${midList}\n3. 文末附标准答案、中文逐段译文与重点词汇语境精析。`;
  if (ANDROID_MODE && typeof window.AndroidBridge.copyText === "function") {
    window.AndroidBridge.copyText(prompt);
    showKeyToast("已复制 AI 定制阅读指令！", "ok");
    return;
  }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(prompt).then(() => showKeyToast("已复制 AI 定制阅读指令！", "ok"));
  } else {
    alert(prompt);
  }
}

function renderReadingExamHtml(paper) {
  if (!paper) {
    return `<div class="done-box"><h2>词量不足，暂无法生成阅读卷</h2><p>请先背诵或切换到包含至少 6 个单词的词表分组。</p></div>`;
  }
  const usedLetters = new Set(Object.values(paper.answersA));
  const sub = paper.submitted;

  const scoreHtml = sub ? `
    <div class="cet-score-banner">
      <div class="cet-score-big">${paper.score.right} / ${paper.score.total}（${paper.score.pct}%）</div>
      <div style="font-size:12.5px;color:var(--muted);margin:4px 0 10px">
        本卷做错的词汇已自动加入「错词本」以便回炉强化！
      </div>
      <button class="primary-btn" onclick="startGroupReadingExam(true, true)">再出一套新阅读卷</button>
      <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="state.vocabUI[state.subject].mode='card';saveState();renderCurrentSubject()">返回刷卡</button>
    </div>` : "";

  const secAParaHtml = paper.secAParagraphs.map(para => {
    if (!para.length) return "";
    const body = para.map(seg => {
      const b = paper.secAItems[seg.idx];
      const picked = paper.answersA[b.qnum];
      let cls = "cet-blank";
      let label = `___${b.qnum}___`;
      if (sub) {
        const isOk = picked === b.ansLetter;
        cls += isOk ? " ok" : " bad";
        label = isOk ? `${b.qnum}. ${b.ansLetter}) ${b.matchedForm}` : `${b.qnum}. ${picked || "空"} → ${b.ansLetter}) ${b.matchedForm}`;
      } else if (picked) {
        const bw = paper.bankWords.find(x => x.letter === picked);
        cls += (activeBlankIdx === seg.idx ? " active" : " filled");
        label = `${b.qnum}. ${picked}) ${bw ? bw.word : ""}`;
      } else if (activeBlankIdx === seg.idx) {
        cls += " active";
      }
      return `${esc(seg.lead)}${esc(seg.before)}<span class="${cls}" onclick="selectReadingBlank(${seg.idx})">${esc(label)}</span>${esc(seg.after)}`;
    }).join(" ");
    return `<p>${body}</p>`;
  }).join("");

  const bankHtml = `
    <div class="cet-bank">
      ${paper.bankWords.map(bw => `
        <div class="cet-bank-item ${!sub && usedLetters.has(bw.letter) ? 'used' : ''}" onclick="pickBankWord('${bw.letter}')">
          <b>${bw.letter})</b>${esc(bw.word)}
        </div>`).join("")}
    </div>`;

  const secAExpHtml = sub ? `
    <div class="cet-exp" style="margin-bottom:14px">
      <b>Section A 逐空词义精析：</b><br>
      ${paper.secAItems.map(b => {
        const ok = paper.answersA[b.qnum] === b.ansLetter;
        const tTag = b.tier === "no" ? "【不认识重点】" : (b.tier === "mid" ? "【模糊巩固】" : "【已掌握】");
        return `<div style="margin-top:5px"><b>${b.qnum}. ${b.ansLetter}) ${esc(b.matchedForm)}</b> ${ok ? "✅" : "❌"} <span style="color:var(--primary)">${tTag}</span> ${esc(formatPos(b.item))} ${esc(b.item.m)}<br><span style="color:var(--muted)">译：${esc(b.cn)}</span></div>`;
      }).join("")}
    </div>` : "";

  const secCParaHtml = paper.secCParagraphs.map((para, pi) => {
    if (!para || !para.length) return "";
    const text = para.map(seg => {
      const hi = highlightWordInEx(seg.sent, seg.word).replace(/<b>(.*?)<\/b>/, '<span class="cet-pivot">$1</span>');
      return `${esc(seg.lead)}${hi}`;
    }).join(" ");
    return `<p><b>[P${pi + 1}]</b> ${text}</p>`;
  }).join("");

  const secCQHtml = paper.secCQuestions.map(q => {
    const picked = paper.answersC[q.qnum];
    const tierBadge = q.tier === "no" ? `<span class="badge wrong" style="margin-left:6px">重点·不认识词</span>`
                    : (q.tier === "mid" ? `<span class="badge rev" style="margin-left:6px">强化·模糊词</span>` : "");
    return `
      <div class="cet-q-block">
        <div class="cet-q-stem">${esc(q.stem.replace(/<\/?u>/g, ''))}${tierBadge}</div>
        ${q.options.map(o => {
          let cls = "cet-opt";
          if (sub) {
            if (o.ok) cls += " ok";
            else if (picked === o.letter && !o.ok) cls += " bad";
          } else if (picked === o.letter) cls += " sel";
          return `<button class="${cls}" onclick="pickReadingChoice(${q.qnum}, '${o.letter}')"><b>${o.letter})</b> ${esc(o.text)}</button>`;
        }).join("")}
        ${sub ? `<div class="cet-exp">
          <b>标准答案：${q.ansLetter}</b>（关键理解词：<b>${esc(q.item.w)}</b> ${esc(formatPos(q.item))} ${esc(q.item.m)}）<br>
          <span style="color:var(--muted)">原句译文：${esc(q.cn)}</span>
        </div>` : ""}
      </div>`;
  }).join("");

  const sm = paper.sourceMeta;
  const sourceBadgeHtml = sm && (sm.historySupCount > 0 || sm.deckSupCount > 0)
    ? `<span class="badge" style="background:var(--primary-soft);color:var(--primary)">⚡ 今日 ${sm.todayCount} 词${sm.historySupCount ? ` + 往期回捞 ${sm.historySupCount} 词` : ''}${sm.deckSupCount ? ` + 高频补齐 ${sm.deckSupCount} 词` : ''}</span>`
    : (sm && sm.srsBadge ? `<span class="badge" style="background:var(--primary-soft);color:var(--primary)">🧠 ${esc(sm.srsBadge)}</span>` : '');

  return `
    <div class="cet-paper">
      <div class="cet-hdr">
        <div class="cet-part">Part III &nbsp; Reading Comprehension</div>
        <div class="cet-sub">${esc(paper.subjectName)} · ${esc(paper.tabTitle)} 专属巩固阅读卷（仿 CET-6 真题体例）</div>
        <div class="cet-weight-bar">
          ${sourceBadgeHtml}
          <span class="badge wrong">不认识重点 ${paper.stats.no} 处</span>
          <span class="badge rev">模糊强化 ${paper.stats.mid} 处</span>
          <span class="badge new">已掌握串联 ${paper.stats.ok} 处</span>
          <button class="pill-btn" style="padding:2px 9px;font-size:11px" onclick="copyAiReadingPrompt()">📋 复制 AI 定制阅读指令</button>
        </div>
      </div>

      ${scoreHtml}

      ${paper.secAItems.length ? `<div class="cet-sec-title">Section A &nbsp; Banked Cloze（选词填空 · 第 26–${25 + paper.secAItems.length} 题）</div>
      <div class="cet-dir">
        <b>Directions:</b> In this section, there is a passage with ${paper.secAItems.length} blanks. Select one word for each blank from the word bank below. Click any blank, then tap a choice letter (A–${paper.bankWords[paper.bankWords.length - 1]?.letter || "L"}) to fill it in.
      </div>
      <div class="cet-passage">${secAParaHtml}</div>
      ${bankHtml}
      ${secAExpHtml}` : ''}

      <div class="cet-sec-title">Section C &nbsp; Careful Reading（仔细阅读 · 第 46–${45 + paper.secCQuestions.length} 题）</div>
      <div class="cet-dir">
        <b>Directions:</b> Questions 46 to ${45 + paper.secCQuestions.length} are based on the following passage. Pay close attention to the highlighted pivot words — understanding them is the key to choosing the correct answer.
      </div>
      <div class="cet-passage">${secCParaHtml}</div>
      ${secCQHtml}
      ${extraReadingHtml(paper)}

      ${!sub ? `
        <div style="display:flex;gap:9px;margin-top:14px">
          <button class="primary-btn" style="flex:1;padding:12px;margin:0;font-size:15px" onclick="submitReadingExam()">交卷并查看逐题精析</button>
          ${paper.started ? '' : '<button class="pill-btn" onclick="startGroupReadingExam(true, true)">⚡ 换一套题</button>'}
        </div>` : `
        <div style="text-align:center;margin-top:12px">
          <button class="primary-btn" onclick="startGroupReadingExam(true, true)">再出一套新阅读卷</button>
          <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="state.vocabUI[state.subject].mode='card';saveState();renderCurrentSubject()">返回刷词</button>
        </div>`}
    </div>`;
}
