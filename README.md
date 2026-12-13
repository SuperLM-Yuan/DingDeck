<div align="center">

<img src="assets/app_icon.png" width="96" height="96" alt="叮卡 DingDeck">

# 叮卡 DingDeck · 全科词题速刷台

[![Version v2.7.0](https://img.shields.io/badge/Version-v2.7.0-2563EB?style=flat-square&logo=github&logoColor=white)](#download)
[![Platform Android and Windows](https://img.shields.io/badge/Platform-Android%20%7C%20Windows-0EA5E9?style=flat-square)](#download)
[![Handwriting](https://img.shields.io/badge/Sketchpad-Pen%20%2B%20Touch-0D9488?style=flat-square)](#ink)
[![Interactive Math](https://img.shields.io/badge/Math-Interactive-DB2777?style=flat-square)](#graphs)
[![SRS Dual Mode](https://img.shields.io/badge/SRS-Dual%20Mode-F97316?style=flat-square)](#plans)
[![Vocab 27,546 entries](https://img.shields.io/badge/Vocab-27%2C546%20Entries-10B981?style=flat-square)](#decks)
[![Sync Cloud and LAN](https://img.shields.io/badge/Sync-Cloud%20%2B%20LAN-8B5CF6?style=flat-square)](#sync)
[![License MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](LICENSE)

**背单词，动笔做真题，把自己的教材变成每天能练的复习卡。**<br>
*Study offline. Work through problems by hand. Explore the maths behind each answer.*

**[下载安装](#download)** · [手写解题](#ink) · [动态图解](#graphs) · [教材制卡](#materials) · [学习计划](#plans) · [学习战绩](#records) · [源码构建](#build) · [English](#english)

</div>

<p align="center">
  <img src="assets/showcase/demo_v270_ink.gif" width="100%" alt="在考研数一第一题展开手写草稿，用泰勒展开求出 a 和 b，选中 B，再收起草稿回到专注模式">
  <br><sub>考研数一 · 左边读题，右边推导。收起草稿，回到刚才的专注布局。</sub>
</p>

<a id="download"></a>

## 📥 下载与升级

在 [GitHub Releases](https://github.com/SuperLM-Yuan/DingDeck/releases) 中展开 **v2.7.0 → Assets**，按设备选择安装包。日常背词、做题、手写草稿、动态图解和本地制卡都可以离线使用。

| 平台 | 文件 | 使用方式 |
| --- | --- | --- |
| Windows 10 / 11 x64 | `DingDeck-v2.7.0-Windows-x64.exe` | 放进可写目录后运行。桌面窗口使用 WebView2，进度保存在 EXE 同目录的 `user_progress.json`。 |
| Android 手机 / 平板 | `DingDeck-v2.7.0-Android.apk` | 安装 APK 后打开「叮卡」。建议更新系统 WebView，使用音量键刷卡前先在设置中开启该功能。 |

**升级前**，在「设置 → 全科进度备份与恢复」导出进度。Windows 用户请关闭旧程序，在原目录更换 EXE，并保留存档。Android 用户请使用相同签名的 APK 覆盖安装。自建同步服务也请[更新到配套版本](server/DEPLOY_GUIDE.md)。

> **用过 Android 预览版？** 正式版与预览版可并存，存档相互独立。要迁移学习进度，请先在预览版导出备份。手写笔迹和个人 AI 密钥留在本机，进度备份不包含这两项。保留重要草稿后再卸载预览版。

<a id="ink"></a>

## ✍️ 刷到一道题，直接在旁边写

打开 **考研数一 → 第 1 题 → 手写**，就能试首页动图里的极限题。英语阅读卷也有同样的草稿入口。平板可在设置中开启检测到笔时自动展开。

### 写在草稿上的一步，怎么变成成就墙上的 5 XP？

这道题涉及「极限」和「泰勒展开」。点右上角 **识别笔迹**，再展开草稿下方的 **已计入 1 个方法**，就能核对转写出的算式和方法。识别有误时，修改后点更新即可。

<p align="center">
  <img src="assets/showcase/demo_v270_ink_xp.gif" width="100%" alt="加速手写极限题，点击识别笔迹，展开核对转写结果，查看泰勒展开从 3 XP 升到 8 XP">
  <br><sub>这次识别记录了「泰勒展开」。遇见 3 XP ＋ 使用 5 XP，刚好从「初识」升到「拾光」。「极限」仍是 3 XP。</sub>
</p>

<details>
<summary>这段演示是怎样录制的？</summary>

在 v2.7.0 界面中模拟手写笔输入，由本机运行的 GLM-4.6V-Flash 识别同一份笔迹。录制时回放识别结果，整理了公式排版并压缩等待时间。经验值取自叮卡实际计分，镜头缩放、点击波纹和经验增长动画为后期演示效果。不同模型的识别结果可能不同。

</details>

| 想做什么 | 怎么操作 |
| --- | --- |
| 一行公式写到边缘 | 在「仅用笔」模式下，单指拖动画布继续写。双指可平移、缩放，鼠标可按住右键拖动。 |
| 找回刚才的推导 | 点「总览」查看全部笔迹，点「回原点」恢复初始视野。草稿按题目或阅读卷保存在本机。 |
| 回看上一题 | 在题卡区域右滑，左滑向前返回。电脑也可用方向键。回看不会重复计分。 |
| 把解法记入成就墙 | 在学科题里写下思路，或接入支持图片的模型后点「识别笔迹」。核对自动记录的方法，有误可修改。 |

<a id="graphs"></a>

## 📐 把割线拉近一点，斜率会变成多少？

打开 **考研数一 → 学习战绩 → 成就墙**，搜索「导数」，展开卡片并点「放大操作」。在 **y = x²** 上固定 A(1, 1)，让 B 沿曲线靠近 A。

<p align="center">
  <img src="assets/showcase/demo_v270_graph.gif" width="100%" alt="展开导数知识点，拖动曲线上的 B 点，观察割线从左右两侧逼近切线">
  <br><sub>把横向距离 h 调到 0.01，割线斜率是 2.01。再试试从左边靠近。</sub>
</p>

当 h ≠ 0 时，割线斜率为 **2 + h**。两点重合时差商没有定义，但从两边靠近都会得到同一个极限 **2**。换成绝对值函数，看看原点两侧的斜率还相同吗？

<sub>本页 v2.7.0 动图在浏览器中使用独立存档录制。首页手写、动态图解和教材制卡使用 Android 预览包内的界面与题库，手写识别演示使用正式版界面。下方旧版示例保留对应版本的界面。</sub>

<a id="try-it"></a>

## 🚀 快速上手 · 用两道极限题试一次

同一道极限题，解析用了洛必达法则，你却用等价无穷小算出了答案。叮卡会把**题目涉及的方法**和**你实际用过的方法**分开记录。在成就墙上，同一个知识点可以跨试卷累计。

桌面端点击左上角 **＋ 导入**，手机端打开 **设置 → 导入学习资料 → 导入**。选择「试题文本」，粘贴下面的内容，点击「本地预览」，核对答案和知识点后确认导入。

```text
1. 当 x 趋于 0 时，sin(x) / x 的极限是多少？
A. 0  B. 1  C. 2  D. 不存在
答案：B
解析：可用等价无穷小，也可用洛必达法则。
知识点：极限、等价无穷小、洛必达法则

2. 当 x 趋于 0 时，(1−cos x) / x² 的极限是多少？
A. 0  B. 1  C. 1/2  D. 不存在
答案：C
解析：用泰勒展开或洛必达法则。
知识点：极限、泰勒展开、洛必达法则
```

做第一题时展开「我的解题过程」，输入「用等价无穷小，sin x ∼ x，所以极限为 1」，核对自动识别的方法后选 B。点击叮卡图标或学习进度条，进入 **学习战绩 → 成就墙**。

| 知识点 | 已遇见 | 已使用 | 为什么 |
| --- | ---: | ---: | --- |
| 等价无穷小 | 1 | 1 | 第一题涉及它，你也写出了这个方法。 |
| 洛必达法则 | 2 | 0 | 两题都能用，当前解法没有用到。 |
| 泰勒展开 | 1 | 0 | 第二题涉及它，你还没用它解题。 |

确认导入时，每道题涉及的知识点记一次遇见。提交作答时记录实际使用的方法，答错也可以记录。**同一题的同一知识点每天最多各计一次**，重新打开页面不会重复加分。识别结果可手动修正。

<a id="plans"></a>

## 🧠 双模式学习计划 · 每个库都有自己的节奏

在 **设置 → 学习计划** 打开「本库加入学习计划」，或展开「选择其他学科和词库」一次勾选多个库。带「计划中」标签的库才会显示目标进度色和 Day 完成状态。未加入计划的词库也能浏览 Day，过去显示实际学习量，未来显示预计批次。学习按实际日期记录，不锁定、不顺延。

**竖屏切换 Day** 时可以连续点选，开始给单词评分或作答后，Day 栏才会自动收起。关闭自动专注时同样生效。想再次展开，点左上角的 Day 按钮。

每个库可以独立设置节奏。比如六级词汇按考试日期倒推，数学题库每天自由刷 10 题。切换模式会保留已学内容和复习进度。

<table>
  <tr><th width="50%">自由记忆 · 换 Day，保留当前卡片</th><th width="50%">严格顺延 · 换 Day，切换学习内容</th></tr>
  <tr>
    <td align="center"><img src="assets/showcase/demo_v260_plan.gif" width="300" alt="昨天完成 19 项，今天补刷最后一项，Day 1 变绿并标记补，随后回到今日计划"></td>
    <td align="center"><img src="assets/showcase/demo_v260_strict.gif" width="300" alt="查看昨日未完成情况和橙色顺延日，提前进入 Day 3 刷词并打开对应词表"></td>
  </tr>
  <tr>
    <td>每日目标包含新学和复习。补刷昨天的 1 个词，昨天和今天的进度都能增加 1，实际学习量只增加 1。补齐后的「补」可在设置中隐藏。</td>
    <td>填写想用几天学完，系统分摊剩余新内容，再加到期复习。往日只读，未来可提前刷。需要多用几天时，计划末尾会出现橙色虚线「延」。</td>
  </tr>
</table>

- **进度颜色**　低于 50% 为红色，达到 50% 但未完成为黄色，达标为绿色。Day 下方区分复习和新学数量。
- **复习日期**　按实际学习日计算。连续顺利回忆时，复习间隔依次为 1、3、7、15、30 天。模糊或答错会影响下次复习时间。
- **跨天继续**　第二天重新打开，先看昨天的完成情况。一直开着跨过零点，应用会衔接今天的队列。
- **考试倒计时**　桌面端点击「编辑倒计时」，或在设置里的「冲刺仪表盘」添加、修改、移除考试。倒计时由你填写，所有题库共用，日期不会自动跟随考试公告更新。

<a id="materials"></a>

## 📚 试卷导入与教材制卡

点 **＋ 导入 → 教材制卡 → 查看示例 → 本地预览**。这份两章的微积分摘记可以生成 **7 张卡**，包括概念、语义挖空、公式填空、例题、定理和证明。确认导入前可以逐张修改和取舍。

<p align="center">
  <img src="assets/showcase/demo_v270_book.gif" width="100%" alt="导入导数与变化率的教材示例，预览七张卡片，翻面回忆后从教材目录发起已学自测">
  <br><sub>从课文到自测 · 翻面核对原文，回到目录查看章节与未制卡的段落。</sub>
</p>

**原文关联率**反映可读取正文里有多少段落关联了卡片。打开「教材目录」可逐章核对遗漏。**已学自测 / 章节自测**每次从已掌握的卡片中抽取最多 10 张，优先抽取错过的内容。对照参考答案自评，结果单独记录。

| 资料 | 从哪里导入 | 叮卡会做什么 |
| --- | --- | --- |
| 试题文本、TXT | 试题文本 | 支持单选、多选、不定项、判断、填空和简答。可写答案、解析与知识点。 |
| Word `.docx` | Word / Excel | 按题型和题号拆分，识别部分括号、红字和下划线答案。 |
| Excel `.xls` / `.xlsx` | Word / Excel | 每行一道题，列顺序为题干、答案、解析、选项 A、选项 B…… |
| 结构化 JSON | AI 导题 | 粘贴题目数组直接预览，也可用个人模型整理原题。 |
| 文字版 PDF、DOCX、TXT、Markdown | 教材制卡 | 按章节整理概念、公式和例题。可从卡片回看原文，也可以按章自测。 |
| 自定义英语词表 | 导入英语词表 | 按界面示例导入 JSON 词表，使用刷卡、四选一和扫词表。 |

导入试卷后，在 **扫卷模式** 按试卷和题型筛选，也能搜索题干、答案与考点。**公式与考点地图**按知识点整理原卷中的公式与解析摘录。做错的题保留在错题本，之后答对也能回顾。

导题预览会去重，缺少答案或选项不完整的题目会提示检查。扫描版 PDF 请先做 OCR。复杂公式、图片题和跨页表格可能丢失信息，导入前请对照原文。可以先用一章试试，再决定是否导入整本书。

<a id="records"></a>

## 🏆 动态阅读卷与学习战绩

<table>
  <tr><th width="50%">用今天学过的词做一份阅读卷</th><th width="50%">从学习记录追到一张卡片</th></tr>
  <tr>
    <td align="center"><img src="assets/showcase/demo_v260_reading.gif" width="300" alt="从 29 词补到 30 词，解锁阅读卷并选词填空，继续学词后原答案仍保留"></td>
    <td align="center"><img src="assets/showcase/demo_v260_records.gif" width="300" alt="按月和按日查看学习分布，展开记录明细，再展开成就墙上的单词卡片"></td>
  </tr>
  <tr>
    <td>自由模式通常学满 30 词解锁，当天目标更少时按较小目标。严格模式按所选 Day 的词表出卷。已作答后，再次进入只在卷末追加新题。</td>
    <td>按日、月、年或全部词库看学习分布。点击明细，每次查看 5 项。成就墙支持搜索、展开单词记忆曲线和查看知识点来源。</td>
  </tr>
</table>

| 成就记录 | 每个知识点的经验 | 触发条件 |
| --- | ---: | --- |
| 遇见 | +3 XP | 题目涉及这个知识点。 |
| 直答命中 | +2 XP | 首次作答时未写过程，直接选对。答错没有直答奖励。 |
| 使用 | +5 XP | 解题过程中实际用到了这个方法，答错也可以记录。补充方法后，同一考点的使用奖励替代直答奖励。 |

英语词汇统计阅读卷中的出现与选填。熟练度分为初识、拾光、进阶、精通、卓越、星耀六档，门槛依次为 0、8、24、56、112、200 XP。曲线是复习间隔示意，经验值反映练习记录。

<a id="decks"></a>

## 🎯 内置词库、题库与快捷操作

**8 个英语词库 · 27,546 条词汇记录 · 3 个学科题库 · 243 道题**<br>
词汇数量按各库独立计数，同一个词可能同时出现在精选、听力和全量词库中。

| 方向 | 内置内容 |
| --- | --- |
| 六级 | 精选 800 词、卷听合并 6,958 词、卷面 6,201 词、听力 4,503 词 |
| 四级 | 听力 1,992 词 |
| 考研英语 | 英一精选 800 词、英一全量 4,033 词、英二全量 2,259 词 |
| 学科题库 | 数学一 66 题、自控原理 816 共 63 题、政治 114 题。支持离线 KaTeX 公式与题图。 |

| 动作 | Windows 刷卡快捷键 | Android 音量键 |
| --- | --- | --- |
| 秒懂 / 模糊 / 不认识 | `E` / `W` / `Q` | 音量下单击 / 双击 / 三击 |
| 显示或隐藏释义 | `S` 或空格 | 音量上单击 |
| 回看上一词 / 向前翻 | `A` / `D` | 音量上双击 / 三击 |

标记「模糊」或「不认识」后，释义会停留。看完再单击音量下或按空格继续。设置中可以调节切卡速度、震动和专注模式。

<details>
<summary>更多操作演示 · 按需打开旧版录屏与截图</summary>

这些演示保留了对应版本的界面，部分入口已调整。

- **v2.6.0 导入**　[导入试题与记录解法](assets/showcase/demo_v260_intro.gif) · [教材摘记制卡](assets/showcase/demo_v260_book.gif)
- **手机刷卡**　[音量键盲刷](assets/showcase/demo_mobile_blind_study.gif) · [沉浸配图](assets/showcase/demo_mobile_immersive.gif) · [专注模式](assets/showcase/demo_v232_mobile_zen.gif) · [整卡推入](assets/showcase/demo_v240_mobile_ppt_motion.gif)
- **桌面与入门**　[调整专注区域](assets/showcase/demo_v232_desktop_zen_custom.gif) · [桌面工作台](assets/showcase/demo_v240_desktop_showcase.gif) · [手机新手引导](assets/showcase/demo_v240_mobile_onboarding.gif)
- **词库与同步**　[扫词表排序](assets/showcase/demo_v240_sort_sync.gif) · [全量词表](assets/showcase/showcase_decks_list.png) · [同步设置](assets/showcase/showcase_settings_sync.png)
- **v2.5.0 日程演示**　[桌面计划](assets/showcase/demo_v250_desktop_srs_plan.gif) · [手机计划](assets/showcase/demo_v250_mobile_srs_plan.gif) · [学科题库复习](assets/showcase/demo_v250_mobile_quiz_srs.gif)

</details>

<a id="sync"></a>

## ☁️ 离线学习、跨端同步与个人 AI

| 场景 | 数据如何处理 |
| --- | --- |
| 本地学习 | 默认在本机保存进度。可导出 JSON 备份，Android 导出时会复制到剪贴板，请另行保存。 |
| 跨设备学习 | 可使用 Windows 局域网同步或自建 Python + SQLite 服务。开启同步后，导入的题库、知识卡和学习记录也会随进度传输。 |
| 个人 AI 接口 | 在「设置 → 连接 AI」选择服务商或自定义兼容接口。连接信息在本机加密保存，保存失败时仅本次运行有效。可随时清除。 |
| 手写识别 | 需要支持图片的模型。主动识别时会发送题目上下文和草稿图，服务商可能收费。勾选「不再提示」后，后续点击识别会直接发送。 |
| 教材与草稿 | 开启同步后，教材原文索引可包含未选入卡片的段落。手写笔迹保存在当前设备，换设备时请单独保留重要草稿。 |

本地知识点识别依赖规则，个人模型也可能判断有误。使用联网分析前，请检查发送内容、服务地址和费用。只导入或分享你有权使用的资料。

<a id="build"></a>

## 🛠️ 从源码运行与构建

建议使用 Python 3.10 或更高版本。在仓库根目录运行以下命令。

```bash
git clone https://github.com/SuperLM-Yuan/DingDeck.git
cd DingDeck
python -m pip install -r requirements.txt
python src/desktop_app.py
```

| 目标 | 命令 | 依赖和输出 |
| --- | --- | --- |
| Windows x64 | `python scripts/build_exe.py` | 在 Windows 上使用 PyInstaller 打包，输出到 `dist/`。 |
| Android | `python scripts/build_apk.py` | 安装 JDK 和 Android SDK，配置 `JAVA_HOME`、`ANDROID_HOME`。脚本直接使用 SDK Build Tools 编译和签名 APK。 |
| 自建同步服务 | `python server/dingdeck_server.py --host 127.0.0.1 --port 18770` | 本机启动。多设备部署、Docker 与持久化配置见[部署指南](server/DEPLOY_GUIDE.md)。 |

- `web/` 是两端共用的学习界面与逻辑，`data/` 存放内置词库、题库与资源索引。
- `src/desktop_app.py` 和 `android/` 分别提供 Windows 与 Android 容器。桌面端和云端共用 `server/study_merge.py`，部署时请与服务端主文件一起更新。
- Android 自行签名时请保管好密钥库，勿提交签名文件或本地配置。自行签名的 APK 与发布版签名可能不同。

<a id="english"></a>

## English

**DingDeck is an offline study app for Windows and Android.** Review vocabulary, practise exam questions and turn your own notes into recall cards. [Download a release](https://github.com/SuperLM-Yuan/DingDeck/releases) or [build from source](#build). The current interface is in Chinese.

### Try a study session

1. Pick one of eight English vocabulary decks or three question banks covering mathematics, control systems and politics. You can also import your own material.
2. Choose which decks follow a daily plan. Other decks still log practice and schedule reviews. **Free mode** keeps the active queue when you switch Day labels. Catch-up work counts towards both goals, while actual activity is counted once. **Strict mode** spreads unseen items over your chosen deadline and adds due reviews. Past days are read-only. Future groups are available early.
3. Write down your reasoning before answering. The achievement wall separates topics a question covers from methods you actually used. You can correct the suggested tags, including on an incorrect answer.
4. Open the app icon or progress bar for daily, monthly and yearly summaries. In vocabulary decks, the reading paper grows as you study. Once you start answering, new questions are appended without replacing existing answers.
5. Open the [sketchpad](#ink) alongside a question or reading paper. Pan and zoom with touch, then close the pad to return to your previous layout. Search for 导数 on the achievement wall to [drag a secant towards a tangent](#graphs).
6. [Turn a chapter into cards](#materials), check which paragraphs have a linked card and quiz yourself on up to ten learned cards at a time.

### Import and privacy

Use **＋ 导入** on desktop or **设置 → 导入学习资料** on mobile. Paste text or JSON, load DOCX or Excel questions, or extract cards from text-based PDFs, DOCX, TXT and Markdown. Review the preview before saving. Scanned PDFs need OCR first.

Local study and rule-based extraction work offline. Optional handwriting recognition sends the question context and a sketch to a vision-capable model you choose. You can skip future recognition prompts. AI settings and ink strokes stay on the device and are excluded from progress backups. Sync can transfer imported decks, textbook passages and learning history. Back up your progress before upgrading and update both Python files on self-hosted servers.

## License

[MIT License](LICENSE) · Bundled document readers and character maps carry their own licenses in [web/vendor/import](web/vendor/import).
