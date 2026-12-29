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

  // Assign priority tier tag strictly based on real study history (never call unstudied words "mastered"!)
  const isMastered = (uid) => Boolean(prog.done?.[uid] || prog.srs?.[uid]?.firstDay);
  const tierOf = (item) => prog.wrong?.[item.uid] ? "no" : (prog.fuzzy?.[item.uid] ? "mid" : (isMastered(item.uid) ? "ok" : "fresh"));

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
    secCParagraphs[paraNum - 1].push({ lead, sent, cn, word: item.w, qnum: 46 + idx });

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
    fresh: testedAll.filter(t => t === "fresh").length,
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

function countCompletedStudyDays(prog) {
  if (!prog) return 0;
  const doneDates = new Set();
  const days = prog.plan?.days || {};
  for (const rec of Object.values(days)) {
    if (!rec) continue;
    const nDone = Object.keys(rec.newDone || {}).length;
    const rDone = Object.keys(rec.revDone || {}).length;
    const totalDone = nDone + rDone;
    const target = (Number(rec.newTarget) || 0) + (Number(rec.revTarget) || 0);
    if (rec.tracking && target > 0) {
      if (totalDone >= target) doneDates.add(rec.date || ('day_' + rec.dayNum));
    } else if (totalDone >= 12) {
      doneDates.add(rec.date || ('day_' + rec.dayNum));
    }
  }
  const byDate = {};
  for (const e of Object.values(prog.journal || {})) {
    if (!e || e.deleted || !e.date) continue;
    if (!byDate[e.date]) byDate[e.date] = new Set();
    if (e.uid) byDate[e.date].add(e.uid);
  }
  for (const [dt, set] of Object.entries(byDate)) {
    if (set.size >= 12) doneDates.add(dt);
  }
  return doneDates.size;
}

function getWritingMilestoneStatus(prog) {
  const completedDays = countCompletedStudyDays(prog);
  const milestone = Math.floor(completedDays / 5);
  const lastDone = Number(prog?.lastWritingMilestone || 0);
  const unlocked = milestone >= 1 && milestone > lastDone;
  const nextAt = (Math.max(milestone, lastDone) + 1) * 5;
  return { completedDays, milestone, unlocked, nextAt };
}

function buildStructuredAiReadingPayload(data, prog, todayItems, threshold) {
  const map = getVocabMapByUid(data);
  const srsMap = prog.srs || {};
  const fmt = (item) => ({ w: item.w, pos: formatPos(item), m: item.m, uid: item.uid });

  // 1. Chronic / hardest words (prog.wrong, sorted by lowest SRS stage / earliest seen)
  const hardUids = Object.keys(prog.wrong || {}).filter(uid => prog.wrong[uid] && map.has(uid));
  hardUids.sort((a, b) => ((srsMap[a]?.stage || 0) - (srsMap[b]?.stage || 0)) || ((srsMap[a]?.firstDay || 999) - (srsMap[b]?.firstDay || 999)));
  const chronicHard = hardUids.slice(0, 10).map(uid => fmt({ ...map.get(uid), uid }));
  const used = new Set(chronicHard.map(x => x.uid));

  // 2. Fuzzy words (prog.fuzzy)
  const fuzzyUids = Object.keys(prog.fuzzy || {}).filter(uid => prog.fuzzy[uid] && !used.has(uid) && map.has(uid));
  const fuzzyWords = fuzzyUids.slice(0, 10).map(uid => { used.add(uid); return fmt({ ...map.get(uid), uid }); });

  // 3. Today's studied words
  const todayWords = [];
  for (const it of (todayItems || [])) {
    if (todayWords.length >= 16) break;
    if (!used.has(it.uid)) { used.add(it.uid); todayWords.push(fmt(it)); }
  }

  // 4. Historical due / review words
  const reviewDue = [];
  const hist = getHistoricalStudiedWords(data, prog, [...used]);
  for (const it of hist) {
    if (reviewDue.length >= 12) break;
    if (!prog.mastered?.[it.uid]) { used.add(it.uid); reviewDue.push(fmt(it)); }
  }

  // 5. Mastered words (for natural non-tested prose & transitions!)
  const masteredWords = [];
  for (const uid of Object.keys(prog.mastered || {})) {
    if (masteredWords.length >= 24) break;
    if (!prog.mastered[uid] || prog.wrong?.[uid] || prog.fuzzy?.[uid] || !map.has(uid)) continue;
    masteredWords.push(fmt({ ...map.get(uid), uid }));
  }

  // 6. Upcoming / unstudied preview words from deck
  const upcomingWords = [];
  for (const v of (data.vocab || [])) {
    if (upcomingWords.length >= 12) break;
    const uid = 'v_' + v.r;
    if (used.has(uid) || prog.mastered?.[uid] || srsMap[uid]?.firstDay) continue;
    used.add(uid);
    upcomingWords.push(fmt({ ...v, uid }));
  }

  return {
    chronicHard,
    fuzzyWords,
    todayWords,
    reviewDue,
    masteredWords,
    upcomingWords,
    todayCount: (todayItems || []).length,
    threshold,
  };
}

function readingEntryHtml() {
  const { prog, items, threshold, srsRec, historyAvail } = readingPool();
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel;
  const pct = threshold ? Math.min(100, Math.round(items.length * 100 / threshold)) : 100;
  const wm = getWritingMilestoneStatus(prog);

  if (!hasAi) {
    return `<div class="reading-gate-wrap">
      <div class="lp-gate-card">
        <div class="lp-gate-ico">📖</div>
        <h3>AI 专属原创阅读卷</h3>
        <p>绑定个人 AI Key 后，系统会在你每天刷满记忆窗口时自动于后台静默编排一套仿真原创卷（选词填空 + 文段匹配 + 仔细阅读 + 短/长句翻译，每满 5 个达标日解锁实战写作），并支持手写答案自动批改。</p>
        <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin:-4px 0 18px">
          <span class="badge" style="background:var(--primary-soft);color:var(--primary)">✨ 刷满自动后台出卷</span>
          <span class="badge" style="background:var(--primary-soft);color:var(--primary)">🌐 任意长句语境精译</span>
          <span class="badge" style="background:var(--primary-soft);color:var(--primary)">✍️ 手写答案自动批改</span>
        </div>
        <div class="lp-gate-actions">
          <button type="button" class="primary-btn" style="margin:0;padding:11px 22px" onclick="openAISetup()">🔑 前往绑定 AI Key</button>
          <button type="button" class="rs-demo-try-btn" onclick="openShowcaseReadingPaper(false)">🎁 先试做官方体验卷 →</button>
        </div>
      </div>
    </div>`;
  }

  const modelLabel = activeModel?.name || activeModel?.model || '已连接 AI';
  if (aiReadingGenerating) {
    return `<div class="reading-gate-wrap">
      <div class="lp-gate-card exam-gen-card">
        <div class="exam-gen-spinner" aria-hidden="true"></div>
        <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;background:var(--primary-soft);color:var(--primary);font-size:12px;font-weight:700;margin-bottom:10px">
          🤖 ${esc(modelLabel)} · 深度命题模式
        </div>
        <h3>试卷生成中，请稍候…</h3>
        <p>已触发今日专属五维阅读卷编排（今日已学 <b>${items.length}</b> / ${threshold} 词${wm.unlocked ? ' · 含阶段写作题' : ''}）。AI 正在结合你的错词、模糊词与熟词进行深度命题，完成后将自动为你展开试卷。</p>
        <div class="exam-gen-bar" role="progressbar" aria-label="试卷生成中"><div class="exam-gen-bar-indet"></div></div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:16px">可安心留在此页等待，或切回继续刷词，生成完毕会自动提醒</div>
        <div class="lp-gate-actions">
          <button type="button" class="pill-btn" style="padding:9px 16px;font-weight:750" onclick="toggleVocabStudyMode('card')">← 先去继续刷词</button>
          <button type="button" class="rs-demo-try-btn" onclick="openShowcaseReadingPaper(false)">🎁 先做会儿官方体验卷</button>
        </div>
      </div>
    </div>`;
  }

  return `<div class="reading-gate-wrap">
    <div class="lp-gate-card">
      <div class="lp-gate-ico">✨</div>
      <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;background:var(--primary-soft);color:var(--primary);font-size:12px;font-weight:700;margin-bottom:10px">
        🤖 ${esc(modelLabel)} · ${esc(srsRec.badge)}
      </div>
      <h3>AI 专属原创阅读卷</h3>
      <p>当天刷满 ${threshold} 词后，系统会在后台静默自动生成今日试卷；你也可以现在立即生成（将智能融合往期复习词与后续待学词）。</p>
      ${wm.unlocked
        ? `<div style="margin:-4px 0 12px"><span class="badge" style="background:rgba(16,185,129,0.14);color:#047857;font-size:12px;padding:4px 10px">✍️ 已累计完成 ${wm.completedDays} 个学习日 · 本卷将解锁实战写作题！</span></div>`
        : ''}
      <div style="width:100%;max-width:400px;margin:0 auto 16px;text-align:left">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--muted);margin-bottom:5px">
          <span>今日已学 <b style="color:var(--text)">${items.length}</b> / ${threshold} 词</span>
          <span>往期可回捞 <b>${historyAvail}</b> 词 · 累计达标 <b>${wm.completedDays}</b> 天</span>
        </div>
        <div style="height:8px;border-radius:999px;background:var(--border);overflow:hidden">
          <div style="height:100%;width:${pct}%;background:var(--primary);border-radius:999px;transition:width .35s"></div>
        </div>
      </div>
      <div class="lp-gate-actions">
        <button type="button" class="primary-btn" style="margin:0;padding:11px 22px" onclick="generateFullAiReadingPaper()">✨ 立即生成今日专属阅读卷</button>
        <button type="button" class="rs-demo-try-btn" onclick="openShowcaseReadingPaper(false)">🎁 试做官方体验卷</button>
      </div>
    </div>
  </div>`;
}

function isSyntheticReadingUid(uid) {
  const s = String(uid || '');
  return !s || s.startsWith('demo_') || s.startsWith('ai_');
}

function openShowcaseReadingPaper(resetFresh) {
  if (!isVocabSubject()) return;
  const sid = state.subject;
  const data = DATA_CACHE[sid];
  const prog = state.vocabProg[sid];
  if (!data || !prog || typeof buildShowcaseReadingPaper !== 'function') return;
  const ui = state.vocabUI[sid];
  ui.mode = 'reading';
  dayDrawerOpen = false;
  if (!prog.papers) prog.papers = {};

  const freshPaper = buildShowcaseReadingPaper(sid, data.name);
  const saved = prog.papers.showcase_demo;
  let paper;
  if (!resetFresh && saved && saved.isShowcase && saved.id === freshPaper.id
      && Array.isArray(saved.sentenceMap) && saved.sentenceMap.length
      && Array.isArray(saved.secBQuestions) && saved.secBQuestions.length
      && Array.isArray(saved.secDTrans) && saved.secDTrans.length
      && saved.secCParagraphs?.[0]?.[0]?.cn && saved.secCQuestions?.[0]?.stemCn
      && saved.secEWriting) {
    paper = saved;
    paper.subjectName = data.name;
  } else {
    paper = freshPaper;
    // Preserve user answers when upgrading showcase schema in-place
    if (!resetFresh && saved && saved.isShowcase && saved.id === freshPaper.id) {
      paper.answersA = saved.answersA || {};
      paper.answersB = saved.answersB || {};
      paper.answersC = saved.answersC || {};
      paper.answersTrans = saved.answersTrans || {};
      paper.writingAnswer = saved.writingAnswer || '';
      paper.submitted = Boolean(saved.submitted);
      paper.score = saved.score || null;
      paper.aiSubjectiveFeedback = saved.aiSubjectiveFeedback || null;
      paper.started = Boolean(saved.started);
    }
    prog.papers.showcase_demo = paper;
  }
  activeReadingPaper = paper;
  activeBlankIdx = 0;
  saveState();
  renderCurrentSubject();
  const sc = document.querySelector('.stage-scroll');
  if (sc) sc.scrollTo({ top: 0, behavior: 'instant' });
}

function saveReadingAnswer(uid) {
  const paper = activeReadingPaper;
  if (!paper) return;
  paper.started = true;
  paper.updatedAt = Date.now();
  if (!paper.isShowcase && !isSyntheticReadingUid(uid)) {
    const xp = state.vocabProg[state.subject]?.exposure?.[paper.id];
    if (xp) {
      xp.filled[uid] = (xp.filled[uid] || 0) + 1;
      xp.updatedAt = Date.now();
    }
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
  const { prog, key } = readingPool();
  const ui = state.vocabUI[state.subject];
  ui.mode = 'reading';
  dayDrawerOpen = false;
  if (!prog.papers) prog.papers = {};
  if (!prog.exposure) prog.exposure = {};

  const hasAi = typeof activeModel !== 'undefined' && !!activeModel;

  if (forceNew) {
    if (hasAi) {
      generateFullAiReadingPaper();
      return;
    }
    activeReadingPaper = null;
    saveState();
    renderCurrentSubject();
    return;
  }

  // Resume an already-open paper for this subject or today's AI-generated paper if present
  if (activeReadingPaper && (activeReadingPaper.isShowcase || activeReadingPaper.aiCohesive)) {
    saveState();
    renderCurrentSubject();
    return;
  }
  const savedAi = prog.papers[key];
  if (savedAi && savedAi.aiCohesive) {
    activeReadingPaper = savedAi;
    activeBlankIdx = 0;
    saveState();
    renderCurrentSubject();
    return;
  }

  // Otherwise show the centered AI Gate / Showcase entry card (never stitch incoherent offline pseudo-articles)
  activeReadingPaper = null;
  saveState();
  renderCurrentSubject();
}

function extraReadingHtml(paper) {
  if (!paper.extra.length) return '';
  const map = getVocabMapByUid(DATA_CACHE[state.subject]);
  return '<div class="cet-sec-title" data-rs-sec-anchor="D">Section D &nbsp; 词义加练 · ' + paper.extra.length + ' 题</div>' +
    paper.extra.map(q => {
      const item = map.get(q.uid);
      if (!item) return '';
      const pickedUid = paper.answersC[q.qnum];
      const pickedIdx = (q.choices || []).indexOf(pickedUid);
      const pickedLet = pickedIdx >= 0 ? 'ABCD'[pickedIdx] : '';
      const isOk = evaluateReadingItemCorrect(pickedUid, q.uid, (paper.selfGradeMap || {})[q.qnum]);
      const verdictHtml = paper.submitted
        ? (isOk
          ? '<span class="cet-q-verdict ok">✓ 答对</span>'
          : (pickedLet ? `<span class="cet-q-verdict bad">✕ 答错（你选 ${pickedLet}）</span>` : '<span class="cet-q-verdict bad">✕ 未作答</span>'))
        : '';
      return `<div class="cet-q-block" data-sec="D" data-qnum="${q.qnum}"><div class="cet-q-stem">${q.qnum}. 选择 <b>${esc(item.w)}</b> 的词义${verdictHtml}</div>
        ${q.choices.map((uid,i) => {
          const picked = pickedUid === uid;
          const cls = paper.submitted ? (uid === q.uid ? 'ok graded-hit' : picked ? 'bad graded-hit' : 'graded-hit') : (picked ? 'sel' : '');
          return `<button class="cet-opt ${cls}" data-sec="D" data-qnum="${q.qnum}" onclick="pickExtraReading(${q.qnum},${i},this)">${'ABCD'[i]}. ${esc(map.get(uid)?.m)}</button>`;
        }).join('')}</div>`;
    }).join('');
}

function pickExtraReading(num, index, btnEl) {
  if (!activeReadingPaper) return;
  if (activeReadingPaper.submitted) {
    if (typeof showGradedReadingPopover === 'function') showGradedReadingPopover('D', num, btnEl);
    return;
  }
  const q = activeReadingPaper.extra.find(x => x.qnum === num);
  const uid = q.choices[index];
  if (activeReadingPaper.answersC[num] === uid) return;
  activeReadingPaper.answersC[num] = uid;
  saveReadingAnswer(uid);
  renderCurrentSubject();
}


function selectReadingBlank(idx, el) {
  if (!activeReadingPaper) return;
  const b = activeReadingPaper.secAItems[idx];
  if (!b) return;
  if (activeReadingPaper.submitted) {
    if (typeof showGradedReadingPopover === 'function') showGradedReadingPopover('A', b.qnum, el);
    return;
  }
  // Never clear or cancel an already-active blank on repeat tap — keep it cleanly selected
  // so users can freely write over it OR tap a new word-bank choice at any time without friction.
  if (activeBlankIdx !== idx) {
    activeBlankIdx = idx;
    playSfx("flip");
    renderCurrentSubject();
  }
}

function pickReadingMatch(qnum, letter, btnEl) {
  if (!activeReadingPaper) return;
  if (activeReadingPaper.submitted) {
    if (typeof showGradedReadingPopover === 'function') showGradedReadingPopover('B', qnum, btnEl);
    return;
  }
  if (!activeReadingPaper.answersB) activeReadingPaper.answersB = {};
  if (activeReadingPaper.answersB[qnum] === letter) return;
  activeReadingPaper.answersB[qnum] = letter;
  saveReadingAnswer();
  playSfx("flip");
  haptic(10);
  renderCurrentSubject();
}

function setReadingTransAnswer(qnum, val) {
  if (!activeReadingPaper) return;
  if (!activeReadingPaper.answersTrans) activeReadingPaper.answersTrans = {};
  activeReadingPaper.answersTrans[qnum] = String(val || '');
  activeReadingPaper.started = true;
  activeReadingPaper.updatedAt = Date.now();
  saveState();
}

function setReadingWritingAnswer(val) {
  if (!activeReadingPaper) return;
  activeReadingPaper.writingAnswer = String(val || '');
  activeReadingPaper.started = true;
  activeReadingPaper.updatedAt = Date.now();
  saveState();
  if (typeof syncMainWritingGutter === 'function') syncMainWritingGutter();
}

function pickBankWord(letter) {
  if (!activeReadingPaper || activeReadingPaper.submitted) return;
  const items = activeReadingPaper.secAItems;
  if (!items.length) return;
  // Tapping an already crossed-out (used) option in the word bank cleanly unselects it
  // and focuses that newly cleared blank so the user can pick another word right away.
  const usedEntry = Object.entries(activeReadingPaper.answersA || {}).find(([, v]) => v === letter);
  if (usedEntry) {
    const clearedQnum = Number(usedEntry[0]);
    delete activeReadingPaper.answersA[clearedQnum];
    const clearedIdx = items.findIndex(it => it.qnum === clearedQnum);
    if (clearedIdx >= 0) activeBlankIdx = clearedIdx;
    saveReadingAnswer();
    playSfx("flip");
    haptic(10);
    renderCurrentSubject();
    return;
  }
  if (activeBlankIdx < 0 || activeBlankIdx >= items.length) activeBlankIdx = 0;
  const target = items[activeBlankIdx];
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

function pickReadingChoice(qnum, letter, btnEl) {
  if (!activeReadingPaper) return;
  if (activeReadingPaper.submitted) {
    if (typeof showGradedReadingPopover === 'function') showGradedReadingPopover('C', qnum, btnEl);
    return;
  }
  if (activeReadingPaper.answersC[qnum] === letter) return;
  const q = activeReadingPaper.secCQuestions.find(q => q.qnum === qnum);
  activeReadingPaper.answersC[qnum] = letter;
  saveReadingAnswer(q?.options.find(o => o.letter === letter)?.uid);
  playSfx("flip");
  haptic(10);
  renderCurrentSubject();
}

function resolveReadingWordRealUid(wordOrItem, data) {
  if (!data || !Array.isArray(data.vocab)) return '';
  const directUid = typeof wordOrItem === 'object' ? wordOrItem?.uid : '';
  if (directUid && !isSyntheticReadingUid(directUid)) return directUid;
  const rawW = String(typeof wordOrItem === 'object' ? (wordOrItem?.w || wordOrItem?.base || wordOrItem?.word || '') : wordOrItem).trim().toLowerCase();
  if (!rawW) return '';
  const hit = data.vocab.find(v => String(v.w || '').trim().toLowerCase() === rawW);
  return hit ? ('v_' + hit.r) : '';
}

function evaluateReadingItemCorrect(picked, ansKey, selfGradeVal) {
  if (selfGradeVal === 'bad') return false;
  if (picked) {
    return String(picked).trim().toUpperCase() === String(ansKey || '').trim().toUpperCase();
  }
  return selfGradeVal === 'ok';
}

function submitReadingExam() {
  if (!activeReadingPaper || activeReadingPaper.submitted) return;
  activeReadingPaper.submitted = true;
  activeReadingPaper.started = true;
  activeReadingPaper.updatedAt = Date.now();
  const data = DATA_CACHE[state.subject];
  const prog = state.vocabProg[state.subject];
  const recordWrong = !activeReadingPaper.isShowcase;
  const selfMap = activeReadingPaper.selfGradeMap || {};
  const secB = activeReadingPaper.secBQuestions || [];
  let right = 0, total = activeReadingPaper.secAItems.length + secB.length + activeReadingPaper.secCQuestions.length + (activeReadingPaper.extra?.length || 0);

  // Award Achievement Wall XP for every genuinely answered / self-graded question & translation
  if (!prog.exposure || typeof prog.exposure !== 'object') prog.exposure = {};
  const expKey = `exam_${getTodayDateStr()}_${activeReadingPaper.id || 'p'}_${Date.now().toString(36)}`;
  const expBucket = { seen: {}, filled: {}, updatedAt: Date.now() };
  const xpWords = new Set();
  let totalXpEarned = 0;
  const grantWordXp = (wordRef, isCorrect) => {
    const uid = resolveReadingWordRealUid(wordRef, data);
    if (!uid) return;
    xpWords.add(uid);
    if (isCorrect) {
      expBucket.filled[uid] = (expBucket.filled[uid] || 0) + 1;
      totalXpEarned += (typeof conceptXP !== 'undefined' ? conceptXP.used : 5);
    } else {
      expBucket.seen[uid] = (expBucket.seen[uid] || 0) + 1;
      totalXpEarned += (typeof conceptXP !== 'undefined' ? conceptXP.seen : 2);
    }
  };

  activeReadingPaper.secAItems.forEach(b => {
    const sg = selfMap[b.qnum];
    const picked = activeReadingPaper.answersA[b.qnum];
    const isOk = evaluateReadingItemCorrect(picked, b.ansLetter, sg);
    const attempted = Boolean(picked || sg);
    if (isOk) {
      right++;
      grantWordXp(b.item || b.matchedForm, true);
    } else {
      if (attempted) grantWordXp(b.item || b.matchedForm, false);
      if (recordWrong && !isSyntheticReadingUid(b.item?.uid)) prog.wrong[b.item.uid] = 1;
    }
  });
  secB.forEach(q => {
    const sg = selfMap[q.qnum];
    const picked = (activeReadingPaper.answersB || {})[q.qnum];
    const isOk = evaluateReadingItemCorrect(picked, q.ans, sg);
    const attempted = Boolean(picked || sg);
    if (isOk) {
      right++;
      if (q.word) grantWordXp(q.word, true);
    } else if (attempted && q.word) {
      grantWordXp(q.word, false);
    }
  });
  activeReadingPaper.secCQuestions.forEach(q => {
    const sg = selfMap[q.qnum];
    const picked = activeReadingPaper.answersC[q.qnum];
    const isOk = evaluateReadingItemCorrect(picked, q.ansLetter, sg);
    const attempted = Boolean(picked || sg);
    if (isOk) {
      right++;
      grantWordXp(q.item, true);
    } else {
      if (attempted) grantWordXp(q.item, false);
      if (recordWrong && !isSyntheticReadingUid(q.item?.uid)) prog.wrong[q.item.uid] = 1;
    }
  });
  for (const q of (activeReadingPaper.extra || [])) {
    const sg = selfMap[q.qnum];
    const picked = activeReadingPaper.answersC[q.qnum];
    const isOk = evaluateReadingItemCorrect(picked, q.uid, sg);
    const attempted = Boolean(picked || sg);
    if (isOk) {
      right++;
      grantWordXp({ uid: q.uid }, true);
    } else {
      if (attempted) grantWordXp({ uid: q.uid }, false);
      if (recordWrong && !isSyntheticReadingUid(q.uid)) prog.wrong[q.uid] = 1;
    }
  }
  (activeReadingPaper.secDTrans || []).forEach(t => {
    const userTrans = String(activeReadingPaper.answersTrans?.[t.qnum] || '').trim();
    if (userTrans.length >= 2 && t.word) {
      grantWordXp(t.word, true);
    }
  });
  if (activeReadingPaper.secEWriting && String(activeReadingPaper.writingAnswer || '').trim().length >= 15) {
    const essayLow = String(activeReadingPaper.writingAnswer || '').toLowerCase();
    for (const tw of (activeReadingPaper.secEWriting.targetWords || [])) {
      const clean = String(tw || '').trim().toLowerCase();
      const stem = clean.replace(/(?:ing|ed|es|s)$/, '');
      if (clean && (essayLow.includes(clean) || (stem.length >= 4 && essayLow.includes(stem)))) {
        grantWordXp(clean, true);
      }
    }
  }
  if (xpWords.size > 0) {
    prog.exposure[expKey] = expBucket;
  }

  activeReadingPaper.score = {
    right,
    total,
    pct: total ? Math.round(right * 100 / total) : 0,
    xpWords: xpWords.size,
    xpTotal: totalXpEarned,
  };
  playSfx(activeReadingPaper.score.pct >= 70 ? "ok" : "mid");
  haptic(25);
  saveState();
  renderCurrentSubject();
  const sc = document.querySelector(".stage-scroll");
  if (sc) sc.scrollTo({ top: 0, behavior: "smooth" });
  if (typeof activeModel !== 'undefined' && activeModel && typeof personalModel === 'function') {
    const hasTrans = Object.values(activeReadingPaper.answersTrans || {}).some(v => String(v || '').trim().length >= 2);
    const hasWrite = String(activeReadingPaper.writingAnswer || '').trim().length >= 15;
    if (hasTrans || hasWrite) gradeSubjectiveReadingTasks(activeReadingPaper);
  }
}

async function gradeSubjectiveReadingTasks(paper) {
  if (!paper || paper._subjectiveGrading) return;
  if (typeof activeModel === 'undefined' || !activeModel || typeof personalModel !== 'function') return;
  const targetSid = state.subject;
  paper._subjectiveGrading = true;
  try {
    const transItems = (paper.secDTrans || []).map(t => ({
      qnum: t.qnum, kind: t.kind, en: t.en, ref: t.cn,
      user: String(paper.answersTrans?.[t.qnum] || '').trim(),
    })).filter(x => x.user.length >= 2);
    const writeTask = paper.secEWriting && String(paper.writingAnswer || '').trim().length >= 15
      ? { prompt: paper.secEWriting.prompt, targetWords: paper.secEWriting.targetWords || [], user: String(paper.writingAnswer).trim() }
      : null;
    if (!transItems.length && !writeTask) return;
    const res = await personalModel(
      [
        '你是考研/四六级英语阅卷名师。请对用户提交的翻译与作文作答给出专业、详尽且结构化的评分与红笔精批（点评文本中请使用中文「」而非英文双引号，务必写完整句）。',
        '对于 writing（作文），除总分(满分15)与四维分(content满分4、vocab满分4、grammar满分4、cohesion满分3)外，请务必给出 3-6 条 annotations（红笔批注，覆盖语法/拼写硬伤 err、平淡可升格句 up、亮点加分句 good），且每条 original 必须严格截取自用户作文原文的连续片段（精确匹配原文大小写与拼写），以便前端在原文上原地红笔高亮！',
        '返回严格 JSON：',
        '{"trans":[{"qnum":51,"score":8,"max":10,"comment":"亮点与扣分点（50字内完整句）"}],"writing":{"score":11.5,"max":15,"band":"二档偏上 · 良好","dims":{"content":3.5,"vocab":2.5,"grammar":2.8,"cohesion":2.7},"summary":"整体评价（50字内完整句）","annotations":[{"type":"err","original":"原文错词或短语","correction":"正确写法","title":"错误类型（12字内）","reason":"清晰语法/表达原因（45字内）","upgrade":"可套用的考场高分改写句"},{"type":"up","original":"原文平淡句段","correction":"","title":"表达可升格","reason":"为何建议升级（40字内）","upgrade":"保留原意的高分升格句"},{"type":"good","original":"原文亮点句段","correction":"","title":"考场加分亮点","reason":"夸奖亮点所在（35字内）","upgrade":""}],"improved":"一句核心高分润色示范"}}'
      ].join('\n'),
      { translations: transItems, writing: writeTask },
      activeModel, null, null, { thinking: 'high' }
    );
    if (res && typeof res === 'object') {
      paper.aiSubjectiveFeedback = res;
      saveState();
      if (state.subject === targetSid && state.vocabUI?.[targetSid]?.mode === 'reading' && activeReadingPaper && activeReadingPaper.id === paper.id) {
        renderCurrentSubject();
      }
    }
  } catch {}
  finally {
    paper._subjectiveGrading = false;
  }
}

let aiReadingGenerating = false;
const aiAutoGenAttemptedKeys = new Set();

async function generateFullAiReadingPaper(opts = {}) {
  const silent = Boolean(opts && opts.silent);
  if (aiReadingGenerating || !isVocabSubject()) return;
  if (typeof activeModel === 'undefined' || !activeModel || typeof personalModel !== 'function') {
    if (!silent) {
      if (typeof showKeyToast === 'function') showKeyToast('请先绑定个人 AI Key 再生成专属原创阅读卷', 'mid');
      if (typeof openAISetup === 'function') openAISetup();
    }
    return;
  }
  const targetSid = state.subject;
  aiReadingGenerating = true;
  if (!silent && typeof showKeyToast === 'function') {
    showKeyToast('✨ AI 正在结合你的生词原创全真五维阅读卷（约 15–30 秒）…', '');
  }
  if (!silent || state.vocabUI[targetSid]?.mode === 'reading') renderCurrentSubject();
  try {
    const { data, prog, key, items, threshold, srsRec, title } = readingPool();
    const payload = buildStructuredAiReadingPayload(data, prog, items, threshold);
    const wm = getWritingMilestoneStatus(prog);
    const includeWriting = wm.unlocked;

    const examTrack = String(targetSid || '').includes('en1') ? '考研英语一'
      : String(targetSid || '').includes('en2') ? '考研英语二'
      : String(targetSid || '').includes('cet4') ? '大学英语四级'
      : '大学英语六级';

    const writingSchemaNote = includeWriting
      ? `5) Section E（阶段实战写作 — 用户已累计完成 ${wm.completedDays} 个学习日，特别解锁！）：围绕本卷主题出 1 道仿真写作题（120-160词要求），指定 5 个来自 chronic_hard_words/fuzzy_words 的建议加分词，提供写作提纲与 1 篇高分参考范文。`
      : '5) secEWriting 设为 null（尚未到 5 日写作里程碑）。';

    const prompt = `你是${examTrack}顶级命题专家与私人英语教练。系统已从用户本地记忆库精准提取 6 层词汇数据：
- chronic_hard_words（顽固错词/长期记不住）：必须放在最关键的设题位（选词填空空位、阅读定位核心词、长难句翻译关键词），让用户“看不懂这个词就很难答对这道题”！
- fuzzy_words（模糊词）：优先编入选词填空、文段匹配同义替换线索与短句翻译。
- today_studied_words（今日刚学词）与 review_due_words（往期需复习词）：自然融入文章核心论证。
- mastered_words（已秒懂熟词）：请大量自然地编织在文章非设题正文、背景过渡句里，帮助巩固语感，不要浪费宝贵的设题位。
- upcoming_preview_words（即将学到的待背词）：按需自然引入 2-4 个作预热；同时完全允许自由使用词表以外的地道学术/报刊词汇，确保文章像真题或《经济学人》一样自然流畅，绝不生硬凑词！

请围绕统一的当代热点/学术主题，一次性创作一整套连贯的仿真试卷：
1) Section A（选词填空）：2 个自然段的连贯短文，6-8 个自然挖空句（前一半第1段，后一半第2段）+ 4 个同词性干扰词（词库共 10-12 词）。【铁律】secA 数组中每一项必须是【独立完整的一个英文句子】（before 开头大写、after 必须以句号/问号收尾，每句仅挖 1 个空，严禁把同一个句子拆成连续两项或让上一项 after 与下一项 before 出现任何文字重叠！），每句必须带自然准确的中文译文 cn。
2) Section B（文段信息匹配）：4 段简明连贯的信息短文 [A][B][C][D]（每段带完整中文译文 cn，译文逐句对应，句数、顺序与英文一致）+ 4 道同义改写信息匹配题（考察长难词/模糊词同义替换，答案均匀分布 A/B/C/D）。
3) Section C（仔细阅读）：3 个自然段的深度连贯短文（每段拆分为 2-3 个句子对象，每句均带完整准确中文译文 cn，关键句标注 pivot 目标词）+ 4-5 道四选一真题阅读理解（主旨/细节/词义/推理/态度）。
4) Section D（英译汉精译）：2 道翻译题——第 1 题为高价值核心短句翻译（kind:"short"），第 2 题为真题风格长难句翻译（kind:"long"），均附标准参考译文与 3-4 条踩分点。
${writingSchemaNote}

请返回严格 JSON（不要 markdown 代码块）：
{
  "title": "本卷中文主题标题（12-20字）",
  "secA": [{"before":"挖空前英文","ans":"文中实际词形","base":"词原型","pos":"词性","mean":"中文释义","after":"挖空后英文","cn":"整句完整地道中文译文"}],
  "distractors": [{"word":"干扰词","base":"词原型","pos":"词性","mean":"中文释义"}],
  "secBParas": [{"label":"A","en":"完整英文段落","cn":"完整中文译文","pivot":"核心词"}],
  "secBQuestions": [{"stmt":"英文信息陈述句","ans":"A","word":"核心词","cn":"陈述句中文译文","hint":"对应哪段及同义替换提示"}],
  "secCParas": [[{"en":"英文句","cn":"中文译文","pivot":"重点词或空"}]],
  "secCQuestions": [{"paraNum":1,"word":"关键目标词","pos":"词性","mean":"中文释义","stem":"英文题干","stem_cn":"题干中文译文","options":["选项A","选项B","选项C","选项D"],"options_cn":["选项A中文译文","选项B中文译文","选项C中文译文","选项D中文译文"],"ans":"A","sent":"定位英文原句","cn":"定位原句中文译文"}],
  "secDTrans": [{"kind":"short","word":"核心词","pos":"词性","mean":"中文释义","en":"英文待译句","cn":"参考译文","keyPoints":["踩分点1","踩分点2"]}],
  "secEWriting": ${includeWriting ? '{"title":"写作标题","prompt":"英文写作要求（120-160词）","prompt_cn":"写作要求中文译文","targetWords":["词1","词2","词3","词4","词5"],"outline":["首段破题","主体论证","尾段总结"],"sample":"高分英文参考范文"}' : 'null'}
}`;

    const rawOut = await personalModel(prompt, {
      exam_track: examTrack,
      completed_days: wm.completedDays,
      include_writing: includeWriting,
      chronic_hard_words: payload.chronicHard.map(({ w, pos, m }) => ({ w, pos, m })),
      fuzzy_words: payload.fuzzyWords.map(({ w, pos, m }) => ({ w, pos, m })),
      today_studied_words: payload.todayWords.map(({ w, pos, m }) => ({ w, pos, m })),
      review_due_words: payload.reviewDue.map(({ w, pos, m }) => ({ w, pos, m })),
      mastered_words: payload.masteredWords.map(({ w }) => w),
      upcoming_preview_words: payload.upcomingWords.map(({ w, pos, m }) => ({ w, pos, m })),
    }, activeModel, null, null, { thinking: 'high' });

    const out = (rawOut && !Array.isArray(rawOut.secA) && (rawOut.paper || rawOut.exam || rawOut.data))
      ? (rawOut.paper || rawOut.exam || rawOut.data)
      : rawOut;
    if (!out || !Array.isArray(out.secA) || out.secA.length < 4 || !Array.isArray(out.secCParas) || !out.secCParas.length || !Array.isArray(out.secCQuestions) || !out.secCQuestions.length) {
      throw new Error('AI 返回试卷结构不完整，请重试');
    }

    const byWord = new Map((data?.vocab || []).map(v => [String(v.w || '').toLowerCase(), { ...v, uid: v.uid || ('v_' + v.r) }]));
    const isMastered = (uid) => Boolean(prog.mastered?.[uid] || prog.done?.[uid] || prog.srs?.[uid]?.firstDay);
    const tierOf = (it) => prog.wrong?.[it.uid] ? 'no' : (prog.fuzzy?.[it.uid] ? 'mid' : (isMastered(it.uid) ? 'ok' : 'fresh'));
    const resolveItem = (w, pos, m, idx) => {
      const hit = byWord.get(String(w || '').toLowerCase());
      if (hit) return hit;
      return { w: String(w || 'word'), p: String(pos || ''), pos: String(pos || ''), m: String(m || '核心语境词'), uid: 'ai_' + idx };
    };

    const LETTERS = 'ABCDEFGHIJKLMNO';
    const rawBank = [];
    const seenBank = new Set();
    const secARaw = out.secA.slice(0, 8);
    secARaw.forEach((s, idx) => {
      const ansWord = String(s.ans || s.base || '').trim();
      const baseWord = String(s.base || ansWord).trim();
      const item = resolveItem(baseWord, s.pos, s.mean, 'a' + idx);
      if (ansWord && !seenBank.has(ansWord.toLowerCase())) {
        seenBank.add(ansWord.toLowerCase());
        rawBank.push({ word: ansWord, base: item.w, pos: s.pos || formatPos(item), mean: s.mean || item.m, uid: item.uid });
      }
    });
    for (const d of (Array.isArray(out.distractors) ? out.distractors : [])) {
      if (rawBank.length >= 12) break;
      const w = String(d?.word || d?.base || '').trim();
      if (!w || seenBank.has(w.toLowerCase())) continue;
      seenBank.add(w.toLowerCase());
      const item = resolveItem(d.base || w, d.pos, d.mean, 'd' + rawBank.length);
      rawBank.push({ word: w, base: item.w, pos: d.pos || formatPos(item), mean: d.mean || item.m, uid: item.uid });
    }
    for (let i = rawBank.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rawBank[i], rawBank[j]] = [rawBank[j], rawBank[i]];
    }
    rawBank.forEach((bw, idx) => { bw.letter = LETTERS[idx]; });

    const sentenceMap = [];
    const secAItems = [];
    const secAParagraphs = [[], []];
    const halfA = Math.ceil(secARaw.length / 2);
    // Guard against LLM returning overlapping boundary text between adjacent secA items
    const stripBoundaryOverlap = (prevAfter, curBefore) => {
      const pa = String(prevAfter || '').trimEnd();
      let cb = String(curBefore || '').trimStart();
      if (!pa || !cb) return cb;
      const paLow = pa.toLowerCase(), cbLow = cb.toLowerCase();
      const maxLen = Math.min(paLow.length, cbLow.length);
      for (let len = maxLen; len >= 4; len--) {
        if (paLow.slice(paLow.length - len) === cbLow.slice(0, len)) {
          // Ensure we cut on a clean word/punctuation boundary
          const beforeOk = (paLow.length === len) || /[\s,;:.!?—-]/.test(paLow[paLow.length - len - 1]);
          const afterOk = (cbLow.length === len) || /[\s,;:.!?—-]/.test(cbLow[len]);
          if (beforeOk && afterOk) {
            cb = cb.slice(len).replace(/^[\s,;:]+/, '');
            break;
          }
        }
      }
      return cb;
    };
    secARaw.forEach((s, idx) => {
      const qnum = 26 + idx;
      const ansWord = String(s.ans || s.base || '').trim();
      const item = resolveItem(s.base || ansWord, s.pos, s.mean, 'a' + idx);
      const bw = rawBank.find(x => x.word.toLowerCase() === ansWord.toLowerCase());
      const sameParaPrev = (idx > 0 && idx !== halfA) ? secAItems[idx - 1] : null;
      let before = String(s.before || '');
      if (sameParaPrev) before = stripBoundaryOverlap(sameParaPrev.after, before);
      if (before && !/\s$/.test(before) && !/[—\-("“]$/.test(before)) before += ' ';
      let after = String(s.after || '');
      if (after && !/^[\s,.;:!?)'"”’—\-]/.test(after)) after = ' ' + after;
      const fullSent = `${before}${ansWord}${after}`;
      secAItems.push({
        qnum,
        item,
        tier: tierOf(item),
        sentence: fullSent,
        cn: String(s.cn || ''),
        matchedForm: ansWord,
        before,
        after,
        ansLetter: bw ? bw.letter : 'A',
      });
      secAParagraphs[idx < halfA ? 0 : 1].push({ idx, qnum, lead: '', before, after });
      if (s.cn) {
        sentenceMap.push({ en: fullSent, enBlanked: `${before}______ (${qnum})${after}`, cn: String(s.cn), isBlank: true, qnum, blankMeaning: s.mean || item.m, order: idx });
      }
    });

    const secBParas = (Array.isArray(out.secBParas) ? out.secBParas : []).slice(0, 6).map((p, pi) => {
      const label = String(p.label || 'ABCDEF'[pi] || String(pi + 1)).trim().toUpperCase()[0] || 'A';
      const en = String(p.en || p.text || '').trim();
      const cn = String(p.cn || '').trim();
      if (en && cn) sentenceMap.push({ en, cn, isBlank: false, qnum: 36 + pi, order: 50 + pi });
      return { label, en, cn, pivot: String(p.pivot || '').trim() };
    }).filter(x => x.en);

    const secBQuestions = (Array.isArray(out.secBQuestions) ? out.secBQuestions : []).slice(0, 5).map((q, idx) => ({
      qnum: 36 + idx,
      stmt: String(q.stmt || q.statement || '').trim(),
      ans: String(q.ans || q.answer || 'A').trim().toUpperCase()[0] || 'A',
      word: String(q.word || '').trim(),
      cn: String(q.cn || '').trim(),
      hint: String(q.hint || '').trim(),
    })).filter(x => x.stmt);

    const secCParagraphs = out.secCParas.slice(0, 4).map((para, pi) => {
      const arr = Array.isArray(para) ? para : (para?.text ? [{ en: para.text, cn: para.cn || '', pivot: para.pivot || '' }] : []);
      return arr.map((seg, si) => {
        const en = String(seg.en || seg.text || '').trim();
        const cn = String(seg.cn || '').trim();
        if (en && cn) {
          sentenceMap.push({ en, cn, isBlank: false, qnum: 46 + pi, order: 100 + pi * 10 + si });
        }
        return { lead: '', sent: en, cn, word: String(seg.pivot || '').trim(), qnum: 46 + pi };
      }).filter(x => x.sent);
    }).filter(p => p.length);

    const secCQuestions = out.secCQuestions.slice(0, 5).map((q, idx) => {
      const qnum = 46 + idx;
      const item = resolveItem(q.word || q.pivot, q.pos, q.mean, 'c' + idx);
      const ans = String(q.ans || q.answer || 'A').trim().toUpperCase()[0] || 'A';
      const optsCn = Array.isArray(q.options_cn || q.optionsCn) ? (q.options_cn || q.optionsCn) : [];
      const opts = (q.options || []).slice(0, 4).map((txt, oi) => {
        const lt = 'ABCD'[oi];
        return {
          letter: lt,
          text: String(txt || '').replace(/^[A-D][\.\)\s]+/, ''),
          cn: String(optsCn[oi] || '').trim(),
          ok: lt === ans,
          uid: item.uid,
        };
      });
      return {
        qnum,
        paraNum: Number(q.paraNum) || 1,
        item,
        tier: tierOf(item),
        stem: `${qnum}. ${String(q.stem || '').replace(/^\d+[\.\s]+/, '')}`,
        stemCn: String(q.stem_cn || q.stemCn || '').trim(),
        options: opts,
        ansLetter: ans,
        sent: String(q.sent || ''),
        cn: String(q.cn || ''),
      };
    });

    const secDTrans = (Array.isArray(out.secDTrans) ? out.secDTrans : []).slice(0, 3).map((t, idx) => ({
      qnum: 51 + idx,
      kind: t.kind === 'long' || idx === 1 ? 'long' : 'short',
      word: String(t.word || '').trim(),
      pos: String(t.pos || '').trim(),
      mean: String(t.mean || '').trim(),
      en: String(t.en || '').trim(),
      cn: String(t.cn || '').trim(),
      keyPoints: Array.isArray(t.keyPoints) ? t.keyPoints.map(String) : [],
    })).filter(x => x.en);

    const secEWriting = (includeWriting && out.secEWriting && out.secEWriting.prompt) ? {
      title: String(out.secEWriting.title || '阶段实战写作').trim(),
      prompt: String(out.secEWriting.prompt || '').trim(),
      promptCn: String(out.secEWriting.prompt_cn || out.secEWriting.promptCn || '').trim(),
      targetWords: Array.isArray(out.secEWriting.targetWords) ? out.secEWriting.targetWords.map(String) : [],
      outline: Array.isArray(out.secEWriting.outline) ? out.secEWriting.outline.map(String) : [],
      sample: String(out.secEWriting.sample || '').trim(),
      milestoneDays: wm.completedDays,
    } : null;

    if (secEWriting) prog.lastWritingMilestone = wm.milestone;

    const testedAll = [...secAItems.map(x => x.tier), ...secCQuestions.map(x => x.tier)];
    const paper = {
      id: 'ai_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      aiCohesive: true,
      isShowcase: false,
      aiTitle: String(out.title || '').trim(),
      subjectName: data.name,
      tabTitle: `${title} · AI 原创真题卷`,
      secAItems,
      secAParagraphs,
      bankWords: rawBank,
      secBParas,
      secBQuestions,
      secCParagraphs,
      secCQuestions,
      secDTrans,
      secEWriting,
      sentenceMap,
      extra: [],
      stats: {
        no: testedAll.filter(t => t === 'no').length,
        mid: testedAll.filter(t => t === 'mid').length,
        ok: testedAll.filter(t => t === 'ok').length,
        fresh: testedAll.filter(t => t === 'fresh').length,
      },
      wrongWords: [],
      fuzzyWords: [],
      answersA: {},
      answersB: {},
      answersC: {},
      answersTrans: {},
      writingAnswer: '',
      submitted: false,
      started: false,
      covered: [...payload.chronicHard, ...payload.fuzzyWords, ...payload.todayWords].map(x => x.uid),
      generatedAtCount: payload.todayCount,
      targetThreshold: threshold,
      reachedThreshold: payload.todayCount >= threshold,
      updatedAt: Date.now(),
      sourceMeta: {
        direct: true,
        todayCount: payload.todayCount,
        historySupCount: payload.reviewDue.length,
        deckSupCount: payload.upcomingWords.length,
        srsTarget: threshold,
        srsBadge: srsRec.badge,
      },
    };

    if (!prog.papers) prog.papers = {};
    if (!prog.exposure) prog.exposure = {};
    prog.papers[key] = paper;
    const xp = prog.exposure[paper.id] = { seen: {}, filled: {} };
    const text = [
      ...paper.secAParagraphs.flat().map(x => x.before + ' ' + x.after),
      ...paper.secBParas.map(x => x.en),
      ...paper.secCParagraphs.flat().map(x => x.sent),
      ...paper.secCQuestions.map(q => q.stem.replace(/<[^>]+>/g, '')),
    ].join(' ');
    countReadingText(data, xp, text);

    saveState();
    const stillOnTarget = state.subject === targetSid;
    if (stillOnTarget && (!silent || state.vocabUI[targetSid]?.mode === 'reading')) {
      state.vocabUI[targetSid].mode = 'reading';
      activeReadingPaper = paper;
      activeBlankIdx = 0;
      if (typeof showKeyToast === 'function') showKeyToast('✨ AI 原创连贯阅读卷已就绪！', 'ok');
    } else if (typeof showKeyToast === 'function') {
      showKeyToast(`✨ 「${data.name}」AI 专属阅读卷已在后台备好，切回该词库「阅读卷」即可开刷！`, 'ok');
    }
  } catch (e) {
    if (!silent && state.subject === targetSid && typeof showKeyToast === 'function') {
      showKeyToast('AI 出卷失败：' + (e?.message || '请稍后再试'), 'no');
    }
  } finally {
    aiReadingGenerating = false;
    if (state.subject === targetSid && (!silent || state.vocabUI[targetSid]?.mode === 'reading')) {
      renderCurrentSubject();
    }
  }
}
const generateAiCohesiveReadingPaper = generateFullAiReadingPaper;

function rebuildPaperSentenceMap(paper) {
  const map = [];
  (paper.secAItems || []).forEach((b, idx) => {
    if (b.sentence && b.cn) {
      map.push({
        en: b.sentence,
        enBlanked: `${b.before || ''}______ (${b.qnum})${b.after || ''}`.trim(),
        cn: b.cn,
        isBlank: true,
        qnum: b.qnum,
        blankMeaning: b.item?.m || '',
        order: idx,
      });
    }
  });
  (paper.secBParas || []).forEach((p, pi) => {
    if (p.en && p.cn) {
      map.push({ en: p.en, cn: p.cn, isBlank: false, qnum: 36 + pi, order: 50 + pi });
    }
  });
  // Preserve Section C sentence translations from existing sentenceMap when secC wasn't replaced
  const existingSecC = (paper.sentenceMap || []).filter(s => !s.isBlank && (s.order ?? 0) >= 100);
  if (existingSecC.length) {
    map.push(...existingSecC);
  }
  paper.sentenceMap = map;
}

function getPaperUpgradePlan(paper, wm) {
  const answeredA = Object.keys(paper.answersA || {}).filter(k => paper.answersA[k]);
  const answeredB = Object.keys(paper.answersB || {}).filter(k => paper.answersB[k]);
  const answeredC = Object.keys(paper.answersC || {}).filter(k => paper.answersC[k]);
  const answeredT = Object.keys(paper.answersTrans || {}).filter(k => String(paper.answersTrans[k] || '').trim().length > 0).map(Number);
  const answeredE = String(paper.writingAnswer || '').trim().length > 0;
  const openTransQnums = (paper.secDTrans || []).filter(t => !answeredT.includes(t.qnum)).map(t => t.qnum);
  return {
    upgradeA: answeredA.length === 0,
    upgradeB: answeredB.length === 0,
    upgradeC: answeredC.length === 0,
    upgradeT: openTransQnums.length > 0 || !(paper.secDTrans && paper.secDTrans.length),
    openTransQnums,
    upgradeE: Boolean(wm?.unlocked && !answeredE),
    frozenCount: answeredA.length + answeredB.length + answeredC.length + answeredT.length + (answeredE ? 1 : 0),
  };
}

async function upgradeAiReadingPaperPreservingAnswered(paper, opts = {}) {
  const silent = Boolean(opts && opts.silent);
  if (aiReadingGenerating || !paper || paper.submitted || !paper.aiCohesive || !isVocabSubject()) return;
  if (typeof activeModel === 'undefined' || !activeModel || typeof personalModel !== 'function') return;

  const targetSid = state.subject;
  const { data, prog, items, threshold } = readingPool();
  const wm = getWritingMilestoneStatus(prog);
  const plan = getPaperUpgradePlan(paper, wm);

  // If the user hasn't answered ANYTHING at all, simply regenerate a clean full paper for the new threshold!
  if (plan.frozenCount === 0) {
    return generateFullAiReadingPaper({ silent });
  }
  if (!plan.upgradeA && !plan.upgradeB && !plan.upgradeC && !plan.upgradeT && !plan.upgradeE) {
    paper.reachedThreshold = true;
    paper.updatedAtCount = items.length;
    saveState();
    return;
  }

  aiReadingGenerating = true;
  try {
    const payload = buildStructuredAiReadingPayload(data, prog, items, threshold);
    const prevCovered = new Set(paper.covered || []);
    const newlyAdded = [...payload.chronicHard, ...payload.fuzzyWords, ...payload.todayWords]
      .filter(w => !prevCovered.has(w.uid));

    const examTrack = String(targetSid || '').includes('en1') ? '考研英语一'
      : String(targetSid || '').includes('en2') ? '考研英语二'
      : String(targetSid || '').includes('cet4') ? '大学英语四级'
      : '大学英语六级';

    const requestedParts = [];
    if (plan.upgradeA) requestedParts.push('"secA": [...6-8道选词填空...], "distractors": [...4个干扰词...]');
    if (plan.upgradeB) requestedParts.push('"secBParas": [...4段[A]-[D]含en/cn/pivot，cn与en逐句对应...], "secBQuestions": [...4道匹配题...]');
    if (plan.upgradeC) requestedParts.push('"secCParas": [...3段句子数组含en/cn/pivot...], "secCQuestions": [...4-5道仔细阅读四选一...]');
    if (plan.upgradeT) requestedParts.push(`"secDTrans": [...${Math.max(1, plan.openTransQnums.length || 2)}道短句/长难句翻译含kind/word/pos/mean/en/cn/keyPoints...]`);
    if (plan.upgradeE) requestedParts.push('"secEWriting": {"title":"...","prompt":"...","targetWords":[...],"outline":[...],"sample":"..."}');

    const prompt = `你是${examTrack}命题专家。用户之前提前点开了今日阅读卷并已作答了部分题目（已作答部分将被系统原样冻结不动），随后用户继续刷词并达到了今日记忆曲线阈值（${items.length} 词）。
请**仅为你被要求更新的未作答大题**生成全新高质量连贯真题，并优先把 newly_studied_after_start（用户后续新刷到的错词/模糊词/新词）以及 chronic_hard_words / fuzzy_words 放到最关键的设题位置，正文流畅使用 mastered_words 与地道学术表达。
严格只返回以下需要更新字段的 JSON（不要 markdown 代码块）：
{ ${requestedParts.join(', ')} }`;

    const out = await personalModel(prompt, {
      exam_track: examTrack,
      paper_theme: paper.aiTitle || '',
      newly_studied_after_start: newlyAdded.slice(0, 16).map(({ w, pos, m }) => ({ w, pos, m })),
      chronic_hard_words: payload.chronicHard.map(({ w, pos, m }) => ({ w, pos, m })),
      fuzzy_words: payload.fuzzyWords.map(({ w, pos, m }) => ({ w, pos, m })),
      mastered_words: payload.masteredWords.map(({ w }) => w),
    }, activeModel, null, null, { thinking: 'high' });

    if (!out || typeof out !== 'object') return;

    const byWord = new Map((data?.vocab || []).map(v => [String(v.w || '').toLowerCase(), { ...v, uid: v.uid || ('v_' + v.r) }]));
    const isMastered = (uid) => Boolean(prog.mastered?.[uid] || prog.done?.[uid] || prog.srs?.[uid]?.firstDay);
    const tierOf = (it) => prog.wrong?.[it.uid] ? 'no' : (prog.fuzzy?.[it.uid] ? 'mid' : (isMastered(it.uid) ? 'ok' : 'fresh'));
    const resolveItem = (w, pos, m, idx) => {
      const hit = byWord.get(String(w || '').toLowerCase());
      if (hit) return hit;
      return { w: String(w || 'word'), p: String(pos || ''), pos: String(pos || ''), m: String(m || '核心语境词'), uid: 'ai_' + idx };
    };

    if (plan.upgradeA && Array.isArray(out.secA) && out.secA.length >= 4) {
      const LETTERS = 'ABCDEFGHIJKLMNO';
      const rawBank = [];
      const seenBank = new Set();
      const secARaw = out.secA.slice(0, 8);
      secARaw.forEach((s, idx) => {
        const ansWord = String(s.ans || s.base || '').trim();
        const item = resolveItem(s.base || ansWord, s.pos, s.mean, 'ua' + idx);
        if (ansWord && !seenBank.has(ansWord.toLowerCase())) {
          seenBank.add(ansWord.toLowerCase());
          rawBank.push({ word: ansWord, base: item.w, pos: s.pos || formatPos(item), mean: s.mean || item.m, uid: item.uid });
        }
      });
      for (const d of (Array.isArray(out.distractors) ? out.distractors : [])) {
        if (rawBank.length >= 12) break;
        const w = String(d?.word || d?.base || '').trim();
        if (!w || seenBank.has(w.toLowerCase())) continue;
        seenBank.add(w.toLowerCase());
        const item = resolveItem(d.base || w, d.pos, d.mean, 'ud' + rawBank.length);
        rawBank.push({ word: w, base: item.w, pos: d.pos || formatPos(item), mean: d.mean || item.m, uid: item.uid });
      }
      for (let i = rawBank.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rawBank[i], rawBank[j]] = [rawBank[j], rawBank[i]];
      }
      rawBank.forEach((bw, idx) => { bw.letter = LETTERS[idx]; });
      const secAItems = [];
      const secAParagraphs = [[], []];
      const halfA = Math.ceil(secARaw.length / 2);
      secARaw.forEach((s, idx) => {
        const qnum = 26 + idx;
        const ansWord = String(s.ans || s.base || '').trim();
        const item = resolveItem(s.base || ansWord, s.pos, s.mean, 'ua' + idx);
        const bw = rawBank.find(x => x.word.toLowerCase() === ansWord.toLowerCase());
        const before = String(s.before || '');
        const after = String(s.after || '');
        secAItems.push({
          qnum, item, tier: tierOf(item),
          sentence: `${before}${ansWord}${after}`, cn: String(s.cn || ''),
          matchedForm: ansWord, before, after, ansLetter: bw ? bw.letter : 'A',
        });
        secAParagraphs[idx < halfA ? 0 : 1].push({ idx, qnum, lead: '', before, after });
      });
      paper.secAItems = secAItems;
      paper.secAParagraphs = secAParagraphs;
      paper.bankWords = rawBank;
    }

    if (plan.upgradeB && Array.isArray(out.secBParas) && out.secBParas.length && Array.isArray(out.secBQuestions) && out.secBQuestions.length) {
      paper.secBParas = out.secBParas.slice(0, 6).map((p, pi) => ({
        label: String(p.label || 'ABCDEF'[pi] || String(pi + 1)).trim().toUpperCase()[0] || 'A',
        en: String(p.en || p.text || '').trim(),
        cn: String(p.cn || '').trim(),
        pivot: String(p.pivot || '').trim(),
      })).filter(x => x.en);
      paper.secBQuestions = out.secBQuestions.slice(0, 5).map((q, idx) => ({
        qnum: 36 + idx,
        stmt: String(q.stmt || q.statement || '').trim(),
        ans: String(q.ans || q.answer || 'A').trim().toUpperCase()[0] || 'A',
        word: String(q.word || '').trim(),
        cn: String(q.cn || '').trim(),
        hint: String(q.hint || '').trim(),
      })).filter(x => x.stmt);
    }

    let newSecCMap = null;
    if (plan.upgradeC && Array.isArray(out.secCParas) && out.secCParas.length && Array.isArray(out.secCQuestions) && out.secCQuestions.length) {
      newSecCMap = [];
      paper.secCParagraphs = out.secCParas.slice(0, 4).map((para, pi) => {
        const arr = Array.isArray(para) ? para : (para?.text ? [{ en: para.text, cn: para.cn || '', pivot: para.pivot || '' }] : []);
        return arr.map((seg, si) => {
          const en = String(seg.en || seg.text || '').trim();
          const cn = String(seg.cn || '').trim();
          if (en && cn) newSecCMap.push({ en, cn, isBlank: false, qnum: 46 + pi, order: 100 + pi * 10 + si });
          return { lead: '', sent: en, cn, word: String(seg.pivot || '').trim(), qnum: 46 + pi };
        }).filter(x => x.sent);
      }).filter(p => p.length);
      paper.secCQuestions = out.secCQuestions.slice(0, 5).map((q, idx) => {
        const qnum = 46 + idx;
        const item = resolveItem(q.word || q.pivot, q.pos, q.mean, 'uc' + idx);
        const ans = String(q.ans || q.answer || 'A').trim().toUpperCase()[0] || 'A';
        const opts = (q.options || []).slice(0, 4).map((txt, oi) => {
          const lt = 'ABCD'[oi];
          return { letter: lt, text: String(txt || '').replace(/^[A-D][\.\)\s]+/, ''), ok: lt === ans, uid: item.uid };
        });
        return {
          qnum, paraNum: Number(q.paraNum) || 1, item, tier: tierOf(item),
          stem: `${qnum}. ${String(q.stem || '').replace(/^\d+[\.\s]+/, '')}`,
          options: opts, ansLetter: ans, sent: String(q.sent || ''), cn: String(q.cn || ''),
        };
      });
    }

    if (plan.upgradeT && Array.isArray(out.secDTrans) && out.secDTrans.length) {
      const existing = Array.isArray(paper.secDTrans) ? paper.secDTrans.slice() : [];
      if (!existing.length) {
        paper.secDTrans = out.secDTrans.slice(0, 2).map((t, idx) => ({
          qnum: 51 + idx, kind: t.kind === 'long' || idx === 1 ? 'long' : 'short',
          word: String(t.word || ''), pos: String(t.pos || ''), mean: String(t.mean || ''),
          en: String(t.en || '').trim(), cn: String(t.cn || '').trim(),
          keyPoints: Array.isArray(t.keyPoints) ? t.keyPoints.map(String) : [],
        })).filter(x => x.en);
      } else {
        let repIdx = 0;
        paper.secDTrans = existing.map(oldT => {
          if (!plan.openTransQnums.includes(oldT.qnum) || !out.secDTrans[repIdx]) return oldT;
          const nt = out.secDTrans[repIdx++];
          return {
            qnum: oldT.qnum, kind: oldT.kind,
            word: String(nt.word || ''), pos: String(nt.pos || ''), mean: String(nt.mean || ''),
            en: String(nt.en || '').trim() || oldT.en, cn: String(nt.cn || '').trim() || oldT.cn,
            keyPoints: Array.isArray(nt.keyPoints) ? nt.keyPoints.map(String) : oldT.keyPoints,
          };
        });
      }
    }

    if (plan.upgradeE && out.secEWriting && out.secEWriting.prompt) {
      paper.secEWriting = {
        title: String(out.secEWriting.title || '阶段实战写作').trim(),
        prompt: String(out.secEWriting.prompt || '').trim(),
      promptCn: String(out.secEWriting.prompt_cn || out.secEWriting.promptCn || '').trim(),
        targetWords: Array.isArray(out.secEWriting.targetWords) ? out.secEWriting.targetWords.map(String) : [],
        outline: Array.isArray(out.secEWriting.outline) ? out.secEWriting.outline.map(String) : [],
        sample: String(out.secEWriting.sample || '').trim(),
        milestoneDays: wm.completedDays,
      };
      prog.lastWritingMilestone = wm.milestone;
    }

    rebuildPaperSentenceMap(paper);
    if (newSecCMap) {
      paper.sentenceMap = paper.sentenceMap.filter(s => (s.order ?? 0) < 100).concat(newSecCMap);
    }

    const prevCnt = Number(paper.generatedAtCount || 0);
    paper.reachedThreshold = true;
    paper.updatedAtCount = items.length;
    paper.upgradedNotice = `已融入后续新刷词汇（${prevCnt} → ${items.length} 词），未作答题目已更新，已答题目完好保留`;
    paper.covered = [...new Set([...(paper.covered || []), ...newlyAdded.map(x => x.uid)])];
    paper.updatedAt = Date.now();
    saveState();

    if (typeof showKeyToast === 'function') {
      showKeyToast(`✨ 已达今日记忆阈值（${items.length} 词）！后台已更新未作答题目，你已选的答案完好保留`, 'ok');
    }
    if (state.subject === targetSid && state.vocabUI[targetSid]?.mode === 'reading' && activeReadingPaper?.id === paper.id) {
      renderCurrentSubject();
    }
  } catch (e) {
    if (!silent && typeof showKeyToast === 'function') {
      showKeyToast('增量更新阅读卷失败：' + (e?.message || '已保留原试卷'), 'mid');
    }
  } finally {
    aiReadingGenerating = false;
  }
}

function maybeAutoGenerateDailyReadingPaper() {
  if (aiReadingGenerating || !isVocabSubject()) return;
  if (typeof activeModel === 'undefined' || !activeModel || typeof personalModel !== 'function') return;
  const { prog, key, items, threshold } = readingPool();
  if (!prog || items.length < threshold) return;
  const existing = prog.papers?.[key];
  if (existing && existing.aiCohesive) {
    // If user generated today's paper BEFORE reaching threshold (e.g. 30/60) and now reached threshold (60/60),
    // silently upgrade ONLY unanswered sections while freezing every answered question intact!
    if (!existing.submitted && !existing.reachedThreshold) {
      const upKey = `${state.subject}|${key}|upgrade`;
      if (aiAutoGenAttemptedKeys.has(upKey)) return;
      aiAutoGenAttemptedKeys.add(upKey);
      setTimeout(() => upgradeAiReadingPaperPreservingAnswered(existing, { silent: true }), 450);
    }
    return;
  }
  const guardKey = `${state.subject}|${key}`;
  if (aiAutoGenAttemptedKeys.has(guardKey)) return;
  aiAutoGenAttemptedKeys.add(guardKey);
  setTimeout(() => generateFullAiReadingPaper({ silent: true }), 450);
}

function getWritingPaperLineMode() {
  const m = typeof state !== 'undefined' ? state.writingPaperStyle : 'single';
  return (m === 'four' || m === 'keyboard') ? m : 'single';
}

function setWritingPaperStyle(mode, focusTarget) {
  const next = (mode === 'four' || mode === 'keyboard') ? mode : 'single';
  if (typeof state !== 'undefined') {
    state.writingPaperStyle = next;
    if (typeof saveState === 'function') saveState();
  }
  renderCurrentSubject();
  if (next === 'keyboard') {
    requestAnimationFrame(() => {
      const el = focusTarget
        ? document.querySelector(focusTarget)
        : document.querySelector('#stage .cet-write-card textarea.cet-write-input, #stage .cet-trans-card textarea.cet-trans-input');
      if (el && typeof el.focus === 'function') el.focus();
    });
  }
}

function adjustLinedPaperRows(kind, qnum, delta) {
  if (!activeReadingPaper) return;
  if (!activeReadingPaper._rows) activeReadingPaper._rows = {};
  const key = kind === 'write' ? 'write' : ('t_' + qnum);
  const def = kind === 'write' ? 10 : (delta === 0 ? 3 : 3);
  const cur = Number(activeReadingPaper._rows[key]) || (kind === 'write' ? 10 : 3);
  const next = delta === 0
    ? (kind === 'write' ? 10 : 3)
    : Math.max(kind === 'write' ? 8 : 3, Math.min(kind === 'write' ? 24 : 10, cur + delta));
  activeReadingPaper._rows[key] = next;
  saveState();
  renderCurrentSubject();
}

function renderWritingSchemeAGradeHtml(paper) {
  const fb = paper?.aiSubjectiveFeedback?.writing;
  const essay = String(paper?.writingAnswer || '').trim();
  const wTask = paper?.secEWriting;
  if (!fb) {
    if (paper?._subjectiveGrading && essay.length >= 15) {
      return `<div class="wg-grading-wait">⏳ AI 名师正在逐句红笔精批你的作文并生成四维诊断报告…</div>`;
    }
    return '';
  }

  const score = Number(fb.score);
  const maxScore = Number(fb.max) || 15;
  const scoreTxt = Number.isFinite(score) ? (Number.isInteger(score) ? String(score) : score.toFixed(1)) : '--';
  const band = fb.band || (score >= 13 ? '一档 · 优秀' : score >= 10.5 ? '二档 · 良好' : score >= 8 ? '三档 · 合格' : '四档 · 待提升');
  const dims = fb.dims || {};
  const dimItems = [
    { label: '内容切题', val: Number(dims.content), max: 4 },
    { label: '词汇表达', val: Number(dims.vocab), max: 4 },
    { label: '语法准确', val: Number(dims.grammar), max: 4 },
    { label: '结构连贯', val: Number(dims.cohesion), max: 3 },
  ].filter(d => Number.isFinite(d.val));

  const targets = Array.isArray(wTask?.targetWords) ? wTask.targetWords : [];
  const essayLow = essay.toLowerCase();
  const targetStatus = targets.map(w => {
    const clean = String(w || '').trim();
    const stem = clean.toLowerCase().replace(/(?:ing|ed|es|s)$/, '');
    const hit = clean && (essayLow.includes(clean.toLowerCase()) || (stem.length >= 4 && essayLow.includes(stem)));
    return { w: clean, hit };
  }).filter(x => x.w);
  const hitCount = targetStatus.filter(x => x.hit).length;

  const rawAnns = Array.isArray(fb.annotations) ? fb.annotations.filter(a => a && a.original) : [];
  // Build safe non-overlapping inline highlighted paragraphs on user's essay
  const matchedAnns = [];
  let essayMarkupHtml = '';
  if (essay) {
    const spans = [];
    rawAnns.forEach((ann, idx) => {
      const needle = String(ann.original || '').trim();
      if (!needle) return;
      let pos = essay.indexOf(needle);
      if (pos < 0) pos = essay.toLowerCase().indexOf(needle.toLowerCase());
      if (pos < 0) return;
      const end = pos + needle.length;
      if (spans.some(s => pos < s.end && end > s.start)) return;
      const type = ['err', 'up', 'good'].includes(ann.type) ? ann.type : 'up';
      const item = { ...ann, type, start: pos, end, idx: matchedAnns.length };
      spans.push(item);
      matchedAnns.push(item);
    });
    spans.sort((a, b) => a.start - b.start);

    // Split into paragraphs while preserving inline spans
    let cursor = 0;
    let rich = '';
    for (const sp of spans) {
      if (sp.start > cursor) rich += esc(essay.slice(cursor, sp.start));
      const origText = esc(essay.slice(sp.start, sp.end));
      const selCls = sp.idx === 0 ? ' selected' : '';
      if (sp.type === 'err') {
        const corr = sp.correction ? `<ins>${esc(sp.correction)}</ins>` : '';
        rich += `<span class="wg-mk wg-mk-err${selCls}" data-wg-ann="${sp.idx}" onclick="selectWritingAnnotation(${sp.idx}, this)"><del>${origText}</del>${corr}</span>`;
      } else if (sp.type === 'good') {
        rich += `<span class="wg-mk wg-mk-good${selCls}" data-wg-ann="${sp.idx}" onclick="selectWritingAnnotation(${sp.idx}, this)">${origText}</span>`;
      } else {
        rich += `<span class="wg-mk wg-mk-up${selCls}" data-wg-ann="${sp.idx}" onclick="selectWritingAnnotation(${sp.idx}, this)">${origText}</span>`;
      }
      cursor = sp.end;
    }
    if (cursor < essay.length) rich += esc(essay.slice(cursor));
    essayMarkupHtml = rich.split(/\n+/).filter(p => p.trim()).map(p => `<p>${p}</p>`).join('');
  }
  window.__wgAnnotations = matchedAnns.length ? matchedAnns : rawAnns.map((a, idx) => ({ ...a, idx }));

  const firstAnn = window.__wgAnnotations[0] || null;
  const renderNoteCard = (a) => {
    if (!a) return '';
    const t = ['err', 'up', 'good'].includes(a.type) ? a.type : 'up';
    const tagTxt = t === 'err' ? '语法/拼写硬伤' : (t === 'good' ? '考场亮点加分' : '表达可升格');
    return `
      <div class="wg-note-head">
        <span class="wg-note-badge ${t}">${tagTxt}</span>
        <span>${esc(a.title || a.original || '')}${a.correction ? `（${esc(a.original)} → ${esc(a.correction)}）` : ''}</span>
      </div>
      ${a.reason ? `<div class="wg-note-body">${esc(a.reason)}</div>` : ''}
      ${a.upgrade ? `<div class="wg-note-up">✨ 考场高分写法：${esc(a.upgrade)}</div>` : ''}`;
  };

  return `
    <div class="wg-report">
      <div class="wg-dash">
        <div class="wg-ring">
          <div class="wg-score">${esc(scoreTxt)} <small>/ ${maxScore}</small></div>
          <div class="wg-band">${esc(band)}</div>
        </div>
        <div class="wg-dims">
          ${dimItems.map(d => `
            <div class="wg-dim">
              <div class="wg-dim-lbl"><span>${d.label}</span><span>${d.val} / ${d.max}</span></div>
              <div class="wg-dim-bar"><div class="wg-dim-fill" style="width:${Math.min(100, Math.round(d.val * 100 / d.max))}%"></div></div>
            </div>`).join('')}
          ${targetStatus.length ? `
            <div class="wg-hits">
              <b>加分词命中（${hitCount}/${targetStatus.length}）：</b>
              ${targetStatus.map(x => `<span class="wg-hit-chip ${x.hit ? 'hit' : 'miss'}">${x.hit ? '✓' : '○'} ${esc(x.w)}</span>`).join('')}
            </div>` : ''}
          ${(fb.summary || fb.comment) ? `<div class="wg-summary"><b>✨ 总体评语：</b>${esc(fb.summary || fb.comment)}</div>` : ''}
        </div>
      </div>

      ${essayMarkupHtml ? `
        <div class="wg-legend">
          <div class="wg-legend-items">
            <span><i style="background:#DC2626"></i>红删绿改 = 硬伤必改</span>
            <span><i style="background:#7C3AED"></i>紫虚线 = 表达可升格</span>
            <span><i style="background:#D97706"></i>金高光 = 亮点加分</span>
          </div>
          ${window.__wgAnnotations.length ? '<span>👆 点击彩色标注查看深度批注</span>' : ''}
        </div>
        <div class="wg-essay-box">${essayMarkupHtml}</div>` : ''}

      ${firstAnn ? `<div class="wg-note-card" id="wgActiveNoteCard">${renderNoteCard(firstAnn)}</div>` : ''}
      ${(!firstAnn && fb.improved) ? `<div class="wg-note-card"><div class="wg-note-up" style="margin-top:0">✨ 高分升格示范：${esc(fb.improved)}</div></div>` : ''}
    </div>`;
}

function selectWritingAnnotation(idx, el) {
  const list = window.__wgAnnotations || [];
  const a = list[idx];
  if (!a) return;
  document.querySelectorAll('.wg-mk.selected').forEach(m => m.classList.remove('selected'));
  if (el) el.classList.add('selected');
  const box = document.getElementById('wgActiveNoteCard');
  if (!box) return;
  const t = ['err', 'up', 'good'].includes(a.type) ? a.type : 'up';
  const tagTxt = t === 'err' ? '语法/拼写硬伤' : (t === 'good' ? '考场亮点加分' : '表达可升格');
  box.innerHTML = `
    <div class="wg-note-head">
      <span class="wg-note-badge ${t}">${tagTxt}</span>
      <span>${esc(a.title || a.original || '')}${a.correction ? `（${esc(a.original)} → ${esc(a.correction)}）` : ''}</span>
    </div>
    ${a.reason ? `<div class="wg-note-body">${esc(a.reason)}</div>` : ''}
    ${a.upgrade ? `<div class="wg-note-up">✨ 考场高分写法：${esc(a.upgrade)}</div>` : ''}`;
}

function renderReadingExamHtml(paper) {
  if (!paper) {
    return `<div class="done-box"><h2>词量不足，暂无法生成阅读卷</h2><p>请先背诵或切换到包含至少 6 个单词的词表分组。</p></div>`;
  }
  const usedLetters = new Set(Object.values(paper.answersA));
  const sub = paper.submitted;
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel;
  const isShowcase = Boolean(paper.isShowcase);

  const scoreHtml = sub ? `
    <div class="cet-score-banner">
      <div class="cet-score-big">${paper.score.right} / ${paper.score.total}（${paper.score.pct}%）</div>
      ${paper.score.xpTotal > 0 ? `<div class="pe-xp-banner" style="margin:6px 0 6px">🏆 已计入成就墙：${paper.score.xpWords} 个核心词 · +${paper.score.xpTotal} 经验</div>` : ''}
      <div style="font-size:12.5px;color:var(--muted);margin:4px 0 10px">
        ${isShowcase
          ? '体验卷成绩不会改动你的词库错词本；<b>点击任意红/绿空位或选项即可弹出该题详解</b>，也可点顶部「对答案」在侧栏对照！'
          : '绿色为答对、红色为答错，错词已自动加入「错词本」；<b>点击任意红/绿空位或选项即可弹出该题详解</b>，也可点顶部「对答案」在侧栏对照！'}
      </div>
      ${isShowcase
        ? `<button class="primary-btn" onclick="${hasAi ? 'generateFullAiReadingPaper()' : 'openAISetup()'}">${hasAi ? '✨ 让 AI 现写今日专属原创卷' : '🔑 绑定 AI 解锁每日原创卷'}</button>
           <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="openShowcaseReadingPaper(true)">↺ 重做本体验卷</button>`
        : `<button class="primary-btn" onclick="generateFullAiReadingPaper()">✨ AI 再出一套新阅读卷</button>
           <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="state.vocabUI[state.subject].mode='card';saveState();renderCurrentSubject()">返回刷卡</button>`}
    </div>` : "";

  const xrayLine = text => `<span class="rs-xray-tag">译</span>${esc(text)}`;
  const renderXrayBlock = (lines) => {
    const cleanLines = (lines || []).filter(Boolean);
    if (!cleanLines.length) return '';
    return `<div class="rs-xray-cn" aria-hidden="true"><div>${cleanLines.map(t => `<p class="rs-xray-line">${xrayLine(t)}</p>`).join('')}</div></div>`;
  };

  // Keep the original paragraph and its selectable words in place in both modes.
  const renderSentence = (englishHtml, cn) => {
    const translation = cn ? `<span class="rs-xray-cn rs-sentence-cn"><span class="rs-xray-line">${xrayLine(cn)}</span></span>` : '';
    return `<span class="rs-sentence">${englishHtml}</span>${translation}`;
  };
  const renderPassageText = (en, cn, pivot, prefix) => {
    const highlight = text => pivot
      ? highlightWordInEx(text, pivot).replace(/<b>(.*?)<\/b>/, '<span class="cet-pivot">$1</span>')
      : esc(text);
    // Section B and older papers may only have paragraph-level pairs. If the
    // sentence counts differ, keep that translation intact instead of guessing.
    if (cn && typeof Intl.Segmenter === 'function' && /[.!?]\s+\S/.test(en)) {
      const sentences = (text, lang) => Array.from(
        new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text), part => part.segment.trim()
      );
      const original = sentences(en, 'en');
      const translated = sentences(cn, 'zh');
      if (original.length > 1 && original.length === translated.length) {
        return original.map((s, i) => renderSentence((i ? '' : prefix) + highlight(s), translated[i])).join(' ');
      }
    }
    return renderSentence(prefix + highlight(en), cn);
  };

  const maskSecACnForXray = (b) => {
    if (!b || !b.cn) return '';
    if (sub) return String(b.cn);
    if (typeof window.__rsMaskBlankCn === 'function') {
      const m = window.__rsMaskBlankCn(b.cn, b.item?.m || '');
      if (m && m.masked) return m.text;
    }
    return `（第 ${b.qnum} 空所在句含待填空位，交卷后显示完整译文）`;
  };

  const selfMap = paper.selfGradeMap || {};
  const secAParaHtml = paper.secAParagraphs.map(para => {
    if (!para.length) return "";
    const body = para.map(seg => {
      const b = paper.secAItems[seg.idx];
      const picked = paper.answersA[b.qnum];
      let cls = "cet-blank";
      let label = `___${b.qnum}___`;
      if (sub) {
        const isOk = evaluateReadingItemCorrect(picked, b.ansLetter, selfMap[b.qnum]);
        cls += isOk ? " ok graded-hit" : " bad graded-hit";
        label = isOk ? `${b.qnum}. ${b.ansLetter}) ${b.matchedForm}` : `${b.qnum}. ${picked || "空"} → ${b.ansLetter}) ${b.matchedForm}`;
      } else if (picked) {
        const bw = paper.bankWords.find(x => x.letter === picked);
        cls += (activeBlankIdx === seg.idx ? " active" : " filled");
        label = `${b.qnum}. ${picked}) ${bw ? bw.word : ""}`;
      } else if (activeBlankIdx === seg.idx) {
        cls += " active";
      }
      const en = `${esc(seg.lead)}${esc(seg.before)}<span class="${cls}" data-sec="A" data-qnum="${b.qnum}" onclick="selectReadingBlank(${seg.idx}, this)">${esc(label)}</span>${esc(seg.after)}`;
      return renderSentence(en, maskSecACnForXray(b));
    }).join(" ");
    return `<p>${body}</p>`;
  }).join("");

  const bankHtml = `
    <div class="cet-bank">
      ${paper.bankWords.map(bw => {
        const isUsed = !sub && usedLetters.has(bw.letter);
        return `
        <div class="cet-bank-item ${isUsed ? 'used' : ''}" title="${isUsed ? '再次点击可取消选中该词' : '点击填入当前高亮空'}" onclick="pickBankWord('${bw.letter}')">
          <b>${bw.letter})</b>${esc(bw.word)}
        </div>`;
      }).join("")}
    </div>`;

  const secCParaHtml = paper.secCParagraphs.map((para, pi) => {
    if (!para || !para.length) return "";
    const text = para.map((seg, si) => {
      const prefix = (si ? '' : `<b>[P${pi + 1}]</b> `) + esc(seg.lead || '');
      // Older generated papers kept some translations only in the lookup map.
      const cn = seg.cn || paper.sentenceMap?.find(s => !s.isBlank && s.en === seg.sent)?.cn
        || paper.secCQuestions.find(q => q.sent === seg.sent)?.cn;
      return renderPassageText(seg.sent, cn, seg.word, prefix);
    }).join(" ");
    return `<p>${text}</p>`;
  }).join("");

  const secCQHtml = paper.secCQuestions.map(q => {
    const picked = paper.answersC[q.qnum];
    const isOk = evaluateReadingItemCorrect(picked, q.ansLetter, selfMap[q.qnum]);
    const verdictHtml = sub
      ? (isOk
        ? `<span class="cet-q-verdict ok">✓ 答对</span>`
        : (picked ? `<span class="cet-q-verdict bad">✕ 答错（你选 ${esc(picked)}）</span>` : `<span class="cet-q-verdict bad">✕ 未作答</span>`))
      : '';
    const tierBadge = isShowcase ? ""
                    : (q.tier === "no" ? `<span class="badge wrong" style="margin-left:6px">重点·不认识词</span>`
                    : (q.tier === "mid" ? `<span class="badge rev" style="margin-left:6px">强化·模糊词</span>` : ""));
    return `
      <div class="cet-q-block" data-sec="C" data-qnum="${q.qnum}">
        <div class="cet-q-stem">${esc(q.stem.replace(/<\/?u>/g, ''))}${tierBadge}${verdictHtml}</div>
        ${q.stemCn ? renderXrayBlock([q.stemCn]) : ''}
        ${q.options.map(o => {
          let cls = "cet-opt";
          if (sub) {
            if (o.ok) cls += " ok graded-hit";
            else if (picked === o.letter && !o.ok) cls += " bad graded-hit";
            else cls += " graded-hit";
          } else if (picked === o.letter) cls += " sel";
          const optXray = o.cn ? `<div class="rs-xray-opt-cn" aria-hidden="true"><div><span>${esc(o.cn)}</span></div></div>` : '';
          return `<button class="${cls}" data-sec="C" data-qnum="${q.qnum}" onclick="pickReadingChoice(${q.qnum}, '${o.letter}', this)"><b>${o.letter})</b> ${esc(o.text)}${optXray}</button>`;
        }).join("")}
      </div>`;
  }).join("");

  const sm = paper.sourceMeta;
  const sourceBadgeHtml = sm && (sm.historySupCount > 0 || sm.deckSupCount > 0)
    ? `<span class="badge" style="background:var(--primary-soft);color:var(--primary)">⚡ 今日 ${sm.todayCount} 词${sm.historySupCount ? ` + 往期回捞 ${sm.historySupCount} 词` : ''}${sm.deckSupCount ? ` + 高频补齐 ${sm.deckSupCount} 词` : ''}</span>`
    : (sm && sm.srsBadge ? `<span class="badge" style="background:var(--primary-soft);color:var(--primary)">🧠 ${esc(sm.srsBadge)}</span>` : '');

  const secBParas = paper.secBParas || [];
  const secBQuestions = paper.secBQuestions || [];
  const secBLabels = secBParas.map(p => p.label);
  const secBHtml = (secBParas.length && secBQuestions.length) ? `
      <div class="cet-sec-title" data-rs-sec-anchor="B">Section B &nbsp; Paragraph Matching（文段信息匹配 · 第 36–${35 + secBQuestions.length} 题）</div>
      <div class="cet-dir">
        <b>Directions:</b> Match each statement below with the paragraph (${secBLabels.join(' / ')}) that contains the corresponding information.
      </div>
      <div class="cet-passage cet-match-paras">
        ${secBParas.map(p => {
          return `<p>${renderPassageText(p.en, p.cn, p.pivot, `<b>[${esc(p.label)}]</b> `)}</p>`;
        }).join('')}
      </div>
      <div class="cet-match-list">
        ${secBQuestions.map(q => {
          const picked = (paper.answersB || {})[q.qnum];
          const isOk = evaluateReadingItemCorrect(picked, q.ans, selfMap[q.qnum]);
          const verdictHtml = sub
            ? (isOk
              ? `<span class="cet-q-verdict ok">✓ 答对</span>`
              : (picked ? `<span class="cet-q-verdict bad">✕ 答错（你选 ${esc(picked)}，正解 ${esc(q.ans)}）</span>` : `<span class="cet-q-verdict bad">✕ 未作答（正解 ${esc(q.ans)}）</span>`))
            : '';
          return `
            <div class="cet-q-block cet-match-row" data-sec="B" data-qnum="${q.qnum}">
              <div class="cet-q-stem">${q.qnum}. ${esc(q.stmt)}${verdictHtml}</div>
              ${q.cn ? renderXrayBlock([q.cn]) : ''}
              <div class="cet-match-opts">
                ${secBLabels.map(lt => {
                  let cls = 'cet-match-btn';
                  if (sub) {
                    if (lt === q.ans) cls += ' ok graded-hit';
                    else if (picked === lt) cls += ' bad graded-hit';
                    else cls += ' graded-hit';
                  } else if (picked === lt) cls += ' sel';
                  return `<button type="button" class="${cls}" data-sec="B" data-qnum="${q.qnum}" onclick="pickReadingMatch(${q.qnum}, '${lt}', this)">${esc(lt)}</button>`;
                }).join('')}
              </div>
            </div>`;
        }).join('')}
      </div>` : '';

  const lineMode = getWritingPaperLineMode();
  const secDTrans = paper.secDTrans || [];
  const secDHtml = secDTrans.length ? `
      <div class="cet-sec-title" data-rs-sec-anchor="T">Section D &nbsp; Translation（短句与长难句精译 · 第 51–${50 + secDTrans.length} 题）</div>
      <div class="cet-dir">
        <b>Directions:</b> Translate the following sentences accurately. You may handwrite directly on the lined paper below or type into the box.
      </div>
      <div class="cet-trans-list">
        ${secDTrans.map(t => {
          const val = (paper.answersTrans || {})[t.qnum] || '';
          const aiFb = (paper.aiSubjectiveFeedback?.trans || []).find(x => Number(x.qnum) === t.qnum);
          const isZhToEn = t.dir === 'zh2en' || /[\u4e00-\u9fff]/.test(String(t.en || ''));
          const isKb = lineMode === 'keyboard';
          const tLineCls = (isZhToEn && lineMode === 'four') ? 'mode-four' : 'mode-single';
          const defaultRows = t.kind === 'long' ? 4 : 3;
          const rows = Number(paper._rows?.['t_' + t.qnum]) || defaultRows;
          const sheetH = rows * 36 + 14;
          const transBodyHtml = isKb
            ? `<textarea class="cet-trans-input rs-lined-ta mode-single" rows="${rows}" style="min-height:${sheetH}px" placeholder="键盘输入译文…" oninput="setReadingTransAnswer(${t.qnum}, this.value)">${esc(val)}</textarea>`
            : `<div class="cet-trans-input rs-lined-paper ${tLineCls}" style="min-height:${sheetH}px" aria-label="翻译横线手写纸">${val ? `<div class="rs-lined-readonly-txt">${esc(val)}</div>` : `<span class="rs-lined-ph">请用顶部「答题笔」手写译文（需打字请切至「键盘输入」）</span>`}</div>`;
          return `
            <div class="cet-q-block cet-trans-card" data-sec="T" data-qnum="${t.qnum}">
              <div class="cet-trans-head">
                <span class="cet-trans-tag ${t.kind === 'long' ? 'long' : 'short'}">${t.kind === 'long' ? '长难句精译' : '核心短句翻译'}</span>
                <span class="cet-trans-num">第 ${t.qnum} 题</span>
                ${aiFb ? `<span class="cet-q-verdict ok">AI 评分 ${esc(aiFb.score)}/${esc(aiFb.max || 10)}</span>` : ''}
                <div class="rs-line-seg" style="margin-left:auto">
                  <button type="button" class="${(!isKb && (!isZhToEn || lineMode==='single'))?'active':''}" onclick="setWritingPaperStyle('single')">真题单横线</button>
                  ${isZhToEn ? `<button type="button" class="${lineMode==='four'?'active':''}" onclick="setWritingPaperStyle('four')">英文四线三格</button>` : ''}
                  <button type="button" class="${isKb?'active':''}" onclick="setWritingPaperStyle('keyboard', '#stage .cet-trans-card[data-qnum=\\'${t.qnum}\\'] textarea.cet-trans-input')">键盘输入</button>
                </div>
              </div>
              <div class="cet-trans-en">${esc(t.en)}</div>
              ${sub
                ? (t.cn ? renderXrayBlock([t.cn]) : '')
                : renderXrayBlock(['🛡️ 翻译题防剧透保护：提交试卷后此处将同步展开参考译文（生词仍可点击上方单词单独查译）'])}
              <div class="rs-lined-sheet compact">
                ${transBodyHtml}
                <div class="rs-lined-foot">
                  <span>📝 翻译答题纸 · ${rows} 行${isKb ? '（键盘输入模式）' : '（纯手写横线纸 · 不唤起系统输入法）'}</span>
                  <button type="button" class="rs-lined-btn" onclick="adjustLinedPaperRows('trans', ${t.qnum}, 2)">＋ 加 2 行</button>
                </div>
              </div>
              ${sub ? `
                <div class="cet-trans-ref">
                  <div><b>参考译文：</b>${esc(t.cn)}</div>
                  ${t.keyPoints?.length ? `<div class="cet-trans-kp"><b>踩分要点：</b>${t.keyPoints.map(k => `<span>${esc(k)}</span>`).join('')}</div>` : ''}
                  ${aiFb?.comment ? `<div class="cet-trans-ai"><b>✨ AI 阅卷点评：</b>${esc(aiFb.comment)}</div>` : ''}
                </div>` : ''}
            </div>`;
        }).join('')}
      </div>` : '';

  const writeRows = Number(paper._rows?.write) || 10;
  const writeGutterHtml = Array.from({ length: writeRows }, (_, idx) => {
    const i = idx + 1;
    let label = String(i), cls = '';
    if (i === 4) { label = '~60词'; cls = 'milestone'; }
    else if (i === 8) { label = '~120词'; cls = 'milestone'; }
    else if (i === 10) { label = '~150词'; cls = 'milestone'; }
    return `<div class="rs-lined-grow ${cls}">${label}</div>`;
  }).join('');

  const writeSheetH = writeRows * 36 + 18;
  const writeIsKb = lineMode === 'keyboard';
  const writeVal = paper.writingAnswer || '';
  const writeAreaHtml = writeIsKb
    ? `<textarea class="cet-write-input rs-lined-ta mode-single" rows="${writeRows}" style="min-height:${writeSheetH}px" placeholder="键盘输入英文作文（120–160 词）…" oninput="setReadingWritingAnswer(this.value)">${esc(writeVal)}</textarea>`
    : `<div class="cet-write-input rs-lined-paper ${lineMode==='four'?'mode-four':'mode-single'}" style="min-height:${writeSheetH}px" aria-label="作文横线手写纸">${writeVal ? `<div class="rs-lined-readonly-txt">${esc(writeVal)}</div>` : `<span class="rs-lined-ph">请用顶部「答题笔」手写英文作文（需打字请切至「键盘输入」）</span>`}</div>`;

  const secEHtml = paper.secEWriting ? `
      <div class="cet-sec-title" data-rs-sec-anchor="E">Section E &nbsp; Writing（${isShowcase ? '官方实战写作体验' : '满 5 个达标日解锁 · 阶段实战写作'}）</div>
      <div class="cet-write-card" data-sec="E">
        <div class="cet-write-head-row">
          <div class="cet-write-title" style="margin-bottom:0">✍️ ${esc(paper.secEWriting.title || '阶段实战写作')}</div>
          <div class="cet-write-head-acts">
            <div class="rs-line-seg">
              <button type="button" class="${lineMode==='single'?'active':''}" onclick="setWritingPaperStyle('single')">真题单横线</button>
              <button type="button" class="${lineMode==='four'?'active':''}" onclick="setWritingPaperStyle('four')">英文四线三格</button>
              <button type="button" class="${lineMode==='keyboard'?'active':''}" onclick="setWritingPaperStyle('keyboard', '#stage .cet-write-card textarea.cet-write-input')">键盘输入</button>
            </div>
            <button type="button" class="rs-wz-open-btn" onclick="openWritingZoomStudio()" title="全屏放大写作区，大行距沉浸手写/打字">⤢ 放大书写</button>
          </div>
        </div>
        <div class="cet-write-prompt">${esc(paper.secEWriting.prompt)}</div>
        ${paper.secEWriting.promptCn ? renderXrayBlock([paper.secEWriting.promptCn]) : ''}
        ${paper.secEWriting.targetWords?.length ? `
          <div class="cet-write-targets">
            <b>建议融入加分词：</b>${paper.secEWriting.targetWords.map(w => `<span>${esc(w)}</span>`).join('')}
          </div>` : ''}
        ${paper.secEWriting.outline?.length ? `
          <div class="cet-write-outline">
            <b>审题提纲：</b>${paper.secEWriting.outline.map((o, i) => `${i + 1}. ${esc(o)}`).join(' · ')}
          </div>` : ''}
        <div class="rs-lined-sheet">
          <div class="rs-lined-body">
            <div class="rs-lined-gutter" aria-hidden="true">${writeGutterHtml}</div>
            ${writeAreaHtml}
          </div>
          <div class="rs-lined-foot">
            <span class="rs-write-foot-meta">📝 作文答题卡 · ${writeRows} 行${writeIsKb ? '（键盘输入模式）' : '（纯手写横线纸 · 不唤起系统输入法）'}</span>
            <div style="display:flex;gap:6px">
              <button type="button" class="rs-lined-btn" onclick="adjustLinedPaperRows('write', 0, 4)">＋ 加 4 行</button>
              ${writeRows > 10 ? `<button type="button" class="rs-lined-btn" onclick="adjustLinedPaperRows('write', 0, 0)">还原 10 行</button>` : ''}
            </div>
          </div>
        </div>
        ${sub ? `
          ${renderWritingSchemeAGradeHtml(paper)}
          ${paper.secEWriting.sample ? `
            <details class="wg-sample-fold">
              <summary>📖 展开高分参考范文</summary>
              <div class="wg-sample-body">${esc(paper.secEWriting.sample)}</div>
            </details>` : ''}` : ''}
      </div>` : '';

  return `
    <div class="cet-paper">
      <button type="button" class="rs-expand-btn" onclick="toggleReadingStudio()" title="展开全屏做卷与卷面手写（收起左右侧栏）" aria-label="展开全屏阅读卷">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="15 3 21 3 21 9"></polyline>
          <polyline points="9 21 3 21 3 15"></polyline>
          <polyline points="21 15 21 21 15 21"></polyline>
          <polyline points="3 9 3 3 9 3"></polyline>
          <line x1="21" y1="3" x2="14" y2="10"></line>
          <line x1="3" y1="21" x2="10" y2="14"></line>
          <line x1="21" y1="21" x2="14" y2="14"></line>
          <line x1="3" y1="3" x2="10" y2="10"></line>
        </svg>
      </button>
      <div class="cet-hdr">
        <div class="cet-part">Part III &nbsp; Reading Comprehension</div>
        <div class="cet-sub">${isShowcase
          ? `${esc(paper.subjectName)} · ${esc((paper.showcaseTag || '官方体验卷').replace(/精装修/g, ''))}${paper.showcaseTitle ? ` · 《${esc(paper.showcaseTitle)}》` : ''}`
          : `${esc(paper.subjectName)} · ${esc(paper.tabTitle)}${paper.aiTitle ? ` · 《${esc(paper.aiTitle)}》` : ''}`}</div>
        <div class="cet-weight-bar">
          ${isShowcase
            ? `${hasAi
                 ? `<button type="button" class="pill-btn" style="padding:3px 11px;font-size:11.5px" ${aiReadingGenerating ? 'disabled' : ''} onclick="generateFullAiReadingPaper()">${aiReadingGenerating ? '⏳ AI 原创出卷中…' : '✨ 让 AI 按今日生词现写新卷'}</button>`
                 : `<button type="button" class="pill-btn" style="padding:3px 11px;font-size:11.5px;color:var(--primary);border-color:rgba(37,99,235,.32)" onclick="openAISetup()">🔑 绑定 AI 解锁原创定制试卷及手写答案自动批改</button>`}`
            : `${sourceBadgeHtml}
               ${paper.stats.no > 0 ? `<span class="badge wrong">不认识重点 ${paper.stats.no} 处</span>` : ''}
               ${paper.stats.mid > 0 ? `<span class="badge rev">模糊强化 ${paper.stats.mid} 处</span>` : ''}
               ${paper.stats.ok > 0 ? `<span class="badge new">已掌握串联 ${paper.stats.ok} 处</span>` : ''}
               ${(paper.stats.fresh || 0) > 0 ? `<span class="badge" style="background:var(--bg);color:var(--muted)">高频新词 ${paper.stats.fresh} 处</span>` : ''}
               ${paper.aiCohesive ? `<span class="badge" style="background:rgba(16,185,129,0.14);color:#047857">✨ AI 连贯原创卷</span>` : ''}
               ${paper.upgradedNotice ? `<span class="badge" style="background:rgba(37,99,235,0.12);color:var(--primary)" title="${esc(paper.upgradedNotice)}">🔄 已融新词更新未答题目</span>` : ''}
               ${hasAi ? `<button type="button" class="pill-btn" style="padding:2px 9px;font-size:11px" ${aiReadingGenerating ? 'disabled' : ''} onclick="generateFullAiReadingPaper()">${aiReadingGenerating ? '⏳ AI 现写中…' : '✨ AI 重写一套新卷'}</button>` : ''}`}
        </div>
      </div>

      ${scoreHtml}

      ${paper.secAItems.length ? `<div class="cet-sec-title" data-rs-sec-anchor="A">Section A &nbsp; Banked Cloze（选词填空 · 第 26–${25 + paper.secAItems.length} 题）</div>
      <div class="cet-dir">
        <b>Directions:</b> In this section, there is a passage with ${paper.secAItems.length} blanks. Select one word for each blank from the word bank below. Click any blank, then tap a choice letter (A–${paper.bankWords[paper.bankWords.length - 1]?.letter || "L"}) to fill it in.
      </div>
      <div class="cet-passage">${secAParaHtml}</div>
      ${bankHtml}` : ''}

      ${secBHtml}

      <div class="cet-sec-title" data-rs-sec-anchor="C">Section C &nbsp; Careful Reading（仔细阅读 · 第 46–${45 + paper.secCQuestions.length} 题）</div>
      <div class="cet-dir">
        <b>Directions:</b> Questions 46 to ${45 + paper.secCQuestions.length} are based on the following passage. Pay close attention to the highlighted pivot words — understanding them is the key to choosing the correct answer.
      </div>
      <div class="cet-passage">${secCParaHtml}</div>
      ${secCQHtml}
      ${secDHtml}
      ${secEHtml}
      ${extraReadingHtml(paper)}

      ${!sub ? `
        <div class="rs-submit-bar">
          <button type="button" class="primary-btn rs-submit-btn" onclick="submitReadingExam()">✅ 填入答案判分</button>
          ${hasAi
            ? `<button type="button" class="primary-btn rs-submit-btn rs-hw-grade-btn" onclick="recognizeReadingHandwrittenAnswers(true)">✍️ 手写答案判分</button>`
            : `<div class="rs-hw-tip-wrap">
                 <button type="button" class="rs-submit-btn rs-hw-grade-btn locked" aria-describedby="rsHwTipPop" onclick="event.stopPropagation();this.parentElement.classList.toggle('tip-open')">✍️ 手写答案判分</button>
                 <div class="rs-hw-tip-pop" id="rsHwTipPop" role="tooltip">
                   <div class="rs-hw-tip-txt">🔑 接入个人 AI API 后，可直接识别卷面手写的字母、勾选与翻译/写作译文并自动评分（兼容红笔自改卷面）。</div>
                   <button type="button" class="rs-hw-tip-link" onclick="event.stopPropagation();this.closest('.rs-hw-tip-wrap')?.classList.remove('tip-open');openAISetup()">去接入 AI →</button>
                 </div>
               </div>`}
          <button type="button" class="pill-btn rs-submit-sub-btn" onclick="toggleReadingAnswerPane('A')">📋 手动对全卷答案</button>
          ${isShowcase
            ? `<button type="button" class="pill-btn rs-submit-sub-btn rs-reset-btn" onclick="openShowcaseReadingPaper(true)">↺ 重置体验卷</button>`
            : (hasAi ? `<button type="button" class="pill-btn rs-submit-sub-btn rs-reset-btn" ${aiReadingGenerating ? 'disabled' : ''} onclick="generateFullAiReadingPaper()">✨ AI 换一套新卷</button>` : '')}
        </div>` : `
        <div style="text-align:center;margin-top:12px">
          ${isShowcase
            ? `<button class="primary-btn" onclick="${hasAi ? 'generateFullAiReadingPaper()' : 'openAISetup()'}">${hasAi ? '✨ 让 AI 现写今日专属原创卷' : '🔑 绑定 AI 解锁每日原创卷'}</button>
               <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="openShowcaseReadingPaper(true)">↺ 重做本体验卷</button>`
            : `<button class="primary-btn" onclick="generateFullAiReadingPaper()">✨ AI 再出一套新阅读卷</button>
               <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="state.vocabUI[state.subject].mode='card';saveState();renderCurrentSubject()">返回刷词</button>`}
        </div>`}
    </div>`;
}
