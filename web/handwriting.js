// Local scratch paper. Strokes stay in IndexedDB, separate from cloud
// progress and the question bank. Only explicit recognition sends an image.
const ink = {
  key:'', pending:0, stroke:null, lines:[], undo:[], erase:false, penOnly:false, color:'#0F172A',
  penKind:'answer', answerColor:'#0F172A', gradeColor:'#DC2626', hlColor:'#FACC15',
  answerOpen:false, answerTab:'ALL',
  view:{x:0,y:0,z:1}, move:false, auto:true, hand:'right', cooldown:false, ready:false, db:null, revision:0, busy:false
};
const inkEl=id=>document.getElementById(id);
try { ink.auto=localStorage.getItem('dingdeck_auto_pen')!=='off'; } catch {}
try { ink.hand=localStorage.getItem('dingdeck_ink_hand')==='left'?'left':'right'; } catch {}
if (inkEl('autoPen')) inkEl('autoPen').checked=ink.auto;
function applyInkHandClass() {
  let stateHand = '';
  try { stateHand = (typeof state !== 'undefined' && state && state.inkHand) ? state.inkHand : ''; } catch {}
  const side = (stateHand === 'left' || stateHand === 'right') ? stateHand : ink.hand;
  ink.hand = side === 'left' ? 'left' : 'right';
  document.body.classList.toggle('ink-left-hand', ink.hand === 'left');
  const sel = inkEl('inkHandPref');
  if (sel) sel.value = ink.hand;
}
applyInkHandClass();
function setInkHand(side, silent = false) {
  const next = side === 'left' ? 'left' : 'right';
  ink.hand = next;
  if (typeof state !== 'undefined' && state) {
    state.inkHand = next;
    if (typeof saveState === 'function') saveState();
  }
  try { localStorage.setItem('dingdeck_ink_hand', next); } catch {}
  applyInkHandClass();
  if (!silent && typeof showKeyToast === 'function') {
    showKeyToast(next === 'left' ? '已切换为左手习惯（右题左写）' : '已切换为右手习惯（左题右写）', 'ok');
  }
}
function toggleInkHandQuick() {
  setInkHand(ink.hand === 'left' ? 'right' : 'left');
  if (ink.key) requestAnimationFrame(() => replayInk());
}
let inkSplitAnim = null;
function finishInkSplitAnim() {
  const a = inkSplitAnim;
  if (!a) return;
  inkSplitAnim = null;
  try { a.anim.cancel(); } catch {}
  const pane = inkEl('penPane');
  if (pane) {
    pane.style.width = '';
    pane.style.height = '';
    pane.style.left = '';
    pane.style.right = '';
    pane.style.bottom = '';
  }
  document.body.classList.remove('ink-split-anim');
  ink.animatingSplit = false;
  if (ink.key) replayInk();
}

function animateInkSplitRatio(mutateFn) {
  const pane = inkEl('penPane');
  if (!pane || pane.hidden || !document.body.classList.contains('ink-work')) {
    mutateFn();
    return;
  }
  finishInkSplitAnim();
  const canAnim = typeof pane.animate === 'function'
    && (typeof isZenMorphAnimEnabled !== 'function' || isZenMorphAnimEnabled())
    && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!canAnim) {
    mutateFn();
    if (ink.key) requestAnimationFrame(() => replayInk());
    return;
  }
  const r0 = pane.getBoundingClientRect();
  document.body.classList.add('ink-split-anim');
  ink.animatingSplit = true;
  mutateFn();
  const r1 = pane.getBoundingClientRect();
  const vertical = (r0.top > 10 || r1.top > 10) && Math.abs(r0.width - r1.width) < 6;
  const leftHand = !vertical && document.body.classList.contains('ink-left-hand');
  const dx = leftHand ? (r0.right - r1.right) : (r0.left - r1.left);
  const dy = r0.top - r1.top;
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) {
    document.body.classList.remove('ink-split-anim');
    ink.animatingSplit = false;
    return;
  }
  // Keep larger sheet geometry during GPU slide so zero empty seam appears and canvas never reallocates mid-flight!
  if (vertical) {
    pane.style.bottom = 'auto';
    pane.style.height = Math.ceil(Math.max(r0.height, r1.height)) + 'px';
  } else if (leftHand) {
    pane.style.left = 'auto';
    pane.style.width = Math.ceil(Math.max(r0.width, r1.width)) + 'px';
  } else {
    pane.style.right = 'auto';
    pane.style.width = Math.ceil(Math.max(r0.width, r1.width)) + 'px';
  }
  const fromT = vertical ? `translate3d(0,${dy}px,0)` : `translate3d(${dx}px,0,0)`;
  const anim = pane.animate(
    [{ transform: fromT }, { transform: 'translate3d(0,0,0)' }],
    { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
  );
  const tok = { anim };
  inkSplitAnim = tok;
  const done = () => { if (inkSplitAnim === tok) finishInkSplitAnim(); };
  anim.onfinish = done;
  anim.oncancel = done;
}

function toggleInkReviewPeek() {
  if (!document.body.classList.contains('ink-review-expand')) return;
  animateInkSplitRatio(() => {
    const peeking = document.body.classList.toggle('ink-review-peek');
    const btn = inkEl('inkExpandToggle');
    if (btn) btn.textContent = peeking ? '⤡ 缩回草稿' : '⤢ 展开草稿';
  });
}
function setAutoPen(enabled) {
  ink.auto=enabled;ink.cooldown=false;
  try {localStorage.setItem('dingdeck_auto_pen',enabled?'on':'off');} catch {}
}

function currentInkKey() {
  if(!state?.subject)return '';
  if(isVocabSubject()) {
    const ui=state.vocabUI[state.subject];
    return ui?.mode==='reading' && activeReadingPaper?.id && document.querySelector('#stage .cet-paper') ?
      state.subject+'/exam/'+activeReadingPaper.id : '';
  }
  const qui = state.quizUI?.[state.subject];
  if (qui?.view === 'exam' && typeof activePracticeExam !== 'undefined' && activePracticeExam?.id && document.querySelector('#stage .pe-paper')) {
    return state.subject + '/practice-exam/' + activePracticeExam.id;
  }
  if (!queue[0] || !document.querySelector('#stage .card-top')) return '';
  const q = queue[0];
  const base = state.subject + '/question/' + q.id;
  const m = (typeof solutionDraft !== 'undefined' && solutionDraft?.question?.id === q.id && solutionDraft?.key)
    ? /#(\d+)$/.exec(solutionDraft.key)
    : null;
  return m ? (base + '#' + m[1]) : base;
}

function inkDatabase() {
  if(!ink.db) ink.db=new Promise((resolve,reject)=>{
    const request=indexedDB.open('DingDeckScratch',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('pages');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
  return ink.db;
}

function inkStatus(text) {
  const el=inkEl('inkStatus');
  if(el)el.textContent=text;
}
async function persistInk(changed=true) {
  if(!ink.key || !ink.ready)return;
  if(changed) {
    ink.revision++;
    ink.recognition=null;
    inkEl('inkRecognition').hidden=true;
  }
  const key=ink.key, revision=ink.revision;
  const payload={lines:ink.lines.slice(),view:{...ink.view},recognition:ink.recognition};
  try {
    const db=await inkDatabase();
    const tx=db.transaction('pages','readwrite');
    const store=tx.objectStore('pages');
    if(payload.lines.length)store.put(payload,key);else store.delete(key);
    await new Promise((ok,fail)=>{tx.oncomplete=ok;tx.onabort=tx.onerror=fail;});
    if(ink.key===key && revision===ink.revision)inkStatus('已保存在本机');
  } catch {
    if(ink.key===key)inkStatus('未能保存笔迹，请检查本机存储');
  }
}

async function persistInkRecognitionForKey(targetKey, recognition) {
  if (!targetKey || !recognition) return;
  try {
    const db = await inkDatabase();
    const tx = db.transaction('pages', 'readwrite');
    const store = tx.objectStore('pages');
    const existing = await new Promise((ok, fail) => {
      const req = store.get(targetKey);
      req.onsuccess = () => ok(req.result);
      req.onerror = () => fail(req.error);
    });
    if (existing && Array.isArray(existing.lines) && existing.lines.length) {
      store.put({ ...existing, recognition }, targetKey);
    }
    await new Promise((ok, fail) => { tx.oncomplete = ok; tx.onabort = tx.onerror = fail; });
  } catch {}
}

function strokeSegment(ctx,from,to,erase,color,forExport=false,hl=false) {
  ctx.save();
  if (erase) {
    if (forExport) {
      ctx.globalCompositeOperation='source-over';
      ctx.strokeStyle='#fff';
    } else {
      ctx.globalCompositeOperation='destination-out';
      ctx.strokeStyle='rgba(0,0,0,1)';
    }
    ctx.lineWidth=37;
  } else if (hl) {
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=0.32;
    ctx.strokeStyle=color||'#FACC15';
    ctx.lineWidth=26;
  } else {
    ctx.globalCompositeOperation='source-over';
    ctx.strokeStyle=color||'#193c63';
    ctx.lineWidth=2.1+3.2*to[2];
  }
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.beginPath();ctx.moveTo(from[0],from[1]);ctx.lineTo(to[0]+.001,to[1]);ctx.stroke();
  ctx.restore();
}

function paintHighlighterStroke(ctx, points, color) {
  if (!points || !points.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.34;
  ctx.strokeStyle = color || '#FACC15';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  if (points.length === 1) {
    ctx.lineTo(points[0][0] + 0.1, points[0][1] + 0.1);
  } else {
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.stroke();
  ctx.restore();
}

function inkBounds(lines = ink.lines) {
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for (const line of lines) if(!line.erase) for(const [x,y] of line.points) {
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  return Number.isFinite(x0) ? {x:x0-36,y:y0-36,w:x1-x0+72,h:y1-y0+72} : null;
}

function paintInk(canvas,view,active=false,customLines=null,forExport=false) {
  const ctx=canvas.getContext('2d');
  ctx.setTransform(1,0,0,1,0,0);
  if (forExport) {
    ctx.fillStyle='white';
    ctx.fillRect(0,0,canvas.width,canvas.height);
  } else {
    ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  const {x,y,z}=view;
  ctx.setTransform(z,0,0,z,-x*z,-y*z);
  const baseLines=customLines || ink.lines;
  const strokes=active && ink.stroke && !customLines ? [...baseLines,ink.stroke]:baseLines;
  for (const {points,erase,color,hl} of strokes) {
    if (hl && !erase) {
      paintHighlighterStroke(ctx, points, color);
      continue;
    }
    for(let i=0;i<points.length;i++)strokeSegment(ctx,points[i-1]||points[i],points[i],erase,color,forExport,false);
  }
}

function syncInkPaperDotGrid(canvas) {
  const paper = canvas?.parentElement;
  if (!paper || !canvas.clientWidth) return;
  const cssPerWorld = (canvas.clientWidth / 1200) * (ink.view.z || 1);
  let step = 28 * cssPerWorld;
  while (step < 11) step *= 2;
  while (step > 44) step /= 2;
  const ox = ((-ink.view.x * cssPerWorld) % step + step) % step;
  const oy = ((-ink.view.y * cssPerWorld) % step + step) % step;
  paper.style.backgroundSize = `${step.toFixed(2)}px ${step.toFixed(2)}px`;
  paper.style.backgroundPosition = `${ox.toFixed(2)}px ${oy.toFixed(2)}px`;
}

function replayInk() {
  const c=inkEl('inkCanvas');
  if(!c)return;
  // World coordinates use the old 1200-unit width. Only the viewport is a bitmap.
  const width=c.clientWidth, height=c.clientHeight;
  if(!width || !height)return;
  const pixels=Math.max(1,Math.round(1200*height/width));
  if(c.height!==pixels)c.height=pixels;
  paintInk(c,ink.view,true,null,false);
  syncInkPaperDotGrid(c);
  inkEl('inkZoom').textContent=Math.round(ink.view.z*100)+'%';
}

function inkImage(lines = ink.lines) {
  const area=inkBounds(lines);
  if(!area)throw new Error('请先写下内容');
  const z=Math.min(2.2,2600/Math.max(area.w,area.h));
  const sheet=document.createElement('canvas');
  sheet.width=Math.ceil(area.w*z);sheet.height=Math.ceil(area.h*z);
  paintInk(sheet,{x:area.x,y:area.y,z},false,lines,true);
  return sheet.toDataURL('image/png');
}

function fitInk(reset=false) {
  const area=inkBounds(), c=inkEl('inkCanvas');
  if(reset || !area)ink.view={x:0,y:0,z:1};
  else {
    const z=Math.min(1,c.width/area.w,c.height/area.h);
    ink.view={x:area.x+(area.w-c.width/z)/2,y:area.y+(area.h-c.height/z)/2,z};
  }
  replayInk();
  persistInk(false);
}

function attachInkHandlers(c) {
  const ctx=c.getContext('2d');
  const touches=new Map();
  let drag=null,frame=0;
  const redraw=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;replayInk();});};
  function pixel(e) {
    const r=c.getBoundingClientRect();
    return {x:(e.clientX-r.left)*c.width/r.width,y:(e.clientY-r.top)*c.height/r.height};
  }
  function mark(e) {
    const p=pixel(e),{x,y,z}=ink.view;
    const pt=[Math.round(x+p.x/z),Math.round(y+p.y/z),Math.round((e.pressure||.5)*20)/20];
    const stroke=ink.stroke;
    stroke.points.push(pt);
    if (stroke.hl && !stroke.erase) {
      replayInk();
      return;
    }
    ctx.setTransform(z,0,0,z,-x*z,-y*z);
    const prev = stroke.points.length >= 2 ? stroke.points[stroke.points.length - 2] : pt;
    strokeSegment(ctx,prev,pt,stroke.erase,stroke.color,false,false);
  }
  function touchTransform() {
    const [a,b]=[...touches.values()];
    if(!b)return {...a,d:0};
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y)};
  }
  function anchor(p) {
    drag={...p,view:{...ink.view}};
  }
  function pan(p) {
    const old=drag.view;
    const z=drag.d && p.d ? Math.max(.06,Math.min(5,old.z*p.d/drag.d)) : old.z;
    ink.view={x:old.x+drag.x/old.z-p.x/z,y:old.y+drag.y/old.z-p.y/z,z};
    redraw();
  }
  function end(e) {
    if(ink.stroke?.id===e.pointerId)finishInk(e.type==='pointercancel');
    if(touches.delete(e.pointerId) && drag && touches.size) {anchor(touchTransform());return;}
    if(drag && !touches.size) {drag=null;persistInk(false);}
  }
  c.onpointerdown=e=>{
    if (!ink.ready) return;
    const pen=e.pointerType==='pen', touch=e.pointerType==='touch';
    if(touch && (ink.stroke?.pen || e.width>=38 || e.height>=38))return;
    if(pen) {
      if(ink.stroke?.touch)finishInk(true);
      touches.clear();drag=null;
      ink.penOnly=true;
      penTool('refresh');
    }
    if (ink.stroke && !touch) return;
    e.preventDefault();try { c.setPointerCapture(e.pointerId); } catch {}
    if(touch)touches.set(e.pointerId,pixel(e));
    if (ink.move || e.button===1 || e.button===2 || (touch && (touches.size>1 || ink.penOnly))) {
      if(ink.stroke?.touch)finishInk(true);
      anchor(touch ? touchTransform() : pixel(e));return;
    }
    const isHl = !ink.erase && ink.penKind === 'hl';
    ink.stroke={id:e.pointerId,pen,touch,erase:ink.erase||e.button===5||!!(e.buttons&32),color:ink.color,hl:isHl,points:[]};
    mark(e);
  };
  c.onpointermove=e=>{
    if(touches.has(e.pointerId))touches.set(e.pointerId,pixel(e));
    if(drag) {
      if(touches.has(e.pointerId))pan(touchTransform());
      else if(e.pointerType!=='touch' && c.hasPointerCapture(e.pointerId))pan(pixel(e));
      return;
    }
    if(e.pointerId!==ink.stroke?.id)return;
    const points=e.getCoalescedEvents?.();
    if(points?.length)points.forEach(mark);else mark(e);
  };
  c.onpointerup=c.onpointercancel=c.onlostpointercapture=end;
  c.oncontextmenu=e=>e.preventDefault();
  c.onwheel=e=>{
    if(ink.stroke)return;
    e.preventDefault();
    const p=pixel(e),{x,y,z}=ink.view;
    if(e.ctrlKey || e.metaKey) {
      const next=Math.max(.06,Math.min(5,z*Math.exp(-e.deltaY*.002)));
      ink.view={x:x+p.x/z-p.x/next,y:y+p.y/z-p.y/next,z:next};
    } else {
      ink.view.x+=(e.deltaX+(e.shiftKey?e.deltaY:0))/z;
      if(!e.shiftKey)ink.view.y+=e.deltaY/z;
    }
    redraw();
    clearTimeout(ink.wheelTimer);
    ink.wheelTimer=setTimeout(()=>persistInk(false),160);
  };
  ink.observer=new ResizeObserver(() => { if (!ink.animatingSplit) redraw(); });
  ink.observer.observe(c);
  ink.resetGesture=()=>{drag=null;touches.clear();clearTimeout(ink.wheelTimer);};
}

function finishInk(cancel=false) {
  const stroke=ink.stroke;
  if(!stroke)return;
  ink.stroke=null;
  if(cancel) { replayInk();return; }
  ink.lines.push({points:stroke.points,erase:stroke.erase,color:stroke.color,...(stroke.hl?{hl:true}:{})});
  ink.undo=[];
  persistInk();
}

async function loadInk(key, fresh=false) {
  finishInk();
  ink.resetGesture?.();
  closeInkPrompt();
  ink.recognition=null;
  ink.view={x:0,y:0,z:1};
  inkEl('inkToast').hidden=true;
  ink.key=key;
  const seq=++ink.pending;
  ink.ready=false;ink.lines=[];ink.undo=[];ink.revision++;ink.busy=false;
  inkEl('inkRecognition').hidden=true;
  const azBtn = inkEl('inkAnalyze'); if (azBtn) azBtn.disabled=false;
  const paper = inkEl('inkCanvas')?.parentElement;
  if (paper) {
    paper.scrollTop=0;
    if (fresh) {
      paper.classList.remove('ink-paper-refresh');
      void paper.offsetWidth;
      paper.classList.add('ink-paper-refresh');
    }
  }
  const titleEl = inkEl('inkTitle');
  if (titleEl) {
    if (isVocabSubject()) titleEl.textContent='阅读卷草稿';
    else if (state.quizUI?.[state.subject]?.view === 'exam') titleEl.textContent='练习卷 · 无界草稿纸';
    else if (window.scanInk?.active) titleEl.textContent=`第 ${window.scanInk.index + 1}/${window.scanInk.items.length} 题 · 草稿纸`;
    else titleEl.textContent='第 '+queue[0].qnum+' 题草稿';
  }
  if (ink.answerOpen) renderInkAnswerDrawer();
  replayInk();
  if (fresh) {
    ink.ready=true;
    inkStatus('新题空白草稿 · 选答后自动识别笔迹');
    return;
  }
  inkStatus('读取中…');
  try {
    const db=await inkDatabase();
    const lines=await new Promise((ok,fail)=>{
      const req=db.transaction('pages').objectStore('pages').get(key);
      req.onsuccess=()=>ok(req.result||[]);req.onerror=()=>fail(req.error);
    });
    if(seq!==ink.pending)return;
    ink.lines=Array.isArray(lines)?lines:lines.lines||[];
    if(lines.view)ink.view=lines.view;
    ink.ready=true;
    ink.recognition=lines.recognition;
    if(ink.recognition && (isVocabSubject() || ink.recognition.key===solutionDraft?.key))
      showInkEditor(isVocabSubject(),queue[0],ink.recognition.key);
    replayInk();inkStatus(ink.lines.length?'已恢复本机笔迹':'本机草稿 · 不随进度同步');
  } catch {
    if(seq===ink.pending) {ink.ready=true;inkStatus('存储不可用，本页草稿仅临时保留');}
  }
}

function getInkPaletteSpec() {
  const cw = window.DingColorWheel;
  if (ink.penKind === 'grade') {
    return {
      slotKey: 'grade_pen',
      defaults: ['#DC2626', '#15803D', '#EA580C', '#1D4ED8'],
      title: '🎨 批改笔调色盘',
    };
  }
  if (ink.penKind === 'hl') {
    return {
      slotKey: 'highlighter',
      defaults: ['#FACC15', '#4ADE80', '#38BDF8', '#FB7185'],
      title: '🎨 荧光笔调色盘',
    };
  }
  return {
    slotKey: 'board',
    defaults: cw ? cw.DEFAULT_BOARD_COLORS : ['#0F172A', '#1D4ED8', '#DC2626', '#15803D'],
    title: '🎨 答题笔调色盘',
  };
}

function syncActiveInkColorFromKind() {
  if (ink.penKind === 'grade') ink.color = ink.gradeColor || '#DC2626';
  else if (ink.penKind === 'hl') ink.color = ink.hlColor || '#FACC15';
  else ink.color = ink.answerColor || '#0F172A';
}

function setActiveInkKindColor(hex) {
  if (ink.penKind === 'grade') ink.gradeColor = hex;
  else if (ink.penKind === 'hl') ink.hlColor = hex;
  else ink.answerColor = hex;
  ink.color = hex;
}

function scrollPracticeExamToQ(qnum) {
  const target = document.querySelector(`#stage .pe-q-card[data-pe-qnum="${CSS.escape(String(qnum))}"]`);
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.classList.remove('rs-pulse-focus');
  void target.offsetWidth;
  target.classList.add('rs-pulse-focus');
  setTimeout(() => target.classList.remove('rs-pulse-focus'), 900);
}

function renderInkAnswerDrawer(tab = ink.answerTab) {
  const pane = inkEl('penPane');
  if (pane) pane.scrollTop = 0;
  const drawer = inkEl('inkAnswerDrawer');
  const btn = inkEl('inkAnswerBtn');
  if (btn) btn.setAttribute('aria-pressed', String(ink.answerOpen));
  if (!drawer) return;
  drawer.hidden = !ink.answerOpen;
  if (!ink.answerOpen) {
    requestAnimationFrame(() => replayInk());
    return;
  }

  const md = typeof renderMd === 'function' ? renderMd : (s => esc(s));
  const isPracticeExam = !isVocabSubject() && state.quizUI?.[state.subject]?.view === 'exam' && typeof activePracticeExam !== 'undefined' && activePracticeExam;

  if (isPracticeExam) {
    const exam = activePracticeExam;
    const qs = Array.isArray(exam.questions) ? exam.questions : [];
    const objQs = qs.filter(q => q.qtype === 'single' || q.qtype === 'multi');
    const subjQs = qs.filter(q => q.qtype !== 'single' && q.qtype !== 'multi');
    const avail = [{ id: 'ALL', label: `全部 (${qs.length}题)` }];
    if (objQs.length) avail.push({ id: 'OBJ', label: `选择题 (${objQs.length}题)` });
    if (subjQs.length) avail.push({ id: 'SUBJ', label: `填空/解答 (${subjQs.length}题)` });
    if (!avail.some(x => x.id === tab)) tab = 'ALL';
    ink.answerTab = tab;
    const list = tab === 'OBJ' ? objQs : (tab === 'SUBJ' ? subjQs : qs);
    drawer.innerHTML = `
      <div class="ink-ans-hdr">
        <div class="ink-ans-tabs">
          ${avail.map(t => `<button type="button" class="rs-ans-tab ${t.id === tab ? 'active' : ''}" onclick="renderInkAnswerDrawer('${t.id}')">${esc(t.label)}</button>`).join('')}
        </div>
        <button type="button" class="rs-mini-btn" onclick="toggleInkAnswerDrawer(false)">收起答案</button>
      </div>
      <div class="ink-ans-body">
        ${list.map(q => {
          const isObj = q.qtype === 'single' || q.qtype === 'multi';
          const picked = String(exam.answers?.[q.qnum] || '').trim();
          let statusCls = 'self', statusTxt = '手动核对';
          if (isObj && picked) {
            const ok = picked.toUpperCase().split('').sort().join('') === String(q.answer || '').toUpperCase().split('').sort().join('');
            statusCls = ok ? 'ok' : 'bad';
            statusTxt = ok ? '✅ 正确' : `❌ 你选 ${picked}`;
          }
          return `
            <div class="rs-ans-card ${statusCls}" onclick="scrollPracticeExamToQ('${esc(q.qnum)}')">
              <div class="rs-ans-top">
                <div class="rs-ans-q"><b>第 ${esc(q.qnum)} 题</b> · <span class="rs-ans-key">${esc(q.topic || '')}</span></div>
                <span class="rs-ans-st ${statusCls}">${esc(statusTxt)}</span>
              </div>
              <div class="rs-ans-opt-txt"><b>标准答案：</b>${md(String(q.answer || ''))}</div>
              ${q.explanation ? `<div class="rs-ans-cn"><b>详解：</b>${md(String(q.explanation))}</div>` : ''}
              ${q.keyPoints?.length ? `<div class="rs-ans-mean"><b>踩分点：</b><span>${esc(q.keyPoints.join(' · '))}</span></div>` : ''}
              <div class="rs-ans-acts" onclick="event.stopPropagation()">
                <button type="button" class="rs-mini-btn" onclick="scrollPracticeExamToQ('${esc(q.qnum)}')">定位本题</button>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  } else {
    const q = queue?.[0];
    if (!q) {
      drawer.innerHTML = `<div class="ink-ans-hdr"><b>📋 参考答案</b><button type="button" class="rs-mini-btn" onclick="toggleInkAnswerDrawer(false)">收起</button></div><div class="ink-ans-body"><div style="color:var(--muted);font-size:12.5px">当前暂无可核对题目。</div></div>`;
    } else {
      const topics = typeof questionTopics === 'function' ? questionTopics(q) : [];
      drawer.innerHTML = `
        <div class="ink-ans-hdr">
          <b>📋 ${esc(q.set || '')} 第 ${esc(q.qnum)} 题 · 答案与解析</b>
          <button type="button" class="rs-mini-btn" onclick="toggleInkAnswerDrawer(false)">收起答案</button>
        </div>
        <div class="ink-ans-body">
          <div class="rs-ans-card self" style="cursor:default">
            <div class="rs-ans-opt-txt"><b>参考答案：</b>${md(String(q.answer || ''))}</div>
            ${q.explanation ? `<div class="rs-ans-cn"><b>详解：</b>${md(String(q.explanation))}</div>` : ''}
            ${topics.length ? `<div class="rs-ans-mean"><b>考点：</b><span>${esc(topics.join('、'))}</span></div>` : ''}
          </div>
        </div>`;
    }
  }
  if (typeof renderKatexIn === 'function') renderKatexIn(drawer);
  requestAnimationFrame(() => replayInk());
}

function toggleInkAnswerDrawer(forceState) {
  ink.answerOpen = typeof forceState === 'boolean' ? forceState : !ink.answerOpen;
  renderInkAnswerDrawer();
}

function penTool(mode) {
  const canvas=inkEl('inkCanvas');
  if(mode==='finger')ink.penOnly=!ink.penOnly;
  else if (mode==='answer' || mode==='pen') {
    ink.move=false; ink.erase=false; ink.penKind='answer';
    syncActiveInkColorFromKind();
    if (ink.answerOpen) toggleInkAnswerDrawer(false);
  } else if (mode==='grade') {
    ink.move=false; ink.erase=false; ink.penKind='grade';
    syncActiveInkColorFromKind();
    if (!ink.answerOpen) toggleInkAnswerDrawer(true);
  } else if (mode==='hl') {
    ink.move=false; ink.erase=false; ink.penKind='hl';
    syncActiveInkColorFromKind();
  } else if (['move','erase'].includes(mode)) {ink.move=mode==='move';ink.erase=mode==='erase';}
  else if(mode!=='refresh' && ink.ready) {
    if(mode==='undo' && ink.lines.length)ink.undo.push(ink.lines.pop());
    else if(mode==='redo' && ink.undo.length)ink.lines.push(ink.undo.pop());
    else if(mode==='clear' && ink.lines.length && confirm('清空当前草稿纸的全部笔迹？')) {ink.lines=[];ink.undo=[];}
    else return;
    replayInk();persistInk();
  }
  const drawing = !ink.erase && !ink.move;
  inkEl('inkPen')?.setAttribute('aria-pressed', String(drawing && ink.penKind === 'answer'));
  inkEl('inkGradePen')?.setAttribute('aria-pressed', String(drawing && ink.penKind === 'grade'));
  inkEl('inkHlPen')?.setAttribute('aria-pressed', String(drawing && ink.penKind === 'hl'));
  inkEl('inkMove')?.setAttribute('aria-pressed', String(ink.move));
  if (canvas) canvas.style.cursor=ink.move?'grab':'crosshair';
  inkEl('inkEraser')?.setAttribute('aria-pressed', String(ink.erase));
  const fBtn = inkEl('inkFinger');
  if (fBtn) {
    fBtn.textContent=ink.penOnly?'仅用笔':'笔或手指';
    fBtn.setAttribute('aria-pressed',String(ink.penOnly));
  }
  if (canvas) canvas.style.touchAction='none';
  renderInkColorStrip();
}

// The quiz and paper keep the same DOM, focus state and draft throughout.
// Animate transforms on the two viewports, never reflow formulas per frame.
let inkMotion=null, inkReturn=null;
function finishInkMotion() {
  const motion=inkMotion;
  if(!motion)return;
  inkMotion=null;
  motion.animations.forEach(a=>a.cancel());
  document.body.classList.remove('ink-shifting');
  if(!motion.opening) {
    const pane=inkEl('penPane');
    pane.hidden=true;
    pane.replaceChildren();
  }
}

function setInkSplit(opening,animate=true,previous=null) {
  const body=document.body, pane=inkEl('penPane'), stage=inkEl('stage');
  const viewport=stage.parentElement;
  const page=stage.querySelector(':scope > .card, :scope > .cet-paper') || stage;
  const first=page.getBoundingClientRect();
  if(inkMotion)previous=pane.getBoundingClientRect();
  finishInkMotion();
  clearQuizTransitions();
  // A pen hover can arrive between the two frames of the focus animation.
  // Settle its geometry without changing whether focus was active.
  ++zenAnimSeq;
  clearTimeout(zenAnimTimer);
  body.classList.add('ink-shifting');
  clearZenStageInline();
  clearMobileZenBarInline();
  if(opening) {
    inkReturn={key:currentInkKey(),page:page.scrollTop,stage:stage.scrollTop,
      viewport:viewport.scrollTop,window:window.scrollY};
  }
  body.classList.toggle('ink-work',opening);
  pane.hidden=false;
  pane.toggleAttribute('inert',!opening);
  if(opening)pane.removeAttribute('aria-hidden');
  else pane.setAttribute('aria-hidden','true');

  if(opening) {
    viewport.scrollTop=inkReturn.viewport+inkReturn.stage+inkReturn.page+inkReturn.window;
  } else {
    const same=inkReturn?.key===currentInkKey();
    viewport.scrollTop=same?inkReturn.viewport:0;
    stage.scrollTop=same?inkReturn.stage:0;
    page.scrollTop=same?inkReturn.page:0;
    if(same && inkReturn.window)window.scrollTo(0,inkReturn.window);
    inkReturn=null;
  }

  const motion=inkMotion={opening,animations:[]};
  if(!animate || !isZenMorphAnimEnabled() || !pane.animate ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Resolve the new layout before restoring normal CSS transitions.
    void stage.offsetWidth;
    finishInkMotion();
    return;
  }
  const rect=pane.getBoundingClientRect();
  const last=page.getBoundingClientRect();
  const vertical=rect.top>0;
  const leftSide=!vertical && document.body.classList.contains('ink-left-hand');
  const offset=(x,y)=>'translate3d('+x+'px,'+y+'px,0)';
  const zero=offset(0,0);
  const outside=vertical?[0,rect.height]:(leftSide?[-rect.width,0]:[rect.width,0]);
  const start=previous?[previous.left-rect.left,previous.top-rect.top]:(opening?outside:[0,0]);
  const end=opening?[0,0]:outside;
  const duration=opening?420:360;
  const play=(el,frames,ms=duration)=>{
    const animation=el.animate(frames,{duration:ms,easing:'cubic-bezier(.24,.82,.25,1)',fill:'both'});
    motion.animations.push(animation);
    return animation;
  };
  const slide=play(pane,[{transform:offset(...start)},{transform:offset(...end)}]);
  // Reveal the sheet inside the moving frame. Keep its world coordinates
  // stationary even if the stylus touches down before the slide completes.
  if(opening)play(inkEl('inkCanvas'),[{transform:offset(-start[0],-start[1])},{transform:zero}]);
  // Translate the content from its prior origin. Bound the vertical travel
  // when the user has already scrolled through several screens of text.
  const dy=Math.max(-100,Math.min(100,first.top-last.top));
  play(isDesktopZenWholeCard()?stage:viewport,[
    {transform:offset(first.left-last.left,dy),opacity:.55},
    {transform:zero,opacity:1}
  ]);
  const chrome=document.querySelectorAll('#deskSidebar,#deskInspector,#zenExitPill,#mainApp>:not(.stage-scroll)');
  for(const el of chrome) {
    if(!el.getClientRects().length || !Number(getComputedStyle(el).opacity))continue;
    const frames=[{opacity:0},{opacity:getComputedStyle(el).opacity}];
    play(el,opening?frames.reverse():frames,opening?200:duration);
  }
  slide.onfinish=slide.oncancel=()=>{if(inkMotion===motion)finishInkMotion();};
}
window.addEventListener('resize',finishInkMotion);

function renderInkColorStrip() {
  const strip = inkEl('inkColorStrip');
  if (!strip) return;
  const cw = window.DingColorWheel;
  const spec = getInkPaletteSpec();
  const list = cw ? cw.getQuickColors(spec.slotKey, spec.defaults).slice(0, 4) : spec.defaults.slice(0, 4);
  if (!ink.color) syncActiveInkColorFromKind();
  const isPen = !ink.erase && !ink.move;
  strip.innerHTML = list.map(c => `
    <button type="button" class="dd-qcol ${isPen && ink.color.toUpperCase() === c ? 'active' : ''}" data-icol="${c}" title="${c}" style="--sw:${c}"><span></span></button>
  `).join('');
  strip.querySelectorAll('[data-icol]').forEach(btn => {
    btn.onclick = () => {
      setActiveInkKindColor(btn.dataset.icol);
      ink.move = false; ink.erase = false;
      penTool('refresh');
    };
  });
}

function openInkColorWheel(anchorBtn) {
  const cw = window.DingColorWheel;
  if (!cw) return;
  ink.move = false; ink.erase = false;
  penTool('refresh');
  const spec = getInkPaletteSpec();
  cw.openWheelPopover({
    anchorBtn,
    kindKey: 'board-wheel-' + ink.penKind,
    title: spec.title,
    sub: '新色自动顶入常用色',
    currentColor: ink.color || spec.defaults[0],
    slotKey: spec.slotKey,
    defaults: spec.defaults,
    showSwatches: false,
    toggleIfOpen: true,
    onLive(hex) {
      setActiveInkKindColor(hex);
      renderInkColorStrip();
    },
    onCommit(hex) {
      setActiveInkKindColor(hex);
      renderInkColorStrip();
    },
  });
}

if (window.DingColorWheel?.onChange) {
  window.DingColorWheel.onChange((sk) => {
    if (sk === 'board' || sk === 'grade_pen' || sk === 'highlighter') renderInkColorStrip();
  });
}

function openHandwriting(fromPen=false, fresh=false) {
  const key=currentInkKey();
  if (!key || ink.key) return;
  applyInkHandClass();
  const pane=inkEl('penPane');
  const previous=inkMotion && pane.getBoundingClientRect();
  finishInkMotion();
  ink.penOnly=fromPen;
  ink.cooldown=false;
  ink.penKind='answer';
  ink.answerOpen=false;
  const cw = window.DingColorWheel;
  if (!ink.answerColor && cw) ink.answerColor = cw.getQuickColors('board', cw.DEFAULT_BOARD_COLORS)[0];
  syncActiveInkColorFromKind();
  const isPracticeExam = !isVocabSubject() && state.quizUI?.[state.subject]?.view === 'exam';
  document.body.classList.toggle('pe-ink-mode', isPracticeExam);
  const closeLbl = window.scanInk?.active ? '退出手写' : (isPracticeExam ? '还原侧栏' : '收起手写');
  pane.innerHTML=`<div class="ink-top"><b id="inkTitle">草稿纸</b><span id="inkStatus" role="status"></span>
    <button id="inkAnswerBtn" class="pill-btn" type="button" onclick="toggleInkAnswerDrawer()" title="展开/收起参考答案与解析">📋 对答案</button>
    <button id="inkExpandToggle" class="pill-btn" type="button" onclick="toggleInkReviewPeek()">⤢ 展开草稿</button>
    <button class="pill-btn ink-hand-btn" type="button" onclick="toggleInkHandQuick()" title="切换左右手布局">⇄ 换手</button>
    <button class="pill-btn" type="button" onclick="closeHandwriting()">${closeLbl}</button></div>
    <div class="ink-tools">
      <button id="inkPen" onclick="penTool('answer')" title="答题笔（切回时自动收起答案）">答题笔</button>
      <button id="inkGradePen" onclick="penTool('grade')" title="批改笔（自动展开对答案面板）">批改笔</button>
      <button id="inkHlPen" onclick="penTool('hl')" title="荧光笔高亮标注">荧光笔</button>
      <div class="dd-color-strip" id="inkColorStrip"></div>
      <button type="button" class="dd-wheel-trigger" id="inkWheelBtn" onclick="openInkColorWheel(this)" title="自由调色盘（调出新色自动顶入常用色）" aria-label="白板调色盘"></button>
      <button id="inkEraser" onclick="penTool('erase')">橡皮</button>
      <button id="inkMove" onclick="penTool('move')">移动</button>
      <button onclick="penTool('undo')">撤销</button><button onclick="penTool('redo')">重做</button>
      <button id="inkFinger" onclick="penTool('finger')"></button><button onclick="penTool('clear')">清空</button>
      <button onclick="fitInk()">总览</button><button onclick="fitInk(true)">回原点</button><small id="inkZoom"></small>
      ${isPracticeExam ? '' : '<button id="inkAnalyze" onclick="recognizeHandwriting()">识别笔迹</button>'}
    </div>
    <div id="inkAnswerDrawer" class="ink-ans-drawer" hidden></div>
    <div class="ink-paper"><canvas id="inkCanvas" width="1200" height="1560" aria-label="手写草稿纸"></canvas></div>
    <small class="ink-guide">仅用笔时单指拖动 · 双指平移缩放 · 鼠标可右键拖动</small>
    <div id="inkRecognition" hidden></div><small id="inkToast" role="status" hidden></small>`;
  setInkSplit(true,true,previous);
  penTool('answer');
  attachInkHandlers(inkEl('inkCanvas'));
  loadInk(key, fresh);
}
function closeHandwriting(animate=true) {
  if(!ink.key)return;
  finishInkSplitAnim();
  finishInk();
  closeInkPrompt();
  ink.observer?.disconnect();
  ink.resetGesture?.();
  clearTimeout(ink.receiptTimer);
  ink.cooldown=true;
  ink.key='';ink.pending++;ink.ready=false;
  document.body.classList.remove('pe-ink-mode', 'pe-fs');
  setInkSplit(false,animate);
  if (typeof exitScanInkMode === 'function' && window.scanInk?.active) {
    exitScanInkMode(true);
  }
}

function refreshHandwriting() {
  const key=currentInkKey();
  if(ink.key && !key) {closeHandwriting(false);return;}
  if(!key)return;
  const host=document.querySelector('#stage .cet-weight-bar, #stage .card-top');
  if(host && !host.querySelector('.ink-launch')) {
    const btn=document.createElement('button');
    btn.type='button';btn.className='pill-btn ink-launch';btn.textContent='✎ 手写';
    btn.onclick=()=>{
      if (host.classList.contains('cet-weight-bar') && typeof enterReadingStudio === 'function') {
        enterReadingStudio(true);
      } else {
        openHandwriting(false);
      }
    };
    host.append(btn);
  }
  if(ink.key && ink.key!==key) {
    let wantFresh = false;
    if (window.scanInk?.active && queue[0]) {
      const qid = String(queue[0].id);
      wantFresh = !window.scanInk.visitedInkIds.has(qid);
      window.scanInk.visitedInkIds.add(qid);
    }
    loadInk(key, wantFresh);
    const sc = document.querySelector('.stage-scroll');
    if (sc) sc.scrollTop=0;
  }
}

function detectActivePen(e) {
  if (e.pointerType!=='pen'||!ink.auto||ink.key||ink.cooldown||Math.min(innerWidth,innerHeight)<520)return;
  if (document.body.classList.contains('reading-fs') || (typeof isReadingStudioFullscreen === 'function' && isReadingStudioFullscreen())) return;
  if (document.querySelector('#stage .cet-paper')) return;
  if(document.querySelector('.modal-bg.open')||!e.target.closest('#stage')||
     e.target.closest('button,a,summary,input,select,textarea,[onclick],[role=button]'))return;
  if(currentInkKey()) {
    openHandwriting(true);
  }
}
document.addEventListener('pointerover',detectActivePen,true);
document.addEventListener('pointerdown',detectActivePen,true);

let pendingInkPrompt=null;
function closeInkPrompt(ok=false) {
  const prompt=pendingInkPrompt;
  if (!prompt)return;
  pendingInkPrompt=null;
  const dialog=inkEl('inkConsent');
  const skip=dialog.querySelector('input').checked;
  dialog.remove();
  prompt({ok,skip});
}

async function authorizeInk(config,reading) {
  if(config.inkSkip)return true;
  const modal=document.createElement('div');
  modal.id='inkConsent';modal.className='modal-bg open';
  modal.innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-label="确认识别笔迹">
    <h3>识别笔迹</h3><p>将${reading?'':'当前题干和'}整张白板上的笔迹（含屏幕外）发送给 ${esc(config.name)} · ${esc(config.model)}。服务商可能按量收费。</p>
    <label class="consent-choice"><input type="checkbox">使用此连接识别笔迹时不再提示</label>
    <div class="course-actions"><button class="pill-btn" onclick="closeInkPrompt()">取消</button>
    <button class="set-pill-btn solid" onclick="closeInkPrompt(true)">发送并识别</button></div></section>`;
  document.body.append(modal);
  modal.onclick=e=>{if(e.target===modal)closeInkPrompt();};
  const {ok,skip}=await new Promise(resolve=>{pendingInkPrompt=resolve;});
  if(!ok || activeModel!==config)return false;
  if(skip)await setInkReminder(false);
  return true;
}

function showInkReceipt(text) {
  clearTimeout(ink.receiptTimer);
  const el=inkEl('inkToast');
  if(!el)return;
  el.textContent=text;
  el.hidden=false;
  ink.receiptTimer=setTimeout(()=>{el.hidden=true;},3600);
}

function applyInkTopics(q, key, names, sid = state.subject, allowBackground = false, completeNames = null) {
  const p=state.quizProg[sid], entry=p?.concepts?.[key];
  const keyBase = getTodayDateStr() + '/' + q.id;
  if(!entry || (key !== keyBase && !key.startsWith(keyBase + '#'))) return false;
  if(!allowBackground && (sid!==state.subject || q!==queue[0])) return false;
  entry.typedUsed=entry.typedUsed??entry.used??[];
  entry.inkUsed=topicNames(names);
  entry.used=topicNames([...entry.typedUsed,...entry.inkUsed]);
  if (Array.isArray(completeNames)) {
    entry.offlineMode = false;
    entry.inkComplete = topicNames(completeNames).filter(t => entry.used.includes(t));
    entry.completeUsed = topicNames([...(entry.typedComplete || []), ...entry.inkComplete]);
  }
  if(entry.used.length>0) entry.directCorrect=false;
  entry.updatedAt=Date.now();
  saveState();
  if(sid===state.subject && q===queue[0]) {
    refreshTopicReward(entry);
    if(solutionDraft && solutionDraft.key===key && !solutionDraft.manualDirty) {
      const merged=entry.used.join('、');
      solutionDraft.used=merged;
      const inp=document.getElementById('usedTopics');
      if(inp) inp.value=merged;
    }
  }
  return true;
}

function hasActiveInkForQuestion(sid, qid) {
  const base = sid + '/question/' + qid;
  const m = (typeof solutionDraft !== 'undefined' && solutionDraft?.question?.id === qid && solutionDraft?.key)
    ? /#(\d+)$/.exec(solutionDraft.key)
    : null;
  const targetKey = m ? (base + '#' + m[1]) : base;
  return Boolean(ink.key === targetKey && ink.lines.some(s => !s.erase));
}

function autoRecognizeInkOnAnswer(sid, q, key) {
  if (!q || !hasActiveInkForQuestion(sid, q.id)) return;
  if (ink.busy || (ink.lastAutoKey === ink.key && ink.lastAutoRev === ink.revision)) return;
  if (typeof activeModel === 'undefined' || !activeModel) {
    if (document.body.classList.contains('ink-work')) inkStatus('离线模式：已计入白板书写 +1 XP（连接 AI 开启笔迹识别与高阶认证）');
    return;
  }
  // Snapshot strokes synchronously (<0.1ms) and defer PNG encoding + AI call off the tap/flip frame so page turning stays crisp!
  const linesSnap = ink.lines.map(s => ({ erase: !!s.erase, points: s.points }));
  const config = activeModel;
  const capKey = ink.key, capRev = ink.revision;
  ink.lastAutoKey = capKey;
  ink.lastAutoRev = capRev;
  if (document.body.classList.contains('ink-work')) inkStatus('已提交作答，AI 后台评审笔迹中（可直接翻页）…');
  const prompt = '请严格核查手写白板图片，绝不产生幻觉：只有当你亲眼看到明确可辨认的数学公式、定理步骤或有效推导文字时，才把 hasDerivation 设为 true 并将看到的推导原文写入 derivationSnippet，再列出实际用过的知识点 used 与完整充分运用的 completeUsed（优先使用候选名称）。如果白板只有空白、随手涂鸦、波浪线、孤立字母或看不清的内容，必须严格返回 {"text":"","hasDerivation":false,"derivationSnippet":"","used":[],"completeUsed":[]}，绝对禁止根据题干或候选列表猜测！';
  setTimeout(async () => {
    try {
      const img = inkImage(linesSnap);
      const content = await personalModel(prompt, { 题干: q.stem, 候选: questionTopics(q) }, config, null, img, { thinking: 'high' });
      const text = String(content?.text || '');
      const snippet = String(content?.derivationSnippet || text || '').trim();
      const bogusRe = /^(无|没有|空白|未写|未作答|涂鸦|乱画|波浪线|仅选|只选|none|n\/a|blank|empty|scribble|无有效推导)$/i;
      const hasValidDeriv = content?.hasDerivation !== false && snippet.length >= 4 && !bogusRe.test(snippet);
      let used = (hasValidDeriv && Array.isArray(content?.used)) ? topicNames(content.used) : [];
      if (hasValidDeriv && !used.length && text.trim()) used = solutionTopics(text, questionTopics(q));
      const completeUsed = (hasValidDeriv && Array.isArray(content?.completeUsed))
        ? topicNames(content.completeUsed).filter(t => used.includes(t))
        : [];
      const applied = applyInkTopics(q, key, used, sid, true, completeUsed);
      const recObj = { text, used, completeUsed, key };
      if (ink.key === capKey && ink.revision === capRev) {
        ink.recognition = recObj;
        persistInk(false);
        showInkEditor(false, q, key);
        inkStatus(used.length ? (completeUsed.length ? '已自动识别 · 完整运用 ' + completeUsed.length + ' 项' : '已自动识别并计入经验') : '未识别到方法，可手动补充');
      } else {
        // User already flipped to the next question! Patch previous page's IndexedDB record so flipping back shows full transcript + XP!
        persistInkRecognitionForKey(capKey, recObj);
      }
      if (applied && used.length) {
        const entry = state.quizProg?.[sid]?.concepts?.[key];
        const xp = entry ? topicXpAmount(entry) : used.length * 5;
        const cTag = completeUsed.length ? ` · 完整运用 ${completeUsed.length} 项` : '';
        if (document.body.classList.contains('ink-work')) showInkReceipt(`✨ 上题笔迹已评审：${used.join('、')} (+${xp} XP${cTag})`);
        else if (typeof showKeyToast === 'function') showKeyToast(`✍️ 笔迹已评审：${used.join('、')} (+${xp} XP${cTag})`, 'ok');
      }
    } catch (e) {
      if (ink.key === capKey && document.body.classList.contains('ink-work')) inkStatus('后台识别未完成，可手动点「识别笔迹」');
    }
  }, 40);
}

function showInkEditor(reading,q,key) {
  const box=inkEl('inkRecognition');
  if(!box || !ink.recognition)return;
  const note=ink.recognition;
  box.hidden=false;
  box.innerHTML=`<details><summary>${reading?'英文转写结果':note.used.length?'已计入 '+note.used.length+' 个方法 · 查看或修正':'未识别到方法 · 点此补充'}</summary>
    <label>转写结果<textarea rows="2"></textarea></label>
    ${reading?'':'<label>实际使用的知识点（用顿号分隔）<input></label><button class="pill-btn"></button>'}
    </details>`;
  const area=box.querySelector('textarea');
  area.value=note.text;
  if(reading){box.querySelector('details').open=true;return;}
  const field=box.querySelector('input'), submit=box.querySelector('button');
  field.value=note.used.join('、');
  submit.textContent=note.used.length?'经验已计入，有误请修改后点此更新':'补充方法并计入经验';
  submit.onclick=()=>{
    if(!applyInkTopics(q,key,field.value)) {inkStatus('题目已切换，请重新识别');return;}
    note.used=topicNames(field.value);note.text=area.value;
    persistInk(false);
    showInkEditor(false,q,key);showInkReceipt('已更新知识点和经验，未重复计分');
  };
}

async function recognizeHandwriting() {
  if(!ink.lines.some(s=>!s.erase)) {inkStatus('请先写下内容');return;}
  if (ink.busy)return;
  const seq=ink.pending, revision=ink.revision;
  const reading=isVocabSubject(), q=queue[0], key=solutionDraft?.key;
  const prompt=reading?'把手写英文转成文本，不猜测看不清的内容。返回 JSON 对象 {"text":"识别结果"}。':
    '请严格核查手写白板图片，绝不产生幻觉：只有当你亲眼看到明确可辨认的数学公式、定理步骤或有效推导文字时，才把 hasDerivation 设为 true 并将看到的推导原文写入 derivationSnippet，再列出实际用过的知识点 used 与完整充分运用的 completeUsed（优先使用候选名称）。如果白板只有空白、随手涂鸦、波浪线、孤立字母或看不清的内容，必须严格返回 {"text":"","hasDerivation":false,"derivationSnippet":"","used":[],"completeUsed":[]}，严禁根据题干或候选列表猜测！';
  const result=inkEl('inkRecognition');
  ink.busy=true; const azB1=inkEl('inkAnalyze'); if(azB1) azB1.disabled=true;
  try {
    const config=await requireAI();
    if(seq!==ink.pending||revision!==ink.revision)return;
    if(!await authorizeInk(config,reading)){inkStatus('已取消发送');return;}
    if(seq!==ink.pending||revision!==ink.revision)return;
    inkStatus('正在识别…');
    showInkReceipt('正在向 '+config.name+' 发送整张白板笔迹，可能计费');
    const content=await personalModel(prompt,reading?{}:{题干:q.stem,候选:questionTopics(q)},config,null,inkImage(),{thinking:'high'});
    if(seq!==ink.pending)return;
    if(revision!==ink.revision || ink.stroke) {inkStatus('笔迹已变化，请重新识别');return;}
    if(!reading && !Array.isArray(content?.used)) throw new Error('未收到方法列表，请重试');
    const text=String(content?.text||'');
    const snippet = String(content?.derivationSnippet || text || '').trim();
    const bogusRe = /^(无|没有|空白|未写|未作答|涂鸦|乱画|波浪线|仅选|只选|none|n\/a|blank|empty|scribble|无有效推导)$/i;
    const hasValidDeriv = reading || (content?.hasDerivation !== false && snippet.length >= 4 && !bogusRe.test(snippet));
    let used=(reading || !hasValidDeriv)?[]:topicNames(content.used);
    if(!reading && hasValidDeriv && !used.length && text.trim()) used=solutionTopics(text,questionTopics(q));
    const completeUsed = (!reading && hasValidDeriv && Array.isArray(content?.completeUsed))
      ? topicNames(content.completeUsed).filter(t => used.includes(t))
      : [];
    if(!reading && !applyInkTopics(q,key,used,state.subject,false,completeUsed)) throw new Error('题目已切换，本次未计分');
    ink.recognition={text,used,completeUsed,key};
    persistInk(false);
    showInkEditor(reading,q,key);
    showInkReceipt(reading?'转写完成':used.length?`已计入经验 · ${used.join('、')}${completeUsed.length?'（完整运用 '+completeUsed.length+' 项）':''}`:'未识别到方法，可自行补充');
  } catch(err) {
    if(seq===ink.pending) {showInkReceipt(err.message);inkStatus('未完成识别');}
  } finally {
    if(seq===ink.pending) {ink.busy=false; const azB2=inkEl('inkAnalyze'); if(azB2) azB2.disabled=false;}
  }
}

// Unified M-Pencil Radial Function Wheel bridge for Universal Handwriting Whiteboard (Scan Ink / Practice Exam / Quiz)
window.DingHandwritingInkBridge = {
  isActive() {
    return Boolean(document.body.classList.contains('ink-work') && ink.key);
  },
  canAutoOpen() {
    return Boolean(!this.isActive() && currentInkKey());
  },
  autoOpen() {
    if (this.isActive()) return true;
    const isPracticeExam = typeof isVocabSubject === 'function' && !isVocabSubject()
      && state.quizUI?.[state.subject]?.view === 'exam'
      && typeof openPracticeExamWhiteboard === 'function';
    if (isPracticeExam) { openPracticeExamWhiteboard(); return true; }
    if (typeof openHandwriting === 'function') { openHandwriting(true); return true; }
    return false;
  },
  getState() {
    const cw = window.DingColorWheel;
    const spec = getInkPaletteSpec();
    const quickColors = cw ? cw.getQuickColors(spec.slotKey, spec.defaults).slice(0, 4) : spec.defaults.slice(0, 4);
    if (!ink.color) syncActiveInkColorFromKind();
    const tool = ink.erase ? 'erase' : (ink.move ? 'move' : (ink.penKind || 'answer'));
    return {
      surfaceLabel: (window.scanInk?.active ? '扫卷手写' : '无界草稿纸') + ' · M-Pencil 圆盘',
      tool,
      penKind: ink.penKind || 'answer',
      activeColor: ink.color || spec.defaults[0],
      answerColor: ink.answerColor || '#0F172A',
      gradeColor: ink.gradeColor || '#DC2626',
      hlColor: ink.hlColor || '#FACC15',
      quickColors,
      canSwap: true,
      canAnswer: true,
      canGrade: true,
      canHl: true,
      canUndo: Array.isArray(ink.lines) && ink.lines.length > 0,
      answerOpen: Boolean(ink.answerOpen),
      altSlot: { id: 'answer_toggle', icon: '📋', label: ink.answerOpen ? '收起答案' : '对答案', active: Boolean(ink.answerOpen) },
    };
  },
  setTool(kind) {
    if (kind === 'answer' || kind === 'grade' || kind === 'hl' || kind === 'erase' || kind === 'move') {
      penTool(kind);
    }
  },
  setColor(hex) {
    if (!hex) return;
    setActiveInkKindColor(hex);
    ink.move = false;
    ink.erase = false;
    penTool('refresh');
  },
  undo() { penTool('undo'); },
  swapSide() { toggleInkHandQuick(); },
  toggleAnswer() { toggleInkAnswerDrawer(); },
  openPalette(anchorBtn) { openInkColorWheel(anchorBtn); },
};
