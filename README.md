<div align="center">

<img src="assets/app_icon.png" width="96" height="96" alt="叮卡 DingDeck">

# 叮卡 DingDeck · 全科词题速刷台

[![Version v2.6.0](https://img.shields.io/badge/Version-v2.6.0-2563EB?style=flat-square&logo=github&logoColor=white)](#download)
[![Platform Android and Windows](https://img.shields.io/badge/Platform-Android%20%7C%20Windows-0EA5E9?style=flat-square)](#download)
[![SRS Dual Mode](https://img.shields.io/badge/SRS-Dual%20Mode-F97316?style=flat-square)](#plans)
[![Vocab 27,546 entries](https://img.shields.io/badge/Vocab-27%2C546%20Entries-10B981?style=flat-square)](#decks)
[![Sync Cloud and LAN](https://img.shields.io/badge/Sync-Cloud%20%2B%20LAN-8B5CF6?style=flat-square)](#sync)
[![License MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](LICENSE)

**背单词、刷真题，把自己的教材做成复习卡。**<br>
*Offline flashcards, spaced repetition and exam practice for Android and Windows*

**[下载 Releases](https://github.com/SuperLM-Yuan/DingDeck/releases)** &nbsp;·&nbsp; [快速上手](#try-it) &nbsp;·&nbsp; [学习计划](#plans) &nbsp;·&nbsp; [教材制卡](#materials) &nbsp;·&nbsp; [学习战绩](#records) &nbsp;·&nbsp; [源码构建](#build) &nbsp;·&nbsp; [English](#english)

</div>

<p align="center">
  <img src="assets/showcase/demo_v260_intro.gif" width="100%" alt="从叮卡桌面端导入两道极限题，填写解题过程并查看知识点成就墙">
  <br><sub>v2.6.0 实录 · 导入试卷 → 写下解题思路 → 在成就墙查看用过的知识点</sub>
</p>

<a id="download"></a>

## 📥 下载与升级

在 [GitHub Releases](https://github.com/SuperLM-Yuan/DingDeck/releases) 的 Assets 中选择对应安装包。下表列出 **v2.6.0** 的文件名。日常背词、做题、导题和本地制卡都可以离线使用。

| 平台 | 文件 | 使用方式 |
| --- | --- | --- |
| Windows 10 / 11 x64 | `DingDeck-v2.6.0-Windows-x64.exe` | 放进可写目录后运行。桌面窗口使用 WebView2，进度保存在 EXE 同目录的 `user_progress.json`。 |
| Android | `DingDeck-v2.6.0-Android.apk` | 安装 APK 后打开「叮卡」。建议更新系统 WebView，使用音量键刷卡前先在设置中开启该功能。 |

**升级前**，在「设置 → 全科进度备份与恢复」导出进度。Windows 用户请关闭旧程序，在原目录更换 EXE，并保留存档。Android 用户请使用相同签名的 APK 覆盖安装。自建同步服务也请[更新到配套版本](server/DEPLOY_GUIDE.md)。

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

在「设置 → 本库日程」单独设置。比如六级词汇按考试日期倒推，数学题库每天自由刷 10 题。切换模式会保留已学内容和复习进度。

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

| 资料 | 从哪里导入 | 叮卡会做什么 |
| --- | --- | --- |
| 试题文本、TXT | 试题文本 | 支持单选、多选、不定项、判断、填空和简答。可写答案、解析与知识点。 |
| Word `.docx` | Word / Excel | 按题型和题号拆分，识别部分括号、红字和下划线答案。 |
| Excel `.xls` / `.xlsx` | Word / Excel | 每行一道题，列顺序为题干、答案、解析、选项 A、选项 B…… |
| 结构化 JSON | AI 导题 | 粘贴题目数组直接预览，也可用个人模型整理原题。 |
| 文字版 PDF、DOCX、TXT、Markdown | 教材制卡 | 从章节、定义和关键句提取问答卡，核对后放入每日计划。 |
| 自定义英语词表 | 导入英语词表 | 按界面示例导入 JSON 词表，使用刷卡、四选一和扫词表。 |

<p align="center">
  <img src="assets/showcase/demo_v260_book.gif" width="720" alt="导入微积分教材摘记，预览四张知识卡，翻面核对极限与连续性的定义">
  <br><sub>教材制卡 · 先回忆，再翻面核对。没记清的卡片会回到练习队列。</sub>
</p>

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

**遇见 +3 XP，使用 +5 XP。** 英语词汇统计阅读卷中的出现与选填，其他科目按知识点归并。熟练度分为初识、拾光、进阶、精通、卓越、星耀六档，门槛依次为 0、8、24、56、112、200 XP。曲线是复习间隔示意，经验值反映练习记录。

<sub>本页 v2.6.0 动图录自项目实际界面，采用示例题目、模拟日期和独立学习记录。竖屏演示使用浏览器移动端布局。</sub>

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

这些演示保留了对应版本的界面。当前计划规则和入口以上方 v2.6.0 演示为准。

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
| 个人 AI 接口 | 在「导入学习资料」中填写兼容 Chat Completions 的完整地址、模型名和可选密钥。只有主动选择并确认 AI 分析后才会发送相关资料或解题过程。密钥仅留在当前会话，服务商可能收费。 |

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
2. Choose a schedule for each deck. **Free mode** keeps the active queue when you switch Day labels. Catch-up work counts towards both goals, while actual activity is counted once. **Strict mode** spreads unseen items over your chosen deadline and adds due reviews. Past days are read-only. Future groups are available early.
3. Write down your reasoning before answering. The achievement wall separates topics a question covers from methods you actually used. You can correct the suggested tags, including on an incorrect answer.
4. Open the app icon or progress bar for daily, monthly and yearly summaries. In vocabulary decks, the reading paper grows as you study. Once you start answering, new questions are appended without replacing existing answers.

### Import and privacy

Use **＋ 导入** on desktop or **设置 → 导入学习资料** on mobile. Paste text or JSON, load DOCX or Excel questions, or extract cards from text-based PDFs, DOCX, TXT and Markdown. Review the preview before saving. Scanned PDFs need OCR first.

Local study and rule-based extraction work without an AI key. Optional model requests go to the endpoint you configure after confirmation. Keys stay in the current session. Enabling sync also transfers your imported decks and learning history. Back up your progress before upgrading and update both Python files on self-hosted servers.

## License

[MIT License](LICENSE) · Bundled document readers and character maps carry their own licenses in [web/vendor/import](web/vendor/import).
