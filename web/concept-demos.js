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
    const res = await personalModel(prompt, { 知识点: title, 关联例题参考: sampleQs }, activeModel);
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
  [/劳斯表/,'劳斯判据'], [/奈奎斯特/,'奈奎斯特判据'], [/采样定理/,'香农采样定理']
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
    essence: '用简单的多项式（一次直线、二次抛物线、三次曲线…）在某点附近去「贴合」复杂函数，阶数越高贴得越远越准。',
    diagram: '蓝线是原函数 e^x，橙色虚线是它在 x=0 处的 n 阶泰勒多项式；向右拖动阶数滑块，看橙线如何一步步贴合蓝线。',
    key: '常背展开：e^x = 1 + x + x²/2 + o(x²)，sin x = x − x³/6 + o(x³)，ln(1+x) = x − x²/2 + o(x²)。'
  }],
  [/洛必达|洛毕达|洛皮塔|等价无穷小|极限/, {
    essence: '极限研究自变量「无限逼近」某点（而非等于该点）时函数值的趋势；0/0 或 ∞/∞ 型可用洛必达上下同时求导或等价无穷小替换。',
    diagram: '蓝线是函数值变化，橙点随滑块逼近目标点；观察越靠近 0 时比值如何稳定趋近于一个常数极限。',
    key: '先化简/乘除因子等价替换，加减不可盲目替换；用洛必达前务必验证确为 0/0 或 ∞/∞ 型。'
  }],
  [/变限积分/, {
    essence: '把定积分的上限变成变量 x，积分值就是「从起点到 x 扫过的面积」，对它求导正好等于最右边那条边界线的高度 f(x)。',
    diagram: '蓝色阴影是随上限 x 不断增大的累积面积，右侧橙色竖线高度就是此刻面积增长的瞬时速率 f(x)。',
    key: '核心公式：[∫_a^{φ(x)} f(t)dt]\' = f(φ(x))·φ\'(x)，别忘了乘上限导数 φ\'(x)！'
  }],
  [/定积分/, {
    essence: '把曲边图形切成 n 根极细的矩形条再把面积相加，切得越细（n 越大），矩形总面积越贴近真实曲边面积。',
    diagram: '浅蓝柱条是黎曼和近似面积；拖动分割数 n 滑块，直观看到锯齿误差随 n 增大迅速消失。',
    key: '计算靠牛顿-莱布尼茨公式 F(b)−F(a)，遇到对称区间优先查奇偶性（奇零偶倍）。'
  }],
  [/导数|割线|切线|绝对值函数|幂函数求导/, {
    essence: '导数就是曲线在某一点的「瞬时斜率 / 变化快慢」——把连接两点的割线不断拉近，极限位置就是切线。',
    diagram: '蓝线是原曲线，橙色虚线是切线/割线；拖动滑块缩小横距 h 或移动切点，看斜率如何随位置变化（绝对值在尖点左右斜率不相等故不可导）。',
    key: '可导必连续，连续不一定可导（如 y=|x| 在 x=0 处有尖角）；切线方程 y−y₀ = f\'(x₀)(x−x₀)。'
  }],
  [/极值|拐点|连续性|渐近线|中值定理/, {
    essence: '极值是「山顶/谷底」（一阶导=0 且左右变号），拐点是「凹凸切换处」（二阶导=0 且左右变号），渐近线是曲线无限贴近的引导直线。',
    diagram: '拖动横坐标 x 观察切线斜率正负变化：斜率由正变负是极大值，曲线由凹转凸经过拐点。',
    key: '驻点(f\'=0)未必是极值点（如 y=x³）；闭区间最值一定要把「驻点 + 不可导点 + 端点」全放一起比！'
  }],
  [/偏导数|二重积分|二次型/, {
    essence: '多元函数每次只固定其余变量、沿单个方向看斜率就是偏导数；二重积分把底面区域 D 上方的曲顶柱体按切片累加求体积。',
    diagram: '图中展示沿截面方向的变化趋势或投影区域切片；拖动滑块相当于移动切面位置观察高度与面积变化。',
    key: '二重积分先画区域 D 的草图定上下限；遇到圆域 x²+y²≤R² 果断切换极坐标 r dr dθ！'
  }],
  [/分部积分|换元积分|微分方程|拉普拉斯/, {
    essence: '换元积分是把复合函数「拆壳简化」，分部积分按「反对幂指三」转移求导难度；微分方程与拉氏变换则把微积分关系转化为代数方程求解。',
    diagram: '拖动参数滑块观察衰减/响应曲线形态变化：参数越大，函数收敛或变化速率越明显。',
    key: '分部积分口诀「反对幂指三」谁靠后谁进 d 后；一阶线性微分方程直接套积分因子公式。'
  }],
  [/行列式|矩阵的秩|线性方程组|施密特正交化/, {
    essence: '行列式衡量线性变换把面积/体积缩放了多少倍（为 0 说明被压扁降维）；矩阵的秩是「真正独立有用的方程/向量个数」。',
    diagram: '图中几何图形展示变换后的面积缩放或向量组张成空间；拖动参数观察何处面积坍缩为 0（降秩/有非零解）。',
    key: 'Ax=0 有非零解 ⇔ r(A)<n ⇔ |A|=0；施密特正交化记住「减去在前面已正交向量上的投影」。'
  }],
  [/正交变换|特征值|两类曲面积分/, {
    essence: '特征向量是矩阵变换下「只拉伸不拐弯」的专属方向，拉伸倍数就是特征值；正交变换则只旋转/镜像，完美保持长度和夹角不变。',
    diagram: '蓝色与橙色箭头对比变换前后的方向变化；拖动角度滑块寻找输入与输出完全共线的特征方向。',
    key: '实对称矩阵不同特征值的特征向量必正交；常用性质 ∑λᵢ = tr(A)，∏λᵢ = |A|。'
  }],
  [/方差|数学期望/, {
    essence: '数学期望 E(X) 是分布的「重心 / 长期平均值」，方差 D(X) 衡量数据围绕重心的「胖瘦 / 波动离散程度」。',
    diagram: '观察中心竖线（期望）与两侧展宽区间（标准差）；拖动参数可看到分布重心平移或曲线变宽变矮。',
    key: '黄金计算公式：D(X) = E(X²) − [E(X)]²；独立时 E(XY)=E(X)E(Y)，D(aX+b)=a²D(X)。'
  }],
  [/正态分布|概率密度/, {
    essence: '概率密度曲线本身高度不是概率，曲线下某区间扫过的「面积」才是事件落在该区间的概率（总面积恒为 1）。',
    diagram: '钟形曲线对称轴是均值 μ，胖瘦由 σ 决定；拖动滑块观察阴影面积（概率）随区间边界移动的变化。',
    key: '遇到一般正态 N(μ,σ²) 先标准化 Z=(X−μ)/σ 再查表；记住 68%-95%-99.7% 三西格玛直觉。'
  }],
  [/条件概率|全概率|贝叶斯/, {
    essence: '条件概率是「缩小样本空间」后的新比例；全概率是「分路加权求总概率」，贝叶斯则是「已知结果反推哪条原因概率最大」。',
    diagram: '图中色块面积对应不同分支的占比；拖动先验概率滑块，观察后验判断如何随之剧烈改变。',
    key: '看到「已知结果求原因 / 查出阳性求真患病」立刻锁定贝叶斯公式 P(Aᵢ|B) = P(Aᵢ)P(B|Aᵢ)/P(B)。'
  }],
  [/泊松分布/, {
    essence: '当试验次数 n 很大、单次成功概率 p 很小（稀有事件）时，二项分布可以精准用参数 λ=np 的泊松分布近似。',
    diagram: '柱状图展示不同发生次数 k 的概率分布；拖动 λ 滑块看峰值右移且逐渐接近对称钟形。',
    key: '泊松分布 P(X=k)=λ^k e^{-λ}/k!，且期望与方差完全相等：E(X) = D(X) = λ。'
  }],
  [/幂级数|级数收敛|无穷等比/, {
    essence: '无穷多个数相加未必无穷大——只要公比 |q|<1 或通项衰减足够快，无穷和会收敛到一个有限值；幂级数在收敛半径 R 内绝对收敛。',
    diagram: '点列或阶梯线展示前 N 项部分和；拖动项数 N 观察它是稳定逼近水平虚线（收敛）还是冲向无穷（发散）。',
    key: '先查通项是否趋于 0（必要条件）；幂级数求收敛域别忘了单独检验左右两个端点！'
  }],
  [/奇偶性/, {
    essence: '偶函数图像关于 y 轴左右对称 f(−x)=f(x)，奇函数关于原点中心对称 f(−x)=−f(x)。',
    diagram: '拖动 x 观察对称位置 −x 的橙点与蓝点高度关系：等高为偶函数，一正一负相反为奇函数。',
    key: '对称区间 [−a,a] 上定积分：奇函数直接为 0，偶函数等于 2 倍 [0,a] 积分！'
  }],
  [/二阶系统|阻尼比|超调量/, {
    essence: '阻尼比 ζ 决定系统的「性格」：ζ 越小冲得越猛（超调大、震荡久），ζ=1 刚好不震荡，ζ>1 反应偏慢。',
    diagram: '蓝线是单位阶跃响应曲线，水平虚线是目标稳态值 1；拖动阻尼比 ζ 滑块，直观看到超调峰值与振荡次数如何骤减。',
    key: '欠阻尼 (0<ζ<1) 最常考：超调量 σ% = e^{-πζ/√(1−ζ²)}×100%，只与阻尼比 ζ 有关！'
  }],
  [/传递函数|开环控制|闭环控制|负反馈|稳态误差/, {
    essence: '传递函数 G(s)=C(s)/R(s) 是系统零初始条件下的「输入输出放大规则」；闭环负反馈把输出拉回与输入比较，能大幅减小稳态误差与抗干扰。',
    diagram: '方框图展示前向通道与反馈回路信号流向；拖动增益 K 观察闭环输出如何更贴近目标值。',
    key: '闭环传函 Φ(s)=G/(1+GH)；稳态误差用终值定理 e_ss = lim_{s→0} s·E(s)，务必先确认系统稳定！'
  }],
  [/根轨迹/, {
    essence: '根轨迹画出当开环增益 K 从 0 变到 +∞ 时，闭环极点在复平面上的「移动路线」——只要有分支跑进右半平面，系统就失稳。',
    diagram: '× 是开环极点（起点），○ 是开环零点（终点），橙点随 K 增大沿轨迹移动；重点看何时穿过虚轴进入右半平面。',
    key: '必背 180° 相角条件 + 渐近线夹角 (2k+1)π/(n−m) + 分离点求法 + 劳斯表求与虚轴交点 K*。'
  }],
  [/劳斯判据/, {
    essence: '不用费力解高次方程求根，只看特征方程系数排出的劳斯表第一列：全为正号 ⇔ 闭环极点全在左半平面（系统稳定）。',
    diagram: '拖动增益 K 滑块观察特征根跨越虚轴的临界瞬间，同时对照右侧第一列符号是否变号。',
    key: '第一列出现变号次数 = 右半平面不稳定极点个数；出现全零行说明有关于原点对称的根（可能临界稳定）。'
  }],
  [/频率特性|奈奎斯特|伯德|Bode/i, {
    essence: '给系统输入不同频率 ω 的正弦波，看稳态输出振幅被放大多少（幅频）以及滞后多少角度（相频）；奈氏判据用开环曲线绕 (−1,j0) 圈数直接判闭环稳定性。',
    diagram: '复平面极坐标图展示 ω 从 0 增至 ∞ 的轨迹；拖动频率/增益看曲线离致命临界点 (−1,j0) 有多远（相角裕度 γ 与幅值裕度 h）。',
    key: '稳定裕度判据：Z = P − 2N = 0 才闭环稳定；常用要求 γ > 0 且 h > 1 (dB > 0)。'
  }],
  [/香农采样|采样定理/, {
    essence: '把连续模拟信号离散采样时，采样频率必须严格大于信号最高频率的 2 倍（ω_s > 2ω_max），否则高频会「伪装成低频」产生频谱混叠失真。',
    diagram: '蓝线是原连续正弦波，橙点是离散采样点；拖动采样率滑块降到临界值以下，看采出的点连起来变成了完全错误的慢波！',
    key: '香农采样定理：f_s ≥ 2f_max（工程常取 5~10 倍）；还原信号需配合零阶保持器/低通滤波器。'
  }],
  [/映射几何|离散系统稳定域/, {
    essence: 'z = e^{sT} 把连续 s 平面整个「稳定左半平面」卷进离散 z 平面的「单位圆 |z|<1 内部」。',
    diagram: '左图 s 平面与右图 z 平面联动；拖动极点位置，看 Re(s)<0 如何一一对应到单位圆内 |z|<1。',
    key: '连续系统看左半平面，离散系统看单位圆内 |z|<1（可用双线性变换回劳斯判据或直接用朱利判据）。'
  }],
  [/描述函数/, {
    essence: '面对非线性环节，把正弦输入产生的输出只保留基波近似为「与振幅 A 有关的等效增益 N(A)」，用 −1/N(A) 与线性部分 G(jω) 的交点判断是否会产生自激振荡。',
    diagram: '复平面上蓝线是 G(jω)，橙线是负倒描述函数 −1/N(A)；拖动振幅 A 看两线交点是否稳定（从内穿出稳定自振）。',
    key: '四大前提：奇对称静态非线性、线性部分具充分低通滤波性、无外输入、谐波平衡求交点。'
  }],
  [/对偶原理/, {
    essence: '把系统 (A, B, C) 转置成对偶系统 (Aᵀ, Cᵀ, Bᵀ)，原系统的「能控性」与对偶系统的「能观性」完全等价，设计观测器可直接复用极点配置算法。',
    diagram: '图中上下对照原系统与对偶系统矩阵流向，切换视角可直观看到输入 B 与输出 C 的完美镜像互换。',
    key: 'Σ₁ 能控 ⇔ Σ₂ 能观；Σ₁ 能观 ⇔ Σ₂ 能控，特征值完全一致。'
  }],
  [/信号流图|梅森|自回路/, {
    essence: '信号流图是简化版的方框图，梅森增益公式不用一步步化简就能「一步写出」从输入到输出的总传递函数。',
    diagram: '高亮前向通道与各个独立反馈回路；拖动步骤依次点亮不接触回路组合以核对特征式 Δ。',
    key: '梅森公式 G = (∑ P_k Δ_k) / Δ，其中 Δ = 1 − ∑Lᵢ + ∑LᵢLⱼ(两两不接触) − …，漏数自回路是头号扣分坑！'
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
  const hit = STEM_CONCEPT_GUIDES.find(([re]) => re.test(probe));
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

function conceptDemoHtml(item) {
  const spec=conceptSpec(item);
  const examples=item.examples||[];
  const bodyHtml = spec?.isHumanitiesCard
    ? renderHumanitiesCardHtml(spec.card)
    : (spec ? `${renderStemGuideHtml(item, spec)}
      <div class="demo-top"><b>${esc(spec.title)}</b><button type="button" data-play>播放</button></div>
      <svg class="demo-canvas" viewBox="0 0 340 174" role="img" aria-label="${esc(spec.title)}"></svg>
      <div class="demo-slider"><label>${esc(spec.variable)}<output></output>
        <input type="range" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${spec.initial}">
      </label><button type="button" data-reset>复位</button></div>
      <b class="demo-value"></b><p class="demo-note"></p>
      ${spec.full?'<button type="button" data-full>放大操作 · 拖动两点 ↗</button>':''}` : '');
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
  if (!spec) return;
  mountDemoSpec(box, spec, { topicLabel: item.title, inWall: true, wrapper });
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

  // 8. Check existing conceptStories by full question text
  const story = storyLab(src);
  if (story) return { ...story, tabLabel: '情境推演图' };

  // 9. Smart Question Logic & Option Contrast Visualizer (clean fallback for ANY question)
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

  return caseStudyLab({ title: mainTopic, examples: [{ q }] });
}

// ==================== UNIVERSAL DECLARATIVE visualSpec RENDERERS (AI-GENERATED & ZERO-EVAL) ====================
function visColorToken(c, fallback = demoBlue) {
  const m = { blue: demoBlue, orange: demoOrange, amber: demoOrange, teal: demoTeal, green: '#16a34a', red: '#dc2626', purple: '#7c3aed', ink: 'var(--ink)', muted: 'var(--muted)' };
  return m[String(c || '').toLowerCase()] || fallback;
}

function compileSafeMathExpr(rawExpr, vars = ['x', 'y', 'z', 't', 's']) {
  let s = String(rawExpr || '').trim();
  if (!s || s.length > 120) return null;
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

function mount3DSpec(box, spec) {
  if (!box || !spec?.spec3d) return;
  if (typeof box.__stopDemo === 'function') box.__stopDemo();
  const s3d = spec.spec3d;
  const sliderCfg = s3d.slider || null;
  const initS = sliderCfg ? Number(sliderCfg.initial ?? 0) : 0;

  box.innerHTML = `
    <div class="demo-top"><b>${esc(spec.title)}</b><button type="button" data-spin3d>旋转</button></div>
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
      <span class="q3d-hint">👆 拖拽画布 360° 旋转</span>
    </div>
    ${sliderCfg ? `<div class="demo-slider"><label>${esc(sliderCfg.label || '切面参数')}<output>${initS}</output>
      <input type="range" min="${sliderCfg.min}" max="${sliderCfg.max}" step="${sliderCfg.step || 0.1}" value="${initS}">
    </label><button type="button" data-reset3d>复位</button></div>` : ''}
    <p class="demo-note">${esc(spec.caption || '')}</p>`;

  const canvas = box.querySelector('.q3d-canvas');
  const stage = box.querySelector('.q3d-stage');
  const spinBtn = box.querySelector('[data-spin3d]');
  const sliderEl = box.querySelector('.demo-slider input');
  const sliderOut = box.querySelector('.demo-slider output');
  const resetBtn = box.querySelector('[data-reset3d]');
  const viewBtns = [...box.querySelectorAll('[data-v3d]')];

  let yaw = ((s3d.camera?.yaw ?? 38) * Math.PI) / 180;
  let pitch = ((s3d.camera?.pitch ?? 24) * Math.PI) / 180;
  let paramS = initS;
  let spinning = false;
  let rafId = 0;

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
    return { ...o, kind, col };
  });

  const dom = Array.isArray(s3d.domain) && s3d.domain.length === 2 ? s3d.domain : [-2.8, 2.8];
  const worldSpan = Math.max(2, Number(dom[1]) - Number(dom[0]));

  function project(x, y, z, w, h) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = x * cy - y * sy;
    const y1 = x * sy + y * cy;
    const z2 = z * cp - y1 * sp;
    const depth = y1 * cp + z * sp;
    const fov = worldSpan * 2.75;
    const scale = (Math.min(w, h) * 0.35) / (worldSpan * 0.54) * (fov / Math.max(0.8, fov - depth * 0.38));
    return { sx: w * 0.52 + x1 * scale, sy: h * 0.58 - z2 * scale, depth };
  }

  function render3D() {
    if (!canvas.isConnected) { stopSpin(); return; }
    const rect = stage.getBoundingClientRect();
    const cssW = Math.max(240, Math.round(rect.width || 320));
    const cssH = 230;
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
    pushSeg([-axLen * 0.65, 0, 0], [axLen, 0, 0], axisCol, 1.2, null, true, 'x');
    pushSeg([0, -axLen * 0.65, 0], [0, axLen, 0], axisCol, 1.2, null, true, 'y');
    pushSeg([0, 0, -axLen * 0.35], [0, 0, axLen], axisCol, 1.2, null, true, 'z');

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
            zv = Math.max(-worldSpan * 1.4, Math.min(worldSpan * 1.4, zv));
            row.push({ proj: project(xv, yv, zv, cssW, cssH), zv });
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
      } else if (o.kind === 'polygon' && Array.isArray(o.pts) && o.pts.length >= 3) {
        const pts = o.pts.map(p => project(Number(p[0]) || 0, Number(p[1]) || 0, Number(p[2]) || 0, cssW, cssH));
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
      } else if ((o.kind === 'vector' || o.kind === 'segment') && Array.isArray(o.from) && Array.isArray(o.to)) {
        const evalCoord = v => typeof v === 'string' ? (compileSafeMathExpr(v, ['s'])?.(paramS) ?? 0) : (Number(v) || 0);
        const a = o.from.map(evalCoord), b = o.to.map(evalCoord);
        pushSeg(a, b, o.col.stroke, 2.4, o.dashed ? [4, 3] : null, o.kind === 'vector', o.label || '');
      } else if (o.kind === 'point' && Array.isArray(o.pos)) {
        const p = project(Number(o.pos[0]) || 0, Number(o.pos[1]) || 0, Number(o.pos[2]) || 0, cssW, cssH);
        prims.push({ type: 'pt', depth: p.depth + 0.3, p, stroke: o.col.stroke, label: o.label || '' });
      }
    }

    prims.sort((a, b) => a.depth - b.depth);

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
          ctx.font = '700 11px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = pr.stroke === axisCol ? labelCol : pr.stroke;
          ctx.fillText(pr.label, pr.p2.sx + 5, pr.p2.sy + 3);
        }
        ctx.restore();
      } else if (pr.type === 'pt') {
        ctx.beginPath();
        ctx.arc(pr.p.sx, pr.p.sy, 4.8, 0, Math.PI * 2);
        ctx.fillStyle = pr.stroke;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = isDark ? '#0f172a' : '#ffffff';
        ctx.stroke();
        if (pr.label) {
          ctx.font = '700 11px system-ui, -apple-system, sans-serif';
          ctx.fillStyle = pr.stroke;
          ctx.fillText(pr.label, pr.p.sx + 7, pr.p.sy - 4);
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
  box.__stopDemo = stopSpin;

  if (spinBtn) {
    spinBtn.onclick = () => {
      if (spinning) { stopSpin(); return; }
      spinning = true;
      spinBtn.textContent = '暂停';
      rafId = requestAnimationFrame(tickSpin);
    };
  }

  let dragId = null, lastX = 0, lastY = 0;
  stage.onpointerdown = e => {
    if (dragId !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stopSpin();
    dragId = e.pointerId;
    lastX = e.clientX; lastY = e.clientY;
    stage.setPointerCapture(dragId);
  };
  stage.onpointermove = e => {
    if (e.pointerId !== dragId) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    yaw += dx * 0.011;
    pitch = Math.max(-1.45, Math.min(1.45, pitch + dy * 0.011));
    viewBtns.forEach(b => b.classList.remove('active'));
    render3D();
  };
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = e => {
    if (e.pointerId === dragId) dragId = null;
  };

  viewBtns.forEach(btn => {
    btn.onclick = () => {
      stopSpin();
      viewBtns.forEach(b => b.classList.toggle('active', b === btn));
      const v = btn.dataset.v3d;
      if (v === 'iso') { yaw = ((s3d.camera?.yaw ?? 38) * Math.PI) / 180; pitch = ((s3d.camera?.pitch ?? 24) * Math.PI) / 180; }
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
      render3D();
    };
  }
  if (resetBtn && sliderEl) {
    resetBtn.onclick = () => {
      paramS = initS;
      sliderEl.value = String(initS);
      if (sliderOut) sliderOut.textContent = String(initS);
      yaw = ((s3d.camera?.yaw ?? 38) * Math.PI) / 180;
      pitch = ((s3d.camera?.pitch ?? 24) * Math.PI) / 180;
      render3D();
    };
  }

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

