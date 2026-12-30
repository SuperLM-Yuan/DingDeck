// Small, self-contained teaching examples. Every plot is computed locally.
// A demo never records answers or grants XP.
const conceptLabs = new Map();
function addLab(names, title, variable, min, max, step, initial, draw) {
  const spec={title,variable,min,max,step,initial,draw};
  names.split('|').forEach(name=>conceptLabs.set(name,spec));
}

const demoBlue='#3578cb', demoOrange='#da6426', demoTeal='#008b78';
const roundDemo=(n,digits=2)=>{
  const d=Math.min(3,Math.max(0,digits));
  const v=Math.abs(n)<1e-9?0:n;
  return v.toFixed(d).replace(/\.000$/,'').replace(/\.00$/,'').replace('-','−');
};
function formatSliderFixed(val, step) {
  const s = Number(step) || 1;
  const dec = s >= 1 ? 0 : (s >= 0.1 ? 1 : 2);
  const v = Math.abs(val) < 1e-9 ? 0 : val;
  return v.toFixed(dec).replace('-', '−');
}
const demoText=(x,y,text,color='currentColor',anchor='middle')=>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}">${esc(text)}</text>`;
const demoLine=(x,y,x2,y2,color,width=2,dash='')=>
  `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
const demoRect=(x,y,width,height,color,opacity=1)=>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${color}" opacity="${opacity}"/>`;
const demoDot=(x,y,color,r=4.5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="var(--card)" stroke-width="1.5"/>`;
const diagram=(svg,value,caption)=>({svg,value,caption});

// Plot in math coordinates. Clip paths at the visible limits, including
// discontinuities, so paths never distort the surrounding document.
function demoPlot(x0,x1,y0,y1) {
  const X=x=>31+294*(x-x0)/(x1-x0),Y=y=>150-135*(y-y0)/(y1-y0);
  let base='';
  for(let i=0;i<=4;i++) {
    base+=demoLine(31+i*73.5,15,31+i*73.5,150,'var(--border)',.8);
    base+=demoLine(31,15+i*33.75,325,15+i*33.75,'var(--border)',.8);
  }
  if(y0<=0 && y1>=0)base+=demoLine(31,Y(0),325,Y(0),'var(--muted)',1);
  if(x0<=0 && x1>=0)base+=demoLine(X(0),15,X(0),150,'var(--muted)',1);
  base+=demoText(26,19,roundDemo(y1,1),'var(--muted)','end')+demoText(26,151,roundDemo(y0,1),'var(--muted)','end');
  for(const x of [x0,(x0+x1)/2,x1])base+=demoText(X(x),166,roundDemo(x,2),'var(--muted)');
  function path(f,c=demoBlue,left=x0,right=x1,dashed=false) {
    let d='',pen='M';
    for(let i=0;i<=180;i++) {
      const x=left+(right-left)*i/180, y=f(x);
      if(!Number.isFinite(y)||y<y0||y>y1) {pen='M';continue;}
      d+=pen+X(x).toFixed(2)+' '+Y(y).toFixed(2);pen='L';
    }
    return `<path d="${d}" stroke="${c}" fill="none" stroke-width="2.4" stroke-linejoin="round" stroke-dasharray="${dashed?'5 4':''}"/>`;
  }
  const dot=(x,y,c=demoOrange)=>demoDot(X(x),Y(y),c);
  const line=(a,b,c,d,color=demoTeal,dash='',width=1.6)=>demoLine(X(a),Y(b),X(c),Y(d),color,width,dash);
  const rect=(a,b,c,d,color=demoBlue,opacity=.24)=>demoRect(X(a),Y(d),X(c)-X(a),Y(b)-Y(d),color,opacity);
  return {X,Y,base,path,dot,line,rect};
}

function demoBars(rows,max) {
  return rows.map(([label,value,c,text],i)=>{
    const y=15+(i+.5)*146/rows.length;
    return demoText(8,y+4,label,'currentColor','start')+demoRect(103,y-8,162,16,'var(--border)',.65)+
      demoRect(103,y-8,162*Math.max(0,Math.min(1,value/max)),16,c)+
      demoText(330,y+4,text??roundDemo(value),c,'end');
  }).join('');
}

addLab('泰勒展开|麦克劳林展开','用多项式逼近 eˣ','展开阶数 n',0,8,1,2,n=>{
  const p=demoPlot(-2,2,0,8);
  const approx=x=>{
    let t=1,sum=1;
    for(let k=1;k<=n;k++){t*=x/k;sum+=t;}
    return sum;
  };
  return diagram(p.base+p.path(Math.exp)+p.path(approx,demoOrange,-2,2,true)+p.dot(2,approx(2)),
    'x = 2 处误差 '+roundDemo(Math.exp(2)-approx(2),5),
    '蓝线是 eˣ，橙色虚线是它在 0 处的泰勒多项式。增加阶数，比较两端的差距。');
});

addLab('极限|等价无穷小|洛必达法则','从两侧逼近 0','横坐标 x',-2,2,.01,.85,(x,title)=>{
  const hospital=title==='洛必达法则', small=title==='等价无穷小';
  const p=small?demoPlot(-2,2,-2,2):demoPlot(-2,2,0,hospital?3.4:1.25);
  const f=u=>u===0?1:hospital?Math.expm1(u)/u:Math.sin(u)/u;
  let svg=p.base;
  if(small) svg+=p.path(Math.sin)+p.path(u=>u,demoOrange,-2,2,true)+p.dot(x,Math.sin(x))+p.dot(x,x,demoTeal);
  else svg+=p.line(-2,1,2,1,demoTeal,'4 3')+p.path(f)+demoDot(p.X(0),p.Y(1),demoBlue,5)+demoDot(p.X(0),p.Y(1),'var(--card)',2.6)
    +(x===0?'':p.line(x,0,x,f(x),demoOrange,'3 3')+p.dot(x,f(x)));
  const formula=hospital?'(eˣ − 1) / x':'sin x / x';
  return diagram(svg,x===0?'x = 0 时原式未定义，极限为 1':formula+' ≈ '+roundDemo(f(x),6),
    hospital?'分子和分母都趋于 0。分别求导后比值为 eˣ，它在 0 处的极限为 1。':
      small?'蓝线 sin x 与橙线 x 在原点附近接近，两者比值趋于 1。':'空心点处不能直接代入。让 x 从正负两侧靠近 0，观察比值趋向哪里。');
});

addLab('定积分','用矩形近似曲边面积','矩形个数 n',1,40,1,6,n=>{
  const p=demoPlot(0,1,0,1.08);
  let area=0,svg=p.base;
  for(let i=0;i<n;i++) {
    const h=((i+.5)/n)**2;
    area+=h/n;
    svg+=p.rect(i/n,0,(i+1)/n,h,i%2?demoTeal:demoBlue,.42);
  }
  return diagram(svg+p.path(x=>x*x),'面积 ≈ '+roundDemo(area,5)+'　精确值 1/3','蓝线为 y = x²。每个矩形都用小区间中点的函数值作高。');
});

addLab('变限积分求导','改变积分上限，观察面积变化','积分上限 x',0,3,.01,1.7,x=>{
  const p=demoPlot(0,3,-1.1,1);
  const f=t=>(t-1)*Math.exp(-t);
  let svg=p.base;
  for(let i=0;i<90;i++) {
    const y=f(x*(i+.5)/90);
    svg+=p.rect(x*i/90,Math.min(0,y),x*(i+1)/90,Math.max(0,y),y<0?demoOrange:demoTeal,.35);
  }
  return diagram(svg+p.path(f)+p.line(x,0,x,f(x),demoOrange)+p.dot(x,f(x)),
    'F(x) = '+roundDemo(-x*Math.exp(-x))+'　F′(x) = '+roundDemo(f(x)),
    'F(x) 是从 0 到 x 的带符号面积。上限移动时，面积变化率就是蓝线在端点的高度 (x−1)e⁻ˣ。');
});

addLab('导数|割线|切线|绝对值函数|幂函数求导','割线如何趋近切线','横距 h',-1.5,1.5,.01,.9,(h,title)=>{
  const cusp=title==='绝对值函数',curve=curveLibrary[cusp?'absolute':'square'],a=cusp?0:1;
  const p=cusp?demoPlot(-2,2,-.5,2.3):demoPlot(-1,2.6,-1,6.8);
  const v=secantValues(curve,a,a+h);
  let svg=p.base+p.path(curve.f);
  if(!cusp)svg+=p.path(x=>2*x-1,demoTeal,-1,2.6,true);
  if(h)svg+=p.path(x=>v.y+v.slope*(x-a),demoOrange)+p.dot(v.b,v.by);
  return diagram(svg+p.dot(a,v.y,demoTeal),h?'割线斜率 '+roundDemo(v.slope)+'　'+(cusp?'原点不可导':'切线斜率 2'):'两点重合，差商未定义',
    cusp?'对 y = |x|，左侧斜率为 −1，右侧为 1。':'对 y = x²，A 固定在 (1, 1)。拖动橙点或滑杆，割线斜率为 2 + h。');
});

addLab('极值|拐点|连续性|渐近线|中值定理','沿曲线移动观察点','横坐标 x',-2,2,.01,.7,(x,title)=>{
  if(title==='渐近线'){
    const p=demoPlot(-2.3,2.3,-6,6), f=t=>t+1/t;
    return diagram(p.base+p.path(f)+p.path(t=>t,demoTeal,-2.3,2.3,true)+p.line(x,-6,x,6,demoOrange,'3 4')+
      (x && Math.abs(f(x))<=6?p.dot(x,f(x)):''),
      x?'曲线与斜线的纵向差 '+roundDemo(Math.abs(1/x)):'x = 0 是竖直渐近线',
      'y = x + 1/x 的斜渐近线是 y = x。随着 |x| 增大，差值的绝对值趋于 0。');
  }
  if(title==='连续性'){
    const p=demoPlot(-2,2,-2,3), f=t=>t+(t<0?0:1);
    return diagram(p.base+p.path(t=>t,demoBlue,-2,0)+p.path(f,demoBlue,0,2)+p.dot(0,1,demoTeal)+p.dot(x,f(x)),
      'f('+roundDemo(x)+') = '+roundDemo(f(x)),'负半轴取 x，非负半轴取 x+1。跨过 0 时跳了 1，左右极限不相等。');
  }
  const mvt=title==='中值定理', inflect=title==='拐点';
  const p=demoPlot(-2,2,inflect?-9:-3,inflect?9:5);
  const f=t=>inflect?t**3:mvt?t*t:t*t-2, m=inflect?3*x*x:2*x;
  let svg=p.base+p.path(f)+p.path(t=>m*(t-x)+f(x),demoOrange)+p.dot(x,f(x));
  if(inflect){
    svg+=p.dot(0,0,'#DC2626')+demoText(p.X(0)+8,p.Y(0)-9,'拐点 (0,0)','#DC2626','start')
      +demoText(p.X(-1.35),p.Y(6.2),'上凸 f″<0','#64748b','middle')
      +demoText(p.X(1.35),p.Y(-6.2),'下凹 f″>0','#0D9488','middle');
  }
  if(mvt)svg+=p.line(0,0,2,4,demoTeal,'5 3',2.8);
  return diagram(svg,inflect?'二阶导数 6x = '+roundDemo(6*x)+(Math.abs(x)<0.05?'（正在穿过拐点！）':x<0?'（上凸区）':'（下凹区）'):'切线斜率 '+roundDemo(m),
    inflect?'y = x³ 在红色「拐点 (0,0)」左侧上凸 (f″<0)、右侧下凹 (f″>0)，切线在拐点处直接穿过曲线！':
    mvt?'在 [0, 2] 上，y = x² 的平均变化率是 2。把橙点移到 x = 1，观察两条平行线。':
    'y = x² − 2 的导数从负变正，x = 0 处取得极小值 −2。');
});

addLab('偏导数|二重积分|二次型','观察曲面上的变化','截面 y',-1,1,.02,.5,(y,title)=>{
  if(title==='偏导数'){
    const p=demoPlot(-1,1,0,2.2);
    return diagram(p.base+p.path(x=>x*x+y*y)+p.dot(.5,.25+y*y)+p.path(x=>x-.25+y*y,demoOrange,-1,1,true),
      'z = x² + y²，固定 y = '+roundDemo(y),'滑动切换平行截面。在 x = 0.5 时，沿 x 方向的偏导数始终为 1。');
  }
  const quad=title==='二次型';
  let svg;
  if (quad) {
    svg=demoRect(98,13,144,144,demoBlue,.06)+
      `<circle cx="170" cy="85" r="72" stroke="${demoTeal}" fill="${demoTeal}" fill-opacity=".3"/>`;
  } else {
    // Group equal shades into a handful of paths, even on a tablet.
    const shades=Array(20).fill('');
    for(let i=0;i<24;i++)for(let j=0;j<24;j++){
      const u=(i+.5)/12-1, v=(j+.5)/12-1;
      shades[Math.floor(10*(u*u+v*v))]+=`M${98+i*6} ${13+j*6}h6v6h-6Z`;
    }
    svg=shades.map((d,i)=>`<path d="${d}" fill="${demoBlue}" opacity="${.06+.045*i}"/>`).join('');
  }
  svg+=demoText(83,17,1)+demoText(83,157,'−1')+demoText(98,171,'−1')+demoText(242,171,1);
  const Y=85-72*y;
  svg+=demoLine(55,Y,286,Y,demoOrange,2.5);
  if(quad) {
    const d=72*Math.sqrt(1-y*y);
    svg+=demoDot(170-d,Y,demoOrange)+demoDot(170+d,Y,demoOrange);
  }
  return diagram(svg,quad?'截线长度 '+roundDemo(2*Math.sqrt(1-y*y)):'该条带的截面积 '+roundDemo(2/3+2*y*y),
    quad?'绿色区域满足 x² + y² ≤ 1。横截线在 y = 0 时最长。':'在 [−1, 1]² 上，颜色越深，x²+y² 越大。先沿 x 积分，再沿 y 累加，体积为 8/3。');
});

addLab('分部积分法|换元积分法|微分方程|拉普拉斯变换','积分与变化率','上限 t',0,2,.01,1,(t,title)=>{
  if(title==='微分方程'||title==='拉普拉斯变换'){
    const p=demoPlot(0,4,0,1.1),lap=title==='拉普拉斯变换';
    const rate=lap?1+t:t;
    return diagram(p.base+p.path(x=>Math.exp(-rate*x))+p.dot(1,Math.exp(-rate)),
      lap?'s = '+roundDemo(t)+'　F(s) = '+roundDemo(1/rate):'衰减系数 k = '+roundDemo(t),
      lap?'对 e⁻ˣ 加权 e⁻ˢˣ，从 0 到无穷的面积就是 1/(1+s)。':'初值 y(0)=1，方程 y′=−ky 的解是 e⁻ᵏˣ。k 越大，衰减越快。');
  }
  const parts=title==='分部积分法',p=demoPlot(0,2,0,parts?16:5);
  const f=x=>parts?x*Math.exp(x):2*x;
  let svg=p.base;
  for(let i=0;i<60;i++)svg+=p.rect(t*i/60,0,t*(i+1)/60,f(t*(i+.5)/60),demoBlue,.3);
  return diagram(svg+p.path(f)+p.dot(t,f(t)),parts?'区间 [0, t] 的积分 ≈ '+roundDemo((t-1)*Math.exp(t)+1):'面积 = t² = '+roundDemo(t*t),
    parts?'积分区间 [0,t]。分部积分得到 t eᵗ − (eᵗ − 1)。':'从 0 到 t 积分，令 u = x²，du = 2x dx。新上限是 t²。');
});

addLab('行列式|矩阵的秩|线性方程组|施密特正交化公式计算','向量张成的平行四边形','第二个向量的纵坐标 t',-2,2,.05,1.2,(t,title)=>{
  const p=demoPlot(-.5,3.5,-2.5,2.5),rank=t===0?1:2;
  if (title==='线性方程组') {
    const s=demoPlot(-3,3,-3,3);
    return diagram(s.base+s.path(x=>1-x)+s.path(x=>x-t,demoOrange)+s.dot((1+t)/2,(1-t)/2,demoTeal),
      '交点 ('+roundDemo((1+t)/2)+', '+roundDemo((1-t)/2)+')','蓝线为 x+y=1，橙线为 x−y=t。交点同时满足两个方程。');
  }
  let svg=p.base+`<polygon points="${p.X(0)},${p.Y(0)} ${p.X(2)},${p.Y(0)} ${p.X(3)},${p.Y(t)} ${p.X(1)},${p.Y(t)}" fill="${demoBlue}" opacity=".16"/>`;
  svg+=p.line(0,0,2,0,demoBlue,'',3)+p.line(0,0,1,t,demoOrange,'',3)+p.dot(2,0,demoBlue)+p.dot(1,t);
  if(title.includes('施密特')) {
    svg+=p.line(1,t,0,t,demoTeal,'4 3')+p.line(0,0,0,t,demoTeal,'',3)+p.dot(0,t,demoTeal);
    return diagram(svg,'去掉投影后得到 (0, '+roundDemo(t)+')',t?'从 (1,t) 减去沿 (2,0) 的投影 (1,0)，绿色向量与蓝色向量正交。':'两个向量共线，正交化得到零向量，不能归一化。');
  }
  return diagram(svg,'行列式 2t = '+roundDemo(2*t)+'　秩 = '+rank,
    '两列为 (2, 0) 和 (1, t)。'+(t===0?'面积归零，两个向量共线，秩降为 1。':'面积是行列式的绝对值。拖过 t = 0，观察方向和秩。'));
});

addLab('正交变换|特征值|两类曲面积分的联系与方向转化','旋转与映射','角度 θ（度）',0,180,1,45,(deg,title)=>{
  const t=deg*Math.PI/180,x=Math.cos(t),y=Math.sin(t);
  const flux=title.includes('曲面积分'),eigen=title==='特征值';
  const arrow=(u,v,c)=>demoLine(164,88,164+58*u,88-58*v,c,3)+demoDot(164+58*u,88-58*v,c);
  let svg=demoLine(20,88,318,88,'var(--border)')+demoLine(164,10,164,165,'var(--border)')+
    `<circle cx="164" cy="88" r="58" stroke="var(--muted)" stroke-dasharray="3 4" fill="none"/>`;
  if(flux) {
    svg+=arrow(0,1,demoBlue)+arrow(-y,x,demoOrange)+demoLine(164-66*x,88+66*y,164+66*x,88-66*y,demoTeal,4);
    return diagram(svg,'通量 = cos θ ≈ '+roundDemo(x),'单位面积，蓝色为竖直单位场，橙色为单位法向。沿法向取点积后做面积积分，翻转法向会改变符号。');
  }
  svg+=arrow(x,y,demoBlue)+arrow(eigen?2*x:-y,eigen ? .5*y : x,demoOrange);
  return diagram(svg,eigen?'变换后 ('+roundDemo(2*x)+', '+roundDemo(.5*y)+')':'两向量点积为 0，长度均为 1',
    eigen?'矩阵 diag(2, 0.5) 将蓝色向量映射为橙色。转到坐标轴上，方向不变，长度按特征值缩放。':
    '蓝、橙两根基向量一起旋转，长度与夹角都保持不变。');
});

addLab('方差|数学期望','三点分布的平衡点','最右边的数',2,12,.1,7,(t,title)=>{
  const mean=(t+2)/3,variance=(mean**2+(2-mean)**2+(t-mean)**2)/3;
  const X=x=>25+x*24;
  let svg=demoLine(25,95,313,95,'var(--muted)',2);
  for(const [i,v] of [0,2,t].entries()) {
    const y=32+22*i;
    svg+=demoLine(X(mean),y,X(v),y,demoBlue,2,'3 3')+demoDot(X(v),y,demoBlue,6)+demoText(X(v),y-10,roundDemo(v));
  }
  svg+=demoLine(X(mean),20,X(mean),110,demoOrange,2)+demoText(X(mean),132,'均值 '+roundDemo(mean),demoOrange);
  return diagram(svg,'均值 '+roundDemo(mean)+'　方差 '+roundDemo(variance),
    title==='数学期望'?'三个数各以 1/3 的概率出现。拖动第三个数，橙色平衡点跟着移动。':'三个数等概率出现。每条虚线表示与均值的距离，方差是距离平方的平均数。');
});

addLab('正态分布|概率密度','钟形曲线与面积','标准差 σ',.35,2,.01,1,sigma=>{
  const p=demoPlot(-4,4,0,1.2), f=x=>Math.exp(-.5*(x/sigma)**2)/(sigma*Math.sqrt(2*Math.PI));
  let svg=p.base,area=0;
  for(let i=0;i<100;i++) {
    const x=-1+i*.02,y=f(x+.01);
    area+=y*.02;svg+=p.rect(x,0,x+.02,y,demoTeal,.5);
  }
  return diagram(svg+p.path(f),'P(−1 ≤ X ≤ 1) ≈ '+roundDemo(area*100,1)+'%','固定均值 0。标准差越大，曲线越宽，绿色区间内的概率越小。');
});

addLab('条件概率|全概率公式|贝叶斯公式','从两台机器的产量推断来源','甲机产量占比（%）',0,100,1,60,(t,title)=>{
  const a=t*.10,b=(100-t)*.02,post=a/(a+b);
  const bars=demoBars([['甲机次品',a,demoOrange,roundDemo(a,2)+'%'],['乙机次品',b,demoBlue,roundDemo(b,2)+'%'],['全部次品',a+b,demoTeal,roundDemo(a+b,2)+'%']],10);
  return diagram(bars,title==='全概率公式'?'次品率 = '+roundDemo(a+b,2)+'%':'次品来自甲机的概率 '+roundDemo(post*100,1)+'%',
    '甲机次品率 10%，乙机 2%。条形表示各自对总产量的贡献。已知拿到次品时，用甲机次品占比除以全部次品占比。');
});

addLab('泊松分布近似二项分布','固定平均次数，增加试验次数','试验次数 n',4,100,1,10,n=>{
  const prob=2/n;
  let bin=(1-prob)**n,pois=Math.exp(-2),svg='',err=0;
  for(let k=0;k<9;k++){
    const x=14+k*36;
    svg+=demoRect(x,142-bin*335,13,bin*335,demoBlue)+demoRect(x+14,142-pois*335,13,pois*335,demoOrange)+demoText(x+13,159,k);
    err+=Math.abs(bin-pois);
    bin*=(n-k)/(k+1)*prob/(1-prob);pois*=2/(k+1);
  }
  return diagram(svg,'图中各项绝对误差之和 '+roundDemo(err,4),'蓝柱是二项分布 B(n, 2/n)，橙柱是泊松分布 P(2)。试验次数增加时比较 0 至 8 次事件的概率。');
});

addLab('幂级数|级数收敛性|离散型独立随机变量的概率计算与无穷等比级数求和','观察等比级数的部分和','公比 r',-1.1,1.1,.05,.65,r=>{
  const p=demoPlot(0,12,-2,13);
  let power=1,sum=1,svg=p.base+p.dot(0,sum);
  for(let k=1;k<=12;k++) {
    const old=sum;power*=r;sum+=power;
    if(sum<=13&&sum>=-2&&old<=13)svg+=p.line(k-1,old,k,sum,demoBlue)+p.dot(k,sum);
  }
  if(Math.abs(r)<1 && 1/(1-r)<13)svg+=p.line(0,1/(1-r),12,1/(1-r),demoTeal,'4 3');
  return diagram(svg,Math.abs(r)<1?'无穷和 = '+roundDemo(1/(1-r)):'不收敛','第 n 个点表示 1+r+…+rⁿ。试试负数和 ±1，观察部分和的振荡。纵轴只显示 −2 至 13。');
});

addLab('奇偶性','关于 0 对称取点','正整数 n',1,6,1,2,n=>{
  const p=demoPlot(-1,1,-1.1,1.1);
  return diagram(p.base+p.path(x=>x**n)+p.dot(-.85,(-.85)**n)+p.dot(.85,.85**n),
    'y = x^'+n+(n%2?'　奇函数':'　偶函数'),n%2?'f(−x) = −f(x)，图像关于原点对称。':'f(−x) = f(x)，图像关于 y 轴对称。');
});

// Control examples use normalized, explicitly specified systems.
addLab('二阶系统|阻尼比|超调量','单位阶跃响应','阻尼比 ζ',.05,1,.01,.35,z=>{
  const p=demoPlot(0,12,0,2),d=Math.sqrt(1-z*z);
  const step=t=>z===1?1-(1+t)*Math.exp(-t):1-Math.exp(-z*t)*(Math.cos(d*t)+z*Math.sin(d*t)/d);
  const overshoot=z===1?0:100*Math.exp(-Math.PI*z/d);
  return diagram(p.base+p.line(0,1,12,1,demoOrange,'4 3')+p.path(step),
    '峰值超调量 '+roundDemo(overshoot,2)+'%','标准二阶系统，自然频率为 1。蓝线是输出，虚线是目标值。提高阻尼，振荡减弱。');
});

addLab('传递函数|开环控制|闭环控制|负反馈|稳态误差','比较开环和负反馈','增益 K',.2,5,.1,1,(k,title)=>{
  const p=demoPlot(0,5,0,1.4);
  const open=t=>1-Math.exp(-t)+(t<2?0:.35*(1-Math.exp(2-t)));
  const feedback=t=>1-Math.exp(-(k+1)*t)+(t<2?0:.35/(1+k)*(1-Math.exp((k+1)*(2-t))));
  const error=title==='稳态误差'||title==='传递函数';
  if(error)return diagram(p.base+p.line(0,1,5,1,demoOrange,'4 3')+p.path(t=>k/(k+1)*(1-Math.exp(-(1+k)*t))),
    '稳态误差 = 1/(1+K) ≈ '+roundDemo(1/(1+k)), '单位负反馈，开环传递函数 K/(s+1)。目标是 1，提高增益可减小这里的稳态误差。');
  return diagram(p.base+p.line(2,0,2,1.4,demoTeal,'4 3')+p.path(open,demoOrange)+p.path(feedback),
    '闭环稳态偏差 '+roundDemo(.35/(1+k)),'对象 1/(s+1)，前馈使稳态目标为 1。第 2 秒加入 0.35 的输入扰动，比较橙色开环和蓝色负反馈。');
});

addLab('根轨迹','两个闭环极点怎样移动','增益 K',0,5,.05,.5,k=>{
  const p=demoPlot(-2.4,.4,-2.3,2.3),d=Math.sqrt(Math.abs(1-k));
  const x=k<1?d:0,y=k>1?d:0;
  return diagram(p.base+p.line(-2,0,0,0,demoBlue)+p.line(-1,-2,-1,2,demoBlue)+p.dot(-1+x,y)+p.dot(-1-x,-y),
    k===1?'重根 −1':k<1?'极点 −1 ± '+roundDemo(d):'极点 −1 ± '+roundDemo(d)+'i',
    '特征方程 s² + 2s + K = 0。K 增大到 1 时两根重合，随后沿实部为 −1 的直线分离。');
});

addLab('劳斯判据','观察劳斯表第一列','常数项 K',.1,10,.1,3,k=>{
  const col=[1,2,(6-k)/2,k];
  let svg='';
  col.forEach((v,i)=>{
    const y=24+i*40,c=v>0?demoTeal:v<0?demoOrange:demoBlue;
    svg+=demoText(15,y+4,['s³','s²','s¹','s⁰'][i])+demoRect(108+Math.min(0,v)*18,y-10,Math.abs(v)*18,20,c,.84)+demoText(307,y+4,roundDemo(v));
  });
  return diagram(svg+demoLine(108,8,108,160,'var(--muted)'),
    k<6?'第一列全正，稳定':k===6?'出现零行，临界稳定':'两次变号，两个右半平面根','特征多项式 s³ + 2s² + 3s + K。K = 6 时可分解为 (s+2)(s²+3)。');
});

addLab('频率特性|奈奎斯特判据','频率响应在复平面上的轨迹','角频率 ω',0,10,.05,1,(w,title)=>{
  const p=demoPlot(-1.2,1.2,-.7,.7),x=1/(1+w*w),y=-w*x;
  const f=x=>Math.sqrt(Math.max(0,x-x*x));
  return diagram(p.base+p.path(f,demoBlue,0,1,true)+p.path(x=>-f(x),demoBlue,0,1)+p.dot(x,y)+p.dot(-1,0,demoTeal),
    '幅值 '+roundDemo(Math.hypot(x,y))+'　相位 '+roundDemo(-Math.atan(w)*180/Math.PI,1)+'°',
    'L(s)=1/(s+1)。橙点沿正频率段移动，虚线为负频率段。'+(title==='奈奎斯特判据'?'此开环无右半平面极点，轨迹不包围绿点 −1，单位负反馈稳定。':'提高频率，观察幅值衰减和相位滞后。'));
});

addLab('香农采样定理','采样与混叠','采样率（Hz）',1,10,.25,1.5,fs=>{
  const p=demoPlot(0,2,-1.2,1.2),f=x=>Math.sin(2*Math.PI*x);
  const alias=1-Math.round(1/fs)*fs;
  let svg=p.base+p.path(f);
  if(fs<2)svg+=p.path(x=>Math.sin(2*Math.PI*alias*x),demoOrange,0,2,true);
  for(let n=0;n<=2*fs;n++)svg+=p.dot(n/fs,f(n/fs));
  return diagram(svg,fs>2?'采样率大于信号频率的两倍':fs===2?'临界采样，样点落在零点上':'出现混叠，频率会被混淆',
    '蓝线为 1 Hz 正弦波，橙点是样本。低于 2 Hz 时，橙色虚线也能通过同一组样本。');
});

addLab('映射几何关系及离散系统稳定域。','连续极点映射到单位圆','实部 σ',-2,1,.05,-.6,s=>{
  const r=Math.exp(s),x=168+24*r*Math.cos(.8),y=87-24*r*Math.sin(.8);
  let svg=demoLine(46,87,290,87,'var(--muted)')+demoLine(168,10,168,164,'var(--muted)')+
    `<circle cx="168" cy="87" r="24" stroke="${demoBlue}" fill="${demoBlue}" fill-opacity=".12"/>`+
    demoLine(168,87,x,y,demoOrange,2)+demoDot(x,y,demoOrange);
  return diagram(svg,'|z| ≈ '+roundDemo(r)+(s<0?'　圆内':s>0?'　圆外':'　单位圆上'),
    '取采样周期 T = 1，固定虚部 0.8。由 z = exp(sT)，左半平面的点映射到单位圆内。');
});

addLab('描述函数法的物理实质及其四大基本应用假设。','正弦信号通过饱和环节','输入幅值 A',.1,3,.05,2,A=>{
  const p=demoPlot(0,6.28,-3,3),f=x=>A*Math.sin(x);
  return diagram(p.base+p.path(f)+p.path(x=>Math.min(1,Math.max(-1,f(x))),demoOrange,0,6.28,true),
    '限幅 ±1，输出峰值 '+roundDemo(Math.min(A,1)),
    '蓝色为输入，橙色为输出。增大幅值会削平波峰。描述函数法用基波近似非线性环节的输出。');
});

addLab('线性系统的对偶原理','交换输入与输出的角色','系统方向',0,1,1,0,k=>{
  const tags=k?['Cᵀ','Aᵀ','Bᵀ']:['B','A','C'];
  const svg=tags.map((tag,i)=>{
    const x=26+i*111;
    return demoRect(x,56,66,55,i===1?demoTeal:demoBlue,.17)+demoText(x+33,89,tag)+
      (i===2?'':demoText(x+88,88,'→',demoOrange));
  }).join('');
  return diagram(svg,k?'对偶系统 (Aᵀ, Cᵀ, Bᵀ)':'原系统 (A, B, C)',
    '切换系统方向，观察矩阵转置与输入、输出互换。原系统的能控性对应对偶系统的能观性。');
});

addLab('信号流图中的回路|不接触回路及梅森公式特征式','两个回路是否接触','回路关系',0,1,1,0,t=>{
  const x=t?140:220;
  const svg=demoLine(32,88,304,88,'var(--muted)')+
    `<path d="M62 88 C50 5 152 5 140 88" fill="none" stroke="${demoBlue}" stroke-width="3"/>
    <path d="M${x} 88 C${x-12} 172 ${x+87} 172 ${x+75} 88" fill="none" stroke="${demoOrange}" stroke-width="3"/>`+
    [62,140,x,x+75].map(a=>demoDot(a,88,a===140&&t?demoTeal:demoBlue)).join('')+
    demoText(100,20,'L₁',demoBlue)+demoText(x+38,166,'L₂',demoOrange)+demoText(103,84,'←')+demoText(x+40,84,'←');
  return diagram(svg,t?'Δ = 1 − L₁ − L₂':'Δ = 1 − L₁ − L₂ + L₁L₂',
    t?'两回路共用一个节点，不能在特征式中相乘。':'只考虑图中的两个回路。两回路无公共节点，梅森特征式里要加上乘积项。');
});

addLab('自回路','信号返回原节点','自回路增益 L',-.8,.8,.05,.3,L=>{
  const svg=demoLine(40,108,290,108,demoBlue,2)+
    `<path d="M165 108 C28 -15 302 -15 165 108" fill="none" stroke="${demoOrange}" stroke-width="3"/>`+
    demoText(205,65,'↙',demoOrange)+demoText(165,26,'L = '+roundDemo(L))+demoDot(165,108,demoTeal,6)+
    demoText(49,99,'输入 1')+demoText(278,99,'输出 y')+demoText(165,142,'y = 1 + Ly');
  return diagram(svg,'y = 1 / (1−L) ≈ '+roundDemo(1/(1-L)),'回到同一节点的支路形成自回路。增益为负时，输出会小于输入。');
});

addLab('向量代数|空间解析几何','向量点积与叉积平行四边形面积','夹角 θ (°)',10,170,5,60,deg=>{
  const rad=deg*Math.PI/180, ox=95, oy=132, La=115, Lb=88;
  const ax=ox+La, ay=oy, bx=ox+Lb*Math.cos(rad), by=oy-Lb*Math.sin(rad);
  const cx=bx+La, cy=by;
  const dotV=3*2*Math.cos(rad), areaV=3*2*Math.sin(rad);
  const svg=`<polygon points="${ox},${oy} ${ax},${ay} ${cx},${cy} ${bx},${by}" fill="${demoTeal}" fill-opacity=".16" stroke="${demoTeal}" stroke-dasharray="4 3"/>`+
    demoLine(ox,oy,ax,ay,demoBlue,3)+demoLine(ox,oy,bx,by,demoOrange,3)+
    demoDot(ax,ay,demoBlue,4)+demoDot(bx,by,demoOrange,4)+
    demoText((ox+ax)/2,oy+18,'a (|a|=3)',demoBlue)+demoText(bx-6,by-10,'b (|b|=2)',demoOrange)+
    demoText(ox+30,oy-12,'θ='+deg+'°');
  return diagram(svg,'a·b = '+roundDemo(dotV)+'　|a×b| = '+roundDemo(areaV),
    '夹角为 90° 时点积为 0（垂直）且叉积平行四边形面积最大；共线时面积归零。');
});

addLab('三重积分|曲面积分','球体按高度 z 切片微元累加','截面高度 z',-.9,.9,.1,.3,z=>{
  const r=Math.sqrt(Math.max(0,1-z*z)), cx=168, cy=88, R=68;
  const y=cy-z*R, rx=r*R, ry=Math.max(4,r*18);
  const svg=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="${demoBlue}" fill-opacity=".10" stroke="${demoBlue}" stroke-width="2"/>`+
    `<ellipse cx="${cx}" cy="${y}" rx="${rx}" ry="${ry}" fill="${demoOrange}" fill-opacity=".28" stroke="${demoOrange}" stroke-width="2.4"/>`+
    demoLine(cx,cy-R-12,cx,cy+R+12,'var(--muted)',1)+demoDot(cx,y,demoOrange,4)+
    demoText(cx+rx+32,y+4,'r='+roundDemo(r),demoOrange)+demoText(cx+18,cy-R-4,'z 轴');
  return diagram(svg,'截面面积 πr² ≈ '+roundDemo(Math.PI*r*r),'先二后一（切片法）把三维立体沿 z 轴切成无数薄圆片再积分累加。');
});

addLab('曲线积分|格林公式','闭合环路积分等于围成区域面积','圆半径 R',.4,1.6,.1,1,R=>{
  const cx=168, cy=88, pxR=R*44;
  const svg=`<circle cx="${cx}" cy="${cy}" r="${pxR}" fill="${demoTeal}" fill-opacity=".18" stroke="${demoBlue}" stroke-width="2.8"/>`+
    demoDot(cx+pxR,cy,demoOrange,5)+demoText(cx+pxR+22,cy-12,'↺ 正向 L',demoBlue)+
    demoText(cx,cy+4,'D: πR²',demoTeal)+demoLine(cx,cy,cx+pxR,cy,demoOrange,2);
  return diagram(svg,'∮ x dy = ∬ 1 dσ = '+roundDemo(Math.PI*R*R),'逆时针正向闭曲线上，格林公式把边界环路积分转化为内部面积二重积分。');
});

addLab('向量空间','基变换与过渡矩阵坐标映射','新基夹角 φ (°)',25,145,5,60,deg=>{
  const rad=deg*Math.PI/180, ox=120, oy=132, L=82;
  const x1=ox+L, y1=oy, x2=ox+L*Math.cos(rad), y2=oy-L*Math.sin(rad);
  const px=ox+0.7*L+0.6*L*Math.cos(rad), py=oy-0.6*L*Math.sin(rad);
  const detC=Math.sin(rad);
  const svg=demoLine(40,oy,290,oy,'var(--border)',1)+demoLine(ox,20,ox,158,'var(--border)',1)+
    demoLine(ox,oy,x1,y1,demoBlue,3)+demoLine(ox,oy,x2,y2,demoTeal,3)+
    demoLine(ox,oy,px,py,demoOrange,2.5)+demoDot(px,py,demoOrange,5)+
    demoText(x1+14,y1+4,'η₁',demoBlue)+demoText(x2-8,y2-10,'η₂',demoTeal)+demoText(px+16,py,'α');
  return diagram(svg,'|C| = sin φ ≈ '+roundDemo(detC),'两基向量不共线（|C|≠0）时，任意向量在基下有唯一坐标 y = C⁻¹x。');
});

addLab('大数定律|中心极限定理','样本均值分布随样本量 n 收缩聚焦','样本量 n',1,100,3,16,n=>{
  const p=demoPlot(-3.2,3.2,0,2.2), sd=1/Math.sqrt(n);
  const pdf=x=>Math.min(2.15,(1/(sd*Math.sqrt(2*Math.PI)))*Math.exp(-0.5*(x/sd)*(x/sd))*0.52);
  const svg=p.base+p.path(pdf,demoBlue,-3.2,3.2)+demoLine(p.X(0),18,p.X(0),148,demoOrange,1.5);
  return diagram(svg,'标准差 σ/√n ≈ '+roundDemo(sd),'n 越大样本均值越向真值 μ 紧缩聚集（大数定律），标准化后趋近正态（中心极限定理）。');
});

addLab('抽样分布|参数估计|假设检验','双侧 U 检验拒绝域与观测值决策','观测值 |u|',0,3.2,.1,1.2,u=>{
  const p=demoPlot(-3.5,3.5,0,.46), crit=1.96, redCol='#dc2626';
  const phi=x=>Math.exp(-0.5*x*x)/Math.sqrt(2*Math.PI);
  const rej=u>=crit;
  const svg=p.base+p.path(phi,demoBlue,-3.5,3.5)+
    demoLine(p.X(-crit),24,p.X(-crit),148,redCol,1.6,'4 3')+demoLine(p.X(crit),24,p.X(crit),148,redCol,1.6,'4 3')+
    demoLine(p.X(u),24,p.X(u),148,rej?redCol:demoTeal,2.6)+demoDot(p.X(u),p.Y(phi(u)),rej?redCol:demoTeal,5)+
    demoText(p.X(crit)+22,34,'u₀.₀₂₅=1.96',redCol);
  return diagram(svg,'|u|='+roundDemo(u)+' → '+(rej?'拒绝 H₀':'不拒绝 H₀'),
    'α=0.05 双侧临界值为 ±1.96；统计量落入外侧红线之外即拒绝 H₀。');
});

addLab('串联校正','无源超前网络最大超前相角 φm(a)','分度系数 a',1.5,10,.5,4,a=>{
  const p=demoPlot(-1.2,1.2,0,65);
  const phiM=Math.asin((a-1)/(a+1))*180/Math.PI;
  const ph=lgw=>{const w=Math.pow(10,lgw), sA=Math.sqrt(a);return (Math.atan(w*sA)-Math.atan(w/sA))*180/Math.PI;};
  const svg=p.base+p.path(ph,demoBlue,-1.2,1.2)+demoDot(p.X(0),p.Y(phiM),demoOrange,5)+
    demoText(p.X(0)+38,p.Y(phiM)-6,'φm≈'+roundDemo(phiM)+'°',demoOrange);
  return diagram(svg,'sin φm = (a−1)/(a+1) → φm ≈ '+roundDemo(phiM)+'°',
    '在几何中点频率 ωm=1/(T√a) 处获得最大超前相角；a 增大补相更多但高频噪声也增大。');
});

addLab('相平面法','二阶系统 (x, ẋ) 相轨迹随阻尼比演变','阻尼比 ζ',-.25,.8,.05,.25,z=>{
  const cx=168, cy=88, redCol='#dc2626';
  let pts='';
  for(let i=0;i<=120;i++){
    const t=i*0.09, r=56*Math.exp(-z*t), x=cx+r*Math.cos(t), y=cy-r*Math.sin(t);
    if(Math.abs(x-cx)<150&&Math.abs(y-cy)<78) pts+=(pts?' L':'M')+x.toFixed(1)+' '+y.toFixed(1);
  }
  const kind=z>0.02?'稳定焦点（螺旋收敛）':z<-0.02?'不稳定焦点（螺旋发散）':'中心点（闭合等幅振荡）';
  const svg=demoLine(24,cy,312,cy,'var(--muted)',1)+demoLine(cx,14,cx,162,'var(--muted)',1)+
    `<path d="${pts}" fill="none" stroke="${z<0?redCol:demoBlue}" stroke-width="2.4"/>`+
    demoDot(cx,cy,demoTeal,4)+demoText(295,cy-8,'x')+demoText(cx+14,22,'ẋ');
  return diagram(svg,kind,'上半相平面 ẋ>0 轨迹向右，下半相平面向左，且必垂直穿过横轴非奇点。');
});

addLab('状态空间','状态反馈 u=v−Kx 配置闭环极点','速度反馈 k₂',0,8,.5,4,k2=>{
  const p=demoPlot(-6,1,-5,5), re=-k2/2, disc=k2*k2-16, redCol='#dc2626';
  let dots='';
  if(disc<0){
    const im=Math.sqrt(-disc)/2;
    dots=demoDot(p.X(re),p.Y(im),demoBlue,5)+demoDot(p.X(re),p.Y(-im),demoBlue,5)+
      demoText(p.X(re)-14,p.Y(im)-10,'s='+roundDemo(re)+'±j'+roundDemo(im),demoBlue);
  }else{
    const r1=(-k2+Math.sqrt(disc))/2, r2=(-k2-Math.sqrt(disc))/2;
    dots=demoDot(p.X(r1),p.Y(0),demoTeal,5)+demoDot(p.X(r2),p.Y(0),demoTeal,5);
  }
  const svg=p.base+demoLine(p.X(0),14,p.X(0),156,redCol,1.4,'4 3')+dots;
  return diagram(svg,'特征方程 s² + '+roundDemo(k2)+'s + 4 = 0',
    '只要系统完全能控，调节反馈增益 K 即可把闭环极点配置到左半平面期望位置。');
});

// Structured humanities / politics concept cards (cognitive-science dual coding:
// plain-language essence + directional box/arrow relation diagram + real-life example + exam trap + active-recall cloze).
const HUMANITIES_CONCEPT_CARDS = [
  {
    re: /物质与意识|人工智能与人类意识/,
    kind: 'dialectic',
    tag: '辩证互推 · 马原核心',
    title: '物质与意识的辩证关系',
    essence: '先有客观世界（物质），才有人脑的反映（意识）；但人不是被动照镜子，想法可以通过{{实践}}反过来改造客观世界。',
    left: { title: '客观存在 · 物质', body: '不以人意志为转移的客观实在（如地形地质、自然规律）。', foot: '定位：{{第一性 / 根源}}' },
    arrows: [{ text: '决定 →', cls: 'fwd' }, { text: '← 能动反作用', cls: 'rev' }],
    right: { title: '主观映象 · 意识', body: '人脑对客观世界的主观加工（蓝图、方案、理论模型）。', foot: '桥梁：必须借{{实践}}落地' },
    exampleTitle: '📌 秒懂例子 / 真题秒联',
    example: '造桥前先勘察河宽地质（尊重客观物质），再画蓝图组织施工（意识通过实践改造世界）。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「突破客观规律」「意识直接把蓝图变现实」；✓ 规律不可突破，意识必须经{{实践}}转化！'
  },
  {
    re: /实践.*认识|认识.*实践|真理标准/,
    kind: 'dialectic',
    tag: '双向循环 · 认识论核心',
    title: '实践与认识的辩证关系',
    essence: '一切真知都从{{实践}}中来、靠实践推动发展、也只能用实践检验；正确认识反过来又为新实践指路，螺旋上升。',
    left: { title: '改造世界 · 实践', body: '人类能动改造客观世界的物质活动（科学实验、生产劳动）。', foot: '作用：{{来源 / 动力 / 检验标准 / 目的}}' },
    arrows: [{ text: '决定并检验 →', cls: 'fwd' }, { text: '← 反作用指导', cls: 'rev' }],
    right: { title: '反映世界 · 认识', body: '主体在实践基础上对客体的能动反映（假说、规律、理论）。', foot: '规律：{{实践→认识→再实践}} 反复无限' },
    exampleTitle: '📌 秒懂例子',
    example: '田间试种发现产量差异（实践出问题）→ 提出滴灌假设（形成认识）→ 设对照组验证再改进（回到实践检验）。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「科学理论是认识发展的根本来源/检验标准」；✓ 根本来源与唯一检验标准始终是{{实践}}！'
  },
  {
    re: /生产力与生产关系|新质生产力/,
    kind: 'dialectic',
    tag: '双向互推 · 唯物史观',
    title: '生产力与生产关系的辩证关系',
    essence: '工具和技术水平（生产力）决定人与人怎么分工协作（生产关系）；反过来，合脚的制度推动发展，不合脚就拖后腿。',
    left: { title: '改造自然能力 · 生产力', body: '劳动者、劳动资料（{{生产工具}}是标志）、劳动对象；新质生产力以科技创新为主导。', foot: '定位：{{最活跃、最革命的因素}}' },
    arrows: [{ text: '决定性质与变革 →', cls: 'fwd' }, { text: '← 适合则促 / 不适合则阻', cls: 'rev' }],
    right: { title: '协作分配制度 · 生产关系', body: '生产资料所有制（核心）、人们在生产中的地位与分配方式。', foot: '要求：必须{{适应生产力发展状况}}' },
    exampleTitle: '📌 秒懂例子',
    example: '工厂引入自动化产线（生产力跃升）→ 原有流水线分工与计件薪资失效 → 调整协作与激励机制（变革生产关系释放效率）。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「生产关系决定生产力」「分配方式是生产关系核心」；✓ 生产力决定生产关系，{{所有制}}才是生产关系核心。'
  },
  {
    re: /劳动二重性|商品二因素|商品与非商品/,
    kind: 'dialectic',
    tag: '一一对应 · 政经基石',
    title: '商品二因素与劳动二重性',
    essence: '商品同时具备“有用（{{使用价值}}）”和“能换东西（{{价值}}）”两面，分别由同一劳动的具体形式与无差别体脑耗费决定。',
    left: { title: '具体劳动 → 使用价值', body: '木匠锯木刨光等特定形式的劳动，造出满足某种需要的有用性。', foot: '属性：{{自然属性}}（人与自然关系）' },
    arrows: [{ text: '同一劳动的两面', cls: 'fwd' }, { text: '← 对立统一 →', cls: 'rev' }],
    right: { title: '抽象劳动 → 价值', body: '撇开具体形式、无差别的人类体脑力耗费，凝结在商品中用于交换。', foot: '属性：{{社会属性}}（商品特有）' },
    exampleTitle: '📌 秒懂例子（一把木椅）',
    example: '能坐人 = 使用价值（具体劳动创造）；耗费 3 小时劳动、能换 10 斤大米 = 价值（抽象劳动形成）。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「自己做来自己坐的椅子也有价值」；✓ 不用于交换就不是商品，只有使用价值、{{没有价值}}！'
  },
  {
    re: /矛盾的普遍性|具体问题具体分析/,
    kind: 'dialectic',
    tag: '共性与个性 · 唯物辩证法',
    title: '矛盾的普遍性与特殊性',
    essence: '任何事物都存在共性（普遍性）和个性（特殊性），共性就藏在个性之中；抓个性才能做到{{具体问题具体分析}}。',
    left: { title: '共性 · 矛盾普遍性', body: '时时有矛盾、事事有矛盾，同类事物共同具有的本质规律。', foot: '存在方式：{{寓于特殊性之中}}' },
    arrows: [{ text: '寓于个性之中 →', cls: 'fwd' }, { text: '← 离不开共性指导', cls: 'rev' }],
    right: { title: '个性 · 矛盾特殊性', body: '不同事物、不同发展阶段、不同侧面各有特点，决定事物区别。', foot: '方法论：{{具体问题具体分析}}' },
    exampleTitle: '📌 秒懂例子（两地节水）',
    example: '两地都缺水（共性）；甲地农业耗水多推滴灌，乙地管网漏损重修管道（按个性分别施策）。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「特殊性寓于普遍性之中」「普遍性包含特殊性」；✓ 刚好说反！是{{普遍性寓于特殊性之中}}！'
  },
  {
    re: /个人理想|社会理想/,
    kind: 'dialectic',
    tag: '双向互推 · 思修核心',
    title: '个人理想与社会理想的辩证关系',
    essence: '个人小目标必须融入国家社会大方向才能实现；同时社会大理想也不是空的，要靠无数个人理想汇聚落地。',
    left: { title: '个人理想', body: '个人对未来职业、生活与自我价值的向往追求。', foot: '方向：{{从属于社会理想}}' },
    arrows: [{ text: '汇聚支撑实现 →', cls: 'fwd' }, { text: '← 指引与决定方向', cls: 'rev' }],
    right: { title: '社会理想', body: '整个社会共同奋斗的理想蓝图（如民族复兴、共同富裕）。', foot: '地位：{{最根本、最重要的理想}}' },
    exampleTitle: '📌 秒懂例子',
    example: '科研青年把“做出顶尖芯片”的个人志向融入国家科技自立自强，既成就事业又推动时代。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「社会理想是个人理想的简单相加」「个人理想决定社会理想」；✓ 社会理想是个人理想的{{凝练与升华}}，并指引个人理想。'
  },
  {
    re: /真理与谬误|绝对真理|相对真理/,
    kind: 'dialectic',
    tag: '双向转化 · 认识论',
    title: '真理与谬误的辩证关系',
    essence: '真理与谬误在确定范围内界限分明，但只要超出适用条件或往前多走一小步，真理就会转化为谬误。',
    left: { title: '真理', body: '标志主观与客观相符合的正确认识，具有客观性、绝对性与相对性。', foot: '核心：{{真理只有一个（客观性）}}' },
    arrows: [{ text: '超出条件范围 →', cls: 'fwd' }, { text: '← 回到条件 / 纠正错误', cls: 'rev' }],
    right: { title: '谬误', body: '同客观事物及其发展规律相违背的认识。', foot: '价值：{{往往是正确认识的先导}}' },
    exampleTitle: '📌 秒懂例子',
    example: '牛顿力学在宏观低速下是真理，一旦硬套到接近光速的微观粒子，超出边界就变成谬误。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「真理与谬误没有确定界限」「真理中包含谬误」；✓ 真理中不包含谬误，二者在确定范围内{{界限分明}}。'
  },
  {
    re: /经济基础|上层建筑/,
    kind: 'dialectic',
    tag: '双向互推 · 唯物史观',
    title: '经济基础与上层建筑',
    essence: '占统治地位的生产关系总和（经济基础）决定法律政治制度与意识形态（上层建筑）；上层建筑反过来保护并反作用于经济基础。',
    left: { title: '经济基础', body: '由社会一定发展阶段的生产力所决定的、占统治地位的{{生产关系总和}}。', foot: '核心：决定上层建筑的产生与性质' },
    arrows: [{ text: '决定产生与变革 →', cls: 'fwd' }, { text: '← 服务与反作用', cls: 'rev' }],
    right: { title: '上层建筑', body: '意识形态（观念上层建筑）+ 政治法律制度及国家机器（{{政治上层建筑为核心}}）。', foot: '关键：为先进经济基础服务才促发展' },
    exampleTitle: '📌 秒懂例子',
    example: '数字经济新业态兴起（经济基础变化）→ 出台《数据安全法》《个人信息保护法》（调整上层建筑护航发展）。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「上层建筑只要适合经济基础就能推动社会进步」；✓ 还要看它服务的经济基础是否{{先进}}！'
  },
  {
    re: /法治|法律的运行|依法治国/,
    kind: 'chain',
    tag: '流程箭链 · 思修法治',
    title: '法律的运行全过程',
    essence: '法律不是纸面口号，而是从{{定规矩（立法）}}到{{管落实（执法）}}再到{{判纠纷（司法）}}，最终落到全民{{守法}}的完整闭环。',
    steps: [
      { idx: '①', name: '立法', badge: '起始/关键', body: '{{人大及常委会}}按法定程序制定规则，解决“有法可依”。', tone: 'blue' },
      { idx: '②', name: '执法', badge: '最大量', body: '{{行政机关}}在法定权限内主动执行，把纸面规则落到现实。', tone: 'teal' },
      { idx: '③', name: '司法', badge: '最后防线', body: '{{法院/检察院}}依法居中裁决纠纷，维护公平正义。', tone: 'amber' }
    ],
    footer: '↳ ④ 守法：一切组织和个人依法行使权利、履行义务（法律实施和实现的{{基本途径}}）。',
    exampleTitle: '📌 秒懂生活例子',
    example: '全国人大定《道交法》（立法）→ 交警上路查酒驾（执法）→ 醉驾起诉判刑（司法）→ 司机喝酒不开车（守法）。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕ 把「公安/交警」错当司法机关；✓ 公安属于{{行政执法}}，司法仅指法院和检察院！'
  },
  {
    re: /剩余价值/,
    kind: 'chain',
    tag: '拆分推导 · 政经核心',
    title: '剩余价值的产生与拆分',
    essence: '工人在一个劳动日里创造的价值大于自身工资，多出来的被资本家无偿占有的那一段就是{{剩余价值（m）}}。',
    steps: [
      { idx: '①', name: '劳动日（如8h）', badge: '总时长', body: '工人一天的全部活劳动时间，由必要与剩余两部分组成。', tone: 'blue' },
      { idx: '②', name: '必要劳动（4h）', badge: '再生产工资 v', body: '用来再生产劳动力自身价值（工资）的时间，不产生剩余价值。', tone: 'teal' },
      { idx: '③', name: '剩余劳动（4h）', badge: '无偿占有 m', body: '超出工资以外的劳动时间；剩余价值率 {{m′ = m / v}} = 100%。', tone: 'amber' }
    ],
    footer: '↳ 两大生产方法：绝对剩余价值（直接加班延长劳动日） vs 相对剩余价值（提高全社会劳动生产率、缩短必要劳动时间）。',
    exampleTitle: '📌 区分记忆',
    example: '延长工时 = 绝对剩余价值；技术升级让必需品更便宜、缩短必要劳动 = 相对剩余价值。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「机器设备（不变资本 c）也能创造剩余价值」；✓ 只有工人的活劳动（{{可变资本 v}}）才是剩余价值唯一源泉！'
  },
  {
    re: /中国式现代化/,
    kind: 'chain',
    tag: '结构总览 · 新思想核心',
    title: '中国式现代化的五大特征与本质',
    essence: '中国式现代化是{{中国共产党领导}}的社会主义现代化，既有各国现代化的共同特征，更有基于中国国情的五大鲜明特色。',
    steps: [
      { idx: '①', name: '规模与公平', badge: '人口+共富', body: '{{人口规模巨大}}的现代化 + {{全体人民共同富裕}}的现代化。', tone: 'blue' },
      { idx: '②', name: '协调与生态', badge: '双文明+绿色', body: '{{物质文明和精神文明相协调}} + {{人与自然和谐共生}}。', tone: 'teal' },
      { idx: '③', name: '对外道路', badge: '和平发展', body: '走{{和平发展道路}}的现代化，坚决不走殖民掠夺老路。', tone: 'amber' }
    ],
    footer: '↳ 最本质特征与最大优势：坚持{{中国共产党的领导}}（决定中国式现代化的根本性质）。',
    exampleTitle: '📌 答题关键词',
    example: '看到“脱贫攻坚/乡村振兴”联共同富裕；看到“双碳/绿水青山”联人与自然和谐共生。',
    trapTitle: '⚠️ 考场必秒错项',
    trap: '✕「现代化 = 西方化」「共同富裕 = 同步富裕/平均主义」；✓ 共同富裕是{{分阶段促进}}，不是一刀切平均。'
  },
  {
    re: /软件质量|质量管理/,
    kind: 'chain',
    tag: 'PDCA 箭链 · 工程管理',
    title: '质量控制闭环',
    essence: '质量不是最后靠人眼抽查出来的，而是通过{{定标准 → 量化测 → 改根因 → 回归验}}持续闭环保障的。',
    steps: [
      { idx: '①', name: '定义指标', badge: '量化基线', body: '明确可验收标准（如启动耗时 < 2s、缺陷率阈值）。', tone: 'blue' },
      { idx: '②', name: '采集度量', badge: '定位偏差', body: '同条件下重复测量记录偏差，找出根因而非只修表象。', tone: 'teal' },
      { idx: '③', name: '改进回归', badge: '防止复发', body: '修复后重测并做回归验证，确保不引入新问题。', tone: 'amber' }
    ],
    footer: '↳ 核心理念：预防胜于事后补救，把质量内建到流程中。',
    exampleTitle: '📌 实战例子',
    example: '接口超时复盘：定 P99<200ms 指标 → 压测定位慢 SQL → 加索引并补自动化回归用例。',
    trapTitle: '⚠️ 常见误区',
    trap: '✕「测试越多质量就越高」；✓ 测试只能发现缺陷，{{规范设计 + 根因修复}}才能真正提升质量。'
  },
  {
    re: /习近平新时代中国特色社会主义思想|十个明确|十四个坚持|六个必须坚持|两个确立/,
    kind: 'chain',
    tag: '体系结构 · 习思想导论',
    title: '习近平新时代中国特色社会主义思想科学体系',
    essence: '实现马克思主义中国化时代化{{新的飞跃}}，由理论主体、行动方略、历史成就与世界观方法论有机贯通。',
    steps: [
      { idx: '①', name: '十个明确', badge: '理论主体', body: '回答新时代「是什么」，是最为核心关键的四梁八柱。', tone: 'blue' },
      { idx: '②', name: '十四个坚持', badge: '基本方略', body: '回答新时代「怎么办」，是实践层面的行动纲领。', tone: 'teal' },
      { idx: '③', name: '六个必须坚持', badge: '世界观方法论', body: '人民至上、自信自立、守正创新、问题导向、系统观念、胸怀天下。', tone: 'amber' }
    ],
    footer: '↳ 政治保证：深刻领悟「{{两个确立}}」的决定性意义，坚决做到「{{两个维护}}」。',
    exampleTitle: '📌 考场帽子速记',
    example: '当代中国马克思主义、二十一世纪马克思主义、中华文化和中国精神的时代精华。',
    trapTitle: '⚠️ 考场排雷',
    trap: '✕「十个明确与十四个坚持互换」「马克思主义中国化第一个重大理论成果是习思想（应为毛泽东思想）」。'
  },
  {
    re: /马克思主义中国化|两个结合/,
    kind: 'dialectic',
    tag: '根本途径 · 毛中特导论',
    title: '马克思主义中国化时代化与「两个结合」',
    essence: '推进马克思主义中国化时代化的必由之路是「{{两个结合}}」：既扎根中国具体实际，又贯通中华优秀传统文化。',
    left: { title: '第一个结合', body: '把马克思主义基本原理同{{中国具体实际}}相结合。', foot: '1938 年{{六届六中全会}}首次提出中国化命题' },
    arrows: [{ text: '扎根国情 →', cls: 'fwd' }, { text: '← 思想解放', cls: 'rev' }],
    right: { title: '第二个结合', body: '把马克思主义基本原理同{{中华优秀传统文化}}相结合。', foot: '定位：{{又一次的思想解放}}' },
    exampleTitle: '📌 理论谱系',
    example: '毛泽东思想（第一次飞跃）→ 中特理论体系（邓/三/科）→ 习思想（新的飞跃），一脉相承又与时俱进。',
    trapTitle: '⚠️ 考场排雷',
    trap: '✕「第二个结合是同世界文明结合」「毛泽东思想包含在中特理论体系中」；✓ 毛泽东思想是独立的第一大成果。'
  },
  {
    re: /新民主主义革命|毛泽东思想|三大法宝|社会主义改造/,
    kind: 'chain',
    tag: '历史逻辑 · 毛概与史纲',
    title: '新民主主义革命与社会主义改造主线',
    essence: '革命靠{{三大法宝}}夺取政权（核心是{{无产阶级领导权}}），建国后经{{一化三改}}于 1956 年底正式确立社会主义基本制度。',
    steps: [
      { idx: '①', name: '新民革命', badge: '1919–1949', body: '主力军是农民，法宝是{{统一战线、武装斗争、党的建设}}；没收官僚资本、保护民族工商业。', tone: 'blue' },
      { idx: '②', name: '一化三改', badge: '1953–1956', body: '主体是{{社会主义工业化}}，对资本主义工商业创举是{{和平赎买}}。', tone: 'teal' },
      { idx: '③', name: '初步探索', badge: '1956–1957', body: '《论十大关系》开篇，中共八大集中发展生产力，民主法处理{{人民内部矛盾}}。', tone: 'amber' }
    ],
    footer: '↳ 活的灵魂：{{实事求是}}（精髓）、{{群众路线}}、{{独立自主}}。',
    exampleTitle: '📌 易错节点',
    example: '1949 新中国成立进入新民主主义社会；1956 年底三大改造完成才正式确立社会主义基本制度。',
    trapTitle: '⚠️ 考场排雷',
    trap: '✕「土地改革是三大法宝」「对民族工商业无偿没收」；✓ 土地改革是基本内容，工商业改造用{{和平赎买}}。'
  },
  {
    re: /全过程人民民主|全面依法治国|以人民为中心|当代世界经济与政治|人生观|核心价值观|马克思主义基本特征|科学社会主义|近代早期探索|中国特色社会主义理论体系/,
    kind: 'chain',
    tag: '高频帽子 · 政治必背',
    title: '核心限定词与排雷要点速览',
    essence: '政治选择题九成失分源于「帽子张冠李戴」：先锁定主体与唯一限定词，再对照排雷铁律剔除绝对化或错位表述。',
    steps: [
      { idx: '①', name: '定板块', badge: '辨来源', body: '先判归属（马原 / 毛中特 / 习思想 / 史纲 / 思修 / 当代）。', tone: 'blue' },
      { idx: '②', name: '对帽子', badge: '一对一', body: '核对「根本 / 核心 / 首要 / 唯一 / 实质」是否与标准主体精准对应。', tone: 'teal' },
      { idx: '③', name: '排错项', badge: '查绝对', body: '警惕「取代实体」「同步同等富裕」「法律解决一切」「脱离实践」等典型错项。', tone: 'amber' }
    ],
    footer: '↳ 复盘建议：结合下方关联真题与自测题，将易错帽子记入错题本高频回看。',
    exampleTitle: '📌 常见易混对决',
    example: '全过程人民民主=本质属性 vs 人大制度=根本政治制度；为人民服务=道德核心 vs 集体主义=道德原则。',
    trapTitle: '⚠️ 考场排雷',
    trap: '✕ 凭语感选“看着顺眼”的跨板块混拼项；✓ 严格按{{唯一对应帽子}}核对。'
  },
  {
    re: /英一阅读理解|英一完形填空|英一新题型|英一核心语法/,
    kind: 'chain',
    tag: '解题闭环 · 考研英一',
    title: '考研英语一客观题定位与排雷法',
    essence: '阅读遵循「{{题文同序}} + {{同义改写}}」，完形靠「逻辑路标 + 固定搭配」，新题型紧盯「词汇复现 / 代词指代 / 逻辑衔接」。',
    steps: [
      { idx: '①', name: '先题定位', badge: '题文同序', body: '划人名/专名/数字/核心实词回文定位，不盲目逐词通读全文。', tone: 'blue' },
      { idx: '②', name: '看转折句', badge: '抓主干', body: '重点盯 `Yet / However / But` 后的作者核心观点句与同义改写。', tone: 'teal' },
      { idx: '③', name: '八项排雷', badge: '二选一', body: '排除绝对化（only/never）、偷换主语、正反混淆、无中生有比较与就事论事。', tone: 'amber' }
    ],
    footer: '↳ 正向特征：正确项常含 {{may / tend to / partly / likely}} 等委婉留余地词。',
    exampleTitle: '📌 实战例证',
    example: '原文 `unbundles them into tasks` → 正确项改写为 `breaks jobs down into tasks`；原词照抄常设陷阱。',
    trapTitle: '⚠️ 考场排雷',
    trap: '✕ 例证题选复述例子细节的选项；✓ 回看例子前后的{{抽象观点句}}。'
  },
  {
    re: /长难句拆解|英一英译汉|英一小作文写作|英一大作文写作/,
    kind: 'chain',
    tag: '三刀拆句 · 翻译与写作',
    title: '三刀拆句法与英一输出规范',
    essence: '长难句与英译汉先「{{砍插入语 → 括挂件找唯一谓语 → 盯逻辑路标}}」，再拆译成通顺汉语；写作紧扣三段骨架与实词替换。',
    steps: [
      { idx: '①', name: '第一刀', badge: '砍插入语', body: '跳过双逗号 / 双破折号之间的插入补充，先连通主语与谓语。', tone: 'blue' },
      { idx: '②', name: '第二刀', badge: '括挂件', body: '括起介词短语、非谓语（doing/done/to do）与从句，锁定全句唯一主句谓语。', tone: 'teal' },
      { idx: '③', name: '顺译输出', badge: '防病句', body: '先译主干再顺译长定语（拆成短句用「这/它」衔接）；作文严控词数并核对时态单复数。', tone: 'amber' }
    ],
    footer: '↳ 写作字数红线：小作文 {{100–120 词}}，大作文 {{175–205 词}}，切忌死背模板漏换主题词。',
    exampleTitle: '📌 真题拆句示范',
    example: '`Evidence (accumulated over two decades) indicates that ...` → 主干 `Evidence indicates that...`，分词短语作后置定语。',
    trapTitle: '⚠️ 常见失分点',
    trap: '✕ 把第一个非谓语 `doing/done` 误当主句谓语，或把长定语硬塞在名词前译成病句。'
  }
];

function formatHumanitiesCloze(text) {
  const raw = String(text || '');
  return esc(raw).replace(/\{\{([^}]+)\}\}/g, (_, k) =>
    `<b class="hc-cloze" onclick="event.stopPropagation();this.classList.toggle('peeked')">${k}</b>`
  );
}

function toggleHumanitiesCloze(btn) {
  const card = btn?.closest('.hc-card');
  if (!card) return;
  const on = card.classList.toggle('hc-cloze-on');
  if (!on) card.querySelectorAll('.hc-cloze.peeked').forEach(el => el.classList.remove('peeked'));
  btn.classList.toggle('active', on);
  btn.textContent = on ? '👁️ 恢复全文' : '🙈 遮词自测';
}

const AI_CONCEPT_CARDS_KEY = 'dingdeck_ai_concept_cards_v1';
const aiConceptCardCache = new Map();
(function loadAiConceptCards() {
  try {
    const raw = localStorage.getItem(AI_CONCEPT_CARDS_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object') {
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v === 'object') aiConceptCardCache.set(k, v);
      }
    }
  } catch {}
})();

function saveAiConceptCards() {
  try {
    const obj = {};
    for (const [k, v] of aiConceptCardCache.entries()) obj[k] = v;
    localStorage.setItem(AI_CONCEPT_CARDS_KEY, JSON.stringify(obj));
  } catch {}
}

function isConceptCoveredInWall(topicTitle, extraCardsMap) {
  const title = String(topicTitle || '').trim();
  if (!title) return true;
  if (extraCardsMap && extraCardsMap[title]) return true;
  if (aiConceptCardCache.has(title)) return true;
  if (conceptLabs.has(title)) return true;
  if ([...conceptLabs.keys()].some(k => k.length >= 2 && title.includes(k))) return true;
  if (demoAliases.some(([pattern]) => pattern.test(title))) return true;
  if (HUMANITIES_CONCEPT_CARDS.some(c => c.re.test(title))) return true;
  if (typeof state !== 'undefined' && state?.conceptVault?.[title]?.customCard) return true;
  if (typeof state !== 'undefined' && Array.isArray(state?.customDecks)) {
    for (const d of state.customDecks) {
      if (d?.conceptCards && d.conceptCards[title]) return true;
    }
  }
  return false;
}

function humanitiesConceptCard(item) {
  const title = String(item?.title || '').trim();
  // Priority 1: Deck-embedded conceptCard (generated during import via AI or copy-prompt JSON)
  if (item?.customCard && typeof item.customCard === 'object') {
    return { ...item.customCard, _source: 'deck' };
  }
  // Priority 2: Cached on-demand AI conceptCard for this topic
  if (title && aiConceptCardCache.has(title)) {
    return { ...aiConceptCardCache.get(title), _source: 'ai_cache' };
  }
  // Priority 3: Built-in curated humanities concept cards
  const hit = HUMANITIES_CONCEPT_CARDS.find(c => c.re.test(title));
  if (hit) return { ...hit, _source: 'builtin' };

  const q = item?.examples?.[0]?.q;
  const plain = value => String(value || '').replace(/\*+|#+|\$+/g, '').replace(/【[^】]*】/g, ' ').replace(/\s+/g, ' ').trim();
  const clip = (text, max = 90) => {
    const s = String(text || '').trim();
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  };
  if (!q) {
    return {
      kind: 'generic',
      _source: 'fallback',
      topic: title,
      tag: '概念卡片 · 本地兜底',
      title: title || '知识点速览',
      essence: `核心聚焦「{{${title || '本考点'}}}」的定义、适用边界与题干触发关键词，结合下方关联例题反复巩固。`,
      steps: [
        { idx: '①', name: '概念核心', badge: '记本质', body: `先用自己的话复述「{{${title || '本考点'}}}」到底在说什么。`, tone: 'blue' },
        { idx: '②', name: '题干信号', badge: '抓关键词', body: '留意材料中的转折词、主体词与限定条件。', tone: 'teal' },
        { idx: '③', name: '错项排雷', badge: '防偷换', body: '重点防“绝对化表述 / 因果倒置 / 偷换主体”。', tone: 'amber' }
      ]
    };
  }

  const stem = plain(q.stem);
  const explanation = plain(q.explanation);
  const hint = plain(q.hint);
  const years = new Map();
  for (const part of [stem, hint, explanation]) {
    for (const m of part.matchAll(/(?:^|[^\d])((?:18|19|20)\d{2})\s*年/g)) {
      const year = m[1];
      if (years.has(year)) continue;
      const start = Math.max(0, m.index - 10);
      years.set(year, (start ? '…' : '') + part.slice(start, m.index + 52) + (part.length > m.index + 52 ? '…' : ''));
    }
  }
  if (years.size >= 2) {
    const dates = [...years.keys()].sort().slice(0, 6);
    return {
      kind: 'timeline',
      _source: 'fallback',
      topic: title,
      tag: '史实时间轴 · 一屏全览',
      title: title || '关键时间脉络',
      essence: `本考点涉及 ${dates.length} 个关键年份节点（${dates[0]}–${dates[dates.length - 1]}），按先后顺序串联记忆最不易混。`,
      events: dates.map(y => ({ year: y, text: years.get(y) }))
    };
  }

  const options = Object.entries(q.options || {});
  const ansText = options.filter(([id]) => String(q.answer || '').includes(id)).map(([, v]) => plain(v)).join('；');
  const coreSummary = hint || (explanation.split(/[。！？]/).find(s => s.trim().length >= 12) || '') || ansText || stem;
  return {
    kind: 'generic',
    _source: 'fallback',
    topic: title,
    tag: '考点逻辑卡 · 题库提炼',
    title: title || '知识点速览',
    essence: clip(coreSummary, 118),
    steps: [
      { idx: '①', name: '题目情境', badge: '从材料看', body: clip(stem, 64), tone: 'blue' },
      { idx: '②', name: '锁定考点', badge: '核心概念', body: `识别关键考点：{{${title}}}`, tone: 'teal' },
      { idx: '③', name: '结论依据', badge: '拿分要点', body: clip(ansText || plain(q.answer) || explanation, 68), tone: 'amber' }
    ]
  };
}

async function generateAiHumanitiesCard(btn, topicTitle) {
  const title = String(topicTitle || '').trim();
  if (!title) return;
  if (typeof activeModel === 'undefined' || !activeModel) {
    if (typeof showKeyToast === 'function') showKeyToast('请先绑定 AI 模型以按需生成精编概念卡', '');
    if (typeof openAISetup === 'function') openAISetup();
    return;
  }
  const origTxt = btn.textContent;
  btn.disabled = true;
  btn.textContent = '✨ 生成中…';
  try {
    const wallItem = (typeof records !== 'undefined' && Array.isArray(records?.items))
      ? records.items.find(x => x.concept && x.title === title)
      : null;
    const sampleQs = (wallItem?.examples || []).slice(0, 2).map(({ q }) => ({
      stem: String(q.stem || '').slice(0, 180),
      answer: String(q.answer || '').slice(0, 80),
      explanation: String(q.explanation || '').slice(0, 260),
    }));
    const prompt =
      '你是名校考研与各科金牌讲师。请把指定知识点整理为高信息密度的「成就墙精编概念卡」，严格输出单个 JSON 对象（不要多余说明）：' +
      '若为成对辩证/对比/易混概念（如 A与B、原因与结果、区别与联系），用 kind="dialectic"（左右箭型双向互推）：' +
      '{"topic":"知识点名","kind":"dialectic","tag":"辩证互推 · AI 精编","title":"清晰标题","essence":"1-2句大白话讲透本质，考场踩分关键词用{{双花括号}}包裹","left":{"title":"左概念名","body":"核心内涵","foot":"定位：{{关键词}}"},"arrows":[{"text":"决定/推动 →","cls":"fwd"},{"text":"← 反作用/制约","cls":"rev"}],"right":{"title":"右概念名","body":"核心内涵","foot":"定位：{{关键词}}"},"example":"1句接地气生活或真题例子","trap":"✕ 高频错项；✓ {{避坑正解}}"}；' +
      '若为流程/阶段/组成拆分类概念，用 kind="chain"（带箭头方框链）：' +
      '{"topic":"知识点名","kind":"chain","tag":"推导箭链 · AI 精编","title":"清晰标题","essence":"1-2句大白话讲透（关键词用{{双花括号}}包裹）","steps":[{"name":"环节1","badge":"定位","body":"核心作用"},{"name":"环节2","badge":"定位","body":"核心作用"},{"name":"环节3","badge":"定位","body":"核心作用"}],"footer":"↳ 闭环总结","example":"1句秒懂例子","trap":"✕ 高频错项；✓ {{避坑正解}}"}。';
    const res = await personalModel(prompt, { 知识点: title, 关联例题参考: sampleQs }, activeModel, null, null, { thinking: 'high' });
    const norm = typeof normalizeConceptCard === 'function' ? normalizeConceptCard(res, title) : null;
    if (!norm) throw new Error('模型返回格式不完整，请重试');
    norm.topic = title;
    aiConceptCardCache.set(title, norm);
    saveAiConceptCards();
    const cardHost = btn.closest('.hc-card');
    if (cardHost) {
      cardHost.outerHTML = renderHumanitiesCardHtml({ ...norm, _source: 'ai_cache' });
    }
    if (typeof showKeyToast === 'function') showKeyToast(`✨ 已生成「${title}」精编概念卡并永久缓存`, 'ok');
  } catch (e) {
    btn.disabled = false;
    btn.textContent = origTxt;
    if (typeof showKeyToast === 'function') showKeyToast('生成失败：' + (e.message || '请检查网络与 API'), 'no');
  }
}

function renderHumanitiesCardHtml(card) {
  if (!card) return '';
  let diagramHtml = '';
  if (card.kind === 'dialectic') {
    diagramHtml = `
      <div class="hc-dialectic">
        <div class="hc-side blue">
          <div class="hc-side-hd">${esc(card.left.title)}</div>
          <div class="hc-side-body">${formatHumanitiesCloze(card.left.body)}</div>
          ${card.left.foot ? `<div class="hc-side-foot">${formatHumanitiesCloze(card.left.foot)}</div>` : ''}
        </div>
        <div class="hc-arrows" aria-hidden="true">
          ${(card.arrows || []).map(a => `<span class="hc-arrow-pill ${a.cls || 'fwd'}">${esc(a.text)}</span>`).join('')}
        </div>
        <div class="hc-side amber">
          <div class="hc-side-hd">${esc(card.right.title)}</div>
          <div class="hc-side-body">${formatHumanitiesCloze(card.right.body)}</div>
          ${card.right.foot ? `<div class="hc-side-foot">${formatHumanitiesCloze(card.right.foot)}</div>` : ''}
        </div>
      </div>`;
  } else if (card.kind === 'timeline') {
    diagramHtml = `
      <div class="hc-timeline">
        ${(card.events || []).map(ev => `
          <div class="hc-tl-row">
            <span class="hc-tl-year">${esc(ev.year)}</span>
            <span class="hc-tl-txt">${esc(ev.text)}</span>
          </div>`).join('')}
      </div>`;
  } else {
    const steps = card.steps || [];
    diagramHtml = `
      <div class="hc-chain">
        ${steps.map((st, idx) => `
          <div class="hc-step ${st.tone || 'blue'}">
            <div class="hc-step-top">
              <span class="hc-step-name">${esc(st.idx)} ${esc(st.name)}</span>
              ${st.badge ? `<span class="hc-step-badge">${esc(st.badge)}</span>` : ''}
            </div>
            <div class="hc-step-body">${formatHumanitiesCloze(st.body)}</div>
          </div>
          ${idx < steps.length - 1 ? '<div class="hc-chain-arrow" aria-hidden="true">→</div>' : ''}`).join('')}
      </div>
      ${card.footer ? `<div class="hc-chain-foot">${formatHumanitiesCloze(card.footer)}</div>` : ''}`;
  }

  const hasCloze = /\{\{[^}]+\}\}/.test(JSON.stringify(card));
  const canAiUpgrade = card._source === 'fallback' && (card.topic || card.title);
  const safeTopic = esc(card.topic || card.title).replace(/'/g, "\\'");
  const extraGrid = (card.example || card.trap) ? `
    <div class="hc-extra-grid">
      ${card.example ? `<div class="hc-extra-box ex"><div class="hc-extra-hd">${esc(card.exampleTitle || '📌 秒懂例子')}</div><div class="hc-extra-txt">${formatHumanitiesCloze(card.example)}</div></div>` : ''}
      ${card.trap ? `<div class="hc-extra-box trap"><div class="hc-extra-hd">${esc(card.trapTitle || '⚠️ 考场高频坑')}</div><div class="hc-extra-txt">${formatHumanitiesCloze(card.trap)}</div></div>` : ''}
    </div>` : '';

  return `<div class="hc-card">
    <div class="hc-top">
      <div class="hc-top-l">
        <span class="hc-tag">${esc(card.tag || '概念速览')}</span>
        <b class="hc-title">${esc(card.title)}</b>
      </div>
      <div class="hc-top-acts">
        ${canAiUpgrade ? `<button type="button" class="hc-ai-btn" onclick="event.stopPropagation();generateAiHumanitiesCard(this,'${safeTopic}')">✨ AI 生成精编卡</button>` : ''}
        ${hasCloze ? `<button type="button" class="hc-cloze-btn" onclick="event.stopPropagation();toggleHumanitiesCloze(this)">🙈 遮词自测</button>` : ''}
      </div>
    </div>
    <div class="hc-essence">
      <span class="hc-essence-lbl">💡 一句话讲透</span>
      <div class="hc-essence-txt">${formatHumanitiesCloze(card.essence)}</div>
    </div>
    ${diagramHtml}
    ${extraGrid}
  </div>`;
}

function formulaLab(item) {
  // For an imported expression, draw the actual polynomial if the lesson
  // contains one. Only the restricted math grammar in calculus.js is used.
  const q=item.examples?.find(({q})=>lessonPolynomial(q.stem)||lessonPolynomial(q.answer))?.q;
  if(!q)return null;
  const expression=lessonPolynomial(q.stem)||lessonPolynomial(q.answer);
  const f=polynomialCurve(expression);
  if(!f)return null;
  return {title:'y = '+f.name,variable:'横坐标 x',min:-f.x,max:f.x,step:.01,initial:0,full:expression,
    draw(x){
      const p=demoPlot(-f.x,f.x,f.y[0],f.y[1]);
      return diagram(p.base+p.path(f.f)+p.path(u=>f.f(x)+f.d(x)*(u-x),demoOrange,-f.x,f.x,true)+p.dot(x,f.f(x)),
        'y ≈ '+roundDemo(f.f(x))+'　斜率 ≈ '+roundDemo(f.d(x)),'蓝线为教材中的函数，橙色虚线为当前点的切线。');
    }
  };
}

const demoAliases = [
  [/泰勒公式|麦克劳林|Taylor/i,'泰勒展开'], [/洛必达|洛毕达|洛皮塔/,'洛必达法则'],
  [/积分上限|变上限积分/,'变限积分求导'], [/积分换元|换元法/,'换元积分法'],
  [/切线斜率|导数定义|微分系数|瞬时变化率/,'导数'], [/极大值|极小值/,'极值'],
  [/特征向量/,'特征值'], [/矩阵秩|秩为/,'矩阵的秩'], [/正交化/,'施密特正交化公式计算'],
  [/幂级数|等比级数|收敛半径/,'幂级数'], [/期望值|随机变量的期望/,'数学期望'],
  [/贝叶斯|Bayes/i,'贝叶斯公式'], [/标准差|高斯分布/,'正态分布'],
  [/闭环反馈/,'闭环控制'], [/阶跃响应/,'二阶系统'], [/伯德图|波特图/,'频率特性'],
  [/劳斯表|赫尔维茨/,'劳斯判据'], [/奈奎斯特/,'奈奎斯特判据'], [/采样定理/,'香农采样定理'],
  [/离散系统|朱利判据|最少拍|脉冲传递函数/,'映射几何关系及离散系统稳定域。'],
  [/傅里叶级数/,'幂级数']
];

function conceptSpec(item) {
  const title=item.title;
  const spec=conceptLabs.get(title);
  if(spec) {
    const labels={
      '线性方程组':'常数 t','微分方程':'衰减系数 k','拉普拉斯变换':'变换变量 s','幂函数求导':'横距 h'
    };
    return {...spec, variable:labels[title]||spec.variable,
      full:spec===conceptLabs.get('导数')?(title==='绝对值函数'?'absolute':'square'):null};
  }
  const imported=formulaLab(item);
  if(imported)return imported;
  // Longer user-supplied titles can still have an exact STEM subject match.
  const hit=[...conceptLabs.keys()].filter(k=>k.length>=2 && title.includes(k)).sort((a,b)=>b.length-a.length)[0];
  const related=hit || demoAliases.find(([pattern])=>pattern.test(title))?.[1];
  if(related) return {...conceptLabs.get(related),exampleTopic:related};
  // Humanities / conceptual topics: structured essence + directional arrow diagram + example & trap (zero empty circles!)
  return { isHumanitiesCard: true, card: humanitiesConceptCard(item) };
}

const STEM_CONCEPT_GUIDES = [
  [/泰勒|麦克劳林|Taylor/i, {
    essence: '用简单的多项式（切平面、二次抛物面、高阶曲线）在某点附近「贴合」复杂函数，阶数越高贴得越远越准。',
    diagram: '3D 视角展示二元曲面与二阶泰勒抛物面贴合（切平面版可看一维 e^x 多项式逐阶贴合）。',
    key: '常背展开：e^x = 1+x+x²/2+o(x²)，sin x = x−x³/6+o(x³)，ln(1+x) = x−x²/2+o(x²)。'
  }],
  [/洛必达|洛毕达|洛皮塔/, {
    essence: '面对 0/0 或 ∞/∞ 型未定式，直接比分子和分母「各自变化的速度（导数之比）」，往往一步算出极限。',
    diagram: '蓝线是 (e^x−1)/x，橙点逼近 x=0 时，分子分母同趋于 0，求导后比值 e^x/1 稳稳落到 1。',
    key: '用前必查三条件：0/0 或 ∞/∞ 型 + 上下可导 + 导数之比极限存在（或为 ∞）；能先等价无穷小替换就先化简！'
  }],
  [/等价无穷小/, {
    essence: '在 x→0 附近，如果两个无穷小比值极限为 1，就可以把复杂函数直接换成简单幂函数（如 sin x ~ x），大幅降维计算。',
    diagram: '蓝线 sin x 与橙色虚线 x 在原点附近几乎完全重合，两者比值趋于 1。',
    key: '乘除因子可直接替换；加减法里不可盲目替换（会丢掉同阶抵消后的高阶项，此时改用泰勒展开）！'
  }],
  [/极限/, {
    essence: '极限看自变量「从任意方向无限逼近」某点时函数值的趋势；二元极限要求沿所有路径（直线、抛物线）逼近的结果完全一致才存在。',
    diagram: '3D 展示经典二元极限反例 xy/(x²+y²)：沿绿线 y=x 逼近高度为 +1/2，沿红线 y=−x 逼近高度为 −1/2，拖动路径斜率直观看出极限不存在！',
    key: '证二元极限不存在：找两条不同路径（如 y=kx 或 y=x²）算出不同值即可一击秒杀！'
  }],
  [/变限积分/, {
    essence: '把定积分的上限变成变量 x，积分值就是「从起点到 x 扫过的带符号面积」，对它求导正好等于右边界线的瞬时高度 f(x)。',
    diagram: '阴影是随上限 x 不断增大的累积面积，橙色竖线高度就是此刻面积增长速率 f(x)。',
    key: '核心公式：[∫_a^{φ(x)} f(t)dt]\' = f(φ(x))·φ\'(x)，千万别漏乘上限导数 φ\'(x)！'
  }],
  [/定积分/, {
    essence: '把曲边区域或旋转体切成无数极细微元再累加（微元法）：二维求面积、三维绕轴旋转求体积。',
    diagram: '3D 视角拖动微元圆盘位置 x=s，直观看到无数圆盘 π[f(x)]²dx 堆叠出整个旋转抛物面（切平面可看黎曼矩形和）。',
    key: '计算靠牛顿-莱布尼茨公式 F(b)−F(a)；遇对称区间优先用奇偶性（奇零偶倍）与点火公式！'
  }],
  [/切线/, {
    essence: '切线是曲线在某点瞬时前进方向的直线——对空间曲线 r(t)=(x(t),y(t),z(t))，导向量 r\'(t) 即切向量，垂直于它的平面即法平面。',
    diagram: '3D 螺旋线上红箭头是瞬时切向量 T，半透明青色方片是始终与切线垂直的法平面；拖动参数 t 观察切线与法平面随动点飞驰！',
    key: '空间曲线切线方向向量 = (x\'(t₀), y\'(t₀), z\'(t₀))，法平面直接用点法式写出！'
  }],
  [/绝对值函数/, {
    essence: 'y=|x| 在原点虽连续却有「尖角」，左导数 −1 与右导数 +1 不相等，是「连续未必可导」的头号反例。',
    diagram: '拖动横距 h 穿过 0，观察橙色割线斜率从 −1 突然跳变到 +1，无法形成唯一切线。',
    key: '判断分段点/绝对值点可导性，必须老老实实分别算左导数 f\'₋ 和右导数 f\'₊ 看是否相等！'
  }],
  [/导数|割线|幂函数求导/, {
    essence: '一元导数是切线斜率；推广到多元曲面，沿单位方向 u 的变化率是方向导数，变化最陡的方向就是梯度 ∇f。',
    diagram: '3D 视角中蓝色箭头为最陡梯度 ∇f，拖动方向角 θ 旋转橙色切线向量，转到与梯度重合时爬坡最陡（切平面可看割线逼近切线）。',
    key: '方向导数 ∂f/∂l = ∇f · u = |∇f|cosθ，沿梯度方向最大（等于 |∇f|），沿反梯度方向最小！'
  }],
  [/拐点/, {
    essence: '拐点是曲线「凹凸性发生翻转」的分界点（一侧上凸 f″<0，另一侧下凹 f″>0），切线在拐点处会直接「穿透」曲线！',
    diagram: '以经典方程 z = x³ − 3x 为例：红色大圆点就是唯一「拐点 (0,0,0)」，左侧橙线区上凸、右侧青线区下凹；拖动滑块 x=s，看橙色切线在穿过拐点瞬间从曲面上方穿到下方！',
    key: '二阶导 f″(x₀)=0（或不存在）只是候选点，必须检查两侧 f″ 确实「变号」才是真拐点（拐点要写坐标 (x₀, y₀)）！'
  }],
  [/极值/, {
    essence: '极值是局部的「山顶（极大值）」或「谷底（极小值）」；在二元曲面上，一阶偏导全为 0 的驻点还可能是「一方向高、一方向低」的马鞍点（非极值）。',
    diagram: '以整数方程 z = x³ − 3x + y² 为例：绿点 (1,0,−2) 四周都比它高是「真极小值点」，橙点 (−1,0,2) 沿 x 像山顶、沿 y 像谷底，是「马鞍点（非极值）」。',
    key: '二元极值判别：先求驻点 f_x=f_y=0，再算 AC−B²>0 才有极值（A>0 极小，A<0 极大），AC−B²<0 必为马鞍点！'
  }],
  [/渐近线/, {
    essence: '渐近线（或渐近面）是当自变量跑向无穷远或无定义点时，曲线/曲面无限贴近却永不真正碰上的「引导直线/平面」。',
    diagram: '以课本经典方程 z = x + 1/x 为例：蓝面高度是 x + 1/x，绿斜平面高度是 x，两者相差正好是 1/x！左右拖动滑块 x（负数去左下角、正数去右上角），离中间红墙越远 1/x 越小，蓝面死死贴近绿面！',
    key: '求渐近线三步走：先找分母为 0 处查铅直渐近线 → 再求 x→±∞ 查水平 → 无水平再算 k=lim f(x)/x 与 b=lim(f(x)−kx) 得斜渐近线！'
  }],
  [/连续性/, {
    essence: '函数在某点连续，意味着图像在该点「一笔不断、没有跳跃也没有空洞」——左极限 = 右极限 = 该点函数值。',
    diagram: '蓝线在 x=0 处从 0 突然跳到 1，左右极限不相等，属于典型的第一类跳跃间断点。',
    key: '间断点分类：左右极限都存在（相等→可去，不等→跳跃）属第一类；至少一侧不存在（无穷/振荡）属第二类！'
  }],
  [/中值定理/, {
    essence: '拉格朗日中值定理保证：光滑曲线从 A 到 B 的旅途中，至少存在某一瞬间的「瞬时切线斜率」恰好等于全程「平均斜率」。',
    diagram: '绿色虚线是 [0,2] 上的割线（平均斜率 2），把橙点移到 x=1，橙色切线与绿线完全平行！',
    key: '证 f\'(ξ)=0 找罗尔定理；证 f(b)−f(a)=f\'(ξ)(b−a) 用拉格朗日；含双函数比值用柯西中值定理，辅助函数构造是核心！'
  }],
  [/偏导数/, {
    essence: '多元函数每次只允许一个变量动、把其余变量「冻住当常数」求出的导数就是偏导数，几何上即沿坐标平面切开曲面后的截线斜率。',
    diagram: '拖动滑块固定截平面 y=s 切开蓝色曲面，红色截交曲线在动点处的橙色箭头正是偏导数 ∂z/∂x！',
    key: '求 ∂z/∂x 时把 y 死死当常数；多元函数可微必连续且偏导存在，但偏导存在未必连续！'
  }],
  [/二重积分/, {
    essence: '二重积分 ∬_D f(x,y)dxdy 就是底面区域 D 上方的曲顶柱体体积——先沿一个方向切成薄片求截面积，再沿另一方向累加。',
    diagram: '青色底面是积分区域 D，蓝色是曲顶 z=f(x,y)；拖动切片滑块 x=s，直观体会「先对 y 积分得切片面积，再对 x 累加得体积」！',
    key: '第一步必画积分域 D 草图定上下限；遇圆域/环形域 x²+y²≤R² 立刻换极坐标 r dr dθ！'
  }],
  [/二次型/, {
    essence: '二次型 f(x)=xᵀAx 在几何上对应二次曲面；正定二次型在原点外恒为正（碗面朝上），不定二次型则有正有负（马鞍面）。',
    diagram: '标准二次型曲面 z = x² + 2s·xy + y²：拖动交叉项系数 s，亲眼看 |s|<1 时呈「正定碗面」，一旦 |s|>1 瞬间塌陷成「不定马鞍面」！',
    key: '正定判别两大杀器：全部特征值 λᵢ > 0，或顺序主子式 Δ₁, Δ₂, …, Δₙ 全大于 0！'
  }],
  [/分部积分/, {
    essence: '把乘积积分 ∫u dv 转化成 uv − ∫v du，本质是把难积的因子「踢去求导」、好积的因子「拉进微分号 d 后面」。',
    diagram: '积分 ∫₀ᵗ x e^x dx 通过把 e^x 凑进 d(e^x) 一步降掉多项式 x 的次数，拖动上限 t 看面积精准等于 (t−1)eᵗ+1。',
    key: '黄金口诀「反对幂指三」：排在越后面的函数越优先凑进 d 后面（如 x·e^x 凑 e^x，x·ln x 凑 x）！'
  }],
  [/换元积分/, {
    essence: '通过变量代换 u=φ(x) 把复杂嵌套函数「拆壳变简单」，定积分换元时别忘了上下限同步换元。',
    diagram: '积分 ∫₀ᵗ 2x dx 令 u=x²、du=2x dx 后，上限同步变为 t²，面积即 t²。',
    key: '根号 √(a²−x²) 令 x=a sin t；√(a²+x²) 令 x=a tan t；换元必换限，换限不回代！'
  }],
  [/微分方程/, {
    essence: '微分方程刻画「状态量与其自身变化率的关系」；给定不同初值或阻尼参数，解曲线会在相空间中走出收敛螺旋、极限环或发散轨迹。',
    diagram: '3D 相空间轨线随时间轴 z=t 演化：拖动阻尼系数 s，看红色解曲线从等幅圆筒螺旋收敛到中心平衡线（s<0 则发散失控）！',
    key: '一阶线性 y\'+P(x)y=Q(x) 直接套通解公式；二阶常系数先解特征方程 r²+pr+q=0 定齐次通解，再设特解！'
  }],
  [/拉普拉斯/, {
    essence: '拉普拉斯变换 F(s)=∫₀^∞ f(t)e^{-st}dt 把微积分方程变成复频域 s=σ+jω 的代数方程，它在虚轴 σ=0 处的截面正好就是傅里叶频谱！',
    diagram: '3D 展示 s 平面幅值地形 |F(s)|：左半平面立起两座共轭极点尖峰，拖动切面实部 σ=s 到 σ=0，红色截交曲线正是频响幅值 |F(jω)|！',
    key: '牢记微分性质 L[f\'(t)]=sF(s)−f(0⁻) 与终值定理 lim_{t→∞}f(t)=lim_{s→0}sF(s)（前提：sF(s) 极点全在左半平面）！'
  }],
  [/行列式/, {
    essence: 'n 阶行列式 |A| 的几何本质，是矩阵列向量张成的 n 维平行多面体的「有向体积缩放倍数」——体积被压扁成 0 时矩阵奇异不可逆！',
    diagram: '3D 展示三个列向量 v₁, v₂, v₃ 围成的平行六面体；拖动高度滑块 s 降到 0，整个立体拍扁成零体积平面（|A|=0），拖到负值则翻转手性（|A|<0）！',
    key: '行列式为 0 ⇔ 向量线性相关 ⇔ 矩阵不可逆 ⇔ 齐次方程 Ax=0 有非零解；计算善用初等行变换化上三角！'
  }],
  [/矩阵的秩/, {
    essence: '矩阵的秩 r(A) 就是列向量组真正能撑开的「空间维数」——3 个向量如果共面，撑不起三维立体，秩就从 3 坍缩到 2！',
    diagram: 'v₁, v₂ 张成青色平面；拖动第三列向量高度 s 归零，红色向量 v₃ 彻底倒进平面内，空间维度由 3D 塌缩为 2D（r(A): 3 → 2）！',
    key: '核心不等式：r(AB) ≤ min(r(A), r(B))；满秩矩阵乘任意矩阵不改秩；r(A)+n 减 r(A) 决定基础解系维数！'
  }],
  [/线性方程组/, {
    essence: '三元线性方程组的每个方程对应三维空间一张平面：三平面交于一点即唯一解，交于一条直线即无穷解，平行错开即无解。',
    diagram: '3D 展示三张彩色平面 Π₁, Π₂, Π₃ 交汇；拖动第三平面偏移量 s，观察三平面交于唯一红点 vs 退化共线（无穷多解）！',
    key: '非齐次 Ax=b 有解 ⇔ r(A)=r(A,b)；通解 = 齐次基础解系线性组合 + 一个非齐次特解！'
  }],
  [/施密特正交化/, {
    essence: '把一组歪斜的线性无关向量逐个「减去在前面已正交方向上的投影」，硬生生扳直成两两垂直的正交基（再除以长度即单位正交基）。',
    diagram: '3D 演示把歪斜向量 α₂ 减去沿 α₁ 的虚线投影，实时扳直成与 α₁ 严格 90° 垂直的绿色 β₂，并与 β₃ 组成三维正交标架！',
    key: '公式背死：β₁=α₁，β₂=α₂ − [ (α₂,β₁)/(β₁,β₁) ] β₁，最后千万别忘单位化 ηᵢ = βᵢ / ||βᵢ||！'
  }],
  [/正交变换/, {
    essence: '正交矩阵 Q（满足 QᵀQ=E）只做三维空间的「刚体旋转或镜像」，绝不拉伸也不歪斜，专门用来把带交叉项的斜二次曲面「转正对齐坐标轴」。',
    diagram: '拖动旋转角 θ=s，亲眼看到斜椭球和三条两两垂直的坐标轴整体刚性旋转对齐主轴，夹角 90° 与长度始终守恒！',
    key: '实对称矩阵必可用正交矩阵对角化 QᵀAQ=Λ；步骤：求特征值 → 求特征向量 → 同特征值内施密特正交化 → 单位化拼 Q！'
  }],
  [/特征值/, {
    essence: '绝大多数向量被矩阵 A 乘完后方向都会歪掉，唯独「特征向量」在变换下严格保持原方向不动，只按倍数 λ（特征值）伸缩！',
    diagram: '对比橙色普通向量（变换后明显偏转）与蓝/绿/红三条特征向量（严格共线只伸缩 λ 倍）；拖动特征值 λ 观察拉伸倍率！',
    key: '核心方程 Av=λv；黄金速算性质：∑λᵢ = tr(A)（迹），∏λᵢ = |A|（行列式），实对称矩阵不同 λ 的特征向量必正交！'
  }],
  [/两类曲面积分/, {
    essence: '第一类曲面积分对面积元 dS 不分正反面（如求曲面质量）；第二类曲面积分看定向法向量 n（如求流体穿出曲面的净通量），封闭曲面直接用高斯公式转三重积分！',
    diagram: '3D 封闭圆柱曲面 Σ 上醒目标出顶面与侧面的红色外法向量 n；拖动水平截圆高度体会通量叠加与定向符号！',
    key: '见到封闭曲面第二类积分立刻上高斯公式 ∯ P dydz+Q dzdx+R dxdy = ∭ (P_x+Q_y+R_z) dV，开口曲面记得补盖子再减盖子！'
  }],
  [/方差/, {
    essence: '方差 D(X) 衡量随机变量围绕均值左右摆动的「离散胖瘦程度」——数据越分散，距均值平方的平均数越大。',
    diagram: '每条虚线标出样本点到橙色均值的距离；向右拖动最右数据点，方差随之剧烈增大。',
    key: '考场第一计算公式：D(X) = E(X²) − [E(X)]²；线性缩放记住 D(aX+b) = a²D(X)（常数项 b 归零，系数 a 要平方）！'
  }],
  [/数学期望/, {
    essence: '数学期望 E(X) 是概率分布的「物理重心 / 长期加权平均值」，不受单个极端偶然值左右，只由取值与对应概率共同决定。',
    diagram: '三个等概率质量点放在数轴上，拖动最右点观察橙色平衡重心线实时跟移。',
    key: '期望具有万能线性性：E(aX+bY+c) = aE(X)+bE(Y)+c（完全不需要 X、Y 独立！）'
  }],
  [/正态分布/, {
    essence: '正态分布是自然界最常见的钟形对称分布；二元联合正态在三维空间呈一座对称钟形山峰，相关系数 ρ 决定山峰沿对角线倾斜的狭长程度。',
    diagram: '3D 展示二元正态钟形山峰与底部等高概率椭圆；拖动相关系数 ρ=s，直观看到 |ρ| 越大山峰越斜越窄（切平面可看一维 σ 胖瘦变化）。',
    key: '一般正态 N(μ,σ²) 先标准化 Z=(X−μ)/σ 再查表；记住 68%-95%-99.7% 三西格玛直觉，二元正态不相关 ⇔ 独立！'
  }],
  [/概率密度/, {
    essence: '连续型随机变量的密度值 f(x,y) 本身不是概率，密度曲面在某区域 D 上方围出的「体积（一维即面积）」才是事件落入 D 的概率，总体积恒为 1。',
    diagram: '3D 密度山峰下方绿色方框代表区域 [-s,s]²，上方红色框圈出对应的立体柱体——它的体积就是概率 P(|X|≤s,|Y|≤s)！',
    key: '必查两大性质：非负性 f≥0 与归一性 ∫∫ f = 1（常考用来反求待定常数 C）；连续型单点概率恒为 0！'
  }],
  [/条件概率/, {
    essence: '条件概率 P(A|B) 的本质是「已知 B 已经发生后，把整个样本空间缩小成 B」，再看 A 在 B 中占了多大比例。',
    diagram: '条形图把样本缩小到“次品”集合中，直观对比甲机次品在全部次品里的真实占比。',
    key: '定义式 P(A|B) = P(AB)/P(B)；乘法公式 P(AB)=P(B)P(A|B) 是做多步抽样题的利器！'
  }],
  [/全概率/, {
    essence: '把一个复杂结果 B 按「互斥且完备的起因 A₁, A₂, …」拆成若干分支，把每条分支的概率加权相加，即得总概率 P(B)。',
    diagram: '甲机次品贡献 + 乙机次品贡献 = 绿色“全部次品率”；拖动甲机产量占比看总次品率线性变化。',
    key: '全概率公式 P(B) = ∑ P(Aᵢ)P(B|Aᵢ)，画树状图分路求积再相加永不出错！'
  }],
  [/贝叶斯/, {
    essence: '贝叶斯公式专门做「由果溯因」：在已经观测到结果 B（如拿到次品/检测阳性）后，反过来修正各原因 Aᵢ 的后验概率。',
    diagram: '已知拿到次品，用橙条（甲机次品）除以绿条（全部次品）就是它来自甲机的后验概率；拖动甲机产量占比看先验对后验的巨大影响！',
    key: '看到「已知结果求原因 / 查出阳性求真患病」立刻锁定 P(Aᵢ|B) = P(Aᵢ)P(B|Aᵢ) / ∑P(Aⱼ)P(B|Aⱼ)！'
  }],
  [/泊松分布/, {
    essence: '当试验次数 n 很大、单次成功概率 p 很小（稀有事件）时，二项分布 B(n,p) 可精准用参数 λ=np 的泊松分布 P(λ) 近似。',
    diagram: '蓝柱是二项分布 B(n,2/n)，橙柱是泊松分布 P(2)；拉大试验次数 n，看蓝橙柱几乎完全重叠！',
    key: '泊松分布 P(X=k)=λ^k e^{-λ}/k!，独有特色：期望与方差完全相等 E(X) = D(X) = λ！'
  }],
  [/幂级数|级数收敛|无穷等比/, {
    essence: '无穷多个数相加未必无穷大——只要公比 |r|<1 或通项衰减足够快，部分和就会稳定收敛到有限极限；幂级数在收敛半径 R 内绝对收敛。',
    diagram: '点列展示等比级数前 N 项部分和；拖动公比 r 跨过 ±1，看部分和从紧贴虚线收敛瞬间炸开发散！',
    key: '先查通项是否趋于 0（必要条件）；幂级数求收敛域最后务必单独检验左右两个端点！'
  }],
  [/奇偶性/, {
    essence: '偶函数图像关于 y 轴左右对称 f(−x)=f(x)，奇函数关于原点中心对称 f(−x)=−f(x)。',
    diagram: '拖动正整数次幂 n，在奇偶之间切换观察对称位置 ±0.85 的橙点高度：等高为偶，一正一负为奇。',
    key: '对称区间 [−a,a] 定积分速杀技：奇函数直接为 0，偶函数等于 2 倍 [0,a] 积分！'
  }],
  [/超调量/, {
    essence: '超调量 σ% 是系统响应第一次冲过目标稳态值 1 的「最高超出百分比」，直接反映系统的平稳性——阻尼比 ζ 越小，冲得越猛！',
    diagram: '半透明绿面是稳态目标面 z=1；拖动阻尼比 ζ，大红点紧盯「峰值超调最高点」，橙色竖线精准标出超出 z=1 的高度 σ%！',
    key: '二阶系统超调量 σ% = e^{−πζ/√(1−ζ²)}×100%，只取决于阻尼比 ζ，与无阻尼自然频率 ω_n 无关！'
  }],
  [/阻尼比/, {
    essence: '阻尼比 ζ 决定系统的性格与闭环极点在 s 平面的夹角 cosβ = ζ：ζ=0 落虚轴等幅震荡，0<ζ<1 欠阻尼，ζ=1 落负实轴临界无超调。',
    diagram: '3D 展示 s 平面左半极点圆弧与衰减能量面：拖动 ζ=s，看红色共轭极点沿半圆从虚轴滑向负实轴，阻尼角 β 缩小、震荡瞬间消失！',
    key: '工程黄金区常取 ζ ≈ 0.707（最佳二阶系统），兼顾响应快（调节时间短）与超调小（σ% ≈ 4.3%）！'
  }],
  [/二阶系统/, {
    essence: '标准二阶系统由阻尼比 ζ 和自然频率 ω_n 两个参数完全决定，涵盖机械弹簧、RLC 电路与伺服电机等绝大多数核心控制模型。',
    diagram: '3D 全地形同时展示时间 t 与阻尼比 ζ 共同决定的阶跃响应曲面 h(t,ζ)；拖动 ζ 切出红色剖面，对比欠阻尼波浪与过阻尼缓坡！',
    key: '闭环传函 Φ(s) = ω_n² / (s² + 2ζω_n s + ω_n²)；峰值时间 t_p = π/ω_d，调节时间 t_s ≈ 3.5/(ζω_n)（5% 误差带）！'
  }],
  [/传递函数/, {
    essence: '传递函数 G(s)=C(s)/R(s) 是零初始条件下系统固有动力学特性的数学画像——它的极点决定模态与稳定性，零点调制响应幅值。',
    diagram: '3D 展示 s 平面零极点幅值地形：左半平面极点把地形顶成尖峰、零点压成深谷；拖动极点位置看山峰向虚轴逼近！',
    key: '传递函数只与系统本身结构参数有关，与输入信号无关；闭环传函 Φ(s)=G/(1+GH)！'
  }],
  [/稳态误差/, {
    essence: '稳态误差 e_ss 是时间 t→∞ 后输出与期望指令之间的永久残差，取决于系统型别 ν（积分环节个数）和开环增益 K。',
    diagram: '水平橙虚线是目标值 1，拖动增益 K 增大，蓝色闭环稳态输出不断贴近 1，稳态误差 1/(1+K) 持续缩小。',
    key: '终值定理 e_ss = lim_{s→0} s·E(s) 使用前务必先验证系统稳定！记熟 0/I/II 型系统对阶跃/斜坡/加速度输入的误差表！'
  }],
  [/开环控制|闭环控制|负反馈/, {
    essence: '开环控制「只管发指令不回头看结果」，遇扰动无力纠偏；负反馈闭环把输出拉回与输入比较，用偏差自动纠偏、大幅增强抗扰与精度。',
    diagram: '第 2 秒加入外部扰动：橙色开环曲线直接跑偏无法恢复，蓝色负反馈闭环迅速把偏差压回目标附近！',
    key: '闭环「三好两坏」：抗扰好、精度高、对前向参数不敏感；结构复杂成本高、增益过大可能引起不稳定！'
  }],
  [/根轨迹/, {
    essence: '根轨迹描绘开环增益 K 从 0 增到 +∞ 时，闭环特征根在复平面上的全部运动路线——分支一旦越过虚轴进入右半平面，系统立刻失稳！',
    diagram: '3D 立体根轨迹以 z 轴表示增益 K：两条分支从实轴出发汇合分离后向高空爬升，拖动 K=s 看红色闭环极点沿轨迹攀升与底面投影！',
    key: '必背 180° 相角条件 + 实轴区域法则 + 渐近线夹角 (2k+1)π/(n−m) + 分离点求法 + 劳斯表算虚轴交点 K*！'
  }],
  [/劳斯判据/, {
    essence: '不用费力解高次方程求根，只看特征方程系数排出的劳斯表第一列：全为正号 ⇔ 闭环极点全在左半平面（系统严格稳定）。',
    diagram: '拖动常数项 K 观察劳斯表第一列四根柱条符号变化：K<6 全绿稳定，K=6 出现零行临界稳定，K>6 变号两次失稳！',
    key: '第一列符号变化次数 = 右半平面不稳定极点个数；出现全零行用辅助方程求导代换，说明存在关于原点对称的根！'
  }],
  [/奈奎斯特/, {
    essence: '奈奎斯特判据不用求闭环极点，直接看开环频率曲线 G(jω)H(jω) 绕致命临界点 (−1,j0) 的圈数，就能瞬间判定闭环是否稳定！',
    diagram: '3D 空间在 (−1,0) 处立起一根红色临界柱；拖动增益 K=s 放大蓝色频响曲线，亲眼看到曲线套住红柱的那一刻闭环失稳！',
    key: '判稳公式 Z = P − 2N = 0 才闭环稳定（P 为开环右半极点数，N 为逆时针包围 (−1,j0) 圈数）；稳定裕度要求 γ>0、h>1！'
  }],
  [/频率特性|伯德|Bode/i, {
    essence: '给线性系统输入角频率为 ω 的正弦波，稳态输出仍是同频正弦波，只是幅值放大 |G(jω)| 倍、相位滞后 ∠G(jω)。',
    diagram: '3D 把频率 ω 拉作竖轴，呈现优美的复频响应螺旋线：往底面投影即奈奎斯特极坐标图，拖动 ω=s 同步看幅值衰减与相位滞后！',
    key: '伯德图把乘除变加减：每个惯性环节过转折频率斜率降 −20 dB/dec，积分环节起步就是 −20 dB/dec！'
  }],
  [/香农采样|采样定理/, {
    essence: '把连续模拟信号离散采样时，采样频率必须严格大于信号最高频率的 2 倍（f_s > 2f_max），否则高频会「伪装成低频」产生频谱混叠失真！',
    diagram: '蓝线是 1Hz 连续正弦波，橙点是采样点；把采样率拖到 2Hz 以下，橙色虚线连出了一条完全错误的假慢波（混叠）！',
    key: '香农采样定理：ω_s ≥ 2ω_max（工程常取 5~10 倍）；还原连续信号需配零阶保持器与低通滤波器！'
  }],
  [/映射几何|离散系统|朱利判据|最少拍|脉冲传递函数/, {
    essence: '脉冲映射 z = e^{sT} 把连续 s 平面左半稳定域卷进离散 z 平面的单位圆 |z|<1 内部；离散控制常通过朱利判据判稳、并按最少拍或无波纹条件设计数字控制器 D(z)。',
    diagram: '3D 绿色半透明单位圆柱 |z|=1 代表离散稳定边界；拖动连续极点实部 σ=s 跨过 0，可直接看到红点从圆柱内穿出圆柱壁进入不稳定区。',
    key: '离散判稳看闭环极点是否全在单位圆 |z|<1 内；求闭环脉冲传函务必先看采样开关位置，区分 G(z)H(z) 与 GH(z)。'
  }],
  [/描述函数/, {
    essence: '面对非线性环节，把正弦输入产生的非正弦输出只保留基波，等效成随振幅 A 变化的增益 N(A)，用 −1/N(A) 与 G(jω) 交点判自激振荡！',
    diagram: '蓝色正弦波经饱和环节削平波峰成橙色波形；增大幅值 A，削顶越严重、等效基波增益越小。',
    key: '四大前提：奇对称静态非线性 + 线性部分充分低通滤波 + 无外输入 + 谐波平衡求交点（由内穿出为稳定自振）！'
  }],
  [/对偶原理/, {
    essence: '把状态空间系统 (A,B,C) 转置为对偶系统 (Aᵀ,Cᵀ,Bᵀ)，原系统的能控性与对偶系统的能观性完全等价，观测器设计可直接借用极点配置算法！',
    diagram: '切换系统方向，直观对比矩阵转置与输入 B、输出 C 的完美镜像互换。',
    key: 'Σ₁ 能控 ⇔ Σ₂ 能观；Σ₁ 能观 ⇔ Σ₂ 能控，且两系统特征多项式与特征值完全一致！'
  }],
  [/信号流图|梅森|自回路/, {
    essence: '信号流图是方框图的精简网络版，梅森增益公式不用反复化简框图就能「一步写出」从输入到输出的总传递函数。',
    diagram: '对比两个反馈回路接触与否对特征式 Δ 的影响；自回路则直接把当前节点信号乘 L 反馈回自身。',
    key: '梅森公式 G = (∑ P_k Δ_k) / Δ，其中 Δ = 1 − ∑Lᵢ + ∑LᵢLⱼ(两两不接触) − …，漏数自回路或漏看公共节点是头号扣分坑！'
  }],
  [/向量代数|空间解析几何/, {
    essence: '点积衡量两向量共线投影与夹角（a·b = |a||b|cosθ），叉积生成垂直于两向量平面的法向量，其模长等于两向量张成的平行四边形面积。',
    diagram: '拖动夹角 θ 旋转橙色向量 b，观察底边投影（点积）与浅蓝平行四边形面积（叉积模长）如何此消彼长。',
    key: '垂直判定用点积为 0，平行判定用叉积为零向量；空间平面抓住法向量 n，空间直线抓住方向向量 s。'
  }],
  [/三重积分|曲面积分/, {
    essence: '三重积分把空间区域 Ω 的密度按体积微元 dV 累加；面对球体、圆锥或圆柱对称区域，换用柱面坐标或球面坐标能显著化简上下限。',
    diagram: '半圆剖面展示球坐标系径向 r 与极角 φ 的分层扫描，拖动半径 R 可见球体积随 R³ 迅速增长。',
    key: '柱面坐标微元 dV = r dr dθ dz；球面坐标微元 dV = r² sinφ dr dφ dθ，切记核对 φ∈[0,π] 范围。'
  }],
  [/曲线积分|格林公式/, {
    essence: '格林公式把平面闭曲线 L 上的第二类曲线积分转化为内部区域 D 的二重积分，连通了边界环量与内部旋度的关系。',
    diagram: '圆环路径上若旋度 ∂Q/∂x − ∂P/∂y 为常数，则闭曲线环量与所围面积 πR² 成正比，拖大半径 R 可见面积与环量同步扩大。',
    key: '用格林公式前先检查区域内一阶偏导是否连续（有奇点要挖洞补小圆）；方向按正向（区域在左侧）取正号。'
  }],
  [/向量空间/, {
    essence: '向量的坐标依赖于所选基底；从自然基切换到新基时，同一几何向量保持不动，但它的坐标按过渡矩阵的逆做相应变换。',
    diagram: '拖动基向量夹角改变新基底方向，观察固定橙点在同一平面上的基坐标 (c₁, c₂) 如何随之重算。',
    key: '记清基变换公式 (β₁,…,βₙ) = (α₁,…,αₙ)C，坐标变换反向：Y = C⁻¹X。'
  }],
  [/大数定律|中心极限定理/, {
    essence: '大数定律说明样本均值随样本量 n 增大依概率收敛到总体期望；中心极限定理进一步指出，标准化后的样本和近似服从标准正态分布。',
    diagram: '增大独立均匀变量求和个数 n，橙色精确分布曲线逐步收拢并贴合蓝色标准正态密度曲线。',
    key: '独立同分布且方差有限时，(∑Xᵢ − nμ) / (√n·σ) 近似服从 N(0,1)，常用于估计大样本概率。'
  }],
  [/抽样分布|参数估计|假设检验/, {
    essence: '样本统计量自身也是随机变量：正态总体下方差未知时构造 t 统计量，方差齐性与比例检验依托 χ² 与 F 分布，进而给出置信区间与拒绝域。',
    diagram: '增大自由度 n，橙色 t(n) 分布厚尾逐渐收窄并向蓝色标准正态 N(0,1) 靠拢。',
    key: '总体方差已知用 Z 检验，未知用 t 检验；双侧检验拒绝域分摊为 α/2，第一类错误 α 即弃真概率。'
  }],
  [/串联校正/, {
    essence: '串联超前校正通过在穿越频率附近提供正相角裕度来加快响应、减小超调；滞后校正利用高频衰减压低穿越频率以换取稳态精度与裕度。',
    diagram: '拖动分度系数 a 增大，橙色最大超前相角曲线 φₘ = arcsin((a−1)/(a+1)) 抬升，对应最大超前角频率位于两转折频率的几何中点。',
    key: '超前网络 ωₘ = 1/(T√a)，最大超前角受分度系数 a 限制（通常取 a ≤ 15~20，以免过度放大高频噪声）。'
  }],
  [/相平面法/, {
    essence: '相平面法以位置 x 为横轴、速度 ẋ 为纵轴描绘非线性或二阶系统轨线，无需解析求时间解就能直接看清平衡点稳定性与极限环。',
    diagram: '拖动阻尼比 ζ 跨过 0：ζ>0 时相轨线顺时针旋入原点（稳定焦点），ζ=0 呈闭合椭圆（中心点），ζ<0 向外发散（不稳定焦点）。',
    key: '上半相平面 (ẋ>0) 轨线恒向右行，下半相平面 (ẋ<0) 恒向左行；奇点分类由雅可比特征根实虚部决定。'
  }],
  [/状态空间/, {
    essence: '状态空间用一阶向量微分方程 ẋ = Ax + Bu、y = Cx + Du 完整刻画系统内部状态，可通过状态反馈 u = v − Kx 任意配置全部闭环极点（前提是完全能控）。',
    diagram: '增大速度反馈增益 k₂，蓝色闭环共轭极点整体向左半平面移动，阻尼增强、振荡收敛加快。',
    key: '能控性看 [B AB … Aⁿ⁻¹B] 满秩，能观性看 [C; CA; …; CAⁿ⁻¹] 满秩；分离定理允许反馈阵 K 与观测器阵 L 独立设计。'
  }],
  [/傅里叶级数/, {
    essence: '周期函数可拆解为直流分量与各次谐波正余弦之和；奇函数仅含正弦项，偶函数仅含余弦项，在间断点处级数收敛到左右极限的平均值。',
    diagram: '类似级数部分和逐项逼近，在满足狄利克雷条件的连续点处收敛于 f(x)，跳跃间断点收敛于 [f(x⁻)+f(x⁺)]/2。',
    key: '先利用奇偶性减半计算量；遇到非周期函数在 [0, l] 展开，先看清题目要求做奇延拓（正弦级数）还是偶延拓（余弦级数）。'
  }]
];

function resolveStemGuide(item, spec) {
  const title = String(item?.title || spec?.title || '').trim();
  const custom = item?.customCard || (title && typeof aiConceptCardCache !== 'undefined' && aiConceptCardCache.get(title));
  if (custom && custom.essence) {
    return {
      essence: custom.essence.replace(/\{\{([^}]+)\}\}/g, '$1'),
      diagram: custom.diagramGuide || custom.example || '',
      key: custom.formula || custom.trap || ''
    };
  }
  const probe = title + ' ' + String(spec?.title || '') + ' ' + String(spec?.exampleTopic || '');
  const hit = STEM_CONCEPT_GUIDES.find(([re]) => re.test(title))
    || STEM_CONCEPT_GUIDES.find(([re]) => re.test(probe));
  if (hit) return hit[1];
  return {
    essence: `本图将「${title || '该知识点'}」转化为可交互动态模型，拖动下方滑块可实时观察核心量随参数变化的规律。`,
    diagram: '蓝线/主图形表示基础对象，橙色高亮标注当前滑块位置的瞬时状态或切线/关键点。',
    key: '配合下方关联例题一起看，先建立直观几何/物理感觉再记公式，不容易忘。'
  };
}

function renderStemGuideHtml(item, spec) {
  const g = resolveStemGuide(item, spec);
  if (!g) return '';
  return `<div class="stem-guide-card">
    <div class="stem-guide-row"><span class="stem-guide-lbl">💡 一句话初识</span><span>${esc(g.essence)}</span></div>
    ${g.diagram ? `<div class="stem-guide-row"><span class="stem-guide-lbl eye">👀 怎么看图</span><span>${esc(g.diagram)}</span></div>` : ''}
    ${g.key ? `<div class="stem-guide-row"><span class="stem-guide-lbl key">🎯 考场抓手</span><span>${esc(g.key)}</span></div>` : ''}
  </div>`;
}

// 30 distinct, one-to-one tailored 3D STEM concept models using clean textbook integers/fractions & live beginner-friendly readouts!
const STEM_3D_CONCEPT_SPECS = [
  [/^拐点$/, {
    type: '3d',
    title: '拐点 · z = x³ − 3x 凹凸翻转与穿透切线（3D）',
    caption: '课本经典曲线 z = x³ − 3x 的红色大点即唯一「拐点 (0,0,0)」：左侧 x<0 上凸 (f″=6x<0)，右侧 x>0 下凹 (f″=6x>0)。拖滑块让橙色切线滑过拐点，亲眼看它直接穿透曲线！',
    domain: [-2.4, 2.4],
    zScale: 0.36,
    camera: { yaw: 34, pitch: 22 },
    slider: { label: '切点位置 x', min: -1.8, max: 1.8, step: 0.1, initial: 0 },
    readout: s => Math.abs(s) < 0.05
      ? 'x = 0：正好在拐点 (0,0,0)！二阶导 f″=0 且左右变号，橙色切线穿透曲面'
      : `x = ${roundDemo(s,1)}：二阶导 f″ = 6x = ${roundDemo(6*s,1)} ${s < 0 ? '< 0（上凸区，像拱桥）' : '> 0（下凹区，像碗底）'}`,
    objects: [
      { kind: 'surface', expr: 'x^3 - 3*x', xRange: [-2.0, 2.0], yRange: [-1.1, 1.1], color: 'blue', alpha: 0.22, label: '曲面 z = x³ − 3x' },
      { kind: 'curve', xExpr: 't', yExpr: '0', zExpr: 't^3 - 3*t', tRange: [-2.0, 0], color: 'amber', width: 3.2, label: '左侧上凸 (f″<0)' },
      { kind: 'curve', xExpr: 't', yExpr: '0', zExpr: 't^3 - 3*t', tRange: [0, 2.0], color: 'teal', width: 3.2, label: '右侧下凹 (f″>0)' },
      { kind: 'segment', from: ['s-1.0', 0, '(s^3-3*s)-(3*s^2-3)*1.0'], to: ['s+1.0', 0, '(s^3-3*s)+(3*s^2-3)*1.0'], color: 'orange', label: '动态切线(拐点穿透)' },
      { kind: 'point', pos: ['s', 0, 's^3-3*s'], color: 'orange', size: 4.5 },
      { kind: 'point', pos: [0, 0, 0], color: 'red', size: 6.4, label: '拐点 (0,0,0)' }
    ]
  }],
  [/^极值$|极大值|极小值/, {
    type: '3d',
    title: '二元极小值与马鞍点 · z = x³ − 3x + y²（3D）',
    caption: '整数方程 z = x³ − 3x + y²：绿点 (1,0,−2) 四周都比它高是「真极小值」；橙点 (−1,0,2) 沿 x 像山顶、沿 y 像谷底，是「马鞍点（非极值）」！拖滑块移动截面 y 对比。',
    domain: [-2.4, 2.4],
    zScale: 0.34,
    camera: { yaw: 46, pitch: 25 },
    slider: { label: '截平面 y', min: -1.5, max: 1.5, step: 0.1, initial: 0 },
    readout: s => `当前截平面 y = ${roundDemo(s,1)}：绿点 (1,0,−2) 是真谷底，橙点 (−1,0,2) 是马鞍点`,
    objects: [
      { kind: 'surface', expr: 'x^3 - 3*x + y^2', xRange: [-2.0, 2.0], yRange: [-1.6, 1.6], color: 'blue', alpha: 0.24, label: '曲面 z = x³−3x+y²' },
      { kind: 'curve', xExpr: 't', yExpr: 's', zExpr: 't^3 - 3*t + s^2', tRange: [-2.0, 2.0], color: 'red', width: 3.0, label: '截线 y = 常数' },
      { kind: 'point', pos: [1, 0, -2], color: 'green', size: 6.0, label: '真极小值 (1,0,−2)' },
      { kind: 'point', pos: [-1, 0, 2], color: 'orange', size: 6.0, label: '马鞍点 (−1,0,2)' }
    ]
  }],
  [/^偏导数$/, {
    type: '3d',
    title: '偏导数几何意义 · z = 4 − x² − y²（3D）',
    caption: '整数方程 z = 4 − x² − y²：固定 y = 常数用黄平面切开，红截线在 x=1 处的橙色切线斜率恒为 ∂z/∂x = −2x = −2（x 每走 +1，高度掉 2）！',
    domain: [-2.4, 2.4],
    zScale: 0.45,
    camera: { yaw: 36, pitch: 24 },
    slider: { label: '固定截面 y', min: -1.5, max: 1.5, step: 0.1, initial: 0.5 },
    readout: s => `固定 y = ${roundDemo(s,1)}：在 x = 1 处高度 z = ${roundDemo(3 - s*s,2)}，偏导斜率 ∂z/∂x 恒为 −2`,
    objects: [
      { kind: 'surface', expr: '4 - x^2 - y^2', xRange: [-2.0, 2.0], yRange: [-2.0, 2.0], color: 'blue', alpha: 0.24, label: '曲面 z = 4 − x² − y²' },
      { kind: 'polygon', pts: [[-2.0, 's', -0.5], [2.0, 's', -0.5], [2.0, 's', 4.5], [-2.0, 's', 4.5]], color: 'amber', alpha: 0.12, label: '截平面 y = 常数' },
      { kind: 'curve', xExpr: 't', yExpr: 's', zExpr: '4 - t^2 - s^2', tRange: [-2.0, 2.0], color: 'red', width: 3.4, label: '截交线 z = 4−x²−y₀²' },
      { kind: 'vector', from: [1, 's', '3 - s^2'], to: [2, 's', '1 - s^2'], color: 'orange', label: '偏导切线 ∂z/∂x = −2' }
    ]
  }],
  [/^导数$/, {
    type: '3d',
    title: '方向导数与最陡梯度 · z = 5 − x² − y²（3D）',
    caption: '在山峰 z = 5 − x² − y² 的整数点 P(1,1,3) 处，绿色「梯度 ∇f = (−2,−2)」直指山顶爬坡最陡！拖动方向角 θ（0°~360°），转到 225° 朝山顶时坡度最大！',
    domain: [-2.4, 2.4],
    zScale: 0.42,
    camera: { yaw: 42, pitch: 28 },
    slider: { label: '行走方向角 θ (°)', min: 0, max: 360, step: 15, initial: 180 },
    readout: deg => {
      const r = deg * Math.PI / 180;
      const slope = -2 * Math.cos(r) - 2 * Math.sin(r);
      return `方向角 θ = ${deg}°：当前坡度 ∂f/∂l = ${roundDemo(slope,2)}${Math.abs(deg - 225) <= 15 ? '（正对山顶·最陡！）' : ''}`;
    },
    objects: [
      { kind: 'surface', expr: '5 - x^2 - y^2', xRange: [-2.0, 2.0], yRange: [-2.0, 2.0], color: 'blue', alpha: 0.24, label: '山峰 z = 5 − x² − y²' },
      { kind: 'point', pos: [1, 1, 3], color: 'red', size: 5.8, label: '考察点 P(1,1,3)' },
      { kind: 'vector', from: [1, 1, 3], to: [0.2, 0.2, 5.2], color: 'green', label: '梯度 ∇f=(−2,−2) 最陡' },
      { kind: 'vector', from: [1, 1, 3], to: ['1 + cos(s*pi/180)', '1 + sin(s*pi/180)', '3 - 2*cos(s*pi/180) - 2*sin(s*pi/180)'], color: 'orange', label: '当前方向切线' }
    ]
  }],
  [/^切线$/, {
    type: '3d',
    title: '空间曲线切向量与法平面（3D）',
    caption: '标准圆柱螺旋线 (cos t, sin t, t/2)：拖动角度 t，红箭头是实时切向量 (−sin t, cos t, 1/2)，青色半透明方片是始终与切线垂直的法平面！',
    domain: [-2.2, 2.2],
    camera: { yaw: 38, pitch: 24 },
    slider: { label: '螺旋角度 t (°)', min: -180, max: 180, step: 15, initial: 30 },
    readout: deg => `角度 t = ${deg}°：红箭头永远紧贴螺旋线前进，青色法平面与红箭头成 90°`,
    objects: [
      { kind: 'curve', xExpr: 'cos(t)', yExpr: 'sin(t)', zExpr: '0.5*t', tRange: [-3.8, 3.8], color: 'blue', width: 3.2, label: '螺旋线 (cos t, sin t, t/2)' },
      { kind: 'vector', from: ['cos(s*pi/180)', 'sin(s*pi/180)', '0.5*s*pi/180'], to: ['cos(s*pi/180) - sin(s*pi/180)', 'sin(s*pi/180) + cos(s*pi/180)', '0.5*s*pi/180 + 0.5'], color: 'red', label: '切向量 T = r′(t)' },
      { kind: 'polygon', pts: [
        ['cos(s*pi/180)+0.6*cos(s*pi/180)-0.2*sin(s*pi/180)', 'sin(s*pi/180)+0.6*sin(s*pi/180)+0.2*cos(s*pi/180)', '0.5*s*pi/180+0.55'],
        ['cos(s*pi/180)-0.6*cos(s*pi/180)-0.2*sin(s*pi/180)', 'sin(s*pi/180)-0.6*sin(s*pi/180)+0.2*cos(s*pi/180)', '0.5*s*pi/180+0.55'],
        ['cos(s*pi/180)-0.6*cos(s*pi/180)+0.2*sin(s*pi/180)', 'sin(s*pi/180)-0.6*sin(s*pi/180)-0.2*cos(s*pi/180)', '0.5*s*pi/180-0.55'],
        ['cos(s*pi/180)+0.6*cos(s*pi/180)+0.2*sin(s*pi/180)', 'sin(s*pi/180)+0.6*sin(s*pi/180)-0.2*cos(s*pi/180)', '0.5*s*pi/180-0.55']
      ], color: 'teal', alpha: 0.26, label: '正交法平面' },
      { kind: 'point', pos: ['cos(s*pi/180)', 'sin(s*pi/180)', '0.5*s*pi/180'], color: 'orange', size: 5.5, label: '动点 P' }
    ]
  }],
  [/^极限$/, {
    type: '3d',
    title: '二元极限经典反例 · z = xy / (x² + y²)（3D）',
    caption: '考研最经典反例 z = xy/(x²+y²)：沿绿线 y=x 走向原点高度永远是 +1/2，沿红线 y=−x 走向原点高度永远是 −1/2！拖动路径斜率 k，落点不同 → 极限不存在！',
    domain: [-2.4, 2.4],
    zScale: 2.2,
    camera: { yaw: 44, pitch: 26 },
    slider: { label: '逼近路径 y = kx 的斜率 k', min: -2.0, max: 2.0, step: 0.25, initial: 0.5 },
    readout: k => `沿直线 y = ${roundDemo(k,2)}x 走向原点，高度永远是 k/(1+k²) = ${roundDemo(k/(1+k*k),3)}（随 k 乱变 → 极限不存在）`,
    objects: [
      { kind: 'surface', expr: 'x*y/(x^2 + y^2 + 0.04)', xRange: [-1.9, 1.9], yRange: [-1.9, 1.9], color: 'blue', alpha: 0.24, label: 'z = xy / (x² + y²)' },
      { kind: 'curve', xExpr: 't', yExpr: 't', zExpr: 't*t/(2*t*t + 0.02)', tRange: [-1.7, 1.7], color: 'green', width: 2.6, label: '路径 y=x (高 +1/2)' },
      { kind: 'curve', xExpr: 't', yExpr: '-t', zExpr: '-t*t/(2*t*t + 0.02)', tRange: [-1.7, 1.7], color: 'red', width: 2.6, label: '路径 y=-x (高 −1/2)' },
      { kind: 'curve', xExpr: 't/sqrt(1+s^2)', yExpr: 's*t/sqrt(1+s^2)', zExpr: 's/(1+s^2)', tRange: [-1.7, 1.7], color: 'orange', width: 3.4, label: '当前路径 y = kx' },
      { kind: 'point', pos: [0, 0, 's/(1+s^2)'], color: 'orange', size: 6.0, label: '路径落点高度' }
    ]
  }],
  [/^渐近线$/, {
    type: '3d',
    title: '渐近线与渐近平面 · z = x + 1/x（3D）',
    caption: '课本最经典方程 z = x + 1/x：蓝面高 x+1/x，青绿斜平面高 x，两者竖直高差正好就是 1/x！往左（负数去左下分支）或往右（正数去右上分支）拖滑块，离红墙越远高差越趋近 0！',
    domain: [-2.6, 2.6],
    zScale: 0.45,
    camera: { yaw: 34, pitch: 22 },
    slider: { label: '观察位置 x（左负右正）', min: -2.4, max: 2.4, step: 0.1, initial: 1.5 },
    readout: x => Math.abs(x) < 0.35
      ? 'x 靠近 0：分母接近 0，1/x 爆炸冲向 ±∞（红墙 x=0 即铅直渐近线！）'
      : `x = ${roundDemo(x,1)}（${x < 0 ? '左下分支' : '右上分支'}）：蓝面高 ${roundDemo(x + 1/x,2)}，绿面高 ${roundDemo(x,1)}，高差 |1/x| = ${roundDemo(Math.abs(1/x),2)}`,
    objects: [
      { kind: 'surface', expr: 'x + 1/x', xRange: [0.38, 2.5], yRange: [-1.1, 1.1], color: 'blue', alpha: 0.25, label: '右上分支 z = x + 1/x' },
      { kind: 'surface', expr: 'x + 1/x', xRange: [-2.5, -0.38], yRange: [-1.1, 1.1], color: 'blue', alpha: 0.25, label: '左下分支 z = x + 1/x' },
      { kind: 'polygon', pts: [[-2.5, -1.1, -2.5], [2.5, -1.1, 2.5], [2.5, 1.1, 2.5], [-2.5, 1.1, -2.5]], color: 'teal', alpha: 0.18, label: '斜渐近面 z = x' },
      { kind: 'polygon', pts: [[0, -1.1, -4.2], [0, 1.1, -4.2], [0, 1.1, 4.2], [0, -1.1, 4.2]], color: 'red', alpha: 0.12, label: '铅直渐近墙 x = 0' },
      { kind: 'segment', skipNearZero: 0.35, from: ['s', 0, 's'], to: ['s', 0, 's + 1/s'], color: 'orange', label: '距斜平面高差 1/x' },
      { kind: 'point', skipNearZero: 0.35, pos: ['s', 0, 's + 1/s'], color: 'orange', size: 5.8, label: '当前观察点' }
    ]
  }],
  [/泰勒展开|麦克劳林/, {
    type: '3d',
    title: '二元泰勒展开 · cos x·cos y ≈ 1 − (x²+y²)/2（3D）',
    caption: '蓝面是原函数 z = cos(x)·cos(y)；橙面是泰勒逼近：滑块 s=0 为 0 阶水平切平面 z=1，拉到 s=1 展开二阶抛物面 1 − (x²+y²)/2 严丝合缝贴上蓝面！',
    domain: [-2.3, 2.3],
    zScale: 1.4,
    camera: { yaw: 40, pitch: 26 },
    slider: { label: '二阶展开进度 (0=切平面 → 1=二阶)', min: 0, max: 1.0, step: 0.1, initial: 1.0 },
    readout: s => s === 0 ? '0 阶逼近：z = 1（水平切平面，离开原点立刻偏离）' : `橙面 z = 1 − ${roundDemo(s/2,2)}(x² + y²)${s === 1 ? '（精确二阶泰勒展开！）' : ''}`,
    objects: [
      { kind: 'surface', expr: 'cos(x)*cos(y)', xRange: [-1.8, 1.8], yRange: [-1.8, 1.8], color: 'blue', alpha: 0.24, label: '原曲面 cos(x)·cos(y)' },
      { kind: 'surface', expr: '1 - s*0.5*(x^2 + y^2)', xRange: [-1.5, 1.5], yRange: [-1.5, 1.5], color: 'orange', alpha: 0.24, label: '泰勒展开 1−(x²+y²)/2' },
      { kind: 'point', pos: [0, 0, 1], color: 'red', size: 5.8, label: '展开中心 (0,0,1)' }
    ]
  }],
  [/^定积分$/, {
    type: '3d',
    title: '定积分旋转体 · y = √x 绕 x 轴旋转（3D）',
    caption: '经典曲线 y = √x（0 ≤ x ≤ 3）绕 x 轴转 360° 成旋转抛物面；在位置 x 处切下红色微元圆盘，面积正好是 π(√x)² = πx，从 0 积到 3 总体积 = (9/2)π！',
    domain: [-2.2, 3.2],
    camera: { yaw: 34, pitch: 20 },
    slider: { label: '圆盘切片位置 x', min: 0.1, max: 3.0, step: 0.1, initial: 1.5 },
    readout: x => `x = ${roundDemo(x,1)}：半径 r = √x ≈ ${roundDemo(Math.sqrt(x),2)}，圆盘面积 πr² = ${roundDemo(x,1)}π`,
    objects: [
      { kind: 'revolution', axis: 'x', rExpr: 'sqrt(max(0, t))', zRange: [0, 3.0], color: 'blue', alpha: 0.22, label: '旋转体 y=√x 绕x轴' },
      { kind: 'curve', xExpr: 's', yExpr: 'sqrt(max(0, s))*cos(t)', zExpr: 'sqrt(max(0, s))*sin(t)', tRange: [0, 6.2832], color: 'red', width: 3.4, label: '微元圆盘 面积=πx' },
      { kind: 'segment', from: ['s', 0, 0], to: ['s', 'sqrt(max(0, s))', 0], color: 'orange', label: '半径 r = √x' }
    ]
  }],
  [/^二重积分$/, {
    type: '3d',
    title: '二重积分 · z = 3 − (x²+y²)/2 曲顶柱体（3D）',
    caption: '底面是正方形 D = [−1,1]²（面积 4），曲顶是 z = 3 − (x²+y²)/2；拖动切片 x=s，先算红色薄片面积，再从 −1 到 1 累加得总体积 32/3！',
    domain: [-2.2, 2.2],
    zScale: 0.65,
    camera: { yaw: 40, pitch: 25 },
    slider: { label: '切片位置 x', min: -1.0, max: 1.0, step: 0.1, initial: 0.2 },
    readout: x => `切片 x = ${roundDemo(x,1)}：该红片面积 = ∫₋₁¹ (3−x²/2−y²/2)dy = ${roundDemo(6 - x*x - 1/3, 2)}`,
    objects: [
      { kind: 'polygon', pts: [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]], color: 'teal', alpha: 0.24, label: '底面区域 D = [−1,1]²' },
      { kind: 'surface', expr: '3 - 0.5*(x^2 + y^2)', xRange: [-1, 1], yRange: [-1, 1], color: 'blue', alpha: 0.26, label: '曲顶 z = 3−(x²+y²)/2' },
      { kind: 'curve', xExpr: 's', yExpr: 't', zExpr: '3 - 0.5*(s^2 + t^2)', tRange: [-1, 1], color: 'red', width: 3.4, label: '薄片顶边 x = 常数' },
      { kind: 'segment', from: ['s', -1, 0], to: ['s', 1, 0], color: 'orange', label: '薄片底边' }
    ]
  }],
  [/两类曲面积分/, {
    type: '3d',
    title: '定向曲面与高斯公式 · 单位圆柱 x²+y²=1（3D）',
    caption: '封闭圆柱 x²+y²=1（高 z∈[0,2]）：第一类面积积分不分正反面；第二类通量看红色外法向量 n，封闭曲面外侧通量直接用高斯公式转为三重积分！',
    domain: [-2.2, 2.2],
    camera: { yaw: 38, pitch: 22 },
    slider: { label: '水平截圆高度 z', min: 0, max: 2.0, step: 0.1, initial: 1.0 },
    readout: z => `截圆高度 z = ${roundDemo(z,1)}：顶面外法向 (0,0,+1)，侧面外法向 (cos θ, sin θ, 0)`,
    objects: [
      { kind: 'revolution', axis: 'z', rExpr: '1', zRange: [0, 2], caps: true, color: 'blue', alpha: 0.20, label: '封闭圆柱 x²+y²=1' },
      { kind: 'curve', xExpr: 'cos(t)', yExpr: 'sin(t)', zExpr: 's', tRange: [0, 6.2832], color: 'orange', width: 3.0, label: '截圆 z = 常数' },
      { kind: 'vector', from: [0, 0, 2], to: [0, 0, 2.9], color: 'red', label: '顶面外法向 +k' },
      { kind: 'vector', from: [1, 0, 's'], to: [1.9, 0, 's'], color: 'red', label: '侧面外法向 n' }
    ]
  }],
  [/^微分方程$/, {
    type: '3d',
    title: '微分方程解轨线 · x″ + 2sx′ + 4x = 0（3D）',
    caption: '初值 x(0)=1, x′(0)=0 在相空间 (x, x′, t) 中走出三维螺旋解曲线；拖动阻尼 s：s>0 螺旋收敛入中心，s=0 等幅圆筒，s<0 发散失控！',
    domain: [-2.2, 2.2],
    zScale: 0.34,
    axes: ['x', 'x′', 't'],
    camera: { yaw: 40, pitch: 22 },
    slider: { label: '阻尼系数 s', min: -0.2, max: 0.6, step: 0.1, initial: 0.3 },
    readout: s => s > 0 ? `s = ${roundDemo(s,1)} > 0：阻尼耗能，解轨线螺旋收敛到平衡点 0`
      : (s === 0 ? 's = 0：无阻尼简谐振动，形成等幅螺旋圆筒' : `s = ${roundDemo(s,1)} < 0：负阻尼，振幅越来越大发散失控！`),
    objects: [
      { kind: 'segment', from: [0, 0, 0], to: [0, 0, 6.2], color: 'teal', dashed: true, label: '平衡轴 x = 0' },
      { kind: 'curve', xExpr: 'exp(-s*t)*cos(2*t)', yExpr: '-exp(-s*t)*sin(2*t)', zExpr: 't', tRange: [0, 6.2], color: 'red', width: 3.2, label: '解轨线 (x, x′/2, t)' },
      { kind: 'curve', xExpr: 'exp(-s*t)*cos(2*t)', yExpr: '-exp(-s*t)*sin(2*t)', zExpr: '0', tRange: [0, 6.2], color: 'blue', width: 2.0, label: '相平面投影' },
      { kind: 'point', pos: [1, 0, 0], color: 'orange', size: 5.5, label: '初值 (1,0,0)' }
    ]
  }],
  [/^行列式$/, {
    type: '3d',
    title: '行列式几何本质 · 平行六面体体积 = 4s（3D）',
    caption: '底面由 v₁=(2,0,0) 与 v₂=(0,2,0) 围成（底面积=4），第三列 v₃=(1/2, 1/2, s) 高为 s → 行列式 det(A) = 底面积×高 = 4s！s=0 拍扁不可逆，s<0 翻转手性！',
    domain: [-2.6, 2.6],
    camera: { yaw: 38, pitch: 22 },
    slider: { label: '第三列向量高度 s', min: -2.0, max: 2.0, step: 0.5, initial: 1.5 },
    readout: s => `底面积 2×2 = 4，高 s = ${roundDemo(s,1)} ⇒ 行列式 det(A) = ${roundDemo(4*s,1)}${s === 0 ? '（体积为 0，不可逆！）' : s < 0 ? '（负号=翻转手性）' : ''}`,
    objects: [
      { kind: 'polygon', pts: [[0,0,0], [2,0,0], [2,2,0], [0,2,0]], color: 'teal', alpha: 0.24, label: '底面 2×2 (面积=4)' },
      { kind: 'polygon', pts: [[0.5,0.5,'s'], [2.5,0.5,'s'], [2.5,2.5,'s'], [0.5,2.5,'s']], color: 'blue', alpha: 0.24, label: '顶面 (高=s)' },
      { kind: 'polygon', pts: [[0,0,0], [2,0,0], [2.5,0.5,'s'], [0.5,0.5,'s']], color: 'blue', alpha: 0.16 },
      { kind: 'polygon', pts: [[2,0,0], [2,2,0], [2.5,2.5,'s'], [2.5,0.5,'s']], color: 'blue', alpha: 0.18 },
      { kind: 'vector', from: [0,0,0], to: [2,0,0], color: 'blue', label: 'v₁=(2,0,0)' },
      { kind: 'vector', from: [0,0,0], to: [0,2,0], color: 'teal', label: 'v₂=(0,2,0)' },
      { kind: 'vector', from: [0,0,0], to: [0.5,0.5,'s'], color: 'red', label: 'v₃=(1/2,1/2,s)' }
    ]
  }],
  [/^矩阵的秩$/, {
    type: '3d',
    title: '矩阵的秩 · 三向量撑开维度（3D体 → 2D面）',
    caption: 'v₁=(2,0,0) 与 v₂=(0,2,0) 撑起青色 2D 平面；拖动红色 v₃=(1,1,s) 的高度 s：s≠0 时撑满 3D 空间 r(A)=3；当 s=0 时 v₃=(1,1,0)=½v₁+½v₂ 彻底倒进平面，降秩为 2！',
    domain: [-2.5, 2.5],
    camera: { yaw: 42, pitch: 24 },
    slider: { label: 'v₃ 竖直高度 s（0=倒进平面降秩）', min: 0, max: 2.0, step: 0.2, initial: 1.2 },
    readout: s => s === 0 ? 's = 0：v₃ = ½v₁ + ½v₂ 倒进青色平面共面 ⇒ 降秩 r(A) = 2！' : `s = ${roundDemo(s,1)} ≠ 0：三向量不共面，撑满三维空间 ⇒ 满秩 r(A) = 3`,
    objects: [
      { kind: 'polygon', pts: [[-1.5,-1.5,0], [2.2,-1.5,0], [2.2,2.2,0], [-1.5,2.2,0]], color: 'teal', alpha: 0.22, label: 'v₁,v₂ 撑开的 2D 平面' },
      { kind: 'vector', from: [0,0,0], to: [2, 0, 0], color: 'blue', label: 'v₁=(2,0,0)' },
      { kind: 'vector', from: [0,0,0], to: [0, 2, 0], color: 'green', label: 'v₂=(0,2,0)' },
      { kind: 'vector', from: [0,0,0], to: [1, 1, 's'], color: 'red', label: 'v₃=(1,1,s)' },
      { kind: 'segment', from: [1, 1, 0], to: [1, 1, 's'], color: 'orange', dashed: true, label: '出平面高度 s' }
    ]
  }],
  [/^线性方程组$/, {
    type: '3d',
    title: '三元线性方程组 · 空间三平面交汇（3D）',
    caption: '方程组 x+y−2z=0、−x+y−2z=0、y+2z=2s 对应三维三张平面，联立心算唯一解就是红点 (0, s, s/2)！拖动 s 观察三平面同步交汇移动。',
    domain: [-2.4, 2.4],
    camera: { yaw: 40, pitch: 22 },
    slider: { label: '方程右侧参数 s', min: -1.2, max: 1.2, step: 0.2, initial: 0.8 },
    readout: s => `三平面唯一交点（方程组唯一解）= (0, ${roundDemo(s,1)}, ${roundDemo(s/2,2)})`,
    objects: [
      { kind: 'surface', expr: '0.5*(x + y)', xRange: [-1.7, 1.7], yRange: [-1.7, 1.7], color: 'blue', alpha: 0.22, label: 'Π₁: x+y−2z=0' },
      { kind: 'surface', expr: '0.5*(-x + y)', xRange: [-1.7, 1.7], yRange: [-1.7, 1.7], color: 'amber', alpha: 0.22, label: 'Π₂: −x+y−2z=0' },
      { kind: 'surface', expr: 's - 0.5*y', xRange: [-1.7, 1.7], yRange: [-1.7, 1.7], color: 'teal', alpha: 0.22, label: 'Π₃: y+2z=2s' },
      { kind: 'curve', xExpr: '0', yExpr: 't', zExpr: '0.5*t', tRange: [-1.7, 1.7], color: 'purple', width: 2.6, label: 'Π₁∩Π₂ 交线' },
      { kind: 'point', pos: [0, 's', '0.5*s'], color: 'red', size: 6.2, label: '唯一解 (0, s, s/2)' }
    ]
  }],
  [/施密特正交化/, {
    type: '3d',
    title: '施密特正交化 · (1,2,0) 减投影扳直成 (0,2,0)（3D）',
    caption: '纯整数演示：蓝轴 α₁=(2,0,0)，斜向量 α₂=(1,2,0) 在 α₁ 上的投影正好是 (1,0,0)！减掉它立刻扳直成严格 90° 垂直的绿向量 β₂=(0,2,0)！拖滑块看扳直全过程。',
    domain: [-2.4, 2.4],
    camera: { yaw: 38, pitch: 24 },
    slider: { label: '减去投影进度 (0→1)', min: 0, max: 1.0, step: 0.1, initial: 1.0 },
    readout: s => s === 1 ? '完成！β₂ = (1,2,0) − (1,0,0) = (0,2,0)，与 β₁=(2,0,0) 点积为 0（严格 90°）' : `正在减去 ${Math.round(s*100)}% 的水平投影 (1,0,0)…`,
    objects: [
      { kind: 'vector', from: [0,0,0], to: [2, 0, 0], color: 'blue', label: 'β₁ = α₁ = (2,0,0)' },
      { kind: 'vector', from: [0,0,0], to: [1, 2, 0], color: 'amber', dashed: true, label: '原斜向量 α₂=(1,2,0)' },
      { kind: 'segment', from: [1, 2, 0], to: ['1 - s', 2, 0], color: 'red', dashed: true, label: '减去投影 (1,0,0)' },
      { kind: 'vector', from: [0,0,0], to: ['1 - s', 2, 0], color: 'green', label: '正交向量 β₂=(0,2,0)' },
      { kind: 'vector', from: [0,0,0], to: ['0.6*(1-s)', '0.6*(1-s)', 2], color: 'purple', label: '第三正交轴 β₃=(0,0,2)' }
    ]
  }],
  [/^特征值$/, {
    type: '3d',
    title: '特征值与不变方向 · A = diag(2, 1/2, λ)（3D）',
    caption: '矩阵 A 把 x 轴拉长 2 倍、y 轴缩成 1/2、z 轴拉长 λ 倍：普通向量 u=(1,2,0) 变成 (2,1,0) 方向明显歪了；唯独特征向量 v=(0,0,1) 严格共线只拉伸 λ 倍！',
    domain: [-2.6, 2.6],
    camera: { yaw: 38, pitch: 22 },
    slider: { label: '特征值 λ', min: 0.5, max: 2.5, step: 0.25, initial: 2.0 },
    readout: s => `特征向量 v=(0,0,1) → Av=(0,0,${roundDemo(s,2)}) 方向零偏转；普通向量 (1,2,0) → (2,1,0) 已歪斜！`,
    objects: [
      { kind: 'vector', from: [0,0,0], to: [1, 2, 0], color: 'amber', dashed: true, label: '普通向量 u=(1,2,0)' },
      { kind: 'vector', from: [0,0,0], to: [2, 1, 0], color: 'orange', label: 'Au=(2,1,0) 方向歪了!' },
      { kind: 'vector', from: [0,0,0], to: [0, 0, 1], color: 'blue', dashed: true, label: '特征向量 v=(0,0,1)' },
      { kind: 'vector', from: [0,0,0], to: [0, 0, 's'], color: 'red', label: 'Av=λv 共线只伸缩!' },
      { kind: 'vector', from: [0,0,0], to: [2, 0, 0], color: 'green', label: '特征轴 v₁ (λ₁=2)' },
      { kind: 'vector', from: [0,0,0], to: [0, 1, 0], color: 'teal', label: '特征轴 v₂ (λ₂=1/2)' }
    ]
  }],
  [/^正交变换$/, {
    type: '3d',
    title: '正交变换 · 3D 刚体旋转对齐主轴（3D）',
    caption: '半轴长 2 和 1 的标准椭圆随正交矩阵 Q 旋转 θ°：拖动角度滑块（0°~90°），三根正交基始终 90° 垂直且长度绝对不变，只转不拉！',
    domain: [-2.5, 2.5],
    camera: { yaw: 36, pitch: 24 },
    slider: { label: '正交旋转角 θ (°)', min: 0, max: 90, step: 5, initial: 45 },
    readout: deg => `旋转 θ = ${deg}°：Qe₁ ⊥ Qe₂ 夹角恒为 90°，椭圆长短半轴恒为 2 和 1（长度完全守恒）`,
    objects: [
      { kind: 'revolution', axis: 'z', rExpr: '1.5*sqrt(max(0, 1 - t^2))', zRange: [-1, 1], color: 'blue', alpha: 0.14, label: '等距不变椭球' },
      { kind: 'curve', xExpr: '2*cos(t)*cos(s*pi/180) - sin(t)*sin(s*pi/180)', yExpr: '2*cos(t)*sin(s*pi/180) + sin(t)*cos(s*pi/180)', zExpr: '0', tRange: [0, 6.2832], color: 'purple', width: 3.0, label: '旋转椭圆 (半轴 2, 1)' },
      { kind: 'vector', from: [0,0,0], to: ['2*cos(s*pi/180)', '2*sin(s*pi/180)', 0], color: 'red', label: '旋转基 Qe₁' },
      { kind: 'vector', from: [0,0,0], to: ['-1.5*sin(s*pi/180)', '1.5*cos(s*pi/180)', 0], color: 'green', label: '旋转基 Qe₂ (⊥)' },
      { kind: 'vector', from: [0,0,0], to: [0, 0, 1.5], color: 'orange', label: '旋转轴 Qe₃' }
    ]
  }],
  [/^二次型$/, {
    type: '3d',
    title: '二次型正定性 · z = x² + 2s·xy + y²（3D）',
    caption: '标准二次型 z = x² + 2s·xy + y²：当 |s|<1（如 s=0 时 z=x²+y²）呈开口向上「正定大碗」；当 |s|>1 时瞬间塌陷成「不定马鞍面」！拖滑块秒懂正定判别。',
    domain: [-2.4, 2.4],
    zScale: 0.45,
    camera: { yaw: 42, pitch: 24 },
    slider: { label: '交叉项系数 s', min: -1.5, max: 1.5, step: 0.25, initial: 0.5 },
    readout: s => Math.abs(s) < 1
      ? `|s| = ${roundDemo(Math.abs(s),2)} < 1：两特征值均 > 0 ⇒ 开口向上「正定碗面」`
      : (Math.abs(s) === 1 ? '|s| = 1：半正定槽面（有一条零高度谷线）' : `|s| = ${roundDemo(Math.abs(s),2)} > 1：特征值一正一负 ⇒ 塌陷为「不定马鞍面」！`),
    objects: [
      { kind: 'surface', expr: 'x^2 + 2*s*x*y + y^2', xRange: [-1.8, 1.8], yRange: [-1.8, 1.8], color: 'blue', alpha: 0.26, label: 'z = x² + 2s·xy + y²' },
      { kind: 'curve', xExpr: 't', yExpr: 't', zExpr: '(2 + 2*s)*t^2', tRange: [-1.6, 1.6], color: 'green', width: 2.8, label: '主轴 y = x' },
      { kind: 'curve', xExpr: 't', yExpr: '-t', zExpr: '(2 - 2*s)*t^2', tRange: [-1.6, 1.6], color: 'red', width: 2.8, label: '主轴 y = −x' },
      { kind: 'point', pos: [0, 0, 0], color: 'orange', size: 5.4, label: '原点 O(0,0,0)' }
    ]
  }],
  [/^正态分布$/, {
    type: '3d',
    title: '二元标准正态分布 · 相关系数 ρ 山脊（3D）',
    caption: '标准二元正态山峰总体积恒为 1；拖动相关系数 ρ（−0.8 ~ +0.8）：ρ=0 是圆对称钟形山，|ρ| 越接近 1，山峰越斜越窄，底部等高椭圆被拉扁！',
    domain: [-2.6, 2.6],
    zScale: 9.0,
    axes: ['x', 'y', 'f(x,y)'],
    camera: { yaw: 40, pitch: 28 },
    slider: { label: '相关系数 ρ', min: -0.8, max: 0.8, step: 0.1, initial: 0.5 },
    readout: rho => `相关系数 ρ = ${roundDemo(rho,1)}${rho === 0 ? '（独立圆山峰）' : rho > 0 ? '（正相关：沿 y=x 方向拉成斜山脊）' : '（负相关：沿 y=−x 方向拉成斜山脊）'}`,
    objects: [
      { kind: 'surface', expr: '(1/(2*pi*sqrt(1-s^2)))*exp(-(x^2 - 2*s*x*y + y^2)/(2*(1 - s^2)))', xRange: [-2.2, 2.2], yRange: [-2.2, 2.2], color: 'teal', alpha: 0.30, label: '标准二元正态 f(x,y)' },
      { kind: 'curve', xExpr: '1.5*cos(t)', yExpr: '1.5*(s*cos(t) + sqrt(1-s^2)*sin(t))', zExpr: '0.004', tRange: [0, 6.2832], color: 'orange', width: 2.8, label: '等高概率椭圆' }
    ]
  }],
  [/^概率密度$/, {
    type: '3d',
    title: '概率密度曲面 · 区域柱体体积 = 概率 P（3D）',
    caption: '标准正态密度 f(x,y) = (1/2π)e^(−(x²+y²)/2)：山峰高度不是概率，绿色方框 [−s,s]² 上方红色蛋糕块的「体积」才是落在该区域内的概率 P（整座山总体积=1）！',
    domain: [-2.6, 2.6],
    zScale: 12.0,
    axes: ['x', 'y', 'f(x,y)'],
    camera: { yaw: 38, pitch: 26 },
    slider: { label: '绿色区域半径 s', min: 0.5, max: 2.0, step: 0.1, initial: 1.0 },
    readout: s => {
      // 1D erf approx for square [-s,s]^2 probability P(|X|<=s)^2
      const t = 1 / (1 + 0.3275911 * s / Math.SQRT2);
      const erf = 1 - (((((1.061405429*t - 1.453152027)*t) + 1.421413741)*t - 0.284496736)*t + 0.254829592)*t * Math.exp(-s*s/2);
      return `方框 [−${roundDemo(s,1)}, ${roundDemo(s,1)}]² 上方红柱体积 = 概率 P ≈ ${roundDemo(erf*erf*100,1)}%（整座山=100%）`;
    },
    objects: [
      { kind: 'surface', expr: '(1/(2*pi))*exp(-0.5*(x^2 + y^2))', xRange: [-2.2, 2.2], yRange: [-2.2, 2.2], color: 'blue', alpha: 0.22, label: '密度山峰 (总体积=1)' },
      { kind: 'polygon', pts: [['-s','-s',0.002], ['s','-s',0.002], ['s','s',0.002], ['-s','s',0.002]], color: 'green', alpha: 0.28, label: '区域 [−s, s]²' },
      { kind: 'curve', xExpr: 't*s', yExpr: 's', zExpr: '(1/(2*pi))*exp(-0.5*((t*s)^2 + s^2))', tRange: [-1, 1], color: 'red', width: 2.8, label: '红柱顶边 (体积=P)' },
      { kind: 'curve', xExpr: 't*s', yExpr: '-s', zExpr: '(1/(2*pi))*exp(-0.5*((t*s)^2 + s^2))', tRange: [-1, 1], color: 'red', width: 2.8 },
      { kind: 'curve', xExpr: 's', yExpr: 't*s', zExpr: '(1/(2*pi))*exp(-0.5*(s^2 + (t*s)^2))', tRange: [-1, 1], color: 'red', width: 2.8 },
      { kind: 'curve', xExpr: '-s', yExpr: 't*s', zExpr: '(1/(2*pi))*exp(-0.5*(s^2 + (t*s)^2))', tRange: [-1, 1], color: 'red', width: 2.8 },
      { kind: 'segment', from: ['s','s',0], to: ['s','s','(1/(2*pi))*exp(-1*s*s)'], color: 'red', label: '体积 = 概率 P' },
      { kind: 'segment', from: ['-s','-s',0], to: ['-s','-s','(1/(2*pi))*exp(-1*s*s)'], color: 'red' },
      { kind: 'segment', from: ['s','-s',0], to: ['s','-s','(1/(2*pi))*exp(-1*s*s)'], color: 'red' },
      { kind: 'segment', from: ['-s','s',0], to: ['-s','s','(1/(2*pi))*exp(-1*s*s)'], color: 'red' }
    ]
  }],
  [/^超调量$/, {
    type: '3d',
    title: '超调量 σ% · 峰值高度与稳态面 z=1 差值（3D）',
    caption: '标准二阶系统（ω_n=1）：青色水平面是目标稳态值 z=1；拖动阻尼比 ζ，红色大点紧盯首个最高波峰，橙色竖线精准标出高出目标的百分比 σ% = e^(−πζ/√(1−ζ²))！',
    domain: [-2.4, 2.4],
    axes: ['t', 'ζ', 'h(t)'],
    camera: { yaw: 42, pitch: 24 },
    slider: { label: '阻尼比 ζ', min: 0.15, max: 0.9, step: 0.05, initial: 0.25 },
    readout: z => {
      const ov = Math.exp(-Math.PI * z / Math.sqrt(Math.max(0.01, 1 - z * z))) * 100;
      return `阻尼比 ζ = ${roundDemo(z,2)} ⇒ 超调量 σ% = ${roundDemo(ov,1)}%（峰值到达 ${roundDemo(1 + ov/100,2)}）`;
    },
    objects: [
      { kind: 'polygon', pts: [[-2.0,-1.6,1.0], [2.0,-1.6,1.0], [2.0,1.4,1.0], [-2.0,1.4,1.0]], color: 'teal', alpha: 0.16, label: '稳态目标面 z = 1' },
      { kind: 'surface', expr: '1 - exp(-max(0.12,(y+2)/3.2)*max(0,(x+2)*2.5))*cos(max(0,(x+2)*2.5)*sqrt(max(0.05,1-min(0.95,(y+2)/3.2)^2)))', xRange: [-2.0, 2.0], yRange: [-1.6, 1.4], color: 'blue', alpha: 0.22, label: '阶跃曲面 h(t,ζ)' },
      { kind: 'curve', xExpr: 't', yExpr: 's*3.2 - 2', zExpr: '1 - exp(-s*max(0,(t+2)*2.5))*cos(max(0,(t+2)*2.5)*sqrt(max(0.05,1-s^2)))', tRange: [-2.0, 2.0], color: 'purple', width: 2.8, label: '当前 ζ 响应曲线' },
      { kind: 'segment', from: ['-2 + pi/(2.5*sqrt(max(0.05,1-s^2)))', 's*3.2 - 2', 1], to: ['-2 + pi/(2.5*sqrt(max(0.05,1-s^2)))', 's*3.2 - 2', '1 + exp(-pi*s/sqrt(max(0.05,1-s^2)))'], color: 'orange', label: '超调高度 σ%' },
      { kind: 'point', pos: ['-2 + pi/(2.5*sqrt(max(0.05,1-s^2)))', 's*3.2 - 2', '1 + exp(-pi*s/sqrt(max(0.05,1-s^2)))'], color: 'red', size: 6.2, label: '峰值超调点 M_p' }
    ]
  }],
  [/^阻尼比$/, {
    type: '3d',
    title: '阻尼比 ζ · s 平面单位极点半圆弧（3D）',
    caption: 'ω_n = 1 时闭环极点落在左半单位圆 (−ζ, ±√(1−ζ²)) 上，与负实轴夹角满足 cos β = ζ；拖滑块看两红点从虚轴（等幅震荡）滑向负实轴（临界无超调）！',
    domain: [-1.8, 1.8],
    axes: ['σ', 'jω', '衰减率 σ'],
    camera: { yaw: 36, pitch: 26 },
    slider: { label: '阻尼比 ζ', min: 0.05, max: 1.0, step: 0.05, initial: 0.4 },
    readout: z => `ζ = ${roundDemo(z,2)}：极点 = −${roundDemo(z,2)} ± ${roundDemo(Math.sqrt(Math.max(0,1-z*z)),2)}j，阻尼角 β = ${roundDemo(Math.acos(z)*180/Math.PI,1)}°`,
    objects: [
      { kind: 'polygon', pts: [[0,-1.4,-0.1], [0,1.4,-0.1], [0,1.4,1.3], [0,-1.4,1.3]], color: 'red', alpha: 0.11, label: '虚轴稳定边界 σ=0' },
      { kind: 'curve', xExpr: '-cos(t)', yExpr: 'sin(t)', zExpr: '0', tRange: [-1.5708, 1.5708], color: 'teal', width: 3.0, label: '单位极点圆弧 ω_n=1' },
      { kind: 'curve', xExpr: '-cos(t)', yExpr: 'sin(t)', zExpr: 'cos(t)', tRange: [-1.5708, 1.5708], color: 'blue', width: 2.8, label: '衰减速率高度 ζ' },
      { kind: 'segment', from: [0,0,0], to: ['-s', 'sqrt(max(0,1-s^2))', 0], color: 'orange', dashed: true, label: 'cos β = ζ' },
      { kind: 'segment', from: ['-s', 'sqrt(max(0,1-s^2))', 0], to: ['-s', 'sqrt(max(0,1-s^2))', 's'], color: 'red' },
      { kind: 'point', pos: ['-s', 'sqrt(max(0,1-s^2))', 's'], color: 'red', size: 6.0, label: '极点 p₁' },
      { kind: 'point', pos: ['-s', '-sqrt(max(0,1-s^2))', 's'], color: 'red', size: 6.0, label: '共轭极点 p₂' }
    ]
  }],
  [/^二阶系统$/, {
    type: '3d',
    title: '二阶系统 (t, ζ) 阶跃响应全地形（3D）',
    caption: '标准二阶系统（ω_n=1）：横轴时间 t，纵轴阻尼比 ζ，高度阶跃响应 h(t,ζ)；拖动阻尼比切出红线，对比欠阻尼波浪 (ζ<1) 与过阻尼缓坡 (ζ>1)！',
    domain: [-2.5, 2.5],
    axes: ['t', 'ζ', 'h(t)'],
    camera: { yaw: 44, pitch: 26 },
    slider: { label: '阻尼比 ζ', min: 0.15, max: 1.2, step: 0.05, initial: 0.35 },
    readout: z => z < 1 ? `ζ = ${roundDemo(z,2)} < 1：欠阻尼（有超调波浪震荡）` : (z === 1 ? 'ζ = 1：临界阻尼（最快且无超调！）' : `ζ = ${roundDemo(z,2)} > 1：过阻尼（无震荡但爬升偏慢）`),
    objects: [
      { kind: 'surface', expr: '1.2*(1 - exp(-max(0.12,(y+2.2)/3.2)*max(0,(x+2.2)*2.4))*cos(max(0,(x+2.2)*2.4)*sqrt(max(0.05,1-min(0.95,(y+2.2)/3.2)^2))))', xRange: [-2.2, 2.2], yRange: [-1.8, 1.6], color: 'blue', alpha: 0.25, label: '响应地形 h(t,ζ)' },
      { kind: 'curve', xExpr: 't', yExpr: 's*3.2 - 2.2', zExpr: '1.2*(1 - exp(-s*max(0,(t+2.2)*2.4))*cos(max(0,(t+2.2)*2.4)*sqrt(max(0.04,1-min(0.96,s)^2))))', tRange: [-2.2, 2.2], color: 'red', width: 3.4, label: '当前 ζ 阶跃响应' }
    ]
  }],
  [/拉普拉斯/, {
    type: '3d',
    title: '拉普拉斯变换 · F(s) = 1/[(s+1)²+1]（3D）',
    caption: '共轭极点位于纯整数 −1 ± j 处立起两座山峰 |F(s)|；把切面实部 σ 滑到虚轴 σ = 0，切出的红色曲线正是傅里叶频率响应 |F(jω)|！',
    domain: [-2.4, 2.4],
    axes: ['σ', 'jω', '|F(s)|'],
    camera: { yaw: 34, pitch: 26 },
    slider: { label: '切面实部 σ（0 = 虚轴频谱）', min: -1.6, max: 0.8, step: 0.1, initial: 0 },
    readout: s => s === 0 ? 'σ = 0（虚轴）：红线正是傅里叶频谱 |F(jω)|！' : `切面实部 σ = ${roundDemo(s,1)}：靠近 σ = −1 时直接撞上极点双峰`,
    objects: [
      { kind: 'surface', expr: 'min(2.2, 1/sqrt(((x+1)^2 + (y-1)^2 + 0.15)*((x+1)^2 + (y+1)^2 + 0.15)))', xRange: [-2.0, 1.0], yRange: [-2.0, 2.0], color: 'blue', alpha: 0.26, label: '幅值面 |F(s)|' },
      { kind: 'curve', xExpr: 's', yExpr: 't', zExpr: 'min(2.2, 1/sqrt(((s+1)^2 + (t-1)^2 + 0.15)*((s+1)^2 + (t+1)^2 + 0.15)))', tRange: [-2.0, 2.0], color: 'red', width: 3.4, label: '截线 |F(σ+jω)|' },
      { kind: 'point', pos: [-1, 1, 2.1], color: 'orange', size: 5.5, label: '极点 −1+j' },
      { kind: 'point', pos: [-1, -1, 2.1], color: 'orange', size: 5.5, label: '极点 −1−j' }
    ]
  }],
  [/^传递函数$/, {
    type: '3d',
    title: '传递函数 · 零点 z=−1 深谷与极点尖峰（3D）',
    caption: 'G(s) = (s+1)/[(s−σ_p)²+1]：极点把地形顶成红尖峰 (×)，零点 −1 把地形压成蓝深谷 (○)；拖动极点实部 σ_p 逼近虚轴 0，看峰值越来越尖锐！',
    domain: [-2.4, 2.4],
    axes: ['σ', 'jω', '|G(s)|'],
    camera: { yaw: 42, pitch: 26 },
    slider: { label: '极点实部 σ_p', min: -1.6, max: -0.2, step: 0.1, initial: -1.0 },
    readout: s => `极点位于 ${roundDemo(s,1)} + j，零点位于 −1；极点越靠近 0，系统越接近震荡边缘`,
    objects: [
      { kind: 'surface', expr: 'min(2.2, sqrt((x+1)^2 + y^2 + 0.06)/sqrt((x-s)^2 + (y-1)^2 + 0.18))', xRange: [-2.0, 1.0], yRange: [-1.8, 1.8], color: 'teal', alpha: 0.26, label: '零极点幅值地形' },
      { kind: 'point', pos: ['s', 1, 2.1], color: 'red', size: 5.8, label: '极点尖峰 (×)' },
      { kind: 'point', pos: [-1, 0, 0.22], color: 'blue', size: 5.8, label: '零点深谷 (−1)' }
    ]
  }],
  [/^根轨迹$/, {
    type: '3d',
    title: '3D 根轨迹 · s² + 2s + K = 0 随 K 攀升',
    caption: '底面 XY 是 s 平面，竖轴是增益 K：两极点从 0 和 −2 出发，在分离点 (−1,0)（K=1）汇合后沿 σ=−1 向上分叉！拖 K 追踪两闭环极点。',
    domain: [-2.4, 2.4],
    zScale: 0.55,
    axes: ['σ', 'jω', '增益 K'],
    camera: { yaw: 38, pitch: 24 },
    slider: { label: '开环增益 K', min: 0, max: 3.5, step: 0.25, initial: 2.0 },
    readout: k => k < 1 ? `K = ${roundDemo(k,2)} < 1：两实极点 −1 ± ${roundDemo(Math.sqrt(1-k),2)}`
      : (k === 1 ? 'K = 1：重根重合于分离点 (−1, 0)！' : `K = ${roundDemo(k,2)} > 1：共轭复极点 −1 ± ${roundDemo(Math.sqrt(k-1),2)}j`),
    objects: [
      { kind: 'segment', from: [-2, 0, 0], to: [0, 0, 0], color: 'teal', label: '实轴根轨迹 [−2,0]' },
      { kind: 'segment', from: [-1, -1.7, 0], to: [-1, 1.7, 0], color: 'teal', dashed: true, label: '垂直分离线 σ=−1' },
      { kind: 'curve', xExpr: '-1 + sqrt(max(0, 1-t))', yExpr: 'sqrt(max(0, t-1))', zExpr: 't', tRange: [0, 3.5], color: 'blue', width: 3.0, label: '3D 根轨迹支 1' },
      { kind: 'curve', xExpr: '-1 - sqrt(max(0, 1-t))', yExpr: '-sqrt(max(0, t-1))', zExpr: 't', tRange: [0, 3.5], color: 'purple', width: 3.0, label: '3D 根轨迹支 2' },
      { kind: 'point', pos: [-1, 0, 1], color: 'orange', size: 5.5, label: '分离点 (−1,0,K=1)' },
      { kind: 'point', pos: ['-1+sqrt(max(0,1-s))', 'sqrt(max(0,s-1))', 's'], color: 'red', size: 6.0, label: '闭环极点 s₁' },
      { kind: 'point', pos: ['-1-sqrt(max(0,1-s))', '-sqrt(max(0,s-1))', 's'], color: 'red', size: 6.0, label: '闭环极点 s₂' }
    ]
  }],
  [/^频率特性$/, {
    type: '3d',
    title: '频率特性 · G(s) = 1/(s+1)² 三维螺旋线（3D）',
    caption: '标准二阶惯性环节 G(jω) = 1/(1+jω)²：竖轴是角频率 ω，随 ω 增大螺旋线向中心收缩、相位从 0° 滞后到 −180°，底面青色投影正好是奈奎斯特图！',
    domain: [-1.4, 1.4],
    zScale: 0.42,
    axes: ['Re', 'Im', 'ω'],
    camera: { yaw: 40, pitch: 24 },
    slider: { label: '角频率 ω', min: 0, max: 3.0, step: 0.1, initial: 1.0 },
    readout: w => `ω = ${roundDemo(w,1)}：幅值 |G| = 1/(1+ω²) = ${roundDemo(1/(1+w*w),2)}，相位 ∠G = ${roundDemo(-2*Math.atan(w)*180/Math.PI,1)}°`,
    objects: [
      { kind: 'curve', xExpr: '(1 - t^2)/((1+t^2)^2)', yExpr: '-2*t/((1+t^2)^2)', zExpr: 't', tRange: [0, 3.2], color: 'blue', width: 3.2, label: '3D 频响 G(jω)' },
      { kind: 'curve', xExpr: '(1 - t^2)/((1+t^2)^2)', yExpr: '-2*t/((1+t^2)^2)', zExpr: '0', tRange: [0, 3.2], color: 'teal', width: 2.2, label: '底面极坐标投影' },
      { kind: 'segment', from: ['(1-s^2)/((1+s^2)^2)', '-2*s/((1+s^2)^2)', 0], to: ['(1-s^2)/((1+s^2)^2)', '-2*s/((1+s^2)^2)', 's'], color: 'orange', dashed: true },
      { kind: 'point', pos: ['(1-s^2)/((1+s^2)^2)', '-2*s/((1+s^2)^2)', 's'], color: 'red', size: 6.0, label: '当前点 G(jω)' }
    ]
  }],
  [/奈奎斯特/, {
    type: '3d',
    title: '奈奎斯特判据 · K/(s+1)³ 绕行临界柱 (−1,0)（3D）',
    caption: '经典三阶系统 G(s)=K/(s+1)³ 在 ω=√3 处穿负实轴于 (−K/8, 0)！拖动增益 K：K<8 不套红柱稳定，K=8 撞上 (−1,0) 临界，K>8 套住红柱立刻失稳！',
    domain: [-2.4, 2.4],
    zScale: 0.55,
    axes: ['Re', 'Im', 'ω'],
    camera: { yaw: 42, pitch: 28 },
    slider: { label: '开环增益 K（临界 K = 8）', min: 2, max: 14, step: 1, initial: 6 },
    readout: k => `K = ${k}：实轴交点 = (−K/8, 0) = (${roundDemo(-k/8,2)}, 0) ⇒ ${k < 8 ? '在 −1 右侧，不包围红柱 · 稳定 ✓' : (k === 8 ? '正好撞上 (−1,0) · 临界稳定！' : '越过 −1 包围红柱 · 失稳 ✕')}`,
    objects: [
      { kind: 'segment', from: [-1, 0, -0.2], to: [-1, 0, 3.4], color: 'red', label: '临界柱 (−1, j0)' },
      { kind: 'point', pos: [-1, 0, 0], color: 'red', size: 6.0, label: '(−1, j0)' },
      { kind: 'curve', xExpr: 's*(1 - 3*t^2)/((1+t^2)^3)', yExpr: 's*(-3*t + t^3)/((1+t^2)^3)', zExpr: 't', tRange: [0, 3.4], color: 'blue', width: 3.2, label: '3D 开环频响 K/(1+jω)³' },
      { kind: 'curve', xExpr: 's*(1 - 3*t^2)/((1+t^2)^3)', yExpr: 's*(-3*t + t^3)/((1+t^2)^3)', zExpr: '0', tRange: [0, 3.4], color: 'teal', width: 2.4, label: '底面奈氏曲线' },
      { kind: 'point', pos: ['-s/8', 0, 0], color: 'orange', size: 5.8, label: '实轴交点 (−K/8, 0)' }
    ]
  }],
  [/映射几何|离散系统稳定域/, {
    type: '3d',
    title: 's→z 映射与单位圆柱稳定域 · |z| = 1（3D）',
    caption: '取采样周期 T=1，z = e^(sT) 把连续左半平面 (σ<0) 卷进绿色单位圆柱 |z|<1 内！拖动 σ 跨过 0，亲眼看红点从圆柱内穿出圆柱壁（|z|>1 失稳）！',
    domain: [-1.8, 1.8],
    zScale: 0.30,
    axes: ['Re(z)', 'Im(z)', 'ωT'],
    camera: { yaw: 38, pitch: 24 },
    slider: { label: '连续极点实部 σ', min: -1.4, max: 0.6, step: 0.1, initial: -0.5 },
    readout: s => `σ = ${roundDemo(s,1)} ⇒ 模长 |z| = e^σ = ${roundDemo(Math.exp(s),2)} ${s < 0 ? '< 1（圆柱内 · 离散稳定 ✓）' : (s === 0 ? '= 1（恰好落在单位圆壁上）' : '> 1（冲出圆柱壁 · 发散 ✕）')}`,
    objects: [
      { kind: 'revolution', axis: 'z', rExpr: '1', zRange: [0, 6.2832], color: 'teal', alpha: 0.18, label: '稳定域单位圆柱 |z|=1' },
      { kind: 'curve', xExpr: 'exp(s)*cos(t)', yExpr: 'exp(s)*sin(t)', zExpr: 't', tRange: [0, 6.2832], color: 'orange', width: 2.8, label: '映射轨迹 |z| = e^σ' },
      { kind: 'point', pos: ['exp(s)*cos(2)', 'exp(s)*sin(2)', 2], color: 'red', size: 6.2, label: '映射极点 z = e^(sT)' }
    ]
  }]
];

function resolveConcept3DSpec(item, spec2d) {
  const title = String(item?.title || '').trim();
  const hit = STEM_3D_CONCEPT_SPECS.find(([re]) => re.test(title));
  if (!hit) return null;
  const raw3d = hit[1];
  return {
    is3D: true,
    tabLabel: '🧊 3D 空间图',
    title: raw3d.title,
    caption: raw3d.caption,
    spec3d: raw3d,
  };
}

function conceptDemoHtml(item) {
  const spec=conceptSpec(item);
  const examples=item.examples||[];
  const spec3d = (!spec || spec.isHumanitiesCard) ? null : resolveConcept3DSpec(item, spec);
  const bodyHtml = spec?.isHumanitiesCard
    ? renderHumanitiesCardHtml(spec.card)
    : (spec ? `${renderStemGuideHtml(item, spec)}
      <div class="demo-viewport">
        ${spec3d ? '' : `<div class="demo-top"><b>${esc(spec.title)}</b><button type="button" data-play>播放</button></div>
        <svg class="demo-canvas" viewBox="0 0 340 174" role="img" aria-label="${esc(spec.title)}"></svg>
        <div class="demo-slider"><label>${esc(spec.variable)}<output></output>
          <input type="range" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${spec.initial}">
        </label><button type="button" data-reset>复位</button></div>
        <b class="demo-value"></b><p class="demo-note"></p>
        ${spec.full?'<button type="button" data-full>放大操作 · 拖动两点 ↗</button>':''}`}
      </div>` : '');
  return `<section class="concept-demo">
    ${bodyHtml}
    ${examples.length?`<details class="demo-examples" ${!spec?'open':''}>
      <summary>${spec?'关联例题':'知识点连线与例题'}（${examples.length}）</summary>
      <div class="demo-example-body"></div>
    </details>`:''}
  </section>`;
}

function demoExample(box,item,index) {
  const list=item.examples;
  const {q,label}=list[index];
  const tags=questionTopics(q).filter(x=>x!==item.title);
  const links=[item.title,...tags.slice(0,3)];
  const prompt=String(q.stem||'');
  const options=Object.entries(q.options||{}).filter(([k])=>/^[A-Z]$/.test(k));
  const body=box.querySelector('.demo-example-body');
  const figures=[...q.figures_q||[],...q.figures_a||[]].filter(src=>/^(\.\/)?figures\/[\w.-]+$/.test(src));
  body.innerHTML=`<div class="example-pager"><small>${esc(label)} · 第 ${esc(q.qnum)} 题</small>
    ${list.length>1?`<button type="button" data-next>换一题　${index+1}/${list.length}</button>`:''}</div>
    <div class="topic-chain">
      <span>${esc(links[0])}</span><i>↓</i><div>${links.length>1?links.slice(1).map(t=>`<span>${esc(t)}</span>`).join(''):'<span>回忆题目条件</span>'}</div>
    </div>
    <div class="demo-stem">${renderMd(prompt)}</div>
    ${figures.length?`<details class="demo-fig"><summary>查看题库原图（含解析图）</summary>
      <input type="range" aria-label="图片放大倍数" min="1" max="3" value="1" step=".1"><div>
        ${figures.map(src=>`<img loading="lazy" src="${esc(src)}" alt="题库配图">`).join('')}</div></details>`:''}
    <div class="demo-answers">${options.map(([k,v])=>`<button type="button" data-choice="${k}" aria-pressed="false">${k}. ${renderMd(v)}</button>`).join('')}</div>
    <button type="button" data-solve>${options.length?'核对选择':'翻看原解'}</button>
    <small>仅供练习，不计分</small>
    <div class="demo-solution" hidden></div>`;
  const answers=new Set();
  const answerBox=body.querySelector('.demo-solution');
  body.querySelector('[data-next]')?.addEventListener('click', e => {
    e.stopPropagation();
    demoExample(box, item, (index + 1) % list.length);
  });
  for (const btn of body.querySelectorAll('[data-choice]')) btn.onclick = e => {
    e.stopPropagation();
    const key = btn.dataset.choice;
    if (q.qtype !== 'multi') answers.clear();
    if (answers.has(key)) answers.delete(key); else answers.add(key);
    for (const b of body.querySelectorAll('[data-choice]')) b.setAttribute('aria-pressed', String(answers.has(b.dataset.choice)));
    answerBox.hidden = true;
    body.querySelector('[data-solve]').textContent = '核对选择';
  };
  body.querySelector('[data-solve]').onclick = e => {
    e.stopPropagation();
    if (!answerBox.hidden) { answerBox.hidden = true; e.currentTarget.textContent = options.length ? '核对选择' : '翻看原解'; return; }
    const picked = [...answers].sort().join('');
    const verdict = picked ? (picked === q.answer ? '答对了。' : '再想想。') : '';
    answerBox.innerHTML = `<b>${verdict} 参考答案</b>${renderMd(q.answer || '待补充')}${renderMd(q.explanation || '')}`;
    answerBox.hidden = false;
    e.currentTarget.textContent = '收起解析';
    renderKatexIn(answerBox);
  };
  const zoom=body.querySelector('.demo-fig input');
  if(zoom)zoom.oninput=()=>{
    for(const img of body.querySelectorAll('img'))img.style.width=Number(zoom.value)*100+'%';
  };
  renderKatexIn(body);
}

let stopWallDemo=null;
function mountDemoSpec(box, spec, opts = {}) {
  if (!box || !spec) return;
  const svg = box.querySelector('.demo-canvas');
  const slider = box.querySelector('.demo-slider input');
  const play = box.querySelector('[data-play]');
  const resetBtn = box.querySelector('[data-reset]');
  const fullBtn = box.querySelector('[data-full]');
  if (!svg || !slider || !play) return;

  // Stop any previously mounted animation on this box
  if (typeof box.__stopDemo === 'function') box.__stopDemo();

  const labelEl = box.querySelector('.demo-slider label');
  const titleEl = box.querySelector('.demo-top b');
  if (titleEl) titleEl.textContent = spec.title;
  if (labelEl) {
    const out = labelEl.querySelector('output');
    if (labelEl.firstChild && labelEl.firstChild.nodeType === 3) {
      labelEl.firstChild.nodeValue = spec.variable;
    } else if (out) {
      labelEl.insertBefore(document.createTextNode(spec.variable), out);
    }
  }
  slider.min = String(spec.min);
  slider.max = String(spec.max);
  slider.step = String(spec.step);
  slider.value = String(spec.initial);
  if (fullBtn) fullBtn.style.display = spec.full ? '' : 'none';

  const topicLabel = spec.exampleTopic || opts.topicLabel || spec.title;
  let frame = 0, drag = null;
  function paint(x) {
    slider.value = String(x);
    const v = Number(slider.value);
    const result = spec.draw(v, topicLabel);
    svg.innerHTML = result.svg;
    const out = box.querySelector('output');
    const outTxt = spec.formatVal ? spec.formatVal(v) : formatSliderFixed(v, spec.step);
    if (out && out.textContent !== outTxt) out.textContent = outTxt;
    const valEl = box.querySelector('.demo-value');
    if (valEl && valEl.textContent !== result.value) valEl.textContent = result.value;
    const noteEl = box.querySelector('.demo-note');
    if (noteEl && noteEl.textContent !== result.caption) noteEl.textContent = result.caption;
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    play.textContent = '播放';
    if (stopWallDemo === stop) stopWallDemo = null;
  }
  box.__stopDemo = stop;
  function point(e) {
    const bounds = svg.getBoundingClientRect();
    if (!bounds.width) return;
    const x = (e.clientX - bounds.left) * 340 / bounds.width;
    const ratio = Math.max(0, Math.min(1, (x - 31) / 294));
    if (spec.full === 'square') paint(-2 + 3.6 * ratio);
    else if (spec.full === 'absolute') paint(-2 + 4 * ratio);
    else {
      const raw = spec.min + (spec.max - spec.min) * ratio;
      const qVal = spec.min + Math.round((raw - spec.min) / spec.step) * spec.step;
      paint(Math.max(spec.min, Math.min(spec.max, qVal)));
    }
  }
  svg.onpointerdown = e => {
    if (drag !== null || e.button !== 0) return;
    stop(); drag = e.pointerId; svg.setPointerCapture(drag); point(e);
  };
  svg.onpointermove = e => { if (drag === e.pointerId) point(e); };
  svg.onpointerup = svg.onpointercancel = svg.onlostpointercapture = e => { if (e.pointerId === drag) drag = null; };
  slider.oninput = () => { stop(); paint(+slider.value); };
  if (resetBtn) resetBtn.onclick = () => { stop(); paint(spec.initial); };
  if (fullBtn) fullBtn.onclick = () => { if (spec.full) { stop(); openCalculusLab(spec.full); } };
  play.onclick = () => {
    if (frame) { stop(); return; }
    stopWallDemo?.(); stopWallDemo = stop;
    const start = performance.now(), length = spec.max - spec.min, end = spec.max;
    const from = +slider.value === end ? spec.min : +slider.value;
    const sweep = end - from + length;
    let last = -1;
    const totalSteps = Math.max(1, Math.round(length / spec.step));
    // Smooth calm playback (~95ms cadence, 8.2s full sweep, quantized to clean display increments so digits never strobe!)
    const playStep = totalSteps > 80 ? Number((length / 50).toFixed(2)) || spec.step : spec.step;
    function tick(now) {
      const inWall = !!opts.inWall;
      if (!box.isConnected || (inWall && (!opts.wrapper?.classList.contains('expanded') || !document.getElementById('recordsModal')?.classList.contains('open')))) {
        stop(); return;
      }
      const t = Math.max(0, Math.min(1, (now - start) / 8200));
      if (now - last >= 95 || t === 1) {
        const delta = sweep * t;
        const next = delta <= end - from ? from + delta : 2 * end - from - delta;
        const quantized = Math.max(spec.min, Math.min(spec.max, spec.min + Math.round((next - spec.min) / playStep) * playStep));
        if (Math.abs(+slider.value - quantized) >= playStep / 2 || t === 1) paint(quantized);
        last = now;
      }
      if (t < 1) frame = requestAnimationFrame(tick); else stop();
    }
    play.textContent = '暂停'; frame = requestAnimationFrame(tick);
  };
  paint(+slider.value);
}

function activateConceptDemo(wrapper, item) {
  const box = wrapper.querySelector('.concept-demo');
  if (!box) return;
  const examples = box.querySelector('.demo-examples');
  if (examples) {
    const init = () => {
      if (examples.open && !examples.querySelector('.demo-example-body').childElementCount) demoExample(box, item, 0);
    };
    examples.ontoggle = init;
    init();
  }
  const spec = conceptSpec(item);
  if (!spec || spec.isHumanitiesCard) return;
  const viewport = box.querySelector('.demo-viewport') || box;
  const spec3d = resolveConcept3DSpec(item, spec);
  if (!spec3d) {
    mountDemoSpec(viewport, spec, { topicLabel: item.title, inWall: true, wrapper });
    return;
  }
  let mode3d = true;
  const renderViewport = () => {
    if (typeof viewport.__stopDemo === 'function') viewport.__stopDemo();
    if (mode3d) {
      mount3DSpec(viewport, spec3d, {
        inWall: true,
        onToggle2D: () => { mode3d = false; renderViewport(); }
      });
    } else {
      viewport.innerHTML = `<div class="demo-top"><b>${esc(spec.title)}</b><div class="q3d-top-acts"><button type="button" class="q3d-mode-btn" data-toggle3d>🧊 切立体</button><button type="button" data-play>播放</button></div></div>
        <svg class="demo-canvas" viewBox="0 0 340 174" role="img" aria-label="${esc(spec.title)}"></svg>
        <div class="demo-slider"><label>${esc(spec.variable)}<output></output>
          <input type="range" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${spec.initial}">
        </label><button type="button" data-reset>复位</button></div>
        <b class="demo-value"></b><p class="demo-note"></p>
        ${spec.full ? '<button type="button" data-full>放大操作 · 拖动两点 ↗</button>' : ''}`;
      const tBtn = viewport.querySelector('[data-toggle3d]');
      if (tBtn) tBtn.onclick = e => { e.stopPropagation(); mode3d = true; renderViewport(); };
      mountDemoSpec(viewport, spec, { topicLabel: item.title, inWall: true, wrapper });
    }
  };
  renderViewport();
}

/* ==================== QUESTION EXPLANATION VISUALIZER ENGINE ==================== */
/* Safe recursive-descent math expression parser (zero eval / Function) */
function normalizeMathLatex(raw) {
  let s = String(raw || '').trim();
  if (!s || s.length > 140) return '';
  s = s.replace(/\$+/g, '')
    .replace(/\\(?:left|right|displaystyle|textstyle|,|;|!|quad|qquad)/g, '')
    .replace(/\\text\{[^}]*\}/g, '')
    .replace(/\\cdot|\\times|[·×]/g, '*')
    .replace(/[−–—]/g, '-')
    .replace(/＋/g, '+')
    .replace(/（/g, '(').replace(/）/g, ')')
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/⁵/g, '^5');

  // Expand up to 4 nested \frac{A}{B}
  for (let pass = 0; pass < 4 && s.includes('\\frac'); pass++) {
    s = s.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))');
    s = s.replace(/\\frac\s*([a-zA-Z0-9])\s*([a-zA-Z0-9])/g, '(($1)/($2))');
  }
  for (let pass = 0; pass < 3 && s.includes('\\sqrt'); pass++) {
    s = s.replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)');
    s = s.replace(/\\sqrt\s*([a-zA-Z0-9])/g, 'sqrt($1)');
  }
  s = s.replace(/\\(arcsin|arccos|arctan|asin|acos|atan|sinh|cosh|tanh|sin|cos|tan|exp|ln|log|sqrt|abs)\b/gi, '$1')
    .replace(/\\pi\b|π/g, 'pi')
    .replace(/\|([^|]+)\|/g, 'abs($1)')
    .replace(/\{/g, '(').replace(/\}/g, ')')
    .replace(/\s+/g, '');
  return s;
}

function parseSafeMathExpr(raw) {
  const expr = normalizeMathLatex(raw);
  if (!expr || expr.length > 120) return null;
  const FUNCS = new Set(['sin','cos','tan','asin','acos','atan','arcsin','arccos','arctan','sinh','cosh','tanh','exp','ln','log','sqrt','abs']);
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let j = i;
      while (j < expr.length && ((expr[j] >= '0' && expr[j] <= '9') || expr[j] === '.')) j++;
      const num = Number(expr.slice(i, j));
      if (!Number.isFinite(num)) return null;
      tokens.push({ t: 'num', v: num });
      i = j;
      continue;
    }
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      let matched = null;
      const rest = expr.slice(i).toLowerCase();
      for (const fn of ['arcsin','arccos','arctan','sinh','cosh','tanh','asin','acos','atan','sqrt','sin','cos','tan','exp','abs','log','ln','pi']) {
        if (rest.startsWith(fn)) { matched = fn; break; }
      }
      if (matched) {
        if (matched === 'pi') tokens.push({ t: 'num', v: Math.PI });
        else tokens.push({ t: 'fn', v: matched });
        i += matched.length;
        continue;
      }
      const low = ch.toLowerCase();
      if (low === 'x' || low === 't') {
        tokens.push({ t: 'var', v: 'x' });
        i++;
        continue;
      }
      if (low === 'e') {
        tokens.push({ t: 'num', v: Math.E });
        i++;
        continue;
      }
      // Unknown symbolic parameter (e.g. a, b, k) -> cannot plot directly as concrete curve
      return null;
    }
    if ('+-*/^()'.includes(ch)) {
      tokens.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    return null;
  }
  if (!tokens.length || !tokens.some(tk => tk.t === 'var')) return null;

  // Build AST via recursive descent
  let pos = 0;
  const peek = () => tokens[pos];
  const eat = () => tokens[pos++];

  function parseExpr() {
    let node = parseTerm();
    while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = eat().v;
      const right = parseTerm();
      node = { op, left: node, right };
    }
    return node;
  }
  function startsFactor(tk) {
    return tk && (tk.t === 'num' || tk.t === 'var' || tk.t === 'fn' || (tk.t === 'op' && tk.v === '('));
  }
  function parseTerm() {
    let node = parseUnary();
    while (peek()) {
      if (peek().t === 'op' && (peek().v === '*' || peek().v === '/')) {
        const op = eat().v;
        node = { op, left: node, right: parseUnary() };
      } else if (startsFactor(peek())) {
        // Implicit multiplication: 2x, x sin(x), (x-1)(x+2)
        node = { op: '*', left: node, right: parseUnary() };
      } else break;
    }
    return node;
  }
  function parseUnary() {
    if (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = eat().v;
      const arg = parseUnary();
      return op === '-' ? { op: 'neg', arg } : arg;
    }
    return parsePower();
  }
  function parsePower() {
    let base = parsePrimary();
    if (peek() && peek().t === 'op' && peek().v === '^') {
      eat();
      const exp = parseUnary();
      return { op: '^', left: base, right: exp };
    }
    return base;
  }
  function parsePrimary() {
    const tk = peek();
    if (!tk) throw new Error('eof');
    if (tk.t === 'num') { eat(); return { op: 'num', v: tk.v }; }
    if (tk.t === 'var') { eat(); return { op: 'var' }; }
    if (tk.t === 'fn') {
      const fn = eat().v;
      let arg;
      if (peek() && peek().t === 'op' && peek().v === '(') {
        eat();
        arg = parseExpr();
        if (!peek() || peek().t !== 'op' || peek().v !== ')') throw new Error('paren');
        eat();
      } else {
        arg = parsePower();
      }
      return { op: 'fn', fn, arg };
    }
    if (tk.t === 'op' && tk.v === '(') {
      eat();
      const inner = parseExpr();
      if (!peek() || peek().t !== 'op' || peek().v !== ')') throw new Error('paren');
      eat();
      return inner;
    }
    throw new Error('unexpected');
  }

  let ast;
  try {
    ast = parseExpr();
    if (pos !== tokens.length) return null;
  } catch (e) {
    return null;
  }

  function evalAst(node, x) {
    switch (node.op) {
      case 'num': return node.v;
      case 'var': return x;
      case 'neg': return -evalAst(node.arg, x);
      case '+': return evalAst(node.left, x) + evalAst(node.right, x);
      case '-': return evalAst(node.left, x) - evalAst(node.right, x);
      case '*': return evalAst(node.left, x) * evalAst(node.right, x);
      case '/': return evalAst(node.left, x) / evalAst(node.right, x);
      case '^': return Math.pow(evalAst(node.left, x), evalAst(node.right, x));
      case 'fn': {
        const a = evalAst(node.arg, x);
        if (node.fn === 'sin') return Math.sin(a);
        if (node.fn === 'cos') return Math.cos(a);
        if (node.fn === 'tan') return Math.tan(a);
        if (node.fn === 'asin' || node.fn === 'arcsin') return Math.asin(a);
        if (node.fn === 'acos' || node.fn === 'arccos') return Math.acos(a);
        if (node.fn === 'atan' || node.fn === 'arctan') return Math.atan(a);
        if (node.fn === 'sinh') return Math.sinh(a);
        if (node.fn === 'cosh') return Math.cosh(a);
        if (node.fn === 'tanh') return Math.tanh(a);
        if (node.fn === 'exp') return Math.exp(a);
        if (node.fn === 'ln' || node.fn === 'log') return Math.log(a);
        if (node.fn === 'sqrt') return Math.sqrt(a);
        if (node.fn === 'abs') return Math.abs(a);
        return NaN;
      }
      default: return NaN;
    }
  }

  const fn = x => {
    const v = evalAst(ast, x);
    return Number.isFinite(v) ? v : NaN;
  };
  // Verify the parsed function is finite over at least a reasonable domain
  let okPts = 0;
  for (let k = -20; k <= 20; k++) {
    const v = fn(k * 0.25);
    if (Number.isFinite(v) && Math.abs(v) < 1e6) okPts++;
  }
  if (okPts < 6) return null;

  const pretty = expr
    .replace(/\*/g, '')
    .replace(/\^2\b/g, '²').replace(/\^3\b/g, '³').replace(/\^4\b/g, '⁴')
    .replace(/-/g, '−');
  return { fn, label: pretty.length > 26 ? pretty.slice(0, 25) + '…' : pretty, raw: expr };
}

function extractQuestionFunctions(q) {
  const src = [q.stem, q.answer, q.explanation].filter(Boolean).join('\n');
  const found = [];
  const seen = new Set();
  let envelopeMode = null;

  const pushExpr = (name, rawExpr) => {
    if (!rawExpr || found.length >= 2) return;
    const cleaned = rawExpr.replace(/(?:在|当|的|求|时|处|上|为|则|且|其中).*$/, '').replace(/[，。；、,.;!?？]+$/, '').trim();
    if (!cleaned || cleaned.length > 90) return;
    const parsed = parseSafeMathExpr(cleaned);
    if (!parsed || seen.has(parsed.raw)) return;
    seen.add(parsed.raw);
    found.push({ name, ...parsed });
  };

  // 1. Detect explicit max{A, B} / min{A, B} patterns (super common in Kaoyan Math!)
  const mmRe = /\\?(max|min)\s*\\?\{([^,{}]+),([^,{}]+)\\?\}/gi;
  let mm;
  while ((mm = mmRe.exec(src)) !== null) {
    envelopeMode = mm[1].toLowerCase();
    pushExpr('f(x)', mm[2]);
    pushExpr('g(x)', mm[3]);
    if (found.length >= 2) break;
  }

  // 2. Detect explicit function definitions f(x) = ..., g(x) = ..., y = ...
  if (found.length < 2) {
    const defRe = /(?:^|[\s$，。；、：:])((?:[fghFGH]|\\varphi)\s*\(\s*x\s*\)|y(?:_[12])?)\s*[=＝]\s*([^，。；、\n：:$？;!?]+)/g;
    let m;
    while ((m = defRe.exec(src)) !== null) {
      const lhs = m[1].replace(/\s+/g, '');
      const rhs = m[2];
      // Skip integral definitions like F(x) = \int_0^x ...
      if (/\\int|∫|\\sum|\\lim/.test(rhs)) continue;
      pushExpr(lhs, rhs);
      if (found.length >= 2) break;
    }
  }

  if (!envelopeMode && found.length === 2) {
    if (/最大|上确界|max/i.test(src)) envelopeMode = 'max';
    else if (/最小|下确界|min/i.test(src)) envelopeMode = 'min';
  }
  return { funcs: found, envelopeMode };
}

function choosePlotDomain(fns) {
  // Check whether negative x is valid across functions
  let negOk = 0, posOk = 0;
  for (let i = 1; i <= 15; i++) {
    const x = i * 0.25;
    if (fns.every(f => Number.isFinite(f.fn(-x)))) negOk++;
    if (fns.every(f => Number.isFinite(f.fn(x)))) posOk++;
  }
  const x0 = negOk >= 5 ? -3 : (posOk >= 4 ? 0.1 : -2);
  const x1 = negOk >= 5 ? 3 : 5;
  const ys = [];
  for (let i = 0; i <= 140; i++) {
    const x = x0 + (x1 - x0) * i / 140;
    for (const f of fns) {
      const y = f.fn(x);
      if (Number.isFinite(y) && Math.abs(y) < 120) ys.push(y);
    }
  }
  ys.sort((a, b) => a - b);
  if (!ys.length) return { x0, x1, y0: -4, y1: 4 };
  const qLo = ys[Math.floor(ys.length * 0.04)];
  const qHi = ys[Math.min(ys.length - 1, Math.floor(ys.length * 0.96))];
  const span = Math.max(1.5, qHi - qLo);
  const y0 = Math.min(-0.5, qLo - span * 0.16);
  const y1 = Math.max(0.5, qHi + span * 0.16);
  return { x0, x1, y0, y1 };
}

function buildFunctionVisualLab(q) {
  const { funcs, envelopeMode } = extractQuestionFunctions(q);
  if (!funcs.length) return null;
  const dom = choosePlotDomain(funcs);
  const { x0, x1, y0, y1 } = dom;
  const step = Number(((x1 - x0) / 120).toFixed(2)) || 0.05;

  if (funcs.length === 2) {
    const [A, B] = funcs;
    // Numerically detect intersections & envelope extrema
    const inters = [];
    const N = 240;
    let prevX = x0, prevD = A.fn(x0) - B.fn(x0);
    for (let i = 1; i <= N; i++) {
      const cx = x0 + (x1 - x0) * i / N;
      const cd = A.fn(cx) - B.fn(cx);
      if (Number.isFinite(prevD) && Number.isFinite(cd) && prevD * cd <= 0 && Math.abs(prevD - cd) < 50) {
        let lo = prevX, hi = cx, dLo = prevD;
        for (let b = 0; b < 14; b++) {
          const mid = (lo + hi) / 2, dMid = A.fn(mid) - B.fn(mid);
          if (dLo * dMid <= 0) hi = mid; else { lo = mid; dLo = dMid; }
        }
        const rx = (lo + hi) / 2, ry = A.fn(rx);
        if (Number.isFinite(ry) && ry >= y0 && ry <= y1 && (!inters.length || Math.abs(rx - inters[inters.length - 1].x) > 0.15)) {
          inters.push({ x: rx, y: ry });
        }
      }
      prevX = cx; prevD = cd;
    }

    const envFn = envelopeMode === 'max'
      ? x => Math.max(A.fn(x), B.fn(x))
      : (envelopeMode === 'min' ? x => Math.min(A.fn(x), B.fn(x)) : null);
    let bestMax = null, bestMin = null;
    if (envFn) {
      for (let i = 0; i <= N; i++) {
        const cx = x0 + (x1 - x0) * i / N, cy = envFn(cx);
        if (!Number.isFinite(cy) || cy < y0 || cy > y1) continue;
        if (!bestMax || cy > bestMax.y) bestMax = { x: cx, y: cy };
        if (!bestMin || cy < bestMin.y) bestMin = { x: cx, y: cy };
      }
    }
    const modeTag = envelopeMode === 'max' ? 'max{f, g}' : (envelopeMode === 'min' ? 'min{f, g}' : '双函数对比');
    return {
      tabLabel: envelopeMode ? '双函数最值图' : '双函数对比图',
      title: `原题双函数可视化 · ${modeTag}`,
      variable: '观察点 x',
      min: x0, max: x1, step, initial: Number(((x0 + x1) / 2).toFixed(2)),
      draw(x) {
        const p = demoPlot(x0, x1, y0, y1);
        let svg = p.base + p.path(A.fn, demoBlue) + p.path(B.fn, demoTeal);
        if (envFn) svg += p.path(envFn, demoOrange, x0, x1, true);
        for (const pt of inters.slice(0, 3)) {
          svg += p.dot(pt.x, pt.y, '#7c3aed') + demoText(p.X(pt.x), Math.max(24, p.Y(pt.y) - 9), `交点(${roundDemo(pt.x,2)})`, '#7c3aed');
        }
        if (envelopeMode === 'max' && bestMin) {
          svg += p.dot(bestMin.x, bestMin.y, demoOrange) + demoText(p.X(bestMin.x), Math.min(144, p.Y(bestMin.y) + 14), `MIN ${roundDemo(bestMin.y,2)}`, demoOrange);
        } else if (envelopeMode === 'min' && bestMax) {
          svg += p.dot(bestMax.x, bestMax.y, demoOrange) + demoText(p.X(bestMax.x), Math.max(24, p.Y(bestMax.y) - 10), `MAX ${roundDemo(bestMax.y,2)}`, demoOrange);
        }
        const yA = A.fn(x), yB = B.fn(x);
        svg += p.line(x, y0, x, y1, 'var(--muted)', '3 3', 1.1);
        if (Number.isFinite(yA) && yA >= y0 && yA <= y1) svg += p.dot(x, yA, demoBlue);
        if (Number.isFinite(yB) && yB >= y0 && yB <= y1) svg += p.dot(x, yB, demoTeal);
        const valText = `${A.name}=${Number.isFinite(yA)?roundDemo(yA,2):'—'}　${B.name}=${Number.isFinite(yB)?roundDemo(yB,2):'—'}` +
          (envFn && Number.isFinite(yA) && Number.isFinite(yB) ? `　${envelopeMode}=${roundDemo(envFn(x),2)}` : '');
        const note = `蓝线 ${A.name}=${A.label}，绿线 ${B.name}=${B.label}` +
          (envFn ? `，橙虚线为 ${modeTag} 包络曲线；交点处常出现不可导极值/最值。` : '；拖动滑块对比两曲线高低与交点。');
        return diagram(svg, valText, note);
      }
    };
  }

  // Single function f(x) + numerical derivative + stationary MAX/MIN pins
  const A = funcs[0];
  const deriv = x => {
    const h = 1e-4;
    const d = (A.fn(x + h) - A.fn(x - h)) / (2 * h);
    return Number.isFinite(d) ? d : NaN;
  };
  const extrema = [];
  const N = 220;
  let prevX = x0, prevD = deriv(x0);
  for (let i = 1; i <= N; i++) {
    const cx = x0 + (x1 - x0) * i / N;
    const cd = deriv(cx);
    if (Number.isFinite(prevD) && Number.isFinite(cd) && prevD * cd <= 0 && Math.abs(prevD - cd) < 40) {
      const rx = (prevX + cx) / 2, ry = A.fn(rx);
      if (Number.isFinite(ry) && ry >= y0 && ry <= y1 && (!extrema.length || Math.abs(rx - extrema[extrema.length - 1].x) > 0.18)) {
        extrema.push({ x: rx, y: ry, kind: prevD > 0 ? 'MAX' : 'MIN' });
      }
    }
    prevX = cx; prevD = cd;
  }
  return {
    tabLabel: '原题函数图像',
    title: `原题函数与极值 · ${A.name} = ${A.label}`,
    variable: '横坐标 x',
    min: x0, max: x1, step, initial: Number(((x0 + x1) / 2).toFixed(2)),
    draw(x) {
      const p = demoPlot(x0, x1, y0, y1);
      const y = A.fn(x), k = deriv(x);
      let svg = p.base + p.path(A.fn, demoBlue) + p.path(deriv, demoTeal, x0, x1, true);
      for (const ex of extrema.slice(0, 3)) {
        const c = ex.kind === 'MAX' ? demoOrange : '#7c3aed';
        const dy = ex.kind === 'MAX' ? -9 : 14;
        svg += p.dot(ex.x, ex.y, c) + demoText(p.X(ex.x), Math.max(22, Math.min(146, p.Y(ex.y) + dy)), `${ex.kind}(${roundDemo(ex.x,2)},${roundDemo(ex.y,2)})`, c);
      }
      if (Number.isFinite(y) && y >= y0 && y <= y1) {
        if (Number.isFinite(k) && Math.abs(k) < 40) {
          svg += p.path(u => y + k * (u - x), demoOrange, Math.max(x0, x - 1.1), Math.min(x1, x + 1.1));
        }
        svg += p.dot(x, y, demoOrange);
      }
      const trend = !Number.isFinite(k) ? '' : Math.abs(k) < 0.08 ? '★ 驻点附近' : (k > 0 ? '↗ 单调递增' : '↘ 单调递减');
      return diagram(svg,
        `${A.name} ≈ ${Number.isFinite(y)?roundDemo(y,3):'—'}　导数 ≈ ${Number.isFinite(k)?roundDemo(k,3):'—'} ${trend}`,
        `蓝实线为 ${A.name}=${A.label}，绿虚线为导函数，橙线为当前切线` + (extrema.length ? `；已标出 ${extrema.length} 处极值点。` : '。'));
    }
  };
}

function buildExtremumConceptLab(q) {
  const src = [q.stem, q.hint, q.explanation].join('\n');
  const isDual = /两个函数|f\(x\)[\s\S]{0,20}g\(x\)|max\s*\{|min\s*\{|上确界|下确界/i.test(src);
  if (isDual) {
    const isMin = /最小|min\s*\{|下确界/i.test(src) && !/最大|max\s*\{/i.test(src);
    const f = x => x * x - 1.2, g = x => 0.8 - 0.5 * x;
    const env = x => isMin ? Math.min(f(x), g(x)) : Math.max(f(x), g(x));
    // Intersections of x^2 - 1.2 = 0.8 - 0.5x => x^2 + 0.5x - 2 = 0 => x = (-0.5 ± sqrt(8.25))/2
    const r1 = (-0.5 - Math.sqrt(8.25)) / 2, r2 = (-0.5 + Math.sqrt(8.25)) / 2;
    return {
      tabLabel: '双函数最值原理',
      title: isMin ? '双函数 min{f(x), g(x)} 最值与交点' : '双函数 max{f(x), g(x)} 最值与交点',
      variable: '观察点 x', min: -2.2, max: 2.2, step: 0.05, initial: 0.3,
      draw(x) {
        const p = demoPlot(-2.2, 2.2, -1.8, 3.6);
        let svg = p.base + p.path(f, demoBlue) + p.path(g, demoTeal) + p.path(env, demoOrange, -2.2, 2.2, true);
        svg += p.dot(r1, f(r1), '#7c3aed') + demoText(p.X(r1) + 4, p.Y(f(r1)) - 9, `尖点(${roundDemo(r1,2)})`, '#7c3aed');
        svg += p.dot(r2, f(r2), '#7c3aed') + demoText(p.X(r2) - 4, p.Y(f(r2)) - 9, `尖点(${roundDemo(r2,2)})`, '#7c3aed');
        svg += p.line(x, -1.8, x, 3.6, 'var(--muted)', '3 3', 1.1) + p.dot(x, env(x), demoOrange);
        return diagram(svg,
          `f(x)=${roundDemo(f(x),2)}　g(x)=${roundDemo(g(x),2)}　${isMin?'min':'max'}=${roundDemo(env(x),2)}`,
          '考研高频套路：两函数取 max/min 后，最值往往落在「交点不可导尖点」或各自驻点处，务必分段比对！');
      }
    };
  }
  const f = x => x ** 3 - 3 * x, df = x => 3 * x * x - 3;
  return {
    tabLabel: '极值与导数全景',
    title: '一阶导变号与极值/最值判定',
    variable: '横坐标 x', min: -2.2, max: 2.2, step: 0.05, initial: -0.6,
    draw(x) {
      const p = demoPlot(-2.2, 2.2, -4.5, 4.5);
      const y = f(x), k = df(x);
      let svg = p.base + p.path(f, demoBlue) + p.path(df, demoTeal, -2.2, 2.2, true);
      svg += p.dot(-1, 2, demoOrange) + demoText(p.X(-1), p.Y(2) - 9, '极大(−1,2)', demoOrange);
      svg += p.dot(1, -2, '#7c3aed') + demoText(p.X(1), p.Y(-2) + 15, '极小(1,−2)', '#7c3aed');
      svg += p.path(u => y + k * (u - x), demoOrange, Math.max(-2.2, x - 0.8), Math.min(2.2, x + 0.8)) + p.dot(x, y, demoOrange);
      const sign = Math.abs(k) < 0.08 ? '驻点★' : (k > 0 ? '递增↗' : '递减↘');
      return diagram(svg, `f(x)=${roundDemo(y,2)}　f′(x)=${roundDemo(k,2)}　${sign}`,
        '蓝线 f(x)=x³−3x，绿虚线为 f′(x)=3x²−3。导数由正变负取极大，由负变正取极小；求闭区间最值还需比对端点！');
    }
  };
}

function buildTransferFunctionLab(q) {
  const src = [q.stem, q.answer, q.explanation].join('\n');
  // Try detecting damping coefficient a in s^2 + a*s from question text, default a = 2
  const mA = src.match(/s\^2\s*\+\s*(\d+(?:\.\d+)?)\s*s/);
  const aVal = mA ? Math.max(0.4, Math.min(6, Number(mA[1]))) : 2;
  const isFirstOrder = /一阶|T\s*s\s*\+\s*1/i.test(src) && !/二阶|s\^2|\zeta|阻尼比/i.test(src);

  return {
    tabLabel: '传递函数与闭环图',
    title: isFirstOrder ? '闭环传递函数与一阶响应' : '传递函数方框图 · 极点与阶跃响应',
    variable: '前向增益 K', min: 0.2, max: 8, step: 0.2, initial: 2,
    draw(K) {
      let svg = '';
      // Top band (y: 4..62): Closed-loop block diagram R(s) -> (+) -> [G(s)] -> C(s) with H(s)=1
      const gLabel = isFirstOrder ? `G(s) = ${roundDemo(K,1)}/(s+1)` : `G(s) = ${roundDemo(K,1)}/[s(s+${roundDemo(aVal,1)})]`;
      svg += demoText(22, 26, 'R(s)', 'currentColor')
        + demoLine(38, 22, 62, 22, demoBlue, 2)
        + `<circle cx="71" cy="22" r="9" fill="var(--card)" stroke="${demoBlue}" stroke-width="1.8"/>`
        + demoText(71, 25, '⊕', demoBlue)
        + demoText(64, 38, '−', demoOrange)
        + demoLine(80, 22, 102, 22, demoBlue, 2)
        + `<rect x="102" y="8" width="144" height="28" rx="6" fill="${demoBlue}" fill-opacity=".12" stroke="${demoBlue}" stroke-width="1.8"/>`
        + demoText(174, 26, gLabel, demoBlue)
        + demoLine(246, 22, 296, 22, demoBlue, 2)
        + demoText(316, 26, 'C(s)', 'currentColor')
        // Negative feedback path
        + demoLine(274, 22, 274, 52, demoTeal, 1.6)
        + demoLine(274, 52, 71, 52, demoTeal, 1.6)
        + demoLine(71, 52, 71, 31, demoTeal, 1.6)
        + `<rect x="148" y="42" width="52" height="19" rx="5" fill="var(--card)" stroke="${demoTeal}" stroke-width="1.4"/>`
        + demoText(174, 55, 'H(s)=1', demoTeal);

      // Divider
      svg += demoLine(8, 68, 332, 68, 'var(--border)', 1, '3 3');

      // Bottom-left (x: 12..152, y: 74..166): s-plane pole-zero plot
      const sx0 = -4, sx1 = 1, sy0 = -3.8, sy1 = 3.8;
      const SX = v => 18 + 132 * (v - sx0) / (sx1 - sx0);
      const SY = v => 162 - 80 * (v - sy0) / (sy1 - sy0);
      // Shaded stable LHP
      svg += demoRect(SX(sx0), 82, SX(0) - SX(sx0), 80, demoTeal, .09);
      svg += demoLine(18, SY(0), 150, SY(0), 'var(--muted)', 1);
      svg += demoLine(SX(0), 82, SX(0), 162, 'var(--muted)', 1.2);
      svg += `<text x="22" y="92" text-anchor="start" fill="${demoTeal}" style="font-size:9.5px">稳定区 Re&lt;0</text>` + demoText(146, SY(0) - 4, 'Re', 'var(--muted)', 'end');

      const drawX = (px, py, c) => demoLine(px - 4, py - 4, px + 4, py + 4, c, 2.2) + demoLine(px - 4, py + 4, px + 4, py - 4, c, 2.2);

      // Bottom-right (x: 176..330, y: 74..166): Step response c(t)
      const TX = t => 176 + 150 * t / 8;
      const TY = y => 160 - 82 * Math.max(0, Math.min(1.6, y)) / 1.6;
      svg += demoLine(176, 160, 326, 160, 'var(--muted)', 1) + demoLine(176, 78, 176, 160, 'var(--muted)', 1);
      svg += demoLine(176, TY(1), 326, TY(1), demoOrange, 1.3, '4 3') + demoText(324, TY(1) - 4, '1.0', demoOrange, 'end');
      svg += demoText(252, 88, '阶跃响应 c(t)', demoBlue);

      let stepPath = '', pen = 'M', valText = '', note = '';
      if (isFirstOrder) {
        const pole = -(1 + K), ss = K / (1 + K);
        if (pole >= sx0 && pole <= sx1) svg += drawX(SX(pole), SY(0), demoOrange);
        for (let i = 0; i <= 80; i++) {
          const t = 8 * i / 80, y = ss * (1 - Math.exp(pole * t));
          stepPath += pen + TX(t).toFixed(1) + ' ' + TY(y).toFixed(1); pen = 'L';
        }
        valText = `Φ(s) = ${roundDemo(K,1)}/(s+${roundDemo(1+K,1)})　极点 s = ${roundDemo(pole,2)}　终值 ${roundDemo(ss,2)}`;
        note = '公式 Φ(s)=G/(1+GH)。增益 K 越大，极点越靠左、响应越快，同时稳态误差 e_ss=1/(1+K) 越小。';
      } else {
        const wn = Math.sqrt(K), zeta = aVal / (2 * wn);
        if (zeta < 1) {
          const re = -aVal / 2, im = wn * Math.sqrt(1 - zeta * zeta);
          svg += drawX(SX(re), SY(Math.min(sy1, im)), demoOrange) + drawX(SX(re), SY(Math.max(sy0, -im)), demoOrange);
        } else {
          const d = Math.sqrt(Math.max(0, (aVal / 2) ** 2 - K));
          svg += drawX(SX(Math.max(sx0, -aVal / 2 + d)), SY(0), demoOrange) + drawX(SX(Math.max(sx0, -aVal / 2 - d)), SY(0), demoOrange);
        }
        for (let i = 0; i <= 90; i++) {
          const t = 8 * i / 90;
          let y;
          if (zeta < 0.999) {
            const wd = wn * Math.sqrt(1 - zeta * zeta);
            y = 1 - Math.exp(-zeta * wn * t) * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
          } else if (zeta > 1.001) {
            const sq = Math.sqrt(zeta * zeta - 1);
            const r1 = -wn * (zeta - sq), r2 = -wn * (zeta + sq);
            y = 1 + (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r1 - r2);
          } else {
            y = 1 - (1 + wn * t) * Math.exp(-wn * t);
          }
          stepPath += pen + TX(t).toFixed(1) + ' ' + TY(y).toFixed(1); pen = 'L';
        }
        const ov = zeta < 1 ? 100 * Math.exp(-Math.PI * zeta / Math.sqrt(1 - zeta * zeta)) : 0;
        valText = `Φ(s) = ${roundDemo(K,1)}/(s²+${roundDemo(aVal,1)}s+${roundDemo(K,1)})　ζ=${roundDemo(zeta,2)}　超调 ${roundDemo(ov,1)}%`;
        note = '闭环传函 Φ(s)=G/(1+GH)。拖动增益 K：左侧 s 平面极点由实轴分离成共轭复极点，右侧阶跃响应随之出现超调振荡！';
      }
      svg += `<path d="${stepPath}" stroke="${demoBlue}" fill="none" stroke-width="2.2" stroke-linejoin="round"/>`;
      return diagram(svg, valText, note);
    }
  };
}

function buildBodeLab() {
  return {
    tabLabel: 'Bode 图低频斜率',
    title: '系统型别 ν 与开环 Bode 图低频特性',
    variable: '系统型别 ν', min: 0, max: 2, step: 1, initial: 1,
    formatVal: v => ['0 型', 'I 型', 'II 型'][v] || String(v),
    draw(nu) {
      const p = demoPlot(-1, 2, -60, 40);
      const slope = -20 * nu;
      const phase = -90 * nu;
      const L = logw => {
        const low = 10 + slope * logw;
        const corner = logw > 0.7 ? -20 * (logw - 0.7) : 0;
        return low + corner;
      };
      let svg = p.base + p.path(L, demoBlue) + p.dot(0.7, L(0.7), demoOrange);
      svg += demoText(p.X(-0.15), Math.max(24, p.Y(L(-0.15)) - 10), `斜率 ${slope} dB/dec`, demoOrange);
      svg += demoText(p.X(1.35), Math.min(144, p.Y(L(1.35)) + 15), `ωc 转折`, demoTeal);
      return diagram(svg,
        `${['0 型', 'I 型', 'II 型'][nu]}系统 · 低频斜率 ${slope} dB/dec · 初相角 ${phase}°`,
        '最小相位系统口诀：含 ν 个积分环节（1/s^ν）→ 低频段斜率 −20ν dB/dec，ω→0⁺ 相角为 −90ν°！');
    }
  };
}

function buildPoliticsVisualLab(q, topics) {
  const src = [q.stem, q.hint, q.explanation].filter(Boolean).join('\n');
  const plain = v => String(v || '').replace(/\*+|#+|\$+/g, '').replace(/【[^】]*】/g, '').replace(/\s+/g, ' ').trim();

  // 1. 三种剩余价值对比（绝对 / 相对 / 超额）
  if (/绝对剩余价值|相对剩余价值|超额剩余价值/.test(src)) {
    const modes = [
      { name: '绝对剩余价值', nec: 4, sur: 6, extra: 0, tip: '必要劳动不变（4h），直接拉长总工作日（8h→10h）或提高劳动强度！' },
      { name: '相对剩余价值', nec: 2.5, sur: 5.5, extra: 0, tip: '总工作日不变（8h），靠全社会劳动生产率提高缩短必要劳动时间（4h→2.5h）！' },
      { name: '超额剩余价值', nec: 2.5, sur: 3.5, extra: 2, tip: '个别企业率先提效，个别价值低于社会价值，按社会价值出售多赚的“超额差价”！' },
    ];
    return {
      tabLabel: '剩余价值对比图',
      title: '三种剩余价值产生机制可视化对比',
      variable: '切换类型', min: 1, max: 3, step: 1, initial: /超额/.test(src) ? 3 : (/相对/.test(src) ? 2 : 1),
      formatVal: v => modes[v - 1].name,
      draw(idx) {
        const m = modes[idx - 1];
        const scale = 25;
        let svg = demoText(26, 26, '基准 8h 工作日', 'var(--muted)', 'start')
          + demoRect(26, 34, 4 * scale, 24, demoBlue, .75) + demoText(26 + 2 * scale, 50, '必要 4h', '#fff')
          + demoRect(26 + 4 * scale, 34, 4 * scale, 24, demoTeal, .75) + demoText(26 + 6 * scale, 50, '剩余 4h', '#fff');
        svg += demoText(26, 86, m.name + '（变化后）', demoOrange, 'start')
          + demoRect(26, 94, m.nec * scale, 28, demoBlue, .85) + demoText(26 + m.nec * scale / 2, 112, `必要 ${m.nec}h`, '#fff')
          + demoRect(26 + m.nec * scale, 94, m.sur * scale, 28, demoTeal, .85) + demoText(26 + (m.nec + m.sur / 2) * scale, 112, `剩余 ${m.sur}h`, '#fff');
        if (m.extra > 0) {
          svg += demoRect(26 + (m.nec + m.sur) * scale, 94, m.extra * scale, 28, demoOrange, .9)
            + demoText(26 + (m.nec + m.sur + m.extra / 2) * scale, 112, `+超额`, '#fff');
        }
        svg += demoText(170, 152, '口诀：绝对靠加班 · 相对靠全社会提效 · 超额靠个别企业领先', 'var(--muted)');
        return diagram(svg, m.name, m.tip);
      }
    };
  }

  // 2. 毛泽东思想活的灵魂（实事求是 · 群众路线 · 独立自主）
  if (/活的灵魂|实事求是.*群众路线|群众路线.*独立自主/.test(src)) {
    const pillars = [
      { name: '实事求是', hat: '根本思想路线 · 精髓', tip: '一切从实际出发，理论联系实际，坚持在实践中检验真理和发展真理。' },
      { name: '群众路线', hat: '党的生命线和根本工作路线', tip: '一切为了群众，一切依靠群众，从群众中来，到群众中去（传家宝）。' },
      { name: '独立自主', hat: '立党立国的重要原则', tip: '坚持中国的事情必须由中国人民自己作主张、自己来处理。' },
    ];
    const pts = [[170, 38], [72, 134], [268, 134]];
    return {
      tabLabel: '活的灵魂三角图',
      title: '毛泽东思想活的灵魂 · 三大支柱',
      variable: '核心支柱', min: 1, max: 3, step: 1, initial: /群众路线/.test(src) ? 2 : (/独立自主/.test(src) ? 3 : 1),
      formatVal: v => pillars[v - 1].name,
      draw(idx) {
        let svg = `<polygon points="170,42 74,132 266,132" fill="${demoBlue}" fill-opacity=".08" stroke="${demoBlue}" stroke-width="1.6" stroke-dasharray="4 3"/>`
          + demoText(170, 102, '活的灵魂', 'var(--muted)');
        pillars.forEach((pl, i) => {
          const [x, y] = pts[i], active = i + 1 === idx, c = active ? demoOrange : demoBlue;
          svg += `<rect x="${x - 48}" y="${y - 18}" width="96" height="36" rx="10" fill="${active ? demoOrange : 'var(--card)'}" fill-opacity="${active ? '.18' : '1'}" stroke="${c}" stroke-width="${active ? 2.4 : 1.4}"/>`
            + demoText(x, y + 4, pl.name, c);
        });
        const cur = pillars[idx - 1];
        return diagram(svg, `${cur.name} ＝ ${cur.hat}`, cur.tip);
      }
    };
  }

  // 3. 中国式现代化五大特征
  if (/中国式现代化/.test(src)) {
    const dims = [
      ['人口规模巨大', '14亿多人口整体迈进现代化社会，艰巨性与复杂性前所未有'],
      ['全体人民共同富裕', '中国式现代化的本质特征，防止两极分化'],
      ['物质文明和精神文明相协调', '既要物质富足，也要精神富有，推动人的全面发展'],
      ['人与自然和谐共生', '尊重自然、顺应自然、保护自然，走绿色发展之路'],
      ['走和平发展道路', '不走殖民掠夺老路，推动构建人类命运共同体'],
    ];
    return {
      tabLabel: '中国式现代化星图',
      title: '中国式现代化 · 五大中国特色',
      variable: '特征维度', min: 1, max: 5, step: 1, initial: 1,
      formatVal: v => dims[v - 1][0],
      draw(idx) {
        const cx = 170, cy = 88, R = 60;
        let svg = `<circle cx="${cx}" cy="${cy}" r="26" fill="${demoBlue}" fill-opacity=".14" stroke="${demoBlue}" stroke-width="2"/>`
          + demoText(cx, cy - 2, '中国式', demoBlue) + demoText(cx, cy + 12, '现代化', demoBlue);
        dims.forEach(([lbl], i) => {
          const ang = -Math.PI / 2 + i * 2 * Math.PI / 5;
          const x = cx + R * Math.cos(ang), y = cy + R * Math.sin(ang);
          const act = i + 1 === idx, c = act ? demoOrange : demoTeal;
          svg += demoLine(cx + 26 * Math.cos(ang), cy + 26 * Math.sin(ang), x, y, c, act ? 2.4 : 1.3)
            + demoDot(x, y, c, act ? 7 : 5)
            + demoText(cx + (R + 24) * Math.cos(ang), cy + (R + 18) * Math.sin(ang) + 4, lbl.slice(0, 6), c);
        });
        return diagram(svg, `${idx}/5 · ${dims[idx - 1][0]}`, dims[idx - 1][1]);
      }
    };
  }

  // 4. 量变与质变
  if (/量变.*质变|质变.*量变|度/.test(src)) {
    return {
      tabLabel: '量变质变跃迁图',
      title: '量变积累、临界“度”与质变飞跃',
      variable: '积累进度', min: 0, max: 100, step: 2, initial: 60,
      formatVal: v => v + '%',
      draw(v) {
        const p = demoPlot(0, 100, 0, 100);
        const curve = x => x < 65 ? 12 + 0.45 * x : (x < 75 ? 41.25 + (x - 65) * 4.4 : 85.25 + 0.3 * (x - 75));
        let svg = p.base + p.rect(65, 0, 75, 100, demoOrange, .16) + p.path(curve, demoBlue) + p.dot(v, curve(v), demoOrange);
        svg += demoText(p.X(32), p.Y(22), '量变积累', demoBlue)
          + demoText(p.X(70), 26, '关节点(度)', demoOrange)
          + demoText(p.X(88), p.Y(92), '新质态', demoTeal);
        const phase = v < 65 ? '量变阶段：在“度”的范围内渐进积累' : (v <= 75 ? '关节点突破：量变达到临界，引发质变飞跃！' : '新质基础上的新量变：否定之否定螺旋前进');
        return diagram(svg, phase, '量变是质变的必要准备，质变是量变的必然结果；把握“度”即坚持适度原则。');
      }
    };
  }

  // 5. 主要矛盾 vs 矛盾主要方面（两点论与重点论）
  if (/主要矛盾|次要矛盾|矛盾的主要方面|两点论|重点论/.test(src)) {
    return {
      tabLabel: '主次矛盾天平图',
      title: '两点论与重点论 · 主次矛盾区分',
      variable: '权重聚焦', min: 1, max: 2, step: 1, initial: 1,
      formatVal: v => v === 1 ? '主要矛盾（怎么办）' : '主要方面（怎么看）',
      draw(v) {
        const isMain = v === 1;
        const rows = isMain
          ? [['主要矛盾（抓重点）', 78, demoOrange, '决定发展方向'], ['次要矛盾（统筹兼顾）', 22, demoBlue, '不可忽视']]
          : [['主要方面（定性质）', 76, demoTeal, '决定事物性质'], ['次要方面（看全貌）', 24, demoBlue, '防片面化']];
        return diagram(demoBars(rows, 100),
          isMain ? '主要矛盾 → 解决“办事情抓中心/重点”' : '矛盾主要方面 → 解决“看问题辨主流/性质”',
          isMain ? '关键词：中心、关键、首要任务、牛鼻子、重中之重。' : '关键词：主流、本质、九个指头与一个指头、利大于弊。');
      }
    };
  }

  // 6. 经济基础与上层建筑
  if (/经济基础|上层建筑/.test(src)) {
    return {
      tabLabel: '双层结构图',
      title: '经济基础与上层建筑辩证关系',
      variable: '作用方向', min: 1, max: 2, step: 1, initial: 1,
      formatVal: v => v === 1 ? '决定作用 ↑' : '反作用 ↓',
      draw(v) {
        const up = v === 1;
        let svg = demoRect(45, 24, 250, 46, up ? demoBlue : demoOrange, .14)
          + `<rect x="45" y="24" width="250" height="46" rx="10" fill="none" stroke="${up ? demoBlue : demoOrange}" stroke-width="2"/>`
          + demoText(170, 44, '上层建筑（政治法律制度 + 意识形态）', up ? demoBlue : demoOrange)
          + demoText(170, 60, '核心：国家政权', 'var(--muted)')
          + demoRect(45, 108, 250, 46, up ? demoOrange : demoTeal, .14)
          + `<rect x="45" y="108" width="250" height="46" rx="10" fill="none" stroke="${up ? demoOrange : demoTeal}" stroke-width="2"/>`
          + demoText(170, 128, '经济基础（占统治地位的生产关系总和）', up ? demoOrange : demoTeal)
          + demoText(170, 144, '决定上层建筑的产生、性质与变革', 'var(--muted)')
          + demoText(170, 95, up ? '▲ 经济基础决定上层建筑 ▲' : '▼ 上层建筑能动反作用于经济基础 ▼', demoOrange);
        return diagram(svg, up ? '决定方向：下层 → 上层' : '反作用方向：上层 → 下层',
          '当上层建筑服务于先进经济基础时促进生产力发展，反之则阻碍社会进步。');
      }
    };
  }

  // 7. Auto-extracted multi-year timeline (great for 史纲 / 时政!)
  const years = new Map();
  for (const part of [plain(q.stem), plain(q.hint), plain(q.explanation)]) {
    for (const hit of part.matchAll(/(?:^|[^\d])((?:18|19|20)\d{2})\s*年/g)) {
      const yr = hit[1];
      if (years.has(yr)) continue;
      const start = Math.max(0, hit.index - 10);
      years.set(yr, (start ? '…' : '') + part.slice(start, hit.index + 52) + (part.length > hit.index + 52 ? '…' : ''));
    }
  }
  if (years.size >= 2) {
    const dates = [...years.keys()].sort().slice(0, 6);
    return {
      tabLabel: '历史时间轴',
      title: '本题关键时间线脉络',
      variable: '时间节点', min: 1, max: dates.length, step: 1, initial: 1,
      formatVal: v => dates[v - 1] + ' 年',
      draw(k) {
        const span = 268 / (dates.length - 1);
        let svg = demoLine(36, 86, 304, 86, demoBlue, 2.5);
        dates.forEach((yr, i) => {
          const x = 36 + i * span, y = i % 2 ? 130 : 42, c = i === k - 1 ? demoOrange : demoBlue;
          svg += demoLine(x, 86, x, y, c, 1.5) + demoDot(x, 86, c, i === k - 1 ? 8 : 5) + demoText(x, y + (i % 2 ? 16 : -9), yr, c);
        });
        return diagram(svg, dates[k - 1] + ' 年 · 关键事件', years.get(dates[k - 1]));
      }
    };
  }

  // 8. Smart Question Logic & Option Contrast Visualizer (clean fallback for ANY question)
  const opts = Object.entries(q.options || {}).filter(([k]) => /^[A-Z]$/.test(k));
  const ansStr = String(q.answer || '');
  const okOpts = opts.filter(([k]) => ansStr.includes(k));
  const badOpts = opts.filter(([k]) => !ansStr.includes(k));
  const clip = (t, n = 72) => { const p = plain(t); return p.length > n ? p.slice(0, n - 1) + '…' : p; };
  const mainTopic = (topics && topics[0]) || '核心考点';

  if (opts.length >= 2) {
    const steps = [
      { label: '题干锚点', sub: clip(q.stem, 84) },
      { label: '核心考点', sub: `${(topics && topics.length ? topics.slice(0, 3).join(' · ') : mainTopic)} — ${clip(q.hint || q.explanation, 76)}` },
      { label: '正误比对', sub: `✅ 正确 ${ansStr}：${okOpts.map(([k,v]) => k + '.' + clip(v, 28)).join('；')}${badOpts.length ? ` ｜ ❌ 排除 ${badOpts.slice(0,2).map(([k]) => k).join('/')}` : ''}` },
    ];
    return {
      tabLabel: '解题逻辑图',
      title: '三步解题逻辑与选项拆解',
      variable: '拆解步骤', min: 1, max: 3, step: 1, initial: 3,
      formatVal: v => `${v}/3 ${steps[v - 1].label}`,
      draw(k) {
        let svg = '';
        for (let i = 0; i < 3; i++) {
          const x = 58 + i * 112, act = k === i + 1, done = k > i + 1;
          const c = act ? demoOrange : (done ? demoTeal : demoBlue);
          svg += `<rect x="${x - 45}" y="30" rx="12" width="90" height="104" stroke="${c}" fill="${c}" fill-opacity="${act ? '.13' : '.05'}" stroke-width="${act ? 2.4 : 1.2}"/>`;
          if (i === 0) {
            svg += demoLine(x - 18, 56, x + 18, 56, c, 3) + demoLine(x - 18, 68, x + 12, 68, c, 3) + demoLine(x - 18, 80, x + 6, 80, c, 3);
          } else if (i === 1) {
            svg += `<circle cx="${x}" cy="66" r="14" fill="none" stroke="${c}" stroke-width="2.4"/>`
              + demoDot(x, 66, c, 4.5);
          } else {
            svg += demoLine(x - 16, 68, x - 5, 79, demoTeal, 3.2) + demoLine(x - 5, 79, x + 16, 56, demoTeal, 3.2);
          }
          svg += demoText(x, 114, steps[i].label, c) + (i < 2 ? demoText(x + 56, 82, '→', 'var(--muted)') : '');
        }
        return diagram(svg, `第 ${k} 步 · ${steps[k - 1].label}`, steps[k - 1].sub);
      }
    };
  }

  const steps = [
    { label: '审题抓点', sub: clip(q.stem, 84) },
    { label: '核心思路', sub: `${(topics && topics.length ? topics.slice(0, 3).join(' · ') : mainTopic)} — ${clip(q.hint || q.explanation, 76)}` },
    { label: '参考要点', sub: clip(q.answer || q.explanation || '结合考点分条作答', 84) },
  ];
  return {
    tabLabel: '作答脉络图',
    title: '三步审题与作答脉络',
    variable: '拆解步骤', min: 1, max: 3, step: 1, initial: 3,
    formatVal: v => `${v}/3 ${steps[v - 1].label}`,
    draw(k) {
      let svg = '';
      for (let i = 0; i < 3; i++) {
        const x = 58 + i * 112, act = k === i + 1, done = k > i + 1;
        const c = act ? demoOrange : (done ? demoTeal : demoBlue);
        svg += `<rect x="${x - 45}" y="30" rx="12" width="90" height="104" stroke="${c}" fill="${c}" fill-opacity="${act ? '.13' : '.05'}" stroke-width="${act ? 2.4 : 1.2}"/>`;
        if (i === 0) {
          svg += demoLine(x - 18, 56, x + 18, 56, c, 3) + demoLine(x - 18, 68, x + 12, 68, c, 3) + demoLine(x - 18, 80, x + 6, 80, c, 3);
        } else if (i === 1) {
          svg += `<circle cx="${x}" cy="66" r="14" fill="none" stroke="${c}" stroke-width="2.4"/>`
            + demoDot(x, 66, c, 4.5);
        } else {
          svg += demoLine(x - 16, 68, x - 5, 79, demoTeal, 3.2) + demoLine(x - 5, 79, x + 16, 56, demoTeal, 3.2);
        }
        svg += demoText(x, 114, steps[i].label, c) + (i < 2 ? demoText(x + 56, 82, '→', 'var(--muted)') : '');
      }
      return diagram(svg, `第 ${k} 步 · ${steps[k - 1].label}`, steps[k - 1].sub);
    }
  };
}

// ==================== UNIVERSAL DECLARATIVE visualSpec RENDERERS (AI-GENERATED & ZERO-EVAL) ====================
function visColorToken(c, fallback = demoBlue) {
  const m = { blue: demoBlue, orange: demoOrange, amber: demoOrange, teal: demoTeal, green: '#16a34a', red: '#dc2626', purple: '#7c3aed', ink: 'var(--ink)', muted: 'var(--muted)' };
  return m[String(c || '').toLowerCase()] || fallback;
}

function compileSafeMathExpr(rawExpr, vars = ['x', 'y', 'z', 't', 's']) {
  let s = String(rawExpr || '').trim();
  if (!s || s.length > 360) return null;
  s = s.replace(/\s+/g, '')
    .replace(/π/g, 'pi')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-');
  if (!/^[0-9a-zA-Z_+\-*/^().,]+$/.test(s)) return null;
  const allowedIds = new Set([...vars, 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sqrt', 'abs', 'exp', 'ln', 'log', 'pow', 'min', 'max', 'pi', 'e']);
  const ids = s.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
  for (const id of ids) {
    if (!allowedIds.has(id.toLowerCase())) return null;
  }
  let js = s
    .replace(/(\d)([a-zA-Z(])/g, '$1*$2')
    .replace(/\)(\d|[a-zA-Z(])/g, ')*$1')
    .replace(/\^/g, '**');
  js = js.replace(/\b(sin|cos|tan|asin|acos|atan|sqrt|abs|exp|pow|min|max)\b/gi, m => 'Math.' + m.toLowerCase())
    .replace(/\b(ln|log)\b/gi, 'Math.log')
    .replace(/\bpi\b/gi, 'Math.PI')
    .replace(/\be\b/gi, 'Math.E');
  try {
    return new Function(...vars, `"use strict"; try { const v = (${js}); return Number.isFinite(v) ? v : NaN; } catch { return NaN; }`);
  } catch {
    return null;
  }
}

function buildCustomVisualSpecLab(spec) {
  if (!spec || typeof spec !== 'object') return null;
  let kind = String(spec.type || '').toLowerCase();
  if (kind === 'surface3d' || kind === 'solid3d') kind = '3d';
  const title = String(spec.title || '定制交互图解').slice(0, 48);
  const caption = String(spec.caption || '拖拽或拖动滑块交互观察关键变化').slice(0, 150);

  // 0. Interactive 3D Spatial Viewer (Revolution solids, 3D surfaces, cutting planes, spatial curves & vectors)
  if (kind === '3d' && Array.isArray(spec.objects) && spec.objects.length) {
    return {
      is3D: true,
      tabLabel: '🧊 3D 空间图',
      title,
      caption,
      spec3d: spec,
    };
  }

  // 1. Universal Function Plot Renderer (Math / Physics / Probability / Economics)
  if (kind === 'function' && Array.isArray(spec.curves) && spec.curves.length) {
    const compiled = [];
    for (const c of spec.curves.slice(0, 3)) {
      const expr = String(c?.expr || '').trim();
      const parsed = expr ? parseSafeMathExpr(expr) : null;
      if (parsed && typeof parsed.fn === 'function') compiled.push({
        fn: parsed.fn,
        expr,
        label: String(c?.label || parsed.label || expr).slice(0, 22),
        color: visColorToken(c?.color, compiled.length === 0 ? demoBlue : (compiled.length === 1 ? demoOrange : demoTeal)),
        dashed: !!c?.dashed,
      });
    }
    if (!compiled.length) return null;
    const dom = Array.isArray(spec.domain) && spec.domain.length === 2 && Number(spec.domain[1]) > Number(spec.domain[0])
      ? [Number(spec.domain[0]), Number(spec.domain[1])]
      : [-4, 4];
    const [x0, x1] = [Math.max(-100, dom[0]), Math.min(100, dom[1])];
    let yMin = Infinity, yMax = -Infinity;
    for (const c of compiled) {
      for (let i = 0; i <= 80; i++) {
        const x = x0 + (x1 - x0) * i / 80;
        const y = c.fn(x);
        if (Number.isFinite(y) && Math.abs(y) < 1e4) {
          yMin = Math.min(yMin, y); yMax = Math.max(yMax, y);
        }
      }
    }
    const pts = Array.isArray(spec.points) ? spec.points.slice(0, 6).filter(p => Number.isFinite(Number(p?.x))) : [];
    for (const pt of pts) {
      const py = Number.isFinite(Number(pt.y)) ? Number(pt.y) : compiled[0].fn(Number(pt.x));
      if (Number.isFinite(py) && Math.abs(py) < 1e4) { yMin = Math.min(yMin, py); yMax = Math.max(yMax, py); }
    }
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) { yMin = -4; yMax = 4; }
    const padY = Math.max(0.8, (yMax - yMin) * 0.16);
    const y0 = yMin - padY, y1 = yMax + padY;
    const step = Number(((x1 - x0) / 80).toFixed(2)) || 0.05;
    const initX = Number(((x0 + x1) / 2).toFixed(2));
    const shade = Array.isArray(spec.shade) && spec.shade.length === 2 ? [Number(spec.shade[0]), Number(spec.shade[1])] : null;

    return {
      tabLabel: 'AI 定制函数图',
      title,
      variable: '横坐标 x',
      min: x0, max: x1, step, initial: initX,
      draw(x) {
        const p = demoPlot(x0, x1, y0, y1);
        let svg = p.base;
        if (shade && Number.isFinite(shade[0]) && Number.isFinite(shade[1]) && shade[1] > shade[0]) {
          const sa = Math.max(x0, shade[0]), sb = Math.min(x1, shade[1]);
          const lowerFn = compiled.length >= 2 ? compiled[1].fn : () => 0;
          const ptsTop = [], ptsBot = [];
          for (let i = 0; i <= 40; i++) {
            const sx = sa + (sb - sa) * i / 40;
            const sy1 = compiled[0].fn(sx), sy2 = lowerFn(sx);
            if (Number.isFinite(sy1) && Number.isFinite(sy2)) {
              ptsTop.push(`${p.X(sx).toFixed(1)} ${p.Y(Math.max(y0, Math.min(y1, sy1))).toFixed(1)}`);
              ptsBot.push(`${p.X(sx).toFixed(1)} ${p.Y(Math.max(y0, Math.min(y1, sy2))).toFixed(1)}`);
            }
          }
          if (ptsTop.length >= 2) {
            const d = `M${ptsTop[0]} L${ptsTop.slice(1).join(' L')} L${ptsBot.reverse().join(' L')} Z`;
            svg += `<path d="${d}" fill="${demoTeal}" fill-opacity=".18" stroke="none"/>`;
          }
        }
        compiled.forEach((c, idx) => {
          svg += p.path(c.fn, c.color, x0, x1, c.dashed);
          svg += demoText(322, 26 + idx * 14, c.label, c.color, 'end');
        });
        for (const pt of pts) {
          const px = Number(pt.x);
          const py = Number.isFinite(Number(pt.y)) ? Number(pt.y) : compiled[0].fn(px);
          if (Number.isFinite(py) && px >= x0 && px <= x1 && py >= y0 && py <= y1) {
            svg += p.dot(px, py, demoTeal) + (pt.label ? demoText(p.X(px), Math.max(24, p.Y(py) - 8), String(pt.label).slice(0, 12), demoTeal) : '');
          }
        }
        svg += p.line(x, y0, x, y1, 'var(--muted)', '3 3', 1);
        const vals = [];
        compiled.forEach((c, idx) => {
          const y = c.fn(x);
          if (Number.isFinite(y) && y >= y0 && y <= y1) {
            svg += p.dot(x, y, c.color);
            const shortLbl = c.label.includes('=')
              ? (compiled.length > 1 ? c.label.split('=').slice(1).join('=').trim() : c.label.split('=')[0].trim())
              : c.label;
            vals.push(`${shortLbl || ('y' + (idx + 1))}(${roundDemo(x, 2)})=${roundDemo(y, 2)}`);
          }
        });
        if (compiled.length === 1) {
          const h = 1e-4, df = (compiled[0].fn(x + h) - compiled[0].fn(x - h)) / (2 * h);
          if (Number.isFinite(df)) vals.push(`斜率≈${roundDemo(df, 2)}`);
        } else if (compiled.length >= 2) {
          const diff = compiled[0].fn(x) - compiled[1].fn(x);
          if (Number.isFinite(diff)) vals.push(`差值=${roundDemo(diff, 2)}`);
        }
        return diagram(svg, vals.join(' · ') || `x = ${roundDemo(x, 2)}`, caption);
      }
    };
  }

  // 2. Universal 2D Geometry / Vector / Physics Force Diagram Renderer
  if (kind === 'geometry' && Array.isArray(spec.items) && spec.items.length) {
    const items = spec.items.slice(0, 24);
    // Auto-normalize coordinate space cleanly into viewBox (24..316, 18..154)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const collectPt = (x, y) => {
      if (Number.isFinite(x) && Number.isFinite(y)) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    };
    for (const it of items) {
      if (Array.isArray(it.from)) collectPt(Number(it.from[0]), Number(it.from[1]));
      if (Array.isArray(it.to)) collectPt(Number(it.to[0]), Number(it.to[1]));
      if (Number.isFinite(Number(it.cx)) && Number.isFinite(Number(it.cy))) {
        const r = Number(it.r) || 0;
        collectPt(Number(it.cx) - r, Number(it.cy) - r);
        collectPt(Number(it.cx) + r, Number(it.cy) + r);
      }
      if (Number.isFinite(Number(it.x)) && Number.isFinite(Number(it.y))) {
        collectPt(Number(it.x), Number(it.y));
        if (Number.isFinite(Number(it.w)) && Number.isFinite(Number(it.h))) collectPt(Number(it.x) + Number(it.w), Number(it.y) + Number(it.h));
      }
      const polyPts = Array.isArray(it.pts) ? it.pts : (Array.isArray(it.points) ? it.points : null);
      if (polyPts) polyPts.forEach(p => Array.isArray(p) && collectPt(Number(p[0]), Number(p[1])));
    }
    const isDirectSvg = minX >= 0 && maxX <= 345 && minY >= 0 && maxY <= 180 && (maxX > 105 || maxY > 105);
    const isPctCanvas = !isDirectSvg && minX >= 0 && maxX <= 105 && minY >= 0 && maxY <= 105 && (maxX - minX) > 15;
    let sx, sy, sScale;
    if (isDirectSvg) {
      sx = x => Number(x);
      sy = y => Number(y);
      sScale = 1;
    } else if (isPctCanvas) {
      sx = x => 28 + 284 * (Number(x) / 100);
      sy = y => 14 + 144 * (Number(y) / 100);
      sScale = 1.6;
    } else if (Number.isFinite(minX) && maxX > minX) {
      sx = x => 36 + 268 * (Number(x) - minX) / (maxX - minX);
      sy = y => 148 - 122 * (Number(y) - minY) / Math.max(1e-3, maxY - minY);
      sScale = Math.min(268 / (maxX - minX), 122 / Math.max(1e-3, maxY - minY));
    } else {
      sx = x => Number(x);
      sy = y => Number(y);
      sScale = 1;
    }

    const maxStep = Math.max(1, ...items.map(it => Number(it.step) || 0));
    const stepLabels = Array.isArray(spec.steps) && spec.steps.length ? spec.steps : null;
    const totalSteps = Math.max(maxStep, stepLabels ? stepLabels.length : 1);
    const markerSpecs = [
      ['visArrB', demoBlue], ['visArrO', demoOrange], ['visArrT', demoTeal],
      ['visArrR', '#dc2626'], ['visArrG', '#16a34a'], ['visArrP', '#7c3aed'], ['visArrI', 'var(--ink)']
    ];
    const arrowDef = `<defs>${markerSpecs.map(([id, c]) => `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill="${c}"/></marker>`).join('')}</defs>`;
    const markerForColor = c => {
      const hit = markerSpecs.find(([, col]) => col === c);
      return `url(#${hit ? hit[0] : 'visArrB'})`;
    };

    return {
      tabLabel: 'AI 几何受力图',
      title,
      variable: '分步解析',
      min: 1, max: Math.max(1, totalSteps), step: 1, initial: Math.max(1, totalSteps),
      formatVal: v => stepLabels && stepLabels[v - 1] ? String(stepLabels[v - 1]).slice(0, 14) : `第 ${v}/${totalSteps} 步`,
      draw(stepNow) {
        let svg = arrowDef;
        for (const it of items) {
          const st = Number(it.step) || 0;
          if (st > stepNow) continue;
          const isFocus = st > 0 && st === stepNow;
          const col = visColorToken(it.color, isFocus ? demoOrange : demoBlue);
          const sw = isFocus ? 2.6 : 1.8;
          const dash = it.dashed ? '4 3' : '';
          const polyPts = Array.isArray(it.pts) ? it.pts : (Array.isArray(it.points) ? it.points : null);
          if (it.kind === 'polygon' && polyPts && polyPts.length >= 3) {
            const pStr = polyPts.map(p => `${sx(Number(p[0])).toFixed(1)},${sy(Number(p[1])).toFixed(1)}`).join(' ');
            svg += `<polygon points="${pStr}" fill="${col}" fill-opacity=".10" stroke="${col}" stroke-width="${sw}" stroke-dasharray="${dash}"/>`;
            if (it.label) {
              const mx = polyPts.reduce((a, p) => a + sx(Number(p[0])), 0) / polyPts.length;
              const my = polyPts.reduce((a, p) => a + sy(Number(p[1])), 0) / polyPts.length;
              svg += demoText(mx, Math.min(156, my + 12), String(it.label).slice(0, 14), col);
            }
          } else if (it.kind === 'rect' && Number.isFinite(Number(it.x)) && Number.isFinite(Number(it.y))) {
            const rx = sx(Number(it.x)), ry = sy(Number(it.y));
            const rw = Math.abs(sx(Number(it.x) + (Number(it.w) || 20)) - rx);
            const rh = Math.abs(sy(Number(it.y) + (Number(it.h) || 20)) - ry);
            const topY = Math.min(ry, sy(Number(it.y) + (Number(it.h) || 20)));
            svg += `<rect x="${rx.toFixed(1)}" y="${topY.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="4" fill="${col}" fill-opacity=".14" stroke="${col}" stroke-width="${sw}"/>`;
            if (it.label) svg += demoText(rx + rw / 2, topY + rh / 2 + 4, String(it.label).slice(0, 12), col);
          } else if (it.kind === 'circle' && Number.isFinite(Number(it.cx))) {
            const cx = sx(Number(it.cx)), cy = sy(Number(it.cy)), r = Math.max(3, Math.min(70, (Number(it.r) || 5) * sScale));
            svg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${col}" fill-opacity="${r <= 7 ? '.9' : '.10'}" stroke="${col}" stroke-width="${sw}" stroke-dasharray="${dash}"/>`;
            if (it.label) svg += demoText(cx, Math.max(16, cy - r - 5), String(it.label).slice(0, 12), col);
          } else if (['segment', 'line', 'vector', 'arrow'].includes(it.kind) && Array.isArray(it.from) && Array.isArray(it.to)) {
            const x1 = sx(Number(it.from[0])), y1 = sy(Number(it.from[1]));
            const x2 = sx(Number(it.to[0])), y2 = sy(Number(it.to[1]));
            const hasArr = it.arrow || it.kind === 'vector' || it.kind === 'arrow';
            const mk = hasArr ? markerForColor(col) : '';
            svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${sw}" stroke-dasharray="${dash}" ${mk ? `marker-end="${mk}"` : ''}/>`;
            if (it.label) {
              const dx = x2 - x1, dy = y2 - y1;
              const len = Math.hypot(dx, dy) || 1;
              const lx = hasArr ? (x2 + (dx / len) * 14) : ((x1 + x2) / 2);
              const ly = hasArr ? (y2 + (dy / len) * 10 + 4) : ((y1 + y2) / 2 - 7);
              svg += demoText(Math.max(24, Math.min(316, lx)), Math.max(16, Math.min(164, ly)), String(it.label).slice(0, 14), col);
            }
          } else if (it.kind === 'point' && Number.isFinite(Number(it.x))) {
            const px = sx(Number(it.x)), py = sy(Number(it.y));
            svg += demoDot(px, py, col, isFocus ? 5.5 : 4.2);
            if (it.label) svg += demoText(px, Math.max(16, py - 8), String(it.label).slice(0, 12), col);
          }
        }
        const curLbl = stepLabels && stepLabels[stepNow - 1] ? String(stepLabels[stepNow - 1]) : `步骤 ${stepNow} / ${totalSteps}`;
        return diagram(svg, curLbl, caption);
      }
    };
  }

  // 3. Universal Block Diagram / Signal Flow / Algorithm Flowchart Renderer
  if (kind === 'flow' && Array.isArray(spec.nodes) && spec.nodes.length >= 2) {
    const rawNodes = spec.nodes.slice(0, 8).map((n, i) => ({
      id: String(n?.id || ('n' + i)),
      label: String(n?.label || n?.title || ('节点' + (i + 1))).slice(0, 12),
      sub: String(n?.sub || '').slice(0, 12),
      note: String(n?.note || '').slice(0, 60),
      row: n?.row !== undefined ? (Number(n.row) === 1 ? 1 : 0) : null,
      idx: i,
    }));
    const edges = Array.isArray(spec.edges) ? spec.edges.slice(0, 12) : [];
    const hasExplicitRows = rawNodes.some(n => n.row !== null);
    const hasLoopBack = edges.some(e => {
      const fi = rawNodes.findIndex(n => n.id === String(e?.from));
      const ti = rawNodes.findIndex(n => n.id === String(e?.to));
      return fi > ti && ti >= 0;
    });
    const nodes = rawNodes.map((n, i) => {
      if (hasExplicitRows) return { ...n, row: n.row === 1 ? 1 : 0 };
      if (rawNodes.length >= 4) {
        const split = Math.ceil(rawNodes.length / 2);
        return { ...n, row: i < split ? 0 : 1 };
      }
      return { ...n, row: 0 };
    });
    const r0 = nodes.filter(n => n.row === 0);
    const r1Raw = nodes.filter(n => n.row === 1);
    // Reverse bottom row when forming a closed loop so edges flow clockwise without crossing!
    const r1 = (!hasExplicitRows && hasLoopBack && r1Raw.length >= 2) ? [...r1Raw].reverse() : r1Raw;
    const pos = new Map();
    const layoutRow = (arr, y) => {
      const n = arr.length;
      if (!n) return;
      const gap = n <= 3 ? 40 : 24;
      const bw = Math.min(76, Math.floor((316 - (n - 1) * gap) / n));
      const total = n * bw + (n - 1) * gap;
      const startX = (340 - total) / 2;
      arr.forEach((nd, i) => pos.set(nd.id, { cx: startX + i * (bw + gap) + bw / 2, cy: y, w: bw, h: nd.sub ? 38 : 32 }));
    };
    layoutRow(r0, r1.length ? 46 : 84);
    layoutRow(r1, 130);

    return {
      tabLabel: 'AI 框图流程',
      title,
      variable: '链路步骤',
      min: 1, max: nodes.length, step: 1, initial: 1,
      formatVal: v => `${v}/${nodes.length} · ${nodes[v - 1].label.slice(0, 8)}`,
      draw(stepNow) {
        let svg = `<defs><marker id="visFlowA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill="${demoBlue}"/></marker><marker id="visFlowO" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill="${demoOrange}"/></marker></defs>`;
        const activeId = nodes[stepNow - 1].id;
        for (const e of edges) {
          const a = pos.get(String(e?.from)), b = pos.get(String(e?.to));
          if (!a || !b) continue;
          const hot = String(e.from) === activeId || String(e.to) === activeId;
          const col = hot ? demoOrange : demoBlue;
          const mk = `url(#${hot ? 'visFlowO' : 'visFlowA'})`;
          const sameRow = Math.abs(a.cy - b.cy) < 10;
          if (sameRow && Math.abs(a.cx - b.cx) > a.w + 50) {
            // Non-adjacent jump on same row -> smooth arc underneath
            const x1 = a.cx, y1 = a.cy + a.h / 2;
            const x2 = b.cx, y2 = b.cy + b.h / 2 + 2;
            const cyCurve = Math.min(162, Math.max(y1, y2) + 34);
            svg += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)} ${cyCurve.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${col}" stroke-width="${hot ? 2.2 : 1.5}" stroke-dasharray="${e.dashed ? '4 3' : ''}" marker-end="${mk}"/>`;
            if (e.label) svg += demoText((x1 + x2) / 2, cyCurve - 6, String(e.label).slice(0, 10), col);
          } else {
            const dx = b.cx - a.cx, dy = b.cy - a.cy;
            const horiz = sameRow || Math.abs(dx) > Math.abs(dy) * 1.4;
            const x1 = a.cx + (horiz ? Math.sign(dx) * (a.w / 2) : 0);
            const y1 = a.cy + (horiz ? 0 : Math.sign(dy) * (a.h / 2));
            const x2 = b.cx - (horiz ? Math.sign(dx) * (b.w / 2 + 2) : 0);
            const y2 = b.cy - (horiz ? 0 : Math.sign(dy) * (b.h / 2 + 2));
            svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${hot ? 2.3 : 1.5}" stroke-dasharray="${e.dashed ? '4 3' : ''}" marker-end="${mk}"/>`;
            if (e.label) {
              const mx = (x1 + x2) / 2;
              const my = horiz ? (y1 - 10) : ((y1 + y2) / 2 + 4);
              const shiftX = horiz ? 0 : (dx >= 0 ? 22 : -22);
              svg += `<text x="${(mx + shiftX).toFixed(1)}" y="${my.toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${col}">${esc(String(e.label).slice(0, 7))}</text>`;
            }
          }
        }
        nodes.forEach((nd, i) => {
          const p = pos.get(nd.id);
          const hot = i + 1 === stepNow;
          const col = hot ? demoOrange : demoBlue;
          svg += `<rect x="${(p.cx - p.w / 2).toFixed(1)}" y="${(p.cy - p.h / 2).toFixed(1)}" width="${p.w}" height="${p.h}" rx="9" fill="${hot ? demoOrange : 'var(--card)'}" fill-opacity="${hot ? '.16' : '1'}" stroke="${col}" stroke-width="${hot ? 2.4 : 1.4}"/>`
            + `<text x="${p.cx.toFixed(1)}" y="${(nd.sub ? p.cy - 2 : p.cy + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="${col}">${esc(nd.label)}</text>`
            + (nd.sub ? `<text x="${p.cx.toFixed(1)}" y="${(p.cy + 12).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="var(--muted)">${esc(nd.sub)}</text>` : '');
        });
        const cur = nodes[stepNow - 1];
        return diagram(svg, `当前环节：${cur.label}${cur.sub ? ' (' + cur.sub + ')' : ''}`, cur.note || caption);
      }
    };
  }

  // 4. Universal Concept Map / Timeline / Comparison Pillars Renderer (Humanities / CS / Medicine / Economics)
  if (kind === 'concept' && Array.isArray(spec.items) && spec.items.length >= 2) {
    const items = spec.items.slice(0, 6).map((it, i) => ({
      title: String(it?.title || it?.label || ('要点' + (i + 1))).slice(0, 14),
      sub: String(it?.sub || it?.desc || '').slice(0, 36),
      note: String(it?.note || it?.desc || '').slice(0, 100),
      value: Number.isFinite(Number(it?.value)) ? Math.max(0, Math.min(100, Number(it.value))) : null,
      color: it?.color ? visColorToken(it.color, demoBlue) : null,
    }));
    const layout = String(spec.layout || 'timeline').toLowerCase();
    const hub = String(spec.hub || title).slice(0, 8);

    return {
      tabLabel: layout === 'timeline' ? 'AI 时序轴' : (layout === 'radial' ? 'AI 概念星图' : 'AI 对比图谱'),
      title,
      variable: '要点切换',
      min: 1, max: items.length, step: 1, initial: 1,
      formatVal: v => items[v - 1].title.slice(0, 10),
      draw(idx) {
        let svg = '';
        if (layout === 'radial') {
          const cx = 170, cy = 88, R = 52;
          svg += `<circle cx="${cx}" cy="${cy}" r="26" fill="${demoBlue}" fill-opacity=".14" stroke="${demoBlue}" stroke-width="2"/>`
            + demoText(cx, cy + 4, hub, demoBlue);
          items.forEach((it, i) => {
            const ang = -Math.PI / 2 + i * 2 * Math.PI / items.length;
            const cos = Math.cos(ang), sin = Math.sin(ang);
            const x = cx + R * cos, y = cy + R * sin;
            const act = i + 1 === idx, c = act ? demoOrange : (it.color || demoTeal);
            let tx = x, ty = y + 4, anchor = 'middle';
            if (cos > 0.45) { anchor = 'start'; tx = x + 11; ty = y + 4; }
            else if (cos < -0.45) { anchor = 'end'; tx = x - 11; ty = y + 4; }
            else if (sin < 0) { anchor = 'middle'; tx = x; ty = y - 13; }
            else { anchor = 'middle'; tx = x; ty = y + 20; }
            svg += demoLine(cx + 26 * cos, cy + 26 * sin, x, y, c, act ? 2.4 : 1.3)
              + demoDot(x, y, c, act ? 7 : 5)
              + demoText(tx, ty, it.title.slice(0, 8), c, anchor);
          });
        } else if (layout === 'compare') {
          const n = items.length;
          const cw = Math.min(96, Math.floor((316 - (n - 1) * 10) / n));
          const sx = (340 - (n * cw + (n - 1) * 10)) / 2;
          items.forEach((it, i) => {
            const x = sx + i * (cw + 10), act = i + 1 === idx, c = act ? demoOrange : (it.color || demoBlue);
            const topY = act ? 20 : 28, h = act ? 124 : 112;
            svg += `<rect x="${x.toFixed(1)}" y="${topY}" width="${cw}" height="${h}" rx="12" fill="${act ? demoOrange : 'var(--card)'}" fill-opacity="${act ? '.12' : '1'}" stroke="${c}" stroke-width="${act ? 2.3 : 1.3}"/>`
              + `<text x="${(x + cw / 2).toFixed(1)}" y="${topY + 24}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${c}">${esc(it.title.slice(0, 8))}</text>`;
            if (it.value !== null) {
              const barW = cw - 20, fillW = Math.max(4, barW * it.value / 100);
              svg += `<rect x="${(x + 10).toFixed(1)}" y="${topY + 38}" width="${barW}" height="7" rx="3.5" fill="var(--border)"/>`
                + `<rect x="${(x + 10).toFixed(1)}" y="${topY + 38}" width="${fillW.toFixed(1)}" height="7" rx="3.5" fill="${c}"/>`
                + `<text x="${(x + cw / 2).toFixed(1)}" y="${topY + 60}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c}">${it.value}%</text>`;
            }
            if (it.sub) {
              const parts = it.sub.split(/[·,，\s]+/).filter(Boolean);
              const line1 = (parts[0] || it.sub).slice(0, 8);
              const line2 = (parts.slice(1).join(' ') || (it.sub.length > 8 ? it.sub.slice(8, 16) : '')).slice(0, 8);
              const baseY = it.value !== null ? topY + 80 : topY + 58;
              svg += `<text x="${(x + cw / 2).toFixed(1)}" y="${baseY}" text-anchor="middle" font-size="9.5" fill="var(--muted)">${esc(line1)}</text>`;
              if (line2) svg += `<text x="${(x + cw / 2).toFixed(1)}" y="${baseY + 14}" text-anchor="middle" font-size="9.5" fill="var(--muted)">${esc(line2)}</text>`;
            }
          });
        } else {
          // timeline
          svg += demoLine(28, 76, 312, 76, 'var(--border)', 3);
          const n = items.length;
          const activeX = 44 + (252 * (idx - 1) / Math.max(1, n - 1));
          svg += demoLine(28, 76, activeX, 76, demoBlue, 3);
          items.forEach((it, i) => {
            const x = 44 + (252 * i / Math.max(1, n - 1));
            const act = i + 1 === idx, c = act ? demoOrange : (i + 1 < idx ? demoBlue : 'var(--muted)');
            svg += demoDot(x, 76, c, act ? 8 : 5.5)
              + demoText(x, i % 2 === 0 ? 52 : 106, it.title.slice(0, 9), c);
          });
          const cur = items[idx - 1];
          if (cur.sub) svg += demoText(170, 144, cur.sub.slice(0, 28), demoBlue);
        }
        const cur = items[idx - 1];
        return diagram(svg, `${idx}/${items.length} · ${cur.title}`, cur.note || cur.sub || caption);
      }
    };
  }
  return null;
}

function buildQuestionVisualSpecs(q, subjectId) {
  if (!q) return [];
  const specs = [];
  const seenTitle = new Set();
  const addSpec = (spec, tabLabel) => {
    if (!spec || !spec.title || seenTitle.has(spec.title)) return;
    seenTitle.add(spec.title);
    specs.push({ ...spec, tabLabel: tabLabel || spec.tabLabel || spec.title.slice(0, 8) });
  };

  // 0. Priority #1: AI-generated declarative visualSpec attached directly to imported/custom questions!
  if (q.visualSpec && typeof q.visualSpec === 'object') {
    const customLab = buildCustomVisualSpecLab(q.visualSpec);
    if (customLab) addSpec(customLab, customLab.tabLabel);
  }

  const topics = typeof questionTopics === 'function' ? questionTopics(q) : [];
  const fullText = [q.stem, q.hint, q.explanation, ...topics].filter(Boolean).join('\n');
  const isControl = /control|自控|816/i.test(String(subjectId || '')) || /传递函数|根轨迹|劳斯|奈奎斯特|阻尼比|超调量|伯德图|Bode|信号流图|香农/i.test(fullText);
  const isPolitics = /politics|政治|马原|毛中特|习思想|史纲|思修/i.test(String(subjectId || '') + ' ' + fullText);

  // 1. Concrete extracted 1-function or 2-function plot from the actual question (highest priority for Math/STEM!)
  if (!isPolitics) {
    const fnLab = buildFunctionVisualLab(q);
    if (fnLab) addSpec(fnLab, fnLab.tabLabel);
  }

  // 2. Automatic Control 816 tailored visualizers (Transfer Function block diagram + Bode + existing Control labs)
  if (isControl) {
    if (/传递函数|闭环|开环|结构图|方框图|稳态误差|G\(s\)|\\Phi\(s\)/i.test(fullText)) {
      addSpec(buildTransferFunctionLab(q), '传函与响应图');
    }
    if (/伯德图|波特图|Bode|低频段斜率|系统型别/i.test(fullText)) {
      addSpec(buildBodeLab(), 'Bode 图斜率');
    }
  }

  // 3. Dedicated Extremum / 1-or-2 Function Max-Min visualizer when no concrete formula was parsed
  if (!isPolitics && !specs.length && /最值|最大值|最小值|极值|极大值|极小值|驻点|凹凸|拐点/i.test(fullText)) {
    addSpec(buildExtremumConceptLab(q), '极值最值原理');
  }

  // 4. Match against rich conceptLabs (all 25+ interactive Math & Control labs)
  for (const t of topics) {
    if (specs.length >= 2) break;
    const lab = conceptLabs.get(t);
    if (lab) {
      const labels = { '线性方程组': '常数 t', '微分方程': '衰减系数 k', '拉普拉斯变换': '变换变量 s', '幂函数求导': '横距 h' };
      addSpec({
        ...lab,
        variable: labels[t] || lab.variable,
        exampleTopic: t,
        full: lab === conceptLabs.get('导数') ? (t === '绝对值函数' ? 'absolute' : 'square') : null
      }, t.slice(0, 7));
    }
  }
  if (specs.length < 2) {
    const aliasHit = demoAliases.find(([re]) => re.test(fullText));
    if (aliasHit && conceptLabs.has(aliasHit[1])) {
      addSpec({ ...conceptLabs.get(aliasHit[1]), exampleTopic: aliasHit[1] }, aliasHit[1].slice(0, 7));
    }
  }

  // 5. Politics / Humanities / Textbook visualizers (or fallback if STEM question didn't match a specific plot)
  if (isPolitics || specs.length === 0) {
    const humLab = buildPoliticsVisualLab(q, topics);
    if (humLab) addSpec(humLab, humLab.tabLabel || '原理解析图');
  }

  return specs.slice(0, 2);
}

const _qVisualRegistry = new Map();
let _qVisualSeq = 0;

const Q3D_COLORS = {
  blue:   { stroke: '#2563EB', fill: [37, 99, 235] },
  teal:   { stroke: '#0D9488', fill: [13, 148, 136] },
  orange: { stroke: '#EA580C', fill: [234, 88, 12] },
  amber:  { stroke: '#D97706', fill: [217, 119, 6] },
  red:    { stroke: '#DC2626', fill: [220, 38, 38] },
  purple: { stroke: '#7C3AED', fill: [124, 58, 237] },
  green:  { stroke: '#16A34A', fill: [22, 163, 74] },
};

function format3DTitleHtml(rawTitle) {
  const clean = String(rawTitle || '')
    .replace(/\s*[（(]\s*3D\s*[)）]\s*/gi, '')
    .replace(/^3D\s+/i, '')
    .trim();
  const parts = clean.split(/\s*·\s*/);
  if (parts.length >= 2) {
    const main = parts[0].trim();
    const sub = parts.slice(1).join(' · ').trim();
    return `<span class="q3d-title-main">${esc(main)}</span><span class="q3d-title-sub">${esc(sub)}</span>`;
  }
  return `<span class="q3d-title-main">${esc(clean)}</span>`;
}

function mount3DSpec(box, spec, opts = {}) {
  if (!box || !spec?.spec3d) return;
  if (typeof box.__stopDemo === 'function') box.__stopDemo();
  const s3d = spec.spec3d;
  const sliderCfg = s3d.slider || null;
  const initS = sliderCfg ? Number(sliderCfg.initial ?? 0) : 0;
  const inWall = !!opts.inWall;
  const toggle2DHtml = typeof opts.onToggle2D === 'function'
    ? `<button type="button" class="q3d-mode-btn" data-toggle2d title="切换回 2D 平面原理图">📐 切平面</button>`
    : '';
  const hasReadout = typeof s3d.readout === 'function';
  const sliderHtml = sliderCfg
    ? (inWall && hasReadout
      ? `<div class="demo-slider q3d-slider-clean"><input type="range" aria-label="${esc(sliderCfg.label || '参数')}" min="${sliderCfg.min}" max="${sliderCfg.max}" step="${sliderCfg.step || 0.1}" value="${initS}"><output class="q3d-slider-val">${initS}</output><button type="button" data-reset3d>复位</button></div>`
      : `<div class="demo-slider"><label>${esc(sliderCfg.label || '切面参数')}<output>${initS}</output><input type="range" min="${sliderCfg.min}" max="${sliderCfg.max}" step="${sliderCfg.step || 0.1}" value="${initS}"></label><button type="button" data-reset3d>复位</button></div>`)
    : '';

  box.innerHTML = `
    <div class="demo-top">
      <b class="q3d-title">${format3DTitleHtml(spec.title)}</b>
      <div class="q3d-top-acts">
        ${toggle2DHtml}
        <span class="q3d-zoom-pill" data-zoom3d>100%</span>
        <button type="button" class="q3d-top-mini" data-resetview3d title="复位视角、位置与缩放">复位</button>
        <button type="button" data-spin3d>旋转</button>
      </div>
    </div>
    <div class="q3d-stage">
      <canvas class="q3d-canvas" aria-label="${esc(spec.title)}"></canvas>
    </div>
    <div class="q3d-hud">
      <div class="q3d-views">
        <button type="button" class="q3d-btn active" data-v3d="iso">等轴测</button>
        <button type="button" class="q3d-btn" data-v3d="top">俯视 XY</button>
        <button type="button" class="q3d-btn" data-v3d="front">正视 XZ</button>
        <button type="button" class="q3d-btn" data-v3d="side">侧视 YZ</button>
      </div>
    </div>
    ${sliderHtml}
    ${hasReadout ? `<b class="demo-value q3d-readout" data-readout3d></b>` : ''}
    ${(!inWall && spec.caption) ? `<p class="demo-note">${esc(spec.caption)}</p>` : ''}`;

  const canvas = box.querySelector('.q3d-canvas');
  const stage = box.querySelector('.q3d-stage');
  const spinBtn = box.querySelector('[data-spin3d]');
  const zoomPill = box.querySelector('[data-zoom3d]');
  const resetViewBtn = box.querySelector('[data-resetview3d]');
  const readoutEl = box.querySelector('[data-readout3d]');
  const toggle2DBtn = box.querySelector('[data-toggle2d]');
  if (toggle2DBtn && typeof opts.onToggle2D === 'function') {
    toggle2DBtn.onclick = e => { e.stopPropagation(); stopSpin(); opts.onToggle2D(); };
  }
  const sliderEl = box.querySelector('.demo-slider input');
  const sliderOut = box.querySelector('.demo-slider output');
  const resetBtn = box.querySelector('[data-reset3d]');
  const viewBtns = [...box.querySelectorAll('[data-v3d]')];

  const defaultYaw = ((s3d.camera?.yaw ?? 38) * Math.PI) / 180;
  const defaultPitch = ((s3d.camera?.pitch ?? 24) * Math.PI) / 180;
  let yaw = defaultYaw;
  let pitch = defaultPitch;
  let panX = 0;
  let panY = 0;
  let zoom = 1.0;
  let paramS = initS;
  let spinning = false;
  let rafId = 0;

  const compileCoord = v => (typeof v === 'string' ? (compileSafeMathExpr(v, ['s']) || (() => 0)) : () => (Number(v) || 0));
  const compileVec3 = arr => (Array.isArray(arr) ? [compileCoord(arr[0]), compileCoord(arr[1]), compileCoord(arr[2])] : [() => 0, () => 0, () => 0]);

  const objs = (s3d.objects || []).map(o => {
    const col = Q3D_COLORS[String(o.color || 'blue').toLowerCase()] || Q3D_COLORS.blue;
    const kind = String(o.kind || '').toLowerCase();
    if (kind === 'revolution') {
      return { ...o, kind, col, rFn: compileSafeMathExpr(o.rExpr || '1', ['t', 'z', 'x', 'y', 's']) };
    }
    if (kind === 'surface') {
      return { ...o, kind, col, zFn: compileSafeMathExpr(o.expr || '0', ['x', 'y', 'z', 't', 's']) };
    }
    if (kind === 'curve') {
      return {
        ...o, kind, col,
        xFn: compileSafeMathExpr(o.xExpr || '0', ['t', 's', 'x', 'y', 'z']),
        yFn: compileSafeMathExpr(o.yExpr || '0', ['t', 's', 'x', 'y', 'z']),
        zFn: compileSafeMathExpr(o.zExpr || '0', ['t', 's', 'x', 'y', 'z']),
      };
    }
    if (kind === 'polygon' && Array.isArray(o.pts)) {
      return { ...o, kind, col, ptFns: o.pts.map(compileVec3) };
    }
    if ((kind === 'vector' || kind === 'segment') && Array.isArray(o.from) && Array.isArray(o.to)) {
      return { ...o, kind, col, fromFns: compileVec3(o.from), toFns: compileVec3(o.to) };
    }
    if (kind === 'point' && Array.isArray(o.pos)) {
      return { ...o, kind, col, posFns: compileVec3(o.pos) };
    }
    return { ...o, kind, col };
  });

  const dom = Array.isArray(s3d.domain) && s3d.domain.length === 2 ? s3d.domain : [-2.8, 2.8];
  const worldSpan = Math.max(2, Number(dom[1]) - Number(dom[0]));
  const zScale = Number(s3d.zScale) > 0 ? Number(s3d.zScale) : 1;

  function project(x, y, z, w, h) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const zs = z * zScale;
    const x1 = x * cy - y * sy;
    const y1 = x * sy + y * cy;
    const z2 = zs * cp - y1 * sp;
    const depth = y1 * cp + zs * sp;
    const fov = worldSpan * 2.75;
    const scale = (Math.min(w, h) * 0.38 * zoom) / (worldSpan * 0.54) * (fov / Math.max(0.8, fov - depth * 0.38));
    return { sx: w * 0.52 + panX + x1 * scale, sy: h * 0.58 + panY - z2 * scale, depth };
  }

  function updateZoomPill() {
    if (zoomPill) zoomPill.textContent = Math.round(zoom * 100) + '%';
  }
  function updateReadout() {
    if (readoutEl && typeof s3d.readout === 'function') {
      try { readoutEl.textContent = String(s3d.readout(paramS) || ''); } catch {}
    }
  }

  function render3D() {
    if (!canvas.isConnected) { stopSpin(); return; }
    const rect = stage.getBoundingClientRect();
    const cssW = Math.max(200, Math.round(rect.width || 300));
    const cssH = Math.max(190, Math.round(rect.height || (window.innerWidth <= 520 ? 224 : 252)));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const isDark = document.body.classList.contains('dark');
    const axisCol = isDark ? 'rgba(148,163,184,0.55)' : 'rgba(71,85,105,0.48)';
    const labelCol = isDark ? '#e2e8f0' : '#1e293b';
    const prims = [];

    const pushSeg = (a, b, stroke, lw = 1.5, dash = null, arrow = false, label = '') => {
      const p1 = project(a[0], a[1], a[2], cssW, cssH);
      const p2 = project(b[0], b[1], b[2], cssW, cssH);
      prims.push({ type: 'seg', depth: (p1.depth + p2.depth) / 2, p1, p2, stroke, lw, dash, arrow, label });
    };

    const axLen = worldSpan * 0.56;
    const axLbls = Array.isArray(s3d.axes) && s3d.axes.length === 3 ? s3d.axes : ['x', 'y', 'z'];
    pushSeg([-axLen * 0.65, 0, 0], [axLen, 0, 0], axisCol, 1.2, null, true, axLbls[0]);
    pushSeg([0, -axLen * 0.65, 0], [0, axLen, 0], axisCol, 1.2, null, true, axLbls[1]);
    pushSeg([0, 0, (-axLen * 0.35) / zScale], [0, 0, axLen / zScale], axisCol, 1.2, null, true, axLbls[2]);

    for (const o of objs) {
      const [cr, cg, cb] = o.col.fill;
      const alpha = Number.isFinite(Number(o.alpha)) ? Number(o.alpha) : 0.24;

      if (o.kind === 'revolution' && o.rFn) {
        const axis = String(o.axis || 'z').toLowerCase();
        const zr = Array.isArray(o.zRange || o.range) ? (o.zRange || o.range) : [-1, 2.5];
        const z0 = Number(zr[0]), z1 = Number(zr[1]);
        const nz = 12, nt = 24;
        const grid = [];
        for (let i = 0; i <= nz; i++) {
          const u = z0 + (z1 - z0) * (i / nz);
          const rVal = Math.max(0, Number(o.rFn(u, u, u, u, paramS)) || 0);
          const ring = [];
          for (let j = 0; j <= nt; j++) {
            const th = (j / nt) * Math.PI * 2;
            const c = Math.cos(th), sn = Math.sin(th);
            const pt = axis === 'x' ? [u, rVal * c, rVal * sn]
              : (axis === 'y' ? [rVal * c, u, rVal * sn] : [rVal * c, rVal * sn, u]);
            ring.push(project(pt[0], pt[1], pt[2], cssW, cssH));
          }
          grid.push(ring);
        }
        for (let i = 0; i < nz; i++) {
          for (let j = 0; j < nt; j++) {
            const p00 = grid[i][j], p10 = grid[i + 1][j], p11 = grid[i + 1][j + 1], p01 = grid[i][j + 1];
            const depth = (p00.depth + p10.depth + p11.depth + p01.depth) / 4;
            const shade = 0.78 + 0.22 * Math.sin((j / nt) * Math.PI * 2 + 0.7);
            prims.push({
              type: 'poly', depth,
              pts: [p00, p10, p11, p01],
              fill: `rgba(${Math.round(cr * shade)},${Math.round(cg * shade)},${Math.round(cb * shade)},${alpha})`,
              stroke: (i % 3 === 0 || j % 4 === 0) ? `rgba(${cr},${cg},${cb},0.42)` : `rgba(${cr},${cg},${cb},0.16)`,
              lw: (i === 0 || i === nz - 1) ? 1.2 : 0.7
            });
          }
        }
        if (o.caps) {
          for (const endIdx of [0, nz]) {
            const ringPts = grid[endIdx].slice(0, nt);
            const depth = ringPts.reduce((acc, p) => acc + p.depth, 0) / ringPts.length;
            prims.push({
              type: 'poly', depth, pts: ringPts,
              fill: `rgba(${cr},${cg},${cb},${Math.min(0.45, alpha + 0.1)})`,
              stroke: `rgba(${cr},${cg},${cb},0.65)`, lw: 1.4
            });
          }
        }
      } else if (o.kind === 'surface' && o.zFn) {
        const xr = Array.isArray(o.xRange) ? o.xRange : dom;
        const yr = Array.isArray(o.yRange) ? o.yRange : dom;
        const n = 13;
        const grid = [];
        for (let i = 0; i <= n; i++) {
          const xv = Number(xr[0]) + (Number(xr[1]) - Number(xr[0])) * (i / n);
          const row = [];
          for (let j = 0; j <= n; j++) {
            const yv = Number(yr[0]) + (Number(yr[1]) - Number(yr[0])) * (j / n);
            let zv = o.zFn(xv, yv, 0, 0, paramS);
            if (!Number.isFinite(zv)) { row.push(null); continue; }
            const zCap = (worldSpan * 1.4) / zScale;
            zv = Math.max(-zCap, Math.min(zCap, zv));
            row.push({ proj: project(xv, yv, zv, cssW, cssH), zv: zv * zScale });
          }
          grid.push(row);
        }
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
            if (!a || !b || !c || !d) continue;
            const depth = (a.proj.depth + b.proj.depth + c.proj.depth + d.proj.depth) / 4;
            const zAvg = (a.zv + b.zv + c.zv + d.zv) / 4;
            const boost = Math.max(0.7, Math.min(1.25, 0.92 + zAvg * 0.08));
            prims.push({
              type: 'poly', depth,
              pts: [a.proj, b.proj, c.proj, d.proj],
              fill: `rgba(${Math.min(255, Math.round(cr * boost))},${Math.min(255, Math.round(cg * boost))},${Math.min(255, Math.round(cb * boost))},${alpha})`,
              stroke: `rgba(${cr},${cg},${cb},0.46)`, lw: 0.8
            });
          }
        }
      } else if (o.kind === 'polygon' && Array.isArray(o.ptFns) && o.ptFns.length >= 3) {
        const pts = o.ptFns.map(fns => project(fns[0](paramS), fns[1](paramS), fns[2](paramS), cssW, cssH));
        const depth = pts.reduce((acc, p) => acc + p.depth, 0) / pts.length;
        prims.push({
          type: 'poly', depth, pts,
          fill: `rgba(${cr},${cg},${cb},${alpha})`,
          stroke: o.col.stroke, lw: 1.8
        });
      } else if (o.kind === 'curve' && o.xFn && o.yFn && o.zFn) {
        const tr = Array.isArray(o.tRange) ? o.tRange : [0, Math.PI * 2];
        const steps = 64;
        const lw = Number(o.width) || 3.0;
        let prev = null;
        for (let i = 0; i <= steps; i++) {
          const tv = Number(tr[0]) + (Number(tr[1]) - Number(tr[0])) * (i / steps);
          const xv = o.xFn(tv, paramS, 0, 0, 0);
          const yv = o.yFn(tv, paramS, 0, 0, 0);
          const zv = o.zFn(tv, paramS, 0, 0, 0);
          if (!Number.isFinite(xv) || !Number.isFinite(yv) || !Number.isFinite(zv)) { prev = null; continue; }
          const cur = project(xv, yv, zv, cssW, cssH);
          if (prev) {
            prims.push({ type: 'seg', depth: (prev.depth + cur.depth) / 2 + 0.15, p1: prev, p2: cur, stroke: o.col.stroke, lw, arrow: false });
          }
          prev = cur;
        }
      } else if ((o.kind === 'vector' || o.kind === 'segment') && o.fromFns && o.toFns) {
        if (o.skipNearZero && Math.abs(paramS) < o.skipNearZero) continue;
        const a = o.fromFns.map(fn => fn(paramS));
        const b = o.toFns.map(fn => fn(paramS));
        if (a.every(Number.isFinite) && b.every(Number.isFinite)) {
          pushSeg(a, b, o.col.stroke, 2.5, o.dashed ? [4, 3] : null, o.kind === 'vector', o.label || '');
        }
      } else if (o.kind === 'point' && o.posFns) {
        if (o.skipNearZero && Math.abs(paramS) < o.skipNearZero) continue;
        const px = o.posFns[0](paramS), py = o.posFns[1](paramS), pz = o.posFns[2](paramS);
        if (Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz)) {
          const p = project(px, py, pz, cssW, cssH);
          prims.push({ type: 'pt', depth: p.depth + 0.35, p, stroke: o.col.stroke, r: Number(o.size) || 4.8, label: o.label || '' });
        }
      }
    }

    prims.sort((a, b) => a.depth - b.depth);
    const placedLabels = [];
    const drawTag = (text, rawX, rawY, color, isAxis = false) => {
      ctx.font = '700 11px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(text).width;
      const th = 13;
      let tx = Math.max(6, Math.min(cssW - tw - 8, rawX));
      let ty = Math.max(15, Math.min(cssH - 6, rawY));
      if (!isAxis) {
        const collides = (x, y) => placedLabels.some(b => x < b.x + b.w + 3 && x + tw + 3 > b.x && y - th < b.y + 2 && y > b.y - b.h - 2);
        if (collides(tx, ty)) {
          for (const dy of [-14, 14, -28, 28, -42, 42]) {
            const ny = Math.max(15, Math.min(cssH - 6, ty + dy));
            if (!collides(tx, ny)) { ty = ny; break; }
          }
        }
        placedLabels.push({ x: tx, y: ty, w: tw, h: th });
        ctx.fillStyle = isDark ? 'rgba(15,23,42,0.78)' : 'rgba(255,255,255,0.86)';
        ctx.fillRect(tx - 3, ty - 10, tw + 6, th);
      }
      ctx.fillStyle = color;
      ctx.fillText(text, tx, ty);
    };

    for (const pr of prims) {
      if (pr.type === 'poly') {
        ctx.beginPath();
        ctx.moveTo(pr.pts[0].sx, pr.pts[0].sy);
        for (let i = 1; i < pr.pts.length; i++) ctx.lineTo(pr.pts[i].sx, pr.pts[i].sy);
        ctx.closePath();
        ctx.fillStyle = pr.fill;
        ctx.fill();
        if (pr.stroke) {
          ctx.strokeStyle = pr.stroke;
          ctx.lineWidth = pr.lw || 0.8;
          ctx.stroke();
        }
      } else if (pr.type === 'seg') {
        ctx.save();
        ctx.beginPath();
        if (pr.dash) ctx.setLineDash(pr.dash);
        ctx.moveTo(pr.p1.sx, pr.p1.sy);
        ctx.lineTo(pr.p2.sx, pr.p2.sy);
        ctx.strokeStyle = pr.stroke;
        ctx.lineWidth = pr.lw || 1.5;
        ctx.lineCap = 'round';
        ctx.stroke();
        if (pr.arrow) {
          const dx = pr.p2.sx - pr.p1.sx, dy = pr.p2.sy - pr.p1.sy;
          const len = Math.hypot(dx, dy);
          if (len > 4) {
            const ang = Math.atan2(dy, dx), sz = 6.5;
            ctx.beginPath();
            ctx.moveTo(pr.p2.sx, pr.p2.sy);
            ctx.lineTo(pr.p2.sx - sz * Math.cos(ang - 0.45), pr.p2.sy - sz * Math.sin(ang - 0.45));
            ctx.lineTo(pr.p2.sx - sz * Math.cos(ang + 0.45), pr.p2.sy - sz * Math.sin(ang + 0.45));
            ctx.closePath();
            ctx.fillStyle = pr.stroke;
            ctx.fill();
          }
        }
        if (pr.label) {
          drawTag(pr.label, pr.p2.sx + 5, pr.p2.sy + 3, pr.stroke === axisCol ? labelCol : pr.stroke, pr.stroke === axisCol);
        }
        ctx.restore();
      } else if (pr.type === 'pt') {
        const r = pr.r || 4.8;
        ctx.beginPath();
        ctx.arc(pr.p.sx, pr.p.sy, r, 0, Math.PI * 2);
        ctx.fillStyle = pr.stroke;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = isDark ? '#0f172a' : '#ffffff';
        ctx.stroke();
        if (pr.label) {
          drawTag(pr.label, pr.p.sx + r + 4, pr.p.sy - 3, pr.stroke, false);
        }
      }
    }

    const legendObjs = objs.filter(o => o.label && o.kind !== 'vector' && o.kind !== 'point').slice(0, 4);
    legendObjs.forEach((o, idx) => {
      const ly = 16 + idx * 15;
      ctx.fillStyle = o.col.stroke;
      ctx.fillRect(10, ly - 8, 9, 9);
      ctx.font = '600 10.5px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = labelCol;
      ctx.fillText(String(o.label).slice(0, 18), 23, ly);
    });
  }

  function stopSpin() {
    spinning = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
    if (spinBtn) spinBtn.textContent = '旋转';
  }
  function tickSpin() {
    if (!spinning || !canvas.isConnected) { stopSpin(); return; }
    yaw += 0.012;
    render3D();
    rafId = requestAnimationFrame(tickSpin);
  }
  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    let lastW = 0;
    ro = new ResizeObserver(() => {
      if (!canvas.isConnected) { ro.disconnect(); return; }
      const w = Math.round(stage.getBoundingClientRect().width || 0);
      if (w > 40 && Math.abs(w - lastW) >= 2) {
        lastW = w;
        render3D();
      }
    });
    ro.observe(stage);
  }
  box.__stopDemo = () => { stopSpin(); if (ro) { ro.disconnect(); ro = null; } };

  if (spinBtn) {
    spinBtn.onclick = () => {
      if (spinning) { stopSpin(); return; }
      spinning = true;
      spinBtn.textContent = '暂停';
      rafId = requestAnimationFrame(tickSpin);
    };
  }

  // Suppress native right-click menu on 3D canvas so Right-Drag smoothly pans like Blueprint Graph!
  stage.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); return false; };

  // Pointer engine: Left-drag = Orbit (drag left -> CCW!), Right/Middle-drag = Pan, 2-finger pinch = Zoom + Pan
  const activePtrs = new Map();
  let dragMode = ''; // 'rotate' | 'pan' | 'pinch'
  let lastX = 0, lastY = 0;
  let lastPinchDist = 0, lastPinchMidX = 0, lastPinchMidY = 0;

  stage.onpointerdown = e => {
    stopSpin();
    activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { stage.setPointerCapture(e.pointerId); } catch {}
    if (activePtrs.size === 2) {
      const pts = [...activePtrs.values()];
      dragMode = 'pinch';
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      lastPinchMidX = (pts[0].x + pts[1].x) / 2;
      lastPinchMidY = (pts[0].y + pts[1].y) / 2;
      stage.classList.remove('panning');
      return;
    }
    if (activePtrs.size === 1) {
      lastX = e.clientX; lastY = e.clientY;
      if (e.pointerType === 'mouse' && (e.button === 2 || e.button === 1)) {
        dragMode = 'pan';
        stage.classList.add('panning');
      } else {
        dragMode = 'rotate';
        stage.classList.remove('panning');
      }
    }
  };

  stage.onpointermove = e => {
    if (!activePtrs.has(e.pointerId)) return;
    activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePtrs.size === 2 && dragMode === 'pinch') {
      const pts = [...activePtrs.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      zoom = Math.max(0.45, Math.min(3.2, zoom * (dist / lastPinchDist)));
      panX += (midX - lastPinchMidX);
      panY += (midY - lastPinchMidY);
      lastPinchDist = dist; lastPinchMidX = midX; lastPinchMidY = midY;
      updateZoomPill();
      render3D();
      return;
    }
    if (activePtrs.size === 1) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      if (dragMode === 'pan') {
        panX += dx;
        panY += dy;
        render3D();
      } else if (dragMode === 'rotate') {
        // Mouse drags left (dx < 0) -> yaw increases (+) -> natural CCW rotation following cursor!
        yaw -= dx * 0.011;
        pitch = Math.max(-1.45, Math.min(1.45, pitch + dy * 0.011));
        viewBtns.forEach(b => b.classList.remove('active'));
        render3D();
      }
    }
  };

  const endPtr = e => {
    activePtrs.delete(e.pointerId);
    if (activePtrs.size === 1) {
      const rem = [...activePtrs.values()][0];
      lastX = rem.x; lastY = rem.y;
      dragMode = 'rotate';
      stage.classList.remove('panning');
    } else if (activePtrs.size === 0) {
      dragMode = '';
      stage.classList.remove('panning');
    }
  };
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = endPtr;

  // Mouse wheel smooth zoom (just like Blueprint Graph!)
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    stopSpin();
    const factor = Math.exp(-e.deltaY * 0.0014);
    zoom = Math.max(0.45, Math.min(3.2, zoom * factor));
    updateZoomPill();
    render3D();
  }, { passive: false });

  function resetAllView() {
    stopSpin();
    yaw = defaultYaw;
    pitch = defaultPitch;
    panX = 0;
    panY = 0;
    zoom = 1.0;
    updateZoomPill();
    viewBtns.forEach(b => b.classList.toggle('active', b.dataset.v3d === 'iso'));
    if (sliderEl) {
      paramS = initS;
      sliderEl.value = String(initS);
      if (sliderOut) sliderOut.textContent = String(initS);
    }
    updateReadout();
    render3D();
  }

  stage.ondblclick = resetAllView;
  if (resetViewBtn) resetViewBtn.onclick = resetAllView;

  viewBtns.forEach(btn => {
    btn.onclick = () => {
      stopSpin();
      viewBtns.forEach(b => b.classList.toggle('active', b === btn));
      const v = btn.dataset.v3d;
      panX = 0; panY = 0;
      if (v === 'iso') { yaw = defaultYaw; pitch = defaultPitch; }
      else if (v === 'top') { yaw = 0; pitch = 1.42; }
      else if (v === 'front') { yaw = 0; pitch = 0.04; }
      else if (v === 'side') { yaw = Math.PI / 2; pitch = 0.04; }
      render3D();
    };
  });

  if (sliderEl) {
    sliderEl.oninput = () => {
      paramS = Number(sliderEl.value);
      if (sliderOut) sliderOut.textContent = String(paramS);
      updateReadout();
      render3D();
    };
  }
  if (resetBtn && sliderEl) {
    resetBtn.onclick = resetAllView;
  }

  updateZoomPill();
  updateReadout();
  render3D();
}

function mountQuestionVisualSpec(box, spec) {
  if (!box || !spec) return;
  if (typeof box.__stopDemo === 'function') box.__stopDemo();
  if (spec.is3D) {
    mount3DSpec(box, spec);
    return;
  }
  if (!box.querySelector('.demo-canvas')) {
    box.innerHTML = `<div class="demo-top"><b>${esc(spec.title)}</b><button type="button" data-play>播放</button></div>
      <svg class="demo-canvas" viewBox="0 0 340 174" role="img" aria-label="${esc(spec.title)}"></svg>
      <div class="demo-slider"><label>${esc(spec.variable)}<output></output>
        <input type="range" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${spec.initial}">
      </label><button type="button" data-reset>复位</button></div>
      <b class="demo-value"></b><p class="demo-note"></p>
      <button type="button" data-full style="${spec.full ? '' : 'display:none'}">放大操作 · 拖动两点 ↗</button>`;
  }
  mountDemoSpec(box, spec, { topicLabel: spec.exampleTopic || spec.title, inWall: false });
}

function questionVisualHtml(q, subjectId) {
  const specs = buildQuestionVisualSpecs(q, subjectId);
  if (!specs.length) return '';
  if (_qVisualRegistry.size > 160) _qVisualRegistry.clear();
  const id = 'qv_' + (++_qVisualSeq);
  _qVisualRegistry.set(id, specs);
  const first = specs[0];
  const has3D = specs.some(s => s.is3D);
  const tabsHtml = specs.length > 1
    ? `<div class="q-visual-tabs">${specs.map((sp, i) =>
        `<button type="button" class="q-visual-tab ${i === 0 ? 'active' : ''}" data-qvis-tab="${i}">${esc(sp.tabLabel)}</button>`
      ).join('')}</div>`
    : '';
  const bodyHtml = first.is3D
    ? `<div class="demo-top"><b>${esc(first.title)}</b></div>`
    : `<div class="demo-top"><b>${esc(first.title)}</b><button type="button" data-play>播放</button></div>
      <svg class="demo-canvas" viewBox="0 0 340 174" role="img" aria-label="${esc(first.title)}"></svg>
      <div class="demo-slider"><label>${esc(first.variable)}<output></output>
        <input type="range" min="${first.min}" max="${first.max}" step="${first.step}" value="${first.initial}">
      </label><button type="button" data-reset>复位</button></div>
      <b class="demo-value"></b><p class="demo-note"></p>
      <button type="button" data-full style="${first.full ? '' : 'display:none'}">放大操作 · 拖动两点 ↗</button>`;
  return `<div class="q-visual-wrap" data-qvis-id="${id}">
    <div class="q-visual-head">
      <span class="q-visual-badge">${has3D ? '🧊 3D 交互式原理解析图' : '📊 交互式原理解析图'}</span>
      ${tabsHtml}
    </div>
    <section class="concept-demo">${bodyHtml}</section>
  </div>`;
}

function activateQuestionVisual(rootEl) {
  if (!rootEl) return;
  const wraps = rootEl.matches?.('.q-visual-wrap[data-qvis-id]')
    ? [rootEl]
    : [...rootEl.querySelectorAll('.q-visual-wrap[data-qvis-id]')];
  for (const wrap of wraps) {
    const specs = _qVisualRegistry.get(wrap.dataset.qvisId);
    const box = wrap.querySelector('.concept-demo');
    if (!specs || !specs.length || !box) continue;
    mountQuestionVisualSpec(box, specs[0]);
    const tabs = wrap.querySelectorAll('[data-qvis-tab]');
    tabs.forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.qvisTab || 0);
        if (!specs[idx]) return;
        tabs.forEach(b => b.classList.toggle('active', b === btn));
        mountQuestionVisualSpec(box, specs[idx]);
      };
    });
  }
}

