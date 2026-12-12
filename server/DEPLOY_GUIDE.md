# 叮卡 DingDeck 云端实时同步服务器 · 极简部署指南

部署时请将同一版本的 `dingdeck_server.py` 和 `study_merge.py` 放在同一目录，以保留双模式日程、阅读卷和学习记录。

`server/dingdeck_server.py` 是专为个人小服务器打造的 **零依赖、超轻量（< 20 MB 内存）** 云同步后端：
- 仅使用 Python 3.9+ 标准库 + 内置 SQLite3（WAL 并发模式），无需安装 MySQL / Redis / 任何 pip 包。
- 支持 **账号注册/登录（PBKDF2 加密 + JWT）**、**Windows EXE + Android APK + 网页全端跨网实时同步（SSE 秒级推送）**、**离线防覆盖智能合并**，并可顺便托管你的官方高清单词图库 `word_scenes/`。

---

## 一、选一台免费或超便宜的小服务器

| 方案 | 费用 | 适合场景 | 备注 |
| :--- | :--- | :--- | :--- |
| **阿里云 / 腾讯云 轻量应用服务器** | 新人约 ¥38–99/年（2核2G） | **国内访问最稳、延迟最低**（推荐） | 控制台安全组放行 `18770`（或 80/443） |
| **ClawCloud Run / Sealos** | 每月免费额度（支持 Docker） | 零成本试水，直接拉仓库/镜像 | 自带 HTTPS 域名，免配 Nginx |
| **Render.com / Fly.io** | 免费档可用 | 海外免费托管（配合 GitHub 一键部署） | 免费档休眠后首次唤醒需 10–30 秒 |

---

## 二、方式 A：Docker 一键部署（最省心，3 分钟上线）

SSH 登录你的 Linux 服务器后执行：

```bash
git clone https://github.com/SuperLM-Yuan/DingDeck.git
cd DingDeck/server

# （可选）修改 docker-compose.yml 里的 DINGDECK_SECRET 为任意随机长密码
docker compose up -d --build
```

验证是否启动成功：
```bash
curl http://127.0.0.1:18770/api/health
# 返回 {"ok": true, "service": "dingdeck-cloud", "version": "2.2.0", ...} 即成功！
```

---

## 三、方式 B：纯 Python 直接部署（连 Docker 都不用装）

```bash
git clone https://github.com/SuperLM-Yuan/DingDeck.git
cd DingDeck

# 后台常驻运行（推荐用 systemd 守护）
sudo tee /etc/systemd/system/dingdeck.service > /dev/null <<'EOF'
[Unit]
Description=DingDeck Cloud Sync Server
After=network.target

[Service]
Type=simple
WorkingDirectory=/root/DingDeck
Environment="DINGDECK_PORT=18770"
Environment="DINGDECK_SECRET=请换成你的随机长密钥"
Environment="DINGDECK_SERVE_WEB=1"
ExecStart=/usr/bin/python3 -u /root/DingDeck/server/dingdeck_server.py
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now dingdeck
sudo systemctl status dingdeck
```

---

## 四、给域名开启自动 HTTPS（推荐 Caddy，3 行搞定）

如果你有域名（例如 `sync.yourdomain.com`），用 Caddy 自动申请并续签免费 SSL 证书（且完美支持 SSE 实时推送）：

```caddyfile
sync.yourdomain.com {
    reverse_proxy 127.0.0.1:18770 {
        flush_interval -1
    }
}
```
> 若使用 Nginx，请在 `location /api/sync/events` 中加上 `proxy_buffering off; proxy_read_timeout 3600s;` 确保实时推送不断流。

---

## 五、托管 RTX 5070 Ti 本地生成的官方单词高清图库（不撑大 APK！）

1. 在本地电脑用 `python scripts/gen_word_scenes.py --engine local-sdxl-turbo` 生成 `word_scenes/*.webp`（1,310 张约 45 MB）。
2. 将本地 `word_scenes/` 文件夹与 `data/word_art_manifest.json` 传到服务器的 `DingDeck/server/word_scenes/` 目录。
3. 手机 App 和电脑端只要填好了云端服务器地址，就会自动从 `<你的服务器>/assets/word_scenes/<word>.webp` 按需拉取并缓存原图！

---

## 六、接入客户端（官方公网服务 vs 极客自建）

### 方式一：部署官方公网同步服务器（面向公开发布与普通用户，推荐）
`dingdeck_server.py` 原生支持多用户独立账号隔离（SQLite WAL + PBKDF2 加盐加密 + JWT），买一台便宜的 2 核 2G 轻量服务器即可同时承载数千名公网用户：
1. 按上方步骤将服务端部署上线并绑定好官方域名（例如 `https://api.dingdeck.cn`）。
2. 打开项目源码 `web/sync.js` 第 7 行，把默认官方地址改为你的域名：
   ```js
   const OFFICIAL_CLOUD_SERVER = "https://api.dingdeck.cn";
   ```
3. 重新打包 `.exe` 与 `.apk` 发布到官网/GitHub Releases——此后**所有普通用户安装后无需填写任何服务器地址**，直接输入用户名和密码即可注册登录官方账号，实现跨网实时同步！

### 方式二：极客/隐私用户接入自建私有服务器
1. 打开叮卡软件 → 进入 **「设置 → 数据管理与帮助 → 自建服务器连接」**。
2. 填入你的私有服务器地址（例如 `http://你的服务器IP:18770` 或 `https://sync.yourdomain.com`），点 **「测试连接」**。
3. 保存后即可使用私有云节点注册/登录，随时也可一键恢复默认官方服务器。
