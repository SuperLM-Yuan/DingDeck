// Offline secant explorer. Only evaluate the expressions in this small
// library. Imported book text is never executed as a function.
const curveLibrary = {
  square: { name:'x²', formula:'2a', a:1, b:2, x:2.2, y:[-1.1,5.3],
    f:x=>x*x, d:a=>2*a, slope:(a,b)=>a+b },
  cube: { name:'x³', formula:'3a²', a:0.5, b:1.5, x:1.7, y:[-5.5,5.5],
    f:x=>x**3, d:a=>3*a*a, slope:(a,b)=>a*a+a*b+b*b },
  sine: { name:'sin x', formula:'cos a', a:0, b:Math.PI/2, x:Math.PI, y:[-1.6,1.6],
    f:Math.sin, d:Math.cos, slope:(a,b)=> {
      const t=(b-a)/2;
      return Math.cos((a+b)/2)*(t ? Math.sin(t)/t : 1);
    } },
  absolute: { name:'|x|', formula:'sgn(a)（a ≠ 0）', a:0, b:1.5, x:2.2, y:[-0.65,2.55],
    f:Math.abs, d:a=>a===0 ? null : Math.sign(a),
    slope:(a,b)=>a*b<0 ? (Math.abs(b)-Math.abs(a))/(b-a) : Math.sign(a||b) }
};

// Parse a small polynomial grammar, never evaluate executable expressions.
function polynomialCurve(source) {
  const powers={'²':'^2','³':'^3','⁴':'^4','⁵':'^5'};
  const text=String(source).trim().replace(/^(?:y|f\(x\))\s*=/i,'').replace(/\\(?:cdot|times)|[·×]/g,'*')
    .replace(/−/g,'-').replace(/\^\{(\d)\}/g,'^$1').replace(/[²³⁴⁵]/g,c=>powers[c]).replace(/\s/g,'').toLowerCase();
  if(!text || text.length>64 || !text.includes('x')) return null;
  const terms=text.match(/[+-]?[^+-]+/g);
  if(!terms || terms.join('')!==text) return null;
  const coef=Array(6).fill(0);
  for (let term of terms) {
    const sign=term.startsWith('-')?-1:1;
    term=term.replace(/^[+-]/,'');
    const part=term.match(/^(?:(\d+(?:\.\d+)?|\.\d+)\*?)?x(?:\^([1-5]))?$/);
    if(!part && !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(term)) return null;
    const i=part?Number(part[2]||1):0;
    coef[i]+=sign*(part?Number(part[1]||1):Number(term));
    if(!Number.isFinite(coef[i]) || Math.abs(coef[i])>1000) return null;
  }
  const f=x=>coef.reduceRight((acc,c)=>acc*x+c,0);
  const d=x=>coef.slice(1).reduceRight((acc,c,i)=>acc*x+(i+1)*c,0);
  // (b^n-a^n)/(b-a) is a finite sum, well behaved even near coincidence.
  const slope=(a,b)=>{
    let sum=0;
    for(let n=1;n<coef.length;n++) for(let k=0;k<n;k++) sum+=coef[n]*a**k*b**(n-1-k);
    return sum;
  };
  const radius=coef[5]||coef[4]?1.45:coef[3]?1.7:2.2;
  const vals=Array.from({length:161},(_,i)=>f(radius*(i/80-1)));
  const lo=Math.min(0,...vals),hi=Math.max(0,...vals),pad=Math.max(.3,(hi-lo)*.1);
  const formula=coef.map((c,i)=>{
    if(!i||!c) return '';
    const num=Number((c*i).toFixed(6));
    return (num<0?'−':'+')+(Math.abs(num)===1&&i>1?'':Math.abs(num))+(i===1?'':i===2?'a':'a'+['','','','²','³','⁴'][i]);
  }).reverse().join('').replace(/^\+/,'')||'0';
  return {name:text.replace(/\^([2-5])/g,(_,i)=>'²³⁴⁵'[+i-2]).replace(/\*/g,''),formula,a:.5,b:1.25,x:radius,y:[lo-pad,hi+pad],f,d,slope};
}

function lessonPolynomial(text) {
  const match=String(text).match(/(?:y|f\(x\))\s*[=＝]\s*([^，。；、\n：:$？,;!?]+)/i);
  if (!match) return null;
  const expr=match[1].replace(/(?:在|当|的|求|时).*$/,'').trim();
  if (!polynomialCurve(expr)) return null;
  return expr;
}


function graphForText(text) {
  const t=String(text).replace(/\s|\\left|\\right|[{}]/g,'');
  if (/(?:f\(x\)|y)=\|x\||绝对值函数/.test(t)) return 'absolute';
  if (/(?:f\(x\)|y)=\\?sinx(?![\w+*/^-])|正弦函数/.test(t)) return 'sine';
  if (/(?:f\(x\)|y)=x(?:³|\^3)(?![\w+*/^-])/.test(t)) return 'cube';
  if (/(?:f\(x\)|y)=x(?:²|\^2)(?![\w+*/^-])/.test(t)) return 'square';
  return /导数|切线|差商|割线|瞬时变化率|微分学/.test(t) ? 'square' : '';
}

function secantValues(curve,a,b) {
  const h=b-a, tangent=curve.d(a);
  // Stable forms avoid losing precision when B is very close to A.
  const slope=h===0 ? null : curve.slope(a,b);
  return {a,b,h,tangent,slope,y:curve.f(a),by:curve.f(b),dy:h===0 ? 0 : h*slope};
}

function labNumber(v) {
  if (v===null) return '—';
  if (v!==0 && Math.abs(v)<0.00005) return Math.abs(v)<1e-14?'0':v.toExponential(1);
  return String(Number(v.toFixed(4))).replace('-','−');
}

function openCalculusLab(key='square') {
  const modal=document.getElementById('curveLab');
  if (!modal || modal.classList.contains('open')) return;
  const returnFocus=document.activeElement;
  if (key === 'x²' || key === 'x^2') key='square';
  if (key === 'x³' || key === 'x^3') key='cube';
  const custom=polynomialCurve(key);
  if(custom) curveLibrary.custom=custom;
  else delete curveLibrary.custom;
  modal.innerHTML=`<section class="curve-window" role="dialog" aria-modal="true" aria-labelledby="curveTitle">
    <header class="curve-head">
      <div><div class="curve-kicker">叮卡　/　函数实验室</div><h2 id="curveTitle">从割线到切线</h2></div>
      <div class="curve-actions"><button data-act="reset">复位</button><button data-act="close" aria-label="关闭实验">✕</button></div>
    </header>
    <div class="curve-tabs" aria-label="选择函数">${Object.entries(curveLibrary).filter(([k])=>k!=='custom').map(([k,c])=>`<button data-curve="${k}">y = ${c.name}</button>`).join('')}</div>
    <form id="customCurve">
      <label>y = <input aria-label="输入多项式" maxlength="64" placeholder="试试 2x² − 3x + 1" autocomplete="off"></label>
      <button type="submit">绘制</button><span id="curveError" role="status">支持一至五次多项式</span>
    </form>
    <div class="curve-main">
      <div class="curve-board">
        <div class="curve-legend"><span>函数</span><span>割线 AB</span><span>切线</span></div>
        <svg id="curvePlot" role="img" aria-label="拖动曲线上的 A 或 B，也可用旁边的滑杆操作">
          <g id="curveGrid"></g>
          <path id="curvePath" class="curve-fn"/>
          <path id="curveTriangle" class="curve-triangle"/>
          <path id="curveSecant" class="curve-secant"/>
          <path id="curveTangent" class="curve-tangent"/>
          <g id="pointA" class="curve-point"><circle r="18" opacity=".14"/><circle r="7" stroke="white" stroke-width="2"/><text>A</text></g>
          <g id="pointB" class="curve-point"><circle r="20" opacity=".17"/><circle r="8" stroke="white" stroke-width="2"/><text>B</text></g>
        </svg>
        <div class="curve-coords"><span id="coordA"></span><span id="coordB"></span></div>
      </div>
      <div class="curve-notes">
        <div class="curve-metrics"><div>割线斜率<b id="secantValue"></b></div><div>切线斜率<b id="tangentValue"></b></div></div>
        <div id="curveEquation"></div>
        <label>基点 A 的横坐标 <output id="labA"></output><input id="curveA" type="range" step="0.01"></label>
        <label>横向距离 h <output id="labH"></output><input id="curveH" type="range" step="0.001"></label>
        <div class="curve-jumps">
          <button data-h="-0.1">−0.1</button><button data-h="-0.01">−0.01</button><button data-h="0">重合</button><button data-h="0.01">+0.01</button><button data-h="0.1">+0.1</button>
        </div>
        <div class="curve-run"><button data-act="left">从左逼近</button><button data-act="right">从右逼近</button></div>
        <button data-act="pause" hidden>暂停</button>
      </div>
    </div>
    <div class="curve-insight"><strong id="curveInsight"></strong><span id="curveHint"></span></div>
    <details class="curve-why"><summary>为什么重合时不能直接相除？</summary>
      <p>当 B 与 A 重合，横向距离和纵向变化都为 0，差商 0/0 没有定义。把 B 分别从左右两侧移向 A，若两侧割线斜率都趋于同一个有限值，这个值才是导数。</p>
      <p id="curveProof"></p>
    </details>
  </section>`;
  modal.classList.add('open');
  const $=id=>modal.querySelector('#'+id);
  const plot=$('curvePlot'), fieldA=$('curveA'),fieldH=$('curveH');
  const pause=modal.querySelector('[data-act=pause]');
  let curve,a,b,w,h,X,Y,drag=null,frame=0,run=null,observer;
  const clamp=(x,low,high)=>Math.max(low,Math.min(high,x));
  const fmt=labNumber;
  const point=(x,y)=>X(x).toFixed(2)+','+Y(y).toFixed(2);
  function line(m,y) {
    if (m===null) return '';
    const end=curve.x*1.3;
    return 'M'+point(-end,y+(-end-a)*m)+'L'+point(end,y+(end-a)*m);
  }

  function layout() {
    w=plot.clientWidth; h=plot.clientHeight;
    if (!w || !h) return;
    plot.setAttribute('viewBox',`0 0 ${w} ${h}`);
    const maxX=curve.x*w/(w-54);
    X=x=>w/2+x*w/(2*maxX);
    Y=y=>h-(y-curve.y[0])*h/(curve.y[1]-curve.y[0]);
    let grid='';
    for(let i=-Math.floor(maxX);i<=maxX;i++) {
      const x=X(i);
      grid+=`<path class="${i?'':'axis'}" d="M${x} 0V${h}"/>`;
      if(x>15 && x<w-24) grid+=`<text x="${x}" y="${Y(0)+17}" text-anchor="middle">${i}</text>`;
    }
    const dy=Math.max(1, Math.ceil((curve.y[1]-curve.y[0])/(h<300?8:12)));
    for(let i=Math.ceil(curve.y[0]/dy)*dy;i<curve.y[1];i+=dy) {
      const y=Y(i);
      grid+=`<path class="${i?'':'axis'}" d="M0 ${y}H${w}"/>`;
      if(i && y>18 && y<h-9) grid+=`<text x="${X(0)-8}" y="${y+4}" text-anchor="end">${i}</text>`;
    }
    $('curveGrid').innerHTML=grid+`<text x="${w-14}" y="${Y(0)-6}">x</text><text x="${X(0)+8}" y="15">y</text>`;
    let path='';
    for(let i=0;i<=480;i++){
      const x=(i/240-1)*maxX;
      path+=(i?'L':'M')+point(x,curve.f(x));
    }
    $('curvePath').setAttribute('d',path);
    draw();
  }
  function mark(id,x,y,sign,label) {
    const g=$(id), l=g.querySelector('text');
    g.setAttribute('transform',`translate(${X(x)},${Y(y)})`);
    l.setAttribute('x',sign*14);l.setAttribute('y',Y(y)<26?27:-13);
    l.textContent=label;
  }
  function draw() {
    if(!X) return;
    const v=secantValues(curve,a,b);
    $('curveSecant').setAttribute('d',line(v.slope,v.y));
    $('curveTangent').setAttribute('d',line(v.tangent,v.y));
    $('curveTriangle').setAttribute('d',v.h?'M'+point(a,v.y)+'L'+point(b,v.y)+'L'+point(b,v.by)+'Z':'');
    $('pointB').style.display=v.h?'':'none';
    mark('pointA',a,v.y,v.h<0?1:-1,v.h?'A':'A=B');
    mark('pointB',b,v.by,v.h<0?-1:1,'B');
    $('coordA').textContent='A ('+fmt(a)+', '+fmt(v.y)+')';
    $('coordB').textContent='B ('+fmt(b)+', '+fmt(v.by)+')';
    $('labA').textContent=fmt(a); $('labH').textContent=fmt(v.h);
    fieldA.value=a;fieldH.min=(-curve.x-a).toFixed(3);fieldH.max=(curve.x-a).toFixed(3);fieldH.value=v.h;
    $('secantValue').textContent=v.h?fmt(v.slope):'未定义';
    $('tangentValue').textContent=v.tangent===null?'不存在':fmt(v.tangent);
    $('curveEquation').textContent=v.h ? `Δy / h = ${fmt(v.dy)} / ${fmt(v.h)} ≈ ${fmt(v.slope)}` : 'Δy / h = 0 / 0　差商未定义';
    const cusp=v.tangent===null;
    const direction=v.h<0?'左':'右';
    $('curveInsight').textContent=cusp?'原点是尖点，左右斜率不同。':!v.h?'两点重合，只显示极限得到的切线。':`B 在 A 的${direction}侧，斜率差为 ${fmt(Math.abs(v.slope-v.tangent))}。`;
    $('curveHint').textContent=cusp?'从左侧逼近，斜率为 −1。从右侧逼近，斜率为 1。试试移动 A。':
      `拖动 B 靠近 A，观察橙色割线。导数 f′(a) = ${curve.formula}，此处为 ${fmt(v.tangent)}。`;
    $('curveProof').textContent=curve===curveLibrary.square?'对于 x²，当 h ≠ 0 时，[(a+h)² − a²] / h = 2a + h，因此 h 趋于 0 时斜率趋于 2a。':
      cusp?'在原点，|h| / h 的左右极限分别是 −1 和 1，所以导数不存在。':
      `这里 f(x) = ${curve.name}，在当前点的切线为 y − (${fmt(v.y)}) = ${fmt(v.tangent)}(x − (${fmt(a)}))。`;
  }
  function stop() {
    cancelAnimationFrame(frame);run=null;pause.hidden=true;
  }
  function moveH(delta) {
    b=clamp(a+delta,-curve.x,curve.x);
    if(Math.abs(b-a)<1e-10) b=a;
    draw();
  }
  function moveA(x) {
    const delta=b-a;
    a=Number(clamp(x,Number(fieldA.min),Number(fieldA.max)).toFixed(2));
    moveH(delta);
  }
  function select(name) {
    stop();
    curve=Object.prototype.hasOwnProperty.call(curveLibrary,name)?curveLibrary[name]:curveLibrary.square;
    $('customCurve').querySelector('input').value=curve.name;
    $('curveError').classList.remove('problem'); $('curveError').textContent='支持一至五次多项式';
    a=curve.a;b=curve.b;
    const edge=Math.floor(curve.x*0.82*100)/100;
    fieldA.min=-edge;fieldA.max=edge;
    modal.querySelectorAll('[data-curve]').forEach(el=>el.setAttribute('aria-pressed',String(curve===curveLibrary[el.dataset.curve])));
    layout();
  }
  function tick(time) {
    if(!run || run.paused) return;
    if(!modal.isConnected || !modal.classList.contains('open')) { close();return; }
    const t=Math.min(1,Math.max(0,(time-run.t0)/3600));
    moveH(t===1 ? 0 : run.delta*(0.001+0.999*Math.pow(1-t,3)));
    if(t<1) frame=requestAnimationFrame(tick);
    else stop();
  }
  function approach(side) {
    stop();
    const delta=side*Math.min(1.2,curve.x-side*a);
    run={delta,t0:performance.now()};
    pause.hidden=false;pause.textContent='暂停';
    frame=requestAnimationFrame(tick);
  }
  fieldA.oninput=()=>{stop();moveA(+fieldA.value)};
  fieldH.oninput=()=>{stop();moveH(+fieldH.value)};
  function dragPoint(e) {
    const bounds=plot.getBoundingClientRect();
    const x=clamp((e.clientX-bounds.left-w/2)*2*curve.x/(w-54),-curve.x,curve.x);
    if (drag.point==='A') moveA(x);
    else moveH(Math.abs(X(x)-X(a))<4 ? 0 : Number((x-a).toFixed(3)));
  }
  plot.onpointerdown=e=>{
    if(drag || e.button!==0) return;
    stop();
    const rect=plot.getBoundingClientRect();
    const distance=x=>Math.hypot(X(x)-e.clientX+rect.left,Y(curve.f(x))-e.clientY+rect.top);
    drag={id:e.pointerId,point:distance(a)<24 && distance(a)<distance(b)?'A':'B'};
    plot.setPointerCapture(e.pointerId);
    if(Math.min(distance(a),distance(b))>18) dragPoint(e);
  };
  plot.onpointermove=e=>{if(drag?.id===e.pointerId) dragPoint(e)};
  plot.onpointerup=plot.onpointercancel=plot.onlostpointercapture=e=>{if(drag?.id===e.pointerId) drag=null};
  function close() {
    stop();observer?.disconnect();window.removeEventListener('resize',layout);
    modal.classList.remove('open');modal.replaceChildren();modal.onclick=null;
    if(returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
  }
  modal.dismiss=close;
  modal.onclick=e=>{
    const el=e.target.closest('button');
    if(e.target===modal || el?.dataset.act==='close') {close();return;}
    if(!el) return;
    if(el.dataset.curve) select(el.dataset.curve);
    if(el.dataset.h!=null) {stop();moveH(+el.dataset.h);}
    if(el.dataset.act==='reset') select(modal.querySelector('[aria-pressed=true]')?.dataset.curve || 'custom');
    if(el.dataset.act==='left') approach(-1);
    if(el.dataset.act==='right') approach(1);
    if(el===pause && run) {
      if(run.paused) {
        run.t0+=performance.now()-run.paused;
        run.paused=0;pause.textContent='暂停';frame=requestAnimationFrame(tick);
      } else {run.paused=performance.now();pause.textContent='继续';cancelAnimationFrame(frame);}
    }
  };
  $('customCurve').onsubmit=e=>{
    e.preventDefault();
    const parsed=polynomialCurve($('customCurve').querySelector('input').value);
    if(!parsed) { $('curveError').classList.add('problem'); $('curveError').textContent='请用 x 输入多项式，例如 x^2 + 1';return; }
    curveLibrary.custom=parsed;
    select('custom');
  };
  select(custom?'custom':key);
  if (typeof ResizeObserver!=='undefined') {observer=new ResizeObserver(layout);observer.observe(plot);}
  else window.addEventListener('resize',layout);
  modal.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
}
document.addEventListener('keydown',e=>{
  const modal=document.getElementById('curveLab');
  if(!modal?.classList.contains('open')) return;
  if(e.key==='Escape') {e.preventDefault();modal.dismiss();}
  e.stopImmediatePropagation();
},true);

function lessonGraphButton(q) {
  const text=[q.stem,q.answer,q.hint,...(q.topics||[])].join('\n');
  const expr=lessonPolynomial(q.stem) || lessonPolynomial(q.answer), key=graphForText(text);
  if (expr) {
    const fn=polynomialCurve(expr);
    return `<button type="button" class="pill-btn lesson-lab" data-function="${esc(expr)}" onclick="openCalculusLab(this.dataset.function)">ƒ(x)　拖动看导数 · y = ${esc(fn.name)}</button>`;
  }
  if(!key) return '';
  return `<button type="button" class="pill-btn lesson-lab" onclick="openCalculusLab('${key}')">ƒ(x)　拖动看导数 · y = ${curveLibrary[key].name}</button>`;
}
