"""Recorder contract checks with simulated driver responses, not real VS Code evidence."""

import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True

spec = importlib.util.spec_from_file_location(
    "recorder", Path(__file__).with_name("capture-suggestions-evidence.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class RecorderTests(unittest.TestCase):
    def run_case(self, action_ok=True, truncated=False, malformed=False, complete=True):
        with tempfile.TemporaryDirectory() as directory:
            recorder = module.Recorder(Path(directory) / "run", 123, 456,
                                       {"theme": "Light Modern", "started_at": "test"})

            def driver(command, **kwargs):
                args = json.loads(command[3])
                if command[2] == "get_window_state":
                    self.assertIs(args.get("full_output"), True)
                    Path(args["screenshot_out_file"]).write_bytes(b"simulated screenshot")
                    response = {"tree_markdown": "AXButton ช่วยตรวจสอบ\nAXTextArea Message",
                                "elements_complete": complete and not truncated,
                                "truncated": truncated, "nodes_pending": 0}
                else:
                    self.assertEqual(args["steps"], [{"press_key": {"key": "space", "modifiers": []}}])
                    response = {"ok": action_ok}
                return subprocess.CompletedProcess(command, 0, "invalid" if malformed else
                                                   json.dumps(response, ensure_ascii=False), "")

            answers = iter(["Thai suggestion", "Thai button", "1", "Message", "1",
                            "Thai draft inserted; transcript unchanged", "pass"])
            with patch.object(module.subprocess, "run", side_effect=driver):
                recorder.action("press_key", {"key": "space", "modifiers": []}, lambda _: next(answers))
            entry = json.loads((recorder.output / "keyboard.jsonl").read_text())
            self.assertEqual(entry["sequence"], 1)
            self.assertTrue((recorder.output / entry["before"]).is_file())
            self.assertTrue((recorder.output / entry["after"]).is_file())
            self.assertIn("ช่วยตรวจสอบ" if not malformed else "TREE UNAVAILABLE",
                          (recorder.output / entry["after"]).read_text())
            self.assertIn("raw-action-0001.json", (recorder.output / "README.md").read_text())
            self.assertEqual(entry["main_requests_before"], entry["main_requests_after"])
            return entry

    def test_complete_observation_can_be_marked_pass(self):
        self.assertEqual(self.run_case()["result"], "pass")

    def test_failed_delivery_cannot_be_marked_pass(self):
        self.assertEqual(self.run_case(action_ok=False)["result"], "inconclusive")

    def test_truncated_capture_cannot_be_marked_pass(self):
        self.assertEqual(self.run_case(truncated=True)["result"], "inconclusive")

    def test_invalid_driver_json_retained_as_inconclusive(self):
        self.assertEqual(self.run_case(malformed=True)["result"], "inconclusive")

    def test_exhausted_walk_without_completeness_proof_is_inconclusive(self):
        self.assertEqual(self.run_case(complete=False)["result"], "inconclusive")

    def test_existing_bundle_is_never_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(FileExistsError):
                module.Recorder(directory, 123, 456, {"theme": "test"})


if __name__ == "__main__":
    unittest.main()
