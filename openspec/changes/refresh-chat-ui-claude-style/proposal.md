# Proposal: Refresh the chat UI with a Claude-inspired layout

## Why

The chat currently presents controls and conversation content in a compact, utility-style layout that feels unlike a polished conversational workspace. A calmer hierarchy, more readable message column, and clearer composer would make long coding conversations easier to scan while retaining Mittr Code's editor-native behavior and identity.

## What Changes

- Refresh the chat's visual hierarchy and spacing, taking inspiration from Claude's restrained conversation layout without copying its branding or assets.
- Give conversation messages a readable, centered measure; distinguish user turns from assistant responses; improve typography, whitespace, and code-block presentation.
- Make the composer feel like a persistent, clearly bounded writing area, with its existing attachments, mode/model controls, send/stop and keyboard behavior preserved.
- Refine the header and secondary controls so History, New chat, provider/model, mode, account, approval, tool, and setup states remain discoverable and usable in a narrow editor sidebar.
- Preserve VS Code theme integration, accessibility, and all existing chat behavior. This change is visual and does not introduce new conversation semantics or backend APIs.

Explicitly out of scope: changing the agent/provider behavior, message actions or history semantics; redesigning VS Code itself; reproducing Claude branding/assets; adding animations or new chat features.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chat-panel`: Specify the visual hierarchy, conversation readability, composer presentation, and responsive usability of the chat while preserving existing behavior and theme/accessibility requirements.

## Impact

- Roadmap: post-Phase 5 polish; this is a presentation-layer improvement to the existing chat-panel capability, not a new roadmap phase.
- Likely implementation areas: `apps/webview-ui/src/App.tsx`, chat components, `apps/webview-ui/src/styles.css`, and their tests.
- No protocol, host, provider, or dependency changes are expected. Existing CSP and bundled-only webview asset requirements remain unchanged.
