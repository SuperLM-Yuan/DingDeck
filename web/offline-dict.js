/* ==================== BUILT-IN OFFLINE DICTIONARY, BEGINNER LEMMATIZER, 3-TIER TRANSLATE ROUTER & ANKI EXPORT ==================== */
(function () {
  const OFFLINE_DICT_DB = 'dingdeck_offline_dicts_v1';
  const OFFLINE_DICT_STORE = 'packs';
  let enDictEntries = null;       // { wordLower: [phonetic, meaning, exchange?] }
  let enReverseInflect = null;    // { inflectedLower: { lemma, tags: Set } }
  let enDictLoadingPromise = null;
  const extraLangDicts = new Map(); // lang -> entries object
  const freeTranslateCache = new Map();

  // Beginner-friendly Chinese labels for ECDICT inflection codes
  const FORM_LABELS = {
    p: '过去式',
    d: '过去分词',
    i: '现在分词 / 动名词',
    '3': '第三人称单数',
    s: '复数',
    r: '比较级',
    t: '最高级',
  };

  function formatFormCodes(codeStr) {
    const raw = String(codeStr || '').trim();
    if (!raw) return '';
    const labels = [];
    const seen = new Set();
    // Keep clean canonical ordering: p before d so "过去式 / 过去分词" reads naturally
    const ordered = ['p', 'd', 'i', '3', 's', 'r', 't'];
    for (const c of ordered) {
      if (raw.includes(c) && FORM_LABELS[c] && !seen.has(FORM_LABELS[c])) {
        seen.add(FORM_LABELS[c]);
        labels.push(FORM_LABELS[c]);
      }
    }
    return labels.join(' / ');
  }

  function isOfflineDictEnabled(packId = 'offline_dict_en') {
    const removed = (typeof state !== 'undefined' && Array.isArray(state?.removedOfflineDicts))
      ? state.removedOfflineDicts
      : [];
    return !removed.includes(packId);
  }

  function openOfflineDictIdb() {
    return new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(OFFLINE_DICT_DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(OFFLINE_DICT_STORE)) {
            db.createObjectStore(OFFLINE_DICT_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  async function saveDownloadedDictPackToIdb(packObj) {
    const db = await openOfflineDictIdb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(OFFLINE_DICT_STORE, 'readwrite');
      tx.objectStore(OFFLINE_DICT_STORE).put(packObj);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function removeDownloadedDictPackFromIdb(packId) {
    try {
      const db = await openOfflineDictIdb();
      return await new Promise((resolve) => {
        const tx = db.transaction(OFFLINE_DICT_STORE, 'readwrite');
        tx.objectStore(OFFLINE_DICT_STORE).delete(packId);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  async function listDownloadedDictPacksFromIdb() {
    try {
      const db = await openOfflineDictIdb();
      return await new Promise((resolve) => {
        const tx = db.transaction(OFFLINE_DICT_STORE, 'readonly');
        const req = tx.objectStore(OFFLINE_DICT_STORE).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      });
    } catch {
      return [];
    }
  }

  function buildReverseInflectIndex(entries) {
    const rev = new Map();
    if (!entries || typeof entries !== 'object') return rev;
    const addLink = (inflected, lemma, code) => {
      const k = String(inflected || '').toLowerCase().trim();
      const l = String(lemma || '').toLowerCase().trim();
      if (!k || !l || k === l) return;
      let rec = rev.get(k);
      if (!rec) {
        rec = { lemma: l, codes: '' };
        rev.set(k, rec);
      }
      if (rec.lemma === l && code && !rec.codes.includes(code)) {
        rec.codes += code;
      }
    };
    for (const [word, arr] of Object.entries(entries)) {
      const ex = Array.isArray(arr) ? arr[2] : '';
      if (!ex) continue;
      let zeroLemma = '';
      let oneCodes = '';
      for (const seg of ex.split('/')) {
        const idx = seg.indexOf(':');
        if (idx <= 0) continue;
        const k = seg.slice(0, idx);
        const v = seg.slice(idx + 1).trim();
        if (!v) continue;
        if (k === '0') zeroLemma = v.toLowerCase();
        else if (k === '1') oneCodes = v;
        else if (FORM_LABELS[k]) {
          // Could contain comma-separated variants
          for (const variant of v.split(/[,;]/)) addLink(variant, word, k);
        }
      }
      if (zeroLemma) {
        for (const ch of (oneCodes || '')) addLink(word, zeroLemma, ch);
        if (!oneCodes) addLink(word, zeroLemma, '');
      }
    }
    return rev;
  }

  async function ensureOfflineEnglishDictLoaded() {
    if (!isOfflineDictEnabled('offline_dict_en')) return false;
    if (enDictEntries) return true;
    if (enDictLoadingPromise) return enDictLoadingPromise;
    enDictLoadingPromise = (async () => {
      try {
        let obj = null;
        if (typeof ANDROID_MODE !== 'undefined' && ANDROID_MODE && window.AndroidBridge?.readData) {
          const raw = window.AndroidBridge.readData('offline_dict_en');
          if (raw) obj = JSON.parse(raw);
        } else {
          const urls = (typeof SERVER_MODE !== 'undefined' && SERVER_MODE)
            ? ['/api/data/offline_dict_en', 'data/offline_dict_en.json']
            : ['data/offline_dict_en.json', '/data/offline_dict_en.json'];
          for (const u of urls) {
            try {
              const r = await fetch(u, { cache: 'force-cache' });
              if (r.ok) { obj = await r.json(); break; }
            } catch {}
          }
        }
        if (obj && obj.entries && typeof obj.entries === 'object') {
          enDictEntries = obj.entries;
          enReverseInflect = buildReverseInflectIndex(enDictEntries);
          return true;
        }
      } catch {}
      finally {
        enDictLoadingPromise = null;
      }
      return false;
    })();
    return enDictLoadingPromise;
  }

  function unloadOfflineEnglishDict() {
    enDictEntries = null;
    enReverseInflect = null;
  }

  // Rule-based suffix fallback ONLY when word isn't directly in the 58k dictionary or reverse inflection map
  function ruleLemmatizeEnglish(low) {
    if (!enDictEntries || low.length < 4) return null;
    const candidates = [];
    if (low.endsWith('ies') && low.length > 4) candidates.push([low.slice(0, -3) + 'y', 's3']);
    if (low.endsWith('ves') && low.length > 4) {
      candidates.push([low.slice(0, -3) + 'f', 's']);
      candidates.push([low.slice(0, -3) + 'fe', 's']);
    }
    if (low.endsWith('es') && low.length > 3) candidates.push([low.slice(0, -2), 's3']);
    if (low.endsWith('s') && !low.endsWith('ss') && !low.endsWith('us') && !low.endsWith('is')) {
      candidates.push([low.slice(0, -1), 's3']);
    }
    if (low.endsWith('ied') && low.length > 4) candidates.push([low.slice(0, -3) + 'y', 'pd']);
    if (low.endsWith('ed') && low.length > 4) {
      candidates.push([low.slice(0, -2), 'pd']);
      candidates.push([low.slice(0, -1), 'pd']);
      if (low.length > 5 && low[low.length - 3] === low[low.length - 4]) {
        candidates.push([low.slice(0, -3), 'pd']);
      }
    }
    if (low.endsWith('ing') && low.length > 5) {
      candidates.push([low.slice(0, -3), 'i']);
      candidates.push([low.slice(0, -3) + 'e', 'i']);
      if (low.length > 6 && low[low.length - 4] === low[low.length - 5]) {
        candidates.push([low.slice(0, -4), 'i']);
      }
    }
    if (low.endsWith('ier') && low.length > 4) candidates.push([low.slice(0, -3) + 'y', 'r']);
    if (low.endsWith('er') && low.length > 4) {
      candidates.push([low.slice(0, -2), 'r']);
      candidates.push([low.slice(0, -1), 'r']);
    }
    if (low.endsWith('iest') && low.length > 5) candidates.push([low.slice(0, -4) + 'y', 't']);
    if (low.endsWith('est') && low.length > 5) {
      candidates.push([low.slice(0, -3), 't']);
      candidates.push([low.slice(0, -2), 't']);
    }
    for (const [cand, codes] of candidates) {
      if (enDictEntries[cand]) return { lemma: cand, codes };
    }
    return null;
  }

  function parseEntryPosAndMean(cnText) {
    const s = String(cnText || '').trim();
    const m = s.match(/^([a-z]{1,4}\.(?:\s*\/\s*[a-z]{1,4}\.)?)\s*(.+)$/i);
    if (m) return { pos: m[1].trim(), mean: m[2].trim() };
    return { pos: '', mean: s };
  }

  // Beginner-friendly lookup: ALWAYS keeps user's original tapped word,
  // attaches a clear Chinese grammar relation tag (e.g. "absorb 的过去式 / 过去分词"),
  // and displays BOTH own meaning (if any) AND lemma core meaning!
  function lookupOfflineDict(rawWord) {
    const display = String(rawWord || '').trim().replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, '');
    const low = display.toLowerCase();
    if (!low) return null;

    if (enDictEntries && isOfflineDictEnabled('offline_dict_en')) {
      const direct = enDictEntries[low];
      let lemma = '';
      let formCodes = '';
      if (direct && direct[2]) {
        const m0 = direct[2].match(/(?:^|\/)0:([^/]+)/);
        const m1 = direct[2].match(/(?:^|\/)1:([^/]+)/);
        if (m0 && m0[1] && m0[1].toLowerCase() !== low) {
          lemma = m0[1].toLowerCase();
          formCodes = m1 ? m1[1] : '';
        }
      }
      if (!lemma && enReverseInflect?.has(low)) {
        const rev = enReverseInflect.get(low);
        if (rev && rev.lemma !== low) {
          lemma = rev.lemma;
          formCodes = rev.codes || '';
        }
      }
      if (!direct && !lemma) {
        const ruled = ruleLemmatizeEnglish(low);
        if (ruled) {
          lemma = ruled.lemma;
          formCodes = ruled.codes;
        }
      }

      const lemmaArr = lemma ? enDictEntries[lemma] : null;
      if (direct || lemmaArr) {
        const ownParsed = direct ? parseEntryPosAndMean(direct[1]) : null;
        const lemParsed = lemmaArr ? parseEntryPosAndMean(lemmaArr[1]) : null;
        const formLabel = formatFormCodes(formCodes);
        const lemmaRelation = lemma
          ? (formLabel ? `${lemma} 的${formLabel}` : `原型：${lemma}`)
          : '';
        // If own meaning is just "xxx的过去式" / redundant, promote lemma meaning cleanly
        const ownIsTrivial = ownParsed && lemma && new RegExp(`^${lemma.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*的`).test(ownParsed.mean);
        const primaryPos = (!ownIsTrivial && ownParsed?.pos) ? ownParsed.pos : (lemParsed?.pos || '');
        const primaryMean = (!ownIsTrivial && ownParsed?.mean) ? ownParsed.mean : (lemParsed?.mean || ownParsed?.mean || '');
        const extraLemmaMean = (!ownIsTrivial && ownParsed?.mean && lemParsed?.mean && lemParsed.mean !== ownParsed.mean)
          ? lemParsed.mean
          : '';
        const phRaw = (direct && direct[0]) || (lemmaArr && lemmaArr[0]) || '';
        return {
          word: display,
          phonetic: phRaw ? `/${phRaw.replace(/^\/+|\/+$/g, '')}/` : '',
          pos: primaryPos,
          mean: primaryMean,
          lemma: lemma || '',
          lemmaRelation,
          lemmaMeaning: extraLemmaMean,
          source: 'offline_ecdict',
        };
      }
    }

    // Check any user-downloaded extra language packs
    for (const [lang, entries] of extraLangDicts.entries()) {
      const hit = entries[low] || entries[display];
      if (hit) {
        const parsed = parseEntryPosAndMean(Array.isArray(hit) ? hit[1] : hit);
        return {
          word: display,
          phonetic: Array.isArray(hit) && hit[0] ? `/${String(hit[0]).replace(/^\/+|\/+$/g, '')}/` : '',
          pos: parsed.pos,
          mean: parsed.mean,
          lemma: '',
          lemmaRelation: '',
          lemmaMeaning: '',
          source: 'offline_lang_' + lang,
        };
      }
    }
    return null;
  }

  /* ==================== 3-TIER TRANSLATION PREFERENCES & FREE ONLINE ENGINE ==================== */
  function isAiTranslateEnabled() {
    const hasAi = typeof activeModel !== 'undefined' && !!activeModel && typeof personalModel === 'function';
    if (!hasAi) return false;
    return typeof state === 'undefined' ? true : (state.useAiTranslate !== false);
  }

  function isFreeOnlineTranslateEnabled() {
    return typeof state === 'undefined' ? true : (state.freeOnlineTranslate !== false);
  }

  function toggleUseAiTranslate(checked) {
    if (typeof state === 'undefined') return;
    state.useAiTranslate = !!checked;
    if (typeof saveState === 'function') saveState();
    syncTranslateSettingsUI();
    if (typeof showKeyToast === 'function') {
      showKeyToast(
        state.useAiTranslate
          ? '已开启「查词/划译使用 AI」：绑定 AI 时将调用语境精译'
          : '已关闭「查词/划译使用 AI」：零消耗 API 额度，将优先走免费在线接口或本地离线词典',
        state.useAiTranslate ? 'ok' : ''
      );
    }
  }

  function toggleFreeOnlineTranslate(checked) {
    if (typeof state === 'undefined') return;
    state.freeOnlineTranslate = !!checked;
    if (typeof saveState === 'function') saveState();
    syncTranslateSettingsUI();
    if (typeof showKeyToast === 'function') {
      showKeyToast(
        state.freeOnlineTranslate
          ? '已开启免 Key 免费在线查译兜底（不消耗 AI 额度）'
          : '已切换纯离线查译：仅使用本地词库与内置离线词典，不发任何网络请求',
        ''
      );
    }
  }

  function syncTranslateSettingsUI() {
    const aiChk = document.getElementById('chkUseAiTranslate');
    const freeChk = document.getElementById('chkFreeOnlineTranslate');
    const hint = document.getElementById('translateRouteHint');
    if (aiChk) aiChk.checked = typeof state !== 'undefined' ? (state.useAiTranslate !== false) : true;
    if (freeChk) freeChk.checked = typeof state !== 'undefined' ? (state.freeOnlineTranslate !== false) : true;
    if (hint) {
      const hasAi = typeof activeModel !== 'undefined' && !!activeModel;
      if (hasAi && state.useAiTranslate !== false) {
        hint.textContent = '当前路线：AI 语境精译（关闭思考极速响应）→ 离线大词典兜底';
      } else if (state.freeOnlineTranslate !== false) {
        hint.textContent = hasAi
          ? '当前路线：已省流关闭 AI 翻译 · 走免 Key 免费公开接口 → 断网回落内置 5.8 万词离线词典'
          : '当前路线：免 Key 免费公开接口 → 断网回落内置 5.8 万词离线词典';
      } else {
        hint.textContent = '当前路线：100% 纯离线（仅使用内置 5.8 万词离线词典与本地对照句）';
      }
    }
  }

  let androidTransSeq = 0;
  const androidTransPending = new Map();
  window.__onAndroidFreeTranslate = function (reqId, rawJson) {
    const entry = androidTransPending.get(reqId);
    if (!entry) return;
    clearTimeout(entry.timer);
    androidTransPending.delete(reqId);
    try {
      const parsed = rawJson ? JSON.parse(rawJson) : null;
      entry.resolve(parsed && parsed.ok && parsed.translation ? parsed : null);
    } catch {
      entry.resolve(null);
    }
  };

  function callAndroidFreeTranslateAsync(text, mode, from, to) {
    return new Promise((resolve) => {
      const reqId = ++androidTransSeq;
      const timer = setTimeout(() => {
        androidTransPending.delete(reqId);
        resolve(null);
      }, 6500);
      androidTransPending.set(reqId, { resolve, timer });
      try {
        window.AndroidBridge.freeTranslateAsync(reqId, text, mode, from, to);
      } catch {
        clearTimeout(timer);
        androidTransPending.delete(reqId);
        resolve(null);
      }
    });
  }

  // Call Desktop Python /api/free-translate OR Android NON-BLOCKING async bridge OR browser CORS-friendly MyMemory
  async function callFreeOnlineTranslate(text, mode = 'phrase', from = 'en', to = 'zh-CN') {
    const clean = String(text || '').trim();
    if (!clean || !isFreeOnlineTranslateEnabled()) return null;
    const cacheKey = `${mode}|${from}|${to}|${clean.toLowerCase()}`;
    if (freeTranslateCache.has(cacheKey)) return freeTranslateCache.get(cacheKey);

    let out = null;
    // 1) Android NON-BLOCKING async native bridge (0ms UI thread block, zero CORS issues!)
    if (typeof ANDROID_MODE !== 'undefined' && ANDROID_MODE && window.AndroidBridge?.freeTranslateAsync) {
      try {
        out = await callAndroidFreeTranslateAsync(clean, mode, from, to);
      } catch {}
    } else if (typeof ANDROID_MODE !== 'undefined' && ANDROID_MODE && window.AndroidBridge?.freeTranslate) {
      // Legacy fallback only if running inside older APK shell
      try {
        const raw = window.AndroidBridge.freeTranslate(clean, mode, from, to);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.ok && parsed.translation) out = parsed;
        }
      } catch {}
    }

    // 2) Desktop Python local HTTP server proxy (/api/free-translate, zero CORS issues)
    if (!out && typeof SERVER_MODE !== 'undefined' && SERVER_MODE) {
      try {
        const ctrl = new AbortController();
        const tm = setTimeout(() => ctrl.abort(), 7500);
        const r = await fetch('/api/free-translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean, mode, from, to }),
          signal: ctrl.signal,
        });
        clearTimeout(tm);
        if (r.ok) {
          const parsed = await r.json();
          if (parsed && parsed.ok && parsed.translation) out = parsed;
        }
      } catch {}
    }

    // 3) Direct CORS-friendly public fallback (MyMemory + Free Dictionary) for plain web mode
    if (!out && typeof navigator !== 'undefined' && navigator.onLine !== false) {
      try {
        const ctrl = new AbortController();
        const tm = setTimeout(() => ctrl.abort(), 6500);
        const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean.slice(0, 480))}&langpair=${encodeURIComponent(from)}|${encodeURIComponent(to)}`;
        const r = await fetch(mmUrl, { signal: ctrl.signal });
        clearTimeout(tm);
        if (r.ok) {
          const d = await r.json();
          const tr = String(d?.responseData?.translatedText || '').trim();
          if (tr && !/^MYMEMORY WARNING/i.test(tr) && tr.toLowerCase() !== clean.toLowerCase()) {
            out = { ok: true, engine: 'MyMemory 免费接口', translation: tr };
          }
        }
      } catch {}
    }

    if (out) {
      if (freeTranslateCache.size > 300) freeTranslateCache.clear();
      freeTranslateCache.set(cacheKey, out);
    }
    return out;
  }

  /* ==================== ANKI (.tsv) & MARKDOWN (.md) EXPORT ==================== */
  function triggerFileDownload(filename, content, mime = 'text/plain;charset=utf-8') {
    const bom = '\uFEFF';
    const blob = new Blob([bom + content], { type: mime });
    if (typeof ANDROID_MODE !== 'undefined' && ANDROID_MODE && window.AndroidBridge?.saveTextFile) {
      try {
        const saved = window.AndroidBridge.saveTextFile(filename, bom + content);
        if (saved) {
          if (typeof showKeyToast === 'function') showKeyToast(`已导出至本机下载目录：${filename}`, 'ok');
          return true;
        }
      } catch {}
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 400);
    if (typeof showKeyToast === 'function') showKeyToast(`已导出：${filename}`, 'ok');
    return true;
  }

  function tsvCell(s) {
    return String(s || '').replace(/\r?\n/g, '<br>').replace(/\t/g, ' ').trim();
  }

  function exportStudyNotebook(format = 'anki', scope = 'auto') {
    if (typeof state === 'undefined') return;
    const sid = state.subject;
    const data = typeof DATA_CACHE !== 'undefined' ? DATA_CACHE[sid] : null;
    if (!data) {
      if (typeof showKeyToast === 'function') showKeyToast('当前学科数据尚未加载完成', '');
      return;
    }
    const isVocab = typeof isVocabSubject === 'function' ? isVocabSubject() : !!data.vocab;
    const safeName = String(data.name || sid).replace(/[\\/:*?"<>|\s]+/g, '_');
    const dateTag = new Date().toISOString().slice(0, 10);

    if (isVocab) {
      const prog = state.vocabProg?.[sid] || {};
      const wrongMap = prog.wrong || {};
      const fuzzyMap = prog.fuzzy || {};
      const starMap = prog.starred || {};
      const rows = [];
      for (const it of (data.vocab || [])) {
        const uid = it.uid || ('v_' + it.r);
        const tags = [];
        if (wrongMap[uid]) tags.push('不认识');
        if (fuzzyMap[uid]) tags.push('模糊');
        if (starMap[uid]) tags.push('生词收藏');
        if (scope === 'all' || tags.length > 0) {
          rows.push({ it, tags: tags.length ? tags : ['词库'] });
        }
      }
      if (!rows.length) {
        if (typeof showKeyToast === 'function') showKeyToast('当前生词本（不认识/模糊/收藏）暂无词条，先刷几个词吧', '');
        return;
      }
      if (format === 'anki') {
        const lines = ['#separator:tab', '#html:true', '#tags column:3'];
        for (const { it, tags } of rows) {
          const front = `<b>${it.w}</b>${it.ph ? `<br><span style="color:#64748b">${it.ph}</span>` : ''}`;
          const pos = typeof formatPos === 'function' ? formatPos(it) : (it.p || '');
          const backParts = [`<b>${pos ? pos + ' ' : ''}${it.m || ''}</b>`];
          if (it.ex) backParts.push(`例句：${it.ex}${it.ex_cn ? '<br>' + it.ex_cn : ''}`);
          if (it.c) backParts.push(`搭配：${it.c}`);
          const tagStr = [safeName, ...tags].join(' ');
          lines.push(`${tsvCell(front)}\t${tsvCell(backParts.join('<br><br>'))}\t${tsvCell(tagStr)}`);
        }
        triggerFileDownload(`DingDeck_${safeName}_Anki_${dateTag}.tsv`, lines.join('\n'), 'text/tab-separated-values;charset=utf-8');
      } else {
        const md = [`# ${data.name || sid} · 生词本导出（${rows.length} 词）`, `> 导出日期：${dateTag} · 来自叮卡 DingDeck`, ''];
        rows.forEach(({ it, tags }, idx) => {
          const pos = typeof formatPos === 'function' ? formatPos(it) : (it.p || '');
          md.push(`### ${idx + 1}. ${it.w} ${it.ph ? `\`${it.ph}\`` : ''}  _(${tags.join(' / ')})_`);
          md.push(`- **释义**：${pos ? pos + ' ' : ''}${it.m || ''}`);
          if (it.ex) md.push(`- **例句**：${it.ex}${it.ex_cn ? `\n  - ${it.ex_cn}` : ''}`);
          if (it.c) md.push(`- **搭配**：${it.c}`);
          md.push('');
        });
        triggerFileDownload(`DingDeck_${safeName}_生词本_${dateTag}.md`, md.join('\n'), 'text/markdown;charset=utf-8');
      }
    } else {
      const prog = state.quizProg?.[sid] || {};
      const wrongMap = prog.wrong || {};
      const qs = (data.questions || []).filter(q => scope === 'all' || wrongMap[q.id]);
      if (!qs.length) {
        if (typeof showKeyToast === 'function') showKeyToast('当前错题本为空，太棒了！', 'ok');
        return;
      }
      if (format === 'anki') {
        const lines = ['#separator:tab', '#html:true', '#tags column:3'];
        for (const q of qs) {
          const opts = q.options && typeof q.options === 'object'
            ? Object.entries(q.options).map(([k, v]) => `${k}. ${v}`).join('<br>')
            : '';
          const front = `<b>[${q.set || '错题'}]</b><br>${q.stem || ''}${opts ? '<br><br>' + opts : ''}`;
          const back = `<b>答案：${q.answer || ''}</b>${q.hint ? '<br><br>提示：' + q.hint : ''}${q.explanation ? '<br><br>解析：' + q.explanation : ''}`;
          const tags = [safeName, '错题本', ...(q.topics || [])].map(t => String(t).replace(/\s+/g, '_')).join(' ');
          lines.push(`${tsvCell(front)}\t${tsvCell(back)}\t${tsvCell(tags)}`);
        }
        triggerFileDownload(`DingDeck_${safeName}_错题本_Anki_${dateTag}.tsv`, lines.join('\n'), 'text/tab-separated-values;charset=utf-8');
      } else {
        const md = [`# ${data.name || sid} · 错题本导出（${qs.length} 题）`, `> 导出日期：${dateTag} · 来自叮卡 DingDeck`, ''];
        qs.forEach((q, idx) => {
          md.push(`## ${idx + 1}. ${q.set ? `[${q.set}] ` : ''}${q.topics?.length ? `（${q.topics.join(' / ')}）` : ''}`);
          md.push(String(q.stem || ''));
          if (q.options && typeof q.options === 'object' && Object.keys(q.options).length) {
            md.push('');
            for (const [k, v] of Object.entries(q.options)) md.push(`- **${k}.** ${v}`);
          }
          md.push(`\n**标准答案**：${q.answer || ''}`);
          if (q.hint) md.push(`\n**零基础提示**：${q.hint}`);
          if (q.explanation) md.push(`\n**解析**：${q.explanation}`);
          md.push('\n---\n');
        });
        triggerFileDownload(`DingDeck_${safeName}_错题本_${dateTag}.md`, md.join('\n'), 'text/markdown;charset=utf-8');
      }
    }
  }

  // Load any previously downloaded extra language packs from IndexedDB on startup
  (async () => {
    try {
      const packs = await listDownloadedDictPacksFromIdb();
      for (const p of packs) {
        if (p && p.lang && p.entries && typeof p.entries === 'object') {
          extraLangDicts.set(p.lang, p.entries);
        }
      }
    } catch {}
  })();

  // Expose clean global API
  window.ensureOfflineEnglishDictLoaded = ensureOfflineEnglishDictLoaded;
  window.unloadOfflineEnglishDict = unloadOfflineEnglishDict;
  window.isOfflineDictEnabled = isOfflineDictEnabled;
  window.lookupOfflineDict = lookupOfflineDict;
  window.saveDownloadedDictPackToIdb = saveDownloadedDictPackToIdb;
  window.removeDownloadedDictPackFromIdb = removeDownloadedDictPackFromIdb;
  window.listDownloadedDictPacksFromIdb = listDownloadedDictPacksFromIdb;
  window.registerExtraOfflineDictPack = (lang, entries) => { if (lang && entries) extraLangDicts.set(lang, entries); };
  window.unregisterExtraOfflineDictPack = (lang) => { if (lang) extraLangDicts.delete(lang); };
  window.isAiTranslateEnabled = isAiTranslateEnabled;
  window.isFreeOnlineTranslateEnabled = isFreeOnlineTranslateEnabled;
  window.toggleUseAiTranslate = toggleUseAiTranslate;
  window.toggleFreeOnlineTranslate = toggleFreeOnlineTranslate;
  window.syncTranslateSettingsUI = syncTranslateSettingsUI;
  window.callFreeOnlineTranslate = callFreeOnlineTranslate;
  window.exportStudyNotebook = exportStudyNotebook;
})();
