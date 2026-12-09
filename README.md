<div align="center">

<img src="assets/app_icon.png" width="96" height="96" alt="DingDeck Logo" />

# 叮卡 · DingDeck

**历年真题全量词频降序 × 一按即「叮」的开源离线闪卡与全科刷题台**
*Frequency-ranked, key-tap rhythmic offline flashcard & multi-subject study studio*

[![Release](https://img.shields.io/badge/Release-v2.3.2-2563EB?style=flat-square&logo=github)](../../releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20Android-0EA5E9?style=flat-square)](#下载即用github-releases)
[![Vocab](https://img.shields.io/badge/Built--in%20Vocab-20%2C500%2B%20Entries-10B981?style=flat-square)](#1-历年全量真题词频大词库--全量降序--多天计划双轨学习)
[![Sync](https://img.shields.io/badge/Sync-Cloud%20%2B%20LAN%20SSE-8B5CF6?style=flat-square)](#4-双引擎跨端实时同步--离线容灾)
[![License](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](LICENSE)

**[中文说明](#中文说明)** &nbsp;·&nbsp; **[English](#english)** &nbsp;·&nbsp; **[立即下载 Releases](../../releases)** &nbsp;·&nbsp; **[云同步服务端部署指南](server/DEPLOY_GUIDE.md)**

</div>

---

<div align="center">

### 📱 手机端主推：自动专注沉浸模式 × 轻透微雾暗玻 × 贴底音量条 · *Mobile Auto-Focus Zen & Crystal Glass*
<img src="assets/showcase/demo_v232_mobile_zen.gif" width="92%" alt="DingDeck Mobile Auto-Focus Zen & Crystal Glass Demo" />

<br/><br/>

### ⚡ 手机端单手音量键全盲刷 × 三级情绪化震动反馈 · *Android One-Handed Blind Study & Graded Haptics*
<img src="assets/showcase/demo_mobile_blind_study.gif" width="92%" alt="DingDeck Android Blind Study & Emotional Haptics Demo" />

<br/><br/>

### 🎬 手机端全屏电影沉浸视觉（一词一图）× 11 科全量离线刷词刷题 · *Mobile Cinema Immersive & Multi-Subject*
<img src="assets/showcase/demo_mobile_immersive.gif" width="92%" alt="DingDeck Mobile Cinema Immersive & Multi-Subject Demo" />

<br/><br/>

### 🎨 手机端可视化主页布局拖拽 × 独立震动双开关 × 夜间模式 × 六级阅读卷 · *Layout Customizer, Haptics & Reading Exam*
<img src="assets/showcase/demo_mobile_customize.gif" width="92%" alt="DingDeck Mobile Layout Customizer & Reading Exam Demo" />

</div>

---

## 中文说明

**叮卡（DingDeck）** 是一套轻量、离线优先、完全解耦的**跨端记忆与刷题引擎**：
- 所有词库与题库均采用标准开放的 JSON 数据结构，开箱内置 **1986–2026 历年全量真题词频大词库（覆盖六级卷面/听力/合并全量、四级听力全量、考研英一/英二全量）** 与 **考研数一 / 自控原理 816 / 考研政治全真题库**，同时支持图形化一键导入任意自定义词表；
- 一套源码同步构建 **Windows 原生三栏桌面端（WebView2 `.exe`）** 与 **Android 原生单手盲刷 App（`.apk`）**，并附带**零依赖 Python + SQLite 多用户云端同步服务端**（支持面向公开发布的官方公网服务及极客私有自建）。

### 下载即用（GitHub Releases）

前往 **[Releases](../../releases)** 页面直接下载最新正式版安装包（覆盖安装自动保留本地进度）：

| 平台 | 最新 Release 文件 | 核心特性 |
| :--- | :--- | :--- |
| **Windows 10/11 (x64)** | `DingDeck-v2.3.2-Windows-x64.exe` | 原生 WebView2 单窗口桌面端 · 三栏 Pro 工作台 · 专注区自由拖拽缩放 · 磁盘原子持久化 · 局域网/云端实时同步 |
| **Android 5.0+** | `DingDeck-v2.3.2-Android.apk` | 原生离线 App（桌面名：**叮卡**）· **手机自动专注模式 & 贴底音量条** · 轻透微雾暗玻 · 音量键盲刷（上键单击显隐/双击上翻）· 三级情绪化震动 |

### 核心特性与实机展示

#### 1. 历年全量真题词频大词库 × 「全量降序 / 多天计划」双轨学习
所有英语词库均基于历年真实考试语料做确定性词形还原与频次统计，按真实考频**严格降序排列**（0 缺失释义与词性），并同时提供**「全量降序连刷」**与**「每日词量分天冲刺（Day 1 ~ Day N + 隔天复习）」**两种节奏：

<div align="center">
  <img src="assets/showcase/showcase_decks_list.png" width="90%" alt="六级卷听合并全量 6958 词扫词表" />
  <p><sub>▲ 左侧上下双区独立滚动（学科与计划同屏常驻），右侧为 6,958 词「六级卷听全量」极速分页扫词表（标注卷面+听力明细频次）</sub></p>
</div>

| 分类 | 内置词库 / 题库 | 规模 | 数据来源与特色 |
| :--- | :--- | :--- | :--- |
| **精选冲刺** | **英语六级（精选 5 天）** | 800 词 + 60 僻义 | 1990–2026.06 99 套历年真题核心高频词精校双语例句 + 固定搭配 |
| **精选冲刺** | **考研英语一（精选 5 天）** | 800 词 + 50 僻义 | 1986–2026 历年全量真题核心高频词精校双语例句 + 固定搭配 |
| **全量大库** | **六级卷听全量（合并去重）** | **6,958 词** + 60 僻义 | 99 套六级卷面 + 103 套六级听力完整去重合并，标注 `卷+听` 明细频次 |
| **全量大库** | **六级全量词频** | **6,201 词** + 60 僻义 | 1990–2026.06 99 套六级历年真题全部有效词（含考纲标注与真题原句） |
| **全量大库** | **六级听力全量** | **4,503 词** | 1991–2026.06 103 套六级真题听力音频全量词（已剥离播音模板） |
| **全量大库** | **四级听力全量** | **1,992 词** | 1993–2026.06 42 套四级真题听力音频全量词（按听力考频降序） |
| **全量大库** | **英一全量词频** | **4,033 词** + 50 僻义 | 1986–2026 考研英语一历年全量真题有效词 |
| **全量大库** | **英二全量词频** | **2,259 词** | 2010–2026 考研英语二历年全量真题有效词 |
| **全科题库** | **考研数学一（301）** | 66 道全真母题 | 单选 30 / 填空 18 / 大题 18 · 离线 KaTeX 渲染 + 零基础公式提示 |
| **全科题库** | **自动控制原理（816）** | 63 道全真母题 | 单选 30 / 简答 12 / 绘图计算 21 · 内置 13 张高清工程配图与公式地图 |
| **全科题库** | **考研政治（101）** | 114 道冲刺题 | 单选 48 / 多选 51 / 分析 15 · 多选题逐项判分与考点解析 |

#### 2. 桌面端 Pro 工作台 × 自动专注模式 × 聚光灯交互式引导
电脑端同样提供完整三栏专业工作台、电影级磨砂玻璃沉浸舞台与自动进入专注沉浸模式（Zen Mode），首次启动通过聚光灯实操引导快速上手：

<div align="center">
  <img src="assets/showcase/demo_v232_desktop_zen_custom.gif" width="90%" alt="电脑端专注区自由拖拽缩放与普通模式升级演示" />
  <p><sub>▲ Windows 桌面端 v2.3.2：普通模式全面对齐沉浸式一体化大舞台，专注区固定 82%×78% 视口比例，并支持自由拖到右上角等任意角落与四角缩放</sub></p>
  <br/>
  <img src="assets/showcase/demo_zen_study.gif" width="90%" alt="桌面端自动专注沉浸模式演示" />
  <p><sub>▲ Windows 桌面端三栏 Pro 工作台：按「秒懂」自动收起四周侧栏进入专注沉浸模式（Zen Mode），按 Esc 随时展开</sub></p>
  <br/>
  <img src="assets/showcase/demo_immersive.gif" width="90%" alt="桌面端电影级沉浸视觉演示" />
  <p><sub>▲ 桌面端电影级沉浸视觉风：磨砂玻璃居中舞台 + 官方一词一图丝滑切景</sub></p>
  <br/>
  <img src="assets/showcase/demo_onboarding.gif" width="90%" alt="聚光灯交互式新手引导演示" />
  <p><sub>▲ 聚光灯实操式 6 步新手引导：支持真实点击高亮区与键盘 Space / 3 / ← 响应</sub></p>
</div>

- **自动进入专注沉浸模式（Zen Mode，双端统一默认开启）**：开始刷词/刷题后外围栏丝滑收起、中心单词区与字号同步放大；电脑端支持在设置中**自由拖动专注区到任意角落（如右上角）并拉动四角缩放尺寸**（附 `居中大屏 / 右上角 / 左下角` 预设），按 `Esc` 随时展开；
- **全键盘无鼠标盲刷**：`Space` 显隐释义 · `1/2/3` 不认识/模糊/秒懂 · `←/→` 上一词/返回 · `R` 朗读单词 · `E` 朗读例句。

#### 3. Android 单手盲刷 × 自动专注贴底音量条 × 轻透暗玻 × 三级情绪震动
- **手机端自动专注模式**：点击选项或按音量键开刷后，顶部栏、模式条、进度条与底部切科栏丝滑隐藏，**底部音量条不做隐藏并丝滑下降至屏幕最底部**，单词区与上一词自然下移贴近三键，右上角提供 `⤢ 展开菜单`（并支持按安卓返回键退出专注）；
- **轻透微雾暗玻沉浸卡**：手机沉浸模式采用通透的 `blur(6px)` 轻透晶体暗玻底板，保留背景摄影清晰层次，同时在亮色高对比照片上保证白字锐利可读；
- **物理音量键全盲刷**：音量下键 1 击秒懂 / 2 击模糊（常驻释义待续） / 3 击不认识（常驻释义+进错词本）；**音量上键单击 1 次显/隐释义来回切换，每双击 1 次零延迟上翻一词**；
- **原生低延迟 `AudioTrack` PCM 节奏音效** + 底部可拖动快捷音量条；
- **三级情绪化震动反馈（Android 原生 `VibrationEffect` 振幅波形）**：
  - **秒懂 / 答对**：短促轻快上扬双轻弹，爽脆积极；
  - **模糊**：节奏放缓、力度微降的迟滞双顿，提示略感犹豫；
  - **不认识 / 答错**：三段递减下坠长震，营造明显沉重提醒；
  - 设置页提供 **「手按屏幕选择震动」** 与 **「音量键选择震动」** 两枚独立开关，互不干扰。
- **可视化主页布局自定义**：支持实时拖拽调整三键高度与「上一词」组件顺序。

#### 4. 双引擎跨端实时同步 & Apple 风格设置中心

<div align="center">
  <img src="assets/showcase/showcase_settings_sync.png" width="90%" alt="设置中心与双引擎同步面板" />
  <p><sub>▲ Apple 风格统一圆角设置中心（含独立震动双开关）× 零配置官方云同步 / 局域网直连面板</sub></p>
</div>

- **云端账号实时同步**：默认直连官方云服务器（普通用户仅需用户名+密码即可跨网实时同步），同时在「设置 → 自建服务器连接」保留极客私有节点入口与软件内图文部署教程；
- **免网页原生局域网直连**：同 Wi-Fi 下通过 UDP 自动发现 + HTTP/SSE 实时双向合并，无需公网服务器也可在电脑与手机间毫秒级同步进度；
- **离线优先 + 本地双备份 + 三色健康灯**：头像角标绿/黄/红三色直观呈现连接与存储健康状态，弱网/断网 10 秒超时自动优雅加载本地存档并在联网后无损单调合并。

#### 5. 电影级沉浸视觉、官方下载中心与课后阅读检验卷
- **四级智能视觉引擎**：官方专属一词一图 → 按需下载的高清视觉资源包（不占主安装包体积）→ 自定义词库可选联网补图 → 24 组轻量离线精选场景优雅降级；
- **内置官方下载中心**：支持在线拉取官方扩展词库与高清视觉包，内置「航空与低空高频词 · 视觉体验包（12 词一词一图）」；
- **仿六级真题风阅读检验卷**：每组刷完或点击「阅读卷」，严格按「不认识 >> 模糊 > 秒懂」加权自动生成含 **Section A 选词填空 + Section C 仔细阅读** 的检验卷；
- **一键导入自定义词表**：内置 AI 格式转换提示词一键复制，支持粘贴或文件导入任意自定义 JSON 词表。

### 仓库目录结构

```text
DingDeck/
├─ android/                     # Android 原生壳工程 (AndroidManifest.xml + MainActivity.java)
├─ assets/                      # 应用图标 (.ico / .png) 与 README/Release 演示动图 (showcase/)
├─ data/                        # 开放式 JSON 词库、题库与下载中心目录（唯一数据源）
│  ├─ cet6.json                 # 六级精选 800 词 + 60 熟词僻义（99 套真题词频更新）
│  ├─ cet6_merged_full.json     # 六级卷面+听力合并去重全量（6,958 词）
│  ├─ cet6_full.json            # 六级历年卷面全量（6,201 词）
│  ├─ cet6_listening.json       # 六级历年听力全量（4,503 词）
│  ├─ cet4_listening.json       # 四级历年听力全量（1,992 词）
│  ├─ kaoyan_en1.json           # 考研英一精选 800 词 + 50 熟词僻义
│  ├─ kaoyan_en1_full.json      # 考研英一历年全量（4,033 词）
│  ├─ kaoyan_en2_full.json      # 考研英二历年全量（2,259 词）
│  ├─ math1.json / control816.json / politics.json
│  ├─ pack_aviation_12.json     # 官方一词一图体验词包
│  └─ store_catalog.json        # 官方下载中心与视觉资源包目录
├─ scripts/
│  ├─ build_exe.py              # 一键构建 Windows 单文件原生 .exe
│  └─ build_apk.py              # 一键编译并签名 Android .apk（无需 Gradle）
├─ server/                      # 零依赖 Python 3.9+ / SQLite WAL 多用户云同步服务端
│  ├─ dingdeck_server.py        # PBKDF2 + JWT + 单调合并 + SSE 实时推送 + 资源托管
│  ├─ Dockerfile / docker-compose.yml
│  └─ DEPLOY_GUIDE.md           # 官方公网部署与极客自建完整指南
├─ src/
│  └─ desktop_app.py            # Windows 桌面端入口（WebView2 + 磁盘持久化 + LAN 同步）
├─ web/                         # 双端响应式前端源码（HTML / CSS / JS + 离线 KaTeX）
├─ requirements.txt
├─ .gitignore
└─ LICENSE
```

### 从源码运行与自行编译

```bash
git clone https://github.com/SuperLM-Yuan/DingDeck.git
cd DingDeck
pip install -r requirements.txt

# 1. 直接从源码启动桌面端
python src/desktop_app.py

# 2. 编译 Windows 单文件原生 .exe -> dist/DingDeck-v2.3.2-Windows-x64.exe
python scripts/build_exe.py

# 3. 编译并签名 Android .apk（需安装 JDK 8+ 与 Android SDK，无需 Gradle）
#    -> dist/DingDeck-v2.3.2-Android.apk
python scripts/build_apk.py

# 4. 部署零依赖云端同步服务端（详见 server/DEPLOY_GUIDE.md）
python3 server/dingdeck_server.py --host 0.0.0.0 --port 18770
```

> 签名证书 `*.jks` 与本地配置 `android/signing.local.properties` 已被 `.gitignore` 严格排除，请自行妥善备份发布私钥以便后续覆盖升级。

### Roadmap（开发路线图）

- [x] 双端离线持久化（Windows 磁盘原子写入 + Android 原生存储 + 本地双备份健康监测）
- [x] Windows 三栏 Pro 工作台 + 自动专注沉浸模式 + 交互式聚光灯新手引导
- [x] Android 音量键 1/2/3 击盲刷 + 原生 PCM 节奏音效 + 三级情绪化震动反馈与独立双开关
- [x] 电影级沉浸视觉模式 + 按需下载官方高清视觉资源包 + 官方下载中心
- [x] 双引擎跨端实时同步（官方/自建多用户云服务器 + 免网页局域网 UDP 自动发现直连）
- [x] 历年全量真题词频大词库（六级卷听合并 6,958 词 / 六级卷面 / 四六级听力 / 考研英一英二）
- [x] 课后仿六级真题风阅读检验卷 + 图形化 AI 自定义词表导入
- [ ] 官方公网云服务器正式上线与词库云端 OTA 热更新（免重装安装包拉取新词库）
- [ ] 官方 1,310+ 词高清「一词一图」视觉记忆资源包正式发布
- [ ] 客观/主观自定义题库图形化导入

---

## English

**DingDeck (叮卡)** is a lightweight, offline-first, fully decoupled **cross-platform flashcard and multi-subject exam studio**:
- Every vocabulary deck and question bank uses a clean, open JSON schema. It ships out of the box with **full-history frequency-ranked past-exam vocabulary decks (1986–2026 across CET-6 written/listening/merged, CET-4 listening, and Kaoyan English I & II)** plus structured multi-subject exam banks (Math I, Automatic Control 816, Politics), and supports one-click GUI import of custom decks.
- One unified codebase compiles both a **native 3-column Windows Desktop Studio (WebView2 `.exe`)** and a **native one-handed Android Offline App (`.apk`)**, alongside a **zero-dependency Python + SQLite multi-user cloud sync server** ready for both public release hosting and private self-hosting.

### Ready-to-Run Downloads (GitHub Releases)

Grab the latest builds from **[Releases](../../releases)** (in-place upgrades automatically preserve all local study progress):

| Platform | Latest Release Binary | Highlights |
| :--- | :--- | :--- |
| **Windows 10/11 (x64)** | `DingDeck-v2.3.2-Windows-x64.exe` | Native single-window WebView2 app · 3-column Pro studio · Customizable draggable/resizable Zen stage · Atomic disk persistence · Cloud & LAN sync |
| **Android 5.0+** | `DingDeck-v2.3.2-Android.apk` | Native offline app · **Mobile Auto-Focus Zen Mode with pinned bottom volume slider** · Light-frosted crystal glass · Volume-key blind study (Up: 1-tap toggle / 2-tap prev) · Graded emotional haptics |

### Key Features

#### 1. Full-History Frequency-Ranked Decks × Dual Study Modes
All English decks are built via deterministic lemmatization and frequency counting over decades of real past exam papers and listening recordings (strictly sorted descending by real exam frequency, 0 missing definitions/POS), supporting both **Continuous Full-Frequency Descending** mode and **Multi-Day Paced Sprint Plans (`Day 1 – Day N` with next-day review)**:

| Category | Built-In Deck / Bank | Size | Corpus & Details |
| :--- | :--- | :--- | :--- |
| **Curated Sprint** | **CET-6 Curated (5-Day)** | 800 words + 60 polysemy | Top high-yield core words re-ranked across 99 papers (1990–2026.06) with bilingual exam sentences & collocations |
| **Curated Sprint** | **Kaoyan EN1 Curated (5-Day)** | 800 words + 50 polysemy | Top high-yield core words re-ranked across full history (1986–2026) with bilingual exam sentences & collocations |
| **Full-History** | **CET-6 Merged (Paper + Listening)** | **6,958 words** + 60 polysemy | Deduplicated union of 99 CET-6 written papers + 103 listening sets with combined frequency breakdown |
| **Full-History** | **CET-6 Complete Frequency** | **6,201 words** + 60 polysemy | All valid words from 99 CET-6 written papers (1990–2026.06) with syllabus tags & real exam quotes |
| **Full-History** | **CET-6 Listening Complete** | **4,503 words** | All valid words from 103 CET-6 listening audio sets (1991–2026.06), announcer boilerplate stripped |
| **Full-History** | **CET-4 Listening Complete** | **1,992 words** | All valid words from 42 CET-4 listening audio sets (1993–2026.06), descending by listening frequency |
| **Full-History** | **Kaoyan EN1 Complete** | **4,033 words** + 50 polysemy | All valid words across 1986–2026 Kaoyan English I past exams |
| **Full-History** | **Kaoyan EN2 Complete** | **2,259 words** | All valid words across 2010–2026 Kaoyan English II past exams |
| **Exam Banks** | **Kaoyan Math I (301)** | 66 curated problems | Choice / Fill-in / Proof · Offline KaTeX math rendering & step-by-step hints |
| **Exam Banks** | **Automatic Control (816)** | 63 curated problems | Choice / Short-answer / Bode & root-locus plots · 13 bundled engineering diagrams & cheatsheet |
| **Exam Banks** | **Kaoyan Politics (101)** | 114 sprint items | Single-choice / Multi-choice / Essay with item-by-item scoring |

#### 2. Cinema Immersive Visual Mode & Official Download Center
- **Dual Visual Themes**: Switch between Minimalist Card Style and Cinema Immersive Mode (desktop frosted-glass center stage + full-bleed mobile canvas).
- **4-Tier Visual Engine**: Direct per-word official art → on-demand downloadable HD visual resource packs (keeping core installers lightweight) → optional online fallback for custom decks → 24 curated offline fallback scenes.
- **Built-In Official Download Center**: Discover and install official extension packs & visual packs directly inside the app (includes a ready-to-try 12-word Aviation one-word-one-image showcase deck).

#### 3. Refined Desktop & Mobile Ergonomics
- **Windows Desktop Pro Studio**:
  - Independent **split-scroll sidebar** (subjects + study plans visible simultaneously) and clickable **Recent Study History** rail;
  - **Auto-Focus Zen Mode & Free Drag/Resize Customizer**: Scales proportionally (`82vw × 78vh` default) across any window/monitor size with unified Classic & Immersive stage framing, and lets you freely drag the study box to any corner (e.g., top-right) and resize via 4 corner handles (`Esc` to restore);
  - **Full Keyboard Workflow**: `Space` reveal/hide · `1/2/3` Unknown/Fuzzy/Known · `←/→` previous/return · `R` pronounce word · `E` pronounce sentence;
  - **Interactive Spotlight Onboarding**: Coach-mark guided tour responding to real taps/keys, persisted once completed and replayable from Settings.
- **Android One-Handed Blind-Study App**:
  - **Mobile Auto-Focus Zen Mode & Crystal Smoke Glass**: Starting study hides top chrome and bottom subject tabs while gliding the volume bar cleanly to the bottom edge; light-frosted `blur(6px)` crystal glass ensures crisp readability over vivid photography;
  - **Physical Volume-Key Controls**: Volume-Down 1-tap Known / 2-tap Fuzzy (hold definition) / 3-tap Unknown (hold + wrong deck); **Volume-Up 1-tap toggles reveal/hide, and every double-tap instantly flips back one previous word**;
  - **Native `AudioTrack` Low-Latency PCM Rhythm SFX** + draggable bottom media volume slider;
  - **Graded Emotional Haptic Feedback (Native Android Waveforms)**:
    - **Known / Correct**: Crisp, upbeat double bounce;
    - **Fuzzy**: Slower, gently decaying double pulse;
    - **Unknown / Wrong**: Heavy, descending three-beat sigh;
    - Independent Settings switches for **On-Screen Touch Haptics** and **Volume-Key Haptics**.
  - **Live Homepage Layout Customizer**: Drag to reposition the 3-button dock height and swap component order in real time.

#### 4. Dual-Engine Real-Time Sync & Offline Resilience
- **Cloud Account Sync**: Connects to the built-in official cloud server by default (username + password only), while preserving a dedicated Settings sub-page and in-app illustrated deployment guide for self-hosted private servers.
- **Browser-Free Native LAN Sync**: Automatic UDP LAN discovery + HTTP/SSE conflict-free monotonic merge between Windows and Android over the same Wi-Fi—zero external server required.
- **Offline-First & 3-Color Health Indicator**: Dual local + cloud persistence with green/yellow/red avatar status dot and 10-second weak-network fallback to local storage.

#### 5. Post-Session Reading Comprehension Exam & Custom AI Deck Import
- **Weighted CET-6 Style Reading Exam**: Generates Section A (Banked Cloze) + Section C (Careful Reading) prioritizing your `Unknown >> Fuzzy > Known` words.
- **One-Click Custom Deck Import**: Includes a copyable AI formatting prompt to convert any raw word list into a DingDeck JSON deck via clipboard or file upload.

### Build & Run from Source

```bash
git clone https://github.com/SuperLM-Yuan/DingDeck.git
cd DingDeck
pip install -r requirements.txt

# 1. Run Desktop Studio directly from source
python src/desktop_app.py

# 2. Build standalone Windows .exe -> dist/DingDeck-v2.3.2-Windows-x64.exe
python scripts/build_exe.py

# 3. Compile & sign Android .apk (requires JDK 8+ & Android SDK; no Gradle needed)
#    -> dist/DingDeck-v2.3.2-Android.apk
python scripts/build_apk.py

# 4. Run zero-dependency multi-user cloud sync server (see server/DEPLOY_GUIDE.md)
python3 server/dingdeck_server.py --host 0.0.0.0 --port 18770
```

> Release signing keystores (`*.jks`) and `android/signing.local.properties` are strictly gitignored. Back up your release keystore safely to enable seamless in-place APK upgrades.

### Roadmap

- [x] Dual-platform offline persistence (atomic disk writes + Android local storage + storage health checks)
- [x] Windows 3-column Pro studio + Auto-Focus Zen Mode + interactive spotlight onboarding
- [x] Android volume-key blind study + native PCM SFX + graded emotional haptics with independent touch/volume-key switches
- [x] Cinema Immersive Visual Mode + on-demand HD visual pack downloader + Official Download Center
- [x] Dual-engine real-time sync (multi-user cloud server + browser-free UDP/SSE LAN sync)
- [x] Full-history past-exam frequency decks (CET-6 merged 6,958 / written / CET-4 & CET-6 listening / Kaoyan EN1 & EN2)
- [x] Weighted post-group reading comprehension exam + GUI custom deck importer
- [ ] Official public cloud server launch & cloud OTA deck hot-updates (update decks without reinstalling)
- [ ] Official 1,310+ word HD one-word-one-image visual memory pack release
- [ ] GUI importer for custom objective/subjective quiz banks

---

## License

[MIT License](LICENSE)
