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

SERVER_VERSION = "2.2.0"
BASE_DIR = pathlib.Path(__file__).resolve().parent
DATA_DIR = pathlib.Path(os.environ.get("DINGDECK_DATA_DIR", str(BASE_DIR / "data")))
WORD_SCENES_DIR = pathlib.Path(os.environ.get("DINGDECK_WORD_SCENES_DIR", str(BASE_DIR / "word_scenes")))
PACKS_DIR = pathlib.Path(os.environ.get("DINGDECK_PACKS_DIR", str(BASE_DIR / "packs")))
WEB_DIR = BASE_DIR.parent / "web"
DB_LOCK = threading.Lock()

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


def smart_merge_states(server_st: dict, client_st: dict) -> dict:
    """Conflict-free monotonic merge of study progress across multiple devices."""
    if not isinstance(server_st, dict) or not server_st:
        return dict(client_st) if isinstance(client_st, dict) else {}
    if not isinstance(client_st, dict) or not client_st:
        return dict(server_st)

    merged = json.loads(json.dumps(server_st))
    s_ts = int((server_st.get("_syncMeta") or {}).get("updatedAt") or 0)
    c_ts = int((client_st.get("_syncMeta") or {}).get("updatedAt") or 0)
    client_newer = c_ts >= s_ts

    # Scalar study settings (prefer newer timestamp)
    for k in ("subject", "daily", "autoSpeak", "accent", "listMasked"):
        if client_newer and k in client_st:
            merged[k] = client_st[k]
        elif k not in merged and k in client_st:
            merged[k] = client_st[k]

    # Merge customDecks by id (union, prefer newer version on same id)
    decks_by_id = {}
    for d in (server_st.get("customDecks") or []):
        if isinstance(d, dict) and d.get("id"):
            decks_by_id[d["id"]] = d
    for d in (client_st.get("customDecks") or []):
        if isinstance(d, dict) and d.get("id"):
            if client_newer or d["id"] not in decks_by_id:
                decks_by_id[d["id"]] = d
    merged["customDecks"] = list(decks_by_id.values())

    # Merge vocabUI & quizUI (prefer newer)
    for ui_key in ("vocabUI", "quizUI"):
        base_ui = dict(server_st.get(ui_key) or {})
        inc_ui = client_st.get(ui_key) or {}
        if isinstance(inc_ui, dict):
            for sid, val in inc_ui.items():
                if client_newer or sid not in base_ui:
                    base_ui[sid] = val
        merged[ui_key] = base_ui

    # Merge vocabProg monotonically: union mastered & dayDone so offline study is NEVER lost!
    vp_out = dict(merged.get("vocabProg") or {})
    for sid, inc_p in (client_st.get("vocabProg") or {}).items():
        if not isinstance(inc_p, dict):
            continue
        cur_p = dict(vp_out.get(sid) or {"mastered": {}, "wrong": {}, "fuzzy": {}, "dayDone": {}})
        m_map = dict(cur_p.get("mastered") or {})
        m_map.update(inc_p.get("mastered") or {})
        f_map = dict(cur_p.get("fuzzy") or {})
        f_map.update(inc_p.get("fuzzy") or {})
        # Wrong list: union, then respect newer state's mastered clearings
        w_map = dict(cur_p.get("wrong") or {})
        if client_newer:
            w_map = dict(inc_p.get("wrong") or {})
            for k, v in (cur_p.get("wrong") or {}).items():
                if k not in (inc_p.get("mastered") or {}):
                    w_map[k] = v
        else:
            for k, v in (inc_p.get("wrong") or {}).items():
                if k not in (cur_p.get("mastered") or {}):
                    w_map[k] = v
        dd_map = {}
        for dk in set(list((cur_p.get("dayDone") or {}).keys()) + list((inc_p.get("dayDone") or {}).keys())):
            sub_d = dict((cur_p.get("dayDone") or {}).get(dk) or {})
            sub_d.update((inc_p.get("dayDone") or {}).get(dk) or {})
            dd_map[dk] = sub_d
        h_map = {}
        cur_h = cur_p.get("history") if isinstance(cur_p.get("history"), dict) else {}
        inc_h = inc_p.get("history") if isinstance(inc_p.get("history"), dict) else {}
        for dk in set(list(cur_h.keys()) + list(inc_h.keys())):
            merged_h = []
            seen_h = {}
            for src_list in (cur_h.get(dk) or [], inc_h.get(dk) or []):
                if not isinstance(src_list, list):
                    continue
                for e in src_list:
                    if not isinstance(e, dict) or not e.get("uid"):
                        continue
                    uid = str(e["uid"])
                    lvl = str(e.get("level") or "ok")
                    if uid in seen_h:
                        merged_h[seen_h[uid]] = {"uid": uid, "level": lvl}
                    else:
                        seen_h[uid] = len(merged_h)
                        merged_h.append({"uid": uid, "level": lvl})
            if merged_h:
                h_map[dk] = merged_h[-2500:]
        # Merge SRS memory curve monotonically (prefer newer updatedAt per uid)
        srs_map = dict(cur_p.get("srs") or {}) if isinstance(cur_p.get("srs"), dict) else {}
        inc_srs = inc_p.get("srs") if isinstance(inc_p.get("srs"), dict) else {}
        for uid, rec in inc_srs.items():
            if not isinstance(rec, dict):
                continue
            prev_rec = srs_map.get(uid)
            if not isinstance(prev_rec, dict) or int(rec.get("updatedAt") or 0) >= int(prev_rec.get("updatedAt") or 0):
                srs_map[uid] = dict(rec)
        # Merge dynamic day plan monotonically
        cur_plan = cur_p.get("plan") if isinstance(cur_p.get("plan"), dict) else None
        inc_plan = inc_p.get("plan") if isinstance(inc_p.get("plan"), dict) else None
        if cur_plan and inc_plan:
            m_days = {}
            c_days = cur_plan.get("days") if isinstance(cur_plan.get("days"), dict) else {}
            i_days = inc_plan.get("days") if isinstance(inc_plan.get("days"), dict) else {}
            for dk in set(list(c_days.keys()) + list(i_days.keys())):
                da = c_days.get(dk)
                db = i_days.get(dk)
                if not isinstance(da, dict):
                    m_days[dk] = json.loads(json.dumps(db))
                elif not isinstance(db, dict):
                    m_days[dk] = json.loads(json.dumps(da))
                else:
                    base_d = json.loads(json.dumps(db if client_newer else da))
                    nd = dict(da.get("newDone") or {})
                    nd.update(db.get("newDone") or {})
                    rd = dict(da.get("revDone") or {})
                    rd.update(db.get("revDone") or {})
                    base_d["newDone"] = nd
                    base_d["revDone"] = rd
                    base_d["sealed"] = bool(da.get("sealed") or db.get("sealed"))
                    m_days[dk] = base_d
            s_start = str(cur_plan.get("startDate") or "")
            i_start = str(inc_plan.get("startDate") or "")
            merged_plan = {
                "startDate": min(s_start, i_start) if (s_start and i_start) else (s_start or i_start),
                "dailyStep": (inc_plan.get("dailyStep") if client_newer else cur_plan.get("dailyStep")) or 200,
                "baseDays": (inc_plan.get("baseDays") if client_newer else cur_plan.get("baseDays")) or 1,
                "lastActiveDay": max(int(cur_plan.get("lastActiveDay") or 1), int(inc_plan.get("lastActiveDay") or 1)),
                "days": m_days,
            }
        else:
            merged_plan = json.loads(json.dumps(inc_plan or cur_plan)) if (inc_plan or cur_plan) else None
        vp_out[sid] = {"mastered": m_map, "wrong": w_map, "fuzzy": f_map, "dayDone": dd_map, "history": h_map, "srs": srs_map, "plan": merged_plan}
    merged["vocabProg"] = vp_out

    # Merge quizProg monotonically
    qp_out = dict(merged.get("quizProg") or {})
    for sid, inc_q in (client_st.get("quizProg") or {}).items():
        if not isinstance(inc_q, dict):
            continue
        cur_q = dict(qp_out.get(sid) or {"done": {}, "wrong": {}})
        d_map = dict(cur_q.get("done") or {})
        d_map.update(inc_q.get("done") or {})
        w_map = dict(inc_q.get("wrong") or {}) if client_newer else dict(cur_q.get("wrong") or {})
        other_w = (cur_q.get("wrong") or {}) if client_newer else (inc_q.get("wrong") or {})
        for k, v in other_w.items():
            if k not in d_map:
                w_map[k] = v
        q_srs = dict(cur_q.get("srs") or {}) if isinstance(cur_q.get("srs"), dict) else {}
        for qid, rec in (inc_q.get("srs") or {}).items():
            if not isinstance(rec, dict):
                continue
            prev_rec = q_srs.get(qid)
            if not isinstance(prev_rec, dict) or int(rec.get("updatedAt") or 0) >= int(prev_rec.get("updatedAt") or 0):
                q_srs[qid] = dict(rec)
        cs = str(cur_q.get("startDate") or "")
        is_ = str(inc_q.get("startDate") or "")
        qp_out[sid] = {"done": d_map, "wrong": w_map, "srs": q_srs, "startDate": min(cs, is_) if (cs and is_) else (cs or is_)}
    merged["quizProg"] = qp_out

    return merged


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
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")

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
                cat = PACKS_DIR / "store_catalog.json"
                if cat.exists():
                    return self._send_json(json.loads(cat.read_text(encoding="utf-8")))
                return self._send_json({"ok": False, "error": "no_remote_catalog"}, 404)

            if path.startswith("/assets/packs/"):
                fname = os.path.basename(urllib.parse.unquote(path[len("/assets/packs/"):]))
                fp = PACKS_DIR / fname
                if not fname or not fp.exists() or not fp.is_file():
                    return self._send_json({"ok": False, "error": "not_found"}, 404)
                raw = fp.read_bytes()
                ctype = "application/zip" if fname.endswith(".zip") else ("application/json; charset=utf-8" if fname.endswith(".json") else "application/octet-stream")
                self.send_response(200)
                self._cors_headers()
                self.send_header("Content-Type", ctype)
                self.send_header("Cache-Control", "public, max-age=3600")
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
