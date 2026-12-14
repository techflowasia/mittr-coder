#!/usr/bin/env python3
"""Interactive Cua Driver recorder; records observations, never infers a test pass."""

import argparse
from datetime import datetime
import json
from pathlib import Path
import platform
import shlex
import subprocess
import sys


def timestamp():
    return datetime.now().astimezone().isoformat()


class Recorder:
    def __init__(self, output, pid, window, metadata, driver="cua-driver"):
        self.output = Path(output)
        self.output.mkdir(parents=True, exist_ok=False)
        self.target = {"pid": pid, "window_id": window,
                       "session": "suggestions-evidence-" + self.output.name}
        self.metadata = metadata
        self.driver = driver
        self.sequence = 0
        self.checkpoints = []
        self.commands = []
        self.theme = metadata["theme"]

    def call(self, tool, args, filename):
        command = [self.driver, "call", tool, json.dumps(args, ensure_ascii=False)]
        self.commands.append(command)
        result = {"captured_at": timestamp(), "command": command}
        try:
            process = subprocess.run(command, capture_output=True, text=True, timeout=90)
            result.update(returncode=process.returncode, stdout=process.stdout,
                          stderr=process.stderr)
            try:
                result["response"] = json.loads(process.stdout)
            except json.JSONDecodeError:
                result["error"] = "Driver output was not JSON"
        except (OSError, subprocess.TimeoutExpired) as error:
            result["error"] = str(error)
        (self.output / filename).write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
        return result

    def capture(self):
        checkpoint = f"{len(self.checkpoints):04d}"
        # Full output also walks closed menus on macOS; representation alone
        # does not request this. Keep the driver's completeness verdict intact.
        args = {**self.target, "full_output": True, "tree_format": "both", "max_elements": 2000,
                "max_depth": 50, "timeout_ms": 10000, "include_screenshot": True,
                "screenshot_out_file": str((self.output / f"screen-{checkpoint}.png").resolve())}
        raw = f"raw-ax-{checkpoint}.json"
        result = self.call("get_window_state", args, raw)
        state = result.get("response", {})
        if not isinstance(state, dict):
            state = {}
        tree = state.get("tree_markdown", "")
        complete = (result.get("returncode") == 0 and bool(tree)
                    and state.get("elements_complete") is True
                    and state.get("truncated") is False
                    and not state.get("degraded_reason")
                    and (self.output / f"screen-{checkpoint}.png").is_file())
        path = f"ax-{checkpoint}.txt"
        header = {"captured_at": result["captured_at"], "theme": self.theme,
                  "capture_parameters": args, "complete": complete,
                  "elements_complete": state.get("elements_complete", "unknown"),
                  "truncated": state.get("truncated", "unknown"),
                  "walk_diagnostics": {key: state[key] for key in
                                       ("nodes_visited", "nodes_pending", "walk_elapsed_ms",
                                        "truncation_reason", "returned_element_count")
                                       if key in state},
                  "degraded_reason": state.get("degraded_reason"), "raw": raw}
        (self.output / path).write_text(json.dumps(header, ensure_ascii=False, indent=2)
                                       + "\n\n" + (tree or "TREE UNAVAILABLE") + "\n")
        self.checkpoints.append(checkpoint)
        self.index()
        if not complete:
            print(f"WARNING: {path}: incomplete/unavailable evidence; inspect {raw}.")
        return path, complete

    def index(self):
        content = ["# Suggestions keyboard evidence", "", "Run started: " + self.metadata["started_at"],
                   "", "## Environment (operator supplied unless noted)", "", "```json",
                   json.dumps(self.metadata, ensure_ascii=False, indent=2), "```", "",
                   "## Checkpoints", ""]
        for checkpoint in self.checkpoints:
            content.append(f"- {checkpoint}: [AX](ax-{checkpoint}.txt), "
                           f"[raw response](raw-ax-{checkpoint}.json)" +
                           (f", [screenshot](screen-{checkpoint}.png)" if
                            (self.output / f"screen-{checkpoint}.png").is_file() else
                            "; screenshot unavailable"))
        content += ["", "## Actions", "", "[Keyboard log](keyboard.jsonl)", ""]
        for number in range(1, self.sequence + 1):
            content.append(f"- Action {number}: [raw driver response](raw-action-{number:04d}.json)")
        content += ["", "## Capture commands", "", "```sh"]
        content += [shlex.join(command) for command in self.commands]
        content += ["```", "", "## Limits", "",
                    "Results are operator observations. Delivery success is not a test pass. "
                    "VoiceOver spoken output is not verified by this recorder. "
                    "Review raw captures for truncation, focus and sensitive data. "
                    "Record unexecuted cases and any redactions in the final report.", ""]
        (self.output / "README.md").write_text("\n".join(content))

    def action(self, tool, args, ask=input):
        target = ask("Intended target: ")
        before, before_complete = self.capture()
        focus_before = ask("Observed focus before (Enter = unknown): ") or "unknown"
        counts_before = ask("Observed main request count before (Enter = unknown): ") or "unknown"
        self.sequence += 1
        raw = f"raw-action-{self.sequence:04d}.json"
        result = self.call("run_steps", {**self.target, "delivery_mode": "foreground",
                                        "steps": [{tool: args}]}, raw)
        after, after_complete = self.capture()
        focus_after = ask("Observed focus after (Enter = unknown): ") or "unknown"
        counts_after = ask("Observed main request count after (Enter = unknown): ") or "unknown"
        outcome = ask("Observed outcome (include transcript/request-log evidence where relevant): ")
        status = ask("Result [pass/fail/inconclusive] (default inconclusive): ") or "inconclusive"
        response = result.get("response", {})
        delivered = (result.get("returncode") == 0 and isinstance(response, dict)
                     and response.get("ok") is True)
        if status not in ("pass", "fail", "inconclusive"):
            status = "inconclusive"
        if status == "pass" and not (delivered and before_complete and after_complete and outcome.strip()):
            status = "inconclusive"
        record = {"sequence": self.sequence, "timestamp": result["captured_at"],
                  "theme": self.theme, "action": {tool: args}, "intended_target": target,
                  "focus_before": focus_before, "focus_after": focus_after,
                  "main_requests_before": counts_before, "main_requests_after": counts_after,
                  "before": before, "after": after, "driver_result": raw,
                  "delivery_ok": delivered, "observed_outcome": outcome, "result": status}
        with (self.output / "keyboard.jsonl").open("a") as log:
            log.write(json.dumps(record, ensure_ascii=False) + "\n")
        self.index()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pid", type=int, required=True)
    parser.add_argument("--window-id", type=int, required=True)
    parser.add_argument("--output", type=Path, required=True, help="New evidence directory; never overwritten")
    parser.add_argument("--metadata", type=Path, required=True, help="JSON environment description")
    parser.add_argument("--driver", default="cua-driver", help="Driver executable or isolated transport wrapper")
    options = parser.parse_args()
    metadata = json.loads(options.metadata.read_text())
    required = ("theme", "vscode_version", "extension_version", "source_commit", "window_size",
                "accessibility_settings", "provider", "suggestions", "initial_composer")
    for field in required:
        if field not in metadata:
            parser.error(f"metadata missing: {field}")
    metadata.update(started_at=timestamp(), os=platform.platform(),
                    invocation=shlex.join(sys.argv))
    version = subprocess.run([options.driver, "--version"], capture_output=True, text=True, check=True)
    metadata["driver_version"] = version.stdout.strip()
    recorder = Recorder(options.output, options.pid, options.window_id, metadata, driver=options.driver)
    (recorder.output / "keyboard.jsonl").touch()
    recorder.capture()
    print("Commands: key tab | key tab shift | key return | key space | type TEXT | theme NAME | capture | quit")
    try:
        while True:
            command = input("> ")
            if command == "quit":
                break
            if command == "capture":
                recorder.capture()
            elif command.startswith("theme "):
                recorder.theme = command[6:]
                print("Theme label changed only; switch VS Code's theme yourself, then capture.")
            elif command.startswith("type "):
                recorder.action("type_text", {"text": command[5:]})
            elif command.startswith("key "):
                parts = command.split()[1:]
                if parts:
                    recorder.action("press_key", {"key": parts[0], "modifiers": parts[1:]})
                else:
                    print("Missing key; no input sent.")
            else:
                print("Unknown command; no input sent.")
    except (EOFError, KeyboardInterrupt):
        print("\nInterrupted; inspect raw captures for any action not yet in keyboard.jsonl.")
    finally:
        recorder.index()
        subprocess.run([options.driver, "revoke", "--session", recorder.target["session"]], check=False)


if __name__ == "__main__":
    main()
