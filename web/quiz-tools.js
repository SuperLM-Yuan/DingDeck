// Read-only paper browsing is independent of the graded queue.
function scanQuizType(type) {
  const ui=state.quizUI[state.subject];
  ui.scanType=type;
  ui.scanSet='';
  setQuizView('scan');
}

window.lastScanItems = [];
window.scanInk = {
  active: false,
  subject: '',
  items: [],
  index: 0,
  savedQueue: [],
  visitedInkIds: new Set(),
  answeredIds: new Set(),
};

function setScanInkReviewExpand(expanded, animate = true) {
  if (!window.scanInk?.active) {
    document.body.classList.remove('ink-review-expand', 'ink-review-peek');
    return;
  }
  const want = !!expanded;
  const already = document.body.classList.contains('ink-review-expand') && !document.body.classList.contains('ink-review-peek');
  if (want === already) return;
  const apply = () => {
    document.body.classList.toggle('ink-review-expand', want);
    document.body.classList.remove('ink-review-peek');
    const btn = document.getElementById('inkExpandToggle');
    if (btn) btn.textContent = '⤢ 展开草稿';
  };
  if (animate && typeof animateInkSplitRatio === 'function') {
    animateInkSplitRatio(apply);
  } else {
    apply();
  }
}

function enterScanInkMode(startIdx = 0) {
  if (isVocabSubject()) return;
  const items = Array.isArray(window.lastScanItems) ? window.lastScanItems : [];
  if (!items.length) {
    if (typeof showKeyToast === 'function') showKeyToast('当前筛选结果为空，请先调整筛选条件', '');
    return;
  }
  clearQuizCorrectAutoTimer();
  clearQuizTransitions();
  if (typeof resetChoiceKeySession === 'function') resetChoiceKeySession();
  const idx = Math.max(0, Math.min(items.length - 1, Number(startIdx) || 0));
  window.scanInk = {
    active: true,
    subject: state.subject,
    items: items.slice(),
    index: idx,
    savedQueue: Array.isArray(queue) ? queue.slice() : [],
    visitedInkIds: new Set([String(items[idx].id)]),
    answeredIds: new Set(),
  };
  queue = [items[idx]];
  revealed = false;
  hintOpen = false;
  quizAnswered = false;
  fillDraft = '';
  solutionDraft = null;
  multiSelected.clear();
  document.body.classList.add('scan-ink-mode');
  document.body.classList.remove('ink-review-expand', 'ink-review-peek');
  if (typeof playSfx === 'function') playSfx('flip');
  renderCurrentSubject();
  if (typeof openHandwriting === 'function') {
    openHandwriting(false, true);
  }
}

function exitScanInkMode(fromCloseHandwriting = false) {
  if (!window.scanInk?.active) return;
  clearQuizCorrectAutoTimer();
  clearQuizTransitions();
  if (typeof resetChoiceKeySession === 'function') resetChoiceKeySession();
  const saved = Array.isArray(window.scanInk.savedQueue) ? window.scanInk.savedQueue : [];
  window.scanInk.active = false;
  window.scanInk.items = [];
  window.scanInk.index = 0;
  window.scanInk.visitedInkIds = new Set();
  window.scanInk.answeredIds = new Set();
  document.body.classList.remove('scan-ink-mode', 'ink-review-expand', 'ink-review-peek');
  queue = saved;
  revealed = false;
  hintOpen = false;
  quizAnswered = false;
  fillDraft = '';
  solutionDraft = null;
  multiSelected.clear();
  if (!fromCloseHandwriting && typeof closeHandwriting === 'function' && typeof ink !== 'undefined' && ink.key) {
    closeHandwriting(true);
  }
  renderCurrentSubject();
}

function stepScanInk(delta, dragY = 0) {
  if (!window.scanInk?.active) return false;
  const items = window.scanInk.items || [];
  if (!items.length) return false;
  const nextIdx = window.scanInk.index + (delta >= 0 ? 1 : -1);
  if (nextIdx < 0) {
    if (typeof showKeyToast === 'function') showKeyToast('已经是第 1 题啦', '');
    return false;
  }
  if (nextIdx >= items.length) {
    if (typeof showKeyToast === 'function') showKeyToast('🎉 本套扫卷已全部刷完！可点右上角「退出手写」返回', 'ok');
    if (typeof playSfx === 'function') playSfx('ok');
    return false;
  }
  clearQuizCorrectAutoTimer();
  if (typeof resetChoiceKeySession === 'function') resetChoiceKeySession();
  setScanInkReviewExpand(false);
  window.scanInk.index = nextIdx;
  queue = [items[nextIdx]];
  revealed = false;
  hintOpen = false;
  quizAnswered = false;
  fillDraft = '';
  solutionDraft = null;
  multiSelected.clear();
  const sc = document.querySelector('.stage-scroll');
  if (sc) sc.scrollTop = 0;
  renderScanInkTurn(delta >= 0 ? 1 : -1, dragY);
  return true;
}

function showScannedPaper(data, ui) {
  const stage=document.getElementById('stage');
  document.getElementById('progWrap').style.display='none';
  const sets=Array.from(new Set(data.questions.map(q=>q.set)));
  const types=data.qtypes;
  const scope=quizStudyContext(data).tab;
  const dayIds=new Set([...scope.newIds,...scope.revIds]);
  const choices=(list,selected)=>list.map(([value,label])=>`<option value="${esc(value)}" ${String(selected)===String(value)?'selected':''}>${esc(label)}</option>`).join('');
  stage.innerHTML=`<article class="paper-scan">
    <div class="scan-filters">
      <select aria-label="选择试卷" id="scanSet"><option value="">全部试卷</option>${scope.passive?'':`<option value="day" ${ui.scanSet==='day'?'selected':''}>当前 ${scope.title}</option>`}${choices(sets.map((s,i)=>[i,s]),ui.scanSet)}</select>
      <select aria-label="选择题型" id="scanType"><option value="">全部题型</option>${choices(types.map(t=>[t.id,t.label]),ui.scanType)}</select>
      <input type="search" placeholder="搜索题干、答案或考点" aria-label="搜索试卷" id="scanSearch">
    </div>
    <div class="scan-count-bar">
      <p id="scanCount"></p>
      <button type="button" class="scan-ink-launch-btn" id="scanInkLaunchBtn" onclick="enterScanInkMode(0)" title="进入沉浸手写做卷分屏模式">✍️ 手写做卷</button>
    </div>
    <div id="scanList"></div></article>`;
  const input=document.getElementById('scanSearch'), set=document.getElementById('scanSet'), type=document.getElementById('scanType');
  let limit=20;
  const draw=()=>{
    const query=input.value.trim().toLowerCase();
    const items=data.questions.filter(q=>(!set.value || (set.value==='day'?dayIds.has(String(q.id)):q.set===sets[+set.value]))&&(!type.value||q.qtype===type.value)&&
      (!query || [q.stem,q.answer,q.explanation,...Object.values(q.options||{}),...questionTopics(q)].join(' ').toLowerCase().includes(query)));
    window.lastScanItems = items;
    document.getElementById('scanCount').textContent='共 '+items.length+' 题 · 展开查看答案与解析，浏览不计入学习量';
    const launchBtn = document.getElementById('scanInkLaunchBtn');
    if (launchBtn) launchBtn.disabled = !items.length;
    const list=document.getElementById('scanList');
    const figs=files=>(files||[]).filter(u=>/^(?:\.\/)?figures\/[\w.-]+$/.test(u)).map(u=>`<img src="${esc(u)}" alt="原卷配图" loading="lazy">`).join('');
    list.innerHTML=items.slice(0,limit).map(q=>`<section class="scan-q">
      <div class="scan-q-visible">
        <small>${esc(q.set)} · 第 ${esc(q.qnum)} 题　${esc(types.find(t=>t.id===q.qtype)?.label||'')}</small>
        <div>${renderMd(q.stem)}</div>${figs(q.figures_q)}
        ${Object.entries(q.options||{}).map(([k,v])=>`<div class="scan-opt"><b>${esc(k)}.</b><div>${renderMd(v)}</div></div>`).join('')}
      </div>
      <details data-scan-q="${esc(q.id)}"><summary>查看答案与解析</summary><b>参考答案</b>${renderMd(q.answer)}${figs(q.figures_a)}
        ${renderMd(q.explanation)}<div class="scan-q-vis"></div><small>${esc(questionTopics(q).join('、'))}</small>
      </details></section>`).join('') || '<p>没有匹配项，请调整筛选条件。</p>';
    const byId = new Map(items.slice(0, limit).map(q => [String(q.id), q]));
    list.querySelectorAll('details[data-scan-q]').forEach(det => {
      det.ontoggle = () => {
        if (!det.open) return;
        if (!det.dataset.katexDone) {
          det.dataset.katexDone = '1';
          renderKatexIn(det);
        }
        const slot = det.querySelector('.scan-q-vis');
        if (!slot || slot.dataset.mounted) return;
        slot.dataset.mounted = '1';
        const q = byId.get(det.dataset.scanQ);
        if (q && typeof questionVisualHtml === 'function') {
          slot.innerHTML = questionVisualHtml(q, state.subject);
          if (typeof activateQuestionVisual === 'function') activateQuestionVisual(slot);
        }
      };
    });
    if(items.length>limit){
      const more=document.createElement('button');
      more.className='pill-btn';more.textContent='再看 20 题';more.onclick=()=>{limit+=20;draw();};list.append(more);
    }
    list.querySelectorAll('.scan-q-visible').forEach(el => renderKatexIn(el));
  };
  set.onchange=type.onchange=()=>{
    ui.scanSet=set.value;ui.scanType=type.value;limit=20;
    document.querySelectorAll('.scan-by-type button').forEach((b,i)=>b.classList.toggle('active',types[i]?.id===type.value));
    saveState();draw();
  };
  input.oninput=()=>{limit=20;draw();};
  draw();
}

function generatedQuizMap(data) {
  const topics=new Map();
  for (const q of data.questions) {
    const names=questionTopics(q);
    for(const name of names.length?names:['待补充知识点']) {
      if(!topics.has(name)) topics.set(name,[]);
      topics.get(name).push(q);
    }
  }
  const sections=[...topics].sort((a,b)=>b[1].length-a[1].length);
  return `<div class="course-page"><h2>本地考点与题号索引</h2><p>按原卷题干、答案和解析自动归类 · ${data.questions.length} 题</p>
    ${sections.map(([name,qs])=>{
      const formulas=new Set();
      for (const q of qs) {
        const src=[q.stem,q.answer,q.explanation].join('\n');
        for(const m of src.matchAll(/\$\$[\s\S]*?\$\$|\$[^$\n]+\$|[^\n。；$]{0,38}=[^\n。；$]{1,80}/g))if(m[0].includes('=')||m[0].includes('\\'))formulas.add(m[0]);
      }
      const sample=qs.find(q=>q.explanation)?.explanation||qs[0].answer||'';
      return `<details class="course-unit"><summary>${esc(name)}　${qs.length} 题</summary>
        ${[...formulas].slice(0,6).map(f=>renderMd(f)).join('')}
        <small>原卷摘录</small>${renderMd(sample)}
        <p>${esc(qs.map(q=>q.set+' 第'+q.qnum+'题').join('、'))}</p></details>`;
    }).join('')}</div>`;
}

let lpGeneratingSid = null;
let lpRegenOpen = false;
let lpActiveNodeId = null;

function buildLearningPathDigest(data) {
  const qs = data.questions || [];
  const sets = Array.from(new Set(qs.map(q => q.set || '默认章节')));
  const step = qs.length > 90 ? qs.length / 90 : 1;
  const items = [];
  for (let i = 0; i < Math.min(qs.length, 90); i++) {
    const q = qs[Math.min(qs.length - 1, Math.floor(i * step))];
    const stemClean = String(q.stem || '').replace(/\s+/g, ' ').trim();
    items.push({
      set: q.set || '默认章节',
      qnum: q.qnum,
      type: q.qtype,
      topics: typeof questionTopics === 'function' ? questionTopics(q).slice(0, 4) : [],
      stem: stemClean.length > 100 ? stemClean.slice(0, 99) + '…' : stemClean,
    });
  }
  return {
    deckName: data.name,
    totalQuestions: qs.length,
    chaptersOrSets: sets,
    sampleQuestions: items,
  };
}

let lpGraphOpen = false;
let lpGraphExpanded = false;
let lpGraphAnim = null;
let lpGraphSuppressClick = false;
let lpSkipAutoCenterOnce = false;
let lpPanDrag = null;
let lpTouchState = null;
let lpLastTap = 0;
let lpCam = { sid: null, x: 0, y: 0, scale: 1, inited: false, userTouched: false };
let lpGraphResizeObs = null;

function resetLpGraphUiState() {
  lpGraphOpen = false;
  lpGraphExpanded = false;
  lpCam.inited = false;
  lpCam.userTouched = false;
  lpPanDrag = null;
  lpTouchState = null;
  cleanupLpGraphBackdrop();
}

function toggleLpGraphOpen(forceState) {
  const next = typeof forceState === 'boolean' ? forceState : !lpGraphOpen;
  if (!next && lpGraphExpanded) {
    lpGraphExpanded = false;
    cleanupLpGraphBackdrop();
    const ph = document.getElementById('lpGraphPlaceholder');
    if (ph) ph.remove();
  }
  lpGraphOpen = next;
  const card = document.getElementById('lpGraphCard');
  if (!card) return;
  card.classList.toggle('lp-graph-open', lpGraphOpen);
  card.classList.remove('lp-graph-fs');
  const toggleBtn = card.querySelector('[data-lp-toggle]');
  if (toggleBtn) toggleBtn.textContent = lpGraphOpen ? '▴ 收起图谱' : '▾ 展开图谱';
  const fsBtn = card.querySelector('[data-lp-expand]');
  if (fsBtn) {
    fsBtn.style.display = lpGraphOpen ? '' : 'none';
    fsBtn.textContent = '⤢ 全屏大图';
  }
  if (lpGraphOpen) {
    lpCam.inited = false;
    lpCam.userTouched = false;
    requestAnimationFrame(() => {
      bindLearningGraphPan();
      fitLearningGraphCamera(false);
    });
    setTimeout(() => {
      if (lpGraphOpen && !lpCam.userTouched) fitLearningGraphCamera(false);
    }, 340);
  }
}

function applyLpCamTransform(animate = false) {
  const cv = document.getElementById('lpGraphCanvas');
  if (!cv) return;
  cv.style.transition = animate && state.animMaster !== false ? 'transform .24s cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
  cv.style.transform = `translate(${lpCam.x.toFixed(1)}px, ${lpCam.y.toFixed(1)}px) scale(${lpCam.scale.toFixed(4)})`;
  const pct = document.getElementById('lpZoomPct');
  if (pct) pct.textContent = Math.round(lpCam.scale * 100) + '%';
}

function fitLearningGraphCamera(animate = false) {
  const vp = document.getElementById('lpGraphScroll');
  const cv = document.getElementById('lpGraphCanvas');
  const svg = cv?.querySelector('svg.lp-graph-svg');
  if (!vp || !cv || !svg || !lpGraphOpen) return;
  const vw = vp.clientWidth;
  const vh = vp.clientHeight;
  const gw = Number(svg.getAttribute('width')) || svg.viewBox?.baseVal?.width || 900;
  const gh = Number(svg.getAttribute('height')) || svg.viewBox?.baseVal?.height || 520;
  if (vw < 40 || vh < 40) return;
  const isMob = window.innerWidth < 960;
  const maxFit = lpGraphExpanded ? (isMob ? 1.15 : 1.38) : (isMob ? 0.92 : 0.96);
  const s = Math.max(0.32, Math.min(maxFit, (vw * 0.92) / gw, (vh * 0.90) / gh));
  lpCam = {
    sid: state.subject,
    scale: s,
    x: (vw - gw * s) / 2,
    y: (vh - gh * s) / 2,
    inited: true,
    userTouched: false,
  };
  applyLpCamTransform(animate);
}

function zoomLearningGraphBy(factor, clientX, clientY) {
  const vp = document.getElementById('lpGraphScroll');
  if (!vp || !lpGraphOpen) return;
  if (!lpCam.inited || lpCam.sid !== state.subject) fitLearningGraphCamera(false);
  const r = vp.getBoundingClientRect();
  const mx = typeof clientX === 'number' ? (clientX - r.left) : r.width / 2;
  const my = typeof clientY === 'number' ? (clientY - r.top) : r.height / 2;
  const prevS = lpCam.scale || 1;
  const nextS = Math.max(0.30, Math.min(2.8, prevS * factor));
  const ratio = nextS / prevS;
  lpCam.x = mx - (mx - lpCam.x) * ratio;
  lpCam.y = my - (my - lpCam.y) * ratio;
  lpCam.scale = nextS;
  lpCam.userTouched = true;
  applyLpCamTransform(typeof clientX !== 'number');
}

window.addEventListener('mousemove', (e) => {
  if (!lpPanDrag) return;
  const dx = e.clientX - lpPanDrag.sx;
  const dy = e.clientY - lpPanDrag.sy;
  if (!lpPanDrag.moved && Math.hypot(dx, dy) >= 5) lpPanDrag.moved = true;
  if (lpPanDrag.moved) {
    lpCam.x = lpPanDrag.cx + dx;
    lpCam.y = lpPanDrag.cy + dy;
    lpCam.userTouched = true;
    applyLpCamTransform(false);
  }
});

window.addEventListener('mouseup', () => {
  if (!lpPanDrag) return;
  const { sc, moved } = lpPanDrag;
  lpPanDrag = null;
  sc.classList.remove('dragging');
  if (moved) {
    lpGraphSuppressClick = true;
    setTimeout(() => { lpGraphSuppressClick = false; }, 120);
  }
});

function getLpGraphBackdrop() {
  let bd = document.getElementById('lpGraphBackdrop');
  if (!bd) {
    bd = document.createElement('div');
    bd.id = 'lpGraphBackdrop';
    bd.className = 'lp-graph-backdrop';
    bd.onclick = () => { if (lpGraphExpanded) toggleLpGraphExpand(); };
    document.body.appendChild(bd);
  }
  return bd;
}

function cleanupLpGraphBackdrop() {
  const bd = document.getElementById('lpGraphBackdrop');
  if (bd) bd.classList.remove('open');
}

function toggleLpGraphExpand() {
  const card = document.getElementById('lpGraphCard');
  if (!card) {
    lpGraphExpanded = false;
    cleanupLpGraphBackdrop();
    return;
  }
  if (!lpGraphOpen) toggleLpGraphOpen(true);
  const canAnim = state.animMaster !== false && typeof card.animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (lpGraphAnim) {
    try { lpGraphAnim.cancel(); } catch (e) {}
    lpGraphAnim = null;
  }

  const nextState = !lpGraphExpanded;
  const first = card.getBoundingClientRect();
  lpGraphExpanded = nextState;

  const bd = getLpGraphBackdrop();
  if (nextState) {
    let ph = document.getElementById('lpGraphPlaceholder');
    if (!ph) {
      ph = document.createElement('div');
      ph.id = 'lpGraphPlaceholder';
      ph.style.width = '100%';
      card.parentNode.insertBefore(ph, card);
    }
    ph.style.height = first.height + 'px';
    card.classList.add('lp-graph-fs');
    bd.classList.add('open');
  } else {
    card.classList.remove('lp-graph-fs');
    const ph = document.getElementById('lpGraphPlaceholder');
    if (ph) ph.remove();
    bd.classList.remove('open');
  }

  const btn = card.querySelector('[data-lp-expand]');
  if (btn) btn.textContent = lpGraphExpanded ? '✕ 退出大图' : '⤢ 全屏大图';

  fitLearningGraphCamera(false);

  if (canAnim && first.width > 20 && first.height > 20) {
    const last = card.getBoundingClientRect();
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    const sx = first.width / Math.max(1, last.width);
    const sy = first.height / Math.max(1, last.height);
    if (!nextState) card.classList.add('lp-graph-closing');
    lpGraphAnim = card.animate([
      { transformOrigin: 'top left', transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`, opacity: nextState ? 0.92 : 1 },
      { transformOrigin: 'top left', transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 1 }
    ], {
      duration: nextState ? 340 : 280,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'none'
    });
    const done = () => {
      card.classList.remove('lp-graph-closing');
      lpGraphAnim = null;
      fitLearningGraphCamera(true);
    };
    lpGraphAnim.onfinish = done;
    lpGraphAnim.oncancel = done;
  }
}

function bindLearningGraphPan() {
  const sc = document.getElementById('lpGraphScroll');
  if (!sc) return;
  sc.classList.add('can-pan');
  if (sc.dataset.panBound) return;
  sc.dataset.panBound = '1';

  // Desktop left-button 2D pan
  sc.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest('.lp-zoom-hud')) return;
    lpPanDrag = { sc, moved: false, sx: e.clientX, sy: e.clientY, cx: lpCam.x, cy: lpCam.y };
    sc.classList.add('dragging');
    e.preventDefault();
  });

  // Desktop cursor-anchored mouse-wheel zoom
  sc.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : (1 / 1.12);
    zoomLearningGraphBy(factor, e.clientX, e.clientY);
  }, { passive: false });

  // Double-click empty canvas to smoothly fit-all view
  sc.addEventListener('dblclick', (e) => {
    if (e.target.closest('.lp-g-node, .lp-zoom-hud')) return;
    fitLearningGraphCamera(true);
  });

  // Mobile 1-finger 2D pan + 2-finger midpoint-anchored pinch-to-zoom + double-tap reset
  sc.addEventListener('touchstart', (e) => {
    if (e.target.closest('.lp-zoom-hud')) return;
    if (!lpCam.inited || lpCam.sid !== state.subject) fitLearningGraphCamera(false);
    if (e.touches.length === 1) {
      const t = e.touches[0];
      lpTouchState = { mode: 'pan', moved: false, sx: t.clientX, sy: t.clientY, cx: lpCam.x, cy: lpCam.y };
    } else if (e.touches.length >= 2) {
      e.preventDefault();
      const t1 = e.touches[0], t2 = e.touches[1];
      const r = sc.getBoundingClientRect();
      const midX = (t1.clientX + t2.clientX) / 2 - r.left;
      const midY = (t1.clientY + t2.clientY) / 2 - r.top;
      const dist = Math.max(12, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
      lpTouchState = {
        mode: 'pinch', moved: true, dist,
        startScale: lpCam.scale,
        anchorWorldX: (midX - lpCam.x) / lpCam.scale,
        anchorWorldY: (midY - lpCam.y) / lpCam.scale,
      };
    }
  }, { passive: false });

  sc.addEventListener('touchmove', (e) => {
    if (!lpTouchState) return;
    if (e.touches.length >= 2) {
      e.preventDefault();
      const t1 = e.touches[0], t2 = e.touches[1];
      const r = sc.getBoundingClientRect();
      const midX = (t1.clientX + t2.clientX) / 2 - r.left;
      const midY = (t1.clientY + t2.clientY) / 2 - r.top;
      const dist = Math.max(12, Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY));
      if (lpTouchState.mode !== 'pinch') {
        lpTouchState = {
          mode: 'pinch', moved: true, dist,
          startScale: lpCam.scale,
          anchorWorldX: (midX - lpCam.x) / lpCam.scale,
          anchorWorldY: (midY - lpCam.y) / lpCam.scale,
        };
        return;
      }
      const nextS = Math.max(0.30, Math.min(2.8, lpTouchState.startScale * (dist / lpTouchState.dist)));
      lpCam.scale = nextS;
      lpCam.x = midX - lpTouchState.anchorWorldX * nextS;
      lpCam.y = midY - lpTouchState.anchorWorldY * nextS;
      lpCam.userTouched = true;
      applyLpCamTransform(false);
    } else if (e.touches.length === 1 && lpTouchState.mode === 'pan') {
      const t = e.touches[0];
      const dx = t.clientX - lpTouchState.sx;
      const dy = t.clientY - lpTouchState.sy;
      if (!lpTouchState.moved && Math.hypot(dx, dy) >= 5) lpTouchState.moved = true;
      if (lpTouchState.moved) {
        e.preventDefault();
        lpCam.x = lpTouchState.cx + dx;
        lpCam.y = lpTouchState.cy + dy;
        lpCam.userTouched = true;
        applyLpCamTransform(false);
      }
    }
  }, { passive: false });

  sc.addEventListener('touchend', (e) => {
    if (!lpTouchState) return;
    const wasMoved = lpTouchState.moved;
    if (e.touches.length === 1 && lpTouchState.mode === 'pinch') {
      const t = e.touches[0];
      lpTouchState = { mode: 'pan', moved: true, sx: t.clientX, sy: t.clientY, cx: lpCam.x, cy: lpCam.y };
      return;
    }
    if (e.touches.length === 0) {
      lpTouchState = null;
      if (wasMoved) {
        lpGraphSuppressClick = true;
        setTimeout(() => { lpGraphSuppressClick = false; }, 140);
      } else if (!e.target.closest('.lp-g-node, .lp-zoom-hud')) {
        const now = Date.now();
        if (now - lpLastTap < 300) {
          lpLastTap = 0;
          fitLearningGraphCamera(true);
        } else {
          lpLastTap = now;
        }
      }
    }
  }, { passive: true });

  sc.addEventListener('touchcancel', () => { lpTouchState = null; });

  // Capture-phase guard so dragging starting over a node never accidentally triggers node click
  sc.addEventListener('click', (e) => {
    if (lpGraphSuppressClick) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);

  if (typeof ResizeObserver !== 'undefined') {
    if (lpGraphResizeObs) lpGraphResizeObs.disconnect();
    lpGraphResizeObs = new ResizeObserver(() => {
      if (lpGraphOpen && (!lpCam.userTouched || !lpCam.inited)) {
        fitLearningGraphCamera(false);
      }
    });
    lpGraphResizeObs.observe(sc);
  }
}

function renderLearningGraphCard(graph) {
  if (!graph || !Array.isArray(graph.nodes) || !graph.nodes.length) return '';
  const clipTxt = (s, max) => {
    const t = String(s || '').trim();
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  };
  const nodes = graph.nodes.slice(0, 10).map((n, i) => ({
    id: String(n.id || ('n' + (i + 1))),
    label: clipTxt(n.label || '核心节点', 10),
    stage: Math.max(1, Math.min(3, Number(n.stage) || (i < 3 ? 1 : (i < 6 ? 2 : 3)))),
    refs: String(n.refs || '').trim(),
    shortRefs: clipTxt(n.refs || '', 15),
    summary: String(n.summary || ''),
  }));
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const edges = (Array.isArray(graph.edges) ? graph.edges : [])
    .filter(e => e && nodeMap.has(String(e.from)) && nodeMap.has(String(e.to)) && String(e.from) !== String(e.to))
    .slice(0, 14)
    .map(e => ({ from: String(e.from), to: String(e.to), relation: clipTxt(e.relation || '', 10) }));

  // Compact balanced game-engine blueprint geometry (~16:9 proportion)
  const tiers = [[], [], []];
  nodes.forEach(n => tiers[n.stage - 1].push(n));
  const usedTiers = tiers.filter(t => t.length > 0);
  const maxCols = Math.max(2, ...usedTiers.map(r => r.length));
  const nodeW = 188, nodeH = 60, gapX = 42, padX = 32;
  const W = Math.max(780, maxCols * nodeW + (maxCols - 1) * gapX + padX * 2);
  const tierH = 166;
  const H = Math.max(250, usedTiers.length * tierH + 26);
  const stageColors = ['#2563EB', '#0D9488', '#EA580C'];
  const stageNames = ['阶段一 · 基础前置', '阶段二 · 核心进阶', '阶段三 · 综合串联'];

  usedTiers.forEach((row, ri) => {
    const y = 86 + ri * tierH;
    const totalRowW = row.length * nodeW + (row.length - 1) * gapX;
    const startX = (W - totalRowW) / 2 + nodeW / 2;
    row.forEach((n, ci) => {
      n.x = Math.round(startX + ci * (nodeW + gapX));
      n.y = y;
      n.w = nodeW;
      n.h = nodeH;
      n.color = stageColors[(n.stage - 1) % 3];
    });
  });

  if (!lpActiveNodeId || !nodeMap.has(lpActiveNodeId)) lpActiveNodeId = nodes[0].id;
  const sel = nodeMap.get(lpActiveNodeId);
  const connectedIds = new Set([sel.id]);
  const incoming = [], outgoing = [];
  edges.forEach(e => {
    if (e.from === sel.id) { connectedIds.add(e.to); outgoing.push({ node: nodeMap.get(e.to), rel: e.relation }); }
    if (e.to === sel.id) { connectedIds.add(e.from); incoming.push({ node: nodeMap.get(e.from), rel: e.relation }); }
  });

  // Subtle horizontal stage bands
  const bandsSvg = usedTiers.map((row, ri) => {
    const y = 16 + ri * tierH;
    const stIdx = row[0].stage - 1;
    return `<rect x="12" y="${y}" width="${W - 24}" height="${tierH - 22}" rx="18" fill="${stageColors[stIdx]}" fill-opacity="0.048" stroke="${stageColors[stIdx]}" stroke-opacity="0.18" stroke-dasharray="5 4"/>
      <text x="28" y="${y + 26}" fill="${stageColors[stIdx]}" font-size="14.5" font-weight="800" opacity="0.9">${esc(stageNames[stIdx] || '')}</text>`;
  }).join('');

  // Directed curved edges with bold arrowheads; high arched same-row edges so arrows are NEVER cramped!
  const hiLabels = [];
  const edgesSvg = edges.map((e, ei) => {
    const a = nodeMap.get(e.from), b = nodeMap.get(e.to);
    const hi = (e.from === sel.id || e.to === sel.id);
    const sameRow = Math.abs(a.y - b.y) < 10;
    const multiTier = Math.abs(b.stage - a.stage) >= 2;
    let x1 = a.x, y1 = a.y, x2 = b.x, y2 = b.y, cx, cy;
    if (sameRow) {
      const dir = b.x > a.x ? 1 : -1;
      const spanDist = Math.abs(b.x - a.x);
      x1 = a.x + dir * (a.w * 0.28);
      y1 = a.y - a.h / 2;
      x2 = b.x - dir * (b.w * 0.28);
      y2 = b.y - b.h / 2 - 4;
      cx = (x1 + x2) / 2;
      cy = a.y - a.h / 2 - (spanDist > nodeW + gapX + 20 ? 90 : 58);
    } else {
      const down = b.y > a.y ? 1 : -1;
      y1 = a.y + down * (a.h / 2);
      y2 = b.y - down * (b.h / 2 + 5);
      if (multiTier) {
        const side = (a.x + b.x) / 2 < W / 2 ? -1 : 1;
        cx = side < 0 ? Math.max(40, Math.min(x1, x2) - 110) : Math.min(W - 40, Math.max(x1, x2) + 110);
        cy = (y1 + y2) / 2;
      } else {
        cx = (x1 + x2) / 2 + (x1 === x2 ? 0 : (x2 > x1 ? 18 : -18));
        cy = (y1 + y2) / 2;
      }
    }
    const stroke = hi ? '#EA580C' : '#94A3B8';
    if (hi && e.relation) {
      const t = sameRow ? 0.5 : (e.from === sel.id ? 0.45 : 0.55);
      const mt = 1 - t;
      const mx = mt * mt * x1 + 2 * mt * t * cx + t * t * x2;
      const my = mt * mt * y1 + 2 * mt * t * cy + t * t * y2 - (sameRow ? 8 : 0);
      hiLabels.push({ x: mx, y: my, text: e.relation, idx: ei });
    }
    return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${hi ? 3.4 : 1.7}" opacity="${hi ? 0.98 : 0.38}" marker-end="url(#${hi ? 'lpArrHi' : 'lpArr'})"/>`;
  }).join('');

  // De-conflict active relation pills so two pills never overlap
  hiLabels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < hiLabels.length; i++) {
    if (Math.abs(hiLabels[i].y - hiLabels[i - 1].y) < 30 && Math.abs(hiLabels[i].x - hiLabels[i - 1].x) < 140) {
      hiLabels[i].y = hiLabels[i - 1].y + 31;
    }
  }
  const hiLabelsHtml = hiLabels.map(lb => {
    const rw = lb.text.length * 14 + 24;
    const clampedX = Math.round(Math.max(rw / 2 + 12, Math.min(W - rw / 2 - 12, lb.x)));
    const clampedY = Math.round(Math.max(18, Math.min(H - 18, lb.y)));
    return `<div class="lp-edge-pill" style="left:${clampedX}px;top:${clampedY}px">${esc(lb.text)}</div>`;
  }).join('');

  // Interactive clickable nodes with crisp larger typography & zero text overflow
  const nodesSvg = nodes.map(n => {
    const isSel = n.id === sel.id;
    const isConn = connectedIds.has(n.id);
    const op = isConn ? 1 : 0.42;
    return `<g class="lp-g-node ${isSel ? 'selected' : ''}" data-nid="${esc(n.id)}" data-nx="${n.x}" data-w="${W}" opacity="${op}" onclick="selectLearningGraphNode('${esc(n.id)}')" style="cursor:pointer">
      <rect x="${n.x - n.w / 2}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" rx="16"
        fill="${isSel ? n.color : 'var(--card)'}" stroke="${n.color}" stroke-width="${isSel ? 3.4 : 2.1}"/>
      <text x="${n.x}" y="${n.y + (n.shortRefs ? -5 : 6)}" text-anchor="middle" font-size="17.5" font-weight="800" fill="${isSel ? '#fff' : 'var(--text)'}">${esc(n.label)}</text>
      ${n.shortRefs ? `<text x="${n.x}" y="${n.y + 18}" text-anchor="middle" font-size="13" font-weight="650" fill="${isSel ? 'rgba(255,255,255,.92)' : n.color}">${esc(n.shortRefs)}</text>` : ''}
    </g>`;
  }).join('');

  const detailCard = `<div class="lp-g-detail">
    <div class="lp-gd-head">
      <span class="lp-gd-dot" style="background:${sel.color}"></span>
      <b>${esc(sel.label)}</b>
      ${sel.refs ? `<span class="lp-gd-refs">${esc(sel.refs)}</span>` : ''}
    </div>
    ${sel.summary ? `<p class="lp-gd-sum">${esc(sel.summary)}</p>` : ''}
    <div class="lp-gd-links">
      ${incoming.length ? `<div><span class="lp-gd-tag pre">前置支撑</span>${incoming.map(x => `<button type="button" class="lp-gd-chip" onclick="selectLearningGraphNode('${esc(x.node.id)}')">${esc(x.node.label)}${x.rel ? ' · ' + esc(x.rel) : ''}</button>`).join('')}</div>` : ''}
      ${outgoing.length ? `<div><span class="lp-gd-tag next">延伸串联</span>${outgoing.map(x => `<button type="button" class="lp-gd-chip" onclick="selectLearningGraphNode('${esc(x.node.id)}')">→ ${esc(x.node.label)}${x.rel ? ' · ' + esc(x.rel) : ''}</button>`).join('')}</div>` : ''}
    </div>
  </div>`;

  return `<section class="lp-graph-card ${lpGraphOpen ? 'lp-graph-open' : ''} ${lpGraphExpanded ? 'lp-graph-fs' : ''}" id="lpGraphCard">
    <div class="lp-sec-hdr lp-graph-hdr-click" onclick="if(!event.target.closest('button'))toggleLpGraphOpen()">
      <div><h3>🕸️ 章节与题目关联图谱</h3><small class="lp-desk-sub">滚轮缩放 · 左键拖动画布 · 双击复位 · 点击节点高亮前后关联</small><small class="lp-mob-sub">双指缩放 · 单指拖动画布 · 双击复位 · 点击节点查看关联</small></div>
      <div class="lp-graph-hdr-acts">
        <button type="button" class="pill-btn lp-fs-btn" data-lp-expand style="${lpGraphOpen ? '' : 'display:none'}" onclick="toggleLpGraphExpand()">${lpGraphExpanded ? '✕ 退出大图' : '⤢ 全屏大图'}</button>
        <button type="button" class="pill-btn lp-toggle-btn" data-lp-toggle onclick="toggleLpGraphOpen()">${lpGraphOpen ? '▴ 收起图谱' : '▾ 展开图谱'}</button>
      </div>
    </div>
    <div class="lp-graph-collapse">
      <div class="lp-graph-collapse-inner">
        <div class="lp-graph-box">
          <div class="lp-graph-scroll" id="lpGraphScroll">
            <div class="lp-graph-canvas" id="lpGraphCanvas">
              <svg class="lp-graph-svg" width="${W}" height="${H}" style="--svg-w:${W}px" viewBox="0 0 ${W} ${H}" role="img" aria-label="章节与题目关联图谱">
                <defs>
                  <marker id="lpArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#94A3B8"/>
                  </marker>
                  <marker id="lpArrHi" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8.5" markerHeight="8.5" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#EA580C"/>
                  </marker>
                </defs>
                ${bandsSvg}${edgesSvg}${nodesSvg}
              </svg>
              ${hiLabelsHtml}
            </div>
            <div class="lp-zoom-hud" aria-label="画布缩放控制">
              <button type="button" title="缩小" onclick="zoomLearningGraphBy(1/1.18)">−</button>
              <button type="button" class="lp-zoom-pct" id="lpZoomPct" title="点击复位适配一屏" onclick="fitLearningGraphCamera(true)">100%</button>
              <button type="button" title="放大" onclick="zoomLearningGraphBy(1.18)">+</button>
              <button type="button" title="复位适配一屏" onclick="fitLearningGraphCamera(true)">⌖ 适配</button>
            </div>
          </div>
          ${detailCard}
        </div>
      </div>
    </div>
  </section>`;
}

function centerActiveLearningGraphNode(smooth) {
  if (!lpGraphOpen) return;
  const sc = document.getElementById('lpGraphScroll');
  if (!sc) return;
  bindLearningGraphPan();
  if (!lpCam.inited || lpCam.sid !== state.subject) fitLearningGraphCamera(false);
  else applyLpCamTransform(false);
}

function selectLearningGraphNode(nodeId) {
  if (lpGraphSuppressClick) return;
  lpActiveNodeId = nodeId;
  lpSkipAutoCenterOnce = true;
  renderCurrentSubject();
  requestAnimationFrame(() => {
    if (!lpGraphOpen) return;
    bindLearningGraphPan();
    applyLpCamTransform(false);
  });
}

function renderStructuredRoadmapAndFormulas(saved) {
  const stages = Array.isArray(saved.stages) ? saved.stages : [];
  const formulas = Array.isArray(saved.formulas) ? saved.formulas : [];
  const stageColors = ['#2563EB', '#0D9488', '#EA580C', '#7C3AED'];

  const stagesHtml = stages.length ? `<section class="lp-sec" style="margin-top:0">
    <div class="lp-sec-hdr"><h3>🗺️ 推荐学习路径</h3><small>按前置依赖分阶段攻克，先主干再综合</small></div>
    <div class="lp-roadmap">
      ${stages.map((st, i) => {
        const c = stageColors[i % stageColors.length];
        const qList = Array.isArray(st.questions) ? st.questions : (st.questions ? [st.questions] : []);
        return `<div class="lp-stage-card" style="--st-c:${c}">
          <div class="lp-st-num">0${i + 1}</div>
          <div class="lp-st-body">
            <div class="lp-st-title">${esc(st.name || `阶段 ${i + 1}`)}</div>
            ${st.goal ? `<p class="lp-st-goal">${esc(st.goal)}</p>` : ''}
            ${qList.length ? `<div class="lp-st-qs">${qList.slice(0, 6).map(q => `<span>${esc(q)}</span>`).join('')}</div>` : ''}
            ${st.tip ? `<div class="lp-st-tip">💡 ${esc(st.tip)}</div>` : ''}
          </div>
        </div>`;
      }).join('')}
    </div>
  </section>` : '';

  const formulasHtml = formulas.length ? `<section class="lp-sec">
    <div class="lp-sec-hdr"><h3>📐 核心公式与避坑速查</h3><small>全库高频模型一屏掌握</small></div>
    <div class="lp-formula-grid">
      ${formulas.slice(0, 10).map(f => `<div class="lp-f-card">
        <div class="lp-f-name">${esc(f.name || '')}</div>
        ${f.expr ? `<div class="lp-f-expr">${renderMd(f.expr)}</div>` : ''}
        ${f.pitfall ? `<div class="lp-f-pit">⚠️ ${esc(f.pitfall)}</div>` : ''}
      </div>`).join('')}
    </div>
  </section>` : '';

  if (!stagesHtml && !formulasHtml) return '';
  return `<div class="cheat-box lp-sheet lp-roadmap-card">${stagesHtml}${formulasHtml}</div>`;
}

function renderLearningPathView(data, prog) {
  const sid = state.subject;
  const saved = prog?.learningPath;
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel;
  const sets = Array.from(new Set((data.questions || []).map(q => q.set || '默认章节')));
  const isBusy = lpGeneratingSid === sid;

  if (!saved && !hasAi) {
    return `<div class="lp-wrap">
      <div class="lp-gate-card">
        <div class="lp-gate-ico" aria-hidden="true">🧭</div>
        <h2>AI 智能学习路径与题库总览</h2>
        <p class="lp-gate-desc">绑定你的个人 AI API Key 后，系统将通读「<b>${esc(data.name)}</b>」（共 ${data.questions.length} 题 · ${sets.length} 个章节/套卷），自动生成<b>可视化知识关联图谱</b>、分阶段学习路径与核心公式速查。</p>
        <div class="lp-feat-chips">
          <span>🕸️ 可交互关联图谱</span>
          <span>🗺️ 分阶段学习路径</span>
          <span>📐 考点公式避坑卡</span>
        </div>
        <button type="button" class="primary-btn lp-primary-btn" onclick="openAISetup()">🔑 前往绑定 API Key</button>
        <p class="lp-gate-note">密钥仅加密保存在本机，支持 DeepSeek、通义千问、Kimi、OpenAI、Gemini 及本地模型。</p>
      </div>
      <details class="lp-local-fallback" ontoggle="if(this.open && !this.lastElementChild.childElementCount){this.lastElementChild.innerHTML=generatedQuizMap(DATA_CACHE[state.subject]);renderKatexIn(this.lastElementChild)}">
        <summary>暂不绑定？展开查看本地自动归类的考点与题号索引</summary>
        <div></div>
      </details>
    </div>`;
  }

  if (!saved) {
    return `<div class="lp-wrap">
      <div class="lp-gate-card">
        <div class="lp-ai-pill">✓ 已连接 ${esc(activeModel.name)} · ${esc(activeModel.model)}</div>
        <h2>为「${esc(data.name)}」生成可视化学习路径</h2>
        <p class="lp-gate-desc">AI 将梳理本题库全部 ${data.questions.length} 道题的底层关联，生成<b>可点击交互的章节关联图谱</b>、精炼分阶段路径与高频公式避坑卡，生成后永久离线保存。</p>
        <div class="lp-goal-box">
          <label for="lpGoalInput">学习目标或个性化要求（可选）</label>
          <input id="lpGoalInput" type="text" placeholder="留空默认生成通用图谱与学习路径；也可填如「考前7天冲刺」「零基础先拿基础分」">
        </div>
        <div class="lp-gate-actions">
          <button type="button" class="primary-btn lp-primary-btn" id="btnGenLp" ${isBusy ? 'disabled' : ''} onclick="generateDeckLearningPath()">${isBusy ? '⏳ 正在绘制知识关联图谱…' : '✨ 生成 AI 学习路径与图谱'}</button>
          <button type="button" class="pill-btn" onclick="openAISetup()">切换 AI 配置</button>
        </div>
        <div id="lpGenStatus" class="lp-gen-status">${isBusy ? '正在请 AI 提炼核心节点与题目关联并生成图谱，通常需要 15–30 秒…' : ''}</div>
      </div>
      <details class="lp-local-fallback" ontoggle="if(this.open && !this.lastElementChild.childElementCount){this.lastElementChild.innerHTML=generatedQuizMap(DATA_CACHE[state.subject]);renderKatexIn(this.lastElementChild)}">
        <summary>查看本地自动归类的考点与题号索引（${data.questions.length} 题）</summary>
        <div></div>
      </details>
    </div>`;
  }

  const isStructured = !!(saved.graph?.nodes?.length || saved.stages?.length);
  return `<div class="lp-wrap">
    <div class="cheat-box lp-sheet lp-header-card">
      <div class="lp-top-bar">
        <div class="lp-top-meta">
          <span class="lp-top-badge">🧭 AI 学习路径与图谱</span>
          <small>${esc(saved.model || 'AI')} · ${esc(saved.date || '')} · 基于 ${saved.questionCount || data.questions.length} 题</small>
        </div>
        <div class="lp-top-acts">
          <button type="button" class="pill-btn" onclick="lpRegenOpen=!lpRegenOpen;renderCurrentSubject()">${lpRegenOpen ? '收起' : '🔄 重新生成'}</button>
          <button type="button" class="pill-btn" onclick="openAISetup()">⚙️ AI</button>
        </div>
      </div>
      ${!isStructured ? `<div class="lp-upgrade-tip">✨ 已升级为交互式 SVG 关联图谱渲染，点击上方「🔄 重新生成」即可将旧文字版升级为可视化图谱！</div>` : ''}
      ${lpRegenOpen ? `<div class="lp-regen-panel">
        <input id="lpGoalInput" type="text" value="${esc(saved.userGoal || '')}" placeholder="可选：调整学习目标，如「聚焦薄弱章节」「考前5天速通」">
        <button type="button" class="primary-btn" style="margin:0;padding:8px 14px;font-size:13px" ${isBusy ? 'disabled' : ''} onclick="generateDeckLearningPath()">${isBusy ? '生成中…' : '立即重新生成'}</button>
        <div id="lpGenStatus" class="lp-gen-status" style="width:100%">${isBusy ? '正在重新梳理并绘制交互图谱…' : ''}</div>
      </div>` : ''}
      ${saved.userGoal ? `<div class="lp-goal-banner">🎯 定制学习方向：${esc(saved.userGoal)}</div>` : ''}
      ${isStructured
        ? `<h1 class="lp-main-title">${esc(saved.title || '题库学习路径与总览')}</h1>${saved.summary ? `<div class="lp-summary-quote" style="margin-bottom:0">${renderMd(saved.summary)}</div>` : ''}`
        : `<div class="lp-md-body">${renderMd(saved.md || '')}</div>`}
    </div>
    ${isStructured ? renderLearningGraphCard(saved.graph) : ''}
    ${isStructured ? renderStructuredRoadmapAndFormulas(saved) : ''}
    <details class="lp-local-fallback" ontoggle="if(this.open && !this.lastElementChild.childElementCount){this.lastElementChild.innerHTML=generatedQuizMap(DATA_CACHE[state.subject]);renderKatexIn(this.lastElementChild)}">
      <summary>展开查看本地考点与题号索引（${data.questions.length} 题）</summary>
      <div></div>
    </details>
  </div>`;
}

async function generateDeckLearningPath() {
  const sid = state.subject, data = DATA_CACHE[sid];
  if (!data || !data.questions?.length || lpGeneratingSid) return;
  const goalInput = document.getElementById('lpGoalInput');
  const userGoal = goalInput ? goalInput.value.trim() : '';
  const statusEl = document.getElementById('lpGenStatus');
  try {
    const config = await requireAI();
    confirmModel(config, `「${data.name}」的题目摘要（共 ${data.questions.length} 题）用于生成交互式学习路径与知识关联图谱`);
    lpGeneratingSid = sid;
    renderCurrentSubject();
    const digest = buildLearningPathDigest(data);
    if (userGoal) digest.customGoal = userGoal;
    const instruction = [
      '你是顶级教研架构师。请分析题库摘要，返回一个严格的结构化 JSON 对象（禁止任何 Markdown 围栏外文字，禁止逐题流水账罗列全部题号，禁止在正文中提及变量名或字段名）。',
      'JSON 结构必须严格如下：',
      '{"title":"精炼总览标题","summary":"2句精炼概述：本题库核心主题、学完可掌握的能力（不要列题号，不要编造考试日期）",',
      '"stages":[{"step":1,"name":"阶段名称(8字内)","goal":"一句话阶段目标","questions":["代表题号1","代表题号2","代表题号3"],"tip":"一句可执行破题建议"}],',
      '"graph":{"nodes":[{"id":"n1","label":"核心知识节点(4-8字)","stage":1,"refs":"如 套一 T1·套二 T1","summary":"一句话说明该节点的作用与考查核心"}],',
      '"edges":[{"from":"n1","to":"n2","relation":"3-7字关联标签如 前置求导/同源转化/综合应用"}]},',
      '"formulas":[{"name":"核心模型或公式名","expr":"简洁 KaTeX 公式（行内用 $...$）或关键结论","pitfall":"一句高频避坑点"}]}。',
      '严格质量要求：',
      '1. stages 固定 3 个递进阶段（stage 1=基础前置，2=核心进阶，3=综合串联），每阶段 questions 只选 3-4 个最具代表性的题号或短区间，绝不逐题罗列全卷。',
      '2. graph.nodes 给 6-9 个跨章节核心知识节点，均匀分布在 stage 1/2/3；graph.edges 给 7-12 条真实的前后依赖或跨章关联有向边（from 和 to 必须是 nodes 中的 id），让前端直接渲染成可视化有向图谱！',
      '3. formulas 给 5-8 条最高价值的核心公式/思维模型与避坑点。',
      '4. 若输入中包含 customGoal（例如用户想考前冲刺或侧重某方向），请自然融入 stages 和 summary 中。'
    ].join('');
    const result = await personalModel(instruction, digest, config, null, null, { thinking: 'high' });
    const hasGraph = Array.isArray(result?.graph?.nodes) && result.graph.nodes.length >= 2;
    const hasStages = Array.isArray(result?.stages) && result.stages.length >= 1;
    const fallbackMd = String(result?.markdown || result?.content || '').trim();
    if (!hasGraph && !hasStages && !fallbackMd) throw new Error('模型未返回有效的学习路径结构，请重试');
    const prog = ensureQuizSrsState(sid);
    prog.learningPath = {
      title: String(result?.title || data.name + ' · 知识图谱与学习路径'),
      summary: String(result?.summary || ''),
      stages: hasStages ? result.stages : [],
      graph: hasGraph ? result.graph : null,
      formulas: Array.isArray(result?.formulas) ? result.formulas : [],
      md: fallbackMd,
      userGoal,
      model: `${config.name} (${config.model})`,
      date: getTodayDateStr(),
      questionCount: data.questions.length,
      updatedAt: Date.now(),
    };
    lpActiveNodeId = hasGraph ? String(result.graph.nodes[0].id || 'n1') : null;
    lpCam.inited = false;
    lpRegenOpen = false;
    saveState();
    showKeyToast('✨ 交互式学习路径与关联图谱已生成！', 'ok');
  } catch (e) {
    if (statusEl && statusEl.isConnected) statusEl.textContent = e.message || '生成失败，请重试';
    else if (e && e.message && !e.message.includes('取消')) showKeyToast(e.message, 'no');
  } finally {
    lpGeneratingSid = null;
    if (state.subject === sid) renderCurrentSubject();
  }
}

function refreshLearningPathView() {
  if (!isVocabSubject() && state.quizUI?.[state.subject]?.view === 'cheatsheet') {
    renderCurrentSubject();
  }
}

// Review completed attempts without putting them through the scoring path again.
const quizTrail={past:[],live:null,index:-1};
function resetQuizTrail() {
  quizTrail.past=[];quizTrail.live=null;quizTrail.index=-1;
}
function captureQuizFrame() {
  return {q:queue[0],revealed,quizAnswered,lastQuizPick,hintOpen,selected:[...multiSelected],draft:solutionDraft};
}
function rememberQuizFrame(correct) {
  if(!queue.length || quizTrail.live)return;
  quizTrail.past.push({...captureQuizFrame(),correct,revealed:true});
  if(quizTrail.past.length>500) quizTrail.past.shift();
}
function moveQuizFrame(direction,dragX=0) {
  if (isVocabSubject() || checkStudyDate() || !canMoveQuiz(direction))return;
  const t=quizTrail;
  if(!t.live){
    if(direction>0 || !t.past.length)return;
    t.live={...captureQuizFrame(),queue};
    t.index=t.past.length;
  }
  t.index=Math.max(0,t.index+direction);
  const back=t.index<t.past.length;
  const frame=back?t.past[t.index]:t.live;
  queue=back?[frame.q]:frame.queue;
  revealed=frame.revealed;quizAnswered=frame.quizAnswered;lastQuizPick=frame.lastQuizPick;
  hintOpen=frame.hintOpen;solutionDraft=frame.draft;
  multiSelected.clear();frame.selected.forEach(k=>multiSelected.add(k));
  if(!back){t.live=null;t.index=-1;}
  dayDrawerOpen=false;
  renderQuizTurn(direction,lastQuizPick,dragX);
  playSfx('flip');
  haptic('flip','touch');
}
function attachQuizTrail(stage) {
  if(isVocabSubject()||!quizTrail.past.length||!['plan','wrong','practice'].includes(state.quizUI[state.subject]?.view))return;
  const current=quizTrail.live;
  const dock=stage.querySelector('.dock');
  if(current && dock) {
    const box=stage.querySelector('.card-top');
    if(box)box.insertAdjacentHTML('afterbegin','<span class="badge rev">回看 · 不重复计分</span>');
    dock.className='dock two';
    dock.innerHTML=`<button class="act-btn btn-mid" ${quizTrail.index===0?'disabled':''} onclick="moveQuizFrame(-1)">上一题</button>
      <button class="act-btn btn-ok" onclick="moveQuizFrame(1)">${quizTrail.index===quizTrail.past.length-1?'回到当前题':'下一题'}</button>`;
    stage.querySelectorAll('.q-opt').forEach(btn=>btn.disabled=true);
  }
}
// Navigation changes the queue exactly once. Only the two visual layers
// animate; no timer owns quiz state, scores, history or the ink canvas.
const questionSurface=document.getElementById('stage');
let questionSwipe=null;
let quizMotion=null;

function stopQuizMotion() {
  if (!quizMotion) return;
  const {animations,layer}=quizMotion;
  quizMotion=null;
  for (const animation of animations) animation.cancel();
  layer?.remove();
  questionSurface.classList.remove("quiz-turn-active");
}

function quizPage() {
  return questionSurface.querySelector(':scope > .card, :scope > .done-box');
}

function quizMotionTargets(page,textOnly) {
  return textOnly && page.children.length ? Array.from(page.children) : [page];
}

function quizCanSlide() {
  return isCardSlideAnimEnabled() && typeof Element.prototype.animate==='function' &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function playQuizMotion(parts,duration,layer=null) {
  const animations=parts.map(([node,frames])=>node.animate(frames,{
    duration, easing:CARD_PUSH_EASING, fill:'both'
  }));
  const motion=quizMotion={animations,layer};
  const done=()=>{if(quizMotion===motion)stopQuizMotion();};
  animations[0].onfinish=done;
  animations[0].oncancel=done;
}

function quizOffset(px) {
  return 'translate3d('+px+'px,0,0)';
}

function quizOffsetY(py) {
  return 'translate3d(0,'+py+'px,0)';
}

function renderScanInkTurn(direction, dragY=0) {
  stopQuizMotion();
  const old = quizPage();
  if (!old || !quizCanSlide() || !old.animate) {
    renderCurrentSubject();
    return;
  }
  const rect = old.getBoundingClientRect();
  const scrollTop = old.scrollTop;
  const style = getComputedStyle(old);
  const oldLayout = {
    padding: style.padding, borderRadius: style.borderRadius,
    overflow: style.overflow, scrollbarGutter: style.scrollbarGutter,
    scrollbarWidth: style.scrollbarWidth, display: style.display
  };
  const textOnly = state.cardSlideStyle === 'text-fade';
  const duration = getSlideAnimMs();
  const sid = state.subject;
  renderCurrentSubject();

  const page = quizPage();
  if (!page || old.isConnected || sid !== state.subject || !rect.width || !rect.height) return;
  const dest = page.getBoundingClientRect();
  const bounds = questionSurface.parentElement.getBoundingClientRect();
  const left = Math.max(0, bounds.left);
  const right = Math.min(innerWidth, bounds.right);
  const top = Math.max(0, bounds.top);
  const bottom = Math.min(innerHeight, bounds.bottom);
  if (right <= left || bottom <= top) return;

  const layer = document.createElement('div');
  layer.className = 'quiz-outgoing';
  layer.setAttribute('aria-hidden', 'true');
  layer.setAttribute('inert', '');
  Object.assign(layer.style, { left: left + 'px', top: top + 'px', width: (right - left) + 'px', height: (bottom - top) + 'px' });
  old.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  Object.assign(old.style, oldLayout, {
    position: 'absolute', left: (rect.left - left) + 'px', top: (rect.top - top) + 'px',
    width: rect.width + 'px', height: rect.height + 'px', minHeight: '0', margin: '0', transition: 'none'
  });
  if (textOnly) {
    old.style.setProperty('background', 'transparent', 'important');
    old.style.setProperty('border-color', 'transparent', 'important');
    Object.assign(old.style, { boxShadow: 'none', backdropFilter: 'none' });
  }
  layer.append(old);
  document.body.append(layer);
  old.scrollTop = scrollTop;

  questionSurface.classList.add('quiz-turn-active');
  const parts = [];
  if (textOnly) {
    for (const node of quizMotionTargets(old, true)) parts.push([node, [
      { transform: quizOffsetY(dragY), opacity: 1 },
      { transform: quizOffsetY(-54 * direction), opacity: 0, offset: .55 },
      { transform: quizOffsetY(-54 * direction), opacity: 0 }
    ]]);
    for (const node of quizMotionTargets(page, true)) parts.push([node, [
      { transform: quizOffsetY(46 * direction), opacity: 0 },
      { transform: quizOffsetY(46 * direction), opacity: 0, offset: .25 },
      { transform: quizOffsetY(0), opacity: 1 }
    ]]);
  } else {
    const distance = Math.ceil(Math.max(bottom - top, rect.height, dest.height)) + 28;
    const outgoing = -direction * distance;
    parts.push([old, [{ transform: quizOffsetY(dragY) }, { transform: quizOffsetY(outgoing) }]]);
    parts.push([page, [{ transform: quizOffsetY(direction * distance + dragY) }, { transform: quizOffsetY(0) }]]);
  }
  playQuizMotion(parts, duration, layer);
}

function renderQuizTurn(direction,pickedKey,dragX=0) {
  stopQuizMotion();
  const old=quizPage();
  if (!old || !quizCanSlide() || !old.animate) {
    renderCurrentSubject(pickedKey);
    return;
  }

  const rect=old.getBoundingClientRect();
  const scrollTop=old.scrollTop;
  const style=getComputedStyle(old);
  const oldLayout={padding:style.padding,borderRadius:style.borderRadius,
    overflow:style.overflow,scrollbarGutter:style.scrollbarGutter,
    scrollbarWidth:style.scrollbarWidth,display:style.display};
  const textOnly=state.cardSlideStyle==='text-fade';
  const duration=getSlideAnimMs();
  const sid=state.subject;
  renderCurrentSubject(pickedKey);

  const page=quizPage();
  if(!page || old.isConnected || sid!==state.subject || !rect.width || !rect.height)return;
  const dest=page.getBoundingClientRect();
  const bounds=(isDesktopZenWholeCard() ? questionSurface : questionSurface.parentElement).getBoundingClientRect();
  const left=Math.max(0,bounds.left,Math.min(rect.left,dest.left)-10);
  const right=Math.min(innerWidth,bounds.right,Math.max(rect.right,dest.right)+10);
  const top=Math.max(0,bounds.top);
  const bottom=Math.min(innerHeight,bounds.bottom,questionSurface.querySelector('.dock')?.getBoundingClientRect().top ?? innerHeight);
  if(right<=left || bottom<=top)return;

  // Reuse the detached outgoing card. Keep its exact viewport and inner
  // scroll offset, including long KaTeX explanations and open hints.
  const layer=document.createElement('div');
  layer.className='quiz-outgoing';
  layer.setAttribute('aria-hidden','true');
  layer.setAttribute('inert','');
  Object.assign(layer.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
  old.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  Object.assign(old.style,oldLayout,{position:'absolute',left:(rect.left-left)+'px',top:(rect.top-top)+'px',
    width:rect.width+'px',height:rect.height+'px',minHeight:'0',margin:'0',transition:'none'});
  if(textOnly) {
    old.style.setProperty('background','transparent','important');
    old.style.setProperty('border-color','transparent','important');
    Object.assign(old.style,{boxShadow:'none',backdropFilter:'none'});
  }
  layer.append(old);
  document.body.append(layer);
  old.scrollTop=scrollTop;

  questionSurface.classList.add('quiz-turn-active');
  const parts=[];
  if (textOnly) {
    for(const node of quizMotionTargets(old,true))parts.push([node,[
      {transform:quizOffset(dragX),opacity:1},
      {transform:quizOffset(-54*direction),opacity:0,offset:.55},
      {transform:quizOffset(-54*direction),opacity:0}
    ]]);
    for(const node of quizMotionTargets(page,true))parts.push([node,[
      {transform:quizOffset(46*direction),opacity:0},
      {transform:quizOffset(46*direction),opacity:0,offset:.25},
      {transform:quizOffset(0),opacity:1}
    ]]);
  } else {
    const distance=Math.ceil(Math.max(right-left,rect.width,dest.width))+24;
    const outgoing=-direction*distance;
    parts.push([old,[{transform:quizOffset(dragX)},{transform:quizOffset(outgoing)}]]);
    parts.push([page,[{transform:quizOffset(direction*distance+dragX)},{transform:quizOffset(0)}]]);
  }
  playQuizMotion(parts,duration,layer);
}

function resetQuizDrag() {
  const swipe=questionSwipe;
  questionSwipe=null;
  if (swipe?.targets) {
    for(const node of swipe.targets) {
      node.style.removeProperty('transform');
      node.classList.remove('quiz-dragging');
    }
  }
  return swipe;
}

function releaseQuizSwipe(e,cancel=false) {
  if(questionSwipe?.id!==e.pointerId)return;
  const swipe=resetQuizDrag();
  if(!swipe.target.isConnected)return;
  if (swipe.vertical && window.scanInk?.active) {
    const dx=e.clientX-swipe.x, dy=e.clientY-swipe.y;
    const direction = dy < 0 ? 1 : -1;
    const canMove = direction > 0 ? (window.scanInk.index < window.scanInk.items.length - 1) : (window.scanInk.index > 0);
    if (!cancel && Math.abs(dy) > 52 && Math.abs(dy) > 1.3 * Math.abs(dx) && canMove) {
      stepScanInk(direction, swipe.offset);
    } else if (swipe.offset && quizCanSlide()) {
      playQuizMotion(swipe.targets.map(node => [node, [
        { transform: quizOffsetY(swipe.offset) }, { transform: quizOffsetY(0) }
      ]]), Math.min(230, getSlideAnimMs()));
    }
    return;
  }
  if(!swipe.horizontal)return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
  const direction=dx>0?-1:1;
  if(!cancel && Math.abs(dx)>CARD_SWIPE_THRESHOLD && Math.abs(dx)>1.6*Math.abs(dy) && canMoveQuiz(direction)) {
    moveQuizFrame(direction,swipe.offset);
  } else if(swipe.offset && quizCanSlide()) {
    playQuizMotion(swipe.targets.map(node=>[node,[
      {transform:quizOffset(swipe.offset)},{transform:quizOffset(0)}
    ]]),Math.min(230,getSlideAnimMs()));
  }
}

function canMoveQuiz(direction) {
  return direction<0 ? (quizTrail.live ? quizTrail.index>0 : quizTrail.past.length>0) : !!quizTrail.live;
}

let scanTouchSwipe = null;
function resetScanTouchDrag() {
  const st = scanTouchSwipe;
  scanTouchSwipe = null;
  if (st?.targets) {
    for (const node of st.targets) {
      node.style.removeProperty('transform');
      node.classList.remove('quiz-dragging');
    }
  }
  return st;
}
questionSurface.addEventListener('touchstart', e => {
  if (!window.scanInk?.active || isVocabSubject() || e.touches.length !== 1) return;
  const t = e.touches[0];
  if (t.touchType === 'stylus') return;
  const target = e.target;
  const math = target.closest?.('.katex-display');
  if (math && math.scrollWidth > math.clientWidth + 2) return;
  if (target.closest?.('input,textarea,select,summary,a,.demo-canvas')) return;
  const card = target.closest?.('.card') || quizPage();
  if (!card) return;
  stopQuizMotion();
  resetScanTouchDrag();
  scanTouchSwipe = {
    id: t.identifier, x: t.clientX, y: t.clientY, t0: Date.now(),
    card, targets: null, offset: 0, locked: false, rejected: false
  };
}, { passive: true });
questionSurface.addEventListener('touchmove', e => {
  const st = scanTouchSwipe;
  if (!st || st.rejected || !window.scanInk?.active) return;
  const t = Array.from(e.touches).find(x => x.identifier === st.id);
  if (!t) return;
  const dx = t.clientX - st.x, dyRaw = t.clientY - st.y, dy = Math.abs(dyRaw);
  if (!st.locked) {
    if (Math.abs(dx) > 14 && Math.abs(dx) > dy) { st.rejected = true; resetScanTouchDrag(); return; }
    if (dy < 10) return;
    const sc = questionSurface.parentElement;
    const atTop = !sc || sc.scrollTop <= 8;
    const atBottom = !sc || (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 8);
    if ((dyRaw < 0 && !atBottom) || (dyRaw > 0 && !atTop)) { st.rejected = true; resetScanTouchDrag(); return; }
    st.locked = true;
  }
  if (e.cancelable) e.preventDefault();
  if (!quizCanSlide()) return;
  const text = state.cardSlideStyle === 'text-fade';
  if (!st.targets) st.targets = quizMotionTargets(st.card, text);
  const dir = dyRaw < 0 ? 1 : -1;
  const canMove = dir > 0 ? (window.scanInk.index < window.scanInk.items.length - 1) : (window.scanInk.index > 0);
  const travel = text ? Math.max(-44, Math.min(44, dyRaw)) : dyRaw;
  st.offset = cardDragOffset(travel) * (canMove ? 1 : .25);
  for (const node of st.targets) {
    node.classList.add('quiz-dragging');
    node.style.transform = quizOffsetY(st.offset);
  }
}, { passive: false });
function finishScanTouchSwipe(e, cancel = false) {
  const st = scanTouchSwipe;
  if (!st) return;
  const t = Array.from(e.changedTouches || []).find(x => x.identifier === st.id);
  if (!t && !cancel) return;
  const saved = resetScanTouchDrag();
  if (!saved || !saved.locked || !saved.card?.isConnected || !window.scanInk?.active) return;
  const dy = t ? (t.clientY - saved.y) : 0;
  const dt = Date.now() - saved.t0;
  const dir = dy < 0 ? 1 : -1;
  const canMove = dir > 0 ? (window.scanInk.index < window.scanInk.items.length - 1) : (window.scanInk.index > 0);
  const fastFlick = Math.abs(dy) >= 20 && dt <= 260;
  if (!cancel && canMove && (Math.abs(dy) >= 38 || fastFlick)) {
    stepScanInk(dir, saved.offset);
  } else if (saved.offset && quizCanSlide() && saved.targets) {
    playQuizMotion(saved.targets.map(node => [node, [
      { transform: quizOffsetY(saved.offset) }, { transform: quizOffsetY(0) }
    ]]), Math.min(220, getSlideAnimMs()));
  }
}
questionSurface.addEventListener('touchend', e => finishScanTouchSwipe(e, false), { passive: true });
questionSurface.addEventListener('touchcancel', e => finishScanTouchSwipe(e, true), { passive: true });

questionSurface.addEventListener('pointerdown',e=>{
  const isScanInk = Boolean(window.scanInk?.active);
  if(isVocabSubject()||(!isScanInk && !quizTrail.past.length)||e.pointerType==='pen'||(isScanInk && e.pointerType==='touch')||e.button!==0||!e.isPrimary)return;
  const math=e.target.closest('.katex-display');
  if (math && math.scrollWidth>math.clientWidth+1)return;
  const card=e.target.closest('.card,.done-box') || (quizMotion && e.target===questionSurface ? quizPage() : null);
  if (!card || e.target.closest('input,textarea,summary,details,button:not(.q-opt),a,.q-figs,.demo-canvas'))return;
  stopQuizMotion();
  resetQuizDrag();
  questionSwipe={x:e.clientX,y:e.clientY,id:e.pointerId,target:card,offset:0,horizontal:false,vertical:false,scanInk:isScanInk};
});
questionSurface.addEventListener('pointermove',e=>{
  const swipe=questionSwipe;
  if(!swipe || e.pointerId!==swipe.id)return;
  const dx=e.clientX-swipe.x, dyRaw=e.clientY-swipe.y, dy=Math.abs(dyRaw);
  if (swipe.scanInk && window.scanInk?.active) {
    if (!swipe.vertical) {
      if (Math.abs(dx) > 16 && Math.abs(dx) > dy) { resetQuizDrag(); return; }
      if (dy < 14 || dy <= Math.abs(dx) * 1.25) return;
      const sc = questionSurface.parentElement;
      const atTop = !sc || sc.scrollTop <= 6;
      const atBottom = !sc || (sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 6);
      if ((dyRaw < 0 && !atBottom) || (dyRaw > 0 && !atTop)) { resetQuizDrag(); return; }
      swipe.vertical = true;
      if (questionSurface.hasPointerCapture?.(e.pointerId) === false && e.buttons) questionSurface.setPointerCapture(e.pointerId);
    }
    if (e.cancelable) e.preventDefault();
    if (!quizCanSlide()) return;
    const text = state.cardSlideStyle === 'text-fade';
    if (!swipe.targets) swipe.targets = quizMotionTargets(swipe.target, text);
    const dir = dyRaw < 0 ? 1 : -1;
    const canMove = dir > 0 ? (window.scanInk.index < window.scanInk.items.length - 1) : (window.scanInk.index > 0);
    const travel = text ? Math.max(-44, Math.min(44, dyRaw)) : dyRaw;
    swipe.offset = cardDragOffset(travel) * (canMove ? 1 : .25);
    for (const node of swipe.targets) {
      node.classList.add('quiz-dragging');
      node.style.transform = quizOffsetY(swipe.offset);
    }
    return;
  }
  if(!swipe.horizontal) {
    if(dy>14 && dy>Math.abs(dx)){resetQuizDrag();return;}
    if(Math.abs(dx)<12 || Math.abs(dx)<=dy*1.4)return;
    swipe.horizontal=true;
    if(questionSurface.hasPointerCapture?.(e.pointerId)===false && e.buttons)questionSurface.setPointerCapture(e.pointerId);
  }
  if(e.cancelable)e.preventDefault();
  if(!quizCanSlide())return;
  const text=state.cardSlideStyle==='text-fade';
  if(!swipe.targets)swipe.targets=quizMotionTargets(swipe.target,text);
  const travel=text ? Math.max(-38,Math.min(38,dx)) : dx;
  swipe.offset=cardDragOffset(travel)*(canMoveQuiz(dx>0?-1:1) ? 1 : .28);
  for (const node of swipe.targets) {
    node.classList.add('quiz-dragging');
    node.style.transform=quizOffset(swipe.offset);
  }
});
questionSurface.addEventListener('pointerup',e=>releaseQuizSwipe(e));
questionSurface.addEventListener('pointercancel',e=>releaseQuizSwipe(e,true));
questionSurface.addEventListener('lostpointercapture',e=>{
  // Touch starts with implicit capture on the child. Its loss bubbles here
  // when the stage takes over the drag, before the finger actually lifts.
  if (e.target===questionSurface) releaseQuizSwipe(e,true);
});
function clearQuizTransitions() {
  stopQuizMotion();
  resetQuizDrag();
}
window.addEventListener('resize',clearQuizTransitions);
window.addEventListener('blur',clearQuizTransitions);
