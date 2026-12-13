"""
Build & sign native Android APK directly via Android SDK CLI (no Gradle required).

Requirements:
    - JDK 8+ (JAVA_HOME or javac/keytool in PATH)
    - Android SDK (ANDROID_HOME or ANDROID_SDK_ROOT with build-tools & platforms/android-30+)
    - Pillow (`pip install pillow`)

Signing configuration:
    - Reads `KS_PASS` and `KEY_ALIAS` from environment (`EXAMSPRINT_KS_PASS`, `EXAMSPRINT_KEY_ALIAS`)
      or optional gitignored `android/signing.local.properties`.
    - If `android/examsprint_release.jks` does not exist yet, generates a fresh local keystore automatically.
"""
import os
import pathlib
import re
import shutil
import subprocess
import sys
import zipfile
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
ANDROID_DIR = ROOT / "android"
BUILD_DIR = ROOT / "build" / "apk_build"
DIST_DIR = ROOT / "dist"


def read_app_version() -> str:
    manifest = ANDROID_DIR / "AndroidManifest.xml"
    m = re.search(r'android:versionName="([^"]+)"', manifest.read_text(encoding="utf-8"))
    return m.group(1) if m else "1.0.0"


def load_signing_config() -> tuple[str, str]:
    cfg = {}
    local_props = ANDROID_DIR / "signing.local.properties"
    if local_props.exists():
        for ln in local_props.read_text(encoding="utf-8").splitlines():
            ln = ln.strip()
            if ln and not ln.startswith("#") and "=" in ln:
                k, v = ln.split("=", 1)
                cfg[k.strip()] = v.strip()
    ks_pass = os.environ.get("DINGDECK_KS_PASS") or os.environ.get("EXAMSPRINT_KS_PASS") or cfg.get("KS_PASS") or "localdev123456"
    key_alias = os.environ.get("DINGDECK_KEY_ALIAS") or os.environ.get("EXAMSPRINT_KEY_ALIAS") or cfg.get("KEY_ALIAS") or "dingdeck"
    return ks_pass, key_alias


def find_android_sdk() -> pathlib.Path:
    candidates = [
        os.environ.get("ANDROID_HOME"),
        os.environ.get("ANDROID_SDK_ROOT"),
        str(pathlib.Path.home() / "AppData" / "Local" / "Android" / "Sdk"),
        str(pathlib.Path.home() / "Android" / "Sdk"),
        str(pathlib.Path.home() / "Library" / "Android" / "sdk"),
        r"C:\Android\android-sdk",
        r"D:\Android\android-sdk",
        r"E:\Android\android-sdk",
    ]
    for c in candidates:
        if c:
            p = pathlib.Path(c)
            if (p / "build-tools").is_dir() and (p / "platforms").is_dir():
                return p
    raise SystemExit(
        "ERROR: Android SDK not found. Set ANDROID_HOME (or ANDROID_SDK_ROOT) to your Android SDK directory."
    )


def pick_latest_subdir(parent: pathlib.Path, prefix: str = "") -> pathlib.Path:
    dirs = [d for d in parent.iterdir() if d.is_dir() and d.name.startswith(prefix)]
    if not dirs:
        raise SystemExit(f"ERROR: No matching directories under {parent}")

    def ver_key(d: pathlib.Path):
        return [int(x) for x in re.findall(r"\d+", d.name)]

    dirs.sort(key=ver_key, reverse=True)
    return dirs[0]


def find_jdk_tool(name: str) -> str:
    ext = ".exe" if sys.platform.startswith("win") else ""
    java_home = os.environ.get("JAVA_HOME")
    if java_home:
        p = pathlib.Path(java_home) / "bin" / f"{name}{ext}"
        if p.exists():
            return str(p)
    found = shutil.which(name)
    if found:
        return found
    if sys.platform.startswith("win"):
        for base in [
            pathlib.Path(r"C:\Program Files\Eclipse Foundation"),
            pathlib.Path(r"C:\Program Files\Eclipse Adoptium"),
            pathlib.Path(r"C:\Program Files\Java"),
            pathlib.Path(r"C:\Program Files\Microsoft"),
        ]:
            if base.is_dir():
                for hit in sorted(base.glob(f"*/bin/{name}.exe"), reverse=True):
                    return str(hit)
    raise SystemExit(f"ERROR: `{name}` not found. Install JDK 8+ and set JAVA_HOME.")


def sdk_tool(bt_dir: pathlib.Path, name: str) -> str:
    if sys.platform.startswith("win"):
        for ext in (".exe", ".bat"):
            p = bt_dir / f"{name}{ext}"
            if p.exists():
                return str(p)
    p = bt_dir / name
    if p.exists():
        return str(p)
    raise SystemExit(f"ERROR: Android build-tool `{name}` not found in {bt_dir}")


def run(cmd, cwd=None):
    # Older SDK batch launchers depend on find_java.exe and can return 0
    # without producing classes.dex. Run the same tools with the project JDK.
    tool = pathlib.Path(cmd[0])
    if tool.suffix.lower() == ".bat" and tool.stem in ("d8", "apksigner"):
        jar = tool.parent / "lib" / (tool.stem + ".jar")
        if jar.is_file():
            args = ["-cp", str(jar), "com.android.tools.r8.D8"] if tool.stem == "d8" else ["-jar", str(jar)]
            cmd = [find_jdk_tool("java"), *args, *cmd[1:]]
    print(">>", tool.name)
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if p.stdout.strip():
        print(p.stdout.strip())
    if p.returncode != 0:
        if p.stderr.strip():
            print("STDERR:", p.stderr.strip())
        raise SystemExit(p.returncode)
    return p


def generate_mipmap_icons(res_dir: pathlib.Path):
    src_png = ROOT / "assets" / "app_icon.png"
    base = Image.open(src_png).convert("RGBA")
    densities = [
        ("mipmap-mdpi", 48),
        ("mipmap-hdpi", 72),
        ("mipmap-xhdpi", 96),
        ("mipmap-xxhdpi", 144),
        ("mipmap-xxxhdpi", 192),
    ]
    for folder, px in densities:
        d = res_dir / folder
        d.mkdir(parents=True, exist_ok=True)
        base.resize((px, px), Image.Resampling.LANCZOS).save(d / "ic_launcher.png")


def ensure_keystore(keystore: pathlib.Path, keytool: str, ks_pass: str, key_alias: str):
    if keystore.exists():
        return
    print(f"[Keystore] Generating local signing keystore -> {keystore}")
    run([
        keytool, "-genkeypair", "-v",
        "-keystore", str(keystore),
        "-alias", key_alias,
        "-keyalg", "RSA", "-keysize", "2048",
        "-validity", "10000",
        "-storepass", ks_pass, "-keypass", ks_pass,
        "-dname", "CN=DingDeck, OU=Dev, O=DingDeck, C=CN",
    ])


def main():
    sdk = find_android_sdk()
    bt = pick_latest_subdir(sdk / "build-tools")
    plat = pick_latest_subdir(sdk / "platforms", "android-")
    android_jar = plat / "android.jar"

    aapt2 = sdk_tool(bt, "aapt2")
    d8 = sdk_tool(bt, "d8")
    zipalign = sdk_tool(bt, "zipalign")
    apksigner = sdk_tool(bt, "apksigner")
    javac = find_jdk_tool("javac")
    keytool = find_jdk_tool("keytool")

    ks_pass, key_alias = load_signing_config()
    legacy_ks = ANDROID_DIR / "examsprint_release.jks"
    keystore = legacy_ks if legacy_ks.exists() else (ANDROID_DIR / "dingdeck_release.jks")
    version = read_app_version()
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    final_apk = DIST_DIR / f"DingDeck-v{version}-Android.apk"

    if BUILD_DIR.exists():
        shutil.rmtree(BUILD_DIR)
    BUILD_DIR.mkdir(parents=True)

    res_dir = BUILD_DIR / "res"
    assets_dir = BUILD_DIR / "assets"
    gen_dir = BUILD_DIR / "gen"
    obj_dir = BUILD_DIR / "obj"
    dex_dir = BUILD_DIR / "dex"
    for d in (res_dir, assets_dir, gen_dir, obj_dir, dex_dir):
        d.mkdir(parents=True, exist_ok=True)

    # 1. Generate multi-density launcher icons
    generate_mipmap_icons(res_dir)

    # 2. Stage web/ + data/ into APK assets/
    shutil.copytree(ROOT / "web", assets_dir / "web")
    shutil.copytree(ROOT / "data", assets_dir / "data")

    # 3. Compile Android resources
    res_zip = BUILD_DIR / "res.zip"
    run([aapt2, "compile", "--dir", str(res_dir), "-o", str(res_zip)])

    # 4. Link resources + manifest + assets
    base_apk = BUILD_DIR / "base.apk"
    manifest = ANDROID_DIR / "AndroidManifest.xml"
    if "-preview." in version:
        # Keep the preview's local progress isolated from installed releases.
        import xml.etree.ElementTree as ET
        namespace = "http://schemas.android.com/apk/res/android"
        ET.register_namespace("android", namespace)
        tree = ET.parse(manifest)
        app = tree.getroot()
        package = app.attrib["package"]
        app.set("package", package + ".preview")
        app.find("application").set(f"{{{namespace}}}label", "叮卡预览")
        for activity in app.findall("application/activity"):
            key = f"{{{namespace}}}name"
            if activity.attrib[key].startswith("."):
                activity.set(key, package + activity.attrib[key])
        manifest = BUILD_DIR / "AndroidManifest.xml"
        tree.write(manifest, encoding="utf-8", xml_declaration=True)
    run([
        aapt2, "link",
        "-o", str(base_apk),
        "-I", str(android_jar),
        "--manifest", str(manifest),
        "--java", str(gen_dir),
        "-A", str(assets_dir),
        str(res_zip),
    ])

    # 5. Compile Java sources
    java_files = list((ANDROID_DIR / "src").rglob("*.java")) + list(gen_dir.rglob("*.java"))
    run([
        javac, "-encoding", "UTF-8",
        "-source", "1.8", "-target", "1.8",
        "-classpath", str(android_jar),
        "-d", str(obj_dir),
    ] + [str(f) for f in java_files])

    # 6. Convert .class -> classes.dex
    class_files = list(obj_dir.rglob("*.class"))
    run([
        d8, "--release", "--min-api", "21",
        "--lib", str(android_jar),
        "--output", str(dex_dir),
    ] + [str(f) for f in class_files])

    # 7. Inject classes.dex
    unsigned_apk = BUILD_DIR / "unsigned.apk"
    shutil.copy2(base_apk, unsigned_apk)
    with zipfile.ZipFile(unsigned_apk, "a", zipfile.ZIP_DEFLATED) as zf:
        zf.write(dex_dir / "classes.dex", "classes.dex")

    # 8. Zipalign
    aligned_apk = BUILD_DIR / "aligned.apk"
    run([zipalign, "-f", "-p", "4", str(unsigned_apk), str(aligned_apk)])

    # 9. Sign APK (v1 + v2 + v3)
    ensure_keystore(keystore, keytool, ks_pass, key_alias)
    run([
        apksigner, "sign",
        "--ks", str(keystore),
        "--ks-key-alias", key_alias,
        "--ks-pass", f"pass:{ks_pass}",
        "--key-pass", f"pass:{ks_pass}",
        "--out", str(final_apk),
        str(aligned_apk),
    ])

    # 10. Clean .idsig & verify
    idsig = pathlib.Path(str(final_apk) + ".idsig")
    if idsig.exists():
        idsig.unlink()
    print("\n=== VERIFYING SIGNED APK ===")
    run([apksigner, "verify", "--verbose", str(final_apk)])
    run([aapt2, "dump", "badging", str(final_apk)])
    print(f"\n[OK] Built & verified -> {final_apk} ({final_apk.stat().st_size / (1024*1024):.2f} MB)")


if __name__ == "__main__":
    main()
