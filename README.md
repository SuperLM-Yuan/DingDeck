<div align="center">

<img src="assets/app_icon.png" width="96" height="96" alt="叮卡 DingDeck">

# 叮卡 DingDeck · 全科词题速刷台

[![Version v2.8.0](https://img.shields.io/badge/Version-v2.8.0-2563EB?style=flat-square&logo=github&logoColor=white)](#download)
[![Platform Windows | Android | Tablet](https://img.shields.io/badge/Platform-Windows%20%7C%20Android%20%7C%20Tablet-0EA5E9?style=flat-square)](#download)
[![3D Spatial Visuals](https://img.shields.io/badge/3D%20Visuals-Orbit%20%2B%20Slice%20Canvas-06B6D4?style=flat-square)](#visualizers)
[![Paper Handwriting](https://img.shields.io/badge/Tablet-Paper%20Handwriting%20%2B%20Split%20Vocab-14B8A6?style=flat-square)](#tablet)
[![Mastery Vault](https://img.shields.io/badge/Achievement%20Wall-Independent%20Vault%20%2B%206--Tier%20Gates-10B981?style=flat-square)](#srs-xp)
[![Blueprint Graph](https://img.shields.io/badge/AI%20Graph-Blueprint%20Canvas-6366F1?style=flat-square)](#blueprint)
[![Vocab 36,214 Full All-1](https://img.shields.io/badge/Vocab-36%2C214%20Full%20All--1-F97316?style=flat-square)](#decks)
[![Offline AI Deep-Dive](https://img.shields.io/badge/Offline%20Dict-100%25%20AI%20Deep--Dive-8B5CF6?style=flat-square)](#cognitive-engine)
[![License MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](LICENSE)

**跟着叮卡刷完一套题库或一本教材，就等于真正学透整本书——比自己硬翻纸质书效率更高、记得更牢。**<br>
*Finish a deck or textbook inside DingDeck and truly master the entire book — faster, deeper, and far more scientific than passive page-flipping.*

**[📥 下载安装](#download)** · **[🧠 认知记忆引擎](#cognitive-engine)** · **[🔀 混合刷与三方案选答](#controls)** · **[📱 扫卷手写与平板分栏](#tablet)** · **[🌅 每日启程](#daily-brief)** · **[🕸️ 蓝图图谱](#blueprint)** · **[🧊 2D/3D交互图解](#visualizers)** · **[🏆 独立知识库与成就墙](#srs-xp)** · **[📚 资料导入与OCR](#materials)** · **[🌐 English](#english)**

</div>

---

## 💡 为什么用叮卡比自己硬翻书效率更高？

自己啃教材、刷真题常常卡在五大痛点：**翻答案产生“假会”错觉、找不到章节前后联系、公式原理抽象难懂、刷完三天全忘、学了多少心里没底**。叮卡把整套认知科学学习闭环装进一个全离线、跨平台的速刷工作台：

- **打破「熟练错觉」的双阶提示 + 100% 离线 AI 深度精讲词典卡 + 后台静默防自欺巩固**：基于认知心理学「脚手架提取（Scaffolding Retrieval）」与「必要难度（Desirable Difficulties）」，轻点词卡只先展真题英文语境提示（绝不误触剧透中文），点击专设 **`展开完整释义 ↓`** 即刻 0ms 离线秒开旗舰 7 分区词典卡（含全 9 套官方词库 **100% 预生成内嵌的 `qwen3.8-flash` AI 深度精讲**）；看过提示/释义再点秒懂时，系统后台按 FSRS 逻辑静默降级巩固，**前台绝不打断刷词心流，后台绝不放过任何一个“假掌握”单词**。
- **学完即掌握**：把任意教材（文字 PDF / 拍照扫描件 PDF / Word / Markdown）或真题试卷导入成可交互的知识卡与题库，**跟着系统按记忆曲线走完一轮，就等于把整本书的核心概念、公式推导与高频考点全部内化**。
- **把抽象公式与立体几何画成能拖动、能 360° 旋转的图**：不仅能实时解析原题真实函数曲线与自控极点响应，还内置**零依赖 3D 交互空间图引擎**（圆柱斜切椭圆、切平面与法向量、极值鞍点曲面等均支持鼠标/手指 360° 拖拽旋转与滑块实时移动切面），一秒建立空间几何直觉。
- **平板扫卷手写做卷 + 横屏左词右释双栏台**：非英语科目扫卷模式一键进入「✍️ 手写做卷」专注分屏（上下轻滑切题、答错平滑展开解析、选答自动识别笔迹或文字思路涨经验）；平板横屏刷词展开释义自动以 60fps FLIP 动效平滑切换为「左词右释」双栏词典台。
- **独立个人知识库 + 六阶实战晋升成就墙**：知识点与经验永久归属于你本人、不与题库绑定——哪怕删掉旧题库，历史经验与精编概念卡照样留存，未来新导入含同名知识点的题库可继续累加升级；成就墙全面支持单词快速初识预览、政治/文科辩证互推箭链与遮词自测、理工科三行大白话看图指引。

---

<a id="download"></a>

## 📥 下载与升级（v2.8.0）

前往 [GitHub Releases](https://github.com/SuperLM-Yuan/DingDeck/releases) 展开 **v2.8.0 → Assets**，按设备下载安装包。日常背词、刷题、扫卷手写做卷、2D/3D 动态可视化图解、记忆曲线规划与本地制卡均支持 **100% 离线运行**。

| 平台 | 安装包 | 说明 |
| --- | --- | --- |
| **Windows 10 / 11 (x64)** | `DingDeck-v2.8.0-Windows-x64.exe` | 绿色单文件，原生 WebView2 窗口，进度自动持久化至同目录 `user_progress.json`。支持游戏式自定义快捷键、3D 空间交互解析与自由拖拽缩放专注区。 |
| **Android 手机 / 平板** | `DingDeck-v2.8.0-Android.apk` | 支持侧边物理音量键单手盲刷、独立双震动反馈、平板横屏左词右释双栏台、扫卷手写笔压感做卷与多文件扫描教材导入。 |

> **升级提示**：升级前建议在「设置 → 全科进度备份与恢复」导出 JSON 备份。Windows 关闭旧窗口后直接替换 EXE（保留同目录 `user_progress.json`）；Android 直接覆盖安装即可保留全部进度。自建云同步服务端请参考 [部署指南](server/DEPLOY_GUIDE.md)。

---

<a id="cognitive-engine"></a>

## 🧠 认知科学驱动的双阶记忆引擎 & 100% 离线 AI 深度词典卡

市面上大多数背词软件只要你点击卡片就直接摊开中文答案，极易制造**「熟练错觉」（Illusion of Competence）**——看一眼中文觉得“啊我本来就会”，顺手点个「秒懂」，结果算法把复习间隔拉到 15 天后，考场上彻底忘光。叮卡从底层彻底重构了「提词 → 精讲 → 记忆判定」整条链路：

<table>
  <tr>
    <td width="37%" align="center">
      <img src="assets/showcase/demo_v272_dict_deep_mobile.gif" width="285" alt="手机端两阶渐进提示与 100% 离线 qwen3.8-flash AI 深度精讲词典卡实录">
      <br><sub><b>手机端实录</b> · 1阶语境提示防剧透 → 0ms 秒开离线 7 分区精讲卡 → 顺滑切词</sub>
    </td>
    <td width="63%" valign="top">

### 1. 防误触两阶提示（脚手架提取 · Scaffolding Retrieval）
- **第 1 阶 · 真题语境提示（不剧透中文）**：轻点词卡中部仅在 `隐藏 ↔ 1 阶语境提示` 间切换，只展**高亮目标词的历年真题原句（含朗读例句）与词性标签**，迫使大脑在考场语境下主动提取，彻底避免误触卡片直接剧透中文。
- **第 2 阶 · 旗舰 7 分区离线词典卡**：点击右下角专设 **`展开完整释义 ↓`**（或盲刷快捷键 `S` / 空格 / 音量上键二击）即刻 0ms 展开完整精讲卡，右下角配 **`收起释义 ↑`** 随时折叠。

### 2. 全官方词库 100% 离线预置 `qwen3.8-flash` AI 深度精讲
- **七大考试级词典分区**：国际音标 IPA · 柯林斯星级 / 牛津 3000 / 考纲分级徽章 · 多词性分层中文释义 · 权威英英释义 · 完整词形变化与真题变体 · 智能词根词缀构词拆解 · 可点击同族词卡 · 高亮历年真题例句。
- **0ms 离线零等待 AI 深度精讲**：全 9 套官方词库（**60,362 条词条 100% 全覆盖**）已通过 `qwen3.8-flash` 预先离线内嵌 **例句精译 · 助记口诀 · 黄金搭配 · 同近辨析**，断网环境下照样零延迟秒开！
- **自导入词库自动无感预热**：对用户自己导入的定制词库/教材，绑定 AI 后系统会在后台静默预取后 4 词精讲并持久化至本地缓存（1,200 词容量），翻到即看无需等待。

    </td>
  </tr>
</table>

### 3. 后台静默防自欺巩固（对抗元认知过度自信 · JOL Bias）
借鉴 SuperMemo SM-2 与 FSRS 的真实提取难度评级，当你查看了提示或释义后依然选择「秒懂」时，**系统保持前台零弹窗、零打断的丝滑秒懂体验，但在后台静默为记忆曲线精准校准**（可在「设置 → 看提示/释义后后台静默巩固」自由开关，默认开启）：

| 用户操作路径 | 认知科学判定（FSRS 对应） | 前台体验 | 后台记忆曲线静默处理 |
| --- | --- | --- | --- |
| **不看提示直接选「秒懂」** | 无辅助瞬间提取（`Easy`） | 清脆“叮！”直接过关 | 标记已掌握，大幅拉长下次复习间隔 |
| **看 1 阶语境提示后选「秒懂」** | 线索辅助提取（`Hard`） | 保持顺滑秒懂切词，不打断心流 | 后台静默记为**模糊**，缩短复习间隔并在 **9 张后温柔巩固** |
| **看 2 阶完整释义后选「秒懂」** | 本轮提取已失败（`Again`） | 保持顺滑秒懂切词，不弹窗说教 | 后台静默记为**不认识**，重置间隔并在 **4 张后回炉重测** |

### 4. 低频优先 3:1 高频激励穿插算法
- 传统词书从 `people / make / good` 开始背，前 10 天全在背早已认识的熟词。叮卡内置全量词库默认采用 **「低频生词优先 + 每 3 个生词穿插 1 个高频熟词」** 节奏：既让你第一时间高频轰炸真正不认识的考场盲区，又每隔几张用高频熟词给你正向成就感，彻底拒绝“全是生词背到崩溃”。
- **扫词表**保持纯净的 **词频升序 ↑ / 词频降序 ↓ / 随机乱序 🔀**，切换后同步作用于刷卡与四选一队列。

---

<a id="controls"></a>

## 🔀 刷卡 · 四选一合并混合刷、选择题三方案、零抖动专注与游戏式改键

<table>
  <tr>
    <td width="37%" align="center">
      <img src="assets/showcase/demo_v272_mixed_split_mobile.gif" width="285" alt="手机端合并刷卡与四选一混合穿插模式及选择题方案二分组聚焦单手选答实录">
      <br><sub><b>手机端实录</b> · 合并「刷卡·四选一」蓝色胶囊 + 方案二分组框选与长按退回</sub>
    </td>
    <td width="63%" valign="top">

### 1. 「刷卡 + 四选一」合二为一 · 混合穿插模式
- 顶部「刷卡记忆」与「四选一」不再是互斥单选——**同时点亮两个按钮时，它们会丝滑融合成一颗连续的蓝色胶囊 `刷卡记忆 · 四选一`**，在刷词流中自动交替穿插「主动回忆刷卡」与「四选一辨义测验」，大幅提升大脑提取强度。

### 2. 选择题按键选答三方案（支持偶数 / 奇数任意选项）
无论是英语四选一，还是数学、自控、政治的 4 选 / 5 选客观题，选项间均自动显示极细的分组分割线（奇数选项默认多出 1 项在下组并支持递归内分割），在「设置」中可自由切换三大方案：
- **方案二 · 分组聚焦单击（默认·零延迟）**：按 `W / S` 或手机**音量上/下键**，瞬间用柔和蓝框框住并轻微放大上半组或下半组，再单击一次立刻确认选答（**0ms 确认延迟**）；选错组时只需**长按 0.38 秒**即可退回（上键退回上一级，下键一键退回全选），附带淡蓝底部蓄力光效。
- **方案一 · 单多击直选（可调确认等待）**：从分割线出发单/多击快速跳选，每次按键即时重置底部淡蓝蓄力条，停在目标项上蓄满自动提交（等待时长支持 **0.3s–2.0s** 自定义，附防误触翻页保护）。
- **方案三 · 专属键位直选（仅电脑端）**：选项左侧显示专属键帽，支持 `ABCDE` / `ASDFG` / `12345` 一键预设或逐个改键直选。
- **全科目统一丝滑节拍**：答对后按「答对/秒懂后解析停留时长」（`0s–5.0s` 可调）自动翻页；答错展开详尽解析后，**手机音量上下键或桌面 W/S/空格/Enter 均可一键进入下一题**。

    </td>
  </tr>
</table>

<p align="center">
  <img src="assets/showcase/demo_v272_desktop_zen_keys.gif" width="100%" alt="电脑端每日启程零闪烁切入专注模式、离线深度精讲卡零遮挡、0px 零回弹丝滑退出专注与游戏式双组改键工作台">
  <br><sub><b>电脑端实录</b> · 启程卡先专注再左滑（零闪烁）→ 离线精讲卡底部按钮零遮挡 → <code>Esc</code> 零回弹退出专注 → 游戏式双组自定义改键</sub>
</p>

### 3. 电脑端游戏式自定义快捷键、零回弹专注模式 & 交互式填空题
- **游戏级双分组改键**：在桌面端「设置」中可分别为 **📖 背单词（刷卡）**（6 键：不认识 / 模糊 / 秒懂 / 提示释义 / 上翻 / 下翻）和 **🎯 选择题（含四选一）**（4 键：上选 / 下选 / 上翻 / 下翻）逐槽改键，支持 `↑↓←→`、字母、数字、空格与 `[` `]`，同组冲突自动对调，并内置一键预设：
  - **背词预设**：`QWE 电竞（默认）` · `方向键流（←不认识 ↓模糊 →秒懂 ↑提示）` · `WASD 流（A不认识 S模糊 D秒懂 W提示）`
  - **选择题预设**：`WASD 默认` · `方向键 ↑↓←→`
- **纯 GPU 侧栏滑移 & 0px 零回弹桌面专注**：彻底重构桌面端进出专注模式动效，冷启动零卡顿、展开长词典精讲卡时底部三按钮独立固底零遮挡、按 `Esc` 退出专注全程单调丝滑归位（实测 `0px` 回弹抖动）。
- **交互式填空题**：点击题干空白下划线直接聚焦作答框，支持回车核对与多格式数学表达式智能等值比对（如 `$y=2x+1$` 等价识别）。
- **手机端双震动独立控制**：在设置中可分别为「手按屏幕选择」与「物理音量键盲刷」独立开关分级震动（秒懂短促轻快 → 模糊缓滞 → 不认识沉坠）。

---

<a id="tablet"></a>

## 📱 扫卷手写做卷模式 · 平板横屏分栏刷词 · 全端解题自动涨经验

叮卡不仅专为 **Android 平板 + 触控笔** 做了沉浸级体验重构，更将「写了过程 → 选答即自动 AI 识别涨经验」打通至 **Windows 电脑、Android 手机与平板全三端**：

<p align="center">
  <img src="assets/showcase/demo_v280_paper_handwriting.gif" width="100%" alt="v2.8.0 扫卷手写做卷模式实录：点击手写做卷进入专注分屏，右侧白板演算推导，答错平滑展开左侧解析，切题自动重置画布">
  <br><sub><b>v2.8.0 全新 · ✍️ 扫卷手写做卷模式</b>：非英语科目扫卷一键进入专注分屏，左题右写（支持左撇子对调）· 答错平滑放大解析 · 上下轻滑切题自动清空画布</sub>
</p>

<p align="center">
  <img src="assets/showcase/demo_v280_tablet_split_vocab.gif" width="100%" alt="v2.8.0 平板横屏左词右释双栏词典台实录：未展开单栏居中，点击展开提示或完整释义以 60fps FLIP 动效平滑分栏">
  <br><sub><b>v2.8.0 全新 · 📱 平板横屏「左词右释」双栏词典台</b>：初始与秒懂单栏居中，展开语境提示/完整精讲 60fps FLIP 平滑左推单词、右栏全高免滚动看释义，窗口缩放实时自适应</sub>
</p>

- **✍️ 扫卷「手写做卷」专注分屏**：在考研数一、自控原理、考研政治或自导入题库的扫卷视图，点击 **`✍️ 手写做卷`** 即可像做纸质真题一样一道道手写演算；支持设置左右手对调（手机竖屏自动隐藏冗余换手按钮）、上下轻滑自由跳题（未作答也可切题）、切题自动重置白板；答对直接丝滑翻页，答错平滑放大题目解析区。
- **🧠 选答瞬间后台自动识别，写过就涨 `+5 XP`**：无论你在**平板手写演算**，还是在**电脑/手机「我的解题过程」中打字或语音输入思考步骤**，**选定答案选项后立刻在后台静默识别所用知识点与方法**（绝不阻塞果断翻页节奏），自动为成就墙累加 **`+5 XP`（答对）/ `+3 XP`（答错但用对思路）** 并认证高阶 **「完整充分运用」**；未连 AI 时写满 8 字思路或白板写字也照样叠加 `+1 XP`。回翻上一题随时可核对或微调知识点标签。
- **🖥️ 提笔自动展开草稿纸 + 物理音量键盲刷双兼得**：普通刷题模式下触控笔靠近自动展开压感草稿纸（笔迹存本地 IndexedDB，离线不占云空间）；横屏桌面级视野与侧边物理音量键盲刷无缝共存。

<details>
<summary>展开查看：手写推导泰勒展开 → AI 识别笔迹 → 成就墙自动涨 XP 晋升实录</summary>

<p align="center">
  <img src="assets/showcase/demo_v270_ink_xp.gif" width="100%" alt="手写推导泰勒展开并识别笔迹，成就墙经验从 3 XP 升至 8 XP 晋升拾光">
</p>

</details>

---

<a id="daily-brief"></a>

## 🌅 每日启程卡 · 防上课社死静音启动 & 零重叠丝滑开刷

每次打开叮卡不再直接弹出单词、**首屏零自动发音**（彻底告别在教室/图书馆忘记关声音的社死瞬间；新手教程阶段全流程采用柔和统一的轻弹提示音，绝不误响高音叮声）。启程卡完整覆盖刷词区，点击 **`立即开刷 →`** 或按音量下键 / `Enter` 后，严格执行三段式零重叠动画：**先丝滑切入专注沉浸模式 → 启程卡向左离场 → 首张词题卡从右侧推入**。

<table>
  <tr>
    <td width="38%" align="center">
      <img src="assets/showcase/demo_v271_daily_brief_mobile.gif" width="290" alt="手机端每日启程卡：展示今日已刷战果、昨日记录、每日正能量资讯，点击立即开刷先进入专注模式再左滑切入首个单词">
      <br><sub><b>手机端实录</b> · 静音护航 → 先专注 → 零重叠左滑开刷</sub>
    </td>
    <td width="62%" valign="top">

### 启程卡核心细节
- **🔇 防社死静音护航**：冷启动零闪烁遮罩 + 零自动发音，右上角一键静音（`🔊 65% · 点此静音`）；首次完成新手教程后自动弹出定制欢迎启程卡。
- **⚡ 智能识别同日多次打开**：今日首开展示待刷计划与昨日战果；第 2 / 3 / 4 次打开自动亮出 **`⚡ 今日已刷战果`** 并保留昨日记录；中途切去查看阅读卷或扫词表再回来，未点「立即开刷」前启程卡持续常驻不丢失。
- **🌍 每日正能量资讯 / 趣味彩蛋**：每次打开轮换一条实时正能量简讯或学习激励语，支持 `↻ 换一条` 随时切换。
- **🎯 沉浸专注自适应**：电脑端支持在设置里自由拖拽专注区到屏幕任意位置并缩放大小；手机端自动隐藏周边控件并将音量滑条丝滑贴底保留。

    </td>
  </tr>
</table>

---

<a id="blueprint"></a>

## 🕸️ AI 智能学习路径 & 游戏引擎蓝图风关联图谱（BYOK）

绑定你的个人 AI API Key（支持 DeepSeek、通义千问、Kimi、OpenAI、Gemini 及本地 Ollama，设置页内置**一键拉取可用模型列表 + 实时连接测速**），系统自动通读整套题库，生成**跨章节知识关联图谱 + 三阶段通关路径 + KaTeX 高频公式避坑卡**。

<p align="center">
  <img src="assets/showcase/demo_v271_blueprint_graph.gif" width="100%" alt="电脑端 AI 学习路径与蓝图风关联图谱：默认折叠防误触，展开后支持节点高亮、滚轮缩放、拖拽平移与 FLIP 动效全屏大图">
  <br><sub><b>游戏引擎节点编辑器手感</b> · 默认折叠防滚屏误触 · 滚轮指向缩放 / 手机双指捏合缩放 · 360° 拖拽平移 · FLIP 全屏大图</sub>
</p>

---

<a id="visualizers"></a>

## 🧊 全科 2D / 3D 交互式动态可视化图解 · 拖拽旋转一眼看透本质

在**刷题解析、扫卷模式、教材知识卡与成就墙**中，叮卡并非生搬硬套死板的静态配图，而是按 **5 级精准渲染优先级** 为每道题动态作图：**优先解析原题真实方程 / AI 定制 `visualSpec`（含 3D 空间立体模型），无具体公式时再匹配通用交互原理图**。

<p align="center">
  <img src="assets/showcase/demo_v280_3d_spatial_math.gif" width="100%" alt="v2.8.0 考研数一 3D 交互空间图实录：封闭圆柱体与高斯公式外法向，支持蓝图级左键 360° 旋转、滚轮缩放、水平截圆滑块实时移动与多视角切换">
  <br><sub><b>v2.8.0 重磅 · 🧊 零依赖 3D 交互空间图引擎</b>：封闭圆柱体与高斯外法向 · 蓝图级左键 360° 旋转 / 右键平移 / 滚轮缩放（100%→136%）· 实时截圆滑块 · 多视角一键切换</sub>
</p>

<p align="center">
  <img src="assets/showcase/demo_v271_visual_demos.gif" width="100%" alt="全科交互式原理图解：考研数一泰勒多项式逼近动态曲线与自控原理 816 闭环传递函数、s 平面极点与阶跃响应联动">
  <br><sub><b>2D 原题方程与物理响应联动</b> · 考研数一自动抽取原题真实函数与渐近线/极值对比 · 自控 816「闭环传函 + s 平面极点 + 阶跃响应」拖增益 K 实时看超调</sub>
</p>

- **🧊 3D 交互式空间图（`visualSpec.type = "3d"`）**：原生 Canvas 深度排序渲染，采用与蓝图图谱一致的专业交互手感（**鼠标左键 360° 自然逆时针旋转 · 右键拖拽平移 · 滚轮丝滑缩放 · 触屏双指缩放平移**），支持动态旋转体、二元曲面、空间截线、多边形、向量与实时联动滑块；已内嵌于 **13 道官方真题**（考研数一 11 题 + 自控原理 816 李雅普诺夫/正定二次型 2 题），并覆盖成就墙 **30 大核心理工考点（一对一独立定制、绝不雷同，右上角支持 `📐 切平面 ↔ 🧊 切立体` 一键切换）**，同时全面开放给用户自导入教材与题库的 AI 绘图指令！
- **📐 考研数学 2D 实时方程解析**：零 `eval` 安全公式引擎直接抽取题干与答案中的真实函数（如斜渐近线题同步画出原曲线 $y=2x\ln(e+\frac{3}{x-1})$ 与真实斜渐近线 $y=2x+\frac{6}{e}$），拖动观察点实时比对高低、斜率与交点。
- **⚙️ 自控原理 816**：动态闭环传递函数方框图 + s 平面极点轨迹 + 阶跃响应超调量 + Bode 折线斜率实时联动。
- **🧭 通用声明式绘图引擎**：自导入物理/力学/计算机/政治等任意学科时，通过 `visualSpec` 还可自动渲染 **2D 几何受力图（`geometry`）、框图流程图（`flow`）与概念对比时间轴（`concept`）**。

---

<a id="srs-xp"></a>

## 🏆 独立个人知识库 · 成就墙全科快速初识 · 六阶实战晋升 & 自适应阅读卷

<p align="center">
  <img src="assets/showcase/demo_v280_wall_vault_cards.gif" width="100%" alt="v2.8.0 成就墙全科快速初识实录：英语单词丰富预览卡、政治辩证互推箭链与遮词自测、考研数一 3D 渐近线左右双分支与 2D/3D 一键切换及拐点穿透切线">
  <br><sub><b>v2.8.0 焕新成就墙</b> · ① 英语单词快速初识预览 → ② 政治辩证箭链 + 🙈 遮词自测 → ③ 30 大理工 3D 独立模型（渐近线 <code>z=x+1/x</code> 双分支 + <code>📐 切平面 ↔ 🧊 切立体</code> + 拐点穿透切线）</sub>
</p>

<p align="center">
  <img src="assets/showcase/demo_v271_srs_reading_xp.gif" width="100%" alt="首次启动双模式学习计划选择、一键生成真题风英语阅读检验卷、学习战绩成就墙查看知识点 XP 经验与记忆曲线">
  <br><sub><b>记忆曲线与自适应阅读卷闭环</b> · ① 双模式日程规划 → ② 艾宾浩斯自适应英语阅读卷一键生成 → ③ 点击左上角叮卡头像随时查战绩</sub>
</p>

### 1. 独立个人知识库（删库不丢分 · 跨库无缝累加）
- **知识点与经验归属于你本人，不与任何临时题库/词库绑定**：成就墙右上角的科目下拉框是纯粹的**筛选器**，卡片上始终展示你在全部库中累积的**全局总经验与真实等级**。
- **删除/移除库自动无损归档**：无论是自定义库还是官方内置库，移除前系统都会自动把所有已识别知识点、单词、经验值、跨天记录与精编概念卡无损归档进 `conceptVault` / `vocabVault`（支持「📦 已归档知识点（原库已删）」专属筛选与跨端同步）；日后新导入含同名知识点或共有单词的库时，直接继承历史经验继续升级！

### 2. 成就墙三大全科快速初识卡片
- **📖 英语单词快速初识卡**：展开直出词性、音标、一键朗读、词形变体、英英释义、带高亮与朗读的真题例句及译文、助记/搭配/辨析，记忆曲线压缩为底部 `48px` 紧凑横排小图。
- **🧭 政治 / 文科精编概念卡**：告别抽象空洞的圆圈图形，升级为高信息密度 **左右辩证箭型互推（`dialectic`）**、**流程推导方框链（`chain`）** 与 **一屏全览时间轴（`timeline`）**，配齐「💡 一句话讲透」「📌 秒懂例子」「⚠️ 考场必秒错项」与 **🙈 遮词自测**；未覆盖新考点支持一键 **`✨ AI 生成精编卡`** 永久缓存。
- **📐 数学 / 自控理工初识卡**：为每个考点提供各自独立的 **「💡 一句话初识 / 👀 怎么看图 / 🎯 考场抓手」** 三行大白话文字解释；30 大核心立体/高维考点默认直出专属 3D 交互空间图（右上角 `📐 切平面` ↔ `🧊 切立体` 一键切换，28 个天然 1D/2D 概念保持清晰平面图绝不强行凑数）。

### 3. 文理差异化计分 & 六阶实战晋升门槛
- **拒绝“纯靠点刷刷满级”**：系统自动识别科目类型（亦可在设置页按库手动切换）——**英语与文科背诵类**遇见即 `+2 XP`，**数学/物理/自控等理工实练类**仅作答才计分；**前 3 阶（初识→进阶）**纯看经验快速建立正反馈，**高 3 阶（精通→星耀）**经验照常累加，需同时达标**跨天复习 + AI 认证完整充分运用（或单词记忆稳固度）+ 近 5 次正确率**才会晋升：

| 行为类型 | 经验值奖励 | 触发逻辑 |
| --- | ---: | --- |
| **遇见（Seen）** | **`+2 XP`** | 英语（刷词/阅读卷）与文科背诵类题库累加；理工实练类为 `0`（须作答才计分）。 |
| **直答计分（Direct）** | **对 `+3` / 错 `+2 XP`** | 未写过程直接选答，**无论是否连接 AI 均完全一致**。 |
| **离线思路 / 手写加成** | **叠加 `+1 XP`** | 未连 AI 时，思路框输入 ≥8 字或白板手写后选答额外叠加 `+1 XP`。 |
| **连 AI 实战评审（Used）** | **对 `+5` / 错 `+3 XP`** | 连接 AI 后自动评审手写或文字推导，用对思路即使算错也给 `+3 XP`，并自动认证高阶**「完整充分运用」**。 |

> **六阶熟练度勋章**：**初识**（0 XP）→ **拾光**（8 XP）→ **进阶**（24 XP）→ **精通**（56 XP + 跨天/完整运用）→ **卓越**（112 XP）→ **星耀**（200 XP）。

### 4. 真实动态记忆曲线 · 双模式计划 · 自适应阅读卷
- **拒绝编造未来复习数**：每个词库/题库的 `Day X` 复习量完全依据真实已学记录动态生成（艾宾浩斯间隔 **`1 → 3 → 7 → 15 → 30 天`**），支持每库独立切换 **自由记忆模式（推荐）** 或 **严格顺延打卡模式**。
- **记忆曲线自适应阅读卷**：动态测算 12–30 词最佳巩固窗口，把刚背过的词实时编织成 **Section A 选词填空 + Section B 仔细阅读** 真题检验卷，随时一键 **`⚡ 直接生成阅读卷`**。
- **战绩统计陪伴徽章**：按日/月/年展示学习时段分布图与明细，标题旁常驻 **`已下载 X 天 · 使用 Y 天`**。

---

<a id="materials"></a>

## 📚 全科资料导入重构 · 一键扫描 OCR & 成就墙新知识点自动同步

<p align="center">
  <img src="assets/showcase/showcase_v280_import_sync.png" width="88%" alt="v2.8.0 重构版导入学习资料弹窗：明晰连 API 直出与免 API 粘贴 JSON 二选一路径，新增同步新增成就墙新知识点复选框">
  <br><sub><b>v2.8.0 导入工作台</b> · 试卷/题库 · 教材/笔记 · 单词书三签页 · 绑定 API 自动高亮直出主按钮 · 勾选「同步新增成就墙新知识点」自动差量补全概念卡</sub>
</p>

<p align="center">
  <img src="assets/showcase/demo_v270_book.gif" width="100%" alt="导入教材生成概念、公式、定理与例题知识卡，翻面核对原文并从教材目录发起已学自测">
  <br><sub><b>从一整本书到每日知识卡</b> · 概念/公式/定理/例题自动切片 · 原文覆盖率核查 · 分章节已学自测</sub>
</p>

| 导入资料 | 支持格式与双路线 | 叮卡帮你做什么 |
| --- | --- | --- |
| **📚 教材 / 笔记制卡** | **连 API 直出**：直接选文字/扫描 PDF、Word、Markdown、拍照图，点 **`✨ AI 整理制卡`** 自动串联视觉 OCR 与出题；<br>**免 API 粘贴**：点 **`📋 复制教材/笔记 AI 指令`** 发给任意外部 AI，粘回 JSON 只点 **`解析已有 JSON`**。 | 自动按文理学科针对性提炼高质量问答/单选卡、2D/3D 交互图（`visualSpec`）与成就墙精编概念卡；勾选 **`☑ 同步新增成就墙新知识点`** 后，自动差量比对成就墙为所有未覆盖新考点批量补全概念卡。 |
| **📝 试卷 / 题库导入** | Word `.docx`、Excel `.xls/.xlsx`、文字/扫描 PDF、拍照卷、试题文本或外部 AI JSON（支持多选批量导入）。 | 自动拆分单选/多选/填空/简答/大题，提取答案、解析、知识点与 2D/3D 交互图；支持**扫卷模式**按题型速览检索与一键开启**✍️ 手写做卷**。 |
| **🔤 自定义单词书** | 一键复制升级版单词制卡 AI 指令（含音标、词形变体、英英释义、例句译文与深度精讲规范），粘回 JSON 即可导入。 | 立即解锁两阶提示、刷卡+四选一混合刷、平板横屏分栏词典台、成就墙快速初识卡、自适应阅读卷与双模式 SRS 计划。 |

---

<a id="decks"></a>

## 🎯 精洗无删减全量词库（含 1 次词）与全真学科题库

所有全量真题词库均取消旧版 `freq >= 2` 截断，**完整收录历年真题中哪怕仅出现 1 次的生僻词、复合词与合法专有名词**，并经过 77 万词 `stardict` 全库精洗（彻底剔除听力中文播报拼音、PDF 错拼缩略词与破折号伪复合词，修复词形还原断尾与词典误译）：

| 位置 | 词库 / 题库 | 规模 | 说明 |
| --- | --- | ---: | --- |
| **内置主列表** | **六级卷听全量** | **12,803 词** | 1990–2026 六级 99 套笔试卷面 + 103 套真题听力无删减去重合并（含 3,656 个 1 次词 + 60 组熟词僻义） |
| **内置主列表** | **四级卷听全量** | **9,754 词** | 1989–2026 四级 100 套笔试卷面 + 42 套真题听力无删减去重合并（含 2,881 个 1 次词） |
| **内置主列表** | **考研英一全量** | **8,447 词** | 1986–2026 考研英语一完整 41 年真题无删减全量（含 3,136 个 1 次词 + 50 组熟词僻义） |
| **内置主列表** | **考研数一 / 自控816 / 考研政治** | **243 题** | 数一 66 题 + 自控 816 63 题（含 13 张工程图）+ 政治 114 题，全离线 KaTeX 公式与交互式图解 |
| **官方下载中心** | **全部内置官方库 + 考研英二全量 / 精选冲刺 / 分项库** | **自由增删** | 所有内置官方库均可在「我的学科与词库」随时移除（经验永久保留）并在下载中心一键添回；另含考研英二全量（5,210 词，2010–2026 完整 17 年）、六级/英一 800 精选冲刺与一词一图体验包 |

<details>
<summary>展开查看：更多交互动图演示（音量键盲刷 / 电影沉浸 / 桌面专注区自定义 / PPT 滑切 / 扫词表同步）</summary>

- [导数动态图解](assets/showcase/demo_v270_graph.gif) · [手机音量键盲刷](assets/showcase/demo_mobile_blind_study.gif) · [电影沉浸模式](assets/showcase/demo_mobile_immersive.gif) · [桌面专注区自由拖拽缩放](assets/showcase/demo_v232_desktop_zen_custom.gif) · [整卡 PPT 推入动效](assets/showcase/demo_v240_mobile_ppt_motion.gif) · [扫词表升降/乱序同步](assets/showcase/demo_v240_sort_sync.gif)

</details>

---

<a id="sync"></a>

## ☁️ 离线优先、多端同步与 14 步实景聚光新手引导

<p align="center">
  <img src="assets/showcase/demo_v272_onboarding_wall.gif" width="100%" alt="14 步实景聚光新手引导：3D 彩色键帽、实操悬浮绿气泡、成就墙六阶勋章到泰勒动态曲线两步无缝联动、以及全端解题过程自动涨 XP 演示">
  <br><sub><b>全新 14 步互动引导</b> · 3D 彩色键帽 & 实操悬浮反馈气泡 · 成就墙六阶勋章 → 泰勒展开 live 曲线体验 · 全端解题过程自动涨 XP 演练</sub>
</p>

- **离线优先 + 双模同步**：Windows 持久化至同目录 `user_progress.json`，Android 持久化至原生离线存储；支持同 Wi-Fi **免网页局域网扫码直连**与**官方/自建云服务器跨网同步**（Python + SQLite 零外部依赖，[部署指南](server/DEPLOY_GUIDE.md)）。
- **14 步实景聚光新手引导**：首次启动先选默认学习模式，随后配备 **3D 彩色键帽**、**操作完成悬浮翡翠绿反馈气泡**与严格防误触护栏，逐一高亮演示两阶提示、盲刷专注、混合刷词、自适应阅读卷、选择题分组快选、点击左上角头像打开成就墙（**六阶勋章 → 实景交互泰勒展开曲线**两步丝滑联动）、**全端「我的解题过程」打字/语音/手写自动涨 XP**，以及设置页内绑定 AI、分库计划与自定义改键。
- **自带密钥（BYOK）安全**：个人 AI API Key 仅保存在本机，不随同步数据上传，可随时一键断开清除；通义千问默认推荐新一代高速高质模型 `qwen3.8-flash`。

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

**DingDeck (`叮卡·全科词题速刷台`)** is an offline-first, cross-platform flashcard, exam-sprint, and interactive knowledge mastery studio for **Windows**, **Android Phones**, and **Android Tablets**. Our philosophy is simple: **finishing a deck or imported textbook inside DingDeck means truly mastering the entire book — faster, deeper, and with far stronger retention than passive page-flipping.**

#### 1. Cognitive-Science Memory Engine & 100% Offline AI Deep-Dive Dictionary Card
- **Two-Stage Progressive Hints (*Scaffolding Retrieval* & *Desirable Difficulties*)**: Tapping the card body ONLY toggles `Hidden ↔ Stage 1` (real exam English context sentence without spoiling Chinese) so accidental taps never reveal translations. Tap the dedicated **Expand Full Meaning ↓** button (or press Hint a second time) for Stage 2.
- **7-Section Flagship Exam Dictionary + 100% Embedded Offline `qwen3.8-flash` AI Deep Dives (0ms Latency)**: Every official vocabulary deck (**60,362 entries across all 9 official packs, 100% coverage**) comes pre-embedded with IPA phonetics, Collins/Oxford/Syllabus badges, layered multi-POS Chinese senses, authoritative English-to-English definitions, complete inflections, smart morpheme/root analysis, clickable same-family deck pills, highlighted real-exam sentences, AND **offline `qwen3.8-flash` AI Deep Dives** (*sentence translation, mnemonics, collocations, synonym distinctions*). For user-imported custom decks, DingDeck silently prefetches the next 4 words into a persistent local cache.
- **Silent Backend Self-Deception Calibration (*Countering Metacognitive JOL Bias*)**: If you click **"Easy / 秒懂"** *after* peeking at Stage 1 Hint, DingDeck preserves your smooth, zero-nag flow on screen while silently grading it as **Hard / Fuzzy** in the SRS backend (re-queued 9 cards later). If you peeked at Stage 2 Full Meaning and still clicked Easy, it silently grades **Again** (re-queued 4 cards later). Optional toggle in Settings (ON by default).
- **3:1 Low-Frequency-First Interleaving**: Starts immediately with genuinely unfamiliar low-frequency exam words while interleaving 1 high-frequency anchor word every 3 cards to sustain momentum. Word List mode stays pure Ascending / Descending / Shuffled and syncs seamlessly to study queues.

#### 2. Merged `[Flashcard · 4-Choice]` Mixed Mode, 3-Scheme Choice Engine, Zero-Rebound Desktop Zen & Game-Style Keybinds
- **Merged Mixed Study Mode**: Toggle both **Flashcard** and **4-Choice** simultaneously — they visually merge into one continuous blue pill and alternate active recall with multiple-choice testing automatically.
- **3-Scheme Choice Selection (Even & Odd Option Counts)**:
  - **Scheme 2 (Default · Split-Group Single-Tap)**: Auto-splits options across a subtle divider (recursive sub-dividers for 5+ options). Single tap focuses & scales up your target group with **0ms confirmation latency**; **380ms directional long-press** smoothly backtracks (Up = pop 1 level, Down = reset to all options).
  - **Scheme 1 (Multi-Tap with Adjustable Glow Bar)**: Rapid taps reset the soft-blue confirmation bar (`0.3s–2.0s` customizable in Settings) so switching never prematurely submits.
  - **Scheme 3 (Desktop Direct Keys)**: Customizable `ABCDE` / `ASDFG` / `12345` keycap shortcuts.
- **Desktop Game-Style Keybinding Studio & Zero-Rebound Zen**: Independently remap **Vocab Flashcard** (6 keys, presets: `QWE Gamer`, `Arrow Keys ←↓→↑`, `WASD`) and **Choice Quiz** (4 keys, presets: `WASD`, `Arrow Keys ↑↓←→`) with automatic conflict swapping. Pure GPU rail slides deliver silky **0px-rebound** Zen entry/exit with an independently scrollable card keeping bottom dock buttons completely unobstructed.
- **Interactive Fill-in-the-Blank**: Click directly on in-stem blanks to type answers with smart multi-equivalent math expression verification.

#### 3. Paper Handwriting Mode, Tablet Landscape Split-Screen Vocab & All-Platform Auto-XP
- **✍️ Paper Handwriting Mode**: Launch split-screen handwriting directly from the paper-scan view for Math, Control Systems, Politics, or imported exams — question card on one side, infinite scratchpad on the other (left/right hand swap supported; redundant swap button auto-hidden on portrait phones), vertical swipe navigation with automatic canvas reset, and smooth animated review split on wrong answers.
- **📱 Tablet Landscape Split-Screen Vocab**: On tablets and compact wide windows, initial and instant-know states stay centered single-column, then smoothly morph via 60fps FLIP animation into a centered left-word / right-definition split upon revealing Stage 1 hint or Stage 2 full dictionary card — adapting live as you resize desktop windows.
- **Instant Background Auto-Recognition on Answer Submit (`+5 / +3 XP` on All Platforms)**: Whether you write derivations with a **tablet stylus** OR type / voice-dictate reasoning inside **My Solution Process (`我的解题过程`)**, selecting an answer immediately triggers non-blocking background AI recognition awarding **`+5 XP` (right) / `+3 XP` (wrong answer with valid method)** and verifying high-rank **"Complete Application"** — while offline notes (≥8 chars) or whiteboard writing still earn a **`+1 XP`** work bonus on top of unified **`+3 / +2 XP`** direct-answer scoring.

#### 4. Interactive 2D/3D Solution Visuals, Deck-Independent Mastery Vault & Streamlined Import
- **🧊 Zero-Dependency 3D Spatial Canvas Viewer (`visualSpec.type = "3d"`)**: Blueprint-grade controls (**left-drag 360° natural CCW orbit · right-drag pan · wheel smooth zoom · 2-finger pinch/pan**), camera presets (`Iso / Top XY / Front XZ / Side YZ`), auto-spin, collision-free label placement, and live parametric sliders — pre-embedded into **13 official questions** (11 Kaoyan Math I + 2 Control Systems 816 Lyapunov/quadratic forms) plus **30 distinct, one-to-one tailored Achievement Wall STEM 3D models** (with instant top-right **2D ↔ 3D** toggle) and fully exposed to user-import AI prompts.
- **🏆 Deck-Independent Personal Mastery Vault (`conceptVault` / `vocabVault`)**: Concepts, words, XP, cross-day streaks, and custom concept cards belong permanently to the learner rather than to any deck. Removing any custom or built-in official deck losslessly archives all progress (sync-safe across devices, with a dedicated **Archived Concepts** filter); the subject selector acts purely as a filter showing unified global XP, and future decks with overlapping topics seamlessly continue your progression. All official built-in decks can be removed and restored in one click from the **Official Download Center**.
- **Quick-Learn Achievement Wall Cards & 6-Tier Mastery Gates**:
  - **Vocab**: POS, IPA, audio pronunciation, word forms/variants, English definition, highlighted exam example + translation, mnemonics/collocations, and a sleek compact 48px recall curve.
  - **Humanities / Politics**: high-density bidirectional dialectical arrow cards, chain diagrams, full-view timelines, exam traps, `{{cloze}}` self-testing, and 1-click AI card generation.
  - **STEM**: every interactive SVG lab is paired with a 3-line plain-language intro (**Essence / How to Read the Diagram / Exam Key**).
  - **6-Tier Mastery Gates**: first 3 tiers (`初识 → 进阶`) are pure XP; top 3 tiers (`精通 → 星耀`) combine XP with cross-day practice, verified complete application / SRS stability, and recent accuracy.
- **📥 Redesigned Material Import & Auto-Sync Wall Concepts**: Clearly separates **Direct API** (auto-chaining Vision OCR for scanned PDFs/photos) vs. **External AI JSON** paths, and adds a **Sync Uncovered Achievement Wall Concepts** checkbox that automatically generates structured concept cards for every newly introduced topic not yet covered on your wall.
- **Ebbinghaus-Adaptive Reading Exams, Blueprint Graph & 14-Step Spotlight Tour**: Adaptive 12–30 word Banked Cloze + Reading Comprehension exams, wheel/pinch-zoomable Blueprint Knowledge Graphs (BYOK with one-click `/models` fetch; default Qwen `qwen3.8-flash`), audited `freq >= 1` corpora (36,214 clean entries), classroom-safe silent Daily Briefing, and a 14-step spotlight onboarding tour.

---

## 📄 License

MIT License — see [LICENSE](LICENSE).
