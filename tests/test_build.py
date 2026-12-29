"""Offline build and deliverable integrity tests for OrderFlow."""
from pathlib import Path
import re
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parent.parent
INDEX_HTML = ROOT / "index.html"
BUILD_SCRIPT = ROOT / "scripts" / "build.py"


class TestOfflineBuild(unittest.TestCase):
    def test_build_script_runs_and_preserves_offline_bundle(self):
        before = INDEX_HTML.read_text(encoding="utf-8") if INDEX_HTML.exists() else ""
        proc = subprocess.run(
            [sys.executable, str(BUILD_SCRIPT)],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, f"build.py failed:\n{proc.stderr}")
        after = INDEX_HTML.read_text(encoding="utf-8")
        self.assertGreater(len(after), 150_000, "index.html unexpectedly small")
        self.assertLess(len(after), 850_000, "index.html unexpectedly bloated")
        self.assertTrue(after.rstrip().endswith("</html>"))
        if before:
            self.assertEqual(
                before,
                after,
                "Committed index.html is out of sync with src/ — run python scripts/build.py",
            )

    def test_zero_external_network_asset_tags(self):
        html = INDEX_HTML.read_text(encoding="utf-8")
        ext_tags = re.findall(
            r'<(?:script|link|img|iframe)[^>]*(?:src|href)=["\']https?://',
            html,
            re.IGNORECASE,
        )
        self.assertEqual(ext_tags, [], f"Unexpected external tags: {ext_tags}")

    def test_all_twenty_five_missions_present(self):
        html = INDEX_HTML.read_text(encoding="utf-8")
        for num in range(101, 126):
            self.assertIn(f"#{num}", html, f"Missing ticket #{num} in index.html")
        for token in ["modeToggleBtn", "narrowTabs", "runRealShell", "evalIndexAndExplain", "evalMultiFileFeature", "evalNodeAsync", "evalRedisCache", "evalCloudIam", "evalReactFix", "evalExpressMiddleware", "evalDbMigration", "evalTypeScript", "RECALL_CARDS", "POSTMORTEMS"]:
            self.assertIn(token, html, f"Missing feature token {token} in index.html")


if __name__ == "__main__":
    unittest.main()
