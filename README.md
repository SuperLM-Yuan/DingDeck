<div align="center">

<img src="assets/app_icon.png" width="96" height="96" alt="叮卡 DingDeck">

# 叮卡 DingDeck · 全科词题速刷台

[![Version v2.7.1](https://img.shields.io/badge/Version-v2.7.1-2563EB?style=flat-square&logo=github&logoColor=white)](#download)
[![Platform Android and Windows](https://img.shields.io/badge/Platform-Android%20%7C%20Windows-0EA5E9?style=flat-square)](#download)
[![Blueprint Graph](https://img.shields.io/badge/AI%20Graph-Blueprint%20Canvas-6366F1?style=flat-square)](#blueprint)
[![Interactive Visualizers](https://img.shields.io/badge/Visualizers-Math%20%7C%20Control%20%7C%20Politics-DB2777?style=flat-square)](#visualizers)
[![Dynamic SRS](https://img.shields.io/badge/SRS-Ebbinghaus%20Dual%20Mode-F97316?style=flat-square)](#srs-xp)
[![Vocab 27,546 entries](https://img.shields.io/badge/Vocab-27%2C546%20Entries-10B981?style=flat-square)](#decks)
[![Sync Cloud and LAN](https://img.shields.io/badge/Sync-Cloud%20%2B%20LAN-8B5CF6?style=flat-square)](#sync)
[![License MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](LICENSE)

**跟着叮卡刷完一套题库或一本教材，就等于真正学透整本书——比自己硬翻纸质书效率更高、记得更牢。**<br>
*Finish a deck or textbook inside DingDeck and truly master the entire book — faster, deeper, and far more interactive than passive page-flipping.*

**[📥 下载安装](#download)** · **[🌅 每日启程](#daily-brief)** · **[🕸️ 蓝图图谱](#blueprint)** · **[📐 交互图解](#visualizers)** · **[🧠 记忆曲线与XP](#srs-xp)** · **[📚 教材与扫描OCR](#materials)** · **[✍️ 手写草稿](#ink)** · **[🛠️ 源码构建](#build)** · **[🌐 English](#english)**

</div>

---

## 💡 为什么用叮卡比自己硬翻书效率更高？

自己啃教材、刷真题常常卡在四个痛点：**找不到章节前后联系、公式原理抽象难懂、刷完三天全忘、学了多少心里没底**。叮卡把整套学习闭环装进一个全离线、跨平台的速刷工作台：

- **学完即掌握**：把任意教材（文字 PDF / 扫描件 PDF / Word / Markdown）或真题试卷导入成可交互的知识卡与题库，**跟着系统按记忆曲线走完一轮，就等于把整本书的核心概念、公式推导与高频考点全部内化**。
- **把抽象公式画成能拖动的图**：高数泰勒展开/函数极值、自控原理传递函数/s 平面极点/阶跃响应、政治核心概念模型……边看解析边拖参数滑块，一眼看懂本质。
- **科学记忆曲线 + 自动排期 + 智能回炉**：严格基于真实已学记录动态计算每日复习量（艾宾浩斯 `1 / 3 / 7 / 15 / 30` 天间隔），错词错题自动插队回炉，彻底告别机械死记。
- **游戏化经验与熟练度晋升**：记录每一个知识点的「遇见」「直答命中」与「实战使用」经验值（XP），从 **初识 → 拾光 → 进阶 → 精通 → 卓越 → 星耀** 六阶升级，学习成果肉眼可见。
- **一键自动出卷检验**：英语刷完词汇后，系统按遗忘曲线动态推荐或随时一键生成「选词填空 + 仔细阅读」专属真题风阅读检验卷，在真实语境里彻底焊死记忆。

---

<a id="download"></a>

## 📥 下载与升级（v2.7.1）

前往 [GitHub Releases](https://github.com/SuperLM-Yuan/DingDeck/releases) 展开 **v2.7.1 → Assets**，按设备下载安装包。日常背词、刷题、手写草稿、动态可视化图解、记忆曲线规划与本地制卡均支持 **100% 离线运行**。

| 平台 | 安装包 | 说明 |
| --- | --- | --- |
| **Windows 10 / 11 (x64)** | `DingDeck-v2.7.1-Windows-x64.exe` | 绿色单文件，放进可写目录双击即用。原生 WebView2 窗口，进度自动持久化至同目录 `user_progress.json`。 |
| **Android 手机 / 平板** | `DingDeck-v2.7.1-Android.apk` | 安装后打开「叮卡」。支持侧边音量键单手盲刷、手写笔压感草稿与多文件教材导入。 |

> **升级提示**：升级前建议在「设置 → 全科进度备份与恢复」导出 JSON 备份。Windows 关闭旧进程后直接替换 EXE（保留同目录 `user_progress.json`）；Android 直接覆盖安装即可保留全部进度。自建云同步服务端请同步参考 [部署指南](server/DEPLOY_GUIDE.md)。

---

<a id="daily-brief"></a>

## 🌅 每日启程卡 · 防上课社死静音启动 & 丝滑进入专注模式

每次打开叮卡不再直接弹出单词、**绝对不会突然外放发音**（彻底避免在教室/图书馆忘记静音的尴尬）。启程卡完整覆盖刷词/刷题区，先汇总今日计划与昨日战果，点击蓝底 **`立即开刷 →`** 或按下手机**音量下键** / 电脑 **Enter** 后，**先丝滑收起侧栏/上下栏进入专注模式 → 再将启程卡向左滑出并推入首张词题卡**！

<table>
  <tr>
    <td width="38%" align="center">
      <img src="assets/showcase/demo_v271_daily_brief_mobile.gif" width="290" alt="手机端每日启程卡：展示今日已刷战果、昨日记录、每日正能量资讯，点击立即开刷先进入专注模式再左滑切入首个单词">
      <br><sub><b>手机端实录</b> · 静音护航 → 先专注 → 左滑开刷</sub>
    </td>
    <td width="62%" valign="top">

### 启程卡核心细节
- **🔇 防社死静音护航**：启动零自动发音；右上角内置一键静音开关（`🔊 65% · 点此静音`），上课前一键静音再开刷。
- **⚡ 智能识别同日多次打开**：
  - **今日首开**：清晰呈现当前学科今日待刷计划（复习 + 新学进度条）与昨日战绩、连续打卡天数。
  - **第 2 / 3 / 4 次打开**：顶部自动亮出 **`⚡ 今日已刷战果`**（实时统计稍早刷过的词/题数及对应学科），同时完整保留昨日记录。
- **🌍 每日实时正能量资讯 / 课间轻幽默**：每次打开自动轮换一条经过正面筛选的实时简讯、学习打气话或趣味彩蛋，支持点 `↻ 换一条` 随时切换。
- **🎮 盲操作一键开刷**：手机支持直接按**音量下键**、电脑支持按 **Enter / 空格**确认开刷，先丝滑切入专注沉浸模式，再左滑翻出第一张词卡/题目。

    </td>
  </tr>
</table>

---

<a id="blueprint"></a>

## 🕸️ AI 智能学习路径 & 游戏引擎蓝图风关联图谱（BYOK）

导入任意试卷或题库后，绑定你的个人 AI API Key（支持 DeepSeek、通义千问、Kimi、OpenAI、Gemini 及本地 Ollama 等，新增**一键拉取模型列表 + 实时测试连接**），系统自动通读整套题库，生成**跨章节知识关联图谱 + 三阶段通关路径 + KaTeX 高频公式避坑卡**。

<p align="center">
  <img src="assets/showcase/demo_v271_blueprint_graph.gif" width="100%" alt="电脑端 AI 学习路径与蓝图风关联图谱：默认折叠防误触，展开后支持节点高亮、滚轮缩放、拖拽平移与 FLIP 动效全屏大图">
  <br><sub><b>游戏引擎节点编辑器手感</b> · 默认折叠防滚屏误触 · 滚轮指向缩放 / 手机双指捏合缩放 · 360° 拖拽平移 · 一键全屏大图</sub>
</p>

- **默认折叠零误触**：双端进入「学习路径」时图谱卡片默认折叠为单行标题栏，上下翻阅路径与公式卡完全不会误触画布；点击标题栏即丝滑展开。
- **蓝图画布全交互**：电脑端自动收起右侧无关仪表栏释放大视野，宽屏下启用「左图谱 + 右节点检视器」双栏布局；支持**电脑滚轮指向缩放 / 手机双指捏合缩放**、**360° 自由拖拽平移**、双击空白复位与带 FLIP 缩放动效的 **`⤢ 全屏大图`**。
- **无 Key 也可离线用**：未绑定 AI 时仍提供本地自动归类的考点与题号索引兜底。

---

<a id="visualizers"></a>

## 📐 全科交互式动态可视化图解 · 拖滑块一眼看懂原理

告别静态枯燥的文字解析！在**刷题解析、扫卷模式、教材知识卡与成就墙**中，叮卡为数学、自动控制原理与政治等学科内置了丰富的零依赖交互式可视化图解：

<p align="center">
  <img src="assets/showcase/demo_v271_visual_demos.gif" width="100%" alt="全科交互式原理图解：考研数一泰勒多项式逼近动态曲线与自控原理 816 闭环传递函数、s 平面极点与阶跃响应联动">
  <br><sub><b>左 / 上</b>：考研数一「泰勒展开逼近 eˣ」实时拖阶看误差收敛 · <b>右 / 下</b>：自控 816「闭环传函 + s 平面极点 + 阶跃响应」拖增益 K 实时看超调变化</sub>
</p>

- **考研数学（高数 / 线代 / 概率）**：内置安全零 `eval` 数学表达式解析器，自动识别题目中的单/双函数极值、导数割线逼近切线（见下方成就墙互动）、泰勒多项式逼近误差等，边拖滑块边看数值与曲线同步变化。
- **自控原理 816**：动态闭环传递函数方框图 + s 平面极点轨迹 + 时域阶跃响应超调量 + Bode 折线斜率实时联动。
- **考研政治与文科概念**：剩余价值分解、活的灵魂三角、中国式现代化星图、量变质变、主次矛盾与重大历史时间轴可视化。

---

<a id="srs-xp"></a>

## 🧠 真实动态记忆曲线（SRS）· 自适应阅读卷 · 知识点经验等级晋升

<p align="center">
  <img src="assets/showcase/demo_v271_srs_reading_xp.gif" width="100%" alt="首次启动双模式学习计划选择、一键生成真题风英语阅读检验卷、学习战绩成就墙查看知识点 XP 经验与记忆曲线">
  <br><sub><b>三合一核心闭环</b> · ① 首次启动双模式动态引导 → ② 艾宾浩斯自适应英语阅读卷一键生成 → ③ 成就墙知识点 XP 熟练度晋升与记忆等级</sub>
</p>

### 1. 真实动态记忆曲线与双模式自动规划
- **拒绝虚假复习数**：每个词库/题库的 `Day X` 复习量完全依据你真实已学的 SRS 到期记录动态计算，绝不预先编造未来复习任务；连贯答对自动拉长间隔（**`1 → 3 → 7 → 15 → 30 天`**），标「模糊 / 不认识」或答错自动在队列中 **4 / 9 张后回炉重测**并缩短下次复习间隔。
- **双模式随心选**（首次打开配有动画对比引导，也可按单个学科独立切换，侧栏/顶栏一键 **`＋ 加入计划`**，刷完全库弹出 **`退出学习计划`**）：
  - **自由记忆模式（推荐·无焦虑）**：设定每日新学量，复习量随真实已学自然浮现，不锁过去、不产生延期压力，支持自由补刷或加练。
  - **严格顺延打卡模式（考前冲刺）**：设定目标天数，系统自动均分新学任务并按完成度呈现 **红（<50%）/ 黄（≥50%）/ 绿（100%）** 三色进度；未满额的新词自动向后顺延并在计划末尾生成橙色虚线「延」天。

### 2. 艾宾浩斯自适应英语阅读检验卷
- 告别死板的“固定满 30 词才能做卷”！系统根据你当日及历史错词、模糊词和低记忆阶段词汇量**自动动态设定最佳出卷阈值**（12 / 16 / 20 / 24–30 词）。
- 阅读卷页面常驻 **`⚡ 直接生成阅读卷`** 按钮：随时想练立刻成卷（含 **Section A 选词填空 Banked Cloze + Section B 仔细阅读**），当日词汇不足时自动优先回填历史错词、模糊词与临近遗忘词，在真题语境中完成二次巩固。

### 3. 游戏化知识点经验值（XP）与六阶熟练度体系
叮卡将**题目涉及的考点**与**你解题实际用到的方法**分开计分，在「学习战绩 → 成就墙」中跨试卷累计成长，并展示每个知识点的 **`记忆 Lv.X · N天后复`** 专属倒计时与动态原理图：

| 行为类型 | 经验值奖励 | 触发逻辑 |
| --- | ---: | --- |
| **遇见（Seen）** | **`+3 XP`** | 题目涉及该知识点，完成作答或导入即沉淀记录。 |
| **直答命中（Hit）** | **`+2 XP`** | 未写过程直接选对客观题（答错不加直答分）。 |
| **实战使用（Used）** | **`+5 XP`** | 在解题过程或手写草稿中真实运用了该方法（答错同样记录思考价值，并替代直答分）。 |

> **六阶熟练度勋章**：**初识**（0 XP）→ **拾光**（8 XP）→ **进阶**（24 XP）→ **精通**（56 XP）→ **卓越**（112 XP）→ **星耀**（200 XP）。

---

<a id="materials"></a>

## 📚 把整本教材 & 扫描件 PDF 变成「刷完即通关」的知识卡库

<p align="center">
  <img src="assets/showcase/demo_v270_book.gif" width="100%" alt="导入教材生成概念、公式、定理与例题知识卡，翻面核对原文并从教材目录发起已学自测">
  <br><sub><b>从一整本书到每日知识卡</b> · 概念/公式/定理/例题自动切片 · 原文覆盖率核查 · 分章节已学自测</sub>
</p>

| 导入资料 | 支持格式与亮点 | 叮卡帮你做什么 |
| --- | --- | --- |
| **教材制卡（含扫描件 OCR）** | 文字 PDF、**拍照扫描版图片 PDF（视觉 AI 识别）**、DOCX、TXT、Markdown；**支持 Android / 桌面多选文件批量导入** | 自动拆分为概念卡、挖空卡、公式卡、定理证明与例题卡；卡片可随时回看教材原文，目录实时统计**原文覆盖率**并支持**章节/已学自测**。 |
| **真题与模拟卷导入** | 试题文本、Word `.docx`、Excel `.xls/.xlsx`、AI 结构化 JSON | 自动拆分单选/多选/填空/简答/大题，提取答案、解析与知识点；支持**扫卷模式**按题型/试卷速览检索。 |
| **自定义英语词表** | 标准 JSON 词表（内置一键复制 AI 转换指令） | 立即解锁刷卡、四选一、扫词表排序联动、自适应阅读卷与双模式 SRS 计划。 |

---

<a id="ink"></a>

## ✍️ 边读题边手写草稿 & AI 识别笔迹涨经验

<p align="center">
  <img src="assets/showcase/demo_v270_ink.gif" width="100%" alt="在考研数一题目旁展开手写草稿推导，作答后收起草稿无缝回到专注模式">
  <br><sub>左题右写，支持触控笔压感与单指拖动画布；接入视觉模型后可一键「识别笔迹」自动将推导用到的方法计入成就墙 +5 XP。</sub>
</p>

<details>
<summary>展开查看：手写识别涨经验实录 & 更多旧版交互演示（音量键盲刷 / 电影沉浸 / 桌面专注区自定义）</summary>

<p align="center">
  <img src="assets/showcase/demo_v270_ink_xp.gif" width="100%" alt="手写推导泰勒展开并识别笔迹，成就墙经验从 3 XP 升至 8 XP 晋升拾光">
</p>

- **更多特色演示**：[导数动态图解](assets/showcase/demo_v270_graph.gif) · [手机音量键盲刷](assets/showcase/demo_mobile_blind_study.gif) · [电影沉浸模式](assets/showcase/demo_mobile_immersive.gif) · [桌面专注区自由拖拽缩放](assets/showcase/demo_v232_desktop_zen_custom.gif) · [整卡 PPT 推入动效](assets/showcase/demo_v240_mobile_ppt_motion.gif) · [扫词表升降/乱序同步](assets/showcase/demo_v240_sort_sync.gif)

</details>

---

<a id="decks"></a>

## 🎯 内置词库、题库与电竞级盲刷快捷键

**8 个英语词库（27,546 条高频词汇）· 3 个全真学科题库（243 题含离线 KaTeX 与题图）**

| 分类 | 内置内容 |
| --- | --- |
| **英语六级 CET-6** | 精选 800 词（含 60 组熟词僻义）、卷听合并全量 6,958 词、卷面全量 6,201 词、听力全量 4,503 词 |
| **英语四级 CET-4** | 听力真题全量 1,992 词 |
| **考研英语** | 英一精选 800 词、英一全量 4,033 词、英二全量 2,259 词 |
| **考研学科题库** | 考研数一（66 题）、自控原理 816（63 题）、考研政治（114 题） |

| 核心动作 | Windows 电竞快捷键 | Android 侧边音量键盲刷 |
| --- | --- | --- |
| **启程卡立即开刷** | `Enter` 或 `Space` | 音量下键任意按 |
| **秒懂 / 模糊 / 不认识** | `E` / `W` / `Q` | 音量下键 单击 / 双击 / 三击 |
| **展开或隐藏释义** | `S` 或 `Space` | 音量上键 单击 |
| **上翻回看 / 下翻一词** | `A` / `D`（`G` 回到最新词） | 音量上键 双击 / 三击 |
| **读词 / 读例句 / 撤回 / 侧栏** | `R` / `F` / `Z` / `Esc` | 支持分级震动开关与动效总开关 |

---

<a id="sync"></a>

## ☁️ 离线优先、跨端同步与隐私说明

- **离线本地存储**：Windows 持久化至同目录 `user_progress.json`，Android 持久化至应用原生存储，支持随时导出/恢复 JSON 备份。
- **双模式跨端同步**：支持 **Windows 局域网扫码直连** 与 **自建云同步服务**（Python + SQLite，零外部依赖，[部署指南](server/DEPLOY_GUIDE.md)），导入的题库、教材卡片与学习记录均可同步。
- **自带密钥（BYOK）安全**：个人 AI API Key 仅加密保存在本机，不随同步数据上传，可随时一键断开清除；支持在配置页一键拉取可用模型列表并实测连通性。

---

<a id="build"></a>

## 🛠️ 从源码运行与构建

需要 Python 3.10+：

```bash
git clone https://github.com/SuperLM-Yuan/DingDeck.git
cd DingDeck
python -m pip install -r requirements.txt
python src/desktop_app.py
```

| 目标 | 构建命令 | 说明 |
| --- | --- | --- |
| **Windows x64 EXE** | `python scripts/build_exe.py` | PyInstaller 编译单文件输出至 `dist/`，支持 `--smoke-test` 自检。 |
| **Android APK** | `python scripts/build_apk.py` | 配置 `JAVA_HOME` 与 `ANDROID_HOME` 后直接调用 Build Tools 编译签名输出至 `dist/`。 |
| **自建同步服务端** | `python server/dingdeck_server.py --host 127.0.0.1 --port 18770` | 轻量化 Python + SQLite 服务，Docker 配置见 [server/DEPLOY_GUIDE.md](server/DEPLOY_GUIDE.md)。 |

---

<a id="english"></a>

## 🌐 English Documentation

### Why DingDeck Beats Passive Textbook Reading

**DingDeck (`叮卡·全科词题速刷台`)** is an offline-first, cross-platform flashcard, exam-sprint, and interactive knowledge mastery studio for **Windows** and **Android**. Our core philosophy is simple: **finishing a deck or imported textbook inside DingDeck means truly mastering the entire book — faster, deeper, and with far better retention than passively flipping pages.**

- **Turn Any Textbook or Exam into a Mastery Loop**: Import text PDFs, **scanned image-based PDFs (via Vision AI OCR)**, DOCX, Excel, TXT, or Markdown with multi-file batch selection. Every chapter is sliced into interactive recall cards with original-passage verification, coverage tracking, and chapter self-tests.
- **Silent Classroom-Safe Daily Briefing (`v2.7.1`)**: Never blasts accidental TTS audio on startup. Shows Today's Plan, Earlier Today's Progress (on 2nd/3rd/4th opens), Yesterday's Recap & Streak, and a Positive Daily Digest. Tap **Start Now** (or press **Volume Down** / **Enter**) to smoothly enter Focus Mode first, then slide left cleanly into Card #1.
- **AI Learning Path & Game-Engine Blueprint Knowledge Graph (BYOK)**: Connect any OpenAI-compatible provider (DeepSeek, Qwen, Kimi, OpenAI, Gemini, local Ollama — with one-click `/models` auto-fetch & live connection test) to synthesize a structured **interactive cross-chapter dependency graph**, 3-stage roadmap, and KaTeX formula/pitfall cheat sheet. Collapsed by default to prevent scroll hijacking; supports **cursor-anchored wheel zoom** (Desktop), **2-finger pinch-to-zoom** (Mobile), **360° drag-to-pan**, and **FLIP-animated fullscreen mode**.
- **Interactive Multi-Subject Concept Visualizers**: Built directly into quiz explanations, textbook cards, scan mode, and the Achievement Wall — explore Calculus Taylor series / function extrema / secant-to-tangent curves, Control Systems 816 closed-loop block diagrams / s-plane poles / step response overshoot, and conceptual timelines by dragging real-time sliders.
- **Real-Data Dynamic Ebbinghaus SRS & Dual Schedule Modes**: Zero fabricated future review counts — daily reviews are computed strictly from real studied SRS due dates (`1 → 3 → 7 → 15 → 30 days`), with automatic wrong-item re-queuing (`4 / 9 cards`). Choose between **Free Memory Mode** (stress-free, no locked days) and **Strict Rollover Mode** (exam countdown with auto-rollover extension days) right from the animated first-run chooser.
- **Adaptive Reading Exam Auto-Generator**: Dynamically adapts English reading paper thresholds based on your forgetting-curve telemetry (`wrong` / `fuzzy` / low-stage words), plus an always-available **Generate Reading Exam Now** button with smart historical backfill (Banked Cloze + Careful Reading).
- **Gamified Knowledge Mastery & XP Progression**: Separates *Encountered* (`+3 XP`), *Direct Hit* (`+2 XP`), and *Active Method Usage* (`+5 XP`, including AI-recognized handwritten derivations!) across 6 mastery ranks (**Novice → Glimmer → Adept → Master → Virtuoso → Radiant**: `0 / 8 / 24 / 56 / 112 / 200 XP`), complete with per-topic SRS memory level & next-review countdowns on the Achievement Wall.

### Download & Install (`v2.7.1`)

Go to **[GitHub Releases](https://github.com/SuperLM-Yuan/DingDeck/releases)** → **v2.7.1 → Assets**:
- **Windows 10/11 (x64)**: `DingDeck-v2.7.1-Windows-x64.exe` (portable WebView2 desktop app; progress saved locally to `user_progress.json`).
- **Android**: `DingDeck-v2.7.1-Android.apk` (offline native storage, volume-key blind study, stylus/touch sketchpad, multi-file picker).

> **Back up before upgrading**: Export your JSON backup in **Settings → Backup & Restore**. AI API keys and handwriting strokes stay strictly local on-device and are never uploaded during sync.

### Built-in Content & Controls
- **8 English Vocab Decks (27,546 entries)**: CET-6 Core 800, CET-6 Paper+Listening Merged 6,958, CET-6 Paper Full 6,201, CET-6 Listening 4,503, CET-4 Listening 1,992, Kaoyan English I Core 800, Kaoyan English I Full 4,033, Kaoyan English II Full 2,259.
- **3 Exam Question Banks (243 questions)**: Kaoyan Math I (66), Automatic Control Systems 816 (63), Politics (114), all with offline KaTeX & figures.
- **Desktop Shortcuts**: `Q / W / E` (Hard / Fuzzy / Easy), `A / D` (Prev / Next history), `S / Space` (Flip), `R / F` (Speak word / sentence), `G` (Jump to latest), `Z` (Undo), `Esc` (Toggle rails).
- **Android Volume-Key Blind Study**: Vol-Down `1x / 2x / 3x` (Easy / Fuzzy / Hard, or confirm Daily Briefing); Vol-Up `1x / 2x / 3x` (Flip / Prev / Next).

---

## 📄 License

[MIT License](LICENSE) · Bundled document readers and character maps carry their own licenses in [web/vendor/import](web/vendor/import).
