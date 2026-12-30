// Draft material and model credentials live outside saved and synchronized state.
const material = { mode:'quiz', rows:[], conceptCards:{}, limit:20, task:null, pendingScans:[], loadedFiles:[] };
const matEl = id => document.getElementById(id);

function initializeQuizDeck(deck) {
  if (!deck || !deck.questions) return;
  const types = Object.fromEntries(deck.qtypes.map(t=>[t.id,true]));
  if (!state.quizUI[deck.id]) state.quizUI[deck.id] = {day:'d1', view:'plan', types, setFilter:'all'};
  if (!state.quizProg[deck.id]) state.quizProg[deck.id] = {done:{},wrong:{},srs:{}};
}

function openMaterialImport(initialMode) {
  flushPendingVocabCommit();
  matEl('materialModal').classList.add('open');
  materialMode(initialMode || material.mode || 'quiz');
}

function closeMaterialImport() {
  stopMaterialWork();
  matEl('materialModal').classList.remove('open');
}

function clearMaterialPreview() {
  material.rows=[];
  material.conceptCards={};
  material.bookIndex=null;
  matEl('bookSummary').replaceChildren();
  material.limit=20;
  const isVocab = material.mode === 'vocab';
  const hasTxt = Boolean(matEl('materialText')?.value.trim());
  matEl('materialSave').disabled = isVocab ? !hasTxt : true;
  matEl('materialCount').textContent = isVocab ? '粘贴 AI 生成的单词 JSON 后直接点击右侧导入' : '预览后可核对修改答案和知识点';
  matEl('materialPreview').replaceChildren();
  matEl('materialStatus').textContent='';
}

function onMaterialTextInput() {
  if (material.mode === 'vocab') {
    const hasTxt = Boolean(matEl('materialText')?.value.trim());
    matEl('materialSave').disabled = !hasTxt;
    matEl('materialStatus').textContent = '';
  } else {
    clearMaterialPreview();
  }
}

async function pasteMaterialFromClipboard() {
  try {
    const raw = (typeof ANDROID_MODE !== 'undefined' && ANDROID_MODE && window.AndroidBridge?.pasteText)
      ? window.AndroidBridge.pasteText()
      : await navigator.clipboard.readText();
    if (!raw || !String(raw).trim()) {
      if (typeof showKeyToast === 'function') showKeyToast('剪贴板为空', '');
      return;
    }
    matEl('materialText').value = String(raw);
    onMaterialTextInput();
    if (typeof showKeyToast === 'function') showKeyToast('已粘贴剪贴板内容', 'ok');
  } catch {
    matEl('materialText').focus();
    if (typeof showKeyToast === 'function') showKeyToast('请直接在输入框内按 Ctrl+V 或长按粘贴', '');
  }
}

const MATERIAL_GOAL_PRESETS = {
  sprint: '零基础备考，时间紧迫（如10–15天冲刺）：请优先提炼历年真题最高频的核心母题与必拿分考点，解析务必零跳步、讲清公式怎么套用和常见避坑，去掉偏难怪题。',
  past: '请把多套历年真题按高频考点合并提炼，标注每道题对应的真题考法、通用解题模板与公式提示（不剧透答案），方便刷完举一反三。',
  full: '备考周期充足，请系统完整保留核心题型与知识脉络，逐题补充零基础公式提示、原理推导、概念辨析与完整知识点标签。',
};

function applyMaterialGoalPreset(key) {
  const inp = matEl('materialGoal');
  if (!inp || !MATERIAL_GOAL_PRESETS[key]) return;
  inp.value = MATERIAL_GOAL_PRESETS[key];
  inp.focus();
  if (typeof showKeyToast === 'function') showKeyToast('已填入个性化制卡要求，可继续微调天数或重点', 'ok');
}

function pickMaterialDeckKind(kind, fromAiHint = false) {
  const val = (kind === 'stem' || kind === 'memorize' || kind === 'auto') ? kind : 'auto';
  const hid = matEl('materialSeenXp');
  if (hid) hid.value = val;
  const autoBtn = matEl('matKindAuto');
  const stemBtn = matEl('matKindStem');
  const memBtn = matEl('matKindMem');
  if (autoBtn) {
    autoBtn.classList.toggle('active', val === 'auto');
    autoBtn.setAttribute('aria-checked', String(val === 'auto'));
  }
  if (stemBtn) {
    stemBtn.classList.toggle('active', val === 'stem');
    stemBtn.setAttribute('aria-checked', String(val === 'stem'));
    const tag = stemBtn.querySelector('.mat-kind-ai-hint');
    if (tag) tag.hidden = !(fromAiHint && val === 'stem');
  }
  if (memBtn) {
    memBtn.classList.toggle('active', val === 'memorize');
    memBtn.setAttribute('aria-checked', String(val === 'memorize'));
    const tag = memBtn.querySelector('.mat-kind-ai-hint');
    if (tag) tag.hidden = !(fromAiHint && val === 'memorize');
  }
  const req = matEl('matKindReqTag');
  if (req) {
    req.textContent = val === 'stem' ? (fromAiHint ? 'AI 已识别 · 理工' : '已选 · 理工')
      : (val === 'memorize' ? (fromAiHint ? 'AI 已识别 · 文科' : '已选 · 文科') : 'AI 自动识别');
    req.classList.toggle('ok', val === 'stem' || val === 'memorize');
    req.classList.toggle('auto', val === 'auto');
  }
  const box = matEl('matKindBox');
  if (box) box.classList.remove('shake');
  if (material.rows.length) updateMaterialCount();
}

function requireConcreteDeckKindForSave() {
  if (material.mode === 'vocab') return 'memorize';
  const val = matEl('materialSeenXp')?.value || 'auto';
  if (val === 'stem' || val === 'memorize') return val;
  const box = matEl('matKindBox');
  if (box) {
    box.classList.remove('shake');
    void box.offsetWidth;
    box.classList.add('shake');
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const req = matEl('matKindReqTag');
  if (req) {
    req.textContent = '导入前必选';
    req.classList.remove('ok', 'auto');
  }
  const msg = '离线文本未自动确定学科属性：请在上方选择「📐 理工 / 计算推导」或「📖 文科 / 背诵理解」后再确认导入！';
  if (matEl('materialStatus')) matEl('materialStatus').textContent = '⚠️ ' + msg;
  if (typeof showKeyToast === 'function') showKeyToast(msg, 'mid');
  return '';
}

function materialMode(rawMode) {
  stopMaterialWork();
  const mode = ['quiz', 'book', 'vocab'].includes(rawMode) ? rawMode : 'quiz';
  if (material.mode!==mode) {
    material.mode=mode;
    matEl('materialText').value='';
    matEl('materialType').value='auto';
    matEl('materialName').value='';
    if (matEl('materialGoal')) matEl('materialGoal').value='';
    pickMaterialDeckKind('auto');
    clearLoadedMaterialFiles();
    clearPendingScans();
    clearMaterialPreview();
  }
  const isQuiz = mode === 'quiz', isBook = mode === 'book', isVocab = mode === 'vocab';
  document.querySelectorAll('.material-tabs button').forEach(el=>el.classList.toggle('active',el.dataset.mode===mode));
  matEl('materialType').hidden = !isQuiz;
  if (matEl('matKindBox')) matEl('matKindBox').hidden = isVocab;
  if (matEl('matGoalBox')) matEl('matGoalBox').hidden = isVocab;
  matEl('materialName').placeholder = isVocab
    ? '词库名称（可留空，自动读取 JSON 中的名称）'
    : (isBook ? '教材 / 笔记名称，如 考研政治总结 / 自动控制原理' : '试卷 / 题库名称，如 考研政治模拟卷 / 高数期末');
  matEl('materialFile').multiple = !isVocab;
  matEl('materialFile').accept = isVocab
    ? '.json,.txt'
    : (isBook ? '.pdf,.docx,.txt,.md,.json,.jpg,.jpeg,.png,.webp' : '.docx,.xlsx,.xls,.pdf,.txt,.json,.jpg,.jpeg,.png,.webp');
  if (matEl('matFileText')) {
    matEl('matFileText').textContent = isVocab
      ? '📂 选 JSON 文件'
      : (isBook ? '📂 选书本 / 扫描件（可多选或追加）' : '📂 选试卷文件（可多选或追加）');
  }
  const copyBtn = matEl('copyMatPromptBtn');
  if (copyBtn) {
    copyBtn.textContent = isVocab
      ? '📋 复制单词制卡 AI 指令'
      : (isBook ? '📋 复制教材/笔记 AI 指令' : '📋 复制试题 AI 指令');
    copyBtn.classList.toggle('primary-tint', isVocab);
  }
  if (matEl('pasteMatBtn')) matEl('pasteMatBtn').hidden = !isVocab;
  if (matEl('sampleMatBtn')) matEl('sampleMatBtn').hidden = isVocab;
  if (matEl('matActionBar')) matEl('matActionBar').hidden = isVocab;
  matEl('parseLocal').textContent = isBook ? '解析已有 JSON' : '解析文本 / JSON';
  matEl('parseAI').textContent = isBook ? '✨ AI 整理制卡' : '✨ AI 智能提取';
  syncMaterialActionButtons();
  matEl('materialSave').textContent = isVocab ? '立即导入词库' : '确认导入';
  matEl('materialText').placeholder = isVocab
    ? '把外部 AI 输出的单词书 JSON 粘贴到这里（带 ```json 代码块也支持）…'
    : (isBook ? '【直连 API】直接点上方选书本/扫描 PDF 后点「✨ AI 整理制卡」；【免 API】把外部 AI 输出的 JSON 粘贴到这里点「解析已有 JSON」…' : '【直连 API】选 Word/PDF/扫描件后直接点「✨ AI 智能提取」；【离线/免 API】粘贴题目文本或外部 AI 的 JSON 点「解析文本 / JSON」…');
  if (isVocab) {
    matEl('materialSave').disabled = !matEl('materialText').value.trim();
    matEl('materialCount').textContent = '粘贴 AI 生成的单词 JSON 后直接点击右侧导入';
  }
  materialHelp(false);
}

function syncMaterialActionButtons() {
  const localBtn = matEl('parseLocal');
  const aiBtn = matEl('parseAI');
  if (!localBtn || !aiBtn) return;
  const connected = typeof activeModel !== 'undefined' && !!activeModel;
  localBtn.classList.toggle('solid', !connected);
  localBtn.classList.toggle('accent', connected);
  aiBtn.classList.toggle('solid', connected);
  aiBtn.classList.toggle('accent', !connected);
}

function copyMaterialAiPrompt() {
  if (material.mode === 'vocab') {
    if (typeof copyAiDeckPrompt === 'function') copyAiDeckPrompt();
    return;
  }
  const chosenKind = matEl('materialSeenXp')?.value || 'auto';
  const isBook = material.mode === 'book';
  const userGoal = String(matEl('materialGoal')?.value || '').trim();
  const kindLine = chosenKind === 'stem'
    ? '【已确定学科属性：理工 / 计算推导类（deckCategory 固定填 "stem"）】请重点强化公式推导、核心母题解题模板、不剧透的公式提示（"提示"字段）以及适合画图的 2D/3D 交互示意图 visualSpec；所有数学/工程公式严格使用 LaTeX（行内用 $...$）。'
    : (chosenKind === 'memorize'
      ? '【已确定学科属性：文科 / 背诵理解类（deckCategory 固定填 "memorize"）】请重点强化核心考点背诵、易混概念辨析、高频干扰项拆解，并在顶层 conceptCards 中为重要考点生成成就墙精编概念卡（左右辩证互推或流程箭链 + {{遮词关键词}}）。'
      : '【自动识别学科属性】请先判断整份资料属于理工计算推导类（数学/物理/自控/电路/408/力学/化工等，deckCategory 填 "stem"）还是文科背诵理解类（政治/历史/法学/医学/管理/语文等，deckCategory 填 "memorize"），并自动匹配对应风格：理工类强化公式推导、不剧透提示与 2D/3D 配图；文科类强化辨析陷阱与辩证/箭链概念卡。');
  const goalLine = userGoal
    ? `\n【学习者个性化备考目标与要求（最高优先级，请严格按此定制）】\n${userGoal}\n（若用户上传了多年历年真题且要求短期冲刺/零基础多拿分：请先通览全局统计高频考点，把重复考法合并提炼为最具代表性的核心母题，按「基础必拿分 → 高频核心 → 压轴冲刺」排序，解析做到零跳步保姆级，过滤偏难怪题。）`
    : '';
  const deckCatPlaceholder = chosenKind === 'auto' ? 'stem 或 memorize（请自动判断）' : chosenKind;
  const conceptCardSpec = `
- 顶层可选字段 "conceptCards"（专供「成就墙」展示的知识点初识与精编卡，关键词用 {{双花括号}} 包裹支持遮词自测）：
  - ① 文科成对辩证/易混概念用 kind="dialectic"（左右双向箭型互推）：{"topic":"知识点名","kind":"dialectic","tag":"辩证互推","title":"卡片标题","essence":"一句话大白话讲透，核心踩分词用{{实践}}包裹","left":{"title":"左概念","body":"简述","foot":"定位：{{关键词}}"},"arrows":[{"text":"决定 →","cls":"fwd"},{"text":"← 能动反作用","cls":"rev"}],"right":{"title":"右概念","body":"简述","foot":"定位：{{关键词}}"},"example":"1句秒懂生活/真题例子","trap":"✕ 常见错项；✓ {{正解避坑}}"}
  - ② 多环节流程/拆分概念用 kind="chain"（带箭头推导方框链）：{"topic":"知识点名","kind":"chain","tag":"流程箭链","title":"卡片标题","essence":"一句话讲透","steps":[{"name":"环节1","badge":"定位","body":"主体与作用"},{"name":"环节2","badge":"定位","body":"主体与作用"},{"name":"环节3","badge":"定位","body":"主体与作用"}],"footer":"↳ 闭环总结","example":"1句秒懂例子","trap":"✕ 常见错项；✓ {{正解避坑}}"}
  - ③ 理工科公式/原理初识说明用 kind="guide"（配合交互图帮助零基础快速初识）：{"topic":"知识点名","kind":"guide","title":"知识点名","essence":"一句话大白话讲透概念本质","diagramGuide":"告诉读者怎么看图/拖动时关注什么变化","formula":"核心公式与考场常见避坑点"}
- 题目可选字段 "visualSpec"（展示在题目解析中的交互式原理图，按需附带，不适合画图则省略）：
  - 函数图 {"type":"function","title":"…","caption":"…","domain":[-3,3],"curves":[{"expr":"x^3-3*x","label":"f(x)"}],"points":[{"x":1,"y":-2,"label":"极小值"}],"shade":[0,1]}
  - 2D几何/受力图 {"type":"geometry","title":"…","caption":"…","steps":["步骤1","步骤2"],"items":[{"kind":"polygon","pts":[[40,145],[280,145],[280,55]],"label":"斜面"},{"kind":"vector","from":[175,96],"to":[175,150],"color":"orange","label":"G","step":1}]}
  - 框图/流程图 {"type":"flow","title":"…","caption":"…","nodes":[{"id":"a","label":"输入"},{"id":"b","label":"处理","row":0}],"edges":[{"from":"a","to":"b","label":"信号"}]}
  - 🧊 3D可拖拽旋转空间图（旋转体、曲面截切、切平面、空间曲线、三维向量等强烈推荐）：{"type":"3d","title":"圆柱面与斜平面截线 Γ","caption":"拖拽360°旋转视角观察空间交线","domain":[-2.8,2.8],"camera":{"yaw":38,"pitch":24},"slider":{"label":"切面高度 s","min":-1.5,"max":1.5,"step":0.1,"initial":0},"objects":[{"kind":"revolution","axis":"z","rExpr":"2","zRange":[-1,4],"color":"blue","alpha":0.2,"label":"圆柱"},{"kind":"surface","expr":"2+s-x-y","xRange":[-2.5,2.5],"yRange":[-2.5,2.5],"color":"amber","alpha":0.25,"label":"斜平面"},{"kind":"curve","xExpr":"2*cos(t)","yExpr":"2*sin(t)","zExpr":"2+s-2*cos(t)-2*sin(t)","tRange":[0,6.283],"color":"red","width":3.2,"label":"截交曲线"},{"kind":"vector","from":[0,0,2],"to":[1,1,3],"color":"orange","label":"法向量"},{"kind":"point","pos":[2,0,0],"color":"teal","label":"特征点"}]}（亦支持 polygon 空间多边形）`;
  const promptText = isBook
    ? `你是名校考研与各科金牌教研专家。请把我发给你的教材、讲义、知识点总结或课堂笔记，系统梳理成「刷完即学完」的高质量复习刷题卡（严禁机械截取原文或胡乱挖空）。
${kindLine}${goalLine}
【金牌制卡质量标准】
1. 题干自洽独立：不依赖“见上图/如上所述”等悬空指代；所有数学/工程符号严格用标准 LaTeX（行内 $...$）。
2. 不剧透公式/思路提示（"提示"字段）：给零基础学习者点明“用什么定理/公式/切入点”，绝不直接泄露最终答案或选项字母。
3. 零跳步保姆级解析（"解析"字段）：按「① 破题思路 → ② 零跳步推导/核心论据 → ③ 考场高频避坑与举一反三」三段写透。
4. 精准知识点标签（"知识点"字段）：每题标 1–2 个规范、简短的核心考点名（如 "泰勒展开"、"劳斯判据"、"矛盾的普遍性与特殊性"），便于跨题合并统计熟练度。${conceptCardSpec}

请严格只输出一个 JSON 代码块（不要额外解释）：
\`\`\`json
{
  "deckCategory": "${deckCatPlaceholder}",
  "conceptCards": [
    {
      "topic": "核心考点1",
      "kind": "${chosenKind === 'stem' ? 'guide' : 'dialectic'}",
      "tag": "${chosenKind === 'stem' ? '零基础初识' : '辩证互推'}",
      "title": "标题",
      "essence": "一句话大白话讲透，踩分词用{{关键词}}包裹",
      ${chosenKind === 'stem'
        ? '"diagramGuide": "看图/参数变化直觉指引",\n      "formula": "核心公式与考场避坑"'
        : '"left": {"title": "概念A", "body": "本质与定位", "foot": "核心：{{关键词}}"},\n      "arrows": [{"text": "决定 →", "cls": "fwd"}, {"text": "← 反作用", "cls": "rev"}],\n      "right": {"title": "概念B", "body": "本质与定位", "foot": "核心：{{关键词}}"},\n      "example": "一句秒懂的生活或真题例子",\n      "trap": "✕ 常见混淆错项；✓ {{避坑正解}}"'}
    }
  ],
  "questions": [
    {
      "章节": "第1章 章节或专题名",
      "题型": "简答题 或 单选题",
      "题干": "清晰独立的问题（数学公式用 $...$ 包裹）",
      "选项": ["仅单选题填写，简答题留空数组 []"],
      "提示": "本题关键公式与零基础解题思路提示（不剧透答案）",
      "答案": "单选题填字母如 A；简答题写结构化标准答案",
      "解析": "① 破题思路 ② 零跳步推导 ③ 考场高频避坑",
      "知识点": ["核心考点1", "核心考点2"],
      "visualSpec": "（可选：适合画图时附带结构化绘图对象，不适合则省略该字段）"
    }
  ]
}
\`\`\``
    : `你是名校考研与各科金牌命题教研专家。请把我发给你的试卷/历年真题/练习册内容提炼为标准叮卡题库 JSON。
${kindLine}${goalLine}
【金牌提炼质量标准】
1. 题干完整无残缺，选项干净无多余编号，数学/工程公式一律使用标准 LaTeX（行内 $...$）。
2. 每题必配"提示"字段：提供零基础可看懂的关键公式与切入方向，但严禁剧透答案字母或最终数值。
3. 每题"解析"必须零跳步、保姆级写清「① 破题切入点 → ② 完整一步步演算/逐项排错 → ③ 高频易错坑点」，不能只写“易得/同理/选B”。
4. 每题"知识点"精选 1–2 个规范高频考点短名称，相同考点保持命名完全一致。${conceptCardSpec}

请严格只输出一个 JSON 代码块：
\`\`\`json
{
  "deckCategory": "${deckCatPlaceholder}",
  "conceptCards": [
    {"topic": "重要考点1", "kind": "${chosenKind === 'stem' ? 'guide' : 'dialectic'}", "tag": "标签", "title": "标题", "essence": "一句话讲透（踩分词用{{关键词}}包裹）", "example": "秒懂例子", "trap": "✕ 错项；✓ 正解"}
  ],
  "questions": [
    {
      "章节": "试卷或高频专题名",
      "题型": "单选题 / 多选题 / 判断题 / 填空题 / 简答题",
      "题干": "完整题干",
      "选项": ["选项A内容", "选项B内容", "选项C内容", "选项D内容"],
      "提示": "零基础公式与破题思路提示（绝不剧透答案）",
      "答案": "单选填如 B，多选填如 AC，填空/简答填标准答案",
      "解析": "① 破题思路 ② 零跳步分步解析 ③ 考场避坑点",
      "知识点": ["考点1", "考点2"]
    }
  ]
}
\`\`\``;
  if (typeof copyTextGeneric === 'function') {
    copyTextGeneric(promptText, isBook ? '已复制金牌教材/笔记制卡指令！发给外部 AI 后粘回 JSON 即可' : '已复制金牌试题/真题提炼指令！发给外部 AI 后粘回 JSON 即可');
  } else if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(promptText).then(() => showKeyToast('已复制定制 AI 转换指令', 'ok'));
  }
}

function materialHelp(reset=true) {
  const guides = {
    quiz: `<div class="mat-guide-row"><span class="mat-badge ai">连 API 直出</span><span><b>二选一 · 推荐：</b>直接选 Word / PDF / 扫描件 / 拍照卷，点<b>「✨ AI 智能提取」</b>一步自动 OCR、提炼解析并同步补全成就墙新知识点卡。</span></div>
      <div class="mat-guide-row"><span class="mat-badge">离线 / JSON</span><span><b>二选一 · 免 API：</b>选现成 Word / Excel / JSON 或粘贴试题文本（或复制指令发给外部 AI 后粘回 JSON），只点<b>「解析文本 / JSON」</b>即可。</span></div>`,
    book: `<div class="mat-guide-row"><span class="mat-badge ai">连 API 直出</span><span><b>二选一 · 推荐：</b>直接选文字/扫描版 PDF、Word 或拍照图，点<b>「✨ AI 整理制卡」</b>自动 OCR + 直出刷题卡与成就墙新知识点卡，无需找外部 AI。</span></div>
      <div class="mat-guide-row"><span class="mat-badge">免 API 粘贴</span><span><b>二选一 · 免 API：</b>点<b>「复制教材/笔记 AI 指令」</b>连同文件发给外部 AI，把输出的 JSON 粘回下方后只点<b>「解析已有 JSON」</b>即可。</span></div>`,
    vocab: `<div class="mat-guide-row"><span class="mat-badge">3 步导词书</span><span><b>①</b> 把单词书/生词表发给任意 AI → <b>②</b> 点下方<b>「复制单词制卡 AI 指令」</b>发给它 → <b>③</b> 粘回 JSON 点「立即导入词库」。</span></div>`
  };
  if (reset && !material.task) clearMaterialPreview();
  matEl('materialHelp').innerHTML = guides[material.mode] || guides.quiz;
}

function insertMaterialSample() {
  const examples={
    judge:'函数在一点可导，则在该点连续。（正确）',
    fill:'函数 f(x)=x² 的导数是 {2x}。',
    short:'1. 什么是极限？\n\n当自变量趋向某值时，函数值无限接近的确定值。',
    book:'{"deckCategory":"memorize","questions":[{"章节":"马原 · 唯物辩证法","题型":"单选题","题干":"“抓重点、牵牛鼻子”体现的哲学方法论是？","选项":["抓主要矛盾","抓矛盾的主要方面","坚持适度原则","坚持否定之否定"],"答案":"A","解析":"“办事情抓重点/中心”对应主要矛盾；“看问题辨主流/性质”对应矛盾的主要方面。","知识点":["主要矛盾与次要矛盾","两点论与重点论"]}]}',
  };
  if (material.task) return;
  const text=matEl('materialText');
  if (text.value.trim() && !confirm('用示例替换当前输入？')) return;
  text.value = material.mode === 'book'
    ? examples.book
    : (examples[matEl('materialType').value] || '1. 当 x 趋于 0 时，sin(x)/x 的极限是多少？\nA. 0  B. 1  C. 2  D. 不存在\n答案：B\n解析：可用等价无穷小，也可用洛必达法则。\n知识点：极限、等价无穷小、洛必达法则');
  clearMaterialPreview();
}

function materialBusy(on) {
  for (const id of ['parseLocal','parseAI','materialFile','materialText','materialType','runScanOcrBtn','matSyncConceptCards']) {
    const el = matEl(id);
    if (el) el.disabled = on;
  }
  matEl('stopAI').hidden=!on;
  matEl('materialSave').disabled=on || !material.rows.some(row=>row.selected);
}
function stopMaterialWork() {
  material.task?.abort();
  material.task=null;
  materialBusy(false);
}

function clearPendingScans() {
  material.pendingScans = [];
  const box = matEl('scanOcrBox');
  if (box) box.hidden = true;
}

function flattenPendingScanItems() {
  const flat = [];
  for (const src of (material.pendingScans || [])) {
    if (src.kind === 'pdf') {
      for (const pageNum of src.pages) flat.push({ kind: 'pdf', name: src.name, buffer: src.buffer, pageNum });
    } else if (src.kind === 'image') {
      flat.push({ kind: 'image', name: src.name, file: src.file, pageNum: 1 });
    }
  }
  return flat;
}

function renderScanOcrBox() {
  const box = matEl('scanOcrBox');
  if (!box) return;
  const flat = flattenPendingScanItems();
  if (!flat.length) { box.hidden = true; return; }
  box.hidden = false;
  const names = [...new Set(material.pendingScans.map(s => s.name))];
  const summary = matEl('scanOcrSummary');
  if (summary) {
    summary.textContent = `检测到 ${flat.length} 页扫描件 / 拍照图片（${names.slice(0, 3).join('、')}${names.length > 3 ? ` 等 ${names.length} 个文件` : ''}）。连接支持视觉的 AI（如通义千问 / 豆包 / Gemini / GPT / Claude）即可自动识别正文与数学公式！`;
  }
  const stIn = matEl('scanOcrStart'), edIn = matEl('scanOcrEnd'), lbl = matEl('scanOcrTotalLbl');
  if (stIn) { stIn.min = 1; stIn.max = flat.length; stIn.value = 1; }
  if (edIn) { edIn.min = 1; edIn.max = flat.length; edIn.value = Math.min(10, flat.length); }
  if (lbl) lbl.textContent = `页（共 ${flat.length} 页）`;
}

function selectAllScanPages() {
  const flat = flattenPendingScanItems();
  if (!flat.length) return;
  if (matEl('scanOcrStart')) matEl('scanOcrStart').value = 1;
  if (matEl('scanOcrEnd')) matEl('scanOcrEnd').value = flat.length;
}

async function runScannedOcr() {
  const flat = flattenPendingScanItems();
  if (!flat.length) return;
  const start = Math.max(1, Math.min(flat.length, Number(matEl('scanOcrStart')?.value) || 1));
  const end = Math.max(start, Math.min(flat.length, Number(matEl('scanOcrEnd')?.value) || flat.length));
  const slice = flat.slice(start - 1, end);
  const status = matEl('materialStatus');
  const task = material.task = new AbortController();
  materialBusy(true);
  let recognizedCount = 0;
  try {
    const config = await requireAI();
    if (task.signal.aborted) return;
    confirmModel(config, `所选 ${slice.length} 页扫描件图片（第 ${start}–${end} 页）进行视觉 OCR 识别`);
    const ocrPrompt = '你是专业的教材与试卷视觉 OCR 助手。请忠实识别图片中的全部中文/英文正文、章节标题（用 # 或 ## 标出）、定义、定理、例题与解答。所有数学/工程公式请准确转换为标准 LaTeX（行内用 $...$，独立公式用 $$...$$）。不要编造图片中不存在的内容。返回 JSON 对象：{"text":"识别出的完整文本"}。';
    const textArea = matEl('materialText');
    let acc = textArea.value.trim();
    for (let i = 0; i < slice.length; i++) {
      if (task.signal.aborted) break;
      const it = slice[i];
      const tag = it.kind === 'pdf' ? `${it.name} · 第 ${it.pageNum} 页` : it.name;
      status.textContent = `正在渲染并识别扫描页 (${i + 1} / ${slice.length})：${tag}`;
      const jpeg = it.kind === 'pdf'
        ? await renderPdfPageToJpeg(it.buffer, it.pageNum, 1500)
        : await imageFileToJpeg(it.file, 1500);
      if (task.signal.aborted) break;
      let res;
      try {
        res = await personalModel(ocrPrompt, { file: it.name, page: it.pageNum }, config, task.signal, jpeg, { thinking: 'high' });
      } catch (err) {
        if (/400|422|图片|image|vision/i.test(String(err.message || ''))) {
          throw new Error(`当前模型（${config.name} · ${config.model}）不支持图片识别。请点「连接 AI」切换为支持视觉的模型（如通义千问 VL / 豆包视觉 / Gemini / GPT / Claude）后重试。`);
        }
        throw err;
      }
      if (task.signal.aborted) break;
      const pageTxt = typeof res === 'string' ? res : String(res?.text || res?.content || '').trim();
      if (pageTxt) {
        const marker = it.kind === 'pdf' ? `〔PDF 第 ${it.pageNum} 页〕` : `〔图片：${it.name}〕`;
        acc = (acc ? acc + '\n\n' : '') + marker + '\n' + pageTxt;
        textArea.value = acc;
        recognizedCount++;
      }
    }
    if (recognizedCount > 0) {
      status.textContent = `已完成 ${recognizedCount} / ${slice.length} 页扫描件识别，正在自动提取知识卡…`;
    } else {
      status.textContent = '所选页面未识别到有效文字，请确认图片清晰度或更换视觉模型。';
    }
  } catch (e) {
    if (!task.signal.aborted) status.textContent = '扫描识别未完成 · ' + e.message;
    return;
  } finally {
    if (material.task === task) { material.task = null; materialBusy(false); }
  }
  if (recognizedCount > 0 && matEl('materialText').value.trim()) {
    await previewMaterial(true);
  }
}

function clearLoadedMaterialFiles() {
  material.loadedFiles = [];
  renderMaterialFileQueue();
}

function formatMatFileSize(bytes) {
  const b = Number(bytes) || 0;
  if (b >= 1024 * 1024) return (b / (1024 * 1024)).toFixed(b >= 10 * 1024 * 1024 ? 1 : 2) + ' MB';
  if (b >= 1024) return Math.round(b / 1024) + ' KB';
  return b + ' B';
}

function renderMaterialFileQueue() {
  const box = matEl('matFileQueue');
  if (!box) return;
  const list = material.loadedFiles || [];
  if (!list.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.innerHTML = `
    <div class="mat-fq-head">
      <b>已载入 ${list.length} 份文件（将自动合并提取）</b>
      <div class="mat-fq-acts">
        ${material.mode !== 'vocab' ? `<button type="button" class="pill-btn accent" style="padding:3px 9px;font-size:11.5px" onclick="matEl('materialFile').click()">＋ 继续追加文件</button>` : ''}
        <button type="button" class="pill-btn" style="padding:3px 9px;font-size:11.5px" onclick="clearAllMaterialFiles()">清空文件</button>
      </div>
    </div>
    <div class="mat-fq-list">
      ${list.map((f, idx) => `
        <span class="mat-fq-chip" title="${esc(f.name)}">
          <span class="mat-fq-name">${esc(f.name)}</span>
          <span class="mat-fq-meta">${esc(formatMatFileSize(f.size))}${f.meta ? ' · ' + esc(f.meta) : ''}</span>
          <button type="button" class="mat-fq-del" aria-label="移除 ${esc(f.name)}" onclick="removeMaterialQueuedFile(${idx})">✕</button>
        </span>`).join('')}
    </div>
    <div class="mat-fq-tip">提示：点「＋ 继续追加文件」可跨文件夹连续添加多份 PDF / Word / 图片；手机和平板在「文件管理」可直接多选，在「最近」列表长按首个文件即可多选。</div>`;
}

function cnChapterSortKey(name) {
  const cnMap = { '零':0,'〇':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9 };
  const parseCn = (s) => {
    if (!s) return 0;
    if (s === '十') return 10;
    let total = 0, cur = 0;
    for (const ch of s) {
      if (ch === '百') { total += (cur || 1) * 100; cur = 0; }
      else if (ch === '十') { total += (cur || 1) * 10; cur = 0; }
      else if (cnMap[ch] !== undefined) { cur = cnMap[ch]; }
    }
    return total + cur;
  };
  return String(name || '').replace(/第([零〇一二两三四五六七八九十百]+)([章节回讲册套单元课篇部卷])/g, (_, num, unit) => {
    return '第' + String(parseCn(num)).padStart(4, '0') + unit;
  });
}

function compareMaterialFileNames(a, b) {
  return cnChapterSortKey(a).localeCompare(cnChapterSortKey(b), 'zh-CN', { numeric: true });
}

function rebuildMergedMaterialFromQueue() {
  const list = material.loadedFiles || [];
  list.sort((a, b) => compareMaterialFileNames(a.name, b.name));
  const extractedParts = [];
  const excelRows = [];
  const newScans = [];
  const multi = list.length > 1;
  for (const f of list) {
    if (f.textPart && f.textPart.trim()) {
      extractedParts.push((multi ? `# ${f.name.replace(/\.[^.]+$/, '')}\n` : '') + f.textPart);
    }
    if (Array.isArray(f.excelRows) && f.excelRows.length) excelRows.push(...f.excelRows);
    if (f.scanObj) newScans.push(f.scanObj);
  }
  if (excelRows.length) extractedParts.push(JSON.stringify(excelRows, null, 2));
  const mergedText = extractedParts.join('\n\n');
  matEl('materialText').value = mergedText;
  material.pendingScans = newScans;
  renderMaterialFileQueue();
  renderScanOcrBox();
  if (list.length) {
    const firstBase = list[0].name.replace(/\.[^.]+$/, '');
    const deckTitle = list.length > 1
      ? `${firstBase.replace(/[（(]\d+[）)]$/, '').slice(0, 22)} 等${list.length}份`
      : firstBase.slice(0, 32);
    if (!matEl('materialName').value.trim() || matEl('materialName').dataset.autoNamed === '1') {
      matEl('materialName').value = deckTitle;
      matEl('materialName').dataset.autoNamed = '1';
    }
  }
  return { mergedText, scanTotal: flattenPendingScanItems().length };
}

function removeMaterialQueuedFile(idx) {
  if (!Array.isArray(material.loadedFiles)) return;
  material.loadedFiles.splice(idx, 1);
  clearMaterialPreview();
  const { mergedText, scanTotal } = rebuildMergedMaterialFromQueue();
  const status = matEl('materialStatus');
  if (!material.loadedFiles.length) {
    if (status) status.textContent = '已移除全部文件。';
  } else if (status) {
    status.textContent = `当前剩余 ${material.loadedFiles.length} 份文件（${mergedText.length} 字${scanTotal ? `，含 ${scanTotal} 页扫描件` : ''}）。`;
  }
}

function clearAllMaterialFiles() {
  clearLoadedMaterialFiles();
  clearPendingScans();
  matEl('materialText').value = '';
  if (matEl('materialName').dataset.autoNamed === '1') {
    matEl('materialName').value = '';
    matEl('materialName').dataset.autoNamed = '';
  }
  clearMaterialPreview();
}

async function readMaterial(input) {
  const files = Array.from(input.files || []);
  if (!files.length) return;
  input.value = '';
  clearMaterialPreview();
  if (material.mode === 'vocab') {
    material.loadedFiles = [];
    clearPendingScans();
    matEl('materialText').value = '';
  }
  // Sort newly picked batch naturally (including Chinese chapter numerals 第一章..第十章)
  files.sort((a, b) => compareMaterialFileNames(a.name, b.name));

  const task = material.task = new AbortController();
  const status = matEl('materialStatus');
  const report = t => { if (!task.signal.aborted) status.textContent = t; };
  const book = material.mode === 'book';
  materialBusy(true);
  const imgExts = new Set(['jpg', 'jpeg', 'png', 'webp', 'bmp']);
  let addedCount = 0;

  try {
    for (let idx = 0; idx < files.length; idx++) {
      if (task.signal.aborted) return;
      const file = files[idx];
      const dup = (material.loadedFiles || []).some(f => f.name === file.name && f.size === file.size);
      if (dup) continue;
      const prefix = files.length > 1 ? `[${idx + 1}/${files.length}] ${file.name} · ` : `${file.name} · `;
      report(prefix + '正在本地读取…');
      if (file.size > 100 * 1024 * 1024) throw new Error(`${file.name} 超过 100 MB，请按章节拆分`);
      const ext = (file.name.split('.').pop() || '').toLowerCase();

      if (imgExts.has(ext)) {
        material.loadedFiles.push({
          name: file.name, size: file.size, ext, meta: '图片扫描件',
          textPart: '', excelRows: null,
          scanObj: { kind: 'image', name: file.name, file, pages: [1], totalPages: 1 },
        });
        addedCount++;
        continue;
      }

      const bytes = await file.arrayBuffer();
      if (task.signal.aborted) return;

      if (ext === 'docx') {
        const text = await wordMaterial(bytes, !book);
        material.loadedFiles.push({
          name: file.name, size: file.size, ext, meta: `${text.trim().length} 字`,
          textPart: text.trim(), excelRows: null, scanObj: null,
        });
        addedCount++;
      } else if (ext === 'xls' || ext === 'xlsx') {
        const rows = await excelMaterial(bytes);
        material.loadedFiles.push({
          name: file.name, size: file.size, ext, meta: `${rows.length} 行`,
          textPart: '', excelRows: rows, scanObj: null,
        });
        addedCount++;
      } else if (ext === 'pdf') {
        const res = await pdfMaterial(bytes, msg => report(prefix + msg), task.signal);
        if (task.signal.aborted) return;
        const scanObj = (res.emptyPages && res.emptyPages.length)
          ? { kind: 'pdf', name: file.name, buffer: bytes, pages: res.emptyPages, totalPages: res.pageCount }
          : null;
        const pageMeta = scanObj
          ? `${res.pageCount} 页（含 ${res.emptyPages.length} 页扫描）`
          : `${res.pageCount} 页`;
        material.loadedFiles.push({
          name: file.name, size: file.size, ext, meta: pageMeta,
          textPart: (res.text || '').trim(), excelRows: null, scanObj,
        });
        addedCount++;
      } else if (['txt', 'md', 'json'].includes(ext)) {
        let text;
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
        catch { text = new TextDecoder('gb18030').decode(bytes); }
        material.loadedFiles.push({
          name: file.name, size: file.size, ext, meta: `${text.trim().length} 字`,
          textPart: text.trim(), excelRows: null, scanObj: null,
        });
        addedCount++;
      } else {
        throw new Error(`不支持的文件格式：${file.name}（请使用 PDF、DOCX、Excel、TXT/MD 或拍照图片）`);
      }
    }
    if (task.signal.aborted) return;
    const totalFiles = material.loadedFiles.length;
    const { mergedText, scanTotal } = rebuildMergedMaterialFromQueue();

    if (addedCount === 0 && totalFiles > 0) {
      report(`所选文件已在列表中（当前共 ${totalFiles} 份文件）。`);
    } else if (mergedText && scanTotal) {
      report(`已合并读取 ${totalFiles} 份文件，提取 ${mergedText.length} 字，另检测到 ${scanTotal} 页扫描件（可在上方一键视觉 OCR 识别）。`);
    } else if (mergedText) {
      report(`已合并读取 ${totalFiles} 份文件，共 ${mergedText.length} 个字符（可点「＋ 继续追加文件」继续添加）。`);
    } else if (scanTotal) {
      report(`已载入 ${totalFiles} 份文件，检测到 ${scanTotal} 页拍照扫描件（无嵌入文字层）。点击上方「📷 AI 视觉识别扫描页」即可直接识别文字与公式！`);
    } else {
      report('所选文件内容为空，请检查后重试。');
    }
  } catch (e) {
    report('读取失败 · ' + (e?.message || e));
    return;
  } finally {
    if (material.task === task) { material.task = null; materialBusy(false); }
  }
  if (matEl('materialText').value.trim()) {
    const rawTxt = matEl('materialText').value.trim();
    if (material.mode === 'vocab') {
      onMaterialTextInput();
      matEl('materialStatus').textContent = '已读取词表文件，点击右下角「立即导入词库」即可完成导入。';
    } else if (material.mode === 'book' && !/^(?:\[|\{|\x60{3})/.test(rawTxt)) {
      matEl('materialStatus').textContent = `已读取 ${rawTxt.length} 字原文（共 ${material.loadedFiles.length} 份文件）：可点「＋ 继续追加文件」，或直接点「✨ AI 整理制卡」直连 API 提炼刷题卡。`;
    } else if (material.loadedFiles.length === 1) {
      await previewMaterial(false);
    }
  }
}

function materialChunks(text, chunkLimit = 10000) {
  const chunks=[];
  while (text.length>chunkLimit) {
    const end=Math.max(text.lastIndexOf('\n',chunkLimit),text.lastIndexOf('。',chunkLimit));
    const cut=end>Math.floor(chunkLimit*0.55) ? end+1 : chunkLimit;
    chunks.push(text.slice(0,cut));
    text=text.slice(cut);
  }
  if (text.trim()) chunks.push(text);
  return chunks;
}

function isVocabJsonPayload(rawText) {
  try {
    let raw = String(rawText || '').trim();
    const fence = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) raw = fence[1].trim();
    const first = raw.search(/[\[{]/), last = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'));
    if (first < 0 || last <= first) return false;
    const obj = JSON.parse(raw.slice(first, last + 1));
    if (obj && !Array.isArray(obj) && Array.isArray(obj.vocab) && obj.vocab.length) return true;
    if (Array.isArray(obj) && obj.length && obj.every(x => x && (x.w || x.word) && (x.m || x.meaning) && !x.stem && !x['题干'])) return true;
  } catch {}
  return false;
}

async function previewMaterial(ai) {
  const text=matEl('materialText').value.trim(), book=material.mode==='book';
  const status=matEl('materialStatus');
  if (!text) {
    if (ai && flattenPendingScanItems().length > 0) {
      await runScannedOcr();
      return;
    }
    status.textContent = flattenPendingScanItems().length > 0
      ? '已检测到扫描件/拍照图片：请直接点「' + (book ? '✨ AI 整理制卡' : '✨ AI 智能提取') + '」或上方「📷 AI 视觉识别扫描页」'
      : '请先输入资料或选择文件';
    return;
  }
  // Smart auto-detection: if user pasted a vocab-book AI JSON right here, import it directly as a Vocab Deck!
  if (!ai && isVocabJsonPayload(text) && typeof importVocabJsonText === 'function') {
    const res = importVocabJsonText(text, matEl('materialName').value.trim());
    if (res.ok) {
      matEl('materialText').value = '';
      matEl('materialName').value = '';
      clearPendingScans();
      clearMaterialPreview();
      closeMaterialImport();
      return;
    }
    status.textContent = res.error;
    return;
  }
  const raw=[];
  const collectedConceptCards={};
  const syncWallChecked = Boolean(matEl('matSyncConceptCards')?.checked);
  const chosenKind = matEl('materialSeenXp')?.value || 'auto';
  const userGoal = String(matEl('materialGoal')?.value || '').trim();
  let syncedNewWallCount = 0;
  let globalSynthNote = '';
  const task=material.task=new AbortController();
  materialBusy(true);
  let warning='', bookIndex=null;
  try {
    if (ai) {
      clearMaterialPreview();
      const config=await requireAI(), chunks=materialChunks(text, 10000);
      if (task.signal.aborted) return;
      const isMultiChunk = chunks.length >= 2;
      confirmModel(config,
        `约 ${text.length} 字的资料（按大上下文分为 ${chunks.length} 段${isMultiChunk ? ' + 全局跨段母题去重与冲刺统筹' : ''}${syncWallChecked ? ' + 成就墙新知识点卡同步' : ''}，开启高思考深度模式以保证最高质量）`);

      const visualSpecInstruction =
        '\n【交互配图 visualSpec 规范（按需附带，不适合画图则省略，切勿强行编造）】\n' +
        '- ①函数图：{"type":"function","title":"…","caption":"…","domain":[-3,3],"curves":[{"expr":"x^3-3*x","label":"f(x)"}],"points":[{"x":1,"y":-2,"label":"极小值"}],"shade":[0,1]}（expr用标准ASCII表达式如 x^2,sin(x),exp(x),ln(x),sqrt(x)）\n' +
        '- ②2D几何/受力图：{"type":"geometry","title":"…","caption":"…","steps":["步骤1","步骤2"],"items":[{"kind":"polygon","pts":[[40,145],[280,145],[280,55]],"label":"斜面"},{"kind":"vector","from":[175,96],"to":[175,150],"color":"orange","label":"G","step":1}]}（推荐坐标范围 0..340 × 0..174）\n' +
        '- ③框图/流程图：{"type":"flow","title":"…","caption":"…","nodes":[{"id":"a","label":"输入"},{"id":"b","label":"处理","row":0},{"id":"c","label":"反馈","row":1}],"edges":[{"from":"a","to":"b","label":"信号"}]}\n' +
        '- ④概念/时间轴：{"type":"concept","layout":"timeline|radial|compare","title":"…","hub":"核心","items":[{"title":"要点1","sub":"简述","note":"详解"}]}\n' +
        '- ⑤3D可旋转空间图（旋转体、曲面截切、切平面、空间曲线、三维向量等强烈推荐）：{"type":"3d","title":"…","caption":"…","domain":[-2.8,2.8],"camera":{"yaw":38,"pitch":24},"slider":{"label":"切面s","min":-1.5,"max":1.5,"step":0.1,"initial":0},"objects":[{"kind":"revolution","axis":"z","rExpr":"2","zRange":[-1,3],"color":"blue","label":"圆柱"},{"kind":"surface","expr":"2+s-x-y","xRange":[-2.4,2.4],"yRange":[-2.4,2.4],"color":"amber","label":"斜平面"},{"kind":"curve","xExpr":"2*cos(t)","yExpr":"2*sin(t)","zExpr":"2+s-2*cos(t)-2*sin(t)","tRange":[0,6.283],"color":"red","label":"交线"},{"kind":"vector","from":[0,0,2],"to":[1,1,3],"color":"orange","label":"法向量"},{"kind":"point","pos":[2,0,0],"color":"teal","label":"特征点"}]}（亦支持 polygon 空间多边形）。';

      const conceptCardsInstruction = syncWallChecked
        ? ('\n【成就墙概念卡 conceptCards 规范】在顶层 conceptCards 数组中，为本段最核心的 2-5 个知识点生成精编概念卡（踩分关键词用 {{双花括号}} 包裹支持遮词自测）：\n' +
           '- 成对辩证/易混关系用 kind="dialectic"：{"topic":"知识点名","kind":"dialectic","tag":"辩证互推","title":"标题","essence":"一句话白话讲透","left":{"title":"左概念","body":"简述","foot":"定位：{{词}}"},"arrows":[{"text":"决定 →","cls":"fwd"},{"text":"← 反作用","cls":"rev"}],"right":{"title":"右概念","body":"简述","foot":"定位：{{词}}"},"example":"生活/真题例子","trap":"✕ 错项；✓ {{正解}}"}\n' +
           '- 流程/拆分概念用 kind="chain"：{"topic":"知识点名","kind":"chain","tag":"推导箭链","title":"标题","essence":"一句话讲透","steps":[{"name":"环节1","badge":"定位","body":"作用"},{"name":"环节2","badge":"定位","body":"作用"}],"footer":"↳ 总结","example":"例子","trap":"避坑"}\n' +
           '- 理工科定理/公式类用 kind="guide"：{"topic":"知识点名","kind":"guide","title":"知识点名","essence":"一句话大白话初识本质","diagramGuide":"看图与参数变化指引","formula":"核心公式与考场抓手"}。')
        : '';

      const kindPromptHint = chosenKind === 'stem'
        ? '\n【学科属性（用户已指定）：理工 / 计算推导类（deckCategory 固定填 "stem"）】请重点强化公式推导、零基础公式提示与零跳步演算，数学/工程公式严格用 LaTeX（行内 $...$），优先为适合画图的题目配 2D/3D visualSpec。'
        : (chosenKind === 'memorize'
          ? '\n【学科属性（用户已指定）：文科 / 背诵理解类（deckCategory 固定填 "memorize"）】请重点强化核心背诵要点、易混概念辨析与典型干扰项拆解，并优先生成高质量 dialectic/chain 概念卡。'
          : '\n【学科属性（请自动判定）】请先根据内容判断整份资料属于理工计算推导类（数学/物理/自控/电路/408计算机/力学/化工等 -> deckCategory 填 "stem"）还是文科背诵理解类（政治/历史/法学/医学/管理/语文等 -> deckCategory 填 "memorize"），并自动匹配对应风格：理工类配公式推导与 2D/3D 图；文科类配辩证/箭链概念卡与干扰项排错。');

      const goalPromptHint = userGoal
        ? `\n【学习者个性化备考目标与要求（最高优先级）】${userGoal}` +
          (isMultiChunk
            ? '\n【长文档分段协同说明】当前正在进行全局第一阶段分段提炼（共 ' + chunks.length + ' 段，总计约 ' + text.length + ' 字）。请在本段内忠实提取高价值真题/知识点并按用户目标写好零跳步解析，**切勿在单段内部强行编排“完整11天日程”**；待全部片段提取完毕后，系统会自动运行第二阶段「全局跨段去重、高频考点排序与冲刺母题统筹」把整份资料合成为唯一一套连贯题库！'
            : '\n若用户强调零基础/短期冲刺/多拿分：请按真题高频考点优先提炼最能拿分的核心母题，按「基础必拿分 → 高频核心 → 压轴冲刺」排序，过滤偏难怪题。')
        : (isMultiChunk
          ? `\n【长文档分段协同说明】当前为整份长资料（共 ${chunks.length} 段，约 ${text.length} 字）的逐段提炼阶段，请忠实保留本段核心题目并统一规范知识点短名称，全部完成后系统将执行全局跨段去重与体系编排。`
          : '');

      const baseRole = book
        ? '你是名校考研与各科金牌教研专家。请依据教材、讲义、考点总结或课堂笔记，系统提炼「刷完即学完」的高质量复习刷题卡（严禁机械截取原文或胡乱挖空，不得编造原文没有的结论）。'
        : '你是名校考研与各科金牌命题与教研专家。请深度解析试卷/历年真题/练习册，忠实保留或精编高质量母题，补全零基础不剧透提示与零跳步保姆级解析。';

      const pedagogyRules =
        '\n【金牌教研 5 条铁律】\n' +
        '1. 题干完全独立自洽：严禁出现“如上题/见下图”等缺失上下文的表述；所有公式严格用标准 LaTeX（行内 $...$）。\n' +
        '2. 必配零基础不剧透“提示”字段：告诉零基础学习者该题“用什么核心公式/定理/切入思路”，绝不剧透答案字母或最终得数。\n' +
        '3. 零跳步保姆级“解析”字段：严格按「① 破题思路 → ② 一步步完整推导（或逐项排错说明其余选项错在哪）→ ③ 考场高频避坑与同类题套路」写透，严禁“显然/易得/略”。\n' +
        '4. 规范统一“知识点”字段：每题标 1–2 个规范简短的核心考点名（全卷同考点命名必须一致，便于跨年份统计词频与熟练度）。\n' +
        '5. 选择题答案只填大写字母（如 "A" 或 "ABC"），填空/计算/简答填清晰标准答案；若单段题目极多（超 15 题），请优先精选最具代表性的 10–14 道核心题以保证解析保姆级详尽且 JSON 完整不截断。';

      const deckCatSchema = chosenKind === 'auto' ? 'stem|memorize' : chosenKind;
      const prompt = baseRole + kindPromptHint + goalPromptHint + pedagogyRules + visualSpecInstruction + conceptCardsInstruction +
        '\n严格返回 JSON 对象（不要 markdown 围栏外文字）：{"deckCategory":"' + deckCatSchema + '"' + (syncWallChecked ? ',"conceptCards":[...]' : '') + ',"questions":[{"章节":"…","题型":"单选题|多选题|判断题|填空题|简答题","题干":"…","选项":[],"提示":"…","答案":"…","解析":"…","知识点":["…"],"visualSpec":{...}}]}。';

      const aiCats = [];
      let failedChunks = 0;
      let lastChunkErr = null;
      for (let i=0;i<chunks.length;i++) {
        status.textContent=`[阶段 1/${isMultiChunk ? 2 : 1}] 正在深度分析第 ${i+1} / ${chunks.length} 段（高思考质量模式）…`;
        const chunkPayload = isMultiChunk
          ? { segment: `${i+1}/${chunks.length}`, totalChars: text.length, content: chunks[i] }
          : chunks[i];
        try {
          const rows=await personalModel(prompt, chunkPayload, config, task.signal, null, { thinking: 'high' });
          if (task.signal.aborted) return;
          const cat = String(rows?.deckCategory || rows?.subjectKind || rows?.category || '').trim().toLowerCase();
          if (cat === 'stem' || cat === 'memorize') {
            aiCats.push(cat);
            if (chosenKind === 'auto') {
              const stemCount = aiCats.filter(c => c === 'stem').length;
              material.aiDeckCategory = stemCount * 2 >= aiCats.length ? 'stem' : 'memorize';
            }
          }
          if (syncWallChecked && rows?.conceptCards && typeof normalizeConceptCardsMap === 'function') {
            Object.assign(collectedConceptCards, normalizeConceptCardsMap(rows.conceptCards));
          }
          const values=Array.isArray(rows)?rows:rows?.questions;
          if (!Array.isArray(values)) throw new Error('模型未返回题目数组');
          const objValues = values.filter(v => v && typeof v === 'object' && !Array.isArray(v) && (v.stem || v['题干'] || v['问题'] || v.question));
          if (!objValues.length) throw new Error('模型返回的题目格式不完整');
          raw.push(...objValues);
        } catch (chunkErr) {
          if (task.signal.aborted) return;
          failedChunks++;
          lastChunkErr = chunkErr;
          if (!isMultiChunk) throw chunkErr;
        }
      }
      if (!raw.length && lastChunkErr) throw lastChunkErr;
      if (failedChunks > 0) warning = `已完成 ${chunks.length - failedChunks}/${chunks.length} 段提炼（${failedChunks} 段波动已跳过并保留其余高质量题目）`;
      if (chosenKind === 'stem' || chosenKind === 'memorize') {
        material.aiDeckCategory = chosenKind;
      } else if (aiCats.length) {
        const stemCount = aiCats.filter(c => c === 'stem').length;
        material.aiDeckCategory = stemCount * 2 >= aiCats.length ? 'stem' : 'memorize';
      } else {
        material.aiDeckCategory = '';
      }

      // Stage 2 (Global Map-Reduce Synthesis): When a large multi-year/multi-chapter document was split into >=2 chunks,
      // run ONE holistic high-thinking synthesis pass over the compact index of ALL extracted questions to:
      //   1) compute true cross-year topic frequency,
      //   2) deduplicate repeated questions keeping the single best mother-question ("母题"),
      //   3) order and group into ONE unified progression aligned with the user's exact goal (e.g. 11-day zero-foundation sprint)!
      if (isMultiChunk && raw.length >= 12 && !task.signal.aborted) {
        try {
          status.textContent = `[阶段 2/2] 正在全局统筹全部 ${raw.length} 道跨段题目（去重合并母题 · 按高频考点与你的目标统一排序）…`;
          const compactIndex = raw.slice(0, 320).map((q, idx) => ({
            idx,
            set: String(q.set || q['章节'] || '').slice(0, 24),
            type: String(q.type || q.qtype || q['题型'] || ''),
            topics: topicNames(q.topics || q['知识点'] || []).slice(0, 3),
            stem: String(q.stem || q['题干'] || '').replace(/\s+/g, ' ').slice(0, 88),
          }));
          const reducePrompt =
            '你是顶级考研教研总设计师。下面给你一份超长资料（如多年历年真题或整本教材）经分段提炼后汇总的**全部题目索引列表**（共 ' + compactIndex.length + ' 条）。\n' +
            (userGoal
              ? `【学习者全局备考目标（请把整份资料统一整合成一套方案，绝不是分段拼凑！）】\n${userGoal}\n`
              : '请把跨段/跨年份重复考查的同类题合并去重，按「基础必拿分 → 高频核心母题 → 综合拔高」全局统一编排。\n') +
            '请执行全局统筹并返回严格 JSON 对象：\n' +
            '{\n' +
            '  "strategySummary": "一句话总结全局筛选与排序策略（40字内）",\n' +
            '  "selected": [{"idx": 0, "stageSet": "统一归类后的专题/冲刺阶段名（如：必拿分基础·极限与泰勒）"}]\n' +
            '}\n' +
            '要求：\n' +
            '1. 去掉跨年份高度雷同的重复题，同类考点只保留最典型、最清晰的母题；\n' +
            '2. 若用户要求短期冲刺/零基础多拿分（如11天冲刺），请果断淘汰偏难怪题，按真实跨年份考频从高到低保留最精华的 45%–80% 必拿分母题（至少保留 20 道以上，避免过度删减）；若用户要求完整知识库则仅去重并做全局科学排序；\n' +
            '3. selected 数组中每项的 idx 必须来自输入索引且不重复，按推荐刷题先后顺序排列。';
          const synth = await personalModel(reducePrompt, { totalExtracted: compactIndex.length, items: compactIndex }, config, task.signal, null, { thinking: 'high' });
          const minKeep = Math.min(raw.length, Math.max(6, Math.floor(raw.length * 0.35)));
          if (!task.signal.aborted && Array.isArray(synth?.selected) && synth.selected.length >= minKeep) {
            const merged = [];
            const usedIdx = new Set();
            for (const s of synth.selected) {
              const i = Number(s?.idx);
              if (!Number.isInteger(i) || i < 0 || i >= raw.length || usedIdx.has(i)) continue;
              usedIdx.add(i);
              const qObj = { ...raw[i] };
              if (s.stageSet) {
                qObj.set = String(s.stageSet).trim();
                qObj['章节'] = qObj.set;
              }
              merged.push(qObj);
            }
            if (merged.length) {
              const beforeCnt = raw.length;
              raw.length = 0;
              raw.push(...merged);
              const sNote = synth.strategySummary ? `（${String(synth.strategySummary).slice(0, 42)}）` : '';
              globalSynthNote = ` · 全局跨段统筹 ${beforeCnt}→${merged.length} 题${sNote}`;
            }
          }
        } catch {
          // Non-fatal: keep all Stage 1 extracted questions intact if global reduce fails
        }
      }

      // Phase 2: Auto-diff against Achievement Wall and generate structured concept cards for ALL uncovered new topics
      if (syncWallChecked && raw.length && !task.signal.aborted) {
        const topicFreq = new Map();
        const topicContext = new Map();
        for (let i = 0; i < raw.length; i++) {
          const src = raw[i];
          if (!src || typeof src !== 'object') continue;
          const tList = topicNames(src.topics || src['知识点'] || src['考点'] || []);
          const snippet = String(src.stem || src['题干'] || src.question || '').slice(0, 120);
          for (const t of tList) {
            topicFreq.set(t, (topicFreq.get(t) || 0) + 1);
            if (!topicContext.has(t)) topicContext.set(t, []);
            const arr = topicContext.get(t);
            if (arr.length < 2 && snippet) arr.push(snippet);
          }
        }
        const uncovered = [...topicFreq.entries()]
          .filter(([t]) => typeof isConceptCoveredInWall === 'function' ? !isConceptCoveredInWall(t, collectedConceptCards) : !collectedConceptCards[t])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 18)
          .map(([t]) => t);

        if (uncovered.length) {
          const batchSize = 6;
          const batches = [];
          for (let b = 0; b < uncovered.length; b += batchSize) batches.push(uncovered.slice(b, b + batchSize));
          const wallSyncPrompt =
            '你是名校考研与各科金牌讲师。下面给你一批本套新导入资料涉及、但学习成就墙尚未收录的「新知识点」列表及关联题干片段。' +
            '请为列表中的**每一个知识点**各生成 1 张高信息密度的「成就墙精编概念卡」，严格返回 JSON 对象 {"conceptCards":[...]}（不要多余解释）：' +
            '① 成对辩证/对比/易混概念优先用 kind="dialectic"（左右双向箭型互推）：{"topic":"原知识点名","kind":"dialectic","tag":"辩证互推 · AI 同步","title":"清晰标题","essence":"1-2句大白话讲透，核心踩分词用{{双花括号}}包裹","left":{"title":"左概念","body":"核心内涵","foot":"定位：{{关键词}}"},"arrows":[{"text":"决定/推动 →","cls":"fwd"},{"text":"← 反作用/制约","cls":"rev"}],"right":{"title":"右概念","body":"核心内涵","foot":"定位：{{关键词}}"},"example":"1句秒懂生活/真题例子","trap":"✕ 高频错项；✓ {{避坑正解}}"}；' +
            '② 流程/机制/原理拆分概念用 kind="chain"（带箭头方框链）：{"topic":"原知识点名","kind":"chain","tag":"推导箭链 · AI 同步","title":"清晰标题","essence":"1-2句大白话讲透（关键词用{{双花括号}}包裹）","steps":[{"name":"环节1","badge":"定位","body":"核心作用"},{"name":"环节2","badge":"定位","body":"核心作用"},{"name":"环节3","badge":"定位","body":"核心作用"}],"footer":"↳ 闭环总结","example":"1句秒懂例子","trap":"✕ 高频错项；✓ {{避坑正解}}"}；' +
            '③ 若为理工科定理/公式/算法类考点，可用 kind="guide"：{"topic":"原知识点名","kind":"guide","title":"原知识点名","essence":"一句话大白话初识概念","diagramGuide":"图形与直觉理解指引","formula":"核心公式与考场避坑"}。' +
            '注意：每张卡的 "topic" 字段必须严格等于输入的知识点原名！';
          try {
            let doneBatches = 0;
            // Run up to 2 wall-sync batches concurrently to cut total wait time by ~60%
            for (let b = 0; b < batches.length; b += 2) {
              if (task.signal.aborted) break;
              const pair = batches.slice(b, b + 2);
              status.textContent = `正在并行补全成就墙 ${uncovered.length} 个未覆盖新知识点精编卡（${doneBatches + 1}–${Math.min(batches.length, doneBatches + pair.length)} / ${batches.length} 批）…`;
              const settled = await Promise.allSettled(pair.map(batch => {
                const payload = batch.map(t => ({ 知识点: t, 相关题干片段: topicContext.get(t) || [] }));
                return personalModel(wallSyncPrompt, { 未覆盖知识点列表: payload }, config, task.signal, null, { thinking: 'medium' });
              }));
              doneBatches += pair.length;
              if (task.signal.aborted) break;
              for (const item of settled) {
                if (item.status !== 'fulfilled') continue;
                const syncRes = item.value;
                const list = Array.isArray(syncRes) ? syncRes : (syncRes?.conceptCards || syncRes?.cards || []);
                if (typeof normalizeConceptCardsMap === 'function') {
                  const normMap = normalizeConceptCardsMap(list);
                  for (const [k, card] of Object.entries(normMap)) {
                    collectedConceptCards[k] = card;
                    syncedNewWallCount++;
                    if (typeof aiConceptCardCache !== 'undefined' && aiConceptCardCache instanceof Map) {
                      aiConceptCardCache.set(k, card);
                    }
                  }
                }
              }
            }
            if (syncedNewWallCount > 0 && typeof saveAiConceptCards === 'function') {
              saveAiConceptCards();
            }
          } catch (syncErr) {
            if (!task.signal.aborted) {
              warning = '题目已全部提取完成；部分成就墙新知识点卡同步中断：' + syncErr.message;
            }
          }
        }
      }
    } else if (book) {
      material.aiDeckCategory = '';
      if (/^(?:\[|\{|\x60{3})/.test(text)) {
        try {
          const parsedObj = JSON.parse(text.replace(/^`{3}(?:json)?\s*/i,'').replace(/\s*`{3}$/,''));
          const cat = String(parsedObj?.deckCategory || parsedObj?.subjectKind || '').trim().toLowerCase();
          if (cat === 'stem' || cat === 'memorize') material.aiDeckCategory = cat;
          if (parsedObj?.conceptCards && typeof normalizeConceptCardsMap === 'function') {
            Object.assign(collectedConceptCards, normalizeConceptCardsMap(parsedObj.conceptCards));
          }
        } catch {}
        raw.push(...jsonQuestions(text));
      } else {
        throw new Error('为保证制卡质量，教材/笔记制卡不再使用粗糙的本地正则挖空：请点「✨ AI 整理制卡」直连个人 AI，或点「📋 复制教材/笔记制卡指令」发给任意外部 AI 生成 JSON 后粘回此处！');
      }
    }
    else if (/^(?:\[|\{|\x60{3})/.test(text)) {
      material.aiDeckCategory = '';
      try {
        const parsedObj = JSON.parse(text.replace(/^`{3}(?:json)?\s*/i,'').replace(/\s*`{3}$/,''));
        const cat = String(parsedObj?.deckCategory || parsedObj?.subjectKind || '').trim().toLowerCase();
        if (cat === 'stem' || cat === 'memorize') material.aiDeckCategory = cat;
        if (parsedObj?.conceptCards && typeof normalizeConceptCardsMap === 'function') {
          Object.assign(collectedConceptCards, normalizeConceptCardsMap(parsedObj.conceptCards));
        }
      } catch {}
      raw.push(...jsonQuestions(text));
    }
    else {
      material.aiDeckCategory = '';
      raw.push(...textQuestions(text,material.mode==='quiz'?matEl('materialType').value:'auto'));
    }
  } catch(e) {
    if (task.signal.aborted) return;
    warning=(raw.length?'仅保留已完成部分。':'')+(e instanceof SyntaxError?'请检查 JSON 格式或模型输出。':e.message);
    if (!raw.length) {status.textContent=warning;return;}
  } finally {if (material.task===task) {material.task=null;materialBusy(false);}}
  if (task.signal.aborted) return;
  clearMaterialPreview();
  material.conceptCards=collectedConceptCards;
  material.bookIndex=bookIndex;
  let duplicates=0;
  const seen=new Map();
  for (const source of raw) {
    if (!source || typeof source!=='object') continue;
    const rawOpts = source.options || source.选项;
    const hasOpts = Array.isArray(rawOpts) ? rawOpts.filter(Boolean).length >= 2 : (rawOpts && typeof rawOpts === 'object' && Object.keys(rawOpts).length >= 2);
    const item=normalQuestion(book && !hasOpts ? {...source,type:'card',options:[]} : source,material.rows.length);
    if(book && !hasOpts) {
      item.lessonType=bookIndex ? source.lessonType : 'AI 知识卡';
      if(bookIndex)item.refs=[source.ref];
    }
    const key=JSON.stringify([book?item.set:'',item.stem.replace(/\s/g,''),item.options,item.answer]);
    if (seen.has(key)) {
      const first=seen.get(key);
      if (item.explanation.length>first.explanation.length) first.explanation=item.explanation;
      if (!first.visualSpec && item.visualSpec) first.visualSpec=item.visualSpec;
      if (bookIndex) first.refs=[...new Set([...first.refs,...item.refs])];
      first.topics=topicNames([...first.topics,...item.topics]);
      duplicates++;
      continue;
    }
    seen.set(key,item);
    material.rows.push({item,selected:!invalidQuestion(item)});
  }
  const bad=material.rows.filter(x=>!x.selected).length;
  const untagged=material.rows.filter(x=>!x.item.topics.length).length;
  const withVisual=material.rows.filter(x=>x.item.visualSpec).length;
  const conceptCardCount=Object.keys(material.conceptCards || {}).length;
  const previewName = matEl('materialName')?.value.trim() || '';
  const detectedSeenXp = material.aiDeckCategory
    ? (material.aiDeckCategory === 'memorize')
    : (typeof deckAwardsSeenXp === 'function'
        ? deckAwardsSeenXp({ label: previewName, quiz: true }, { name: previewName, questions: material.rows.map(r => r.item) })
        : true);
  const seenSel = matEl('materialSeenXp');
  if (seenSel && (!seenSel.value || seenSel.value === 'auto') && material.aiDeckCategory) {
    pickMaterialDeckKind(material.aiDeckCategory, true);
  }
  const curKindVal = matEl('materialSeenXp')?.value || 'auto';
  const catNote = (curKindVal === 'memorize' || curKindVal === 'stem')
    ? ` · 学科属性：${curKindVal === 'memorize' ? '文科/背诵(遇见+2)' : '理工/实练(仅作答)'}`
    : ' · ⚠️ 请先在上方选择「理工」或「文科」再确认导入';
  const wallCardNote = conceptCardCount
    ? (syncedNewWallCount > 0 ? ` · 成就墙同步新增 ${conceptCardCount} 张精编概念卡` : ` · 含 ${conceptCardCount} 张成就墙精编概念卡`)
    : '';
  status.textContent=warning || (material.rows.length ?
    '识别 '+raw.length+' 条 · 去重 '+duplicates+' 条'+globalSynthNote+(withVisual?' · '+withVisual+' 条配交互示意图':'')+wallCardNote+catNote+(bad?' · '+bad+' 条需检查，已取消勾选':' · 请核对答案和知识点') :
    '没有找到可用内容。请检查题号、答案或教材文本，也可选择个人 AI 分析。');
  if (untagged) status.textContent+=' · '+untagged+' 条可补充知识点';
  renderMaterialPreview();
}

function updateMaterialCount() {
  const n=material.rows.filter(x=>x.selected && !invalidQuestion(x.item)).length;
  matEl('materialCount').textContent='已选 '+n+' / '+material.rows.length+' 项';
  matEl('materialSave').disabled=!n;
  textbookPreviewSummary();
}

function renderMaterialPreview() {
  const preview=matEl('materialPreview');
  preview.replaceChildren();
  for (const row of material.rows.slice(0,material.limit)) {
    const q=row.item;
    const block=document.createElement('div');
    block.className='preview-question';
    block.innerHTML=`<label class="material-check"><input type="checkbox" ${row.selected?'checked':''}>${q.qnum} · ${esc(q.lessonType || importTypes[q.kind])}${q.visualSpec ? ' · <span style="color:#1b6b63;font-weight:700">📊 交互图</span>' : ''}${q.refs ? " · "+sourceLocation(material.bookIndex.blocks[q.refs[0]],q.refs[0]):""}<small></small></label>
      <textarea aria-label="题干" rows="2">${esc(q.stem)}</textarea>
      <div>${Object.entries(q.options).map(([k,v])=>esc(k+'. '+v)).join('　')}</div>
      <label>答案<input value="${esc(q.answer)}"></label>
      <label>知识点<input value="${esc(q.topics.join('、'))}" placeholder="用顿号分隔，未识别的可自行补充"></label>
      <details><summary>解析</summary><textarea rows="2">${esc(q.explanation)}</textarea></details>`;
    const [check,stem,answer,topics,explanation]=block.querySelectorAll('input,textarea');
    function validate(refresh=true) {
      const error=invalidQuestion(q);
      block.querySelector('small').textContent=error;
      check.disabled=!!error;
      if (error) check.checked=false;
      row.selected=check.checked;
      if(refresh) updateMaterialCount();
    }
    block.oninput=()=>{
      q.stem=stem.value.trim();
      q.answer=answer.value.trim();
      if (['single','multi'].includes(q.qtype)) q.answer=[...new Set(q.answer.toUpperCase().replace(/[，、,\s]/g,''))].sort().join('');
      q.topics=topicNames(topics.value);
      q.explanation=explanation.value;
      validate();
    };
    validate(false);
    preview.append(block);
  }
  if (material.limit<material.rows.length) {
    const more=document.createElement('button');
    more.className='pill-btn';more.textContent='再看 20 项';
    more.onclick=()=>{material.limit+=20;renderMaterialPreview();};
    preview.append(more);
  }
  updateMaterialCount();
}

async function saveMaterialDeck() {
  if (material.mode === 'vocab') {
    const raw = matEl('materialText').value.trim();
    const res = typeof importVocabJsonText === 'function'
      ? importVocabJsonText(raw, matEl('materialName').value.trim())
      : { ok: false, error: '词表导入器未就绪' };
    if (!res.ok) {
      matEl('materialStatus').textContent = res.error;
      return;
    }
    matEl('materialText').value = '';
    matEl('materialName').value = '';
    clearLoadedMaterialFiles();
    clearMaterialPreview();
    closeMaterialImport();
    return;
  }
  const questions=material.rows.filter(x=>x.selected && !invalidQuestion(x.item)).map(({item},index)=>({
    ...item,id:'q'+(index+1),qnum:index+1
  }));
  if (!questions.length) return;
  const seenPick = requireConcreteDeckKindForSave();
  if (!seenPick) return;
  const isBook=material.mode==='book';
  const name=matEl('materialName').value.trim() || (isBook?'教材卡':'自定义题库')+(state.customDecks.length+1);
  const id='quiz_'+Date.now();
  const types=new Map(questions.map(q=>[q.qtype,({single:'单选 / 判断',multi:'多选 / 不定项'})[q.qtype] || importTypes[q.kind]]));
  const resolvedSeenXp = seenPick === 'memorize';
  const deck={id,name,type:'quiz',isBook,seenXp:resolvedSeenXp,questions,ico:isBook?'课':'题',color:isBook?'#147c71':'#3c639b',
    qtypes:[...types].map(([id,label])=>({id,label})),updated:getTodayDateStr()};
  if (material.conceptCards && Object.keys(material.conceptCards).length) {
    deck.conceptCards = { ...material.conceptCards };
    if (typeof aiConceptCardCache !== 'undefined' && aiConceptCardCache instanceof Map) {
      for (const [k, card] of Object.entries(material.conceptCards)) {
        aiConceptCardCache.set(k, card);
      }
      if (typeof saveAiConceptCards === 'function') saveAiConceptCards();
    }
  }
  if (isBook && material.bookIndex) deck.bookIndex=material.bookIndex;
  const duplicate=state.customDecks.find(d=>d.questions && d.name===name &&
    d.questions.length===questions.length && JSON.stringify(d.questions)===JSON.stringify(questions));
  if (duplicate) {matEl('materialStatus').textContent='同名题库已有相同内容，无需重复导入。';return;}
  if (isBook && material.bookIndex && typeof syncCfg !== "undefined" && ["lan","cloud"].includes(syncCfg.mode) &&
      !confirm('保存原文索引后，所有解析出的教材段落（含未选入的内容）会随题库同步。继续吗？')) return;
  initializeQuizDeck(deck);
  state.customDecks.push(deck);
  DATA_CACHE[id]=deck;
  if (typeof registerDeckConceptsToVault === 'function') registerDeckConceptsToVault(deck);
  if (typeof setPlanMembership === 'function') setPlanMembership(id, deck, true);
  const prog=state.quizProg[id];
  if (!prog.concepts || typeof prog.concepts !== 'object') prog.concepts={};
  if (!ANDROID_MODE && !SERVER_MODE) {
    try { localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); }
    catch {
      state.customDecks.pop();
      delete state.quizUI[id];
      delete state.quizProg[id];
      delete DATA_CACHE[id];
      matEl('materialStatus').textContent='浏览器存储空间不足，请分章节导入或使用桌面版。';
      return;
    }
  }
  saveState();
  buildBottomCarousel();
  closeMaterialImport();
  matEl('materialText').value='';
  matEl('materialName').value='';
  if (matEl('materialGoal')) matEl('materialGoal').value='';
  material.aiDeckCategory='';
  pickMaterialDeckKind('auto');
  clearLoadedMaterialFiles();
  clearPendingScans();
  clearMaterialPreview();
  await switchSubject(id,true,true);
  showKeyToast('已导入 '+questions.length+(isBook?' 张知识卡':' 道题'),'ok');
}

