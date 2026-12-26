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
};

function buildShowcasePracticeExam(sid, data) {
  const id = String(sid || '').toLowerCase();
  const preset = PRACTICE_SHOWCASES[id]
    || (id.includes('math') ? PRACTICE_SHOWCASES.math1
      : id.includes('control') ? PRACTICE_SHOWCASES.control816
      : id.includes('polit') ? PRACTICE_SHOWCASES.politics : null);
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
      : '本题库属于理工/计算推导类：请命制 3 道选择 + 2 道填空 + 1 道计算/证明解答大题，所有数学公式严格使用 LaTeX（行内用 $...$），步骤解答详尽严谨。';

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

    if (!silent || (state.subject === sid && state.quizUI[sid]?.view === 'exam')) {
      activePracticeExam = exam;
      state.quizUI[sid].view = 'exam';
      if (typeof showKeyToast === 'function') showKeyToast('✨ AI 专属练习卷已生成！', 'ok');
    } else if (typeof showKeyToast === 'function') {
      showKeyToast(`✨ 「${data.name}」今日 AI 练习卷已在后台备好，切到「练习卷」直接开刷！`, 'ok');
    }
  } catch (e) {
    if (!silent && typeof showKeyToast === 'function') {
      showKeyToast('AI 生成练习卷失败：' + (e?.message || '请稍后再试'), 'no');
    }
  } finally {
    aiPracticeGenerating = false;
    if (!silent || state.quizUI[sid]?.view === 'exam') renderCurrentSubject();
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

function isPracticeFillCorrect(userText, refAnswer) {
  const norm = (s) => String(s || '')
    .replace(/\$+/g, '')
    .replace(/\\pi/gi, 'π')
    .replace(/\bpi\b/gi, 'π')
    .replace(/\\left|\\right|\\,|\\;|\\quad|\\text\{([^}]*)\}/g, '$1')
    .replace(/（/g, '(').replace(/）/g, ')').replace(/，/g, ',').replace(/＝/g, '=').replace(/＋/g, '+').replace(/－/g, '-').replace(/。/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();
  const u = norm(userText);
  const a = norm(refAnswer);
  if (!u || !a) return false;
  if (u === a) return true;
  if (typeof isFillAnswerMatch === 'function') return isFillAnswerMatch(userText, refAnswer);
  return false;
}

function exitPracticeExamFullscreen() {
  document.body.classList.remove('pe-fs', 'pe-ink-mode');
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
  if (document.body.classList.contains('desk-zen')) {
    document.body.classList.remove('desk-zen', 'desk-zen-pre', 'desk-zen-animating', 'desk-zen-exiting', 'desk-zen-exiting-start');
    if (typeof clearZenStageInline === 'function') clearZenStageInline();
  }
  if (window.innerWidth >= 720 && typeof openHandwriting === 'function') {
    document.body.classList.add('pe-ink-mode');
    openHandwriting(false);
  } else {
    document.body.classList.add('pe-fs');
    if (typeof playSfx === 'function') playSfx('flip');
  }
}

function summarizePracticeExamXp(sid, exam) {
  const prog = state.quizProg?.[sid];
  const concepts = prog?.concepts || {};
  let totalXp = 0;
  const topicSet = new Set();
  const completeSet = new Set();
  const perQ = {};
  for (const q of (exam.questions || [])) {
    const cKey = exam.conceptKeys?.[q.qnum];
    const entry = cKey ? concepts[cKey] : null;
    if (!entry) continue;
    const xp = typeof topicXpAmount === 'function' ? topicXpAmount(entry) : 0;
    const lbl = typeof topicRewardLabel === 'function' ? topicRewardLabel(entry) : `+${xp} 经验`;
    perQ[q.qnum] = { xp, label: lbl, used: entry.used || [], complete: entry.completeUsed || [] };
    totalXp += xp;
    (entry.used?.length ? entry.used : entry.topics || []).forEach(t => topicSet.add(t));
    (entry.completeUsed || []).forEach(t => completeSet.add(t));
  }
  exam.xpSummary = {
    totalXp,
    topicCount: topicSet.size,
    completeCount: completeSet.size,
    perQ,
    aiVerified: Boolean(exam.xpSummary?.aiVerified),
    aiPending: Boolean(exam.xpSummary?.aiPending),
    inkTranscript: exam.xpSummary?.inkTranscript || '',
  };
  return exam.xpSummary;
}

async function submitPracticeExam() {
  if (!activePracticeExam || activePracticeExam.submitted) return;
  const exam = activePracticeExam;
  const sid = exam.subjectId || state.subject;
  const prog = state.quizProg?.[sid];
  exam.submitted = true;
  exam.started = true;
  exam.updatedAt = Date.now();

  let objRight = 0, objTotal = 0;
  const objResults = {};
  for (const q of (exam.questions || [])) {
    if (q.qtype === 'single' || q.qtype === 'multi') {
      objTotal++;
      const picked = String(exam.answers?.[q.qnum] || '').toUpperCase().split('').sort().join('');
      const ans = String(q.answer || '').toUpperCase().split('').sort().join('');
      const ok = Boolean(picked && picked === ans);
      objResults[q.qnum] = { picked, ok };
      if (ok) objRight++;
    }
  }
  exam.score = {
    right: objRight,
    total: objTotal,
    pct: objTotal ? Math.round(objRight * 100 / objTotal) : 0,
  };

  // Load any whiteboard ink strokes (whether panel is currently open or saved to IndexedDB)
  const inkLines = await loadPracticeExamInkLines(sid, exam.id);
  const hasBoardInk = inkLines.some(s => !s.erase);
  const hasAi = typeof activeModel !== 'undefined' && !!activeModel && typeof personalModel === 'function';
  const today = typeof getTodayDateStr === 'function' ? getTodayDateStr() : new Date().toISOString().slice(0, 10);

  // Unified XP & Knowledge-Point Credit (exact same rule as 刷题模式 / 扫卷手写模式!)
  // Strict fairness rules:
  //   - Unanswered objective questions: 0 XP.
  //   - Unanswered subjective questions (empty textarea): 0 XP offline! (A shared whiteboard scribble NEVER
  //     credits blank questions or grants blanket +1 offlineWork to every question on the exam.)
  //   - When AI is bound and whiteboard has ink, AI vision selectively credits ONLY the specific questions
  //     whose handwritten derivations are actually found on the whiteboard.
  if (prog) {
    if (!prog.concepts || typeof prog.concepts !== 'object') prog.concepts = {};
    exam.conceptKeys = {};
    for (const q of (exam.questions || [])) {
      const isObj = q.qtype === 'single' || q.qtype === 'multi';
      const isFill = q.qtype === 'fill';
      const rawAns = String(exam.answers?.[q.qnum] || '').trim();
      const answered = isObj
        ? Boolean(objResults[q.qnum]?.picked)
        : (isFill ? rawAns.length >= 1 : rawAns.length >= 4);
      if (!answered) continue;

      const topics = resolvePracticeQuestionTopics(q);
      if (!topics.length) continue;
      const cKey = `${today}/pe_${exam.id}_q${q.qnum}`;
      exam.conceptKeys[q.qnum] = cKey;
      const isOk = isObj
        ? Boolean(objResults[q.qnum]?.ok)
        : (isFill ? isPracticeFillCorrect(rawAns, q.answer) : false);
      const typedWork = !isObj && rawAns.length >= 8;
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

  if (typeof playSfx === 'function') playSfx(exam.score.pct >= 70 ? 'ok' : 'mid');
  saveState();
  renderCurrentSubject();
  const sc = document.querySelector('.stage-scroll');
  if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });

  // When AI is bound: automatically analyze whiteboard ink + typed steps for knowledge-point XP & completeUsed + subjective grading!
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
1) 知识点识别与高阶运用评审：结合用户输入的解答过程${imgData ? '以及附带的白板手写笔迹图片' : ''}，逐题识别学习者实际用过的知识点（算错也保留，看不清或没写过程则返回空数组，不要仅凭题干猜测），并严格判断哪些知识点得到了「完整且充分的运用」（真正写出关键公式/定理/推导步骤，而不只是写了个名字）。优先使用候选知识点名称。
2) 主观题（填空/解答）简明评分与点评（如有作答或手写过程）。
返回严格 JSON：
{
  "inkTranscript": "手写笔迹简要转写（无图留空）",
  "concepts": [{"qnum":1,"used":["知识点"],"completeUsed":["完整运用的知识点"]}],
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
          const aiUsed = typeof topicNames === 'function' ? topicNames(c.used || []) : (c.used || []);
          const aiComp = (typeof topicNames === 'function' ? topicNames(c.completeUsed || []) : (c.completeUsed || []))
            .filter(t => aiUsed.includes(t));
          const fbItem = Array.isArray(res.items) ? res.items.find(x => Number(x.qnum) === qn) : null;
          let cKey = exam.conceptKeys[qn];
          let entry = cKey ? prog.concepts[cKey] : null;
          // Create concept record for whiteboard-only subjective/objective work ONLY if AI actually found written steps!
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
      if (typeof showKeyToast === 'function' && exam.xpSummary.totalXp > 0) {
        const cTag = exam.xpSummary.completeCount ? ` · 完整运用 ${exam.xpSummary.completeCount} 项` : '';
        showKeyToast(`✨ 练习卷笔迹与思路已评审：${exam.xpSummary.topicCount}个知识点 · +${exam.xpSummary.totalXp} 经验${cTag}`, 'ok');
      }
      if (activePracticeExam && activePracticeExam.id === exam.id) renderCurrentSubject();
    }
  } catch {
    if (exam.xpSummary) exam.xpSummary.aiPending = false;
    if (activePracticeExam && activePracticeExam.id === exam.id) renderCurrentSubject();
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
  const xpBannerHtml = (sub && xpSum && xpSum.totalXp > 0) ? `
    <div class="pe-xp-banner">
      <span>🏆 已计入成就墙：${xpSum.topicCount}个知识点 · +${xpSum.totalXp} 经验</span>
      ${xpSum.completeCount ? `<span>· 完整运用 ${xpSum.completeCount} 项</span>` : ''}
      ${xpSum.aiPending ? '<span>· ⏳ AI 正在评审手写笔迹与思路…</span>' : (xpSum.aiVerified ? '<span>· ✨ AI 已评审</span>' : (!hasAi ? '<span>· 接入 AI 后笔迹识别更精准</span>' : ''))}
    </div>` : '';

  const scoreHtml = sub ? `
    <div class="cet-score-banner">
      <div class="cet-score-big">客观题 ${exam.score.right} / ${exam.score.total}（${exam.score.pct}%）</div>
      ${xpBannerHtml}
      <div style="font-size:12.5px;color:var(--muted);margin:6px 0 10px">
        ${isShowcase ? '体验卷成绩不会改动你的错题本；' : ''}下方已展开全部标准答案与分步解析，填空/解答题可对照踩分要点自评！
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

    let verdictHtml = '';
    if (sub && isObj) {
      const normP = picked.toUpperCase().split('').sort().join('');
      const normA = String(q.answer || '').toUpperCase().split('').sort().join('');
      const ok = normP && normP === normA;
      verdictHtml = ok
        ? '<span class="cet-q-verdict ok">✓ 答对</span>'
        : (normP ? `<span class="cet-q-verdict bad">✕ 答错（你选 ${esc(normP)}，正解 ${esc(normA)}）</span>` : `<span class="cet-q-verdict bad">✕ 未作答（正解 ${esc(normA)}）</span>`);
    } else if (sub && aiFb) {
      verdictHtml = `<span class="cet-q-verdict ok">AI 评分 ${esc(aiFb.score)}/${esc(aiFb.max || 10)}</span>`;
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
      bodyHtml = `<textarea class="cet-trans-input" rows="${q.qtype === 'calc' ? 4 : 2}" placeholder="${q.qtype === 'fill' ? '在此输入填空答案，或点击右上角「✎ 草稿白板」演算…' : '在此写下关键推导步骤/答案，或直接打开右侧无界彩色白板手写演算…'}" ${sub ? 'readonly' : ''} oninput="setPracticeExamText(${q.qnum}, this.value)">${esc(picked)}</textarea>`;
    }

    const solHtml = sub ? `
      <div class="cet-trans-ref">
        <div><b>标准答案：</b>${esc(q.answer)}</div>
        ${q.explanation ? `<div style="margin-top:5px;white-space:pre-line"><b>详解：</b>${esc(q.explanation)}</div>` : ''}
        ${q.keyPoints?.length ? `<div class="cet-trans-kp"><b>踩分要点：</b>${q.keyPoints.map(k => `<span>${esc(k)}</span>`).join('')}</div>` : ''}
        ${aiFb?.comment ? `<div class="cet-trans-ai"><b>✨ AI 阅卷点评：</b>${esc(aiFb.comment)}</div>` : ''}
      </div>` : '';

    const qXp = sub ? xpSum?.perQ?.[q.qnum] : null;
    return `
      <div class="pe-q-card">
        <div class="pe-q-meta">
          <span class="pe-q-num">第 ${q.qnum} 题</span>
          <span class="pe-q-type ${q.qtype}">${typeLabel}</span>
          <span class="pe-q-topic">${esc(q.topic)}</span>
          ${verdictHtml}
          ${qXp && qXp.xp > 0 ? `<span class="pe-q-xp">${esc(qXp.label)}</span>` : ''}
        </div>
        <div class="pe-q-stem">${esc(q.stem)}</div>
        ${bodyHtml}
        ${solHtml}
      </div>`;
  }).join('');

  return `
    <div class="cet-paper pe-paper">
      <button type="button" class="rs-expand-btn pe-expand-btn" onclick="togglePracticeExamFullscreen()" title="展开全屏做卷与无界草稿白板（收起左右侧栏）" aria-label="展开全屏练习卷">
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
          <button type="button" class="pill-btn ink-launch" style="padding:3px 11px;font-size:11.5px" onclick="togglePracticeExamFullscreen()">✎ 无界草稿白板</button>
          <button type="button" class="pill-btn" style="padding:3px 10px;font-size:11.5px" onclick="exitPracticeExamFullscreen();if(typeof closeHandwriting==='function')closeHandwriting(false);activePracticeExam=null;renderCurrentSubject()">返回入口</button>
        </div>
      </div>

      ${scoreHtml}
      <div class="pe-q-list">${qHtml}</div>

      ${!sub ? `
        <div style="display:flex;gap:9px;margin-top:16px;flex-wrap:wrap">
          <button type="button" class="primary-btn" style="flex:1 1 220px;padding:12px;margin:0;font-size:15px" onclick="submitPracticeExam()">✅ 交卷判分并查看全卷解析</button>
          ${isShowcase
            ? `<button type="button" class="pill-btn" onclick="openShowcasePracticeExam(true)">↺ 重置体验卷</button>`
            : (hasAi ? `<button type="button" class="pill-btn" onclick="generateAiPracticeExam({mode:'mock'})">📝 换综合模考卷</button>` : '')}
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
