"""
叮卡 DingDeck 真·单窗口原生 Windows 桌面应用（基于 WebView2 / pywebview）
-----------------------------------------------------------------------
- 单个原生 Win32 窗口（自带专属图标、任务栏独立图标、无浏览器外壳、无多余控制窗）
- 关掉窗口即自动保存并彻底退出进程
- 所有学习进度原子持久化到本地磁盘 `user_progress.json`（与 .exe 同级目录）
- 支持 .exe 同级 `data/*.json` 外部热覆盖（考后更新词表无需重编 .exe）
- 内置局域网服务，点右上角「手机同步」即可让手机同 Wi-Fi 共享同一份磁盘进度
"""
import http.server
import json
import os
import pathlib
import socket
import socketserver
import sys
import tempfile
import threading
import webbrowser


def get_bundle_dir() -> pathlib.Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return pathlib.Path(sys._MEIPASS)
    return pathlib.Path(__file__).resolve().parent.parent


def get_exe_dir() -> pathlib.Path:
    if getattr(sys, "frozen", False):
        return pathlib.Path(sys.executable).resolve().parent
    return pathlib.Path(__file__).resolve().parent.parent


BUNDLE_DIR = get_bundle_dir()
EXE_DIR = get_exe_dir()
WEB_DIR = BUNDLE_DIR / "web"
BUNDLED_DATA_DIR = BUNDLE_DIR / "data"
EXTERNAL_DATA_DIR = EXE_DIR / "data"
PROGRESS_FILE = EXE_DIR / "user_progress.json"
PROGRESS_LOCK = threading.Lock()


def get_lan_ip() -> str:
    candidates = []
    try:
        for _, _, _, _, sockaddr in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = sockaddr[0]
            if ip.startswith(("127.", "169.254.", "198.18.", "198.19.")):
                continue
            candidates.append(ip)
    except Exception:
        pass
    for prefix in ("192.168.", "10.", "172."):
        for ip in candidates:
            if ip.startswith(prefix):
                return ip
    if candidates:
        return candidates[0]
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        if not ip.startswith(("198.18.", "198.19.")):
            return ip
    except Exception:
        pass
    return "127.0.0.1"


def find_free_port(preferred: int = 18765) -> int:
    for port in (preferred, 18766, 18767, 0):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("0.0.0.0", port))
                return s.getsockname()[1]
            except OSError:
                continue
    return 18768


def load_progress_disk() -> dict:
    with PROGRESS_LOCK:
        if PROGRESS_FILE.exists():
            try:
                return json.loads(PROGRESS_FILE.read_text(encoding="utf-8"))
            except Exception:
                return {}
        return {}


def save_progress_disk(payload: dict):
    with PROGRESS_LOCK:
        fd, tmp = tempfile.mkstemp(prefix=".prog_", suffix=".json", dir=str(EXE_DIR))
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, indent=2)
            os.replace(tmp, PROGRESS_FILE)
        finally:
            if os.path.exists(tmp):
                try:
                    os.remove(tmp)
                except OSError:
                    pass


def resolve_data_file(subject_id: str) -> pathlib.Path | None:
    safe = "".join(c for c in subject_id if c.isalnum() or c == "_")
    ext = EXTERNAL_DATA_DIR / f"{safe}.json"
    if ext.exists():
        return ext
    bnd = BUNDLED_DATA_DIR / f"{safe}.json"
    if bnd.exists():
        return bnd
    return None


def make_handler(lan_url: str):
    class AppHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(WEB_DIR), **kwargs)

        def log_message(self, format, *args):
            pass

        def _send_json(self, obj, code=200):
            raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self):
            path = self.path.split("?", 1)[0]
            if path == "/api/info":
                return self._send_json({"mode": "desktop", "lan_url": lan_url, "progress_file": str(PROGRESS_FILE)})
            if path == "/api/progress":
                return self._send_json(load_progress_disk())
            if path.startswith("/api/data/"):
                sid = path[len("/api/data/"):]
                fp = resolve_data_file(sid)
                if fp is None:
                    return self._send_json({"error": "not found"}, 404)
                raw = fp.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return
            return super().do_GET()

        def do_POST(self):
            path = self.path.split("?", 1)[0]
            if path == "/api/progress":
                length = int(self.headers.get("Content-Length", "0"))
                body = self.rfile.read(length)
                try:
                    data = json.loads(body.decode("utf-8"))
                    save_progress_disk(data)
                    return self._send_json({"ok": True})
                except Exception as e:
                    return self._send_json({"ok": False, "error": str(e)}, 400)
            return self._send_json({"error": "not found"}, 404)

    return AppHandler


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    port = find_free_port(18765)
    lan_ip = get_lan_ip()
    local_url = f"http://127.0.0.1:{port}/index.html"
    lan_url = f"http://{lan_ip}:{port}/index.html"

    httpd = ReusableTCPServer(("0.0.0.0", port), make_handler(lan_url))
    srv_thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    srv_thread.start()

    if "--smoke-test" in sys.argv:
        import urllib.request
        info = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/info", timeout=5).read().decode("utf-8"))
        d1 = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/cet6", timeout=5).read().decode("utf-8"))
        d2 = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/math1", timeout=5).read().decode("utf-8"))
        d3 = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/control816", timeout=5).read().decode("utf-8"))
        d4 = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/politics", timeout=5).read().decode("utf-8"))
        req = urllib.request.Request(
            f"http://127.0.0.1:{port}/api/progress",
            data=json.dumps({"smoke_ok": True}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        urllib.request.urlopen(req, timeout=5).read()
        rb = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/progress", timeout=5).read().decode("utf-8"))
        if PROGRESS_FILE.exists():
            PROGRESS_FILE.unlink()
        has_webview = False
        try:
            import webview  # noqa
            has_webview = True
        except Exception:
            pass
        print(json.dumps({
            "smoke": "PASS",
            "native_webview": has_webview,
            "lan_url": info["lan_url"],
            "cet6_vocab": len(d1["vocab"]),
            "math1_q": len(d2["questions"]),
            "control816_q": len(d3["questions"]),
            "politics_q": len(d4["questions"]),
            "disk_persist_ok": rb.get("smoke_ok") is True,
        }, ensure_ascii=False))
        httpd.shutdown()
        return

    # Native single-window desktop container (WebView2)
    try:
        import webview

        icon_path = BUNDLE_DIR / "assets" / "app_icon.ico"
        win = webview.create_window(
            title="叮卡 DingDeck · 真题高频闪卡与全科刷题台",
            url=local_url,
            width=1280,
            height=840,
            min_size=(420, 620),
            background_color="#F3F6FA",
            text_select=True,
        )
        # Auto-close cleanly if launched with --gui-smoke for automated test
        def on_loaded():
            if "--gui-smoke" in sys.argv:
                threading.Timer(1.5, win.destroy).start()

        win.events.loaded += on_loaded
        start_kwargs = {"gui": "edgechromium", "debug": False}
        if icon_path.exists():
            start_kwargs["icon"] = str(icon_path)
        try:
            webview.start(**start_kwargs)
        except TypeError:
            # Older/newer pywebview versions may not accept icon in start()
            start_kwargs.pop("icon", None)
            webview.start(**start_kwargs)
    except Exception:
        webbrowser.open(local_url)
        try:
            threading.Event().wait()
        except KeyboardInterrupt:
            pass
    finally:
        httpd.shutdown()


if __name__ == "__main__":
    main()
