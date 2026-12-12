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
    explanation:removeMarks(raw.explanation ?? raw.解析), topics:topicNames(raw.topics || raw.知识点)
  };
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

async function pdfMaterial(buffer, report, signal) {
  const pdf=await import('./vendor/import/pdf.min.js');
  pdf.GlobalWorkerOptions.workerSrc = new URL('vendor/import/pdf.worker.min.js',document.baseURI).href;
  const task=pdf.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,useSystemFonts:true, BinaryDataFactory:LocalPdfMaps, useWorkerFetch:false});
  try {
    const doc=await task.promise, pages=[];
    for (let i=1;i<=doc.numPages;i++) {
      if (signal?.aborted) return '';
      report('读取教材 · '+i+' / '+doc.numPages+' 页');
      const page=await doc.getPage(i), text=await page.getTextContent();
      pages.push(text.items.map(x=>(x.str || '')+(x.hasEOL?'\n':'')).join(''));
      page.cleanup();
    }
    if (!pages.join('').trim()) throw new Error('未提取到文字，扫描件请先做 OCR');
    return pages.join('\n');
  } finally { await task.destroy(); }
}

// Extract grounded recall prompts from definitions and explicit rules.
// Keep the original passage as the answer instead of inventing missing facts.
function textbookCards(source) {
  let section='教材摘记';
  const rows=[];
  const lines=source.replace(/\r/g,'').split('\n').map(x=>x.trim()).filter(Boolean);
  let paragraph='';
  function flush() {
    for (const sentence of paragraph.split(/(?<=[。！？；])\s*/)) {
      const text=sentence.replace(/^[\d.、\s]+/,'').trim();
      if (text.length<5 || text.length>500) continue;
      const def=text.match(/^(.{2,36}?)(?:是指|指的是|定义为|是|指|包括|分为|[：:]| means | is )(.{2,})/i);
      const points=matchTopics(text);
      const key=def?.[1] || points[0] || (section!=='教材摘记' ? section : '');
      if (!key) continue;
      const stem=def ? '如何理解「'+key+'」？' : '补全原文：'+text.replace(key,'____');
      if (!def && !text.includes(key)) {
        if (text.length < 14) continue;
        rows.push({type:'card',set:section,stem:'「'+section+'」中，'+text.slice(0,8)+'……后面是什么？',answer:text,topics:[key]});
      } else rows.push({type:'card',set:section,stem,answer:text,topics:topicNames([key,...points]).slice(0,5)});
    }
    paragraph='';
  }
  for (const line of lines) {
    if (/^(?:#{1,5}\s*|第[一二三四五六七八九十百\d]+[章节篇]|[0-9]+(?:\.[0-9]+)+\s+)/.test(line) && line.length<90) {
      flush();section=line.replace(/^#+\s*/,'');continue;
    }
    if (paragraph && /^.{2,36}?(?:是指|定义为|是|包括|分为|[：:])/.test(line)) flush();
    paragraph+=line;
    if (/[。！？；.!?]$/.test(line) || paragraph.length>=400 || /[：:]/.test(line)) flush();
  }
  flush();
  return rows;
}

