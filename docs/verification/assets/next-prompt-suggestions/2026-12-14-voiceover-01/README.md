# Suggestions keyboard evidence

Run started: 2026-12-14T17:54:08.792191+07:00

## Environment (operator supplied unless noted)

```json
{
  "run_id": "2026-12-14-voiceover-01",
  "theme": "Default Dark Modern",
  "vscode_version": "1.150.0 (c1c08d4bc39acf595a956a93846b9cd257d466af)",
  "extension_version": "0.12.0",
  "source_commit": "0aef0e90fe452f828cd7fd68ca0773d351d10fbc",
  "window_size": "1529x983 requested at (182,34) on the built-in display (set_window_frame; driver reported 1528x983)",
  "accessibility_settings": {
    "editor.accessibilitySupport": "on",
    "source": "profile settings.json, set explicitly"
  },
  "provider": "loopback fixture kbd-evidence/fixture-provider.cjs on 127.0.0.1:18741; request log with timestamps and side flag",
  "suggestions": [
    "Run the tests and explain the results",
    "ช่วยอธิบายขั้นตอนถัดไปและวิธีตรวจสอบผลการทดสอบให้ละเอียด",
    "Review the change for accessibility"
  ],
  "initial_composer": "empty",
  "profile_extras": {
    "chat.disableAIFeatures": true,
    "workbench.secondarySideBar.defaultVisibility": "hidden",
    "reason": "keep VS Code's own Copilot chat panel from taking focus"
  },
  "driver": {
    "path": "~/Applications/CuaPR8671/CuaDriver.app",
    "version": "0.61.4",
    "socket": "pr8671.sock"
  },
  "desktop": "Do Not Disturb on (user-set); external display PM161Q J attached; test window on built-in display; LINE hidden; mittr-pm VS Code window on screen behind the test window",
  "test_window": {
    "pid": 30934,
    "window_id": 29302,
    "title": "[Extension Development Host] workspace"
  },
  "launch": "k/c/launch.sh: fresh isolated profile k/c, settings.json copied from Run A (Dark Modern)",
  "setup": "setup.log: chat view open at launch; VoiceOver turned on with the user's agreement; setup turn typed and sent",
  "voiceover": {
    "before": "off (com.apple.universalaccess voiceOverOnOffKey=0, no VoiceOver process); caption panel setting SCRDisplayTextEnabled=true; no custom speech rate/voice",
    "after": "recorded in setup.log and README at the end"
  },
  "started_at": "2026-12-14T17:54:08.792191+07:00",
  "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O",
  "invocation": "scripts/capture-suggestions-evidence.py --pid 30934 --window-id 29302 --output /private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/k/runs/2026-12-14-voiceover-01 --metadata /private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/k/c/run-metadata.json --driver /private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/pr8671-driver",
  "driver_version": "cua-driver 0.61.4"
}
```

## Checkpoints

- 0000: [AX](ax-0000.txt), [raw response](raw-ax-0000.redacted.json.gz), [screenshot](screen-0000.png)

## Actions

[Keyboard log](keyboard.jsonl)


## Capture commands

```sh
/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/pr8671-driver call get_window_state '{"pid": 30934, "window_id": 29302, "session": "suggestions-evidence-2026-12-14-voiceover-01", "full_output": true, "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/k/runs/2026-12-14-voiceover-01/screen-0000.png"}'
```

## Limits

Results are operator observations. Delivery success is not a test pass. VoiceOver spoken output is not verified by this recorder. Review raw captures for truncation, focus and sensitive data. Record unexecuted cases and any redactions in the final report.

## Bundle notes

Added when the bundle was assembled for the repository (task 5.1). The recorder output above is kept as written, except for the changes listed here.

- Raw driver responses are gzipped (`.json.gz`). Links above point to the gzipped files. `sha256.json` lists every file; for a `.json.gz` file the hash is of its decompressed content. For a `.redacted` file that content is the redacted text, and the SHA-256 of the original before redaction is in `bundle-report.json`.
- Screenshots kept: the first capture and every screenshot a review cites. 0 screenshot(s) were not kept, to stay near the 20 MB budget (design decision 7); their AX trees are all kept. The list is in `bundle-report.json`.
- Redactions (public repository): the operator's full name, account name and a second account name are replaced with `[redacted-full-name]`, `[redacted-user]` and `[redacted-second-account]`, and one personal document name in the Apple menu's Recent Items with `[redacted-recent-document].pdf`. They come from the macOS menu bar, which is part of every full capture. Files with redactions carry `.redacted` in their raw file name; counts per file group and the SHA-256 of each original are in `bundle-report.json`. Nothing else was changed.
- Scan (task 5.2, 2026-12-15): every text, JSON and decompressed raw file was searched for the operator's names, the second account, the host name, e-mail addresses and credential patterns (`sk-`, `ghp_`, `AKIA`, `Bearer`), and the kept screenshots were looked at. Screenshots are window captures of the test host only. After the redactions below, the search found nothing. No credentials or e-mail addresses were found before redaction either. App and folder names in the Recent Items menu (`1Password`, `LINE`, `mittr-pm` and so on) were left in as non-personal.
- `verdicts.json` holds the reviewer decision for each action. The recorder only accepts `pass`, `fail` or `inconclusive`, so labels such as `pass (nav)` were stored as `inconclusive` in `keyboard.jsonl`, which is kept unedited.
- `fixture.log` is the loopback provider's request log for all runs on this day (one shared fixture process).
- Window frame: the driver reported 1528x983 at (182,34) for every checkpoint.
- Review: [`review.md`](review.md).
- VoiceOver state before (2026-12-14 17:53): off, no VoiceOver process, `voiceOverOnOffKey = 0`, caption panel setting on, no custom speech rate or voice. After (2026-12-15 08:44): off, no VoiceOver process, `voiceOverOnOffKey = 0`, VoiceOver preference files byte-identical to the copies taken before. All four VoiceOver items are **not verified**; see `review.md`. This bundle holds one capture (the empty composer, before any setup turn) and no actions.
