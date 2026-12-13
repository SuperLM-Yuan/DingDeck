// Read-only paper browsing is independent of the graded queue.
function scanQuizType(type) {
  const ui=state.quizUI[state.subject];
  ui.scanType=type;
  ui.scanSet='';
  setQuizView('scan');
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
    </div><p id="scanCount"></p><div id="scanList"></div></article>`;
  const input=document.getElementById('scanSearch'), set=document.getElementById('scanSet'), type=document.getElementById('scanType');
  let limit=20;
  const draw=()=>{
    const query=input.value.trim().toLowerCase();
    const items=data.questions.filter(q=>(!set.value || (set.value==='day'?dayIds.has(String(q.id)):q.set===sets[+set.value]))&&(!type.value||q.qtype===type.value)&&
      (!query || [q.stem,q.answer,q.explanation,...Object.values(q.options||{}),...questionTopics(q)].join(' ').toLowerCase().includes(query)));
    document.getElementById('scanCount').textContent='共 '+items.length+' 题 · 展开查看答案与解析，浏览不计入学习量';
    const list=document.getElementById('scanList');
    const figs=files=>(files||[]).filter(u=>/^(?:\.\/)?figures\/[\w.-]+$/.test(u)).map(u=>`<img src="${esc(u)}" alt="原卷配图" loading="lazy">`).join('');
    list.innerHTML=items.slice(0,limit).map(q=>`<section class="scan-q">
      <small>${esc(q.set)} · 第 ${esc(q.qnum)} 题　${esc(types.find(t=>t.id===q.qtype)?.label||'')}</small>
      <div>${renderMd(q.stem)}</div>${figs(q.figures_q)}
      ${Object.entries(q.options||{}).map(([k,v])=>`<div class="scan-opt"><b>${esc(k)}.</b><div>${renderMd(v)}</div></div>`).join('')}
      <details><summary>查看答案与解析</summary><b>参考答案</b>${renderMd(q.answer)}${figs(q.figures_a)}
        ${renderMd(q.explanation)}<small>${esc(questionTopics(q).join('、'))}</small>
      </details></section>`).join('') || '<p>没有匹配项，请调整筛选条件。</p>';
    if(items.length>limit){
      const more=document.createElement('button');
      more.className='pill-btn';more.textContent='再看 20 题';more.onclick=()=>{limit+=20;draw();};list.append(more);
    }
    renderKatexIn(list);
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
  return `<div class="course-page"><h2>公式与考点地图</h2><p>按原卷题干、答案和解析整理 · ${data.questions.length} 题</p>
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
  } else {
    const parent=stage.querySelector('.card-top,.done-box');
    if(parent)parent.insertAdjacentHTML('beforeend','<button class="pill-btn quiz-prev" onclick="moveQuizFrame(-1)">← 上一题</button>');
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
  if(!swipe.target.isConnected || !swipe.horizontal)return;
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

questionSurface.addEventListener('pointerdown',e=>{
  if(isVocabSubject()||!quizTrail.past.length||e.pointerType==='pen'||e.button!==0||!e.isPrimary)return;
  const math=e.target.closest('.katex-display');
  if (math && math.scrollWidth>math.clientWidth+1)return;
  const card=e.target.closest('.card,.done-box') || (quizMotion && e.target===questionSurface ? quizPage() : null);
  if (!card || e.target.closest('input,textarea,summary,details,button:not(.q-opt),a,.q-figs,.demo-canvas'))return;
  stopQuizMotion();
  resetQuizDrag();
  questionSwipe={x:e.clientX,y:e.clientY,id:e.pointerId,target:card,offset:0,horizontal:false};
});
questionSurface.addEventListener('pointermove',e=>{
  const swipe=questionSwipe;
  if(!swipe || e.pointerId!==swipe.id)return;
  const dx=e.clientX-swipe.x,dy=Math.abs(e.clientY-swipe.y);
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
