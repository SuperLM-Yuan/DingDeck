// Coordinates in a book always refer to the imported source, not the
// learner's current position in a queue or a filtered view.
function sourceLocation(block, ref) {
  return (block?.page ? '第 '+block.page+' 页　' : '')+'原文段 '+(ref+1);
}

function textbookCoverage(index, questions) {
  if(!index?.blocks?.length) return null;
  const mapped=new Set();
  for(const q of questions) {
    for(const ref of q.refs || []) if(index.blocks[ref]) mapped.add(ref);
  }
  const total=index.blocks.length;
  return {total, mapped, percent:Math.floor(100*mapped.size/total)};
}

function textbookPreviewSummary() {
  const info=matEl('bookSummary');
  if(!info)return;
  const index=material.bookIndex;
  if(!index) {info.innerHTML='';return;}
  const chosen=material.rows.filter(r=>r.selected && !invalidQuestion(r.item)).map(r=>r.item);
  const coverage=textbookCoverage(index,chosen);
  if(!coverage) {info.textContent='未识别出正文段落';return;}
  const missing=index.emptyPages || [];
  const kinds=new Map();
  for(const q of chosen) kinds.set(q.lessonType,(kinds.get(q.lessonType)||0)+1);
  info.innerHTML=`<div class="book-summary">
    <b>原文关联率 ${coverage.percent}%</b>　${coverage.mapped.size} / ${coverage.total} 段
    <div class="bar"><div class="bar-fill" style="width:${coverage.percent}%"></div></div>
    <span>${[...kinds].map(([k,n])=>esc(k)+' '+n).join('　')}</span>
    ${missing.length?`<p>未读到文字的 PDF 页：${missing.slice(0,20).join('、')}（共 ${missing.length} 页）</p>`:''}
    <small>只统计能读取且有卡片关联的正文段落，图表与公式请对照原书核验。</small>
  </div>`;
}

function sourceDetail(q) {
  const blocks=DATA_CACHE[state.subject]?.bookIndex?.blocks;
  if (!blocks || !q.refs?.length) return '';
  return q.refs.filter(ref=>blocks[ref]).map(ref=>{
    const src=blocks[ref];
    return `<details class="solution-panel"><summary>查看原文　${sourceLocation(src,ref)}</summary>
        <small>${esc(src.section)}</small><div class="source-passage">${esc(src.text)}</div></details>`;
  }).join('');
}

function courseSections(book) {
  const sections=new Map();
  function section(name) {
    if(!sections.has(name)) sections.set(name,{name,questions:[],sources:[]});
    return sections.get(name);
  }
  (book.bookIndex?.blocks || []).forEach((block,ref)=>section(block.section).sources.push(ref));
  for(const q of book.questions)section(q.set).questions.push(q);
  return [...sections.values()];
}

function courseOverview(book,p) {
  const coverage=textbookCoverage(book.bookIndex,book.questions);
  const sections=courseSections(book);
  const count=book.questions.filter(q=>p.done[q.id]).length;
  const missing=book.bookIndex?.emptyPages || [];
  return `<div class="course-page">
    <div class="course-heading"><div><small>我的教材</small><h2>${esc(book.name)}</h2></div>
      <button class="pill-btn" onclick="openRecords();changeRecords('wall',true)">知识点演示</button></div>
    <div class="course-numbers">
      <div><b>${sections.length}</b>章节</div>
      <div><b>${count}/${book.questions.length}</b>已掌握卡片</div>
      <div><b>${coverage?coverage.percent+'%':'—'}</b>原文关联率</div>
    </div>
    <p>${coverage?`已关联 ${coverage.mapped.size} / ${coverage.total} 段可读取的正文。展开章节核对未制卡的内容。`:
       '此教材未保存段落索引，可按章节继续学习。'}</p>
    ${missing.length?`<p class="book-warning">以下 PDF 页未读到文字，请核查是否需要 OCR：${missing.join('、')}</p>`:''}
    <div class="course-actions">
      <button type="button" class="set-pill-btn solid" onclick="startBookCheck(-1)" ${count?'':'disabled'}>已学自测</button>
      <button class="pill-btn" onclick="setQuizView('plan')">回到计划</button>
      <small>${count?'每次最多抽取 10 张，按原文自评。':'掌握一张知识卡后可自测。'}</small>
    </div>
    <details class="book-map" ontoggle="if(this.open && this.lastElementChild.childElementCount===0){this.lastElementChild.innerHTML=generatedQuizMap(DATA_CACHE[state.subject]);renderKatexIn(this.lastElementChild)}"><summary>公式与考点地图</summary><div></div></details>
    ${sections.map((s,i)=>{
      const done=s.questions.filter(q=>p.done[q.id]).length;
      const gaps=s.sources.filter(ref=>!coverage?.mapped.has(ref));
      const types=[...new Set(s.questions.map(q=>q.lessonType||'知识卡'))];
      return `<article class="course-unit">
        <strong>${esc(s.name)}</strong>
        <p>${done} / ${s.questions.length} 张已掌握　${types.map(esc).join('、')}</p>
        <div class="bar"><div class="bar-fill" style="width:${s.questions.length?done/s.questions.length*100:0}%"></div></div>
        <div class="course-actions">
          ${s.questions.length?`<button type="button" class="pill-btn" onclick="studyChapter(${i})">${done===s.questions.length?'重温本节':'学习本节'}</button>`:''}
          ${done?`<button type="button" class="pill-btn" onclick="startBookCheck(${i})">章节自测</button>`:''}
          ${gaps.length?`<button class="pill-btn" aria-expanded="false" onclick="toggleBookGaps(this,${i})">待核对 ${gaps.length} 段</button>`:''}
        </div><div class="book-gaps" hidden></div>
      </article>`;
    }).join('')}
  </div>`;
}

function toggleBookGaps(button,index) {
  const box=button.closest('article').querySelector('.book-gaps');
  box.hidden=!box.hidden;
  button.setAttribute('aria-expanded',String(!box.hidden));
  if(box.hidden || box.innerHTML) return;
  const book=DATA_CACHE[state.subject];
  const {mapped}=textbookCoverage(book.bookIndex,book.questions);
  const gaps=courseSections(book)[index].sources.filter(ref=>!mapped.has(ref));
  box.innerHTML=gaps.map(ref=>{
    const block=book.bookIndex.blocks[ref];
    return `<p><b>${sourceLocation(block,ref)}　${esc(block.issue||'未选入学习卡')}</b><br>${esc(block.text)}</p>`;
  }).join('');
}

function studyChapter(index) {
  const sid=state.subject,book=DATA_CACHE[sid],chapter=courseSections(book)[index];
  const ui=state.quizUI[sid];
  ui.view='practice';ui.setFilter=chapter.name;
  if (!ui.types) ui.types={};
  ui.types.card=true;
  (book?.qtypes || []).forEach(t=>{ if(t && t.id) ui.types[t.id]=true; });
  saveState();
  rebuildCurrentQueue(false);
  if(!queue.length) {
    queue=chapter.questions.slice();
    renderCurrentSubject();
  }
}

// A short recall check uses only completed source cards. Self-ratings
// never duplicate the day's SRS entries or overwrite study progress.
let currentCheck=null;
function startBookCheck(index=-1) {
  const sid=state.subject, book=DATA_CACHE[sid], p=state.quizProg[sid];
  const group=index<0?{questions:book.questions,name:'已学自测'}:courseSections(book)[index];
  const eligible=group.questions.filter(q=>p.done[q.id]);
  if(!eligible.length)return;
  if(!p.papers)p.papers={};
  const key='book-'+index;
  const old=p.papers[key];
  if(!old || old.results.length===old.ids.length) {
    const sorted=seededShuffle(eligible,Date.now()>>>0);
    sorted.sort((a,b)=>Number(!!p.wrong[b.id])-Number(!!p.wrong[a.id]));
    p.papers[key]={ids:sorted.slice(0,10).map(q=>q.id),results:[],updatedAt:Date.now()};
    saveState();
  }
  currentCheck={sid,key,title:group.name,index,back:false};
  document.getElementById('bookCheck').classList.add('open');
  renderBookCheck();
}
function renderBookCheck() {
  const {sid,key,title,index,back}=currentCheck;
  const paper=state.quizProg[sid].papers[key], n=paper.results.length;
  const byId=new Map(DATA_CACHE[sid].questions.map(q=>[q.id,q]));
  const q=byId.get(paper.ids[n]);
  const box=document.getElementById('bookCheck');
  box.innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-label="教材自测">
    <div class="course-heading"><b>${esc(title)}</b><button class="set-close-x" aria-label="关闭" onclick="closeBookCheck()">✕</button></div>
    ${q?`<small>自测 ${n+1} / ${paper.ids.length}　${esc(q.lessonType||'回忆')}</small>
      <div class="check-stem">${renderMd(q.stem)}</div>
      ${back?`<div class="lesson-answer">${renderMd(q.answer)}${renderMd(q.explanation)}</div>
        <div class="course-actions"><button class="pill-btn" onclick="rateBookCheck(false)">需再练</button>
        <button class="set-pill-btn solid" onclick="rateBookCheck(true)">独立答出</button></div>`:
        `<p>先独立回忆或在纸上完成，再核对答案。</p>
        <button class="set-pill-btn solid" onclick="currentCheck.back=true;renderBookCheck()">查看参考答案</button>`}`:
      `<h2>独立答出 ${paper.results.filter(Boolean).length} / ${n}</h2>
      ${paper.ids.map((id,i)=>paper.results[i]?'':`<details class="solution-panel"><summary>第 ${i+1} 题　${esc(byId.get(id).set)}</summary>${renderMd(byId.get(id).stem)}${renderMd(byId.get(id).answer)}</details>`).join('')}
      <p>本次自评单独记录，不会重复增加日程完成量。</p>
      <button class="pill-btn" onclick="startBookCheck(${index})">再测一组</button>`}
  </section>`;
  renderKatexIn(box);
}
function rateBookCheck(correct) {
  if(!currentCheck?.back)return;
  const {sid,key}=currentCheck, paper=state.quizProg[sid].papers[key];
  currentCheck.back=false;
  paper.results.push(correct);paper.updatedAt=Date.now();
  saveState();renderBookCheck();
}
function closeBookCheck() {
  currentCheck=null;
  document.getElementById('bookCheck').classList.remove('open');
}

