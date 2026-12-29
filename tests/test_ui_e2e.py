"""Automated E2E bundle syntax, UI contract & real-lab verification tests (runs in CI)."""
from pathlib import Path
import re
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parent.parent
INDEX_HTML = ROOT / "index.html"
REAL_LAB_VERIFY = ROOT / "real-lab" / "verify_local.py"


class TestUIAndRealLabE2E(unittest.TestCase):
    def test_bundled_script_valid_javascript_syntax(self):
        html = INDEX_HTML.read_text(encoding="utf-8")
        m = re.search(r"<script>\s*([\s\S]*?)\s*</script>", html)
        self.assertIsNotNone(m, "No <script> block found in index.html")
        proc = subprocess.run(
            ["node", "--check"],
            input=m.group(1),
            text=True,
            capture_output=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, f"Bundled JS syntax check failed:\n{proc.stderr}")

    def test_ui_contracts_and_modular_sources_present(self):
        src_js = ROOT / "src" / "js"
        expected_modules = [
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
        for mod in expected_modules:
            self.assertTrue((src_js / mod).exists(), f"Missing modular source file src/js/{mod}")
        self.assertFalse((src_js / "apps.js").exists(), "Legacy monolithic src/js/apps.js should stay split")

        # Verify DOM IDs referenced by JS exist in shell.html
        shell = (ROOT / "src" / "shell.html").read_text(encoding="utf-8")
        for dom_id in ["missionBar", "narrowTabs", "modeToggleBtn", "stackCard", "startMenu", "cmdPaletteBg", "tourPop", "debriefModal", "drillsModal", "runbookModal"]:
            self.assertIn(f'id="{dom_id}"', shell, f"Missing DOM element #{dom_id} in src/shell.html")

    def test_real_companion_lab_passes_on_real_python_and_sqlite(self):
        self.assertTrue(REAL_LAB_VERIFY.exists(), "Missing real-lab/verify_local.py")
        proc = subprocess.run(
            [sys.executable, str(REAL_LAB_VERIFY)],
            cwd=str(REAL_LAB_VERIFY.parent),
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, f"real-lab/verify_local.py failed:\n{proc.stdout}\n{proc.stderr}")


if __name__ == "__main__":
    unittest.main()
