"""Assemble the standalone offline index.html from modular src/ files."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
OUT_FILE = ROOT / "index.html"

JS_MODULES = [
    "variants.js",
    "missions.js",
    "state.js",
    "evaluators.js",
    "shell_engine.js",
    "live_bridge_client.js",
    "wm.js",
    "app_shell_ui.js",
    "app_vscode.js",
    "app_tools.js",
    "drills.js",
    "main.js",
]


def strip_esm_syntax(source: str) -> str:
    """Strip ES module import/export wrappers when bundling into the offline file:// IIFE."""
    out = re.sub(r"(?m)^[ \t]*import\s+[^\n]+;\s*\n?", "", source)
    out = re.sub(r"(?m)^([ \t]*)export\s+(?=(?:async\s+function|function|const|let|var|class)\b)", r"\1", out)
    out = re.sub(r"(?m)^[ \t]*export\s*\{[^}]*\}\s*;?\s*\n?", "", out)
    return out


def build() -> None:
    css = (SRC / "styles.css").read_text(encoding="utf-8").strip()
    shell = (SRC / "shell.html").read_text(encoding="utf-8").strip()
    js_parts = []
    for name in JS_MODULES:
        raw = (SRC / "js" / name).read_text(encoding="utf-8").rstrip()
        body = strip_esm_syntax(raw).rstrip()
        js_parts.append(f"  // --- module: src/js/{name} ---\n{body}")
    bundle_js = "\n\n".join(js_parts)

    result = (
        "<!DOCTYPE html>\n"
        '<html lang="en">\n'
        "<head>\n"
        '<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 rx=%277%27 fill=%27%231d4ed8%27/%3E%3Ctext x=%2716%27 y=%2722%27 text-anchor=%27middle%27 font-family=%27monospace%27 font-size=%2716%27 font-weight=%27bold%27 fill=%27%23fff%27%3EOF%3C/text%3E%3C/svg%3E">\n'
        "<title>OrderFlow — IT Workday Trainer</title>\n"
        "<style>\n"
        f"{css}\n"
        "</style>\n"
        "</head>\n"
        "<body>\n"
        f"{shell}\n"
        "<script>\n"
        "'use strict';\n"
        "(() => {\n"
        f"{bundle_js}\n"
        "})();\n"
        "</script>\n"
        "</body>\n"
        "</html>\n"
    )
    OUT_FILE.write_text(result, encoding="utf-8", newline="\n")

    ext_tags = re.findall(
        r'<(?:script|link|img|iframe)[^>]*(?:src|href)=["\']https?://',
        result,
        re.IGNORECASE,
    )
    assert len(ext_tags) == 0, f"Found unexpected external asset tags: {ext_tags}"
    print(
        f"Built {OUT_FILE.name} ({len(result.encode('utf-8')):,} bytes, "
        f"{len(result.splitlines())} lines, 0 external tags)"
    )


if __name__ == "__main__":
    build()
