"""Build the standalone offline index.html from src/ and vendor/."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
VENDOR_THREE = ROOT / "vendor" / "three.min.js"
APP_SRC = ROOT / "src" / "orderflow_win_app.html"
OUT_FILE = ROOT / "index.html"


def build() -> None:
    three_js = VENDOR_THREE.read_text(encoding="utf-8").rstrip("\r\n")
    app_body = APP_SRC.read_text(encoding="utf-8")

    head = (
        "<!DOCTYPE html>\n"
        '<html lang="en">\n'
        "<head>\n"
        '<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
        "<title>OrderFlow — IT Workday Trainer</title>\n"
        "<script>\n"
    )
    result = f"{head}{three_js}</script>\n{app_body}"
    OUT_FILE.write_text(result, encoding="utf-8")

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
