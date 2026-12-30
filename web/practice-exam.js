/* ==================== ALL-SUBJECT PRACTICE EXAM ENGINE (练习卷) ====================
 * - Humanities / Memorization decks (Politics, History, Literature, etc.):
 *     When AI Key is bound, silently auto-generates today's Practice Exam in the background
 *     once daily study count reaches the adaptive memory threshold (and upgrades unanswered
 *     questions while freezing answered ones if opened early!).
 * - STEM / Calculation decks (Math, Control 816, Physics, CS, Math textbooks, etc.):
 *     Never auto-fires in the background; user switches to 「练习卷」 and clicks to generate.
 * - Offline / No AI Key:
 *     Shows a clean centered AI Gate Card + handcrafted Official Showcase Practice Exam per deck.
 */

let activePracticeExam = null;
let aiPracticeGenerating = false;
const aiQuizAutoAttempted = new Set();

function isQuizMemoryDeck(sid, data) {
  const meta = typeof getAllSubjects === 'function'
    ? (getAllSubjects().find(x => x.id === sid) || { id: sid, quiz: true })
    : { id: sid, quiz: true };
  if (typeof deckAwardsSeenXp === 'function') {
    return Boolean(deckAwardsSeenXp(meta, data));
  }
  return String(sid || '').toLowerCase() === 'politics';
}

function getQuizTodayStudiedIds(prog) {
  const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
  const out = new Set();
  for (const e of Object.values(prog?.journal || {})) {
    if (e && !e.deleted && e.date === today && e.uid) out.add(String(e.uid));
  }
  const cur = prog?.plan?.lastActiveDay;
  const rec = cur && prog?.plan?.days?.[cur];
  if (rec) {
    Object.keys(rec.newDone || {}).forEach(k => out.add(String(k)));
    Object.keys(rec.revDone || {}).forEach(k => out.add(String(k)));
  }
  return [...out];
}

function computeQuizExamThreshold(prog, data) {
  const totalQ = Array.isArray(data?.questions) ? data.questions.length : 0;
  const todayIds = getQuizTodayStudiedIds(prog);
  const wrongCnt = todayIds.filter(id => prog?.wrong?.[id]).length;
  const weakRatio = todayIds.length ? wrongCnt / todayIds.length : 0.25;
  let target = weakRatio >= 0.4 ? 8 : (weakRatio >= 0.2 ? 10 : 12);
  if (totalQ > 0 && totalQ < target) target = Math.max(4, totalQ);
  return {
    target,
    todayCount: todayIds.length,
    wrongCnt,
    badge: weakRatio >= 0.4 ? '高频查漏窗口' : (weakRatio >= 0.2 ? '艾宾浩斯巩固窗口' : '稳态进阶窗口'),
  };
}

/* ==================== OFFICIAL SHOWCASE PRACTICE EXAMS ==================== */
const PRACTICE_SHOWCASES = {
  math1: {
    key: 'math1',
    title: '微积分极限、中值定理与特征值综合体验卷',
    tag: '考研数一 · 官方体验卷',
    questions: [
      {
        qnum: 1, qtype: 'single', topic: '泰勒展开与极限',
        stem: '已知极限 $\\displaystyle \\lim_{x \\to 0} \\frac{\\ln(1+ax) - bx - cx^2}{x^3} = \\frac{1}{3}$，则 $a, b, c$ 的值依次为（ ）。',
        options: [
          { letter: 'A', text: '$a=1,\\; b=1,\\; c=-\\frac{1}{2}$' },
          { letter: 'B', text: '$a=1,\\; b=1,\\; c=\\frac{1}{2}$' },
          { letter: 'C', text: '$a=-1,\\; b=-1,\\; c=-\\frac{1}{2}$' },
          { letter: 'D', text: '$a=2,\\; b=2,\\; c=-2$' },
        ],
        answer: 'A',
        explanation: '由泰勒展开 $\\ln(1+ax) = ax - \\frac{a^2}{2}x^2 + \\frac{a^3}{3}x^3 + o(x^3)$。分子需消去 $x$ 与 $x^2$ 项且三次项系数为 $\\frac{1}{3}$，故 $a - b = 0$，$-\\frac{a^2}{2} - c = 0$，$\\frac{a^3}{3} = \\frac{1}{3}$，解得 $a=1,\\; b=1,\\; c=-\\frac{1}{2}$。',
      },
      {
        qnum: 2, qtype: 'single', topic: '极值与拐点判定',
        stem: '设函数 $f(x)$ 二阶可导，且 $f\'(x_0)=0,\\; f\'\'(x_0) > 0$，则曲线 $y=f(x)$ 在点 $(x_0, f(x_0))$ 处（ ）。',
        options: [
          { letter: 'A', text: '取得极大值且为凹弧最低点' },
          { letter: 'B', text: '取得极小值且邻域内曲线下凸（凹向上）' },
          { letter: 'C', text: '必为曲线的拐点' },
          { letter: 'D', text: '无法判定是否为极值点' },
        ],
        answer: 'B',
        explanation: '由极值第二充分条件：$f\'(x_0)=0$ 且 $f\'\'(x_0)>0$ 时，$x_0$ 为严格极小值点，同时 $f\'\'(x_0)>0$ 表明该点附近切线在曲线下方，曲线呈凹向上（下凸）形态。',
      },
      {
        qnum: 3, qtype: 'single', topic: '矩阵特征值与相似对角化',
        stem: '设 3 阶实对称矩阵 $A$ 的特征值为 $1, 1, -2$，则下列结论中**不正确**的是（ ）。',
        options: [
          { letter: 'A', text: '$|A| = -2$' },
          { letter: 'B', text: '$\\operatorname{tr}(A) = 0$' },
          { letter: 'C', text: '$A$ 必可相似对角化' },
          { letter: 'D', text: '矩阵 $A + 2E$ 是可逆矩阵' },
        ],
        answer: 'D',
        explanation: '$A$ 的特征值为 $1,1,-2$，故 $A+2E$ 的特征值为 $3,3,0$，含有零特征值，因此 $|A+2E|=0$，不可逆。实对称矩阵必可正交相似对角化，且 $|A|=1\\times1\\times(-2)=-2$，$\\operatorname{tr}(A)=1+1-2=0$。',
      },
      {
        qnum: 4, qtype: 'fill', topic: '变限积分求导',
        stem: '设 $\\displaystyle F(x) = \\int_{0}^{x^2} \\cos(\\sqrt{t})\\,dt\\;(x>0)$，则 $F\'(x) =$ ______。',
        answer: '2x cos x',
        explanation: '利用变限积分复合求导公式：$F\'(x) = \\cos(\\sqrt{x^2}) \\cdot (x^2)\' = 2x\\cos x$（$x>0$）。',
      },
      {
        qnum: 5, qtype: 'fill', topic: '定积分对称性',
        stem: '定积分 $\\displaystyle \\int_{-1}^{1} \\left(x^3 \\cos x + \\sqrt{1-x^2}\\right)dx =$ ______。',
        answer: 'π/2',
        explanation: '积分区间 $[-1,1]$ 关于原点对称：$x^3\\cos x$ 为奇函数，积分为 $0$；$\\displaystyle \\int_{-1}^{1}\\sqrt{1-x^2}\\,dx$ 表示半径为 $1$ 的上半圆面积，即 $\\frac{\\pi}{2}$。',
      },
      {
        qnum: 6, qtype: 'calc', topic: '拉格朗日中值定理与微分方程',
        stem: '求微分方程 $y\' + \\frac{1}{x}y = \\frac{\\sin x}{x}\\;(x>0)$ 满足初始条件 $y(\\pi)=1$ 的特解。（可点击右上角「✎ 草稿白板」手写演算！）',
        answer: 'y = (-cos x + pi - 1) / x',
        keyPoints: ['识别一阶线性微分方程或乘以积分因子 x', '化为 (xy)\' = sin x', '积分得 xy = -cos x + C', '代入 y(π)=1 求得 C = π - 1'],
        explanation: '两边同乘以 $x$ 得 $xy\' + y = \\sin x$，即 $(xy)\' = \\sin x$。\n两边积分：$xy = -\\cos x + C$。\n代入 $x=\\pi,\\; y=1$：$\\pi \\cdot 1 = -(-1) + C \\Rightarrow C = \\pi - 1$。\n故所求特解为 $\\displaystyle y = \\frac{\\pi - 1 - \\cos x}{x}$。',
      },
    ],
  },

  control816: {
    key: 'control816',
    title: '劳斯判据、根轨迹与频域稳态误差体验卷',
    tag: '自控原理 816 · 官方体验卷',
    questions: [
      {
        qnum: 1, qtype: 'single', topic: '劳斯稳定判据',
        stem: '已知某单位负反馈系统的特征方程为 $s^3 + 2s^2 + 4s + K = 0$，则闭环系统稳定的 $K$ 取值范围为（ ）。',
        options: [
          { letter: 'A', text: '$0 < K < 8$' },
          { letter: 'B', text: '$0 < K < 4$' },
          { letter: 'C', text: '$K > 8$' },
          { letter: 'D', text: '$0 < K < 2$' },
        ],
        answer: 'A',
        explanation: '三阶系统 $a_3 s^3 + a_2 s^2 + a_1 s + a_0 = 0$ 稳定的充要条件为各项系数大于 0 且 $a_2 a_1 > a_3 a_0$。代入得 $K>0$ 且 $2 \\times 4 > 1 \\times K \\Rightarrow 0 < K < 8$。',
      },
      {
        qnum: 2, qtype: 'single', topic: '系统型别与稳态误差',
        stem: '对于稳定的一型（I 型）单位负反馈系统，当输入为单位斜坡信号 $r(t) = t\\cdot 1(t)$ 时，其稳态误差 $e_{ss}$ 为（ ）。',
        options: [
          { letter: 'A', text: '$0$' },
          { letter: 'B', text: '$\\infty$' },
          { letter: 'C', text: '非零常数 $\\frac{1}{K_v}$' },
          { letter: 'D', text: '$\\frac{1}{1+K_p}$' },
        ],
        answer: 'C',
        explanation: 'I 型系统开环含 1 个积分环节，对阶跃输入 $e_{ss}=0$，对斜坡输入 $e_{ss}=\\frac{1}{K_v}$（有限非零常数），对加速度输入 $e_{ss}=\\infty$。',
      },
      {
        qnum: 3, qtype: 'single', topic: '伯德图相位裕度',
        stem: '在最小相位系统的对数频率特性（Bode 图）中，若希望系统具有较好的相对稳定性，则开环对数幅频特性曲线在剪切频率 $\\omega_c$ 附近的斜率通常应为（ ）。',
        options: [
          { letter: 'A', text: '$-40\\,\\text{dB/dec}$' },
          { letter: 'B', text: '$-20\\,\\text{dB/dec}$' },
          { letter: 'C', text: '$-60\\,\\text{dB/dec}$' },
          { letter: 'D', text: '$+20\\,\\text{dB/dec}$' },
        ],
        answer: 'B',
        explanation: '以 $-20\\,\\text{dB/dec}$ 斜率穿越 $0\\,\\text{dB}$ 线并在较宽频带内保持该斜率，可获得约 $45^\\circ \\sim 60^\\circ$ 的理想相位裕度 $\\gamma$，兼顾快速性与阻尼平稳性。',
      },
      {
        qnum: 4, qtype: 'fill', topic: '根轨迹渐近线',
        stem: '开环传递函数 $\\displaystyle G(s)H(s) = \\frac{K}{s(s+2)(s+4)}$ 的根轨迹渐近线与实轴交点 $\\sigma_a =$ ______。',
        answer: '-2',
        explanation: '极点为 $0, -2, -4$，无有限零点。渐近线交点 $\\displaystyle \\sigma_a = \\frac{\\sum p_i - \\sum z_j}{n - m} = \\frac{0 - 2 - 4}{3 - 0} = -2$。',
      },
      {
        qnum: 5, qtype: 'fill', topic: '典型二阶系统超调量',
        stem: '欠阻尼二阶系统的闭环阻尼比 $\\zeta$ 越小，其单位阶跃响应的超调量 $\\sigma\\%$ 越 ______（填「大」或「小」）。',
        answer: '大',
        explanation: '超调量公式 $\\sigma\\% = e^{-\\pi\\zeta / \\sqrt{1-\\zeta^2}} \\times 100\\%$ 为 $\\zeta$ 的单调递减函数，故 $\\zeta$ 越小超调量越大。',
      },
      {
        qnum: 6, qtype: 'calc', topic: '二阶系统性能指标计算',
        stem: '已知单位负反馈系统开环传递函数 $\\displaystyle G(s) = \\frac{16}{s(s+4)}$，求闭环系统的无阻尼自然频率 $\\omega_n$、阻尼比 $\\zeta$ 以及按 $\\Delta=2\\%$ 准则估算的调节时间 $t_s$。',
        answer: 'ωn = 4 rad/s, ζ = 0.5, ts = 2 s',
        keyPoints: ['闭环特征方程 s² + 4s + 16 = 0', 'ωn = √16 = 4 rad/s', '2ζωn = 4 => ζ = 0.5', 'ts ≈ 4 / (ζωn) = 4 / 2 = 2 s'],
        explanation: '闭环传递函数 $\\displaystyle \\Phi(s) = \\frac{16}{s^2 + 4s + 16}$。\n对比标准形式 $\\frac{\\omega_n^2}{s^2 + 2\\zeta\\omega_n s + \\omega_n^2}$：\n1. $\\omega_n^2 = 16 \\Rightarrow \\omega_n = 4\\,\\text{rad/s}$；\n2. $2\\zeta\\omega_n = 4 \\Rightarrow \\zeta = \\frac{4}{2\\times 4} = 0.5$；\n3. 按 $2\\%$ 误差带，$t_s \\approx \\frac{4}{\\zeta\\omega_n} = \\frac{4}{0.5\\times 4} = 2\\,\\text{s}$。',
      },
    ],
  },

  politics: {
    key: 'politics',
    title: '马原唯物辩证法与史纲核心高频体验卷',
    tag: '考研政治 · 官方体验卷',
    questions: [
      {
        qnum: 1, qtype: 'single', topic: '矛盾的普遍性与特殊性',
        stem: '“把马克思主义基本原理同中国具体实际相结合、同中华优秀传统文化相结合”，这一论断最深刻地体现了唯物辩证法中的（ ）。',
        options: [
          { letter: 'A', text: '矛盾的普遍性与特殊性辩证统一原理' },
          { letter: 'B', text: '否定之否定规律的周期性' },
          { letter: 'C', text: '感性认识向理性认识的直接等同' },
          { letter: 'D', text: '偶然性决定必然性的客观趋势' },
        ],
        answer: 'A',
        explanation: '马克思主义基本原理代表共性（矛盾普遍性），中国具体实际与优秀传统文化代表个性（矛盾特殊性），“两个结合”正是共性与个性具体历史统一的典范。',
      },
      {
        qnum: 2, qtype: 'single', topic: '实践是认识的基础',
        stem: '科研团队在深海科考中发现新型热液生态系统，从而修正了以往对生命极限环境的传统认知。这直接说明（ ）。',
        options: [
          { letter: 'A', text: '认识的发展完全脱离实践条件' },
          { letter: 'B', text: '实践是推动认识发展的根本动力' },
          { letter: 'C', text: '真理具有绝对不变的静止属性' },
          { letter: 'D', text: '主观想象可以直接创造客观规律' },
        ],
        answer: 'B',
        explanation: '深海科考属于科学实验实践，新实践提供了新的观测工具和经验事实，直接推动人类原有认知的修正与深化。',
      },
      {
        qnum: 3, qtype: 'single', topic: '剩余价值率与资本构成',
        stem: '在资本主义生产过程中，能够直接创造并带来剩余价值的那部分资本是（ ）。',
        options: [
          { letter: 'A', text: '不变资本（c）' },
          { letter: 'B', text: '可变资本（v）' },
          { letter: 'C', text: '固定资本折旧' },
          { letter: 'D', text: '流通领域垫支货币' },
        ],
        answer: 'B',
        explanation: '不变资本（厂房、机器、原料）仅转移原有价值；只有用来购买劳动力的可变资本（v）在生产中能创造出大于自身价值的新价值，是剩余价值的唯一源泉。',
      },
      {
        qnum: 4, qtype: 'multi', topic: '量变与质变辩证关系',
        stem: '【多选】下列古语或典故中，体现“量变与质变辩证关系”的有（ ）。',
        options: [
          { letter: 'A', text: '合抱之木，生于毫末；九层之台，起于累土' },
          { letter: 'B', text: '千里之堤，溃于蚁穴' },
          { letter: 'C', text: '水滴石穿，绳锯木断' },
          { letter: 'D', text: '刻舟求剑，守株待兔' },
        ],
        answer: 'ABC',
        explanation: 'A、B、C 均体现了持续积累（量变）达到临界点引起根本飞跃（质变）；D 项“刻舟求剑”违背绝对运动观，“守株待兔”把偶然当作必然。',
      },
      {
        qnum: 5, qtype: 'multi', topic: '真理的绝对性与相对性',
        stem: '【多选】关于真理的绝对性与相对性，下列表述正确的有（ ）。',
        options: [
          { letter: 'A', text: '任何真理都是绝对性与相对性的辩证统一' },
          { letter: 'B', text: '真理的相对性意味着真理中包含谬误' },
          { letter: 'C', text: '无数相对真理之总和构成绝对真理的发展长河' },
          { letter: 'D', text: '承认客观真理的确定性，就承认了真理的绝对性' },
        ],
        answer: 'ACD',
        explanation: '真理的相对性是指认识在广度和深度上的条件性、有待深化性，**绝不意味着真理包含谬误**（排除 B）。A、C、D 均准确表述了辩证真理观。',
      },
      {
        qnum: 6, qtype: 'calc', topic: '材料分析 · 守正创新与新质生产力',
        stem: '【材料分析】结合唯物辩证法中“辩证否定观”与“尊重客观规律和发挥主观能动性相结合”原理，简述为什么发展新质生产力既要坚持科技创新引领，又要立足各地资源禀赋“因地制宜”？',
        answer: '辩证否定是扬弃而非全盘否定；规律具有客观性，必须从实际出发因地制宜。',
        keyPoints: ['辩证否定观：实质是“扬弃”，不是抛弃传统产业而是改造升级', '矛盾特殊性：各地条件不同，须具体问题具体分析、防止一哄而上', '尊重客观规律是前提，发挥主观能动性是科技创新的关键动力'],
        explanation: '1. **辩证否定观（扬弃）**：发展新质生产力不是忽视、放弃传统产业，而是保留合理内核、借助新技术对其进行数字化绿色化改造升级；\n2. **矛盾特殊性与实事求是**：各地产业基础和资源禀赋存在客观差异，必须坚持具体问题具体分析，因地制宜；\n3. **尊重规律与主观能动性统一**：科技攻关要勇于创新发挥主观能动性，同时严格遵循产业发展客观规律。',
      },
    ],
  },

  kaoyan_en1_quiz: {
    key: 'kaoyan_en1_quiz',
    title: '语法长难句、阅读排雷与英译汉综合体验卷',
    tag: '考研英一特训 · 官方体验卷',
    questions: [
      {
        qnum: 1, qtype: 'single', topic: '英一核心语法',
        stem: 'Evidence ______ over two decades indicates that early exposure to varied texts correlates with stronger comprehension.',
        options: [
          { letter: 'A', text: 'accumulating' },
          { letter: 'B', text: 'accumulated' },
          { letter: 'C', text: 'to accumulate' },
          { letter: 'D', text: 'has accumulated' },
        ],
        answer: 'B',
        explanation: '全句真正主句谓语是 indicates，空白处需用非谓语作后置定语；evidence 与 accumulate 为被动关系，故填过去分词 accumulated。',
      },
      {
        qnum: 2, qtype: 'single', topic: '英一核心语法',
        stem: 'Only when the incentives are aligned with long-term goals ______ sustain the reform.',
        options: [
          { letter: 'A', text: 'can institutions' },
          { letter: 'B', text: 'institutions can' },
          { letter: 'C', text: 'institutions could' },
          { letter: 'D', text: 'did institutions to' },
        ],
        answer: 'A',
        explanation: 'Only 修饰时间状语从句置于句首时，主句须发生部分倒装（情态动词 can 提到主语 institutions 前）。',
      },
      {
        qnum: 3, qtype: 'single', topic: '英一完形填空',
        stem: 'Research shows that when the brain is not ______ in a demanding external task, it activates the default mode network.',
        options: [
          { letter: 'A', text: 'engaged' },
          { letter: 'B', text: 'devoted' },
          { letter: 'C', text: 'committed' },
          { letter: 'D', text: 'attached' },
        ],
        answer: 'A',
        explanation: 'be engaged in sth. 为考研高频固定搭配（专注于、从事于）；devoted / committed / attached 均搭配介词 to。',
      },
      {
        qnum: 4, qtype: 'single', topic: '英一阅读理解',
        stem: '在考研英语一阅读 Part A 遇到例证题（mention ... to illustrate）时，最核心的排雷原则是（ ）。',
        options: [
          { letter: 'A', text: '优先选原词复现例子细节最多的选项' },
          { letter: 'B', text: '排除“就事论事”的细节项，回看例子前后的抽象观点句' },
          { letter: 'C', text: '优先选含 only / never / completely 等极端词的选项' },
          { letter: 'D', text: '只凭生活常识推断，不必定位原文' },
        ],
        answer: 'B',
        explanation: '例证题的铁律是“例子本身不是答案，例子证明的论点才是答案”，应排除只复述例子具体细节的干扰项。',
      },
      {
        qnum: 5, qtype: 'calc', topic: '长难句拆解',
        stem: '【英译汉】用三刀拆句法翻译下句：What makes the argument compelling is not the volume of data but the rigor of the method.',
        answer: '使这一论点有说服力的不是数据量，而是方法的严谨性。',
        keyPoints: ['What... 主语从句译为“使这一论点有说服力的”', 'not A but B 结构译为“不是……而是……”', 'the volume of data（数据量）与 the rigor of the method（方法的严谨性）'],
        explanation: '主语从句 What makes the argument compelling + 系动词 is + not A but B 表语结构。参考译文：使这一论点有说服力的不是数据量，而是方法的严谨性。',
      },
      {
        qnum: 6, qtype: 'calc', topic: '英一小作文写作',
        stem: '【小作文提纲实战】外籍好友 Alex 准备在校园文化节做中国传统节日主题短演讲，写信向你咨询建议。请写出你的三段式英文写作提纲要点（推荐节日 + 两条具体建议）。',
        answer: '段1寒暄切题；段2推荐中秋节及理由 + 配图简洁幻灯片/出声排练把控语速两条建议；段3鼓励并愿协助排练。',
        keyPoints: ['格式正确：Dear Alex / Yours, Li Ming', '覆盖双要点：推荐具体节日及理由 + 至少两条演讲准备建议', '控制字数在 100-120 词'],
        explanation: '建议信三段骨架：第一段热情回应并切题；第二段推荐一个具有普世共鸣的节日（如中秋节）并给出两条可落地的演讲准备建议；第三段礼貌收尾并表达随时乐意协助排练。',
      },
    ],
  },
};

function buildShowcasePracticeExam(sid, data) {
  const id = String(sid || '').toLowerCase();
  const preset = PRACTICE_SHOWCASES[id]
    || (id.includes('math') ? PRACTICE_SHOWCASES.math1
      : id.includes('control') ? PRACTICE_SHOWCASES.control816
      : id.includes('polit') ? PRACTICE_SHOWCASES.politics
      : id.includes('en1_quiz') ? PRACTICE_SHOWCASES.kaoyan_en1_quiz : null);
  if (preset) {
    return {
      id: 'pe_showcase_' + preset.key,
      isShowcase: true,
      aiGenerated: false,
      subjectId: sid,
      subjectName: data?.name || sid,
      title: preset.title,
      tag: preset.tag,
      questions: JSON.parse(JSON.stringify(preset.questions)),
      answers: {},
      submitted: false,
      started: false,
      aiFeedback: null,
    };
  }
  // Custom deck fallback: pick up to 6 diverse questions directly from the user's deck
  const src = Array.isArray(data?.questions) ? data.questions.slice(0, 6) : [];
  const questions = src.map((q, idx) => {
    const isMulti = q.qtype === 'multi';
    const isSingle = q.qtype === 'single' || q.qtype === 'choice';
    const qtype = isMulti ? 'multi' : (isSingle ? 'single' : (q.qtype === 'fill' ? 'fill' : 'calc'));
    const opts = Array.isArray(q.options) ? q.options.map((o, oi) => {
      if (typeof o === 'string') {
        const lt = 'ABCDEF'[oi] || String(oi + 1);
        return { letter: lt, text: o.replace(/^[A-F][\.\)\s、]+/, '') };
      }
      return { letter: o.letter || 'ABCDEF'[oi], text: o.text || '' };
    }) : [];
    return {
      qnum: idx + 1,
      qtype,
      topic: (Array.isArray(q.topics) ? q.topics[0] : q.topic) || data?.name || '核心考点',
      stem: q.stem || '',
      options: opts,
      answer: String(q.answer || ''),
      keyPoints: [],
      explanation: q.explanation || q.analysis || '',
    };
  });
  return {
    id: 'pe_showcase_custom_' + sid,
    isShowcase: true,
    aiGenerated: false,
    subjectId: sid,
    subjectName: data?.name || sid,
    title: `${data?.name || '本题库'} · 精选综合体验卷`,
    tag: `${data?.name || '自定义题库'} · 官方体验卷`,
    questions,
    answers: {},
    submitted: false,
    started: false,
    aiFeedback: null,
  };
}

function openShowcasePracticeExam(resetFresh) {
  if (isVocabSubject()) return;
  const sid = state.subject;
  const data = DATA_CACHE[sid];
  const prog = state.quizProg[sid];
  if (!data || !prog) return;
  if (!prog.practiceExams) prog.practiceExams = {};
  const fresh = buildShowcasePracticeExam(sid, data);
  const saved = prog.practiceExams.showcase_demo;
  let exam;
  if (!resetFresh && saved && saved.isShowcase && saved.id === fresh.id && Array.isArray(saved.questions) && saved.questions.length) {
    exam = saved;
  } else {
    exam = fresh;
    prog.practiceExams.showcase_demo = exam;
  }
  activePracticeExam = exam;
  state.quizUI[sid].view = 'exam';
  saveState();
  renderCurrentSubject();
  const sc = document.querySelector('.stage-scroll');
  if (sc) sc.scrollTo({ top: 0, behavior: 'instant' });
}

function buildQuizWeakPayload(sid, data, prog) {
  const qs = Array.isArray(data?.questions) ? data.questions : [];
  const wrongQs = qs.filter(q => prog?.wrong?.[q.id]).slice(0, 8);
  const todayIds = new Set(getQuizTodayStudiedIds(prog));
  const todayQs = qs.filter(q => todayIds.has(String(q.id)) && !prog?.wrong?.[q.id]).slice(0, 8);
  const extractTopics = (list) => {
    const out = [];
    for (const q of list) {
      const ts = typeof questionTopics === 'function' ? questionTopics(q) : (Array.isArray(q.topics) ? q.topics : []);
      for (const t of ts) if (t && !out.includes(t)) out.push(t);
    }
    return out;
  };
  const weakTopics = extractTopics(wrongQs).slice(0, 8);
  const todayTopics = extractTopics(todayQs).slice(0, 8);
  const sampleTopics = extractTopics(qs.slice(0, 20)).slice(0, 10);
  return {
    weakTopics,
    todayTopics,
    sampleTopics,
    wrongStems: wrongQs.slice(0, 4).map(q => String(q.stem || '').slice(0, 120)),
    todayCount: todayIds.length,
  };
}

async function generateAiPracticeExam(opts = {}) {
  const silent = Boolean(opts && opts.silent);
  const mode = opts.mode || 'weak'; // 'weak' | 'mock'
  if (aiPracticeGenerating || isVocabSubject()) return;
  if (typeof activeModel === 'undefined' || !activeModel || typeof personalModel !== 'function') {
    if (!silent) {
      if (typeof showKeyToast === 'function') showKeyToast('请先绑定个人 AI Key 再生成专属练习卷', 'mid');
      if (typeof openAISetup === 'function') openAISetup();
    }
    return;
  }
  const sid = state.subject;
  const data = DATA_CACHE[sid];
  const prog = state.quizProg[sid];
  if (!data || !prog) return;
  const isMem = isQuizMemoryDeck(sid, data);
  const th = computeQuizExamThreshold(prog, data);
  const dayKey = 'exam_' + (typeof getTodayDateStr === 'function' ? getTodayDateStr() : 'today');

  aiPracticeGenerating = true;
  if (!silent && typeof showKeyToast === 'function') {
    showKeyToast(`✨ AI 正在结合「${data.name}」薄弱考点原创专属练习卷（约 15–25 秒）…`, '');
  }
  if (!silent || state.quizUI[sid]?.view === 'exam') renderCurrentSubject();

  try {
    const payload = buildQuizWeakPayload(sid, data, prog);
    const stemRule = isMem
      ? '本题库属于偏背诵/文科理解类：请命制 3 道单选 + 2 道多选 + 1 道材料分析/简答题，将用户的错题考点与易混概念设为最核心辨析选项。'
      : '本题库属于理工/计算推导类：请命制 3 道选择 + 2 道填空 + 1 道计算/证明解答大题，所有数学公式严格使用 LaTeX（行内用 $...$，选择题留空请直接写中文括号（ ）而不要输出 (\\quad)），步骤解答详尽严谨。';

    const prompt = `你是《${data.name}》金牌命题专家。请根据用户本地薄弱考点与近期刷题记录，原创一套高质量仿真练习卷（切勿原样照抄旧题，应做同考点变式深化）。
${stemRule}
模式：${mode === 'mock' ? '仿真综合冲刺模考卷' : '薄弱考点精准攻坚卷'}。
返回严格 JSON（不要 markdown 代码块）：
{
  "title": "本套练习卷中文标题（10-20字）",
  "questions": [
    {
      "qtype": "single | multi | fill | calc",
      "topic": "核心考点名称",
      "stem": "题干（公式用 $...$）",
      "options": [{"letter":"A","text":"选项A"},{"letter":"B","text":"选项B"},{"letter":"C","text":"选项C"},{"letter":"D","text":"选项D"}],
      "answer": "单选填 A，多选填 ABC，填空/解答填标准答案",
      "keyPoints": ["踩分点1","踩分点2"],
      "explanation": "清晰详尽的分步解析"
    }
  ]
}`;

    const out = await personalModel(prompt, {
      subject: data.name,
      deck_kind: isMem ? 'humanities_memorize' : 'stem_calculation',
      weak_topics: payload.weakTopics,
      today_topics: payload.todayTopics,
      deck_topics: payload.sampleTopics,
      recent_wrong_examples: payload.wrongStems,
    }, activeModel, null, null, { thinking: 'high' });

    if (!out || !Array.isArray(out.questions) || out.questions.length < 3) {
      throw new Error('AI 返回练习卷结构不完整，请重试');
    }

    const questions = out.questions.slice(0, 8).map((q, idx) => {
      const qt = ['single', 'multi', 'fill', 'calc'].includes(q.qtype) ? q.qtype : (Array.isArray(q.options) && q.options.length ? 'single' : 'calc');
      const opts = (qt === 'single' || qt === 'multi')
        ? (Array.isArray(q.options) ? q.options : []).slice(0, 4).map((o, oi) => {
          const lt = 'ABCD'[oi];
          if (typeof o === 'string') return { letter: lt, text: o.replace(/^[A-D][\.\)\s、]+/, '') };
          return { letter: String(o?.letter || lt).trim().toUpperCase()[0] || lt, text: String(o?.text || '').replace(/^[A-D][\.\)\s、]+/, '') };
        })
        : [];
      return {
        qnum: idx + 1,
        qtype: qt,
        topic: String(q.topic || data.name).trim(),
        stem: String(q.stem || '').trim(),
        options: opts,
        answer: String(q.answer || '').trim(),
        keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints.map(String) : [],
        explanation: String(q.explanation || '').trim(),
      };
    }).filter(x => x.stem);

    const exam = {
      id: 'pe_ai_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      isShowcase: false,
      aiGenerated: true,
      subjectId: sid,
      subjectName: data.name,
      title: String(out.title || `${data.name} · AI 专属练习卷`).trim(),
      tag: `${data.name} · AI 专属原创练习卷`,
      questions,
      answers: {},
      submitted: false,
      started: false,
      generatedAtCount: th.todayCount,
      targetThreshold: th.target,
      reachedThreshold: th.todayCount >= th.target,
      updatedAt: Date.now(),
      aiFeedback: null,
    };

    if (!prog.practiceExams) prog.practiceExams = {};
    prog.practiceExams[dayKey] = exam;
    saveState();

    const stillOnSubject = state.subject === sid;
    if (stillOnSubject && (!silent || state.quizUI[sid]?.view === 'exam')) {
      activePracticeExam = exam;
      state.quizUI[sid].view = 'exam';
      if (typeof showKeyToast === 'function') showKeyToast('✨ AI 专属练习卷已生成！', 'ok');
    } else if (typeof showKeyToast === 'function') {
      showKeyToast(`✨ 「${data.name}」AI 练习卷已在后台备好，切回该学科「练习卷」即可开刷！`, 'ok');
    }
  } catch (e) {
    if (!silent && state.subject === sid && typeof showKeyToast === 'function') {
      showKeyToast('AI 生成练习卷失败：' + (e?.message || '请稍后再试'), 'no');
    }
  } finally {
    aiPracticeGenerating = false;
    if (state.subject === sid && (!silent || state.quizUI[sid]?.view === 'exam')) {
      renderCurrentSubject();
    }
  }
}

// Background silent auto-generation ONLY for humanities / memorization subjects!
// STEM / calculation subjects NEVER auto-generate in background (user manually triggers on 「练习卷」 tab).
function maybeAutoGenerateQuizExam() {
  if (aiPracticeGenerating || isVocabSubject()) return;
  if (typeof activeModel === 'undefined' || !activeModel || typeof personalModel !== 'function') return;
  const sid = state.subject;
  const data = DATA_CACHE[sid];
  const prog = state.quizProg?.[sid];
  if (!data || !prog) return;
  if (!isQuizMemoryDeck(sid, data)) return; // STEM -> manual only!

  const th = computeQuizExamThreshold(prog, data);
  if (th.todayCount < th.target) return;
  const dayKey = 'exam_' + (typeof getTodayDateStr === 'function' ? getTodayDateStr() : 'today');
  const existing = prog.practiceExams?.[dayKey];
  if (existing && existing.aiGenerated) return;

  const guardKey = `${sid}|${dayKey}`;
  if (aiQuizAutoAttempted.has(guardKey)) return;
  aiQuizAutoAttempted.add(guardKey);
  setTimeout(() => generateAiPracticeExam({ silent: true, mode: 'weak' }), 500);
}

/* ==================== INTERACTION & GRADING ==================== */
function pickPracticeExamOption(qnum, letter) {
  if (!activePracticeExam || activePracticeExam.submitted) return;
  const q = (activePracticeExam.questions || []).find(x => x.qnum === qnum);
  if (!q) return;
  if (!activePracticeExam.answers) activePracticeExam.answers = {};
  if (q.qtype === 'multi') {
    const cur = new Set(String(activePracticeExam.answers[qnum] || '').split('').filter(Boolean));
    if (cur.has(letter)) cur.delete(letter); else cur.add(letter);
    activePracticeExam.answers[qnum] = [...cur].sort().join('');
  } else {
    activePracticeExam.answers[qnum] = letter;
  }
  activePracticeExam.started = true;
  activePracticeExam.updatedAt = Date.now();
  if (typeof playSfx === 'function') playSfx('flip');
  saveState();
  renderCurrentSubject();
}

function setPracticeExamText(qnum, val) {
  if (!activePracticeExam || activePracticeExam.submitted) return;
  if (!activePracticeExam.answers) activePracticeExam.answers = {};
  activePracticeExam.answers[qnum] = String(val || '');
  activePracticeExam.started = true;
  activePracticeExam.updatedAt = Date.now();
  saveState();
}

async function loadPracticeExamInkLines(sid, examId) {
  const targetKey = `${sid}/practice-exam/${examId}`;
  if (typeof ink !== 'undefined' && ink.key === targetKey && Array.isArray(ink.lines)) {
    const live = ink.lines.filter(s => !s.erase);
    if (live.length) return ink.lines.map(s => ({ erase: !!s.erase, color: s.color, points: s.points }));
  }
  if (typeof inkDatabase === 'function') {
    try {
      const db = await inkDatabase();
      const saved = await new Promise((res) => {
        const req = db.transaction('pages', 'readonly').objectStore('pages').get(targetKey);
        req.onsuccess = () => res(req.result || null);
        req.onerror = () => res(null);
      });
      const arr = Array.isArray(saved) ? saved : (saved?.lines || []);
      if (arr.some(s => !s.erase)) return arr;
    } catch {}
  }
  return [];
}

function resolvePracticeQuestionTopics(q) {
  if (Array.isArray(q.topics) && q.topics.length) {
    return (typeof topicNames === 'function' ? topicNames(q.topics) : q.topics).slice(0, 2);
  }
  const rawTopic = String(q.topic || '').trim();
  if (rawTopic) {
    const matched = typeof matchTopics === 'function' ? matchTopics(rawTopic) : [];
    if (matched.length) return matched.slice(0, 2);
    return [rawTopic];
  }
  const fromStem = typeof matchTopics === 'function' ? matchTopics(String(q.stem || '')) : [];
  return fromStem.slice(0, 2);
}

/* ==================== SMART LOCAL MATH & LONG-PROCESS ANSWER MATCHER ==================== */
function expandLatexFracsAndRoots(raw) {
  let s = String(raw || '');
  // Convert \frac{a}{b} (handles nested braces cleanly)
  for (let guard = 0; guard < 12 && /\\d?frac\s*\{/.test(s); guard++) {
    s = s.replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '(($1)/($2))');
  }
  // Convert \sqrt{a}
  for (let guard = 0; guard < 8 && /\\sqrt\s*\{/.test(s); guard++) {
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, 'sqrt($1)');
  }
  return s;
}

function canonicalizeMathExpr(raw) {
  let s = expandLatexFracsAndRoots(raw);
  s = s
    .replace(/\$+/g, ' ')
    .replace(/\\(?:displaystyle|left|right|quad|qquad|big|Big|bigg|Bigg)\b/g, ' ')
    .replace(/\\[,;:!]/g, ' ')
    .replace(/\\(?:text|mathrm|operatorname|mathbf)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\(arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|cot|sec|csc|ln|log|exp|sqrt|abs)\b/gi, '$1')
    .replace(/\\pi\b/gi, ' pi ')
    .replace(/π/g, ' pi ')
    .replace(/\\(?:cdot|times)\b/g, '*')
    .replace(/[×·∙]/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—－]/g, '-')
    .replace(/＋/g, '+')
    .replace(/[＝≈]/g, '=')
    .replace(/（/g, '(').replace(/）/g, ')')
    .replace(/\[/g, '(').replace(/\]/g, ')')
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/⁻¹/g, '^(-1)')
    .replace(/ω_?n/gi, 'wn').replace(/ζ/g, 'zeta')
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:rad\/s|dB\/dec|dB|m\/s|Hz|秒)\b/gi, '$1')
    .replace(/\b(\d+(?:\.\d+)?)\s+s\b/g, '$1')
    .replace(/[\u4e00-\u9fff]+[。，、；：！？]*$/g, '')
    .replace(/[。，、；：！？.,;]+$/g, '')
    .trim();
  // Strip curly braces used for LaTeX grouping like e^{-x} or x^{2}
  s = s.replace(/\{([^{}]+)\}/g, '($1)');
  // Normalize compact trig/log notation: cosx -> cos(x), sin x -> sin(x)
  s = s.replace(/\b(arcsin|arccos|arctan|sin|cos|tan|ln|log|exp|sqrt|abs)\s*\(/gi, (_, fn) => fn.toLowerCase() + '(');
  s = s.replace(/\b(sin|cos|tan|ln|log|sqrt)\s+([a-zA-Z0-9]+)\b/gi, (_, fn, arg) => `${fn.toLowerCase()}(${arg})`);
  s = s.replace(/\b(sin|cos|tan|ln|log)(x|t|s|y)\b/gi, (_, fn, arg) => `${fn.toLowerCase()}(${arg})`);
  s = s.replace(/\bpi\b/gi, 'pi');
  return s.replace(/\s+/g, ' ').trim();
}

function stripLhsPrefix(expr) {
  const s = String(expr || '').trim();
  const idx = s.lastIndexOf('=');
  if (idx < 0) return s;
  const lhs = s.slice(0, idx).trim();
  const rhs = s.slice(idx + 1).trim();
  if (rhs && lhs.length <= 24 && /^[a-zA-Z0-9_'′\s()\u0370-\u03ff]+$/.test(lhs)) {
    return rhs;
  }
  return s;
}

function buildSafeMathEvaluator(expr) {
  let s = String(expr || '').trim().toLowerCase();
  if (!s || s.length > 140) return null;
  if (/[\u4e00-\u9fff]/.test(s)) return null;
  // Tokenize known functions & constants first
  const TOKENS = [
    ['arcsin', 'Math.asin'], ['arccos', 'Math.acos'], ['arctan', 'Math.atan'],
    ['asin', 'Math.asin'], ['acos', 'Math.acos'], ['atan', 'Math.atan'],
    ['sqrt', 'Math.sqrt'], ['abs', 'Math.abs'], ['exp', 'Math.exp'],
    ['sin', 'Math.sin'], ['cos', 'Math.cos'], ['tan', 'Math.tan'],
    ['ln', 'Math.log'], ['log', 'Math.log10'], ['pi', 'Math.PI'],
  ];
  const map = [];
  for (const [kw, js] of TOKENS) {
    const re = new RegExp(`\\b${kw}\\b`, 'g');
    s = s.replace(re, () => {
      const id = map.length;
      map.push({ kw, js, isConst: kw === 'pi' });
      return `«${id}»`;
    });
  }
  s = s.replace(/\s+/g, '');
  if (!s) return null;
  // Insert implicit multiplication cleanly (distinct «id» delimiters never collide with digits!)
  s = s
    .replace(/(\d)(?=[a-z(«])/g, '$1*')
    .replace(/(\))(?=[0-9a-z(«])/g, '$1*')
    .replace(/(«\d+»)(?=[0-9a-z(«])/g, (m, tok) => {
      const idx = Number(tok.slice(1, -1));
      return map[idx]?.isConst ? `${tok}*` : tok;
    })
    .replace(/([a-z])(?=[(«])/g, '$1*')
    .replace(/([a-z])(?=[a-z])/g, '$1*');
  // Restore function/constant tokens & standalone Euler e
  s = s.replace(/\be\b/g, 'Math.E');
  s = s.replace(/«(\d+)»/g, (_, idx) => map[Number(idx)].js);
  s = s.replace(/\^/g, '**');
  // Strict safety whitelist check
  const stripped = s
    .replace(/Math\.(?:asin|acos|atan|sqrt|abs|exp|sin|cos|tan|log10|log|PI|E)/g, '')
    .replace(/\b[xtsykabcn]\b/g, '');
  if (!/^[0-9.+\-*/()]+$/.test(stripped)) return null;
  try {
    return new Function('x', 't', 's', 'y', 'k', 'a', 'b', 'c', 'n', `"use strict"; return (${s});`);
  } catch {
    return null;
  }
}

function areMathExprsEquivalent(rawA, rawB) {
  const cA = stripLhsPrefix(canonicalizeMathExpr(rawA));
  const cB = stripLhsPrefix(canonicalizeMathExpr(rawB));
  if (!cA || !cB) return false;
  if (cA.replace(/\s+/g, '').toLowerCase() === cB.replace(/\s+/g, '').toLowerCase()) return true;
  const fnA = buildSafeMathEvaluator(cA);
  const fnB = buildSafeMathEvaluator(cB);
  if (!fnA || !fnB) return false;
  const probes = [0.73, 1.37, 2.19, 3.05, 4.11];
  let validPairs = 0;
  for (const p of probes) {
    try {
      const va = fnA(p, p, p, 1.9, 1.4, 1.13, 1.71, 2.33, 2.5);
      const vb = fnB(p, p, p, 1.9, 1.4, 1.13, 1.71, 2.33, 2.5);
      if (typeof va !== 'number' || typeof vb !== 'number' || !Number.isFinite(va) || !Number.isFinite(vb)) continue;
      validPairs++;
      const tol = 1e-3 * Math.max(1, Math.abs(vb));
      if (Math.abs(va - vb) > tol) return false;
    } catch {
      return false;
    }
  }
  return validPairs >= 3;
}

function extractAnswerCandidatesFromProcess(userText) {
  const text = String(userText || '').trim();
  if (!text) return [];
  const out = [];
  const push = (v) => {
    const t = String(v || '').trim().replace(/^[：:=是为\s]+/, '').replace(/[。；;，,！!]+$/, '').trim();
    if (t && !out.includes(t)) out.push(t);
  };
  push(text);
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length) {
    push(lines[lines.length - 1]);
    if (lines.length >= 2) push(lines[lines.length - 2]);
  }
  // Extract conclusion fragments after Chinese/math conclusion markers
  const markerRe = /(?:最终答案|标准答案|答案为|答案|特解为|特解|结果为|结果|解得|求得|故|所以|因此|即|得|∴|=>|⇒)\s*[：:为是]?\s*([^\n。；;]+)/gi;
  let m;
  while ((m = markerRe.exec(text)) !== null) {
    push(m[1]);
  }
  // Extract RHS after each '=' (especially last '=' on every line!)
  for (const line of lines) {
    const eqParts = line.split(/[=＝≈]/);
    if (eqParts.length >= 2) {
      push(eqParts[eqParts.length - 1]);
      push(eqParts.slice(-2).join('='));
    }
  }
  // Also extract standalone $...$ LaTeX segments
  const latexSegs = text.match(/\$[^$]+\$/g) || [];
  latexSegs.forEach(push);
  return out;
}

function smartLocalAnswerMatch(userText, refAnswer, qtype = 'fill', keyPoints = []) {
  const uRaw = String(userText || '').trim();
  const rRaw = String(refAnswer || '').trim();
  if (!uRaw || !rRaw) return { ok: false, mode: 'empty', detail: '' };

  const isLongProcess = uRaw.length > Math.max(24, rRaw.length * 1.6) || uRaw.includes('\n');
  const candidates = extractAnswerCandidatesFromProcess(uRaw);
  const refParts = [rRaw];
  const refLatex = rRaw.match(/\$[^$]+\$/g) || [];
  refLatex.forEach(s => { if (!refParts.includes(s)) refParts.push(s); });

  // 1) Direct or symbolic/numerical mathematical equivalence against any extracted conclusion candidate
  for (const cand of candidates) {
    for (const ref of refParts) {
      if (areMathExprsEquivalent(cand, ref)) {
        return {
          ok: true,
          mode: isLongProcess ? 'process_math' : 'math',
          detail: isLongProcess ? '长过程最终结论数学等价' : '数学等价命中',
        };
      }
    }
  }

  // 2) Multi-part quantitative answer (e.g., "ωn = 4 rad/s, ζ = 0.5, ts = 2 s")
  const subParts = rRaw.split(/[,，;；]+/).map(x => x.trim()).filter(Boolean);
  if (subParts.length >= 2 && subParts.length <= 5 && subParts.every(sp => /[=＝≈]/.test(sp))) {
    const neededVals = subParts.map(sp => stripLhsPrefix(canonicalizeMathExpr(sp))).filter(Boolean);
    if (neededVals.length === subParts.length) {
      const userSubCands = [];
      uRaw.split(/[,，;；\n]+/).forEach(seg => {
        const rhs = stripLhsPrefix(canonicalizeMathExpr(seg));
        if (rhs) userSubCands.push(rhs);
      });
      const numMatches = uRaw.match(/-?\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?/g) || [];
      numMatches.forEach(n => userSubCands.push(n));
      const allMatched = neededVals.every(nv => userSubCands.some(uc => areMathExprsEquivalent(uc, nv)));
      if (allMatched) {
        return {
          ok: true,
          mode: isLongProcess ? 'process_multi' : 'multi_val',
          detail: `全部 ${neededVals.length} 项核心数值结果匹配`,
        };
      }
    }
  }

  // 3) Short Chinese fill-in-the-blank (e.g. "大" / "小" / "收敛" / "发散")
  const cleanRefZh = rRaw.replace(/[\s。，、；：！？,.()（）]/g, '');
  if (/^[\u4e00-\u9fff]{1,6}$/.test(cleanRefZh)) {
    const cleanUser = uRaw.replace(/[\s。，、；：！？,.()（）]/g, '');
    if (cleanUser === cleanRefZh) {
      return { ok: true, mode: 'exact_zh', detail: '精确命中' };
    }
    const negRe = new RegExp(`(?:不|非|无|并非|不是)${cleanRefZh}`);
    if (cleanUser.includes(cleanRefZh) && !negRe.test(cleanUser)) {
      // Guard opposite single-char antonyms like "大" vs "由大变小"
      const lastLine = (uRaw.split(/\r?\n/).filter(Boolean).pop() || uRaw).trim();
      if (lastLine.includes(cleanRefZh) && !negRe.test(lastLine)) {
        return { ok: true, mode: 'process_zh', detail: '结论关键词命中' };
      }
    }
  }

  // 4) Humanities / Material Analysis open-ended key-point coverage check
  const hasPureChineseRef = /[\u4e00-\u9fff]{6,}/.test(rRaw);
  if (qtype === 'calc' && hasPureChineseRef) {
    const stopWords = new Set(['不是', '而是', '必须', '可以', '应该', '具有', '进行', '以及', '通过', '结合', '因为', '所以', '因此', '从而', '但是', '同时', '方面', '问题', '作用', '关系']);
    const poolText = [rRaw, ...(Array.isArray(keyPoints) ? keyPoints : [])].join(' ');
    const kwSet = new Set();
    const rawSegs = poolText.match(/[\u4e00-\u9fff]{2,6}/g) || [];
    for (const seg of rawSegs) {
      if (seg.length >= 2 && seg.length <= 5 && !stopWords.has(seg)) kwSet.add(seg);
      else if (seg.length > 5) {
        const sub = seg.slice(0, 4);
        if (!stopWords.has(sub)) kwSet.add(sub);
      }
    }
    const kws = [...kwSet].slice(0, 10);
    if (kws.length >= 2 && uRaw.length >= 12) {
      const hitCnt = kws.filter(k => uRaw.includes(k)).length;
      if (hitCnt >= Math.max(2, Math.ceil(kws.length * 0.35))) {
        return { ok: true, mode: 'keywords', detail: `命中 ${hitCnt}/${kws.length} 项核心踩分要点` };
      }
    }
    return { ok: false, mode: 'humanities_self', detail: '文科材料分析题建议对照下方踩分点自评（接入 AI 可深度阅卷）' };
  }

  return { ok: false, mode: 'mismatch', detail: '' };
}
window.smartLocalAnswerMatch = smartLocalAnswerMatch;

function isPracticeFillCorrect(userText, refAnswer, qtype = 'fill', keyPoints = []) {
  return smartLocalAnswerMatch(userText, refAnswer, qtype, keyPoints).ok;
}

function exitPracticeExamFullscreen() {
  document.body.classList.remove('pe-fs', 'pe-ink-mode');
}

function openPracticeExamWhiteboard() {
  if (document.body.classList.contains('desk-zen')) {
    document.body.classList.remove('desk-zen', 'desk-zen-pre', 'desk-zen-animating', 'desk-zen-exiting', 'desk-zen-exiting-start');
    if (typeof clearZenStageInline === 'function') clearZenStageInline();
  }
  if (document.body.classList.contains('ink-work')) {
    if (typeof closeHandwriting === 'function') closeHandwriting(true);
    return;
  }
  if (typeof openHandwriting === 'function') {
    document.body.classList.add('pe-ink-mode');
    openHandwriting(false);
  }
}

function openPracticeExamManualAnswer() {
  if (!document.body.classList.contains('ink-work')) {
    openPracticeExamWhiteboard();
    setTimeout(() => {
      if (typeof toggleInkAnswerDrawer === 'function') toggleInkAnswerDrawer(true);
    }, 60);
  } else if (typeof toggleInkAnswerDrawer === 'function') {
    toggleInkAnswerDrawer();
  }
}

function togglePracticeExamFullscreen() {
  if (document.body.classList.contains('ink-work')) {
    if (typeof closeHandwriting === 'function') closeHandwriting(true);
    exitPracticeExamFullscreen();
    return;
  }
  if (document.body.classList.contains('pe-fs')) {
    exitPracticeExamFullscreen();
    if (typeof playSfx === 'function') playSfx('flip');
    return;
  }
  // Clicking the expand button on Practice Exam defaults to opening the split-screen infinite whiteboard!
  openPracticeExamWhiteboard();
  if (typeof playSfx === 'function') playSfx('flip');
}

function hasValidAiDerivationEvidence(item) {
  if (!item || item.hasDerivation !== true) return false;
  const snip = String(item.derivationSnippet || '').trim();
  if (snip.length < 4) return false;
  if (/^(无|没有|空白|未写|未作答|涂鸦|乱画|波浪线|随手画|仅选|只选|仅勾|无过程|无推导|无有效推导|none|n\/a|blank|empty|scribble)$/i.test(snip)) {
    return false;
  }
  return true;
}

function summarizePracticeExamXp(sid, exam) {
  const prog = state.quizProg?.[sid];
  const concepts = prog?.concepts || {};
  let totalXp = 0;
  const topicSet = new Set();
  const recognizedSet = new Set();
  const completeSet = new Set();
  const perQ = {};
  for (const q of (exam.questions || [])) {
    const cKey = exam.conceptKeys?.[q.qnum];
    const entry = cKey ? concepts[cKey] : null;
    if (!entry) continue;
    const xp = typeof topicXpAmount === 'function' ? topicXpAmount(entry) : 0;
    if (xp <= 0) continue;
    const lbl = typeof topicRewardLabel === 'function' ? topicRewardLabel(entry) : `+${xp} 经验`;
    perQ[q.qnum] = { xp, label: lbl, used: entry.used || [], complete: entry.completeUsed || [] };
    totalXp += xp;
    (entry.used || []).forEach(t => { topicSet.add(t); recognizedSet.add(t); });
    if (!entry.used?.length) (entry.topics || []).forEach(t => topicSet.add(t));
    (entry.completeUsed || []).forEach(t => completeSet.add(t));
  }
  exam.xpSummary = {
    totalXp,
    topicCount: topicSet.size,
    recognizedCount: recognizedSet.size,
    completeCount: completeSet.size,
    perQ,
    aiVerified: Boolean(exam.xpSummary?.aiVerified),
    aiPending: Boolean(exam.xpSummary?.aiPending),
    inkTranscript: exam.xpSummary?.inkTranscript || '',
  };
  return exam.xpSummary;
}

let peAiGradeBusy = false;

async function submitPracticeExam(mode = 'typed') {
  if (!activePracticeExam || activePracticeExam.submitted) return;
  const exam = activePracticeExam;
  const sid = exam.subjectId || state.subject;
  const prog = state.quizProg?.[sid];
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel && typeof personalModel === 'function';
  const inkLines = await loadPracticeExamInkLines(sid, exam.id);
  const hasBoardInk = inkLines.some(s => !s.erase);

  // Dedicated Handwriting Grading Mode: requires AI + whiteboard strokes (or typed/picked answers)
  if (mode === 'handwriting') {
    if (!hasAi) {
      if (typeof showKeyToast === 'function') showKeyToast('手写答案判分需先绑定个人 AI Key（离线可点「填入答案判分」）', 'mid');
      if (typeof openAISetup === 'function') openAISetup();
      return;
    }
    const hasPaperAnswers = Object.values(exam.answers || {}).some(v => String(v || '').trim().length > 0);
    if (!hasBoardInk && !hasPaperAnswers) {
      if (typeof showKeyToast === 'function') showKeyToast('请先在右侧无界草稿纸上写下解题过程或答案，再点「手写答案判分」', 'mid');
      return;
    }
    if (peAiGradeBusy) return;
    await gradePracticeExamHandwritingAi(sid, exam, inkLines);
    return;
  }

  exam.submitted = true;
  exam.started = true;
  exam.gradeMode = 'typed';
  exam.updatedAt = Date.now();
  exam.localEval = {};

  let totalRight = 0, totalCount = 0;
  let objRight = 0, objTotal = 0;
  const objResults = {};
  for (const q of (exam.questions || [])) {
    totalCount++;
    const isObj = q.qtype === 'single' || q.qtype === 'multi';
    if (isObj) {
      objTotal++;
      const picked = String(exam.answers?.[q.qnum] || '').toUpperCase().split('').sort().join('');
      const ans = String(q.answer || '').toUpperCase().split('').sort().join('');
      const ok = Boolean(picked && picked === ans);
      objResults[q.qnum] = { picked, ok };
      if (ok) { objRight++; totalRight++; }
    } else {
      const rawAns = String(exam.answers?.[q.qnum] || '').trim();
      const matchRes = rawAns ? smartLocalAnswerMatch(rawAns, q.answer, q.qtype, q.keyPoints) : { ok: false, mode: 'empty', detail: '' };
      exam.localEval[q.qnum] = { answered: rawAns.length >= 1, ...matchRes };
      if (matchRes.ok) totalRight++;
    }
  }
  exam.score = {
    right: totalRight,
    total: totalCount,
    objRight,
    objTotal,
    pct: totalCount ? Math.round(totalRight * 100 / totalCount) : 0,
  };

  const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);

  // Unified XP & Knowledge-Point Credit (exact same rule as 刷题模式 / 扫卷手写模式!)
  // - Blank / unanswered questions: 0 XP!
  // - Offline typed long-process / fill / choice answers: accurately graded via smartLocalAnswerMatch!
  if (prog) {
    if (!prog.concepts || typeof prog.concepts !== 'object') prog.concepts = {};
    exam.conceptKeys = {};
    for (const q of (exam.questions || [])) {
      const isObj = q.qtype === 'single' || q.qtype === 'multi';
      const isFill = q.qtype === 'fill';
      const rawAns = String(exam.answers?.[q.qnum] || '').trim();
      const answered = isObj
        ? Boolean(objResults[q.qnum]?.picked)
        : (isFill ? rawAns.length >= 1 : rawAns.length >= 3);
      if (!answered) continue;

      const topics = resolvePracticeQuestionTopics(q);
      if (!topics.length) continue;
      const isOk = isObj
        ? Boolean(objResults[q.qnum]?.ok)
        : Boolean(exam.localEval?.[q.qnum]?.ok);
      const typedWork = !isObj && rawAns.length >= 8;
      // Strict fairness: wrong answer with NO written derivation earns 0 XP and records NO concept credit!
      if (!isOk && !typedWork) continue;
      const cKey = `${today}/pe_${exam.id}_q${q.qnum}`;
      exam.conceptKeys[q.qnum] = cKey;
      const localUsed = (!isObj && rawAns.length >= 2 && typeof solutionTopics === 'function')
        ? solutionTopics(rawAns, topics)
        : [];

      prog.concepts[cKey] = {
        date: today,
        uid: `pe_${exam.id}_q${q.qnum}`,
        practiceExam: true,
        examTitle: exam.title || '',
        qnum: q.qnum,
        topics,
        used: localUsed,
        typedUsed: localUsed,
        inkUsed: [],
        completeUsed: [],
        correct: isOk,
        directCorrect: isOk && !typedWork && localUsed.length === 0,
        offlineMode: !hasAi,
        offlineWork: !hasAi && typedWork,
        updatedAt: Date.now(),
      };
    }
    summarizePracticeExamXp(sid, exam);
  }

  if (typeof playSfx === 'function') playSfx(exam.score.pct >= 60 ? 'ok' : 'mid');
  saveState();
  renderCurrentSubject();
  const sc = document.querySelector('.stage-scroll');
  if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });

  // When AI is bound: also run background deep review on typed steps or whiteboard ink
  if (hasAi) {
    const subjItems = (exam.questions || [])
      .filter(q => q.qtype === 'fill' || q.qtype === 'calc')
      .map(q => ({ qnum: q.qnum, topic: q.topic, stem: q.stem, ref: q.answer, user: String(exam.answers?.[q.qnum] || '').trim() }))
      .filter(x => x.user.length >= 1 || hasBoardInk);
    if (hasBoardInk || subjItems.length) {
      exam.xpSummary = { ...(exam.xpSummary || {}), aiPending: true };
      renderCurrentSubject();
      gradeAndAnalyzePracticeExamAi(sid, exam, subjItems, inkLines);
    }
  }
}

async function gradePracticeExamHandwritingAi(sid, exam, inkLines) {
  peAiGradeBusy = true;
  const hwBtns = [...document.querySelectorAll('.pe-paper .rs-hw-grade-btn')];
  hwBtns.forEach(b => { b.disabled = true; b.dataset.oldTxt = b.textContent; b.textContent = '⏳ AI 正在识别草稿纸并逐题判分…'; });
  if (typeof showKeyToast === 'function') showKeyToast('✨ 正在调用 AI 视觉识别草稿纸手写题号、解题过程与结论…', '');

  try {
    const hasBoardInk = Array.isArray(inkLines) && inkLines.some(s => !s.erase);
    let imgData = null;
    if (hasBoardInk && typeof inkImage === 'function') {
      try { imgData = inkImage(inkLines); } catch {}
    }
    const questionsPayload = (exam.questions || []).map(q => ({
      qnum: q.qnum,
      qtype: q.qtype,
      topic: q.topic,
      topics: resolvePracticeQuestionTopics(q),
      stem: q.stem,
      options: (q.options || []).map(o => `${o.letter}) ${o.text}`),
      standard_answer: q.answer,
      key_points: q.keyPoints || [],
      paper_selected_or_typed: String(exam.answers?.[q.qnum] || '').trim(),
    }));

    const prompt = [
      `你是《${exam.subjectName}》资深阅卷与视觉识图专家。用户左侧看卷、右侧在无界草稿纸上手写作答（也可能在左侧点选或输入了部分答案）。请你结合题干、标准答案与草稿纸手写图片，严格逐题判分：`,
      '1) 【支持带题号 + 忘记写题号智能语义匹配】：',
      '   - 若草稿纸写了题号（如 1. / 第2题 / (4) / Q6），按题号直接归属；',
      '   - 若用户忘记写题号，请根据手写区块中的公式结构、积分/微分/矩阵符号、中间算式和最终数值，与 questions 列表中各题题干精准语义匹配，并将 matchedBy 标为 "semantic"！',
      '2) 【严格漏题与涂鸦零幻觉铁律（极重要！）】：',
      '   - 若草稿纸上只有空白、无意义的随手涂鸦/波浪线/划痕/杂线，没有任何可辨认的题号、选项字母、数学算式或有效文字：必须判定为未手写作答！若该题 paper_selected_or_typed 也为空，严格返回 answered: false, hasDerivation: false, derivationSnippet: "", correct: false, score: 0, used: [], completeUsed: []！',
      '   - 严禁根据题干或候选 topics 瞎猜用户用过什么知识点！仅点了选择题选项（如 paper_selected_or_typed 为 "B"）或只写了孤立字母、而草稿纸与输入框均无明确数学推导步骤的题目，必须严格返回 hasDerivation: false, derivationSnippet: "", used: [], completeUsed: []！',
      '3) 【严谨判对错与兼容红笔自改】：',
      '   - 若 paper_selected_or_typed 已有作答，以 paper_selected_or_typed 优先，同时结合草稿纸过程评判知识点；',
      '   - 填空/解答题：只要过程合理且最终结论与 standard_answer 数学等价（哪怕写法/化简形式不同，或写了较长推导过程），就判 correct: true 并给满分或高分；',
      '   - 若用户已用红笔在自己原答案上画斜线/红叉表示做错（哪怕旁边红笔订正了正解），必须判 correct: false。',
      '4) 【知识点与高阶运用评审】：',
      '   - 只有当你亲眼看到用户写出了具体的数学公式、定理变换或有效文字推导过程，并能把看到的原文摘录到 derivationSnippet 字段时，才允许将 hasDerivation 设为 true 并填写 used / completeUsed（优先用候选 topics 名称）。',
      '严格返回 JSON（不要 markdown 代码块），results 数组必须覆盖卷面每一道题：',
      '{"inkTranscript":"按题号归纳的草稿纸手写要点（纯涂鸦/空白留空）","results":[{"qnum":1,"answered":true,"matchedBy":"number|semantic|paper|none","recognizedAnswer":"识别到的选项字母或最终答案","hasDerivation":false,"derivationSnippet":"亲眼看到的推导公式原文，无推导则必须为空字符串","correct":true,"score":10,"max":10,"used":[],"completeUsed":[],"comment":"40字以内精炼点评"}]}'
    ].join('\n');

    const res = await personalModel(prompt, {
      subject: exam.subjectName,
      questions: questionsPayload,
    }, activeModel, null, imgData, { thinking: 'high' });

    if (!res || !Array.isArray(res.results)) {
      throw new Error('AI 未返回逐题判分结果，请重试');
    }

    const prog = state.quizProg?.[sid];
    const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
    exam.submitted = true;
    exam.started = true;
    exam.gradeMode = 'handwriting';
    exam.updatedAt = Date.now();
    exam.handwritingResults = {};
    exam.aiFeedback = [];
    if (prog && (!prog.concepts || typeof prog.concepts !== 'object')) prog.concepts = {};
    exam.conceptKeys = {};

    let totalRight = 0, totalCount = 0, objRight = 0, objTotal = 0, answeredCount = 0, semanticCount = 0;

    for (const q of (exam.questions || [])) {
      totalCount++;
      const isObj = q.qtype === 'single' || q.qtype === 'multi';
      if (isObj) objTotal++;
      const r = res.results.find(x => Number(x.qnum) === q.qnum) || {};
      const paperAns = String(exam.answers?.[q.qnum] || '').trim();
      const recAns = String(r.recognizedAnswer || '').trim();
      const answered = Boolean(paperAns) || Boolean(r.answered);
      if (answered) answeredCount++;
      const matchedBy = paperAns ? 'paper' : (r.matchedBy === 'semantic' ? 'semantic' : (answered ? 'number' : 'none'));
      if (matchedBy === 'semantic') semanticCount++;

      let isOk = false;
      if (isObj) {
        // Left-side clicked option takes precedence; otherwise fill recognized letter from whiteboard
        let picked = paperAns.toUpperCase().replace(/[^A-F]/g, '').split('').sort().join('');
        if (!picked && answered && recAns) {
          picked = recAns.toUpperCase().replace(/[^A-F]/g, '').split('').sort().join('');
          if (picked) exam.answers[q.qnum] = picked;
        }
        const std = String(q.answer || '').toUpperCase().replace(/[^A-F]/g, '').split('').sort().join('');
        if (picked && std) {
          // Respect red-pen self-correction override if AI explicitly flagged wrong despite correction
          isOk = (r.correct === false && !paperAns) ? false : (picked === std);
        } else {
          isOk = Boolean(answered && r.correct === true);
        }
        if (isOk) { objRight++; totalRight++; }
      } else {
        isOk = Boolean(answered && r.correct === true);
        if (isOk) totalRight++;
      }

      const maxPts = Number(r.max) || (q.qtype === 'calc' ? 10 : 5);
      const pts = answered ? (typeof r.score === 'number' ? r.score : (isOk ? maxPts : 0)) : 0;
      const comment = String(r.comment || (answered ? '' : '草稿纸与卷面均未检测到本题作答')).trim();

      exam.handwritingResults[q.qnum] = {
        answered,
        matchedBy,
        recognizedAnswer: recAns || paperAns,
        correct: isOk,
        score: pts,
        max: maxPts,
        comment,
      };
      if (!isObj) {
        exam.aiFeedback.push({ qnum: q.qnum, score: pts, max: maxPts, correct: isOk, comment });
      }

      // Strictly credit XP ONLY when answered AND (correct OR genuinely verified written derivation)!
      // Wrong choice with blank/scribbled whiteboard earns 0 XP and 0 knowledge points!
      const validDeriv = hasValidAiDerivationEvidence(r);
      const aiUsed = validDeriv
        ? (typeof topicNames === 'function' ? topicNames(r.used || []) : (r.used || []))
        : [];
      const aiComp = validDeriv
        ? (typeof topicNames === 'function' ? topicNames(r.completeUsed || []) : (r.completeUsed || []))
            .filter(t => aiUsed.includes(t))
        : [];

      if (prog && answered && (isOk || aiUsed.length > 0)) {
        const topics = resolvePracticeQuestionTopics(q);
        const cKey = `${today}/pe_${exam.id}_q${q.qnum}`;
        exam.conceptKeys[q.qnum] = cKey;
        prog.concepts[cKey] = {
          date: today,
          uid: `pe_${exam.id}_q${q.qnum}`,
          practiceExam: true,
          examTitle: exam.title || '',
          qnum: q.qnum,
          topics: topics.length ? topics : aiUsed,
          used: aiUsed,
          typedUsed: (paperAns && !isObj) ? aiUsed : [],
          inkUsed: hasBoardInk ? aiUsed : [],
          completeUsed: aiComp,
          correct: isOk,
          directCorrect: isOk && aiUsed.length === 0,
          offlineMode: false,
          offlineWork: false,
          updatedAt: Date.now(),
        };
      }
    }

    exam.score = {
      right: totalRight,
      total: totalCount,
      objRight,
      objTotal,
      answeredCount,
      semanticCount,
      pct: totalCount ? Math.round(totalRight * 100 / totalCount) : 0,
    };
    exam.xpSummary = {
      ...(summarizePracticeExamXp(sid, exam)),
      aiVerified: true,
      aiPending: false,
      inkTranscript: String(res.inkTranscript || '').trim(),
    };
    saveState();
    if (typeof playSfx === 'function') playSfx(exam.score.pct >= 60 ? 'ok' : 'mid');
    if (typeof showKeyToast === 'function') {
      const xpTxt = exam.xpSummary.totalXp > 0 ? ` · +${exam.xpSummary.totalXp} 经验` : '';
      const semTxt = semanticCount ? `（含 ${semanticCount} 题无题号语义匹配）` : '';
      showKeyToast(`✅ 草稿纸手写判分完成：答对 ${totalRight}/${totalCount} 题${semTxt}${xpTxt}`, 'ok');
    }
    renderCurrentSubject();
    const sc = document.querySelector('.stage-scroll');
    if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (e) {
    if (typeof showKeyToast === 'function') showKeyToast('手写答案判分失败：' + (e?.message || '请稍后重试'), 'no');
  } finally {
    peAiGradeBusy = false;
    hwBtns.forEach(b => { b.disabled = false; if (b.dataset.oldTxt) b.textContent = b.dataset.oldTxt; });
  }
}

async function gradeAndAnalyzePracticeExamAi(sid, exam, subjItems, inkLines) {
  try {
    const hasBoardInk = Array.isArray(inkLines) && inkLines.some(s => !s.erase);
    let imgData = null;
    if (hasBoardInk && typeof inkImage === 'function') {
      try { imgData = inkImage(inkLines); } catch {}
    }
    const allQTopics = (exam.questions || []).map(q => ({
      qnum: q.qnum,
      topics: resolvePracticeQuestionTopics(q),
      typed: (q.qtype === 'fill' || q.qtype === 'calc') ? String(exam.answers?.[q.qnum] || '').trim() : '',
    }));
    const prompt = `你是《${exam.subjectName}》资深阅卷名师。请同时完成两件事：
1) 知识点识别与高阶运用评审：结合用户输入的解答过程${imgData ? '以及附带的白板手写笔迹图片' : ''}，严禁产生幻觉！只有当你亲眼看到用户写出了明确的数学公式、定理变换或有效文字解题步骤，并能把原文摘录到 derivationSnippet 时，才允许把 hasDerivation 设为 true 并列出实际用过的知识点 used 与完整充分运用的 completeUsed（优先使用候选名称）。空白、随手涂鸦/波浪线、或只选了选项字母的题，必须严格返回 hasDerivation: false, derivationSnippet: "", used: [], completeUsed: []！
2) 主观题（填空/解答）简明评分与点评（如有作答或有效手写过程）。
返回严格 JSON：
{
  "inkTranscript": "手写笔迹简要转写（无图或涂鸦留空）",
  "concepts": [{"qnum":1,"hasDerivation":false,"derivationSnippet":"","used":[],"completeUsed":[]}],
  "items": [{"qnum":4,"score":8,"max":10,"correct":true,"comment":"亮点与扣分点（40字内）"}]
}`;
    const res = await personalModel(prompt, {
      subject: exam.subjectName,
      questions: allQTopics,
      subjective_items: subjItems,
    }, activeModel, null, imgData, { thinking: 'high' });

    if (res && typeof res === 'object') {
      if (Array.isArray(res.items)) exam.aiFeedback = res.items;
      const prog = state.quizProg?.[sid];
      const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);
      if (prog && Array.isArray(res.concepts)) {
        if (!prog.concepts || typeof prog.concepts !== 'object') prog.concepts = {};
        exam.conceptKeys = exam.conceptKeys || {};
        for (const c of res.concepts) {
          const qn = Number(c.qnum);
          const qObj = (exam.questions || []).find(x => x.qnum === qn);
          if (!qObj) continue;
          const validDeriv = hasValidAiDerivationEvidence(c);
          const aiUsed = validDeriv
            ? (typeof topicNames === 'function' ? topicNames(c.used || []) : (c.used || []))
            : [];
          const aiComp = validDeriv
            ? (typeof topicNames === 'function' ? topicNames(c.completeUsed || []) : (c.completeUsed || []))
                .filter(t => aiUsed.includes(t))
            : [];
          const fbItem = Array.isArray(res.items) ? res.items.find(x => Number(x.qnum) === qn) : null;
          let cKey = exam.conceptKeys[qn];
          let entry = cKey ? prog.concepts[cKey] : null;
          // Create concept record for whiteboard-only subjective/objective work ONLY if AI actually found verified written steps!
          if (!entry && aiUsed.length) {
            cKey = `${today}/pe_${exam.id}_q${qn}`;
            exam.conceptKeys[qn] = cKey;
            entry = prog.concepts[cKey] = {
              date: today,
              uid: `pe_${exam.id}_q${qn}`,
              practiceExam: true,
              examTitle: exam.title || '',
              qnum: qn,
              topics: resolvePracticeQuestionTopics(qObj),
              used: [],
              typedUsed: [],
              inkUsed: [],
              completeUsed: [],
              correct: fbItem && typeof fbItem.correct === 'boolean' ? fbItem.correct : false,
              directCorrect: false,
              offlineMode: false,
              offlineWork: false,
              updatedAt: Date.now(),
            };
          }
          if (!entry) continue;
          if (fbItem && typeof fbItem.correct === 'boolean') entry.correct = fbItem.correct;
          if (aiUsed.length) {
            entry.offlineMode = false;
            entry.inkUsed = imgData ? aiUsed : (entry.inkUsed || []);
            entry.typedUsed = !imgData ? aiUsed : (entry.typedUsed || []);
            entry.used = typeof topicNames === 'function' ? topicNames([...(entry.used || []), ...aiUsed]) : aiUsed;
            entry.completeUsed = typeof topicNames === 'function' ? topicNames([...(entry.completeUsed || []), ...aiComp]) : aiComp;
            entry.directCorrect = false;
            entry.updatedAt = Date.now();
          }
        }
      }
      exam.xpSummary = {
        ...(summarizePracticeExamXp(sid, exam)),
        aiVerified: true,
        aiPending: false,
        inkTranscript: String(res.inkTranscript || '').trim(),
      };
      saveState();
      if (state.subject === sid && typeof showKeyToast === 'function' && exam.xpSummary.totalXp > 0) {
        const cTag = exam.xpSummary.completeCount ? ` · 完整运用 ${exam.xpSummary.completeCount} 项` : '';
        showKeyToast(`✨ 练习卷笔迹与思路已评审：+${exam.xpSummary.totalXp} 经验${cTag}`, 'ok');
      }
      if (state.subject === sid && activePracticeExam && activePracticeExam.id === exam.id) renderCurrentSubject();
    }
  } catch {
    if (exam.xpSummary) exam.xpSummary.aiPending = false;
    if (state.subject === sid && activePracticeExam && activePracticeExam.id === exam.id) renderCurrentSubject();
  }
}

function ensurePracticeExamLoaded(sid, data, prog) {
  if (activePracticeExam && activePracticeExam.subjectId === sid) return activePracticeExam;
  const dayKey = 'exam_' + (typeof getTodayDateStr === 'function' ? getTodayDateStr() : 'today');
  const savedAi = prog?.practiceExams?.[dayKey];
  if (savedAi && savedAi.aiGenerated) {
    activePracticeExam = savedAi;
    return activePracticeExam;
  }
  activePracticeExam = null;
  return null;
}

/* ==================== RENDERER ==================== */
function renderPracticeExamEntryHtml(sid, data, prog) {
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel;
  const isMem = isQuizMemoryDeck(sid, data);
  const th = computeQuizExamThreshold(prog, data);
  const pct = th.target ? Math.min(100, Math.round(th.todayCount * 100 / th.target)) : 100;
  const wrongCnt = Object.keys(prog?.wrong || {}).length;

  if (!hasAi) {
    return `<div class="reading-gate-wrap">
      <div class="lp-gate-card">
        <div class="lp-gate-ico">📝</div>
        <h3>${esc(data.name)} · AI 专属练习卷</h3>
        <p>${isMem
          ? `本学科属于偏背诵/理解类：绑定个人 AI Key 后，当天刷满记忆窗口时会在后台静默自动为你编排专属练习卷，支持单选、多选与材料分析自动批改。`
          : `本学科属于理工/计算推导类：绑定个人 AI Key 后，随时可在此一键生成紧扣你薄弱考点的变式练习卷（含选择、填空与计算解答大题），搭配右侧无界彩色白板边写边练。`}</p>
        <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin:-4px 0 18px">
          <span class="badge" style="background:var(--primary-soft);color:var(--primary)">${isMem ? '✨ 刷满自动后台出卷' : '🎯 薄弱考点一键出卷'}</span>
          <span class="badge" style="background:var(--primary-soft);color:var(--primary)">📐 无界彩色点阵白板</span>
          <span class="badge" style="background:var(--primary-soft);color:var(--primary)">✍️ 主观题 AI 自动批改</span>
        </div>
        <div class="lp-gate-actions">
          <button type="button" class="primary-btn" style="margin:0;padding:11px 22px" onclick="openAISetup()">🔑 前往绑定 AI Key</button>
          <button type="button" class="rs-demo-try-btn" onclick="openShowcasePracticeExam(false)">🎁 先试做官方体验卷 →</button>
        </div>
      </div>
    </div>`;
  }

  const modelLabel = activeModel?.name || activeModel?.model || '已连接 AI';
  if (aiPracticeGenerating) {
    return `<div class="reading-gate-wrap">
      <div class="lp-gate-card exam-gen-card">
        <div class="exam-gen-spinner" aria-hidden="true"></div>
        <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;background:var(--primary-soft);color:var(--primary);font-size:12px;font-weight:700;margin-bottom:10px">
          🤖 ${esc(modelLabel)} · 深度命题模式
        </div>
        <h3>试卷生成中，请稍候…</h3>
        <p>AI 正在结合「${esc(data.name)}」的错题与薄弱考点深度命制同考点变式原创卷（含选择、填空与综合解答），完成后将自动为你展开试卷。</p>
        <div class="exam-gen-bar" role="progressbar" aria-label="试卷生成中"><div class="exam-gen-bar-indet"></div></div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:16px">可留在此页等待，或先切回刷题，生成完毕将第一时间提醒</div>
        <div class="lp-gate-actions">
          <button type="button" class="pill-btn" style="padding:9px 16px;font-weight:750" onclick="setQuizView('plan')">← 先去继续刷题</button>
          <button type="button" class="rs-demo-try-btn" onclick="openShowcasePracticeExam(false)">🎁 先做会儿官方体验卷</button>
        </div>
      </div>
    </div>`;
  }

  return `<div class="reading-gate-wrap">
    <div class="lp-gate-card">
      <div class="lp-gate-ico">📝</div>
      <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;background:var(--primary-soft);color:var(--primary);font-size:12px;font-weight:700;margin-bottom:10px">
        🤖 ${esc(modelLabel)} · ${isMem ? `文科自动模式（${esc(th.badge)}）` : '理工手动作卷模式'}
      </div>
      <h3>${esc(data.name)} · 专属练习卷</h3>
      <p>${isMem
        ? `当天刷满 ${th.target} 题后系统将在后台静默自动生成今日练习卷；你也可以现在立即手动生成一套。`
        : `理工科以计算推导为主，系统不会在后台擅自消耗额度；准备好演草后，点击下方按钮立即生成专属练习卷！`}</p>
      <div style="width:100%;max-width:380px;margin:0 auto 16px;text-align:left">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:12px;color:var(--muted);margin-bottom:5px">
          <span>今日已刷 <b style="color:var(--text)">${th.todayCount}</b>${isMem ? ` / ${th.target}` : ''} 题</span>
          <span>当前错题本 <b>${wrongCnt}</b> 题</span>
        </div>
        ${isMem ? `<div style="height:8px;border-radius:999px;background:var(--border);overflow:hidden"><div style="height:100%;width:${pct}%;background:var(--primary);border-radius:999px;transition:width .35s"></div></div>` : ''}
      </div>
      <div class="lp-gate-actions">
        <button type="button" class="primary-btn" style="margin:0;padding:11px 20px" onclick="generateAiPracticeExam({mode:'weak'})">✨ 生成薄弱攻坚练习卷</button>
        <button type="button" class="pill-btn" style="padding:10px 16px;font-weight:750" onclick="generateAiPracticeExam({mode:'mock'})">📝 综合冲刺模考卷</button>
        <button type="button" class="rs-demo-try-btn" onclick="openShowcasePracticeExam(false)">🎁 试做官方体验卷</button>
      </div>
    </div>
  </div>`;
}

function renderPracticeExamHtml(sid, data, prog) {
  const exam = ensurePracticeExamLoaded(sid, data, prog);
  if (!exam) return renderPracticeExamEntryHtml(sid, data, prog);

  const sub = Boolean(exam.submitted);
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel;
  const isShowcase = Boolean(exam.isShowcase);

  const xpSum = sub ? (exam.xpSummary || summarizePracticeExamXp(sid, exam)) : null;
  const xpBannerLabel = (xpSum && xpSum.recognizedCount > 0)
    ? `识别 ${xpSum.recognizedCount} 个知识点 · +${xpSum.totalXp} 经验`
    : `答对基础分 · +${xpSum?.totalXp || 0} 经验（未写过程）`;
  const xpBannerHtml = (sub && xpSum && xpSum.totalXp > 0) ? `
    <div class="pe-xp-banner">
      <span>🏆 已计入成就墙：${xpBannerLabel}</span>
      ${xpSum.completeCount ? `<span>· 完整运用 ${xpSum.completeCount} 项</span>` : ''}
      ${xpSum.aiPending ? '<span>· ⏳ AI 正在评审手写笔迹与思路…</span>' : (xpSum.aiVerified ? '<span>· ✨ AI 已评审</span>' : (!hasAi ? '<span>· 接入 AI 后笔迹识别更精准</span>' : ''))}
    </div>` : '';

  const scoreHtml = sub ? `
    <div class="cet-score-banner">
      <div class="cet-score-big">${exam.gradeMode === 'handwriting' ? '全卷手写判分' : '全卷答对'} ${exam.score.right} / ${exam.score.total}（${exam.score.pct}%）${typeof exam.score.objTotal === 'number' ? `<span style="font-size:13px;font-weight:700;color:var(--muted);margin-left:8px">客观题 ${exam.score.objRight}/${exam.score.objTotal}</span>` : ''}</div>
      ${xpBannerHtml}
      <div style="font-size:12.5px;color:var(--muted);margin:6px 0 10px">
        ${isShowcase ? '体验卷成绩不会改动你的错题本；' : ''}下方已展开全部标准答案与分步解析，填空/解答题可对照踩分要点核对！
      </div>
      ${isShowcase
        ? `<button class="primary-btn" onclick="${hasAi ? "generateAiPracticeExam({mode:'weak'})" : 'openAISetup()'}">${hasAi ? '✨ AI 现出一套专属练习卷' : '🔑 绑定 AI 解锁原创练习卷及自动批改'}</button>
           <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="openShowcasePracticeExam(true)">↺ 重做体验卷</button>`
        : `<button class="primary-btn" onclick="generateAiPracticeExam({mode:'weak'})">✨ AI 再出一套新练习卷</button>
           <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="setQuizView('plan')">返回刷题</button>`}
    </div>` : '';

  const qHtml = (exam.questions || []).map(q => {
    const picked = String(exam.answers?.[q.qnum] || '');
    const isObj = q.qtype === 'single' || q.qtype === 'multi';
    const typeLabel = q.qtype === 'multi' ? '多选题' : (q.qtype === 'single' ? '选择题' : (q.qtype === 'fill' ? '填空题' : '解答 / 分析题'));
    const aiFb = Array.isArray(exam.aiFeedback) ? exam.aiFeedback.find(x => Number(x.qnum) === q.qnum) : null;
    const hwRes = exam.handwritingResults?.[q.qnum] || null;
    const locRes = exam.localEval?.[q.qnum] || null;

    let verdictHtml = '';
    if (sub && hwRes) {
      if (!hwRes.answered) {
        verdictHtml = `<span class="cet-q-verdict bad">✕ 未作答（0 经验）</span>`;
      } else if (hwRes.correct) {
        verdictHtml = `<span class="cet-q-verdict ok">✓ 答对${!isObj ? `（${esc(hwRes.score)}/${esc(hwRes.max)}）` : ''}</span>`;
      } else {
        verdictHtml = `<span class="cet-q-verdict bad">✕ 答错${!isObj ? `（${esc(hwRes.score)}/${esc(hwRes.max)}）` : (hwRes.recognizedAnswer ? `（识别 ${esc(hwRes.recognizedAnswer)}，正解 ${esc(q.answer)}）` : '')}</span>`;
      }
    } else if (sub && isObj) {
      const normP = picked.toUpperCase().split('').sort().join('');
      const normA = String(q.answer || '').toUpperCase().split('').sort().join('');
      const ok = normP && normP === normA;
      verdictHtml = ok
        ? '<span class="cet-q-verdict ok">✓ 答对</span>'
        : (normP ? `<span class="cet-q-verdict bad">✕ 答错（你选 ${esc(normP)}，正解 ${esc(normA)}）</span>` : `<span class="cet-q-verdict bad">✕ 未作答（正解 ${esc(normA)}）</span>`);
    } else if (sub && aiFb) {
      verdictHtml = `<span class="cet-q-verdict ${aiFb.correct ? 'ok' : 'bad'}">${aiFb.correct ? '✓' : '✕'} AI 评分 ${esc(aiFb.score)}/${esc(aiFb.max || 10)}</span>`;
    } else if (sub && locRes) {
      if (!locRes.answered) {
        verdictHtml = `<span class="cet-q-verdict bad">✕ 未作答（0 经验）</span>`;
      } else if (locRes.ok) {
        verdictHtml = `<span class="cet-q-verdict ok">✓ ${esc(locRes.detail || '答案正确')}</span>`;
      } else if (locRes.mode === 'humanities_self') {
        verdictHtml = `<span class="cet-q-verdict" style="background:rgba(245,158,11,0.14);color:#B45309">📋 请对照踩分点自评</span>`;
      } else {
        verdictHtml = `<span class="cet-q-verdict bad">✕ 答案未匹配（请对照解析）</span>`;
      }
    }

    let bodyHtml = '';
    if (isObj) {
      const pickedSet = new Set(picked.toUpperCase().split(''));
      const ansSet = new Set(String(q.answer || '').toUpperCase().split(''));
      bodyHtml = `<div class="pe-opts">
        ${(q.options || []).map(o => {
          let cls = 'cet-opt';
          if (sub) {
            if (ansSet.has(o.letter)) cls += ' ok';
            else if (pickedSet.has(o.letter)) cls += ' bad';
          } else if (pickedSet.has(o.letter)) {
            cls += ' sel';
          }
          return `<button type="button" class="${cls}" onclick="pickPracticeExamOption(${q.qnum}, '${o.letter}')"><b>${esc(o.letter)})</b> <span>${esc(o.text)}</span></button>`;
        }).join('')}
      </div>`;
    } else {
      bodyHtml = `<textarea class="cet-trans-input" rows="${q.qtype === 'calc' ? 4 : 2}" placeholder="${q.qtype === 'fill' ? '在此输入填空答案，或点击右上角放大按钮在无界草稿纸手写演算…' : '在此写下推导过程/结论（本地支持提取长过程最终结论智能等价判分），或直接点右上角放大按钮在草稿纸手写…'}" ${sub ? 'readonly' : ''} oninput="setPracticeExamText(${q.qnum}, this.value)">${esc(picked)}</textarea>`;
    }

    const hwRecHtml = (sub && hwRes && hwRes.answered && hwRes.matchedBy !== 'paper') ? `
      <div class="pe-hw-rec-box">
        <span class="pe-hw-tag ${hwRes.matchedBy === 'semantic' ? 'semantic' : ''}">${hwRes.matchedBy === 'semantic' ? '🧠 无题号语义匹配' : '✍️ 草稿纸题号识别'}</span>
        ${hwRes.recognizedAnswer ? `<span><b>识别作答：</b>${esc(hwRes.recognizedAnswer)}</span>` : ''}
        ${hwRes.comment ? `<span style="color:var(--muted)">· ${esc(hwRes.comment)}</span>` : ''}
      </div>` : '';

    const fmtPeText = (s) => esc(String(s || '').replace(/[（(]\s*\\q?quad\s*[）)]/g, '（ ）')).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    const solHtml = sub ? `
      ${hwRecHtml}
      <div class="cet-trans-ref">
        <div><b>标准答案：</b>${fmtPeText(q.answer)}</div>
        ${q.explanation ? `<div style="margin-top:5px;white-space:pre-line"><b>详解：</b>${fmtPeText(q.explanation)}</div>` : ''}
        ${q.keyPoints?.length ? `<div class="cet-trans-kp"><b>踩分要点：</b>${q.keyPoints.map(k => `<span>${esc(k)}</span>`).join('')}</div>` : ''}
        ${aiFb?.comment && !(hwRes && hwRes.matchedBy !== 'paper') ? `<div class="cet-trans-ai"><b>✨ AI 阅卷点评：</b>${esc(aiFb.comment)}</div>` : ''}
      </div>` : '';

    const qXp = sub ? xpSum?.perQ?.[q.qnum] : null;
    return `
      <div class="pe-q-card" data-pe-qnum="${esc(q.qnum)}">
        <div class="pe-q-meta">
          <span class="pe-q-num">第 ${q.qnum} 题</span>
          <span class="pe-q-type ${q.qtype}">${typeLabel}</span>
          <span class="pe-q-topic">${esc(q.topic)}</span>
          ${verdictHtml}
          ${qXp && qXp.xp > 0 ? `<span class="pe-q-xp">${esc(qXp.label)}</span>` : ''}
        </div>
        <div class="pe-q-stem">${fmtPeText(q.stem)}</div>
        ${bodyHtml}
        ${solHtml}
      </div>`;
  }).join('');

  return `
    <div class="cet-paper pe-paper">
      <button type="button" class="rs-expand-btn pe-expand-btn" onclick="togglePracticeExamFullscreen()" title="展开全屏做卷并默认打开无界草稿纸（收起左右侧栏）" aria-label="展开全屏练习卷与草稿纸">
        <svg class="pe-ico-expand" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="15 3 21 3 21 9"></polyline>
          <polyline points="9 21 3 21 3 15"></polyline>
          <polyline points="21 15 21 21 15 21"></polyline>
          <polyline points="3 9 3 3 9 3"></polyline>
          <line x1="21" y1="3" x2="14" y2="10"></line>
          <line x1="3" y1="21" x2="10" y2="14"></line>
          <line x1="21" y1="21" x2="14" y2="14"></line>
          <line x1="3" y1="3" x2="10" y2="10"></line>
        </svg>
        <svg class="pe-ico-restore" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="4 14 10 14 10 20"></polyline>
          <polyline points="20 10 14 10 14 4"></polyline>
          <line x1="14" y1="10" x2="21" y2="3"></line>
          <line x1="3" y1="21" x2="10" y2="14"></line>
        </svg>
      </button>
      <div class="cet-hdr">
        <div class="cet-part">${esc(exam.subjectName)} &nbsp; 综合练习卷</div>
        <div class="cet-sub">${esc(exam.tag)}${exam.title ? ` · 《${esc(exam.title)}》` : ''}</div>
        <div class="cet-weight-bar">
          ${isShowcase
            ? (hasAi
              ? `<button type="button" class="pill-btn" style="padding:3px 11px;font-size:11.5px" ${aiPracticeGenerating ? 'disabled' : ''} onclick="generateAiPracticeExam({mode:'weak'})">${aiPracticeGenerating ? '⏳ 出卷中…' : '✨ AI 现出薄弱攻坚卷'}</button>`
              : `<button type="button" class="pill-btn" style="padding:3px 11px;font-size:11.5px;color:var(--primary);border-color:rgba(37,99,235,.32)" onclick="openAISetup()">🔑 绑定 AI 解锁原创定制试卷及自动批改</button>`)
            : `<span class="badge" style="background:rgba(16,185,129,0.14);color:#047857">✨ AI 原创变式卷</span>
               ${hasAi ? `<button type="button" class="pill-btn" style="padding:2px 9px;font-size:11px" ${aiPracticeGenerating ? 'disabled' : ''} onclick="generateAiPracticeExam({mode:'weak'})">${aiPracticeGenerating ? '⏳ 出卷中…' : '✨ 换一套新卷'}</button>` : ''}`}
          <button type="button" class="pill-btn ink-launch" style="padding:3px 11px;font-size:11.5px" onclick="openPracticeExamWhiteboard()">✎ 无界草稿白板</button>
          <button type="button" class="pill-btn" style="padding:3px 10px;font-size:11.5px" onclick="exitPracticeExamFullscreen();if(typeof closeHandwriting==='function')closeHandwriting(false);activePracticeExam=null;renderCurrentSubject()">返回入口</button>
        </div>
      </div>

      ${scoreHtml}
      <div class="pe-q-list">${qHtml}</div>

      ${!sub ? `
        <div class="rs-submit-bar">
          <button type="button" class="primary-btn rs-submit-btn" onclick="submitPracticeExam('typed')">✅ 填入答案判分</button>
          ${hasAi
            ? `<button type="button" class="primary-btn rs-submit-btn rs-hw-grade-btn" onclick="submitPracticeExam('handwriting')">✍️ 手写答案判分</button>`
            : `<div class="rs-hw-tip-wrap">
                 <button type="button" class="rs-submit-btn rs-hw-grade-btn locked" aria-describedby="peHwTipPop" onclick="event.stopPropagation();this.parentElement.classList.toggle('tip-open')">✍️ 手写答案判分</button>
                 <div class="rs-hw-tip-pop" id="peHwTipPop" role="tooltip">
                   <div class="rs-hw-tip-txt">🔑 接入个人 AI API 后，可直接识别右侧无界草稿纸的手写题号与推导过程，支持忘写题号语义匹配、漏题判错并精准加经验！</div>
                   <button type="button" class="rs-hw-tip-link" onclick="event.stopPropagation();this.closest('.rs-hw-tip-wrap')?.classList.remove('tip-open');openAISetup()">去接入 AI →</button>
                 </div>
               </div>`}
          <button type="button" class="pill-btn rs-submit-sub-btn" onclick="openPracticeExamManualAnswer()">📋 手动对全卷答案</button>
          ${isShowcase
            ? `<button type="button" class="pill-btn rs-submit-sub-btn rs-reset-btn" onclick="openShowcasePracticeExam(true)">↺ 重置体验卷</button>`
            : (hasAi ? `<button type="button" class="pill-btn rs-submit-sub-btn rs-reset-btn" onclick="generateAiPracticeExam({mode:'mock'})">📝 换综合模考卷</button>` : '')}
        </div>` : `
        <div style="text-align:center;margin-top:14px">
          ${isShowcase
            ? `<button class="primary-btn" onclick="${hasAi ? "generateAiPracticeExam({mode:'weak'})" : 'openAISetup()'}">${hasAi ? '✨ AI 现出一套专属练习卷' : '🔑 绑定 AI 解锁原创练习卷'}</button>
               <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="openShowcasePracticeExam(true)">↺ 重做体验卷</button>`
            : `<button class="primary-btn" onclick="generateAiPracticeExam({mode:'weak'})">✨ AI 再出一套新练习卷</button>
               <button class="primary-btn" style="background:var(--border);color:var(--text)" onclick="setQuizView('plan')">返回刷题</button>`}
        </div>`}
    </div>`;
}
