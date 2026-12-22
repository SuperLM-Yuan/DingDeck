// Draft material and model credentials live outside saved and synchronized state.
const material = { mode:'text', rows:[], limit:20, task:null, pendingScans:[] };
const matEl = id => document.getElementById(id);

function initializeQuizDeck(deck) {
  if (!deck || !deck.questions) return;
  const types = Object.fromEntries(deck.qtypes.map(t=>[t.id,true]));
  if (!state.quizUI[deck.id]) state.quizUI[deck.id] = {day:'d1', view:'plan', types, setFilter:'all'};
  if (!state.quizProg[deck.id]) state.quizProg[deck.id] = {done:{},wrong:{},srs:{}};
}

function openMaterialImport() {
  flushPendingVocabCommit();
  matEl('materialModal').classList.add('open');
  materialMode(material.mode);
}

function closeMaterialImport() {
  stopMaterialWork();
  matEl('materialModal').classList.remove('open');
}

function clearMaterialPreview() {
  material.rows=[];
  material.bookIndex=null;
  matEl('bookSummary').replaceChildren();
  material.limit=20;
  matEl('materialSave').disabled=true;
  matEl('materialCount').textContent='预览后可修改答案和知识点';
  matEl('materialPreview').replaceChildren();
  matEl('materialStatus').textContent='';
}

function materialMode(mode) {
  stopMaterialWork();
  if (material.mode!==mode) {
    material.mode=mode;
    matEl('materialText').value='';
    matEl('materialType').value='auto';
    matEl('materialName').value='';
    clearPendingScans();
    clearMaterialPreview();
  }
  document.querySelectorAll('.material-tabs button').forEach(el=>el.classList.toggle('active',el.dataset.mode===mode));
  matEl('materialType').hidden=mode!=='text';
  matEl('materialName').placeholder=mode==='book' ? '教材名称，如 高等数学' : '题库名称，如 高数期末';
  matEl('materialFile').accept={text:'.txt,.jpg,.jpeg,.png,.webp', office:'.docx,.xlsx,.xls',json:'.json,.txt,.docx',book:'.pdf,.docx,.txt,.md,.jpg,.jpeg,.png,.webp'}[mode];
  matEl('parseLocal').textContent=mode==='book'?'提取知识卡':'本地预览';
  materialHelp(false);
}

function materialHelp(reset=true) {
  const help={
    auto:'混合题型请写题型标题和题号。支持「答案：」「解析：」「知识点：」，每题一组。可多选文件。',
    single:'每题以题号开头，选项以 A. B. 开头。答案可写在括号内或单列，如答案：AC。',
    any:'可以勾选一个或多个选项，答案写在题干括号内或题后。',
    judge:'每行一题，在题尾写（正确）或（错误），也可另起一行写答案。',
    fill:'每行一题，用 {答案} 标出一个或多个空，也可以用下划线和单列答案。',
    short:'题目、答案与下一题之间隔一个空行，或使用题号和「答案：」分隔。',
    office:'支持多选 Word（.docx）或 Excel（.xls/.xlsx）。Word 支持红字与下划线答案；Excel 按题干、答案、解析、选项 A、B…排列。',
    json:'可直接粘贴 JSON 数组，支持题型、题干、选项、答案、解析和知识点。也可用个人 AI 整理原题。',
    book:'支持多选文字版 / 扫描版 PDF、DOCX、TXT、Markdown 或教材拍照图片。文字版直接离线制卡；扫描件 PDF / 拍照图内置视觉 OCR 识别文字与公式！'
  };
  if (reset && !material.task) clearMaterialPreview();
  matEl('materialHelp').textContent=help[material.mode==='text'?matEl('materialType').value:material.mode];
}

function insertMaterialSample() {
  const examples={
    judge:'函数在一点可导，则在该点连续。（正确）',
    fill:'函数 f(x)=x² 的导数是 {2x}。',
    short:'1. 什么是极限？\n\n当自变量趋向某值时，函数值无限接近的确定值。',
    book:'# 第一章　导数与变化率\n导数是函数在某一点的瞬时变化率。\n切线的斜率描述曲线在该点的局部变化。\n公式：f(x) = x²\n例 1 求函数 f(x) = x² 在 x = 1 处的导数。\n解：差商为 [(1+h)²−1]/h = 2+h，令 h 趋于 0，得 2。\n# 第二章　可导性\n定理 1 【可导与连续】函数在一点可导，则在该点连续。\n证明：增量等于差商乘以 h。差商趋于有限值，h 趋于 0，因此增量趋于 0。\n例 2 绝对值函数在原点可导吗？\n解：左导数为 −1，右导数为 1，所以不可导。',
    json:'[{"题型":"单选题","题干":"x² 的导数是？","选项":["2x","x"],"答案":"A","解析":"用幂函数求导公式。","知识点":["导数"]}]'
  };
  if (material.task) return;
  const text=matEl('materialText');
  if (text.value.trim() && !confirm('用示例替换当前输入？')) return;
  text.value=examples[material.mode==='text'?matEl('materialType').value:material.mode] ||
    '1. 当 x 趋于 0 时，sin(x)/x 的极限是多少？\nA. 0  B. 1  C. 2  D. 不存在\n答案：B\n解析：可用等价无穷小，也可用洛必达法则。\n知识点：极限、等价无穷小、洛必达法则';
  clearMaterialPreview();
}

function materialBusy(on) {
  for (const id of ['parseLocal','parseAI','materialFile','materialText','materialType','runScanOcrBtn']) {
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
        res = await personalModel(ocrPrompt, { file: it.name, page: it.pageNum }, config, task.signal, jpeg);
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
    await previewMaterial(false);
  }
}

async function readMaterial(input) {
  const files = Array.from(input.files || []);
  if (!files.length) return;
  input.value = '';
  clearMaterialPreview();
  clearPendingScans();
  matEl('materialText').value = '';
  // Sort naturally so 第一章.pdf, 第二章.pdf, 第三章.pdf merge in chapter order
  files.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));

  const task = material.task = new AbortController();
  const status = matEl('materialStatus');
  const report = t => { if (!task.signal.aborted) status.textContent = t; };
  const book = material.mode === 'book';
  materialBusy(true);
  const extractedParts = [];
  const excelRows = [];
  const newScans = [];
  const imgExts = new Set(['jpg', 'jpeg', 'png', 'webp', 'bmp']);

  try {
    for (let idx = 0; idx < files.length; idx++) {
      if (task.signal.aborted) return;
      const file = files[idx];
      const prefix = files.length > 1 ? `[${idx + 1}/${files.length}] ${file.name} · ` : '';
      report(prefix + '正在本地读取…');
      if (file.size > 100 * 1024 * 1024) throw new Error(`${file.name} 超过 100 MB，请按章节拆分`);
      const ext = (file.name.split('.').pop() || '').toLowerCase();

      if (imgExts.has(ext)) {
        newScans.push({ kind: 'image', name: file.name, file, pages: [1], totalPages: 1 });
        continue;
      }

      const bytes = await file.arrayBuffer();
      if (task.signal.aborted) return;

      if (ext === 'docx') {
        const text = await wordMaterial(bytes, !book);
        if (text.trim()) extractedParts.push((files.length > 1 ? `# ${file.name.replace(/\.[^.]+$/, '')}\n` : '') + text);
      } else if (ext === 'xls' || ext === 'xlsx') {
        const rows = await excelMaterial(bytes);
        excelRows.push(...rows);
      } else if (ext === 'pdf') {
        const res = await pdfMaterial(bytes, msg => report(prefix + msg), task.signal);
        if (task.signal.aborted) return;
        if (res.text && res.text.trim()) {
          extractedParts.push((files.length > 1 ? `# ${file.name.replace(/\.[^.]+$/, '')}\n` : '') + res.text);
        }
        if (res.emptyPages && res.emptyPages.length) {
          newScans.push({ kind: 'pdf', name: file.name, buffer: bytes, pages: res.emptyPages, totalPages: res.pageCount });
        }
      } else if (['txt', 'md', 'json'].includes(ext)) {
        let text;
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
        catch { text = new TextDecoder('gb18030').decode(bytes); }
        if (text.trim()) extractedParts.push((files.length > 1 ? `# ${file.name.replace(/\.[^.]+$/, '')}\n` : '') + text);
      } else {
        throw new Error(`不支持的文件格式：${file.name}（请使用 PDF、DOCX、Excel、TXT/MD 或拍照图片）`);
      }
    }
    if (task.signal.aborted) return;
    if (excelRows.length) extractedParts.push(JSON.stringify(excelRows, null, 2));

    const firstBase = files[0].name.replace(/\.[^.]+$/, '');
    const deckTitle = files.length > 1 ? `${firstBase.replace(/[（(]\d+[）)]$/,'').slice(0, 22)} 等${files.length}份` : firstBase.slice(0, 32);
    if (!matEl('materialName').value.trim()) matEl('materialName').value = deckTitle;

    const mergedText = extractedParts.join('\n\n');
    matEl('materialText').value = mergedText;
    material.pendingScans = newScans;
    renderScanOcrBox();

    const scanTotal = flattenPendingScanItems().length;
    if (mergedText && scanTotal) {
      report(`已从 ${files.length} 个文件提取 ${mergedText.length} 字，另检测到 ${scanTotal} 页扫描件（可在上方一键视觉 OCR 识别）。`);
    } else if (mergedText) {
      report(`已合并读取 ${files.length} 个文件，共 ${mergedText.length} 个字符。`);
    } else if (scanTotal) {
      report(`检测到 ${scanTotal} 页拍照扫描件（无嵌入文字层）。点击上方「📷 AI 视觉识别扫描页」即可直接识别文字与公式！`);
    } else {
      report('所选文件内容为空，请检查后重试。');
    }
  } catch (e) {
    report('读取失败 · ' + e.message);
    return;
  } finally {
    if (material.task === task) { material.task = null; materialBusy(false); }
  }
  if (matEl('materialText').value.trim()) {
    await previewMaterial(false);
  }
}

function materialChunks(text) {
  const chunks=[];
  while (text.length>6000) {
    const end=Math.max(text.lastIndexOf('\n',6000),text.lastIndexOf('。',6000));
    const cut=end>3000 ? end+1 : 6000;
    chunks.push(text.slice(0,cut));
    text=text.slice(cut);
  }
  if (text.trim()) chunks.push(text);
  return chunks;
}

async function previewMaterial(ai) {
  const text=matEl('materialText').value.trim(), book=material.mode==='book';
  const status=matEl('materialStatus');
  if (!text) {status.textContent='请先输入资料或选择文件';return;}
  const raw=[];
  const task=material.task=new AbortController();
  materialBusy(true);
  let warning='', bookIndex=null;
  try {
    if (ai) {
      const config=await requireAI(), chunks=materialChunks(text);
      if (task.signal.aborted) return;
      confirmModel(config,'约 '+text.length+' 字的资料，分 '+chunks.length+' 次请求');
      const prompt=(book?'依据原文生成可独立作答的简答知识卡，不要编造。':'提取原题，保留答案与解析，判断解题涉及的知识点。')+
        '每项含题型、题干、选项（字符串数组）、答案、解析、知识点（短名称数组）。选择题答案用字母。'+
        (config.deepseek ? '返回 JSON 对象，格式为 {"questions":[{"题型":"简答题","题干":"…","答案":"…","解析":"…","知识点":["…"]}]}。' : '返回 JSON 题目数组。');
      for (let i=0;i<chunks.length;i++) {
        status.textContent='正在分析第 '+(i+1)+' / '+chunks.length+' 段';
        const rows=await personalModel(prompt,chunks[i],config,task.signal);
        if (task.signal.aborted) return;
        const values=Array.isArray(rows)?rows:rows?.questions;
        if (!Array.isArray(values)) throw new Error('模型未返回题目数组');
        raw.push(...values);
      }
    } else if (book) {
      const parsed=analyzeTextbook(text);
      bookIndex=parsed.index;
      for(const card of parsed.rows)raw.push(card);
    }
    else if (/^(?:\[|\{|\x60{3})/.test(text)) raw.push(...jsonQuestions(text));
    else raw.push(...textQuestions(text,material.mode==='text'?matEl('materialType').value:'auto'));
  } catch(e) {
    if (task.signal.aborted) return;
    warning=(raw.length?'仅保留已完成部分。':'')+(e instanceof SyntaxError?'请检查 JSON 格式或模型输出。':e.message);
    if (!raw.length) {status.textContent=warning;return;}
  } finally {if (material.task===task) {material.task=null;materialBusy(false);}}
  if (task.signal.aborted) return;
  clearMaterialPreview();
  material.bookIndex=bookIndex;
  let duplicates=0;
  const seen=new Map();
  for (const source of raw) {
    if (!source || typeof source!=='object') continue;
    const item=normalQuestion(book ? {...source,type:'card',options:[]} : source,material.rows.length);
    if(book) {
      item.lessonType=bookIndex ? source.lessonType : 'AI 知识卡';
      if(bookIndex)item.refs=[source.ref];
    }
    const key=JSON.stringify([book?item.set:'',item.stem.replace(/\s/g,''),item.options,item.answer]);
    if (seen.has(key)) {
      const first=seen.get(key);
      if (item.explanation.length>first.explanation.length) first.explanation=item.explanation;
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
  status.textContent=warning || (material.rows.length ?
    '识别 '+raw.length+' 条 · 去重 '+duplicates+' 条'+(bad?' · '+bad+' 条需检查，已取消勾选':' · 请核对答案和知识点') :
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
    block.innerHTML=`<label class="material-check"><input type="checkbox" ${row.selected?'checked':''}>${q.qnum} · ${esc(q.lessonType || importTypes[q.kind])}${q.refs ? " · "+sourceLocation(material.bookIndex.blocks[q.refs[0]],q.refs[0]):""}<small></small></label>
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
  const questions=material.rows.filter(x=>x.selected && !invalidQuestion(x.item)).map(({item},index)=>({
    ...item,id:'q'+(index+1),qnum:index+1
  }));
  if (!questions.length) return;
  const isBook=material.mode==='book';
  const name=matEl('materialName').value.trim() || (isBook?'教材卡':'自定义题库')+(state.customDecks.length+1);
  const id='quiz_'+Date.now();
  const types=new Map(questions.map(q=>[q.qtype,({single:'单选 / 判断',multi:'多选 / 不定项'})[q.qtype] || importTypes[q.kind]]));
  const deck={id,name,type:'quiz',isBook,questions,ico:isBook?'课':'题',color:isBook?'#147c71':'#3c639b',
    qtypes:[...types].map(([id,label])=>({id,label})),updated:getTodayDateStr()};
  if (isBook && material.bookIndex) deck.bookIndex=material.bookIndex;
  const duplicate=state.customDecks.find(d=>d.questions && d.name===name &&
    d.questions.length===questions.length && JSON.stringify(d.questions)===JSON.stringify(questions));
  if (duplicate) {matEl('materialStatus').textContent='同名题库已有相同内容，无需重复导入。';return;}
  if (isBook && material.bookIndex && typeof syncCfg !== "undefined" && ["lan","cloud"].includes(syncCfg.mode) &&
      !confirm('保存原文索引后，所有解析出的教材段落（含未选入的内容）会随题库同步。继续吗？')) return;
  initializeQuizDeck(deck);
  state.customDecks.push(deck);
  DATA_CACHE[id]=deck;
  if (typeof setPlanMembership === 'function') setPlanMembership(id, deck, true);
  const prog=state.quizProg[id], date=getTodayDateStr();
  prog.concepts={};
  for (const q of questions) {
    prog.concepts[date+'/'+q.id]={uid:q.id,date,topics:q.topics,used:[],updatedAt:Date.now()};
  }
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
  clearPendingScans();
  clearMaterialPreview();
  await switchSubject(id,true,true);
  showKeyToast('已导入 '+questions.length+(isBook?' 张知识卡':' 道题'),'ok');
}

