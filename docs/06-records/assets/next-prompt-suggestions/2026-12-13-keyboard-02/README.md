# Suggestions keyboard evidence

Run started: 2026-12-13T03:03:58.741875+07:00

## Environment (operator supplied unless noted)

```json
{
  "theme": "Default High Contrast",
  "vscode_version": "1.150.0",
  "extension_version": "0.12.0 merged source",
  "source_commit": "31a5ad4fa55f9134765e87ce14a2dc6a2a3d8019",
  "window_size": "1200x800",
  "accessibility_settings": {
    "editor.accessibilitySupport": "on"
  },
  "provider": "loopback fixture; keyboard-provider.log",
  "suggestions": [
    "Run the tests and explain the results",
    "ช่วยอธิบายขั้นตอนถัดไปและวิธีตรวจสอบผลการทดสอบให้ละเอียด",
    "Review the change for accessibility"
  ],
  "initial_composer": "empty after explicit setup turn",
  "started_at": "2026-12-13T03:03:58.741875+07:00",
  "os": "macOS-27.2.1-arm64-arm-64bit-Mach-O",
  "invocation": "scripts/capture-suggestions-evidence.py --pid 46964 --window-id 23434 --metadata /private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/keyboard-metadata.json --output /private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02",
  "driver_version": "cua-driver 0.71.1"
}
```

## Checkpoints

- 0000: [AX](ax-0000.txt), [raw response](raw-ax-0000.json), [screenshot](screen-0000.png)
- 0001: [AX](ax-0001.txt), [raw response](raw-ax-0001.json), [screenshot](screen-0001.png)
- 0002: [AX](ax-0002.txt), [raw response](raw-ax-0002.json), [screenshot](screen-0002.png)
- 0003: [AX](ax-0003.txt), [raw response](raw-ax-0003.json), [screenshot](screen-0003.png)
- 0004: [AX](ax-0004.txt), [raw response](raw-ax-0004.json), [screenshot](screen-0004.png)
- 0005: [AX](ax-0005.txt), [raw response](raw-ax-0005.json), [screenshot](screen-0005.png)
- 0006: [AX](ax-0006.txt), [raw response](raw-ax-0006.json), [screenshot](screen-0006.png)
- 0007: [AX](ax-0007.txt), [raw response](raw-ax-0007.json), [screenshot](screen-0007.png)
- 0008: [AX](ax-0008.txt), [raw response](raw-ax-0008.json), [screenshot](screen-0008.png)
- 0009: [AX](ax-0009.txt), [raw response](raw-ax-0009.json), [screenshot](screen-0009.png)
- 0010: [AX](ax-0010.txt), [raw response](raw-ax-0010.json), [screenshot](screen-0010.png)
- 0011: [AX](ax-0011.txt), [raw response](raw-ax-0011.json), [screenshot](screen-0011.png)
- 0012: [AX](ax-0012.txt), [raw response](raw-ax-0012.json), [screenshot](screen-0012.png)

## Actions

[Keyboard log](keyboard.jsonl)

- Action 1: [raw driver response](raw-action-0001.json)
- Action 2: [raw driver response](raw-action-0002.json)
- Action 3: [raw driver response](raw-action-0003.json)
- Action 4: [raw driver response](raw-action-0004.json)
- Action 5: [raw driver response](raw-action-0005.json)
- Action 6: [raw driver response](raw-action-0006.json)

## Capture commands

```sh
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0000.png"}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0001.png"}'
cua-driver call run_steps '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "delivery_mode": "foreground", "steps": [{"press_key": {"key": "tab", "modifiers": ["shift"]}}]}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0002.png"}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0003.png"}'
cua-driver call run_steps '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "delivery_mode": "foreground", "steps": [{"press_key": {"key": "tab", "modifiers": ["shift"]}}]}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0004.png"}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0005.png"}'
cua-driver call run_steps '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "delivery_mode": "foreground", "steps": [{"press_key": {"key": "tab", "modifiers": ["shift"]}}]}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0006.png"}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0007.png"}'
cua-driver call run_steps '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "delivery_mode": "foreground", "steps": [{"press_key": {"key": "tab", "modifiers": []}}]}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0008.png"}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0009.png"}'
cua-driver call run_steps '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "delivery_mode": "foreground", "steps": [{"press_key": {"key": "return", "modifiers": []}}]}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0010.png"}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0011.png"}'
cua-driver call run_steps '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "delivery_mode": "foreground", "steps": [{"type_text": {"text": " edited"}}]}'
cua-driver call get_window_state '{"pid": 46964, "window_id": 23434, "session": "suggestions-evidence-2026-12-13-keyboard-02", "tree_format": "both", "max_elements": 2000, "max_depth": 50, "timeout_ms": 10000, "include_screenshot": true, "screenshot_out_file": "/private/var/folders/hc/0x4n95jn2nd7xc37y7h4ckfc0000gn/T/opencode/2026-12-13-keyboard-02/screen-0012.png"}'
```

## Limits

Results are operator observations. Delivery success is not a test pass. VoiceOver spoken output is not verified by this recorder. Review raw captures for truncation, focus and sensitive data. Record unexecuted cases and any redactions in the final report.
