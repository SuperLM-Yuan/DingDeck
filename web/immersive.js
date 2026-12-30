/* DingDeck (叮卡) — VisionOS Cinema Immersive Mode Engine
 * - Dual-buffer cross-fade HD photography with Ken Burns breathing motion & Rack-Focus depth blur
 * - Official 1,310-word visual map (also auto-inherited by user custom decks!) + semantic fallback
 * - Domain-native 60fps generative Canvas visual fields for Math I, Control 816, and Politics 101
 */
const SCENE_META = {
  "01_growth":    { cn: "摩天增长", en: "Growth & Elevation" },
  "02_education": { cn: "学术书殿", en: "Education & Campus" },
  "03_research":  { cn: "精密实验", en: "Scientific Inquiry" },
  "04_tech":      { cn: "数字微光", en: "Digital Frontier" },
  "05_brain":     { cn: "心智脉络", en: "Mind & Cognition" },
  "06_economy":   { cn: "金融晨昏", en: "Economy & Market" },
  "07_work":      { cn: "现代职场", en: "Work & Leadership" },
  "08_nature":    { cn: "晨雾森林", en: "Nature & Ecology" },
  "09_climate":   { cn: "雪峰气候", en: "Climate & Earth" },
  "10_energy":    { cn: "光伏动力", en: "Energy & Power" },
  "11_health":    { cn: "生命健康", en: "Health & Medicine" },
  "12_society":   { cn: "城市人文", en: "Society & People" },
  "13_law":       { cn: "公正法典", en: "Law & Policy" },
  "14_art":       { cn: "艺术画廊", en: "Art & Culture" },
  "15_history":   { cn: "岁月典藏", en: "History & Heritage" },
  "16_media":     { cn: "信息传播", en: "Media & Language" },
  "17_transport": { cn: "流光轨行", en: "Mobility & Global" },
  "18_industry":  { cn: "精工制造", en: "Industry & Design" },
  "19_crisis":    { cn: "风云破晓", en: "Crisis & Challenge" },
  "20_hope":      { cn: "旭日初升", en: "Hope & Opportunity" },
  "21_time":      { cn: "静谧光阴", en: "Time & Rhythm" },
  "22_food":      { cn: "金色田野", en: "Harvest & Life" },
  "23_space":     { cn: "深空视野", en: "Space & Discovery" },
  "24_default":   { cn: "晨光海面", en: "Horizon Calm" },
};

let VISUAL_MAP = null;
let WORD_ART_MANIFEST = null;
const customOnlineCache = new Map();
let immActiveSlot = "A";
let immCurrentUrl = "";
let immCanvasRaf = null;
let immCanvasMode = null;
let immCanvasPhase = 0;
let immRenderSeq = 0;

function getWordSceneBaseUrl() {
  // Priority 1: Desktop local server (reads external word_scenes/ next to .exe live!)
  if (typeof SERVER_MODE !== "undefined" && SERVER_MODE) return "/api/word-scene/";
  // Priority 2: Android local downloaded visual pack (intercepted at 0ms by MainActivity.shouldInterceptRequest!)
  if (typeof ANDROID_MODE !== "undefined" && ANDROID_MODE && typeof visualPackStatus !== "undefined" && visualPackStatus.installed) {
    return "https://local.dingdeck/word_scenes/";
  }
  // Priority 3: Connected Cloud Sync Server / LAN PC
  if (typeof window.getSyncAssetBaseUrl === "function") {
    const u = window.getSyncAssetBaseUrl();
    if (u) return u;
  }
  // Priority 4: Local relative path
  return "word_scenes/";
}

window.reloadVisualArtManifest = async function () {
  WORD_ART_MANIFEST = null;
  immCurrentUrl = "";
  await ensureVisualMapLoaded();
};

async function ensureVisualMapLoaded() {
  if (VISUAL_MAP && WORD_ART_MANIFEST) return VISUAL_MAP;
  if (!VISUAL_MAP) {
    try {
      if (ANDROID_MODE && typeof window.AndroidBridge.readData === "function") {
        const raw = window.AndroidBridge.readData("visual_map");
        if (raw) VISUAL_MAP = JSON.parse(raw);
      }
      if (!VISUAL_MAP) {
        const url = SERVER_MODE ? "/api/data/visual_map" : "data/visual_map.json";
        const r = await fetch(url, { cache: "force-cache" });
        if (r.ok) VISUAL_MAP = await r.json();
      }
    } catch (e) {}
    if (!VISUAL_MAP) VISUAL_MAP = {};
  }
  if (!WORD_ART_MANIFEST) {
    try {
      // Android locally downloaded visual pack takes top priority on phone!
      if (ANDROID_MODE && typeof window.AndroidBridge.readLocalVisualManifest === "function") {
        const localRaw = window.AndroidBridge.readLocalVisualManifest();
        if (localRaw && localRaw !== "{}") WORD_ART_MANIFEST = JSON.parse(localRaw);
      }
      if (!WORD_ART_MANIFEST) {
        const urls = [];
        if (typeof SERVER_MODE !== "undefined" && SERVER_MODE) urls.push("/api/data/word_art_manifest");
        if (typeof window.getSyncManifestUrl === "function") {
          const cu = window.getSyncManifestUrl();
          if (cu) urls.push(cu);
        }
        urls.push("data/word_art_manifest.json");
        for (const u of urls) {
          try {
            const r = await fetch(u, { cache: "no-store" });
            if (r.ok) { WORD_ART_MANIFEST = await r.json(); break; }
          } catch (e) {}
        }
      }
      if (!WORD_ART_MANIFEST && ANDROID_MODE && typeof window.AndroidBridge.readData === "function") {
        const raw = window.AndroidBridge.readData("word_art_manifest");
        if (raw) WORD_ART_MANIFEST = JSON.parse(raw);
      }
    } catch (e) {}
    if (!WORD_ART_MANIFEST) WORD_ART_MANIFEST = {};
  }
  return VISUAL_MAP;
}

async function fetchWikimediaOnlineScene(query) {
  const q = String(query || "").trim();
  if (!q) return null;
  const k = q.toLowerCase();
  if (customOnlineCache.has(k)) return customOnlineCache.get(k);
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  try {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 3200) : null;
    const api = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6"
      + "&gsrsearch=" + encodeURIComponent(q + " filetype:bitmap")
      + "&gsrlimit=5&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960&format=json&origin=*";
    const resp = await fetch(api, ctrl ? { signal: ctrl.signal } : undefined);
    if (timer) clearTimeout(timer);
    if (!resp.ok) { customOnlineCache.set(k, null); return null; }
    const data = await resp.json();
    const pages = data && data.query && data.query.pages ? Object.values(data.query.pages) : [];
    for (const p of pages) {
      const info = p && p.imageinfo && p.imageinfo[0];
      if (!info) continue;
      if (!/^image\/(jpeg|webp|png)$/i.test(info.mime || "")) continue;
      if ((info.width || 0) < 420 || (info.height || 0) < 300) continue;
      const url = info.thumburl || info.url;
      if (url) { customOnlineCache.set(k, url); return url; }
    }
  } catch (e) {}
  customOnlineCache.set(k, null);
  return null;
}

function classifyFallbackScene(item) {
  const txt = ((item.w || "") + " " + (item.scene || "") + " " + (item.m || "") + " " + (item.ex || "")).toLowerCase();
  const quick = [
    ["02_education", /school|universit|student|academ|educat|教育|学校|大学|学习|课程/],
    ["03_research",  /research|scien|experimen|theor|evidenc|研究|科学|实验|理论|分析/],
    ["04_tech",      /digit|tech|comput|softwar|network|ai|cyber|数字|科技|软件|网络|智能/],
    ["05_brain",     /brain|mind|mental|psycholog|memor|emot|大脑|心理|认知|情绪|记忆/],
    ["06_economy",   /econom|market|financ|trade|profit|tax|bank|经济|市场|金融|贸易|消费/],
    ["07_work",      /employ|compan|career|office|manag|job|员工|公司|职业|管理|工作/],
    ["08_nature",    /forest|tree|natur|ecolog|animal|plant|森林|自然|生态|动物|植物/],
    ["09_climate",   /climat|carbon|ocean|pollut|weather|ice|气候|海洋|污染|碳|环保/],
    ["10_energy",    /energ|solar|power|fuel|electr|能源|电力|太阳能|燃料/],
    ["11_health",    /health|medic|diseas|doctor|hospital|sleep|健康|医疗|疾病|医生/],
    ["12_society",   /societ|communit|public|famil|urban|citizen|社会|社区|公众|家庭/],
    ["13_law",       /law|polic|legal|govern|court|right|法律|政策|政府|法规|权利/],
    ["14_art",       /art|music|novel|cultur|film|museum|艺术|音乐|文化|文学|电影/],
    ["15_history",   /histor|ancien|tradit|centur|heritag|历史|古代|传统|遗产/],
    ["16_media",     /media|news|publish|languag|report|debat|媒体|新闻|语言|传播/],
    ["17_transport", /travel|flight|train|traffic|global|road|交通|旅行|全球|运输/],
    ["18_industry",  /industr|manufactur|engineer|machin|factory|工业|制造|工程|机器/],
    ["19_crisis",    /crisi|risk|challeng|conflict|threat|declin|危机|风险|挑战|冲突/],
    ["20_hope",      /hope|futur|benefit|opportun|allow|inspir|希望|未来|益处|机会|允许/],
    ["21_time",      /time|annual|modern|gradual|urgent|period|时间|年代|持续|逐渐/],
    ["22_food",      /food|diet|agricultur|crop|farm|eat|食物|农业|饮食|作物/],
    ["23_space",     /space|planet|star|orbit|explor|universe|太空|宇宙|探索|星球/],
    ["01_growth",    /increas|expand|develop|goal|achiev|grow|增加|增长|发展|目标|突破/],
  ];
  for (const [sid, re] of quick) {
    if (re.test(txt)) return sid;
  }
  return "24_default";
}

function resolveWordVisual(item, isCustom) {
  if (!item) return { sid: "24_default", url: "scenes/24_default.webp", officialHit: false, dedicatedArt: false, label: "晨光海面" };
  // Tier 1: Dedicated image attached directly to the word (Official expansion deck local packs/... OR custom URL!)
  if (item.img && (/^https?:\/\//i.test(item.img) || /^(packs|word_scenes|scenes)\//i.test(item.img))) {
    return {
      sid: "dedicated",
      url: item.img,
      fallback: "scenes/24_default.webp",
      officialHit: true,
      dedicatedArt: true,
      label: item.scene || item.w,
    };
  }
  const key = String(item.w || "").trim().toLowerCase();
  const hitSid = VISUAL_MAP && VISUAL_MAP[key];
  const sid = hitSid || classifyFallbackScene(item);
  const meta = SCENE_META[sid] || SCENE_META["24_default"];
  const fallbackSceneUrl = `scenes/${sid}.webp`;

  // Tier 2: Official Dedicated Per-Word Artwork (generated locally via RTX 5070 Ti or hosted on Cloud Server!)
  const artFile = WORD_ART_MANIFEST && WORD_ART_MANIFEST[key];
  if (artFile) {
    const url = /^https?:\/\//i.test(artFile) ? artFile : (getWordSceneBaseUrl() + encodeURIComponent(artFile));
    return {
      sid,
      url,
      fallback: fallbackSceneUrl,
      officialHit: true,
      dedicatedArt: true,
      label: item.w,
      en: meta.en,
    };
  }

  // Tier 3/4: Official curated semantic scene pack (with optional online fetch for unmatched custom deck words)
  return {
    sid,
    url: fallbackSceneUrl,
    fallback: "scenes/24_default.webp",
    officialHit: !!hitSid,
    dedicatedArt: false,
    allowOnlineCustom: !!(isCustom && !hitSid && state.onlineCustomBg !== false),
    label: meta.cn,
    en: meta.en,
  };
}

function setImmersivePhoto(url, fallbackUrl) {
  const imgA = document.getElementById("immImgA");
  const imgB = document.getElementById("immImgB");
  if (!imgA || !imgB) return;
  if (immCurrentUrl === url) return;
  immCurrentUrl = url;

  const nextSlot = immActiveSlot === "A" ? "B" : "A";
  const incoming = nextSlot === "A" ? imgA : imgB;
  const outgoing = nextSlot === "A" ? imgB : imgA;

  incoming.onload = () => {
    incoming.classList.remove("kb-run");
    void incoming.offsetWidth;
    incoming.classList.add("show", "kb-run");
    outgoing.classList.remove("show");
    immActiveSlot = nextSlot;
  };
  incoming.onerror = () => {
    if (fallbackUrl && incoming.src !== fallbackUrl) {
      incoming.src = fallbackUrl;
    }
  };
  incoming.src = url;
}

function preloadUpcomingScenes(queueItems) {
  if (!Array.isArray(queueItems) || !VISUAL_MAP) return;
  queueItems.slice(1, 3).forEach(it => {
    const v = resolveWordVisual(it);
    const pre = new Image();
    pre.src = v.url;
  });
}

/* ==================== DOMAIN-NATIVE 60FPS GENERATIVE CANVASES (Math1 / Control816 / Politics) ==================== */
function stopImmersiveCanvas() {
  if (immCanvasRaf) { cancelAnimationFrame(immCanvasRaf); immCanvasRaf = null; }
  immCanvasMode = null;
}

function extractMathWatermark(q) {
  if (!q) return "$$\\int_a^b f(x)\\,dx = F(b) - F(a)$$";
  const src = (q.hint || "") + "\n" + (q.stem || "");
  const mDisp = src.match(/\$\$([\s\S]{4,120}?)\$\$/);
  if (mDisp) return `$$${mDisp[1].trim()}$$`;
  const mIn = src.match(/(?<!\$)\$(?!\$)([^$\n]{4,80}?)(?<!\$)\$(?!\$)/);
  if (mIn) return `$$${mIn[1].trim()}$$`;
  return "$$\\lim_{x\\to 0}\\frac{\\sin x}{x}=1$$";
}

function extractControlWatermark(q) {
  const txt = ((q && q.stem) || "") + " " + ((q && q.hint) || "");
  if (/根轨迹|rlocus/i.test(txt)) return { tag: "s-PLANE · ROOT LOCUS", tex: "$$1 + K^* G(s)H(s) = 0$$" };
  if (/Bode|伯德|频率|相位裕度/i.test(txt)) return { tag: "BODE · FREQUENCY DOMAIN", tex: "$$L(\\omega) = 20\\lg|G(j\\omega)|$$" };
  if (/Nyquist|奈奎斯特/i.test(txt)) return { tag: "NYQUIST STABILITY", tex: "$$Z = P - 2N$$" };
  if (/离散|采样|z\s*变换|差分/i.test(txt)) return { tag: "DISCRETE · Z-PLANE", tex: "$$G(z) = \\mathcal{Z}[G(s)]$$" };
  if (/描述函数|非线性|极限环/i.test(txt)) return { tag: "NONLINEAR · PHASE PLANE", tex: "$$G(j\\omega) = -\\frac{1}{N(A)}$$" };
  return { tag: "AEROSPACE CONTROL · 816", tex: "$$\\Phi(s) = \\frac{G(s)}{1 + G(s)H(s)}$$" };
}

function extractPoliticsWatermark(q) {
  const txt = ((q && q.stem) || "") + " " + ((q && q.explanation) || "");
  if (/新质生产力|高质量发展|产业/.test(txt)) return { big: "新质生产力", sub: "HIGH-QUALITY DEVELOPMENT" };
  if (/中国式现代化|强国|复兴/.test(txt)) return { big: "中国式现代化", sub: "CHINESE MODERNIZATION" };
  if (/马克思|辩证|唯物|矛盾|实践|认识/.test(txt)) return { big: "唯物辩证", sub: "DIALECTICAL MATERIALISM" };
  if (/剩余价值|资本|劳动|商品|政治经济/.test(txt)) return { big: "政治经济学", sub: "POLITICAL ECONOMY" };
  if (/党史|长征|建党|延安|革命|改革开放/.test(txt)) return { big: "百年初心", sub: "HISTORY & MISSION" };
  if (/法治|宪法|民主|治理/.test(txt)) return { big: "法治中国", sub: "RULE OF LAW" };
  return { big: "时代脉搏", sub: "POLITICS 101 · SPRINT" };
}

function startDomainCanvas(mode) {
  const cv = document.getElementById("immCanvas");
  if (!cv) return;
  if (immCanvasMode === mode && immCanvasRaf) return;
  stopImmersiveCanvas();
  immCanvasMode = mode;

  const ctx = cv.getContext("2d");
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(320, Math.floor(window.innerWidth * dpr));
    cv.height = Math.max(320, Math.floor(window.innerHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize, { passive: true });

  function draw() {
    if (!document.body.classList.contains("immersive") || immCanvasMode !== mode) {
      immCanvasRaf = null;
      return;
    }
    const W = window.innerWidth, H = window.innerHeight;
    immCanvasPhase += 0.008;
    const t = immCanvasPhase;

    if (mode === "math1") {
      // 3Blue1Brown obsidian-indigo aurora + luminous golden/cyan calculus curves
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#050B16");
      g.addColorStop(0.55, "#0A1730");
      g.addColorStop(1, "#071020");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Subtle coordinate grid
      ctx.strokeStyle = "rgba(96, 165, 250, 0.065)";
      ctx.lineWidth = 1;
      const step = 48;
      for (let x = (W / 2) % step; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = (H / 2) % step; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      // Glowing harmonic / Taylor envelope curves
      const curves = [
        { color: "rgba(56, 189, 248, 0.34)", amp: 68, freq: 0.0055, spd: 1.0, yOff: 0.34 },
        { color: "rgba(251, 191, 36, 0.28)", amp: 52, freq: 0.0075, spd: -0.7, yOff: 0.62 },
        { color: "rgba(129, 140, 248, 0.24)", amp: 85, freq: 0.0040, spd: 0.55, yOff: 0.50 },
      ];
      curves.forEach(c => {
        ctx.beginPath();
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 2;
        for (let x = 0; x <= W; x += 6) {
          const env = Math.sin((x / W) * Math.PI);
          const y = H * c.yOff + Math.sin(x * c.freq + t * c.spd) * c.amp * (0.45 + 0.55 * env)
                  + Math.cos(x * c.freq * 1.9 - t * 0.6) * (c.amp * 0.22);
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
    } else if (mode === "control816") {
      // Aerospace Radar Oscilloscope & Blueprint Grid
      const g = ctx.createRadialGradient(W * 0.72, H * 0.28, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
      g.addColorStop(0, "#0D2744");
      g.addColorStop(0.55, "#061527");
      g.addColorStop(1, "#030A14");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Fine aerospace blueprint grid
      ctx.strokeStyle = "rgba(34, 211, 238, 0.06)";
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      // Polar s-plane / radar rings in upper-right
      const cx = W * 0.76, cy = H * 0.26;
      [60, 120, 185, 255].forEach(r => {
        ctx.beginPath();
        ctx.strokeStyle = "rgba(34, 211, 238, 0.10)";
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });
      // Rotating radar sweep line
      ctx.beginPath();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.30)";
      ctx.lineWidth = 1.6;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(t * 0.8) * 260, cy + Math.sin(t * 0.8) * 260);
      ctx.stroke();

      // Damped second-order step response wave across lower screen
      ctx.beginPath();
      ctx.strokeStyle = "rgba(251, 146, 60, 0.36)";
      ctx.lineWidth = 2.2;
      for (let x = 0; x <= W; x += 5) {
        const u = (x / W) * 9.5;
        const y = H * 0.72 - (1 - Math.exp(-0.36 * u) * Math.cos(2.4 * u - t * 1.4)) * 90;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else if (mode === "politics") {
      // Refined Editorial Deep Crimson-Ink & Warm Gold Mountain Horizon
      const g = ctx.createLinearGradient(0, 0, W * 0.6, H);
      g.addColorStop(0, "#1C0A0F");
      g.addColorStop(0.5, "#15121E");
      g.addColorStop(1, "#0B0F1A");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Subtle golden sun-ring halo
      const gx = W * 0.75, gy = H * 0.24;
      const rg = ctx.createRadialGradient(gx, gy, 10, gx, gy, 240);
      rg.addColorStop(0, "rgba(245, 158, 11, 0.22)");
      rg.addColorStop(0.5, "rgba(220, 38, 38, 0.08)");
      rg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);

      // Layered serene mountain silhouette waves
      [
        { base: 0.72, amp: 38, freq: 0.0042, col: "rgba(245, 158, 11, 0.06)", ph: 0.4 },
        { base: 0.80, amp: 30, freq: 0.0055, col: "rgba(220, 38, 38, 0.08)", ph: -0.3 },
        { base: 0.88, amp: 22, freq: 0.0068, col: "rgba(255, 255, 255, 0.04)", ph: 0.2 },
      ].forEach(m => {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 8) {
          const y = H * m.base + Math.sin(x * m.freq + t * m.ph) * m.amp + Math.cos(x * m.freq * 0.5) * (m.amp * 0.5);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = m.col;
        ctx.fill();
      });
    }

    immCanvasRaf = requestAnimationFrame(draw);
  }
  draw();
}

/* ==================== MAIN SYNC ENTRY CALLED BY app.js ==================== */
async function updateImmersiveBackdrop(opts) {
  const seq = ++immRenderSeq;
  const isImm = state.uiStyle === "immersive";
  document.body.classList.toggle("immersive", isImm);
  const bgWrap = document.getElementById("immBackdrop");
  const cv = document.getElementById("immCanvas");
  const wm = document.getElementById("immWatermark");
  const photoWrap = document.getElementById("immPhotoWrap");
  if (!bgWrap) return;

  if (!isImm) {
    stopImmersiveCanvas();
    document.body.classList.remove("imm-focused");
    if (wm) wm.innerHTML = "";
    return;
  }

  // Dual-Depth Focus state: sharp vivid photo when unrevealed word, rack-focus blur when revealed/quiz/list/reading
  const focused = !!(opts && opts.focused);
  document.body.classList.toggle("imm-focused", focused);

  if (opts && opts.kind === "vocab" && opts.item) {
    await ensureVisualMapLoaded();
    if (seq !== immRenderSeq) return; // prevent async race if subject switched while loading map!
    stopImmersiveCanvas();
    if (photoWrap) photoWrap.style.display = "block";
    if (cv) cv.style.display = "none";
    if (wm) wm.innerHTML = "";

    const vis = resolveWordVisual(opts.item, !!opts.isCustom);
    setImmersivePhoto(vis.url, vis.fallback || "scenes/24_default.webp");
    if (opts.queue) preloadUpcomingScenes(opts.queue);

    const cap = document.getElementById("immSceneCaption");
    if (cap) {
      if (vis.dedicatedArt) {
        cap.textContent = opts.isCustom ? `官方专属原图 · ${vis.label}` : `原图记忆 · ${vis.label}`;
      } else if (vis.officialHit && opts.isCustom) {
        cap.textContent = `官方图库命中 · ${vis.label}`;
      } else {
        cap.textContent = `SCENE · ${vis.label}`;
      }
    }

    // Tier 3: Custom deck unmatched word — non-blocking online photo fetch (gracefully upgrades local fallback)
    if (vis.allowOnlineCustom) {
      const onlineQuery = opts.item.scene || opts.item.w;
      fetchWikimediaOnlineScene(onlineQuery).then(onlineUrl => {
        if (!onlineUrl || seq !== immRenderSeq) return;
        if (!document.body.classList.contains("immersive")) return;
        setImmersivePhoto(onlineUrl, vis.url);
        const cap2 = document.getElementById("immSceneCaption");
        if (cap2) cap2.textContent = `在线补图 · ${onlineQuery}`;
      });
    }
  } else if (opts && opts.kind === "quiz") {
    if (photoWrap) photoWrap.style.display = "none";
    if (cv) cv.style.display = "block";
    const subj = opts.subject || "math1";
    startDomainCanvas(subj);

    if (wm) {
      if (subj === "math1") {
        const tex = extractMathWatermark(opts.q);
        wm.innerHTML = `<div class="wm-tag">MATHEMATICS I · GEOMETRIC FIELD</div><div class="wm-formula">${tex}</div>`;
        renderKatexIn(wm);
      } else if (subj === "control816") {
        const info = extractControlWatermark(opts.q);
        wm.innerHTML = `<div class="wm-tag">${esc(info.tag)}</div><div class="wm-formula">${info.tex}</div>`;
        renderKatexIn(wm);
      } else if (subj === "kaoyan_en1_quiz") {
        wm.innerHTML = `<div class="wm-tag">KAOYAN ENGLISH I · READING &amp; WRITING</div><div class="wm-cn">精读 · 拆句 · 排雷</div>`;
      } else {
        const info = extractPoliticsWatermark(opts.q);
        wm.innerHTML = `<div class="wm-tag">${esc(info.sub)}</div><div class="wm-cn">${esc(info.big)}</div>`;
      }
    }
  } else {
    // Fallback serene sunrise horizon
    stopImmersiveCanvas();
    if (photoWrap) photoWrap.style.display = "block";
    if (cv) cv.style.display = "none";
    if (wm) wm.innerHTML = "";
    setImmersivePhoto("scenes/24_default.webp");
  }
}
