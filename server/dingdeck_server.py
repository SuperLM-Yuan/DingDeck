"""
叮卡 DingDeck — Zero-Dependency Cloud Account & Real-Time Sync Server (v2.2.0)
=============================================================================
- Pure Python 3.9+ stdlib + built-in SQLite3 (WAL mode). Zero pip dependencies!
- Tiny footprint (~18 MB RAM) — runs effortlessly on 1C512M / 1C1G cloud servers
  (Aliyun ECS, Tencent Lighthouse, ClawCloud, Sealos, Render, Fly.io, etc.).
- Features:
  * PBKDF2-SHA256 salted password hashing + stateless HMAC-SHA256 JWT tokens
  * Conflict-free monotonic study-progress merge (never loses offline mobile edits!)
  * Real-time Server-Sent Events (SSE) push across Windows EXE, Android APK & Web
  * Built-in `/assets/word_scenes/<file>` hosting for official per-word HD scenes
  * Optional web frontend static hosting when `--serve-web` or `DINGDECK_SERVE_WEB=1`

Quick start:
  python server/dingdeck_server.py --host 0.0.0.0 --port 18770
"""
import argparse
import base64
import hashlib
import hmac
import http.server
import json
import os
import pathlib
import queue
import re
import secrets
import socketserver
import sqlite3
import threading
import time
import urllib.parse

if __package__:
    from .study_merge import smart_merge_states
else:
    from study_merge import smart_merge_states

SERVER_VERSION = "2.8.6"
BASE_DIR = pathlib.Path(__file__).resolve().parent
DATA_DIR = pathlib.Path(os.environ.get("DINGDECK_DATA_DIR", str(BASE_DIR / "data")))
WORD_SCENES_DIR = pathlib.Path(os.environ.get("DINGDECK_WORD_SCENES_DIR", str(BASE_DIR / "word_scenes")))
PACKS_DIR = pathlib.Path(os.environ.get("DINGDECK_PACKS_DIR", str(BASE_DIR / "packs")))
ADMIN_TOKEN = os.environ.get("DINGDECK_ADMIN_TOKEN", "").strip()
WEB_DIR = BASE_DIR.parent / "web"
DB_LOCK = threading.Lock()


def _format_pack_size(nbytes: int) -> str:
    if nbytes < 1024:
        return f"{nbytes} B"
    if nbytes < 1024 * 1024:
        return f"{nbytes / 1024:.1f} KB"
    return f"{nbytes / (1024 * 1024):.2f} MB"


def build_packs_catalog() -> dict | None:
    """Build live store catalog from server/packs/ (merges optional store_catalog.json + auto-scanned *.json decks/dicts)."""
    base_cat = {}
    cat_file = PACKS_DIR / "store_catalog.json"
    if cat_file.exists() and cat_file.is_file():
        try:
            loaded = json.loads(cat_file.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                base_cat = loaded
        except Exception:
            base_cat = {}

    decks_by_id: dict[str, dict] = {}
    deck_order: list[str] = []
    for d in (base_cat.get("decks") or []):
        if isinstance(d, dict) and d.get("id"):
            decks_by_id[d["id"]] = dict(d)
            deck_order.append(d["id"])

    dicts_by_id: dict[str, dict] = {}
    dict_order: list[str] = []
    for p in (base_cat.get("dictPacks") or []):
        if isinstance(p, dict) and p.get("id"):
            dicts_by_id[p["id"]] = dict(p)
            dict_order.append(p["id"])

    if PACKS_DIR.exists() and PACKS_DIR.is_dir():
        for fp in sorted(PACKS_DIR.glob("*.json")):
            if fp.name == "store_catalog.json" or fp.name.startswith("."):
                continue
            try:
                raw_bytes = fp.read_bytes()
                obj = json.loads(raw_bytes.decode("utf-8"))
            except Exception:
                continue
            if not isinstance(obj, dict):
                continue

            st = fp.stat()
            size_str = _format_pack_size(len(raw_bytes))
            mtime_date = time.strftime("%Y-%m-%d", time.localtime(st.st_mtime))
            rel_url = f"/assets/packs/{urllib.parse.quote(fp.name)}"

            # 1) Offline dictionary pack (*.json with entries dict)
            if fp.stem.startswith("offline_dict_") or (isinstance(obj.get("entries"), dict) and not obj.get("vocab") and not obj.get("questions")):
                pid = str(obj.get("id") or fp.stem)
                entries = obj.get("entries") if isinstance(obj.get("entries"), dict) else obj
                cnt = len(entries)
                existing = dict(dicts_by_id.get(pid) or {})
                lang = str(obj.get("lang") or existing.get("lang") or (pid.split("_")[-1] if "_" in pid else "other"))
                auto_dict = {
                    "id": pid,
                    "lang": lang,
                    "name": str(obj.get("name") or existing.get("name") or pid),
                    "ico": str(existing.get("ico") or lang[:1].upper()),
                    "color": str(existing.get("color") or "#2563EB"),
                    "wordCount": cnt,
                    "sizeLabel": f"{size_str} · {cnt:,}词条",
                    "badge": str(existing.get("badge") or "服务器离线词典"),
                    "builtin": bool(existing.get("builtin", False)),
                    "downloadUrl": rel_url,
                    "desc": str(obj.get("desc") or existing.get("desc") or "从你的服务器按需下载的离线词典包。"),
                }
                existing.update(auto_dict)
                dicts_by_id[pid] = existing
                if pid not in dict_order:
                    dict_order.append(pid)
                continue

            # 2) Quiz or Vocab deck JSON
            qs = obj.get("questions") if isinstance(obj.get("questions"), list) else None
            vs = obj.get("vocab") if isinstance(obj.get("vocab"), list) else None
            if not qs and not vs:
                continue
            is_quiz = bool(qs)
            did = str(obj.get("id") or fp.stem)
            count = len(qs) if is_quiz else len(vs)
            dname = str(obj.get("name") or did)
            ver = str(obj.get("version") or obj.get("updated") or mtime_date)
            existing = dict(decks_by_id.get(did) or {})
            auto_entry = {
                "id": did,
                "name": existing.get("name") or dname,
                "type": "quiz" if is_quiz else "vocab",
                "ico": existing.get("ico") or obj.get("ico") or dname[:1],
                "color": existing.get("color") or obj.get("color") or ("#0D9488" if is_quiz else "#0284C7"),
                "updated": str(obj.get("updated") or existing.get("updated") or mtime_date),
                "version": str(existing.get("version") or ver),
                "sizeLabel": f"{size_str} · {count}{'题' if is_quiz else '词'}",
                "badge": existing.get("badge") or ("云端题库 · 免发版更新" if is_quiz else "云端词库 · 免发版更新"),
                "desc": existing.get("desc") or str(obj.get("meta") or obj.get("desc") or f"服务器在线发布的{'题库' if is_quiz else '词库'}，支持下载中心一键获取与热更新。"),
                "downloadUrl": rel_url,
                "status": "available",
            }
            if is_quiz:
                auto_entry["questionCount"] = count
            else:
                auto_entry["wordCount"] = count
            existing.update(auto_entry)
            decks_by_id[did] = existing
            if did not in deck_order:
                deck_order.append(did)

    if not base_cat and not deck_order and not dict_order:
        return None

    out = dict(base_cat)
    out["ok"] = True
    out["catalogVersion"] = str(base_cat.get("catalogVersion") or SERVER_VERSION)
    out["decks"] = [decks_by_id[k] for k in deck_order]
    if dict_order:
        out["dictPacks"] = [dicts_by_id[k] for k in dict_order]
    return out

# Per-user SSE subscriber queues: user_id -> set[queue.Queue]
SSE_LOCK = threading.Lock()
SSE_SUBS: dict[int, set[queue.Queue]] = {}


def load_or_create_secret() -> bytes:
    env_s = os.environ.get("DINGDECK_SECRET", "").strip()
    if env_s:
        return env_s.encode("utf-8")
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    sf = DATA_DIR / ".jwt_secret"
    if sf.exists():
        return sf.read_text(encoding="utf-8").strip().encode("utf-8")
    gen = secrets.token_hex(32)
    sf.write_text(gen, encoding="utf-8")
    return gen.encode("utf-8")


JWT_SECRET = load_or_create_secret()


def b64u_enc(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def b64u_dec(txt: str) -> bytes:
    pad = "=" * ((4 - len(txt) % 4) % 4)
    return base64.urlsafe_b64decode(txt + pad)


def sign_jwt(payload: dict, ttl_days: int = 90) -> str:
    hdr = b64u_enc(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    body = dict(payload)
    body["iat"] = int(time.time())
    body["exp"] = int(time.time()) + ttl_days * 86400
    pl = b64u_enc(json.dumps(body, separators=(",", ":")).encode("utf-8"))
    sig = b64u_enc(hmac.new(JWT_SECRET, f"{hdr}.{pl}".encode("ascii"), hashlib.sha256).digest())
    return f"{hdr}.{pl}.{sig}"


def verify_jwt(token: str) -> dict | None:
    try:
        parts = token.strip().split(".")
        if len(parts) != 3:
            return None
        hdr, pl, sig = parts
        expected = b64u_enc(hmac.new(JWT_SECRET, f"{hdr}.{pl}".encode("ascii"), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        payload = json.loads(b64u_dec(pl).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def hash_password(password: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120000)
    return salt.hex(), dk.hex()


def verify_password(password: str, salt_hex: str, digest_hex: str) -> bool:
    _, calc = hash_password(password, salt_hex)
    return hmac.compare_digest(calc, digest_hex)


def get_db() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DATA_DIR / "dingdeck_cloud.db"), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    return conn


def init_db():
    with DB_LOCK:
        conn = get_db()
        try:
            conn.executescript("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    nickname TEXT NOT NULL,
                    avatar_color TEXT NOT NULL,
                    pw_salt TEXT NOT NULL,
                    pw_hash TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS user_states (
                    user_id INTEGER PRIMARY KEY,
                    rev INTEGER NOT NULL DEFAULT 0,
                    updated_at INTEGER NOT NULL DEFAULT 0,
                    state_json TEXT NOT NULL DEFAULT '{}',
                    FOREIGN KEY (user_id) REFERENCES users(id)
                );
            """)
            conn.commit()
        finally:
            conn.close()


def broadcast_sse(user_id: int, event_obj: dict):
    with SSE_LOCK:
        subs = list(SSE_SUBS.get(user_id) or [])
    for q in subs:
        try:
            q.put_nowait(event_obj)
        except Exception:
            pass


def make_handler(serve_web: bool):
    class CloudHandler(http.server.SimpleHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def __init__(self, *args, **kwargs):
            web_root = str(WEB_DIR) if (serve_web and WEB_DIR.exists()) else str(BASE_DIR)
            super().__init__(*args, directory=web_root, **kwargs)

        def log_message(self, fmt, *args):
            ts = time.strftime("%H:%M:%S")
            print(f"[{ts}] {self.address_string()} - {fmt % args}", flush=True)

        def _cors_headers(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token")

        def _is_admin(self) -> bool:
            if not ADMIN_TOKEN:
                return False
            hdr = self.headers.get("X-Admin-Token", "").strip()
            if not hdr:
                auth = self.headers.get("Authorization", "")
                if auth.lower().startswith("bearer "):
                    hdr = auth[7:].strip()
            return bool(hdr) and hmac.compare_digest(hdr, ADMIN_TOKEN)

        def _send_json(self, obj: dict, code: int = 200):
            raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self._cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def _read_json_body(self, max_bytes: int = 12 * 1024 * 1024) -> dict | None:
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0 or length > max_bytes:
                    return None
                raw = self.rfile.read(length)
                return json.loads(raw.decode("utf-8"))
            except Exception:
                return None

        def _auth_user(self, qs: dict | None = None) -> dict | None:
            auth = self.headers.get("Authorization", "")
            tok = ""
            if auth.lower().startswith("bearer "):
                tok = auth[7:].strip()
            elif qs and qs.get("token"):
                tok = qs["token"][0]
            if not tok:
                return None
            pl = verify_jwt(tok)
            if not pl or "uid" not in pl:
                return None
            return pl

        def do_OPTIONS(self):
            self.send_response(204)
            self._cors_headers()
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self):
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path
            qs = urllib.parse.parse_qs(parsed.query)

            if path == "/api/health":
                return self._send_json({
                    "ok": True,
                    "service": "dingdeck-cloud",
                    "version": SERVER_VERSION,
                    "time": int(time.time() * 1000),
                    "hasWordScenes": WORD_SCENES_DIR.exists(),
                })

            if path == "/api/auth/me":
                pl = self._auth_user(qs)
                if not pl:
                    return self._send_json({"ok": False, "error": "unauthorized"}, 401)
                with DB_LOCK:
                    conn = get_db()
                    try:
                        u = conn.execute("SELECT id, username, nickname, avatar_color, created_at FROM users WHERE id=?", (pl["uid"],)).fetchone()
                        if not u:
                            return self._send_json({"ok": False, "error": "user_not_found"}, 401)
                        st = conn.execute("SELECT rev, updated_at FROM user_states WHERE user_id=?", (u["id"],)).fetchone()
                        return self._send_json({
                            "ok": True,
                            "user": {
                                "id": u["id"],
                                "username": u["username"],
                                "nickname": u["nickname"],
                                "avatarColor": u["avatar_color"],
                            },
                            "rev": st["rev"] if st else 0,
                            "updatedAt": st["updated_at"] if st else 0,
                        })
                    finally:
                        conn.close()

            if path == "/api/sync/pull":
                pl = self._auth_user(qs)
                if not pl:
                    return self._send_json({"ok": False, "error": "unauthorized"}, 401)
                with DB_LOCK:
                    conn = get_db()
                    try:
                        row = conn.execute("SELECT rev, updated_at, state_json FROM user_states WHERE user_id=?", (pl["uid"],)).fetchone()
                        if not row:
                            return self._send_json({"ok": True, "rev": 0, "updatedAt": 0, "state": {}})
                        return self._send_json({
                            "ok": True,
                            "rev": row["rev"],
                            "updatedAt": row["updated_at"],
                            "state": json.loads(row["state_json"] or "{}"),
                        })
                    finally:
                        conn.close()

            if path == "/api/sync/events":
                pl = self._auth_user(qs)
                if not pl:
                    return self._send_json({"ok": False, "error": "unauthorized"}, 401)
                uid = int(pl["uid"])
                q: queue.Queue = queue.Queue(maxsize=32)
                with SSE_LOCK:
                    SSE_SUBS.setdefault(uid, set()).add(q)
                self.send_response(200)
                self._cors_headers()
                self.send_header("Content-Type", "text/event-stream; charset=utf-8")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Connection", "keep-alive")
                self.send_header("X-Accel-Buffering", "no")
                self.end_headers()
                try:
                    self.wfile.write(b"event: ready\ndata: {\"ok\":true}\n\n")
                    self.wfile.flush()
                    while True:
                        try:
                            ev = q.get(timeout=25.0)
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
                        if uid in SSE_SUBS:
                            SSE_SUBS[uid].discard(q)
                            if not SSE_SUBS[uid]:
                                SSE_SUBS.pop(uid, None)
                return

            if path == "/api/store/catalog":
                cat_obj = build_packs_catalog()
                if cat_obj is not None:
                    return self._send_json(cat_obj)
                return self._send_json({"ok": False, "error": "no_remote_catalog"}, 404)

            if path.startswith("/assets/packs/"):
                fname = os.path.basename(urllib.parse.unquote(path[len("/assets/packs/"):]))
                fp = PACKS_DIR / fname
                if not fname or not fp.exists() or not fp.is_file():
                    return self._send_json({"ok": False, "error": "not_found"}, 404)
                raw = fp.read_bytes()
                ctype = "application/zip" if fname.endswith(".zip") else ("application/json; charset=utf-8" if fname.endswith(".json") else "application/octet-stream")
                cache_ctl = "no-cache" if fname.endswith(".json") else "public, max-age=3600"
                self.send_response(200)
                self._cors_headers()
                self.send_header("Content-Type", ctype)
                self.send_header("Cache-Control", cache_ctl)
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return

            if path == "/assets/word_art_manifest.json":
                # Auto-build manifest from server/word_scenes/ if present!
                mf = WORD_SCENES_DIR / "word_art_manifest.json"
                if mf.exists():
                    return self._send_json(json.loads(mf.read_text(encoding="utf-8")))
                auto_map = {}
                if WORD_SCENES_DIR.exists():
                    for f in WORD_SCENES_DIR.glob("*.webp"):
                        auto_map[f.stem.replace("_", " ").lower()] = f.name
                        auto_map[f.stem.lower()] = f.name
                return self._send_json(auto_map)

            if path.startswith("/assets/word_scenes/"):
                fname = os.path.basename(urllib.parse.unquote(path[len("/assets/word_scenes/"):]))
                fp = WORD_SCENES_DIR / fname
                if not fname or not fp.exists() or not fp.is_file():
                    return self._send_json({"ok": False, "error": "not_found"}, 404)
                raw = fp.read_bytes()
                ctype = "image/webp" if fname.endswith(".webp") else ("image/png" if fname.endswith(".png") else "image/jpeg")
                self.send_response(200)
                self._cors_headers()
                self.send_header("Content-Type", ctype)
                self.send_header("Cache-Control", "public, max-age=2592000")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return

            if serve_web and WEB_DIR.exists():
                return super().do_GET()
            return self._send_json({
                "ok": True,
                "service": "DingDeck Cloud Sync Server",
                "version": SERVER_VERSION,
                "docs": "Configure this server URL inside DingDeck Settings -> Sync Center.",
            })

        def do_POST(self):
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path

            if path == "/api/auth/register":
                body = self._read_json_body(65536)
                if not body:
                    return self._send_json({"ok": False, "error": "请求体无效"}, 400)
                username = str(body.get("username", "")).strip().lower()
                password = str(body.get("password", ""))
                nickname = str(body.get("nickname") or username).strip()[:24]
                if not re.match(r"^[a-z0-9_-]{3,24}$", username):
                    return self._send_json({"ok": False, "error": "用户名需为 3–24 位字母、数字、下划线或短横线"}, 400)
                if len(password) < 6:
                    return self._send_json({"ok": False, "error": "密码至少需要 6 位"}, 400)
                palette = ["#2563EB", "#EA580C", "#0D9488", "#7C3AED", "#DB2777", "#0284C7"]
                color = palette[int(hashlib.md5(username.encode()).hexdigest()[:4], 16) % len(palette)]
                salt, pwh = hash_password(password)
                now = int(time.time() * 1000)
                with DB_LOCK:
                    conn = get_db()
                    try:
                        cur = conn.execute(
                            "INSERT INTO users(username, nickname, avatar_color, pw_salt, pw_hash, created_at) VALUES(?,?,?,?,?,?)",
                            (username, nickname, color, salt, pwh, now),
                        )
                        uid = cur.lastrowid
                        conn.execute(
                            "INSERT INTO user_states(user_id, rev, updated_at, state_json) VALUES(?, 0, ?, '{}')",
                            (uid, now),
                        )
                        conn.commit()
                    except sqlite3.IntegrityError:
                        return self._send_json({"ok": False, "error": "该用户名已被注册，请直接登录或换一个"}, 409)
                    finally:
                        conn.close()
                user_obj = {"id": uid, "username": username, "nickname": nickname, "avatarColor": color}
                token = sign_jwt({"uid": uid, "username": username})
                return self._send_json({"ok": True, "token": token, "user": user_obj, "rev": 0})

            if path == "/api/auth/login":
                body = self._read_json_body(65536)
                if not body:
                    return self._send_json({"ok": False, "error": "请求体无效"}, 400)
                username = str(body.get("username", "")).strip().lower()
                password = str(body.get("password", ""))
                with DB_LOCK:
                    conn = get_db()
                    try:
                        u = conn.execute("SELECT * FROM users WHERE username=?", (username,)).fetchone()
                        if not u or not verify_password(password, u["pw_salt"], u["pw_hash"]):
                            return self._send_json({"ok": False, "error": "用户名或密码不正确"}, 401)
                        st = conn.execute("SELECT rev, updated_at FROM user_states WHERE user_id=?", (u["id"],)).fetchone()
                    finally:
                        conn.close()
                user_obj = {
                    "id": u["id"],
                    "username": u["username"],
                    "nickname": u["nickname"],
                    "avatarColor": u["avatar_color"],
                }
                token = sign_jwt({"uid": u["id"], "username": u["username"]})
                return self._send_json({
                    "ok": True,
                    "token": token,
                    "user": user_obj,
                    "rev": st["rev"] if st else 0,
                    "updatedAt": st["updated_at"] if st else 0,
                })

            if path == "/api/sync/push":
                pl = self._auth_user()
                if not pl:
                    return self._send_json({"ok": False, "error": "unauthorized"}, 401)
                body = self._read_json_body()
                if not body or not isinstance(body.get("state"), dict):
                    return self._send_json({"ok": False, "error": "invalid_state"}, 400)
                uid = int(pl["uid"])
                base_rev = int(body.get("baseRev") or 0)
                device_id = str(body.get("deviceId") or "")
                inc_state = body["state"]
                now = int(time.time() * 1000)

                with DB_LOCK:
                    conn = get_db()
                    try:
                        row = conn.execute("SELECT rev, updated_at, state_json FROM user_states WHERE user_id=?", (uid,)).fetchone()
                        cur_rev = row["rev"] if row else 0
                        cur_state = json.loads(row["state_json"] or "{}") if row else {}
                        did_merge = False
                        if cur_rev > 0 and base_rev < cur_rev and cur_state:
                            final_state = smart_merge_states(cur_state, inc_state)
                            did_merge = True
                        else:
                            final_state = inc_state
                        new_rev = cur_rev + 1
                        final_state["_syncMeta"] = {"rev": new_rev, "updatedAt": now, "deviceId": device_id}
                        raw_json = json.dumps(final_state, ensure_ascii=False)
                        conn.execute(
                            """
                            INSERT INTO user_states(user_id, rev, updated_at, state_json)
                            VALUES(?, ?, ?, ?)
                            ON CONFLICT(user_id) DO UPDATE SET
                                rev=excluded.rev,
                                updated_at=excluded.updated_at,
                                state_json=excluded.state_json
                            """,
                            (uid, new_rev, now, raw_json),
                        )
                        conn.commit()
                    finally:
                        conn.close()

                broadcast_sse(uid, {"rev": new_rev, "updatedAt": now, "deviceId": device_id})
                return self._send_json({
                    "ok": True,
                    "rev": new_rev,
                    "updatedAt": now,
                    "merged": did_merge,
                    "state": final_state if did_merge else None,
                })

            if path == "/api/admin/packs/upload":
                if not ADMIN_TOKEN:
                    return self._send_json({"ok": False, "error": "admin_upload_disabled"}, 403)
                if not self._is_admin():
                    return self._send_json({"ok": False, "error": "forbidden"}, 403)
                qs = urllib.parse.parse_qs(parsed.query)
                body = self._read_json_body(max_bytes=32 * 1024 * 1024)
                if not isinstance(body, dict):
                    return self._send_json({"ok": False, "error": "invalid_json_body"}, 400)
                fname = ""
                payload = body
                if "filename" in body and isinstance(body.get("content"), dict):
                    fname = str(body["filename"]).strip()
                    payload = body["content"]
                elif qs.get("filename"):
                    fname = str(qs["filename"][0]).strip()
                elif body.get("id"):
                    fname = str(body["id"]).strip() + ".json"
                if not re.fullmatch(r"[A-Za-z0-9._-]{1,80}\.json", fname):
                    return self._send_json({"ok": False, "error": "invalid_filename"}, 400)
                is_valid_pack = (
                    (isinstance(payload.get("vocab"), list) and len(payload["vocab"]) > 0)
                    or (isinstance(payload.get("questions"), list) and len(payload["questions"]) > 0)
                    or isinstance(payload.get("entries"), dict)
                    or isinstance(payload.get("decks"), list)
                )
                if not is_valid_pack:
                    return self._send_json({"ok": False, "error": "payload_must_contain_vocab_questions_entries_or_decks"}, 400)
                PACKS_DIR.mkdir(parents=True, exist_ok=True)
                target = PACKS_DIR / fname
                tmp = PACKS_DIR / f".{fname}.tmp.{secrets.token_hex(4)}"
                raw_out = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
                tmp.write_bytes(raw_out)
                os.replace(tmp, target)
                cat = build_packs_catalog() or {}
                return self._send_json({
                    "ok": True,
                    "filename": fname,
                    "sizeBytes": len(raw_out),
                    "downloadUrl": f"/assets/packs/{urllib.parse.quote(fname)}",
                    "deckCount": len(cat.get("decks") or []),
                })

            return self._send_json({"ok": False, "error": "not_found"}, 404)

        def do_DELETE(self):
            parsed = urllib.parse.urlparse(self.path)
            path = parsed.path
            if path.startswith("/api/admin/packs/"):
                if not ADMIN_TOKEN:
                    return self._send_json({"ok": False, "error": "admin_upload_disabled"}, 403)
                if not self._is_admin():
                    return self._send_json({"ok": False, "error": "forbidden"}, 403)
                fname = os.path.basename(urllib.parse.unquote(path[len("/api/admin/packs/"):]))
                if not re.fullmatch(r"[A-Za-z0-9._-]{1,80}\.json", fname):
                    return self._send_json({"ok": False, "error": "invalid_filename"}, 400)
                target = PACKS_DIR / fname
                if not target.exists():
                    return self._send_json({"ok": False, "error": "not_found"}, 404)
                target.unlink()
                return self._send_json({"ok": True, "deleted": fname})
            return self._send_json({"ok": False, "error": "not_found"}, 404)

    return CloudHandler


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    ap = argparse.ArgumentParser(description="DingDeck Cloud Sync Server")
    ap.add_argument("--host", default=os.environ.get("DINGDECK_HOST", "0.0.0.0"))
    ap.add_argument("--port", type=int, default=int(os.environ.get("DINGDECK_PORT", os.environ.get("PORT", "18770"))))
    ap.add_argument("--serve-web", action="store_true", default=os.environ.get("DINGDECK_SERVE_WEB", "0") == "1")
    args = ap.parse_args()

    init_db()
    srv = ThreadingHTTPServer((args.host, args.port), make_handler(args.serve_web))
    print(f"[DingDeck Cloud v{SERVER_VERSION}] Listening on http://{args.host}:{args.port} (data={DATA_DIR}, serve_web={args.serve_web})", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\n[DingDeck Cloud] Shutting down...")
    finally:
        srv.server_close()


if __name__ == "__main__":
    main()
