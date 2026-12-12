"""
Build standalone native Windows desktop executable (WebView2 / pywebview + PyInstaller).

Usage:
    python scripts/build_exe.py            # Build dist/DingDeck-vX.Y.Z-Windows-x64.exe
    python scripts/build_exe.py --pages    # Also export static web bundle to docs/
"""
import argparse
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


def read_app_version() -> str:
    manifest = ROOT / "android" / "AndroidManifest.xml"
    if manifest.exists():
        m = re.search(r'android:versionName="([^"]+)"', manifest.read_text(encoding="utf-8"))
        if m:
            return m.group(1)
    return "1.0.0"


def export_static_pages():
    docs = ROOT / "docs"
    if docs.exists():
        shutil.rmtree(docs)
    shutil.copytree(ROOT / "web", docs)
    shutil.copytree(ROOT / "data", docs / "data")
    print(f"[Pages] Exported static site -> {docs}")


def build_exe() -> pathlib.Path:
    version = read_app_version()
    exe_name = f"DingDeck-v{version}-Windows-x64"
    dist_dir = ROOT / "dist"
    dist_dir.mkdir(parents=True, exist_ok=True)
    target = dist_dir / f"{exe_name}.exe"

    if target.exists():
        try:
            with open(target, "r+b"):
                pass
        except PermissionError:
            raise SystemExit(
                f"ERROR: {target.name} is currently running. Please close it before rebuilding."
            )

    sep = ";" if sys.platform.startswith("win") else ":"
    cmd = [
        sys.executable, "-m", "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onefile",
        "--windowed",
        "--paths", str(ROOT / "server"),
        "--name", exe_name,
        "--icon", str(ROOT / "assets" / "app_icon.ico"),
        "--collect-all", "webview",
        "--collect-all", "clr_loader",
        "--collect-all", "pythonnet",
        "--add-data", f"{ROOT / 'web'}{sep}web",
        "--add-data", f"{ROOT / 'data'}{sep}data",
        "--add-data", f"{ROOT / 'assets' / 'app_icon.ico'}{sep}assets",
        "--distpath", str(dist_dir),
        "--workpath", str(ROOT / "build" / "pyinstaller"),
        "--specpath", str(ROOT / "build" / "pyinstaller"),
        str(ROOT / "src" / "desktop_app.py"),
    ]
    print(f"[Build] Compiling native Windows desktop app -> {exe_name}.exe ...")
    p = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True, encoding="utf-8", errors="replace")
    if p.returncode != 0:
        sys.stderr.write(p.stdout[-1500:] + "\n" + p.stderr[-1500:] + "\n")
        raise SystemExit(p.returncode)

    size_mb = target.stat().st_size / (1024 * 1024)
    print(f"[OK] Built -> {target} ({size_mb:.2f} MB)")
    return target


def main():
    parser = argparse.ArgumentParser(description="Build DingDeck Windows EXE")
    parser.add_argument("--pages", action="store_true", help="Also export static GitHub Pages bundle to docs/")
    args = parser.parse_args()
    if args.pages:
        export_static_pages()
    build_exe()


if __name__ == "__main__":
    main()
