// Local question import. Parsers all produce the same editable preview.
const importTypes = { single:'单选题', multi:'多选题', any:'不定项', judge:'判断题', fill:'填空题', short:'简答题', card:'知识卡' };
const markedText = /«([^»]+)»/g;
const removeMarks = text => String(text ?? '').replace(markedText, '$1').trim();

function importType(label) {
  const name = String(label || '');
  if (Object.prototype.hasOwnProperty.call(importTypes, name)) return name;
  if (/不定|任选/.test(name)) return 'any';
  if (/判断|是非/.test(name)) return 'judge';
  if (/填空/.test(name)) return 'fill';
  if (/简答|问答|解答|计算|论述/.test(name)) return 'short';
  if (/知识卡/.test(name)) return 'card';
  if (/多选|多项/.test(name)) return 'multi';
  if (/单选|单项/.test(name)) return 'single';
  return 'auto';
}

function normalizeVisualSpec(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  let type = String(raw.type || raw.类型 || '').trim().toLowerCase();
  if (type === 'surface3d' || type === 'solid3d') type = '3d';
  if (!['function', 'geometry', 'flow', 'concept', '3d'].includes(type)) return null;
  const base = {
    type,
    title: String(raw.title || raw.标题 || '').trim().slice(0, 48),
    caption: String(raw.caption || raw.说明 || '').trim().slice(0, 150),
  };
  if (type === '3d') {
    const objects = Array.isArray(raw.objects) ? raw.objects.slice(0, 12).filter(o => o && typeof o === 'object' && o.kind) : [];
    if (!objects.length) return null;
    base.objects = objects;
    if (Array.isArray(raw.domain) && raw.domain.length === 2 && Number.isFinite(Number(raw.domain[0])) && Number.isFinite(Number(raw.domain[1]))) {
      base.domain = [Number(raw.domain[0]), Number(raw.domain[1])];
    }
    if (raw.camera && typeof raw.camera === 'object') {
      base.camera = {
        yaw: Number.isFinite(Number(raw.camera.yaw)) ? Number(raw.camera.yaw) : 38,
        pitch: Number.isFinite(Number(raw.camera.pitch)) ? Number(raw.camera.pitch) : 24,
      };
    }
    if (raw.slider && typeof raw.slider === 'object' && Number.isFinite(Number(raw.slider.min)) && Number.isFinite(Number(raw.slider.max))) {
      base.slider = {
        label: String(raw.slider.label || '切面参数 s').trim().slice(0, 18),
        min: Number(raw.slider.min),
        max: Number(raw.slider.max),
        step: Number(raw.slider.step) || 0.1,
        initial: Number.isFinite(Number(raw.slider.initial)) ? Number(raw.slider.initial) : 0,
      };
    }
    return base;
  }
  if (type === 'function') {
    const curves = Array.isArray(raw.curves) ? raw.curves.slice(0, 3).map(c => ({
      expr: String(c?.expr || c?.formula || '').trim().slice(0, 80),
      label: String(c?.label || c?.expr || '').trim().slice(0, 24),
      color: c?.color ? String(c.color).slice(0, 12) : undefined,
      dashed: !!c?.dashed,
    })).filter(c => c.expr) : [];
    if (!curves.length) return null;
    base.curves = curves;
    if (Array.isArray(raw.domain) && raw.domain.length === 2 && Number.isFinite(Number(raw.domain[0])) && Number.isFinite(Number(raw.domain[1]))) {
      base.domain = [Number(raw.domain[0]), Number(raw.domain[1])];
    }
    if (Array.isArray(raw.points)) {
      base.points = raw.points.slice(0, 6).filter(p => Number.isFinite(Number(p?.x))).map(p => ({
        x: Number(p.x),
        y: Number.isFinite(Number(p.y)) ? Number(p.y) : undefined,
        label: String(p.label || '').trim().slice(0, 14),
      }));
    }
    if (Array.isArray(raw.shade) && raw.shade.length === 2 && Number.isFinite(Number(raw.shade[0])) && Number.isFinite(Number(raw.shade[1]))) {
      base.shade = [Number(raw.shade[0]), Number(raw.shade[1])];
    }
    return base;
  }
  if (type === 'geometry') {
    const items = Array.isArray(raw.items) ? raw.items.slice(0, 24).filter(it => it && typeof it === 'object' && it.kind) : [];
    if (!items.length) return null;
    base.items = items;
    if (Array.isArray(raw.steps)) base.steps = raw.steps.slice(0, 8).map(s => String(s || '').trim().slice(0, 24)).filter(Boolean);
    return base;
  }
  if (type === 'flow') {
    const nodes = Array.isArray(raw.nodes) ? raw.nodes.slice(0, 8).filter(n => n && (n.label || n.title)) : [];
    if (nodes.length < 2) return null;
    base.nodes = nodes;
    base.edges = Array.isArray(raw.edges) ? raw.edges.slice(0, 12).filter(e => e && e.from && e.to) : [];
    return base;
  }
  if (type === 'concept') {
    const items = Array.isArray(raw.items) ? raw.items.slice(0, 6).filter(it => it && (it.title || it.label)) : [];
    if (items.length < 2) return null;
    base.items = items;
    if (raw.layout) base.layout = String(raw.layout).toLowerCase();
    if (raw.hub) base.hub = String(raw.hub).slice(0, 12);
    return base;
  }
  return null;
}

function normalizeConceptCard(raw, fallbackTopic = '') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const topic = String(raw.topic || raw.知识点 || raw.name || fallbackTopic || '').trim().slice(0, 40);
  const title = String(raw.title || raw.标题 || topic || '').trim().slice(0, 48);
  const essence = String(raw.essence || raw.一句话讲透 || raw.summary || '').trim().slice(0, 220);
  if (!title || !essence) return null;
  const rawKind = String(raw.kind || raw.type || raw.类型 || '').trim().toLowerCase();
  const card = {
    topic: topic || title,
    kind: rawKind === 'dialectic' ? 'dialectic' : 'chain',
    tag: String(raw.tag || raw.标签 || (rawKind === 'dialectic' ? '辩证互推 · AI 精编' : '推导箭链 · AI 精编')).trim().slice(0, 24),
    title,
    essence,
  };
  if (raw.example || raw.例子) {
    card.exampleTitle = String(raw.exampleTitle || '📌 秒懂例子').trim().slice(0, 20);
    card.example = String(raw.example || raw.例子).trim().slice(0, 200);
  }
  if (raw.trap || raw.避坑) {
    card.trapTitle = String(raw.trapTitle || '⚠️ 考场高频坑').trim().slice(0, 20);
    card.trap = String(raw.trap || raw.避坑).trim().slice(0, 200);
  }
  if (raw.diagramGuide || raw.看图指引) {
    card.diagramGuide = String(raw.diagramGuide || raw.看图指引).trim().slice(0, 200);
  }
  if (raw.formula || raw.核心公式 || raw.考场抓手) {
    card.formula = String(raw.formula || raw.核心公式 || raw.考场抓手).trim().slice(0, 200);
  }
  if (rawKind === 'stem' || rawKind === 'guide') {
    card.kind = 'guide';
    return card;
  }
  if (card.kind === 'dialectic' && raw.left && raw.right) {
    card.left = {
      title: String(raw.left.title || raw.left.标题 || '概念A').trim().slice(0, 28),
      body: String(raw.left.body || raw.left.内容 || '').trim().slice(0, 140),
      foot: String(raw.left.foot || raw.left.定位 || '').trim().slice(0, 60),
    };
    card.right = {
      title: String(raw.right.title || raw.right.标题 || '概念B').trim().slice(0, 28),
      body: String(raw.right.body || raw.right.内容 || '').trim().slice(0, 140),
      foot: String(raw.right.foot || raw.right.定位 || '').trim().slice(0, 60),
    };
    const arrs = Array.isArray(raw.arrows) ? raw.arrows.slice(0, 3) : [];
    card.arrows = arrs.length
      ? arrs.map((a, idx) => ({
          text: String(typeof a === 'string' ? a : (a?.text || a?.label || '')).trim().slice(0, 22),
          cls: (typeof a === 'object' && a?.cls) || (idx % 2 === 0 ? 'fwd' : 'rev'),
        })).filter(a => a.text)
      : [{ text: '决定 / 推动 →', cls: 'fwd' }, { text: '← 反作用', cls: 'rev' }];
    return card;
  }
  const tones = ['blue', 'teal', 'amber'];
  const rawSteps = Array.isArray(raw.steps || raw.步骤) ? (raw.steps || raw.步骤).slice(0, 4) : [];
  if (rawSteps.length >= 2) {
    card.kind = 'chain';
    card.steps = rawSteps.map((s, idx) => ({
      idx: String(s?.idx || ['①', '②', '③', '④'][idx] || (idx + 1) + '.'),
      name: String(s?.name || s?.title || s?.环节 || '').trim().slice(0, 20),
      badge: String(s?.badge || s?.定位 || '').trim().slice(0, 14),
      body: String(s?.body || s?.内容 || s?.desc || '').trim().slice(0, 120),
      tone: tones[idx % tones.length],
    })).filter(s => s.name && s.body);
    if (card.steps.length >= 2) {
      if (raw.footer || raw.总结) card.footer = String(raw.footer || raw.总结).trim().slice(0, 160);
      return card;
    }
  }
  return null;
}

function normalizeConceptCardsMap(raw) {
  const out = {};
  if (!raw) return out;
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const c = normalizeConceptCard(item);
      if (c && c.topic) out[c.topic] = c;
    }
  } else if (typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      const c = normalizeConceptCard(v, k);
      if (c && c.topic) out[c.topic] = c;
    }
  }
  return out;
}

function normalQuestion(raw, index) {
  const type = importType(raw.type || raw.题型 || raw.qtype);
  let stem = String(raw.stem ?? raw.题干 ?? raw.问题 ?? '').trim();
  const source = raw.options || raw.选项 || {};
  const options = {};
  let marked = '';
  for (const [k, value] of Object.entries(source)) {
    const key = Array.isArray(source) ? String.fromCharCode(65 + Number(k)) : k.toUpperCase();
    if (!/^[A-Z]$/.test(key) || !String(value ?? '').trim()) continue;
    if (String(value).includes('«')) marked += key;
    options[key] = removeMarks(value).replace(new RegExp('^'+key+'[.．、:：]\\s*'),'');
  }
  const choice = Object.keys(options).length > 0;
  let answer = removeMarks(raw.answer ?? raw.答案 ?? raw.参考答案);
  let kind = type;
  const judgeMatch = stem.match(/[（(]\s*(正确|错误|对|错|是|否|[√×✓✗×YNTF])\s*[）)]\s*[.。]?\s*$/i);
  if (type === 'judge' || judgeMatch || (choice && /^(正确|对)$/.test(options.A) && /^(错误|错)$/.test(options.B)) ||
      (type === 'auto' && !choice && /^(正确|错误|错|对|√|×)$/.test(answer))) {
    kind = 'judge';
    if (judgeMatch) {
      if (!answer) answer = judgeMatch[1];
      stem = stem.slice(0,judgeMatch.index);
    }
    answer = answer || marked;
    if (/^(正确|对|是|√|✓|Y|T|A|true)$/i.test(answer)) answer = 'A';
    else if (/^(错误|错|否|×|✗|N|F|B|false)$/i.test(answer)) answer = 'B';
    else answer = '';
    options.A='正确'; options.B='错误';
  } else if (choice || ['single','multi','any'].includes(type)) {
    const embedded = stem.match(/[（(]\s*([A-Z](?:[\s,，、]*[A-Z])*)\s*[）)]/);
    const end = stem.match(/(?:[。.?？）)]|\s)([A-Z]{1,10})\s*$/);
    if (embedded && (!answer || embedded[1].replace(/[\s,，、]/g,'') === answer)) {
      answer ||= embedded[1];
      stem = stem.replace(embedded[0],'（ ）');
    } else if (end && (!answer || answer===end[1])) {
      answer ||= end[1];
      stem = stem.slice(0,-end[1].length).trim();
    }
    answer = [...new Set((answer || marked).toUpperCase().replace(/[\s,，、;；]/g,''))].sort().join('');
    kind = type==='any' ? 'any' : type==='multi' || answer.length>1 ? 'multi' : 'single';
  } else if (type === 'fill' || (type === 'auto' && (/[{｛][^}｝]+[}｝]|_{2,}|«.*»/.test(stem)))) {
    kind = 'fill';
    const blanks = [];
    const pattern = /[{｛]([^}｝]+)[}｝]|«([^»]+)»/g;
    stem = stem.replace(pattern, (_,a,b)=>{blanks.push((a||b).trim());return '____';});
    if (!answer && !blanks.length) {
      stem = stem.replace(/[（(]([^（）()]+)[）)]/g,(_,a)=>{blanks.push(a.trim());return '____';});
    }
    answer ||= blanks.join('；');
  } else {
    kind = type === 'card' ? 'card' : 'short';
  }
  const item = {
    stem:removeMarks(stem), options, answer, kind,
    qtype: kind==='judge' ? 'single' : kind==='any' ? 'multi' : kind,
    set: String(raw.set || raw.章节 || '导入试题'), qnum:index+1,
    hint: removeMarks(raw.hint ?? raw.提示 ?? raw.公式提示 ?? raw.解题提示),
    explanation:removeMarks(raw.explanation ?? raw.解析), topics:topicNames(raw.topics || raw.知识点)
  };
  const vSpec = normalizeVisualSpec(raw.visualSpec || raw.示意图);
  if (vSpec) item.visualSpec = vSpec;
  item.topics = questionTopics(item);
  return item;
}

function invalidQuestion(item) {
  if (!item.stem) return '缺少题干';
  if (!item.answer) return '缺少答案';
  if (['single','multi'].includes(item.qtype)) {
    if (Object.keys(item.options).length < 2) return '选项不足';
    if ([...item.answer].some(k=>!item.options[k])) return '答案与选项不符';
  }
  return '';
}

function textQuestions(source, type='auto') {
  const rows = [];
  let current, field, kind=type;
  function start(stem) {
    current={type:kind, stem, options:{}};
    field='stem';
    rows.push(current);
  }
  function append(text) {
    if (!current) start('');
    const obj = /^[A-Z]$/.test(field) ? current.options : current;
    obj[field] = ((obj[field] || '') + '\n' + text).trim();
  }
  const lines = source.replace(/\r/g,'').replace(/【(正确答案|答案|解析|知识点)】\s*[:：]?/g,'$1：').split('\n');
  if (type === 'short' && !/(?:答案|解析)\s*[:：]/.test(source)) {
    const blocks=source.trim().split(/\n\s*\n/);
    for(let i=0;i<blocks.length;i+=2) rows.push({type,stem:blocks[i].replace(/^\d+[.、．]\s*/,''),answer:blocks[i+1]});
    return rows;
  }
  for (let line of lines.map(x=>x.trim()).filter(Boolean)) {
    const heading = line.match(/^(?:[一二三四五六七八九十\d]+[、.．]\s*)?((?:单项?|多项?|不定项|任选)?选择题|[单多]选题|任选题|判断题|填空题|简答题|问答题|解答题)(?:[（(].*)?$/);
    if (heading) { kind=importType(heading[1]); current=null; continue; }
    const numbered=line.match(/^(?:第\s*)?\d+\s*(?:[.．、](?!\d)|题[：:]?)\s*/);
    if (numbered) { start(''); line=line.slice(numbered[0].length); }
    const key=line.match(/^(?:参考|正确|我的)?(答案|解析|知识点|题解)\s*[:：]\s*(.*)$/);
    if (key && current) {
      field = key[1]==='答案' ? 'answer' : key[1]==='知识点' ? 'topics' : 'explanation';
      append(key[2]);continue;
    }
    if (!numbered && !current) start('');
    if (!numbered && current.stem && (field==='explanation' || field==='answer') && /[（(][A-Z, ，]*[）)]/.test(line)) start('');
    if (!numbered && (kind==='judge'||kind==='fill') && current.stem && !/^[A-Z][.．、]/.test(line)) start('');
    const tail=line.match(/\s*(?:正确|参考)?答案\s*[:：]\s*(.+)$/);
    if (tail) line=line.slice(0,tail.index);
    const parts=line.split(/(?=«?[A-Z][.．、:：](?!\d))/g);
    for (const part of parts) {
      const option=part.match(/^(«?)([A-Z])[.．、:：]\s*(.*)/);
      if (option && current && !['explanation','topics'].includes(field)) {
        field=option[2];append(option[1]+option[3]);
      } else if (part.trim()) {
        if (!numbered && (field==='answer' || (current.options?.B && /^[A-Z]$/.test(field)))) start('');
        append(part);
      }
    }
    if (tail) { current.answer=tail[1];field='answer'; }
  }
  return rows;
}

function jsonQuestions(text) {
  const obj=JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));
  const list=Array.isArray(obj) ? obj : (obj.questions || obj.题目 || [obj]);
  if (!Array.isArray(list)) throw new Error('需要 JSON 题目数组');
  return list;
}

const loadedReaders = new Map();
function loadReader(name) {
  if (!loadedReaders.has(name)) loadedReaders.set(name, new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='vendor/import/'+name+'.min.js';
    script.onload=resolve;
    script.onerror=()=>{loadedReaders.delete(name);reject(new Error('无法加载离线文档组件'));};
    document.head.append(script);
  }));
  return loadedReaders.get(name);
}

async function wordMaterial(buffer, mark) {
  await loadReader('jszip');
  const zip = await JSZip.loadAsync(buffer);
  const file = zip.file('word/document.xml');
  if (!file) throw new Error('需要未加密的 .docx 文档');
  const xml = new DOMParser().parseFromString(await file.async('string'),'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('Word 文档内容损坏');
  const lines=[];
  for (const p of xml.getElementsByTagNameNS('*','p')) {
    let s='';
    const style=p.getElementsByTagNameNS('*','pStyle')[0]?.getAttribute('w:val') || '';
    for (const r of p.getElementsByTagNameNS('*','r')) {
      const val=tag=>r.getElementsByTagNameNS('*',tag)[0]?.getAttribute('w:val');
      const text=[...r.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('');
      const red=/^(?:ff0000|c00000)$/i.test(val('color') || '');
      const under=val('u') && val('u')!=='none';
      s+=mark && (red || under) && text.trim() ? '«'+text+'»' : text;
    }
    if (s.trim()) lines.push((!mark && /^heading|^标题/i.test(style) ? '# ' : '')+s.replace(/»\s*«/g,'').trim());
  }
  return lines.join('\n');
}

async function excelMaterial(buffer) {
  await loadReader('xlsx.full');
  const book=XLSX.read(buffer,{type:'array'});
  const rows=[];
  for (const name of book.SheetNames) {
    const sheet=XLSX.utils.sheet_to_json(book.Sheets[name],{header:1,raw:false,defval:''});
    for (const [stem,answer,explanation,...choices] of sheet) {
      if (!String(stem||'').trim() || /^(?:题干|题目|题目内容)$/.test(String(stem).trim())) continue;
      rows.push({stem,answer,explanation,options:choices, set:name, type:importType(name)});
    }
  }
  return rows;
}

class LocalPdfMaps {
  async fetch({kind,filename}) {
    if (kind !== 'cMapUrl') throw new Error('仅支持本地字形映射');
    await loadReader('cn-cmaps');
    if (!Object.hasOwn(chinesePdfMaps, filename)) throw new Error('缺少字符映射');
    return Uint8Array.from(atob(chinesePdfMaps[filename]), ch=>ch.charCodeAt(0));
  }
}

// Polyfill ReadableStream async iteration & ES2024 helpers for Android/HarmonyOS WebView (< Chromium 124)
function ensurePdfRuntimePolyfills() {
  if (typeof ReadableStream !== 'undefined' && typeof Symbol !== 'undefined' && Symbol.asyncIterator) {
    if (typeof ReadableStream.prototype[Symbol.asyncIterator] !== 'function') {
      const streamAsyncIter = async function* () {
        const reader = this.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) return;
            yield value;
          }
        } finally {
          try { reader.releaseLock(); } catch {}
        }
      };
      ReadableStream.prototype[Symbol.asyncIterator] = streamAsyncIter;
      if (typeof ReadableStream.prototype.values !== 'function') {
        ReadableStream.prototype.values = streamAsyncIter;
      }
    }
  }
  if (typeof Promise !== 'undefined' && typeof Promise.withResolvers !== 'function') {
    Promise.withResolvers = function () {
      let resolve, reject;
      const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
      return { promise, resolve, reject };
    };
  }
  if (typeof Object.hasOwn !== 'function') {
    Object.hasOwn = (obj, prop) => Object.prototype.hasOwnProperty.call(obj, prop);
  }
}
ensurePdfRuntimePolyfills();

async function loadPdfJsLib() {
  ensurePdfRuntimePolyfills();
  const pdf = await import('./vendor/import/pdf.min.js');
  pdf.GlobalWorkerOptions.workerSrc = new URL('vendor/import/pdf.worker.min.js', document.baseURI).href;
  return pdf;
}

async function pdfMaterial(buffer, report, signal) {
  const pdf = await loadPdfJsLib();
  const task = pdf.getDocument({ data: new Uint8Array(buffer.slice(0)), isEvalSupported: false, useSystemFonts: true, BinaryDataFactory: LocalPdfMaps, useWorkerFetch: false });
  try {
    const doc = await task.promise, pages = [], emptyPages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      if (signal?.aborted) return { text: '', pageCount: doc.numPages, emptyPages: [] };
      report('读取 PDF · ' + i + ' / ' + doc.numPages + ' 页');
      const page = await doc.getPage(i), text = await page.getTextContent();
      const raw = text.items.map(x => (x.str || '') + (x.hasEOL ? '\n' : '')).join('');
      const compactLen = raw.replace(/\s+/g, '').length;
      if (compactLen < 12) emptyPages.push(i);
      pages.push(raw);
      page.cleanup();
    }
    const text = pages.map((t, i) => t.trim() ? '〔PDF 第 ' + (i + 1) + ' 页〕\n' + t : '').filter(Boolean).join('\n');
    return { text, pageCount: doc.numPages, emptyPages };
  } finally { await task.destroy(); }
}

async function renderPdfPageToJpeg(buffer, pageNum, maxDim = 1500) {
  const pdf = await loadPdfJsLib();
  const task = pdf.getDocument({ data: new Uint8Array(buffer.slice(0)), isEvalSupported: false, useSystemFonts: true, BinaryDataFactory: LocalPdfMaps, useWorkerFetch: false });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(pageNum);
    const baseVp = page.getViewport({ scale: 1 });
    const scale = Math.min(2.0, Math.max(1.0, maxDim / Math.max(baseVp.width, baseVp.height, 1)));
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width));
    canvas.height = Math.max(1, Math.round(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    page.cleanup();
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    canvas.width = 1; canvas.height = 1;
    return dataUrl;
  } finally { await task.destroy(); }
}

async function imageFileToJpeg(file, maxDim = 1500) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法读取图片：' + file.name));
      el.src = url;
    });
    const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * ratio));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * ratio));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    canvas.width = 1; canvas.height = 1;
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Keep provenance at paragraph granularity. Do not silently count failed
// extraction, omitted cards, or repeated clozes as extra text coverage.
function analyzeTextbook(source) {
  const rows=[],blocks=[],emptyPages=[],pages=new Set();
  let chapter='',section='教材摘记',page=0,group=null;
  const emit=(kind,stem,answer,ref,topics=[],explanation='')=>{
    const block=blocks[ref];
    if(!answer.trim()||!stem.trim())return;
    rows.push({type:'card',set:block.section,lessonType:kind,ref,stem,answer,topics:topicNames(topics),explanation});
  };
  function addBlock(text) {
    return blocks.push({section,page,text})-1;
  }
  function finishGroup() {
    if(!group)return;
    const text=group.lines.join('\n'),ref=addBlock(text);
    blocks[ref].page=group.page;
    const match=text.match(/(?:^|\n|[。？?；]\s*|\s+)(?:解答|解析|解|答案|证明|证)\s*[:：]\s*/);
    const stem=match ? text.slice(0,match.index).trim() : text;
    const answer=match ? text.slice(match.index+match[0].length).trim() : '';
    const topics=matchTopics(text);
    if(group.type==='定理') {
      const title=stem.match(/[【「《]([^】」》]+)[】」》]/)?.[1] || topics[0] || section;
      emit('定理','回忆「'+title+'」的条件与结论',stem,ref,[title,...topics]);
      if(answer)emit('证明','试证以下命题\n'+stem,answer,ref,topics);
    } else if(answer) emit(group.type,stem,answer,ref,topics);
    else blocks[ref].issue='未匹配到解答';
    group=null;
  }
  function ordinary(line) {
    const ref=addBlock(line);
    if (line.length>3000) {blocks[ref].issue='段落过长，请检查换行';return;}
    const parts=line.split(/(?<=[。！？；])\s*/);
    for(const part of parts) {
      const text=part.trim();
      if(!text||text.length>750)continue;
      const clean=text.replace(/^(?:定义|概念)\s*[\d.]*\s*[：:、]?\s*/,'');
      const topics=matchTopics(text);
      const formula=clean.replace(/^(?:公式|关系式|函数|例式)\s*[：:]\s*/,'').replace(/[。；]$/,'').trim();
      const eq=formula.match(/^(?:([^：:\n]{1,20})[：:]\s*)?(.{1,100}?)\s*[=＝]\s*(.{1,180})$/);
      if(eq && !/[\u4e00-\u9fff]/.test(eq[2]+eq[3]) && !/[<>≠]$/.test(eq[2])) {
        const lhs=eq[2].replace(/^\$+|^\\\[/,'').trim();
        const rhs=eq[3].replace(/\$+$|\\\]$/,'').trim();
        if(!lhs||!rhs)continue;
        const subject=eq[1] || topics[0] || (section==='教材摘记'?'公式':section);
        const wrap=x=>'$'+x+'$';
        emit('公式填空','补全公式'+(eq[1]?'「'+eq[1]+'」':'')+'\n'+wrap(lhs+' = \\boxed{\\quad ? \\quad}'),
             wrap(lhs+' = '+rhs),ref,[...topics,subject]);
        continue;
      }
      const def=clean.match(/^(.{2,36}?)(?:是指|指的是|定义为|是|包括|分为|指|[：:]| means | is )(.{2,})/i);
      if(def) {
        const key=def[1].trim();
        emit('概念','如何理解「'+key+'」？',text,ref,[key,...topics].slice(0,5));
        continue;
      }
      const key=topics.find(t=>text.includes(t)) || text.match(/[「《“]([^」》”]{2,25})[」》”]/)?.[1];
      if(key && text.length>key.length+2) {
        emit('语义挖空','补全原文\n'+text.split(key).join('____'),text,ref,[key,...topics]);
      } else if(section!=='教材摘记' && text.length>=16 && !/[\\$]/.test(text)) {
        emit('原文回忆','请补全后半句\n'+text.slice(0,Math.min(14,Math.floor(text.length/2)))+'……',text,ref,[section]);
      }
    }
  }
  const lines=source.replace(/\r/g,'').replace(/\$\$([\s\S]*?)\$\$/g,(_,inside)=>'$$'+inside.replace(/\n/g,' ').trim()+'$$').split('\n');
  for (let i=0;i<lines.length;i++) {
    const line=lines[i].trim();
    if(!line) continue;
    const marker=line.match(/^〔PDF 第 (\d+) 页〕$/);
    if(marker) {
      page=Number(marker[1]);pages.add(page);
      let next=i+1;
      while(next<lines.length&&!lines[next].trim())next++;
      if(next===lines.length || /^〔PDF 第 \d+ 页〕$/.test(lines[next].trim()))emptyPages.push(page);
      continue;
    }
    const heading=line.match(/^(#{1,6}\s+|第[一二三四五六七八九十百零〇\d]+[章节篇]|[0-9]+(?:\.[0-9]+)+\s+)/);
    if(heading && line.length<96) {
      finishGroup();
      const title=line.replace(/^#+\s*/,'');
      const nested=/^##|^第.+节|^\d+\.\d+/.test(line);
      if(!nested)chapter=title;
      section=nested && chapter && chapter!==title ? chapter+' / '+title:title;
      continue;
    }
    const start=line.match(/^(?:【\s*)?(例题|例|习题|练习|定理|推论|性质)(?=[\s\d一二三四五六七八九十【】（(:：.、]|$)/);
    if(start) {
      finishGroup();
      group={type:/定理|推论|性质/.test(start[1])?'定理':/^例/.test(start[1])?'例题':'习题',page,lines:[line]};
    } else if(group && !/^(?:定义|概念|公式|小结|注)[：:\s\d]/.test(line)
        && (/(?:^|\s)(?:解|解答|解析|答案|证明|证)[:：]/.test(line) || lines[i-1]?.trim() || group.lines.length===1)) {
      group.lines.push(line);
    } else {
      finishGroup();ordinary(line);
    }
  }
  finishGroup();
  return {rows,index:{blocks,emptyPages,pageCount:pages.size}};
}

function textbookCards(source) {
  return analyzeTextbook(source).rows;
}

