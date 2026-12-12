"""Shared by the standalone cloud server and the desktop LAN host."""
import json


def merge_study_fields(cur, inc):
    result = {}
    configs = [p["schedule"] for p in (cur, inc) if isinstance(p.get("schedule"), dict)]
    if configs:
        result["schedule"] = max(configs, key=lambda c: (c.get("updatedAt", 0), c.get("prefAt", 0)))
    for name, stamp in (("journal", "at"), ("concepts", "updatedAt"), ("exposure", "updatedAt"), ("papers", "updatedAt")):
        entries = dict(cur.get(name) or {})
        for key, entry in (inc.get(name) or {}).items():
            prev = entries.get(key)
            if not prev or entry.get(stamp, 0) >= prev.get(stamp, 0):
                entries[key] = entry
        if entries or name in cur or name in inc:
            result[name] = entries

    plans = [p["plan"] for p in (cur, inc) if isinstance(p.get("plan"), dict)]
    if not plans:
        return result
    plan = dict(max(plans, key=lambda v: v.get("lastActiveDay", 1)))
    plan.pop("forecast", None)  # derived locally, never union planned words
    days = {}
    for src in plans:
        for key, day in (src.get("days") or {}).items():
            prev = days.get(key, {})
            base = max((day, prev), key=lambda v: v.get("revision", 0))
            merged = dict(base)
            for kind in ("newDone", "revDone"):
                merged[kind] = {**prev.get(kind, {}), **day.get(kind, {})}
            days[key] = merged
    for e in result.get("journal", {}).values():
        if e.get("deleted") and str(e.get("day")) in days:
            for kind in ("newDone", "revDone"):
                days[str(e["day"])][kind].pop(e.get("uid"), None)
    plan["days"] = days
    result["plan"] = plan
    return result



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

    # An unrelated study save must not restore exams removed on another device.
    exams = [s.get("examCountdowns") for s in (server_st, client_st)]
    exams = [e for e in exams if isinstance(e, dict) and isinstance(e.get("items"), list)
             and isinstance(e.get("updatedAt"), int)]
    if exams:
        merged["examCountdowns"] = max(exams, key=lambda e: e["updatedAt"])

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
                        merged_h[seen_h[uid]] = dict(e, uid=uid, level=lvl)
                    else:
                        seen_h[uid] = len(merged_h)
                        merged_h.append(dict(e, uid=uid, level=lvl))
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
        vp_out[sid] = {"mastered": m_map, "wrong": w_map, "fuzzy": f_map, "dayDone": dd_map, "history": h_map, "srs": srs_map, **merge_study_fields(cur_p, inc_p)}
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
        qp_out[sid] = {**merge_study_fields(cur_q, inc_q), "done": d_map, "wrong": w_map, "srs": q_srs, "startDate": min(cs, is_) if (cs and is_) else (cs or is_)}
    merged["quizProg"] = qp_out

    return merged
