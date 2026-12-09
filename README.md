<div align="center">

<img src="assets/app_icon.png" width="96" height="96" alt="DingDeck Logo" />

# 叮卡·全科词题速刷台
### DingDeck — Rapid Multi-Subject Flashcard & Exam Sprint Studio

**艾宾浩斯记忆曲线 × 历年真题全量词频 × 一按即「叮」× 手机单手盲刷 & 桌面电竞手感的开源速刷引擎**
*Offline-first, Ebbinghaus-SRS, frequency-ranked flashcard & multi-subject exam sprint studio for Android & Windows*

[![Release](https://img.shields.io/badge/Release-v2.5.0-2563EB?style=flat-square&logo=github)](../../releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20Windows-0EA5E9?style=flat-square)](#下载即用github-releases)
[![SRS](https://img.shields.io/badge/Memory%20Curve-Adaptive%20Ebbinghaus%20SRS-F97316?style=flat-square)](#1-全科自适应艾宾浩斯记忆曲线--动态顺延日程体系)
[![Vocab](https://img.shields.io/badge/Built--in%20Vocab-20%2C500%2B%20Entries-10B981?style=flat-square)](#2-历年全量真题大词库--三向排序全视图同步)
[![Sync](https://img.shields.io/badge/Sync-Cloud%20%2B%20LAN%20SSE-8B5CF6?style=flat-square)](#6-双引擎跨端实时同步下载中心与阅读检验卷)
[![License](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](LICENSE)

**[中文说明](#中文说明)** &nbsp;·&nbsp; **[English](#english)** &nbsp;·&nbsp; **[立即下载 Releases](../../releases)** &nbsp;·&nbsp; **[云同步服务端部署指南](server/DEPLOY_GUIDE.md)**

</div>

---

<div align="center">

### 🧠 v2.5.0 手机端主推：艾宾浩斯记忆曲线 × 动态顺延日程 × 四态进度色块（红/黄/绿/橙虚线「延」）· *Adaptive Ebbinghaus SRS & Dynamic Rollover Plan*
<img src="assets/showcase/demo_v250_mobile_srs_plan.gif" width="92%" alt="DingDeck v2.5.0 Mobile Ebbinghaus Memory Curve & Dynamic Rollover Plan" />

<br/><br/>

### 📐 v2.5.0 全科刷题记忆曲线：考研数一 / 自控 816 / 政治同步接入「今日应复」· *Multi-Subject Exam Bank SRS Due Review*
<img src="assets/showcase/demo_v250_mobile_quiz_srs.gif" width="92%" alt="DingDeck v2.5.0 Multi-Subject Quiz Ebbinghaus Due Review" />

<br/><br/>

### ✨ 手机端 PPT 同款整卡推入 × 双时长自定义滑块 × 低配机动效总开关 · *PPT Whole-Card Push & Motion Performance*
<img src="assets/showcase/demo_v240_mobile_ppt_motion.gif" width="92%" alt="DingDeck Mobile PPT Whole-Card Push, Timing Sliders & Motion Controls" />

<br/><br/>

### 🎯 单层 SVG 聚光灯实景引导 × 扫词表三向排序全视图同步 · *SVG Live Onboarding & Synced 3-Way Sorting*
<img src="assets/showcase/demo_v240_mobile_onboarding.gif" width="92%" alt="DingDeck Mobile Seamless SVG Interactive Onboarding" />

<br/><br/>

<img src="assets/showcase/demo_v240_sort_sync.gif" width="92%" alt="DingDeck Word-List 3-Way Sort Synced to Flashcards & Quiz" />

<br/><br/>

### 📱 手机端自动专注沉浸 × 全屏电影一词一图 · *Mobile Auto-Focus Zen & Cinema Immersive*
<img src="assets/showcase/demo_v232_mobile_zen.gif" width="92%" alt="DingDeck Mobile Auto-Focus Zen & Crystal Glass Demo" />

</div>

---

## 中文说明

**叮卡·全科词题速刷台（DingDeck）** 是一套轻量、离线优先、数据与界面完全解耦的**开源跨端记忆与刷题引擎**：
- 内置 **考前自适应艾宾浩斯 SRS 记忆曲线 + 动态顺延日程账本**，全面覆盖背词与全科刷题（考研数一 / 自控 816 / 考研政治）；
- 开箱内置 **1986–2026 历年全量真题词频大词库（覆盖六级卷面 / 听力 / 卷听合并全量、四级听力全量、考研英一 / 英二全量，合计 20,500+ 词条）** 与 **全科高价值真题母题库**，所有词库与题库均为开放 JSON，并支持 AI 一键格式转换导入任意自定义词表；
- 一套源码同步构建 **Android 原生单手盲刷 App（`.apk`）** 与 **Windows 原生三栏桌面工作台（WebView2 `.exe`）**，配套**零依赖 Python + SQLite 多用户云端同步服务端**（支持面向公开发布的官方公网服务与极客私有自建）。

### 下载即用（GitHub Releases）

前往 **[Releases](../../releases)** 页面直接下载最新正式版安装包（支持覆盖升级，自动无损迁移并保留全部本地进度、记忆曲线与跨重启刷词历史）：

| 平台 | 最新 Release 文件 | 核心特性 |
| :--- | :--- | :--- |
| **Android 5.0+（主推）** | `DingDeck-v2.5.0-Android.apk` | 原生离线 App（桌面名：**叮卡**）· 全科艾宾浩斯记忆曲线 & 动态顺延四态日程 · 每日首开自动展开日程抽屉 · 零抖动自动专注 & 贴底音量条 · 音量键 6 阶盲刷 · 三级情绪震动 · PPT 整卡推入 · 低配机动效开关 |
| **Windows 10/11 (x64)** | `DingDeck-v2.5.0-Windows-x64.exe` | 原生 WebView2 单窗口桌面端 · 三栏 Pro 工作台 · 侧栏四态计划与顶栏复/新实时分项 · 双向 FLIP 专注大舞台 & 自由拖拽缩放 · PPT 整卡推入 · 左手 `QWE+ASD` 电竞手感键位 · 云端/局域网实时同步 |

### 核心特性一览

#### 1. 全科自适应艾宾浩斯记忆曲线 × 动态顺延日程体系（`v2.5.0` 重磅）
- **真正科学的跨天记忆曲线（背词 + 全科刷题统一引擎）**：
  - **秒懂过关**：不再一过永不再见，按艾宾浩斯标准阶梯 **`+1 → +3 → +7 → +15 → +30` 天**自动在到期日推回复习，越熟间隔越长；
  - **模糊过关**：当日 9 词后回炉，最终记牢后走保守阶梯 **`+1 → +2 → +4 → +8 → +15` 天**；
  - **不认识 / 答错**：当日 4 词（题）后立刻回炉 + 收进错词/错题本，同时记忆阶数重置为 `Lv.1` 次日必复；
  - **全科刷题同步接入**：考研数一 / 自控 816 / 考研政治每道母题均接入独立记忆曲线，新增 **「今日应复 (N)」** 专属到期复习视图与 `记忆到期 · Lv.X` 题卡徽标。
- **动态按日顺延 + 复习/新词有机混刷**：
  - 昨天实际背了多少词，今天精准只复那些已学词（绝不强迫复习根本没学过的词）；昨天未完成的新词自动顺延进今天新词配额，挤出的新词自动向后顺延并生成新的顺延日程（`Day 5`、`Day 6...`）；
  - 当日复习词与新词按比例交错混刷（潜移默化巩固），同时保留「全部(复+新混刷) / 只看复习 / 只看新词」一键筛选。
- **双层精细进度展示 + 四态语义视觉 + 每日首开仪式感**：
  - **左上角按钮（及桌面顶栏）**：静默实时分开显示复习与新词进度（如 `Day 2 · 复47/80+新118/200`）并同步呈现当日完成状态色；
  - **抽屉日程胶囊（及桌面侧栏）**：合并展示当日总进度（如 `80/200`、`165/280`），同时完整保留顶部总进度条便于速览；
  - **四态专业色彩**：`<50%` 浅珊瑚红 · `50%~99%` 浅柠檬黄 · `100%` 浅翠绿 · **顺延追加日采用「暖橙底 + 1.5px 虚线边框 + `延` 微标」**（抽屉顶部单行提示已顺延天数）；
  - **每日首开自动定位**：每天首次打开 App 自动切换至最新一天并展开日程抽屉一览全局，按下任一选项开刷后抽屉即刻自动收起。

#### 2. 历年全量真题大词库 × 三向排序全视图同步
所有英语词库均基于历年真实考试语料做确定性词形还原与真实考频统计（0 缺失释义与词性），支持 **「全量连刷」** 与 **「动态记忆曲线分天计划」** 双轨学习；**扫词表**内提供 **「词频降序 ↓ / 词频升序 ↑ / 随机乱序（含换一组）」** 下拉控件，切换后**自动同步生效至扫词表、刷卡记忆与四选一测验**：

<div align="center">
  <img src="assets/showcase/showcase_decks_list.png" width="90%" alt="六级卷听合并全量 6958 词扫词表" />
  <p><sub>▲ 左侧上下双区独立滚动（学科与四态计划同屏常驻），右侧为 6,958 词「六级卷听全量」极速分页扫词表</sub></p>
</div>

| 分类 | 内置词库 / 题库 | 规模 | 数据来源与特色 |
| :--- | :--- | :--- | :--- |
| **精选冲刺** | **英语六级（精选冲刺）** | 800 词 + 60 僻义 | 1990–2026.06 99 套历年真题核心高频词精校双语例句 + 固定搭配 |
| **精选冲刺** | **考研英语一（精选冲刺）** | 800 词 + 50 僻义 | 1986–2026 历年全量真题核心高频词精校双语例句 + 固定搭配 |
| **全量大库** | **六级卷听全量（合并去重）** | **6,958 词** + 60 僻义 | 99 套六级卷面 + 103 套六级听力完整去重合并，标注 `卷+听` 明细频次 |
| **全量大库** | **六级全量词频** | **6,201 词** + 60 僻义 | 1990–2026.06 99 套六级历年真题全部有效词（含考纲标注与真题原句） |
| **全量大库** | **六级听力全量** | **4,503 词** | 1991–2026.06 103 套六级真题听力音频全量词（已剥离播音模板） |
| **全量大库** | **四级听力全量** | **1,992 词** | 1993–2026.06 42 套四级真题听力音频全量词（按听力考频降序） |
| **全量大库** | **英一全量词频** | **4,033 词** + 50 僻义 | 1986–2026 考研英语一历年全量真题有效词 |
| **全量大库** | **英二全量词频** | **2,259 词** | 2010–2026 考研英语二历年全量真题有效词 |
| **全科题库** | **考研数学一（301）** | 66 道全真母题 | 单选 30 / 填空 18 / 大题 18 · 离线 KaTeX 公式渲染 + 记忆曲线到期复习 |
| **全科题库** | **自动控制原理（816）** | 63 道全真母题 | 单选 30 / 简答 12 / 绘图计算 21 · 内置 13 张高清工程配图 + 记忆曲线 |
| **全科题库** | **考研政治（101）** | 114 道冲刺题 | 单选 48 / 多选 51 / 分析 15 · 多选逐项判分 + 记忆曲线到期复习 |

#### 3. PPT 整卡平滑推入 × 双时长节奏滑块 × 低配机动效性能开关
- **双切词动效风格自由选**：设置页提供「**整卡推入**（PPT 同款全不透明度双卡同步平移）」与「**仅文字轻滑**（经典轻量、卡片外框静止）」一键切换开关；
- **双节奏自定义滑块**：
  - **秒懂后释义停留时长（`0s 关闭 ～ 5.0s`，默认 `0.55 秒`）**：未翻面直接点「秒懂」时清晰核对中文释义防记错，设为 `0s` 即关闭停留直切下一词；
  - **卡片滑动切换时长（`0s 瞬切 ～ 1.2s`，默认 `0.48 秒`）**：舒缓护眼不眼花，设为 `0s` 即开启无动画极速瞬切；
- **全站动效与性能偏好（低配设备防卡顿）**：提供 **全局动效总开关** + **切词滑动 / 专注模式过渡 / 电影背景动态与虚化 / 按键与弹窗微动效** 4 枚独立细粒度开关。

#### 4. 桌面端 Pro 工作台 × 电竞手感键位 × 无缝 SVG 实景引导
<div align="center">
  <img src="assets/showcase/demo_v250_desktop_srs_plan.gif" width="90%" alt="v2.5.0 电脑端四态计划栏、动态顺延与全科刷题记忆曲线" />
  <p><sub>▲ v2.5.0 Windows 桌面端：左侧四态计划与暖橙虚线顺延日 × 顶栏复/新实时分项 × 全科刷题「今日应复 · 记忆曲线」</sub></p>
  <br/>
  <img src="assets/showcase/demo_v240_desktop_showcase.gif" width="90%" alt="电脑端无缝 SVG 实景引导、PPT 整卡大舞台推入与动效设置" />
  <p><sub>▲ 无缝单层 SVG 实景引导（零黑块零白线）× 专注大舞台 PPT 整卡推入 × 双滑块与动效总开关</sub></p>
  <br/>
  <img src="assets/showcase/demo_v232_desktop_zen_custom.gif" width="90%" alt="电脑端专注区自由拖拽缩放演示" />
  <p><sub>▲ 双向 FLIP 丝滑专注大舞台（默认 82%×78% 视口比例），支持自由拖至任意角落与四角缩放</sub></p>
</div>

- **双向 FLIP 丝滑专注模式（Zen Mode）**：开刷后四周侧栏平滑滑出、主词卡从原位无缝放大；按 `Esc` 同样平滑回缩，支持在设置中自由拖动专注区位置与大小；
- **左手电竞手感全键位（兼容 `1/2/3` 与方向键）**：`Q / W / E`（不认识 / 模糊 / 秒懂）· `A / D`（上/下翻词）· `S / Space`（显隐释义）· `R / F`（读单词 / 读例句）· `G`（一键回到最新词）· `Z`（撤回上一词）· `Esc`（展开侧栏）；
- **跨重启永久刷词历史 + 双端「⏭ 回到最新词」**：重启应用后仍可一路往回翻看任意已刷词并随时改选，回看时三键下方自动出现通栏 **「⏭ 回到最新词」** 按钮。

#### 5. Android 单手 6 阶盲刷 × 零抖动自动专注 × 三级情绪震动
<div align="center">
  <img src="assets/showcase/demo_mobile_blind_study.gif" width="90%" alt="Android 音量键盲刷与三级情绪震动演示" />
  <p><sub>▲ 手机端音量下键 1/2/3 & 上键 1/2/3 六阶盲刷 + 分级情绪化震动反馈</sub></p>
  <br/>
  <img src="assets/showcase/demo_mobile_immersive.gif" width="90%" alt="手机端全屏电影沉浸视觉演示" />
  <p><sub>▲ 全屏电影级沉浸视觉（一词一图）× 轻透晶体暗玻卡片</sub></p>
</div>

- **零抖动手机自动专注模式**：开刷后精确同步收起顶栏、计划栏、进度条与底部切科栏，**音量滑块平滑贴底常驻不隐藏**；
- **物理音量键 6 阶全盲刷**：音量下键 `1 秒懂 / 2 模糊 / 3 不认识`，音量上键 `1 显隐 / 2 上翻 / 3 下翻`；
- **原生低延迟 `AudioTrack` PCM 节奏音效 + 三级情绪化震动反馈**：设置页提供 **「手按屏幕选择震动」** 与 **「音量键选择震动」** 两枚独立开关，并支持可视化主页布局拖拽。

#### 6. 双引擎跨端实时同步、下载中心与阅读检验卷
<div align="center">
  <img src="assets/showcase/showcase_settings_sync.png" width="90%" alt="设置中心与双引擎同步面板" />
  <p><sub>▲ Apple 风格统一圆角设置中心 × 零配置官方云同步 / 同 Wi-Fi 免网页局域网直连面板</sub></p>
</div>

- **官方云端 + 私有自建 + 免网页局域网直连**：支持云账号跨网实时单调合并（含 **SRS 记忆曲线档案、动态顺延日账本与刷词历史** 无损同步），同时支持同 Wi-Fi 下 UDP 自动发现电脑后台直连同步与极客私有节点配置；
- **电影级四级视觉引擎 & 官方下载中心（0ms 秒开）**：一词一图 → 按需下载高清视觉资源包 → 自定义词库可选联网补图 → 24 组轻量离线场景优雅降级；
- **课后仿六级真题阅读检验卷 & AI 一键录词**：按「不认识 >> 模糊 > 秒懂」加权自动生成 Section A 选词填空 + Section C 仔细阅读检验卷。

### 仓库目录结构

```text
DingDeck/
├─ android/                     # Android 原生壳工程 (AndroidManifest.xml + MainActivity.java)
├─ assets/                      # 应用图标 (.ico / .png) 与 README/Release 演示动图 (showcase/)
├─ data/                        # 开放式 JSON 词库、题库与下载中心目录（唯一数据源）
│  ├─ cet6.json                 # 六级精选 800 词 + 60 熟词僻义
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
│  ├─ dingdeck_server.py        # PBKDF2 + JWT + SRS/日程单调合并 + SSE 实时推送
│  ├─ Dockerfile / docker-compose.yml
│  └─ DEPLOY_GUIDE.md           # 官方公网部署与极客自建完整指南
├─ src/
│  └─ desktop_app.py            # Windows 桌面端入口（WebView2 + 磁盘持久化 + LAN 同步）
├─ web/                         # 双端响应式前端源码（srs.js / app.js / sync.js / onboarding.js / 离线 KaTeX）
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

# 2. 编译 Windows 单文件原生 .exe -> dist/DingDeck-v2.5.0-Windows-x64.exe
python scripts/build_exe.py

# 3. 编译并签名 Android .apk（需安装 JDK 8+ 与 Android SDK，无需 Gradle）
#    -> dist/DingDeck-v2.5.0-Android.apk
python scripts/build_apk.py

# 4. 部署零依赖云端同步服务端（详见 server/DEPLOY_GUIDE.md）
python3 server/dingdeck_server.py --host 0.0.0.0 --port 18770
```

> 签名证书 `*.jks` 与本地配置 `android/signing.local.properties` 已被 `.gitignore` 严格排除，请妥善备份发布私钥以便后续覆盖升级。

### Roadmap（开发路线图）

- [x] 全科自适应艾宾浩斯 SRS 记忆曲线（词汇 + 数一/自控/政治母题）+ 动态顺延日程与四态语义色块
- [x] 双端离线持久化（Windows 磁盘原子写入 + Android 原生存储 + 跨重启刷词历史永久保存）
- [x] Windows 三栏 Pro 工作台 + 双向 FLIP 专注沉浸大舞台 + 左手 `QWE+ASD` 电竞手感键位
- [x] Android 音量键 6 阶盲刷（下 1/2/3 · 上 1/2/3）+ 零抖动自动专注 + 三级情绪化震动双开关
- [x] PPT 同款整卡推入 / 仅文字轻滑双动效风格 + 双节奏时长滑块 + 低配机全动效开关
- [x] 历年全量真题词频大词库（20,500+ 词）+ 扫词表三向排序全视图同步（降序 / 升序 / 乱序）
- [x] 无缝单层 SVG 聚光灯实景交互式新手引导 + 电影级沉浸视觉 + 官方下载中心（0ms 秒开）
- [x] 双引擎跨端实时同步（官方/自建多用户云服务器 + 免网页局域网 UDP 直连，含 SRS 与日程合并）
- [ ] 官方公网云服务器正式上线与词库云端 OTA 热更新（免重装安装包拉取新词库）
- [ ] 官方 1,310+ 词高清「一词一图」视觉记忆资源包正式发布
- [ ] 客观/主观自定义题库图形化导入

---

## English

**DingDeck (叮卡·全科词题速刷台)** is a lightweight, offline-first, fully decoupled **cross-platform flashcard and multi-subject exam sprint studio**:
- Powered by an **Adaptive Ebbinghaus SRS Memory Curve & Dynamic Rollover Plan Engine** covering both vocabulary decks and full-subject exam banks (Math I, Automatic Control 816, Politics);
- Ships out of the box with **full-history frequency-ranked past-exam vocabulary decks (1986–2026 across CET-6 written/listening/merged, CET-4 listening, and Kaoyan English I & II — 20,500+ entries)** plus structured multi-subject exam banks and one-click AI-assisted custom deck import;
- A single unified codebase compiles both a **native one-handed Android Offline App (`.apk`)** and a **native 3-column Windows Desktop Studio (WebView2 `.exe`)**, backed by a **zero-dependency Python + SQLite multi-user cloud sync server**.

### Ready-to-Run Downloads (GitHub Releases)

Download the latest signed releases from **[Releases](../../releases)** (in-place upgrades seamlessly migrate and preserve all local study progress, SRS memory schedules, and review history):

| Platform | Latest Release Binary | Highlights |
| :--- | :--- | :--- |
| **Android 5.0+ (Recommended)** | `DingDeck-v2.5.0-Android.apk` | Native offline app · Adaptive Ebbinghaus SRS & dynamic rollover 4-state schedule · Daily auto-open drawer · Jitter-free Mobile Zen & pinned bottom volume slider · 6-action volume-key blind study · Graded emotional haptics · PPT push · Low-end motion switches |
| **Windows 10/11 (x64)** | `DingDeck-v2.5.0-Windows-x64.exe` | Native WebView2 desktop studio · 4-state sidebar plan & live split Rev/New breadcrumb · Bidirectional FLIP Zen stage & drag/resize customizer · Whole-stage PPT push · Left-hand `QWE+ASD` gaming keybindings · Cloud & LAN real-time sync |

### Key Features

#### 1. Adaptive Ebbinghaus SRS Memory Curve & Dynamic Rollover Plans (`v2.5.0`)
- **Unified Memory Curve Across Vocab & Multi-Subject Quizzes**:
  - **Known (`ok`)**: Progresses through Ebbinghaus intervals **`+1 → +3 → +7 → +15 → +30` days** so mastered words return right before forgetting without cluttering your daily queue;
  - **Fuzzy (`mid`)**: Re-queues 9 cards later in-session and uses conservative intervals **`+1 → +2 → +4 → +8 → +15` days**;
  - **Forgot (`no`) / Wrong**: Re-queues 4 items later, adds to the Wrong Deck, and resets to `Lv.1` (`+1 day` review);
  - **Full-Subject Quiz SRS**: Math I, Automatic Control 816, and Politics each track per-question SRS schedules with a dedicated **`今日应复 (N)` (Due Today)** review tab and live `记忆到期 · Lv.X` card badges.
- **Dynamic Calendar Rollover & Proportional Interleaving**:
  - Tomorrow's review pool includes ONLY words you actually learned (never forcing unstudied words into review), while any unlearned quota rolls seamlessly into tomorrow's new-word slot and pushes excess words into newly generated extended days (`Day 5`, `Day 6...`).
  - Reviews and new words are proportionally interleaved throughout the session for natural retention, with optional `All (Mixed) / Review Only / New Only` filtering.
- **Dual-Layer Progress Display, 4-State Semantic Colors & Daily First-Open Ritual**:
  - **Top-Left Toggle & Desktop Breadcrumb**: Live split display (`Day 2 · 复47/80+新118/200`) tinted with the day's semantic status color;
  - **Drawer Pills & Desktop Sidebar**: Combined daily totals (`80/200`, `165/280`, `0/351`), keeping the top overall progress bar (`#progWrap`) intact for quick glances;
  - **4-State Color System**: `<50%` Light Coral Red · `50%–99%` Light Lemon Yellow · `100%` Light Emerald Green · **Overdue Extended Days (`Day 5+`)**: **Warm Tangerine background + 1.5px Dashed Orange Border + solid `延` micro-badge** with a top rollover summary banner;
  - **Daily First-Open Auto-Select**: Automatically focuses today's latest Day and expands the mobile schedule drawer on your first open each day, collapsing immediately the moment you tap any study option.

#### 2. Full-History Frequency-Ranked Decks × Synchronized Multi-View Sorting
All English decks are built via deterministic lemmatization and real exam frequency counting (0 missing definitions or POS tags). Switch between **Frequency Descending ↓ / Frequency Ascending ↑ / Random Shuffle (with Reshuffle)** inside the **Word List** view — your chosen order automatically syncs across **Word List, Flashcards, and 4-Choice Quiz**.

| Category | Built-In Deck / Bank | Size | Corpus & Details |
| :--- | :--- | :--- | :--- |
| **Curated Sprint** | **CET-6 Curated** | 800 words + 60 polysemy | Core high-yield words across 99 papers (1990–2026.06) with bilingual sentences & collocations |
| **Curated Sprint** | **Kaoyan EN1 Curated** | 800 words + 50 polysemy | Core high-yield words across full history (1986–2026) with bilingual sentences & collocations |
| **Full-History** | **CET-6 Merged (Paper + Listening)** | **6,958 words** + 60 polysemy | Deduplicated union of 99 written papers + 103 listening sets with combined frequency breakdown |
| **Full-History** | **CET-6 Complete Frequency** | **6,201 words** + 60 polysemy | All valid words from 99 CET-6 written papers (1990–2026.06) with syllabus tags & exam quotes |
| **Full-History** | **CET-6 Listening Complete** | **4,503 words** | All valid words from 103 CET-6 listening sets (1991–2026.06), boilerplate stripped |
| **Full-History** | **CET-4 Listening Complete** | **1,992 words** | All valid words from 42 CET-4 listening sets (1993–2026.06), sorted by listening frequency |
| **Full-History** | **Kaoyan EN1 Complete** | **4,033 words** + 50 polysemy | All valid words across 1986–2026 Kaoyan English I past exams |
| **Full-History** | **Kaoyan EN2 Complete** | **2,259 words** | All valid words across 2010–2026 Kaoyan English II past exams |
| **Exam Banks** | **Kaoyan Math I (301)** | 66 curated problems | Choice / Fill-in / Proof · Offline KaTeX math rendering + SRS due review |
| **Exam Banks** | **Automatic Control (816)** | 63 curated problems | Choice / Short-answer / Bode & root-locus plots · 13 diagrams + SRS due review |
| **Exam Banks** | **Kaoyan Politics (101)** | 114 sprint items | Single-choice / Multi-choice / Essay + SRS due review |

#### 3. PPT Whole-Card Push, Timing Sliders & Low-End Motion Controls
- **Dual Card-Slide Styles**: Switch in Settings between **PPT Whole-Card Push** and lightweight **Text-Only Light Slide & Fade**.
- **Precision Timing Sliders**: Customize **Known Brief-Reveal Duration (`0s–5.0s`, default `0.55s`)** and **Card Slide Duration (`0s–1.2s`, default `0.48s`)**.
- **Granular Motion Performance Controls**: **Master Motion Switch** + 4 independent toggles (**Card Slide / Zen Morph / Immersive Backdrop Motion & Blur / UI Micro-Animations**).

#### 4. Desktop Pro Studio, Android Blind Study & Dual-Engine Sync
- **Windows Desktop**: Bidirectional FLIP Zen stage (`82vw × 78vh` default) + free drag/resize customizer, left-hand `QWE+ASD` gaming keybindings, persistent cross-restart history + `⏭ 回到最新词` button, and seamless SVG-mask 7-step live onboarding.
- **Android App**: Jitter-free Mobile Auto-Focus Zen with bottom-pinned volume bar, 6-action physical volume-key blind study (Down 1/2/3 & Up 1/2/3), native `AudioTrack` PCM SFX + graded emotional haptics with dual toggles, and Cinema Immersive Mode (`blur(6px)` crystal glass).
- **Cloud & LAN Sync**: Zero-config official cloud sync + geek self-hosted option + browser-free Wi-Fi UDP/SSE LAN sync with conflict-free monotonic merge for **SRS memory curves, dynamic day ledgers, and review history**.

### Build & Run from Source

```bash
git clone https://github.com/SuperLM-Yuan/DingDeck.git
cd DingDeck
pip install -r requirements.txt

# 1. Run Desktop Studio directly from source
python src/desktop_app.py

# 2. Build standalone Windows .exe -> dist/DingDeck-v2.5.0-Windows-x64.exe
python scripts/build_exe.py

# 3. Compile & sign Android .apk (requires JDK 8+ & Android SDK; no Gradle needed)
#    -> dist/DingDeck-v2.5.0-Android.apk
python scripts/build_apk.py

# 4. Run zero-dependency multi-user cloud sync server (see server/DEPLOY_GUIDE.md)
python3 server/dingdeck_server.py --host 0.0.0.0 --port 18770
```

> Release signing keystores (`*.jks`) and `android/signing.local.properties` are strictly gitignored. Back up your release keystore safely to enable seamless in-place APK upgrades.

---

## License

[MIT License](LICENSE)
