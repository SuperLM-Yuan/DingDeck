# 叮卡 · DingDeck

> **真题词频降序 × 一按即「叮」的开源离线闪卡与刷题台 · Frequency-ranked, key-tap rhythmic offline flashcard & quiz studio**
>
> 叮卡（DingDeck）是一套轻量、离线优先、完全解耦的**跨端闪卡记忆与刷题引擎**：所有词表与题库均采用标准开放的 JSON 数据结构，**开箱内置考研/六级真实词频降序词库与全科真题包**，并支持自由替换、扩展与自定义词表/题库（后续版本将支持图形化一键导入个人词表与题库）。一套源码同时构建 **Windows 原生三栏桌面客户端（WebView2 `.exe`）** 与 **Android 原生单手盲刷 App（`.apk`）**。

---

## 下载即用（GitHub Releases）

前往 **[Releases](../../releases)** 页面直接下载最新成品安装包：

| 平台 | Release 文件 | 说明 |
| --- | --- | --- |
| **Windows 10/11 (x64)** | `DingDeck-v1.5.2-Windows-x64.exe` | 真·单窗口原生 WebView2 桌面端，三栏专业工作台，进度原子写入同目录 `user_progress.json` |
| **Android 5.0+** | `DingDeck-v1.5.2-Android.apk` | 原生离线 App（桌面名：**叮卡**），支持音量下键 1/2/3 击盲刷、原生低延迟 PCM“叮！”音效、单手黄金拇指区 |

---

## 核心特性

### 1. 开放式 JSON 数据架构（开箱内置五大学科真题示范包）
当前默认内置 5 套开箱即用的高频冲刺数据包（也可随时替换为任意考试、语言或专业课的自定义词表与题库）：
- **英语六级（CET-6）**：800 真题高频核心词（2021–2026 词频降序）+ 60 组熟词僻义，**100% 配套标准词性与考场风双语例句**。
- **考研英语一（201）**：800 真题高频核心词（2020–2025 词频降序）+ 50 组熟词僻义，**100% 配套标准词性与双语例句**。
- **考研数学一（301）**：66 道母题（单选 30 / 填空 18 / 解答大题 18），内置离线 KaTeX 渲染与零基础公式提示。
- **自动控制原理（816）**：63 道母题（单选 30 / 简答 12 / 计算与绘图大题 21），内置 13 张工程配图与公式地图。
- **考研政治（101）**：114 道冲刺题（单选 48 / 多选 51 / 材料分析 15），支持多选题逐项判分。

### 2. 双端专属交互体验
- **Windows 桌面端（三栏专业工作台）**：
  - 左侧学科导航（含全科实时进度条）+ 学习计划/题型视图切换；
  - 中央专注主卡片 + 全键盘快捷键（`Space` 显隐释义 · `1/2/3` 不认识/模糊/秒懂 · `←/→` 上一词/返回 · `R` 朗读单词 · `E` 朗读例句）；
  - 右侧冲刺仪表盘（倒计时 + 进度 KPI）+ **可点击跳转回看的最近刷词足迹**；
  - 内置局域网服务，点击「手机同步」可让手机同 Wi-Fi 共享同一份电脑磁盘进度。
- **Android 手机端（单手盲刷体验）**：
  - **音量下键盲刷**：单击 = 秒懂（清脆“叮！”）、双击 = 模糊（温润双音）、三击 = 不认识（零延迟低沉双音 + 进错词本）；音量上键 = 翻面/朗读；
  - 原生 `AudioTrack` 44.1kHz PCM 实时合成节奏音效，开屏不触屏直接按音量键也能零延迟响铃；
  - **自然翻页右滑回看**：手指向右滑卡片查看上一词（默认仅展简明中文保持高度不变），下方高亮原选项并支持一键改选；
  - 顶部折叠式 Day 计划栏 + 底部居中磁吸切科条 + 操作键下沉至单手拇指黄金区。

---

## 仓库目录结构

```text
DingDeck/
├─ android/                # Android 原生壳工程 (AndroidManifest.xml + MainActivity.java)
├─ assets/                 # 叮卡 DD 应用图标 (.ico / .png)
├─ data/                   # 五大学科结构化 JSON 词库与题库（唯一数据源）
├─ scripts/
│  ├─ build_exe.py         # 一键构建 Windows 单文件原生 .exe
│  └─ build_apk.py         # 一键编译并签名 Android .apk（无需 Gradle）
├─ src/
│  └─ desktop_app.py       # Windows 原生桌面端入口（WebView2 + 磁盘持久化 + LAN 同步）
├─ web/                    # 双端响应式前端源码（HTML / CSS / JS + 离线 KaTeX + 工程配图）
├─ requirements.txt        # Python 依赖清单
├─ .gitignore
└─ LICENSE
```

---

## 从源码运行与自行编译

### 环境准备
```bash
git clone https://github.com/SuperLM-Yuan/DingDeck.git
cd DingDeck
pip install -r requirements.txt
```

### 1. 直接从源码启动桌面端
```bash
python src/desktop_app.py
```

### 2. 编译 Windows 原生 `.exe`
```bash
python scripts/build_exe.py
# 产物输出至：dist/DingDeck-v1.5.2-Windows-x64.exe
# 如需同时导出静态网页版到 docs/，可附加 --pages 参数
```

### 3. 编译并签名 Android `.apk`（无需 Gradle）
前置要求：已安装 **JDK 8+**（设置 `JAVA_HOME` 或加入 `PATH`）与 **Android SDK**（设置 `ANDROID_HOME`，包含 `build-tools` 与 `platforms/android-30+`）。
```bash
# 可选：通过环境变量指定发布签名口令（未设置时会自动生成本地开发证书）
# set DINGDECK_KS_PASS=your_secure_password
python scripts/build_apk.py
# 产物输出至：dist/DingDeck-v1.5.2-Android.apk
```
> 签名证书 `*.jks` 与本地配置 `android/signing.local.properties` 已被 `.gitignore` 严格排除，请妥善自行备份发布私钥以便后续覆盖升级。

---

## 自定义词表 / 题库与考后热更新（零代码维护）

所有词库与题库均以开放 JSON 解耦存放于 `data/` 目录（默认内置 `cet6.json` / `kaoyan_en1.json` / `math1.json` / `control816.json` / `politics.json`）：

1. **Windows 端热加载（免重编）**：将自定义的 `data/` 目录放在 `.exe` 同级目录下，程序启动时会自动优先加载外部 JSON 词库与题库，适合考后更新词频或挂载个人题库。
2. **重新打包发布**：更新 `android/AndroidManifest.xml` 中的 `versionCode` / `versionName`，运行 `scripts/build_exe.py` 与 `scripts/build_apk.py`，将 `dist/` 中的两个成品上传至 GitHub Releases 即可。

---

## Roadmap

- [x] 双端离线持久化（Windows 磁盘原子写入 + Android 原生存储 + 同 Wi-Fi 局域网同步）
- [x] Windows 三栏专业工作台 + 全键盘快捷键 + 实时足迹回看
- [x] Android 音量下键 1/2/3 击盲刷 + 原生 PCM 节奏音效 + 自然右滑回看改选
- [ ] 客户端内图形化**一键导入自定义词表 / 题库**（CSV / JSON / Markdown）
- [ ] 多套自定义牌组管理与跨设备同步

---

## License

[MIT License](LICENSE)
