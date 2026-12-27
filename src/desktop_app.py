"""
叮卡 DingDeck 真·单窗口原生 Windows 桌面应用（基于 WebView2 / pywebview）
-----------------------------------------------------------------------
- 单个原生 Win32 窗口（自带专属图标、任务栏独立图标、无浏览器外壳、无多余控制窗）
- 关掉窗口即自动保存并彻底退出进程
- 所有学习进度原子持久化到本地磁盘 `user_progress.json`（与 .exe 同级目录）
- 支持 .exe 同级 `data/*.json` 与 `word_scenes/*.webp` 外部热覆盖（无需重编 .exe）
- 内置局域网双向实时同步引擎（CORS + SSE 实时推送 + UDP 同 Wi-Fi 自动发现），
  手机原生 App 无需打开浏览器即可直接与电脑后台双向同步！
"""
import http.server
import json
import os
import pathlib
import queue
import shutil
import socket
import socketserver
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request
import webbrowser
import zipfile

if not getattr(sys, "frozen", False):
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "server"))
from study_merge import smart_merge_states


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
EXTERNAL_WORD_SCENES_DIR = EXE_DIR / "word_scenes"
BUNDLED_WORD_SCENES_DIR = WEB_DIR / "word_scenes"
PROGRESS_FILE = EXE_DIR / "user_progress.json"
PROGRESS_LOCK = threading.Lock()

# LAN real-time SSE subscribers
SSE_LOCK = threading.Lock()
SSE_SUBS: set[queue.Queue] = set()
STATE_REV = 0
STATE_UPDATED_AT = 0
UDP_DISCOVERY_PORT = 18769
HAS_SAVED_PROGRESS = PROGRESS_FILE.exists()

# Visual resource pack download progress state
VPACK_LOCK = threading.Lock()
VPACK_PROGRESS = {
    "state": "idle",   # idle | downloading | extracting | done | error
    "pct": 0,
    "downloaded": 0,
    "total": 0,
    "count": 0,
    "error": "",
}


def get_visual_pack_status() -> dict:
    cnt = 0
    total_bytes = 0
    if EXTERNAL_WORD_SCENES_DIR.exists():
        for f in EXTERNAL_WORD_SCENES_DIR.iterdir():
            if f.is_file() and f.suffix.lower() in (".webp", ".jpg", ".jpeg", ".png"):
                cnt += 1
                try:
                    total_bytes += f.stat().st_size
                except OSError:
                    pass
    return {
        "ok": True,
        "installed": cnt > 0,
        "count": cnt,
        "sizeBytes": total_bytes,
        "dir": str(EXTERNAL_WORD_SCENES_DIR),
    }


def load_word_art_manifest() -> dict:
    for cand in (
        EXTERNAL_WORD_SCENES_DIR / "word_art_manifest.json",
        EXTERNAL_DATA_DIR / "word_art_manifest.json",
        BUNDLED_DATA_DIR / "word_art_manifest.json",
    ):
        if cand.exists():
            try:
                obj = json.loads(cand.read_text(encoding="utf-8"))
                if isinstance(obj, dict) and obj:
                    return obj
            except Exception:
                pass
    auto = {}
    if EXTERNAL_WORD_SCENES_DIR.exists():
        for f in EXTERNAL_WORD_SCENES_DIR.glob("*.webp"):
            auto[f.stem.lower()] = f.name
            auto[f.stem.replace("_", " ").lower()] = f.name
    return auto


def start_visual_pack_download(zip_url: str):
    def _job():
        tmp_zip = None
        try:
            with VPACK_LOCK:
                VPACK_PROGRESS.update({"state": "downloading", "pct": 0, "downloaded": 0, "total": 0, "count": 0, "error": ""})
            req = urllib.request.Request(zip_url, headers={"User-Agent": "DingDeck/2.2.1"})
            fd, tmp_zip = tempfile.mkstemp(prefix="dd_vpack_", suffix=".zip")
            os.close(fd)
            with urllib.request.urlopen(req, timeout=45) as resp:
                total = int(resp.headers.get("Content-Length") or 0)
                downloaded = 0
                with open(tmp_zip, "wb") as out_f:
                    while True:
                        chunk = resp.read(65536)
                        if not chunk:
                            break
                        out_f.write(chunk)
                        downloaded += len(chunk)
                        pct = int(min(92, (downloaded * 92) / total)) if total > 0 else 45
                        with VPACK_LOCK:
                            VPACK_PROGRESS.update({"downloaded": downloaded, "total": total, "pct": pct})

            with VPACK_LOCK:
                VPACK_PROGRESS.update({"state": "extracting", "pct": 94})
            EXTERNAL_WORD_SCENES_DIR.mkdir(parents=True, exist_ok=True)
            extracted = 0
            manifest = {}
            with zipfile.ZipFile(tmp_zip, "r") as zf:
                for info in zf.infolist():
                    if info.is_dir():
                        continue
                    base = os.path.basename(info.filename)
                    if not base:
                        continue
                    low = base.lower()
                    if low == "word_art_manifest.json":
                        raw = zf.read(info)
                        (EXTERNAL_WORD_SCENES_DIR / "word_art_manifest.json").write_bytes(raw)
                        try:
                            manifest.update(json.loads(raw.decode("utf-8")))
                        except Exception:
                            pass
                    elif low.endswith((".webp", ".jpg", ".jpeg", ".png")):
                        dst = EXTERNAL_WORD_SCENES_DIR / base
                        dst.write_bytes(zf.read(info))
                        stem = pathlib.Path(base).stem.lower()
                        manifest.setdefault(stem, base)
                        extracted += 1
            if manifest and not (EXTERNAL_WORD_SCENES_DIR / "word_art_manifest.json").exists():
                (EXTERNAL_WORD_SCENES_DIR / "word_art_manifest.json").write_text(
                    json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
                )
            with VPACK_LOCK:
                VPACK_PROGRESS.update({"state": "done", "pct": 100, "count": extracted, "error": ""})
        except Exception as e:
            with VPACK_LOCK:
                VPACK_PROGRESS.update({"state": "error", "error": str(e)})
        finally:
            if tmp_zip and os.path.exists(tmp_zip):
                try:
                    os.remove(tmp_zip)
                except OSError:
                    pass

    threading.Thread(target=_job, daemon=True).start()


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


def check_progress_storage_health() -> dict:
    with PROGRESS_LOCK:
        if PROGRESS_FILE.exists():
            try:
                raw = PROGRESS_FILE.read_text(encoding="utf-8")
                obj = json.loads(raw)
                if not isinstance(obj, dict):
                    return {"ok": False, "exists": True, "error": "本地存档 user_progress.json 结构损坏"}
                return {"ok": True, "exists": True, "error": ""}
            except Exception as e:
                return {"ok": False, "exists": True, "error": f"本地存档读取失败：{e}"}
        if HAS_SAVED_PROGRESS:
            return {"ok": False, "exists": False, "error": "本地存档文件 user_progress.json 已被删除或移动"}
        return {"ok": True, "exists": False, "error": ""}


def save_progress_disk(payload: dict):
    global HAS_SAVED_PROGRESS
    with PROGRESS_LOCK:
        fd, tmp = tempfile.mkstemp(prefix=".prog_", suffix=".json", dir=str(EXE_DIR))
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, indent=2)
            os.replace(tmp, PROGRESS_FILE)
            HAS_SAVED_PROGRESS = True
        finally:
            if os.path.exists(tmp):
                try:
                    os.remove(tmp)
                except OSError:
                    pass


def broadcast_lan_sse(event_obj: dict):
    with SSE_LOCK:
        subs = list(SSE_SUBS)
    for q in subs:
        try:
            q.put_nowait(event_obj)
        except Exception:
            pass


def free_online_translate_proxy(text: str, mode: str = "phrase", from_lang: str = "en", to_lang: str = "zh-CN") -> dict:
    q = str(text or "").strip()[:600]
    if not q:
        return {"ok": False, "error": "empty"}
    sl = from_lang or "en"
    tl = to_lang or "zh-CN"
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) DingDeck/2.9"}

    def _get(url: str, timeout: float = 4.5) -> str:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status != 200:
                return ""
            return resp.read().decode("utf-8", errors="replace")

    # 1) Single-word mode: Youdao fast suggest (very reliable in China & global)
    if mode == "word" and " " not in q:
        try:
            u = f"https://dict.youdao.com/suggest?num=1&ver=3.0&doctype=json&cache=false&le=en&q={urllib.parse.quote(q)}"
            raw = _get(u, 4.0)
            if raw.startswith("{"):
                d = json.loads(raw)
                entries = ((d.get("data") or {}).get("entries")) or []
                if entries:
                    exp = str(entries[0].get("explain") or "").strip()
                    if exp:
                        return {"ok": True, "engine": "有道词典免Key接口", "translation": exp}
        except Exception:
            pass

    # 2) Google GTX public endpoint (fast & natural for phrases and sentences)
    try:
        u = (
            "https://translate.googleapis.com/translate_a/single?client=gtx"
            f"&sl={urllib.parse.quote(sl)}&tl={urllib.parse.quote(tl)}&dt=t&q={urllib.parse.quote(q)}"
        )
        raw = _get(u, 4.5)
        if raw.startswith("["):
            arr = json.loads(raw)
            segs = arr[0] if isinstance(arr, list) and arr else []
            tr = "".join(str(seg[0]) for seg in segs if isinstance(seg, list) and seg and seg[0]).strip()
            if tr and tr.lower() != q.lower():
                return {"ok": True, "engine": "Google 免费翻译", "translation": tr}
    except Exception:
        pass

    # 3) MyMemory public fallback
    try:
        u = (
            f"https://api.mymemory.translated.net/get?q={urllib.parse.quote(q[:460])}"
            f"&langpair={urllib.parse.quote(sl + '|' + tl)}"
        )
        raw = _get(u, 5.5)
        if raw.startswith("{"):
            d = json.loads(raw)
            tr = str((d.get("responseData") or {}).get("translatedText") or "").strip()
            if tr and not tr.upper().startswith("MYMEMORY WARNING") and tr.lower() != q.lower():
                return {"ok": True, "engine": "MyMemory 免费接口", "translation": tr}
    except Exception:
        pass

    return {"ok": False, "error": "免费在线翻译接口暂时不可达"}


def start_udp_discovery_responder(lan_ip: str, http_port: int, stop_ev: threading.Event):
    def _worker():
        sock = None
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            sock.bind(("0.0.0.0", UDP_DISCOVERY_PORT))
            sock.settimeout(1.0)
            hostname = socket.gethostname()
            while not stop_ev.is_set():
                try:
                    data, addr = sock.recvfrom(512)
                except socket.timeout:
                    continue
                except OSError:
                    break
                if data.strip() == b"DINGDECK_DISCOVER":
                    reply = json.dumps({
                        "ok": True,
                        "service": "dingdeck-lan",
                        "ip": lan_ip,
                        "port": http_port,
                        "url": f"http://{lan_ip}:{http_port}",
                        "host": hostname,
                    }, ensure_ascii=False).encode("utf-8")
                    try:
                        sock.sendto(reply, addr)
                    except OSError:
                        pass
        except OSError:
            pass
        finally:
            if sock:
                try:
                    sock.close()
                except OSError:
                    pass

    t = threading.Thread(target=_worker, daemon=True)
    t.start()
    return t


def resolve_data_file(subject_id: str) -> pathlib.Path | None:
    safe = "".join(c for c in subject_id if c.isalnum() or c == "_")
    ext = EXTERNAL_DATA_DIR / f"{safe}.json"
    if ext.exists():
        return ext
    bnd = BUNDLED_DATA_DIR / f"{safe}.json"
    if bnd.exists():
        return bnd
    return None


def resolve_word_scene_file(filename: str) -> pathlib.Path | None:
    safe = os.path.basename(urllib.parse.unquote(filename))
    if not safe:
        return None
    for d in (EXTERNAL_WORD_SCENES_DIR, BUNDLED_WORD_SCENES_DIR):
        p = d / safe
        if p.exists() and p.is_file():
            return p
    return None


def make_handler(lan_ip: str, port: int, lan_url: str):
    hostname = socket.gethostname()

    class AppHandler(http.server.SimpleHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(WEB_DIR), **kwargs)

        def log_message(self, format, *args):
            pass

        def _cors_headers(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

        def _send_json(self, obj, code=200):
            raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self._cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_OPTIONS(self):
            self.send_response(204)
            self._cors_headers()
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self):
            global STATE_REV, STATE_UPDATED_AT
            path = self.path.split("?", 1)[0]
            if path == "/api/info":
                return self._send_json({
                    "mode": "desktop",
                    "lan_ip": lan_ip,
                    "port": port,
                    "lan_base": f"http://{lan_ip}:{port}",
                    "lan_url": lan_url,
                    "host": hostname,
                    "progress_file": str(PROGRESS_FILE),
                })
            if path == "/api/sync/ping" or path == "/api/health":
                return self._send_json({
                    "ok": True,
                    "mode": "lan-desktop",
                    "host": hostname,
                    "lan_ip": lan_ip,
                    "port": port,
                    "lan_base": f"http://{lan_ip}:{port}",
                    "rev": STATE_REV,
                    "updatedAt": STATE_UPDATED_AT,
                })
            if path == "/api/sync/state":
                st = load_progress_disk()
                return self._send_json({
                    "ok": True,
                    "rev": STATE_REV,
                    "updatedAt": STATE_UPDATED_AT,
                    "state": st,
                })
            if path == "/api/sync/events":
                q: queue.Queue = queue.Queue(maxsize=32)
                with SSE_LOCK:
                    SSE_SUBS.add(q)
                self.send_response(200)
                self._cors_headers()
                self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Connection", "keep-alive")
                self.end_headers()
                try:
                    self.wfile.write(b"event: ready\ndata: {\"ok\":true}\n\n")
                    self.wfile.flush()
                    while True:
                        try:
                            ev = q.get(timeout=20.0)
                            msg = f"event: sync\ndata: {json.dumps(ev, ensure_ascii=False)}\n\n".encode("utf-8")
                            self.wfile.write(msg)
                            self.wfile.flush()
                        except queue.Empty:
                            self.wfile.write(b": ping\n\n")
                            self.wfile.flush()
                except (BrokenPipeError, ConnectionResetError, OSError):
                    pass
                finally:
                    with SSE_LOCK:
                        SSE_SUBS.discard(q)
                return
            if path == "/api/progress":
                health = check_progress_storage_health()
                if not health["ok"]:
                    return self._send_json({"ok": False, "file_error": health["error"]}, 500)
                return self._send_json(load_progress_disk())
            if path == "/api/health/storage":
                return self._send_json(check_progress_storage_health())
            if path == "/api/packs/visual/status":
                return self._send_json(get_visual_pack_status())
            if path == "/api/packs/visual/progress":
                with VPACK_LOCK:
                    snap = dict(VPACK_PROGRESS)
                snap["ok"] = True
                return self._send_json(snap)
            if path.startswith("/api/word-scene/"):
                fp = resolve_word_scene_file(path[len("/api/word-scene/"):])
                if fp is None:
                    return self._send_json({"error": "not found"}, 404)
                raw = fp.read_bytes()
                ctype = "image/webp" if fp.suffix.lower() == ".webp" else "image/jpeg"
                self.send_response(200)
                self._cors_headers()
                self.send_header("Content-Type", ctype)
                self.send_header("Cache-Control", "public, max-age=86400")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return
            if path.startswith("/api/data/"):
                sid = path[len("/api/data/"):]
                if sid == "word_art_manifest":
                    return self._send_json(load_word_art_manifest())
                fp = resolve_data_file(sid)
                if fp is None:
                    return self._send_json({"error": "not found"}, 404)
                raw = fp.read_bytes()
                self.send_response(200)
                self._cors_headers()
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return
            return super().do_GET()

        def do_POST(self):
            global STATE_REV, STATE_UPDATED_AT
            path = self.path.split("?", 1)[0]
            if path == "/api/progress":
                length = int(self.headers.get("Content-Length", "0"))
                body = self.rfile.read(length)
                try:
                    data = json.loads(body.decode("utf-8"))
                    now = int(time.time() * 1000)
                    STATE_REV += 1
                    STATE_UPDATED_AT = now
                    save_progress_disk(data)
                    dev_id = (data.get("_syncMeta") or {}).get("deviceId", "desktop")
                    broadcast_lan_sse({"rev": STATE_REV, "updatedAt": now, "deviceId": dev_id})
                    return self._send_json({"ok": True, "rev": STATE_REV, "updatedAt": now})
                except Exception as e:
                    return self._send_json({"ok": False, "error": str(e)}, 400)
            if path == "/api/sync/state":
                length = int(self.headers.get("Content-Length", "0"))
                body = self.rfile.read(length)
                try:
                    req_obj = json.loads(body.decode("utf-8"))
                    inc = req_obj.get("state") if isinstance(req_obj.get("state"), dict) else req_obj
                    dev_id = str(req_obj.get("deviceId") or (inc.get("_syncMeta") or {}).get("deviceId") or "lan-peer")
                    cur = load_progress_disk()
                    merged = smart_merge_states(cur, inc) if cur else inc
                    now = int(time.time() * 1000)
                    STATE_REV += 1
                    STATE_UPDATED_AT = now
                    merged["_syncMeta"] = {"rev": STATE_REV, "updatedAt": now, "deviceId": dev_id}
                    save_progress_disk(merged)
                    broadcast_lan_sse({"rev": STATE_REV, "updatedAt": now, "deviceId": dev_id})
                    return self._send_json({
                        "ok": True,
                        "rev": STATE_REV,
                        "updatedAt": now,
                        "merged": True,
                        "state": merged,
                    })
                except Exception as e:
                    return self._send_json({"ok": False, "error": str(e)}, 400)
            if path == "/api/packs/visual/download":
                length = int(self.headers.get("Content-Length", "0"))
                body = self.rfile.read(length) if length > 0 else b"{}"
                try:
                    req_obj = json.loads(body.decode("utf-8"))
                    url = str(req_obj.get("url") or "").strip()
                    if not url.startswith(("http://", "https://")):
                        return self._send_json({"ok": False, "error": "资源包下载地址无效"}, 400)
                    start_visual_pack_download(url)
                    return self._send_json({"ok": True})
                except Exception as e:
                    return self._send_json({"ok": False, "error": str(e)}, 400)
            if path == "/api/packs/visual/clear":
                if EXTERNAL_WORD_SCENES_DIR.exists():
                    shutil.rmtree(EXTERNAL_WORD_SCENES_DIR, ignore_errors=True)
                with VPACK_LOCK:
                    VPACK_PROGRESS.update({"state": "idle", "pct": 0, "downloaded": 0, "total": 0, "count": 0, "error": ""})
                return self._send_json({"ok": True})
            if path == "/api/free-translate":
                length = int(self.headers.get("Content-Length", "0"))
                body = self.rfile.read(length) if length > 0 else b"{}"
                try:
                    req_obj = json.loads(body.decode("utf-8"))
                    res = free_online_translate_proxy(
                        str(req_obj.get("text") or ""),
                        str(req_obj.get("mode") or "phrase"),
                        str(req_obj.get("from") or "en"),
                        str(req_obj.get("to") or "zh-CN"),
                    )
                    return self._send_json(res)
                except Exception as e:
                    return self._send_json({"ok": False, "error": str(e)}, 200)
            return self._send_json({"error": "not found"}, 404)

    return AppHandler


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


class DeviceAIProfile:
    """Local WebView bridge only. Never expose this through the LAN server."""
    def __init__(self, folder, is_app):
        self._path = pathlib.Path(folder) / "model.dpapi"
        self._is_app = is_app

    def save_profile(self, value):
        if not self._is_app():
            return False
        try:
            if not value:
                self._path.unlink(missing_ok=True)
                return True
            import win32crypt
            encrypted = win32crypt.CryptProtectData(value.encode("utf-8"), "DingDeck", None, None, None, 1)
            self._path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self._path.with_suffix(".tmp")
            tmp.write_bytes(encrypted)
            tmp.replace(self._path)
            return True
        except Exception:
            return False

    def load_profile(self):
        if not self._is_app() or not self._path.exists():
            return ""
        try:
            import win32crypt
            return win32crypt.CryptUnprotectData(self._path.read_bytes(), None, None, None, 1)[1].decode("utf-8")
        except Exception:
            return ""

    def read_clipboard(self):
        if not self._is_app():
            return ""
        try:
            import ctypes
            user32 = ctypes.windll.user32
            kernel32 = ctypes.windll.kernel32
            user32.OpenClipboard.argtypes = [ctypes.c_void_p]
            user32.OpenClipboard.restype = ctypes.c_int
            user32.CloseClipboard.argtypes = []
            user32.CloseClipboard.restype = ctypes.c_int
            user32.GetClipboardData.argtypes = [ctypes.c_uint]
            user32.GetClipboardData.restype = ctypes.c_void_p
            kernel32.GlobalLock.argtypes = [ctypes.c_void_p]
            kernel32.GlobalLock.restype = ctypes.c_void_p
            kernel32.GlobalUnlock.argtypes = [ctypes.c_void_p]
            kernel32.GlobalUnlock.restype = ctypes.c_int
            if not user32.OpenClipboard(None):
                return ""
            try:
                handle = user32.GetClipboardData(13)  # CF_UNICODETEXT
                if not handle:
                    return ""
                ptr = kernel32.GlobalLock(handle)
                if not ptr:
                    return ""
                try:
                    return ctypes.wstring_at(ptr) or ""
                finally:
                    kernel32.GlobalUnlock(handle)
            finally:
                user32.CloseClipboard()
        except Exception:
            return ""

    def write_clipboard(self, text):
        if not self._is_app():
            return False
        try:
            import ctypes
            data = (str(text or "") + "\0").encode("utf-16-le")
            user32 = ctypes.windll.user32
            kernel32 = ctypes.windll.kernel32
            user32.OpenClipboard.argtypes = [ctypes.c_void_p]
            user32.OpenClipboard.restype = ctypes.c_int
            user32.CloseClipboard.argtypes = []
            user32.CloseClipboard.restype = ctypes.c_int
            user32.EmptyClipboard.argtypes = []
            user32.EmptyClipboard.restype = ctypes.c_int
            user32.SetClipboardData.argtypes = [ctypes.c_uint, ctypes.c_void_p]
            user32.SetClipboardData.restype = ctypes.c_void_p
            kernel32.GlobalAlloc.argtypes = [ctypes.c_uint, ctypes.c_size_t]
            kernel32.GlobalAlloc.restype = ctypes.c_void_p
            kernel32.GlobalLock.argtypes = [ctypes.c_void_p]
            kernel32.GlobalLock.restype = ctypes.c_void_p
            kernel32.GlobalUnlock.argtypes = [ctypes.c_void_p]
            kernel32.GlobalUnlock.restype = ctypes.c_int
            if not user32.OpenClipboard(None):
                return False
            try:
                user32.EmptyClipboard()
                hmem = kernel32.GlobalAlloc(0x0002, len(data))  # GMEM_MOVEABLE
                if not hmem:
                    return False
                ptr = kernel32.GlobalLock(hmem)
                if not ptr:
                    return False
                try:
                    ctypes.memmove(ptr, data, len(data))
                finally:
                    kernel32.GlobalUnlock(hmem)
                user32.SetClipboardData(13, hmem)  # CF_UNICODETEXT
                return True
            finally:
                user32.CloseClipboard()
        except Exception:
            return False


def main():
    port = find_free_port(18765)
    lan_ip = get_lan_ip()
    local_url = f"http://127.0.0.1:{port}/index.html"
    lan_url = f"http://{lan_ip}:{port}/index.html"

    stop_ev = threading.Event()
    httpd = ReusableTCPServer(("0.0.0.0", port), make_handler(lan_ip, port, lan_url))
    srv_thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    srv_thread.start()
    start_udp_discovery_responder(lan_ip, port, stop_ev)

    if "--smoke-test" in sys.argv:
        import urllib.request
        info = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/info", timeout=5).read().decode("utf-8"))
        ping = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/sync/ping", timeout=5).read().decode("utf-8"))
        d1 = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/cet6", timeout=5).read().decode("utf-8"))
        d1_merged = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/cet6_merged_full", timeout=5).read().decode("utf-8"))
        d1_full = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/cet6_full", timeout=5).read().decode("utf-8"))
        d1_lis = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/cet6_listening", timeout=5).read().decode("utf-8"))
        d_ky1_full = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/kaoyan_en1_full", timeout=5).read().decode("utf-8"))
        d_ky2_full = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/kaoyan_en2_full", timeout=5).read().decode("utf-8"))
        d_cet4_merged = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/cet4_merged_full", timeout=5).read().decode("utf-8"))
        d_cet4_lis = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/api/data/cet4_listening", timeout=5).read().decode("utf-8"))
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
            "lan_ping_ok": ping.get("ok") is True,
            "cet6_vocab": len(d1["vocab"]),
            "cet6_merged_vocab": len(d1_merged["vocab"]),
            "cet6_full_vocab": len(d1_full["vocab"]),
            "cet6_listening_vocab": len(d1_lis["vocab"]),
            "kaoyan_en1_full_vocab": len(d_ky1_full["vocab"]),
            "kaoyan_en2_full_vocab": len(d_ky2_full["vocab"]),
            "cet4_merged_vocab": len(d_cet4_merged["vocab"]),
            "cet4_listening_vocab": len(d_cet4_lis["vocab"]),
            "math1_q": len(d2["questions"]),
            "control816_q": len(d3["questions"]),
            "politics_q": len(d4["questions"]),
            "disk_persist_ok": rb.get("smoke_ok") is True,
        }, ensure_ascii=False))
        stop_ev.set()
        httpd.shutdown()
        return

    # Native single-window desktop container (WebView2)
    try:
        import webview

        icon_path = BUNDLE_DIR / "assets" / "app_icon.ico"
        channel = "preview" if "-preview." in sys.executable.lower() or not getattr(sys, "frozen", False) else "release"
        folder = pathlib.Path(os.environ.get("LOCALAPPDATA", str(pathlib.Path.home()))) / "DingDeck" / channel
        bridge = DeviceAIProfile(folder, lambda: win.get_current_url() == local_url)
        win = webview.create_window(
            js_api=bridge,
            title="叮卡·全科词题速刷台（DingDeck）",
            url=local_url,
            width=1280,
            height=840,
            min_size=(420, 620),
            background_color="#F3F6FA",
            text_select=True,
        )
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
            start_kwargs.pop("icon", None)
            webview.start(**start_kwargs)
    except Exception:
        webbrowser.open(local_url)
        try:
            threading.Event().wait()
        except KeyboardInterrupt:
            pass
    finally:
        stop_ev.set()
        httpd.shutdown()


if __name__ == "__main__":
    main()
