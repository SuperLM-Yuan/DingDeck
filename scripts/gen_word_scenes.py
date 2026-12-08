"""
DingDeck (叮卡) — 100% Free Official Word-Scene Batch Visual Generator
======================================================================
Generates high-relevance cinematic background scenes for every official CET-6 &
Kaoyan EN1 word and writes:
  1. word_scenes/<slug>.webp        (960x640 compressed WebP, ~30-45 KB each)
  2. data/word_art_manifest.json    (maps lowercase word -> "<slug>.webp")

Both Desktop EXE (/api/word-scene/<file>) and Cloud Sync Server
(/assets/word_scenes/<file>) hot-load `word_scenes/` automatically without
rebuilding the EXE or bloating the Android APK!

Supported FREE engines:
  1. local-sdxl-turbo   [RECOMMENDED for RTX 4060/5070 Ti 16GB!]
                        ~0.8s/image, 100% offline & free, 1,310 words in ~18 min.
                        Install once:
                          pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128
                          pip install diffusers transformers accelerate pillow safetensors
                        Run (with automatic hf-mirror for China network):
                          python scripts/gen_word_scenes.py --engine local-sdxl-turbo --limit 50

  2. local-flux-schnell [Highest cinema quality on 16GB+ VRAM, ~3-5s/image]
                          python scripts/gen_word_scenes.py --engine local-flux-schnell --limit 50

  3. wikimedia          [Zero GPU, zero API key — free CC-licensed real photos]
                          python scripts/gen_word_scenes.py --engine wikimedia --words emission,break,develop

  4. pollinations       [Zero GPU, zero API key — free online AI test endpoint]
                          python scripts/gen_word_scenes.py --engine pollinations --words emission,break
"""
import argparse
import io
import json
import os
import pathlib
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
OUT_DIR = ROOT / "word_scenes"
MANIFEST_PATH = DATA_DIR / "word_art_manifest.json"


def slugify_word(w: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "_", w.strip().lower()).strip("_")
    return s or "word"


def load_official_words() -> list[dict]:
    seen = set()
    items = []
    for fname in ("cet6.json", "kaoyan_en1.json"):
        p = DATA_DIR / fname
        if not p.exists():
            continue
        obj = json.loads(p.read_text(encoding="utf-8"))
        for bucket in ("vocab", "poly"):
            for it in obj.get(bucket, []):
                w = str(it.get("w", "")).strip()
                k = w.lower()
                if not k or k in seen:
                    continue
                seen.add(k)
                items.append({
                    "w": w,
                    "key": k,
                    "p": it.get("p", ""),
                    "m": it.get("m", ""),
                    "c": it.get("c", ""),
                    "ex": it.get("ex", ""),
                })
    return items


def build_cinema_prompt(item: dict) -> str:
    """Turn a word + example sentence into a high-relevance visual photography prompt."""
    w = item["w"]
    ex = item.get("ex", "").strip()
    ex_clause = f", visual scene inspired by: {ex}" if ex else ""
    return (
        f"Cinematic editorial photography vividly depicting the concept of '{w}'{ex_clause}. "
        f"Atmospheric dark moody lighting, shallow depth of field, rich color grading, "
        f"clean uncluttered center composition ideal for white text overlay, 35mm film grain, "
        f"ultra detailed, no text, no letters, no words, no watermark."
    )


def save_webp_bytes(raw_bytes: bytes, dst: pathlib.Path, max_w: int = 960, quality: int = 76):
    from PIL import Image
    img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    w, h = img.size
    if w > max_w:
        nh = max(320, int(h * max_w / w))
        img = img.resize((max_w, nh), Image.Resampling.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst, format="WEBP", quality=quality, method=6)


def fetch_wikimedia_photo(item: dict) -> bytes | None:
    """Fetch a free CC-licensed photo from Wikimedia Commons matched to the word."""
    q = f"{item['w']} filetype:bitmap"
    url = (
        "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6"
        f"&gsrsearch={urllib.parse.quote(q)}&gsrlimit=6"
        "&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960&format=json"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "DingDeckVisualBot/2.2 (https://github.com/SuperLM-Yuan/DingDeck)"})
    with urllib.request.urlopen(req, timeout=15) as r:
        data = json.loads(r.read().decode("utf-8"))
    pages = list((data.get("query") or {}).get("pages", {}).values())
    for p in pages:
        infos = p.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        mime = info.get("mime", "")
        if mime not in ("image/jpeg", "image/webp", "image/png"):
            continue
        if (info.get("width") or 0) < 500 or (info.get("height") or 0) < 320:
            continue
        img_url = info.get("thumburl") or info.get("url")
        if not img_url:
            continue
        ireq = urllib.request.Request(img_url, headers={"User-Agent": "DingDeckVisualBot/2.2"})
        with urllib.request.urlopen(ireq, timeout=20) as ir:
            return ir.read()
    return None


def fetch_pollinations_image(item: dict) -> bytes | None:
    prompt = build_cinema_prompt(item)
    url = f"https://image.pollinations.ai/prompt/{urllib.parse.quote(prompt)}?width=960&height=640&nologo=true&seed=42"
    req = urllib.request.Request(url, headers={"User-Agent": "DingDeckVisualBot/2.2"})
    with urllib.request.urlopen(req, timeout=45) as r:
        return r.read()


def make_local_diffusers_generator(engine: str, hf_mirror: bool):
    if hf_mirror and not os.environ.get("HF_ENDPOINT"):
        os.environ["HF_ENDPOINT"] = "https://hf-mirror.com"
    try:
        import torch
        from diffusers import AutoPipelineForText2Image
    except ImportError as e:
        print(
            "[ERROR] Missing PyTorch/Diffusers for local GPU generation.\n"
            "Install once on your RTX 5070 Ti with:\n"
            "  pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128\n"
            "  pip install diffusers transformers accelerate pillow safetensors\n",
            file=sys.stderr,
        )
        raise SystemExit(1) from e

    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.float32

    if engine == "local-sdxl-turbo":
        model_id = "stabilityai/sdxl-turbo"
        print(f"[INFO] Loading {model_id} on {device} ({dtype}) via {os.environ.get('HF_ENDPOINT', 'huggingface.co')} ...")
        pipe = AutoPipelineForText2Image.from_pretrained(model_id, torch_dtype=dtype, variant="fp16" if device == "cuda" else None)
        pipe = pipe.to(device)
        steps, guidance = 4, 0.0
    elif engine == "local-flux-schnell":
        from diffusers import FluxPipeline
        model_id = "black-forest-labs/FLUX.1-schnell"
        print(f"[INFO] Loading {model_id} with sequential CPU offload (fits 16GB VRAM) ...")
        pipe = FluxPipeline.from_pretrained(model_id, torch_dtype=torch.bfloat16)
        pipe.enable_model_cpu_offload()
        steps, guidance = 4, 0.0
    else:
        raise ValueError(f"Unsupported local engine: {engine}")

    def _gen(item: dict, dst: pathlib.Path):
        prompt = build_cinema_prompt(item)
        img = pipe(
            prompt=prompt,
            num_inference_steps=steps,
            guidance_scale=guidance,
            width=768,
            height=512,
        ).images[0]
        dst.parent.mkdir(parents=True, exist_ok=True)
        img.save(dst, format="WEBP", quality=78, method=6)

    return _gen


def main():
    ap = argparse.ArgumentParser(description="Generate per-word cinematic scenes for DingDeck Immersive Mode")
    ap.add_argument("--engine", choices=["local-sdxl-turbo", "local-flux-schnell", "wikimedia", "pollinations"], default="local-sdxl-turbo")
    ap.add_argument("--words", help="Comma-separated specific words to generate, e.g. emission,break,increase")
    ap.add_argument("--limit", type=int, default=0, help="Max number of missing words to generate in this run (0 = all)")
    ap.add_argument("--overwrite", action="store_true", help="Regenerate even if already in manifest")
    ap.add_argument("--no-mirror", action="store_true", help="Disable automatic hf-mirror.com")
    ap.add_argument("--dry-run", action="store_true", help="Print planned prompts without generating images")
    args = ap.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8")) if MANIFEST_PATH.exists() else {}
    all_words = load_official_words()

    if args.words:
        wanted = {w.strip().lower() for w in args.words.split(",") if w.strip()}
        targets = [it for it in all_words if it["key"] in wanted]
    else:
        targets = all_words

    if not args.overwrite:
        targets = [it for it in targets if it["key"] not in manifest or not (OUT_DIR / manifest[it["key"]]).exists()]

    if args.limit > 0:
        targets = targets[: args.limit]

    print(f"[DingDeck Visual Gen] engine={args.engine} | total_official={len(all_words)} | todo={len(targets)} | existing={len(manifest)}")
    if not targets:
        print("[DONE] Nothing to generate.")
        return

    if args.dry_run:
        for it in targets[:10]:
            print(f"  - {it['w']:16s} => {build_cinema_prompt(it)[:130]}...")
        return

    local_gen = None
    if args.engine.startswith("local-"):
        local_gen = make_local_diffusers_generator(args.engine, hf_mirror=not args.no_mirror)

    ok_cnt = 0
    for idx, it in enumerate(targets, 1):
        fname = f"{slugify_word(it['key'])}.webp"
        dst = OUT_DIR / fname
        t0 = time.time()
        try:
            if local_gen is not None:
                local_gen(it, dst)
            elif args.engine == "wikimedia":
                raw = fetch_wikimedia_photo(it)
                if not raw:
                    print(f"[{idx}/{len(targets)}] SKIP {it['w']} (no Wikimedia hit)")
                    continue
                save_webp_bytes(raw, dst)
            elif args.engine == "pollinations":
                raw = fetch_pollinations_image(it)
                if not raw:
                    print(f"[{idx}/{len(targets)}] SKIP {it['w']}")
                    continue
                save_webp_bytes(raw, dst)

            manifest[it["key"]] = fname
            MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
            kb = dst.stat().st_size / 1024
            ok_cnt += 1
            print(f"[{idx}/{len(targets)}] OK   {it['w']:16s} -> word_scenes/{fname} ({kb:.1f} KB, {time.time()-t0:.1f}s)")
        except KeyboardInterrupt:
            print("\n[PAUSED] Progress saved to data/word_art_manifest.json. Re-run to resume!")
            break
        except Exception as e:
            print(f"[{idx}/{len(targets)}] FAIL {it['w']}: {e}")

    print(f"[DONE] Generated {ok_cnt}/{len(targets)} images. Manifest now has {len(manifest)} official word artworks.")


if __name__ == "__main__":
    main()
