# Design

## Context

See `proposal.md` and `specs/chat-panel/spec.md`. The webview UI (`apps/webview-ui/src/components/`) renders action buttons using plain `<button>` elements with text labels and `title` attributes. The CSP only allows inline styles and scripts from the bundle origin, so remote assets are forbidden. Icons must be inlined.

## Goals / Non-Goals

**Goals:**
- Every action button gets a recognizable icon.
- Icon + text buttons keep their labels for clarity.
- Icon-only buttons remain accessible via `title` and `aria-label`.
- Icons follow the VS Code theme color automatically.
- No new dependencies or external assets.

**Non-Goals:**
- Redesigning button layout, spacing, or sizing beyond what icons require.
- Adding animations or transitions.
- Changing the icon set (codicons) once chosen.
- Supporting custom icon themes.

## Decisions

### D1. Use Microsoft's vscode-codicons

**Options:**
(a) Inline SVG from [vscode-codicons](https://github.com/microsoft/vscode-codicons) — the same icons VS Code uses internally.
(b) Use [vscode-icons](https://github.com/vscode-icons/vscode-icons) — file/folder icons, not action icons.
(c) Use a different icon library (e.g. Lucide).

**Chosen:** (a) vscode-codicons. These are the standard VS Code action icons, licensed CC-BY-4.0, and are already used by the editor itself. They provide exactly the icons needed (send, check, close, debug-stop, history, add, copy, discard, trash, arrow-left, sign-in, sign-out, settings-gear, key, play, circle-slash). vscode-icons is designed for file/folder icons and has very few action icons, so it is not suitable.

### D2. Inline SVG in JSX, not as separate files

**Options:**
(a) Inline `<svg>` elements directly in JSX.
(b) Import SVG files from `node_modules`.
(c) Use a CSS `background-image` with a data URI.

**Chosen:** (a). Inline SVGs are the simplest approach: no build step changes, no extra files, no import path issues, and `fill="currentColor"` ensures theme adaptation. The codicons are small (typically 16×16 viewBox, ~200 bytes each).

### D3. Icon + text for primary buttons, icon-only for small buttons

**Options:**
(a) All buttons show icon + text.
(b) Icon + text for large buttons (Send, Approve, Reject, etc.), icon-only for small toggle/action buttons (History, New chat, Copy, Back, Delete, chip toggles).

**Chosen:** (b). Large buttons have room for text and the text reinforces the action. Small buttons in the top bar and chips are already compact; adding text would cause overflow. All icon-only buttons keep `title` and `aria-label`.

### D4. Icon sizing and layout

Icons are 16×16 by default. They use `width: 16px; height: 16px; flex-shrink: 0;` to prevent squishing. Buttons use `display: inline-flex; align-items: center; gap: 4px;` for icon + text layout.

## Risks / Trade-offs

- **CC-BY-4.0 attribution**: vscode-codicons are licensed under CC-BY-4.0. The project should include attribution (e.g., in LICENSE or a NOTICES file). The icons themselves are small and the attribution requirement is satisfied by a reference in the project's legal files.
- **Visual consistency**: The new icons must match the existing UI's visual style. Codicons are designed for VS Code, so they should blend well with the editor's look.
- **Test updates**: Many tests check button `textContent` or DOM structure. These will need updates to account for the new `<svg>` elements.
