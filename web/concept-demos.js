// Small, self-contained teaching examples. Every plot is computed locally.
// A demo never records answers or grants XP.
const conceptLabs = new Map();
function addLab(names, title, variable, min, max, step, initial, draw) {
  const spec={title,variable,min,max,step,initial,draw};
  names.split('|').forEach(name=>conceptLabs.set(name,spec));
}

const demoBlue='#3578cb', demoOrange='#da6426', demoTeal='#008b78';
const roundDemo=(n,digits=3)=>Number(n.toFixed(digits)).toString().replace('-','−');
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
  if(mvt)svg+=p.line(0,0,2,4,demoTeal,'5 3',2.8);
  return diagram(svg,inflect?'二阶导数 6x = '+roundDemo(6*x):'切线斜率 '+roundDemo(m),
    inflect?'y = x³ 在原点两侧凹凸性不同。二阶导数变号是这里判断拐点的关键。':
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

// Each three-step example can be scrubbed in either direction.
const conceptStories=[
  [/实践.*认识|认识.*实践|真理标准/, '田间试验', ['发现问题','形成判断','回到实践'],
    ['同一块地，两次试种收成不同。先观察土壤和水分。','据观察提出假设，适量灌溉可能提高产量。','设对照组、比较结果。用实践检验判断，再修正方案。']],
  [/物质与意识|人工智能与人类意识/, '从实地到蓝图', ['观察地形','绘制方案','组织施工'],
    ['河宽、地质等客观条件制约桥梁设计。','设计者认识条件，比较跨度和材料，形成方案。','按方案施工，意识通过实践作用于客观世界。']],
  [/矛盾的普遍性|具体问题具体分析/, '两地怎样节水', ['共同问题','不同条件','分别施策'],
    ['两地都面临供水与需求之间的矛盾。','甲地农业灌溉占比高，乙地管网漏损明显。','甲地推广滴灌，乙地检修管网。处理同类问题需要分析具体条件。']],
  [/劳动二重性|商品二因素|商品与非商品/, '一把椅子的两面', ['生产','用途','交换'],
    ['木匠将木材加工成出售用的椅子。','具体劳动创造使用价值，椅子可以供人坐。','撇开劳动的具体形式，凝结在商品中的抽象劳动形成价值。']],
  [/生产力与生产关系|新质生产力/, '协作方式的变化', ['生产工具','生产组织','调整关系'],
    ['工厂引入自动化生产线，劳动者学习新的操作技能。','原有岗位分工与协作制度可能不能适应新工具。','调整协作和分配方式，观察它们对生产效率的反作用。']],
  [/法治|法律的运行|依法治国/, '规则怎样落实', ['立法','执法','司法'],
    ['立法机关依照程序制定规则。','行政机关在法定权限内执行规则。','司法机关依法处理争议。三个环节职能不同，守法贯穿日常生活。']],
  [/软件质量|质量管理/, '一次故障复盘', ['定义要求','实际测量','改进验证'],
    ['给出明确要求，例如启动耗时小于两秒。','在相同条件下多次测量并记录偏差。','改进后重复测试，同时核查原有功能是否仍正常。']],
  [/剩余价值/, '把劳动日分成两段', ['劳动日','必要劳动','剩余劳动'],
    ['假设劳动日为 8 小时。','若再生产劳动力价值所需时间为 4 小时，必要劳动占一半。','另 4 小时为剩余劳动时间，剩余价值率为 4/4 = 100%。']]
];
function storyLab(topic) {
  const match=conceptStories.find(([re])=>re.test(topic));
  if(!match)return null;
  const [,title,steps,examples]=match;
  return { title, variable:'推演步骤', min:1, max:3, step:1, initial:1, draw(i) {
    const svg=steps.map((label,j)=>{
      const x=58+j*110, c=j+1===i?demoOrange:j<i?demoTeal:demoBlue;
      return (j<2?demoText(x+55,85,'→','var(--muted)'):'')+
        `<circle cx="${x}" cy="80" r="42" fill="${c}" fill-opacity=".12" stroke="${c}" stroke-width="${j+1===i?2.5:1}"/>`+
        demoText(x,64,'0'+(j+1),c)+demoText(x,89,label);
    }).join('');
    return diagram(svg,steps[i-1],examples[i-1]);
  }};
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
  [/劳斯表/,'劳斯判据'], [/奈奎斯特/,'奈奎斯特判据'], [/采样定理/,'香农采样定理']
];

// When a plot is not appropriate, use excerpts from the deck itself.
// Dates are presented as mentions in the exercise, never inferred events.
function caseStudyLab(item) {
  const q=item.examples?.[0]?.q;
  if(!q)return null;
  const plain=value=>String(value||'').replace(/\*+|#+|\$+/g,'').replace(/【[^】]*】/g,'').replace(/\s+/g,' ').trim();
  const stem=plain(q.stem), explanation=plain(q.explanation),hint=plain(q.hint);
  const years=new Map();
  for(const part of [stem,hint,explanation]) {
    for(const hit of part.matchAll(/(?:^|[^\d])((?:18|19|20)\d{2})\s*年/g)) {
      const year=hit[1];
      if(years.has(year))continue;
      const start=Math.max(0,hit.index-12);
      years.set(year,(start?'…':'')+part.slice(start,hit.index+47)+(part.length>hit.index+47?'…':''));
    }
  }
  if(years.size>=2) {
    const dates=[...years.keys()].sort().slice(0,6);
    return {title:'材料中的时间线',variable:'时间节点',min:1,max:dates.length,step:1,initial:1,draw(k){
      const span=268/(dates.length-1);
      let svg=demoLine(36,86,304,86,demoBlue,2.5);
      dates.forEach((year,i)=>{
        const x=36+i*span,y=i%2?130:42,c=i===k-1?demoOrange:demoBlue;
        svg+=demoLine(x,86,x,y,c,1.5)+demoDot(x,86,c,i===k-1?9:5)+demoText(x,y+(i%2?16:-9),year,c);
      });
      return diagram(svg,dates[k-1]+' 年 · 题库摘录',years.get(dates[k-1]));
    }};
  }
  const options=Object.entries(q.options||{});
  const answer=options.filter(([id])=>String(q.answer).includes(id)).map(([,v])=>v).join('；');
  const clip=text=>text.length>95?text.slice(0,94)+'…':text;
  const steps=[['情境','从材料出发',stem],['考点','提取关键词',item.title],
    ['依据','回到题目核对',plain(answer||q.answer)||explanation||hint||item.title]];
  return {title:'情境与考点',variable:'推演步骤',min:1,max:3,step:1,initial:1,draw(k){
    let svg='';
    for (const [i,[label]] of steps.entries()) {
      const x=59+i*111,c=k===i+1?demoOrange:k>i?demoTeal:demoBlue;
      svg+=`<rect x="${x-42}" y="40" rx="12" width="84" height="91" stroke="${c}" fill="${c}" fill-opacity=".08" stroke-width="${k===i+1?2.5:1}"/>`;
      if(i===0)for(let j=0;j<3;j++)svg+=demoLine(x-17,62+j*9,x+(j===2?6:17),62+j*9,c,3);
      if(i===1)svg+=`<circle cx="${x-3}" cy="68" r="13" fill="none" stroke="${c}" stroke-width="3"/>`+demoLine(x+6,78,x+16,88,c,4);
      if(i===2)svg+=demoLine(x-14,71,x-4,82,c,4)+demoLine(x-4,82,x+16,60,c,4);
      svg+=demoText(x,112,label,c)+(i<2?demoText(x+56,88,'→'):'');
    }
    return diagram(svg,steps[k-1][1],clip(steps[k-1][2]));
  }};
}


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
  const story=storyLab(title);
  if(story)return story;
  const imported=formulaLab(item);
  if(imported)return imported;
  // Longer user-supplied titles can still have an exact subject match.
  const hit=[...conceptLabs.keys()].filter(k=>k.length>=2 && title.includes(k)).sort((a,b)=>b.length-a.length)[0];
  const related=hit || demoAliases.find(([pattern])=>pattern.test(title))?.[1];
  if(related) return {...conceptLabs.get(related),exampleTopic:related};
  return caseStudyLab(item);
}

function conceptDemoHtml(item) {
  const spec=conceptSpec(item);
  const examples=item.examples||[];
  return `<section class="concept-demo">
    ${spec?`<div class="demo-top"><b>${esc(spec.title)}</b><button type="button" data-play>播放</button></div>
      <svg class="demo-canvas" viewBox="0 0 340 174" role="img" aria-label="${esc(spec.title)}"></svg>
      <div class="demo-slider"><label>${esc(spec.variable)}<output></output>
        <input type="range" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${spec.initial}">
      </label><button type="button" data-reset>复位</button></div>
      <b class="demo-value"></b><p class="demo-note"></p>
      ${spec.full?'<button type="button" data-full>放大操作 · 拖动两点 ↗</button>':''}`:''}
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
  body.querySelector('[data-next]')?.addEventListener('click',()=>demoExample(box,item,(index+1)%list.length));
  for (const btn of body.querySelectorAll('[data-choice]')) btn.onclick=()=>{
    const key=btn.dataset.choice;
    if(q.qtype!=='multi')answers.clear();
    if(answers.has(key))answers.delete(key);else answers.add(key);
    for(const b of body.querySelectorAll('[data-choice]'))b.setAttribute('aria-pressed',String(answers.has(b.dataset.choice)));
    answerBox.hidden=true;
    body.querySelector('[data-solve]').textContent='核对选择';
  };
  body.querySelector('[data-solve]').onclick=e=>{
    if(!answerBox.hidden) {answerBox.hidden=true;e.currentTarget.textContent=options.length?'核对选择':'翻看原解';return;}
    const picked=[...answers].sort().join('');
    const verdict=picked?(picked===q.answer?'答对了。':'再想想。'):'';
    answerBox.innerHTML=`<b>${verdict} 参考答案</b>${renderMd(q.answer||'待补充')}${renderMd(q.explanation||'')}`;
    answerBox.hidden=false;
    e.currentTarget.textContent='收起解析';
    renderKatexIn(answerBox);
  };
  const zoom=body.querySelector('.demo-fig input');
  if(zoom)zoom.oninput=()=>{
    for(const img of body.querySelectorAll('img'))img.style.width=Number(zoom.value)*100+'%';
  };
  renderKatexIn(body);
}

let stopWallDemo=null;
function activateConceptDemo(wrapper,item) {
  const box=wrapper.querySelector('.concept-demo');
  if(!box)return;
  const examples=box.querySelector('.demo-examples');
  if(examples) {
    const init=()=>{
      if(examples.open && !examples.querySelector('.demo-example-body').childElementCount)demoExample(box,item,0);
    };
    examples.ontoggle=init;
    init();
  }
  const spec=conceptSpec(item);
  if(!spec)return;
  const svg=box.querySelector('.demo-canvas'), slider=box.querySelector('.demo-slider input');
  const play=box.querySelector('[data-play]');
  let frame=0,drag=null;
  function paint(x) {
    slider.value=String(x);
    const v=Number(slider.value);
    const result=spec.draw(v,spec.exampleTopic||item.title);
    svg.innerHTML=result.svg;
    svg.setAttribute('aria-label',spec.title+'，'+result.value);
    box.querySelector('output').textContent=roundDemo(v);
    box.querySelector('.demo-value').textContent=result.value;
    box.querySelector('.demo-note').textContent=result.caption;
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame=0;play.textContent='播放';
    if(stopWallDemo===stop)stopWallDemo=null;
  }
  function point(e) {
    const bounds=svg.getBoundingClientRect();
    const x=(e.clientX-bounds.left)*340/bounds.width;
    const ratio=Math.max(0,Math.min(1,(x-31)/294));
    // Derivative handle follows B's horizontal position; the slider
    // expresses h relative to A, not the absolute x-coordinate.
    if(spec.full==='square')paint(-2+3.6*ratio);
    else if(spec.full==='absolute')paint(-2+4*ratio);
    else paint(spec.min+(spec.max-spec.min)*ratio);
  }
  svg.onpointerdown=e=>{
    if (drag!==null || e.button!==0) return;
    stop();drag=e.pointerId;svg.setPointerCapture(drag);point(e);
  };
  svg.onpointermove=e=>{if(drag===e.pointerId)point(e);};
  svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=e=>{if(e.pointerId===drag)drag=null;};
  slider.oninput=()=>{stop();paint(+slider.value);};
  box.querySelector('[data-reset]').onclick=()=>{stop();paint(spec.initial);};
  box.querySelector('[data-full]')?.addEventListener('click',()=>{stop();openCalculusLab(spec.full);});
  play.onclick=()=>{
    if(frame){stop();return;}
    stopWallDemo?.();stopWallDemo=stop;
    const start=performance.now(), length=spec.max-spec.min, end=spec.max;
    const from=+slider.value===end ? spec.min:+slider.value;
    const sweep=end-from+length;
    let last=-1;
    function tick(now) {
      if(!box.isConnected || !wrapper.classList.contains('expanded') || !document.getElementById('recordsModal').classList.contains('open')) {stop();return;}
      const t=Math.max(0,Math.min(1,(now-start)/6900));
      if(now-last>=42 || t===1) {
        const delta=sweep*t;
        const next=delta<=end-from ? from+delta : 2*end-from-delta;
        const quantized=spec.min+Math.round((next-spec.min)/spec.step)*spec.step;
        if(Math.abs(+slider.value-quantized)>spec.step/2)paint(quantized);
        last=now;
      }
      if(t<1)frame=requestAnimationFrame(tick);else stop();
    }
    play.textContent='暂停';frame=requestAnimationFrame(tick);
  };
  paint(+slider.value);
}

