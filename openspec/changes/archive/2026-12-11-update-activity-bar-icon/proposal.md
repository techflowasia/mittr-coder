# Proposal

## Why

The Activity Bar icon (`media/mittr.svg`) is still the old speech bubble with an "M", while the Extensions-list icon (`media/icon.png`) has been the Mittr logo since v0.11.1. The two should show the same mark. An earlier monochrome adaptation of the logo was only ever built into local `.vsix` files and never committed, so the v0.11.5 and v0.11.6 releases shipped the old bubble.

## What Changes

- `media/mittr.svg` becomes the "mj" mark of the Mittr logo, drawn from the supplied logo image (`media/icon-source.jpg`) as filled, single-color shapes with smooth arcs.
- The shape uses `fill="currentColor"`, a 24 by 24 `viewBox` and no hard-coded color, so VS Code still draws it in the theme's icon colors.
- The speed lines, the dots and the "mittr" wordmark are left out: at 24 pixels they blur into noise. The icon keeps the mark itself.
- The manifest test that checks the Activity Bar icon accepts a `currentColor` fill as well as a stroke, and checks that the icon is no longer the previous speech-bubble drawing.
- Out of scope: the Extensions-list icon, a two-color or dark-theme variant, the packaging rules, and any code or setting change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chat-panel`: The Activity Bar icon is the Mittr logo mark, a single-color SVG that follows the theme's icon colors.

## Impact

- Affects `apps/extension/media/mittr.svg` and `apps/extension/src/test/manifest-view.test.ts`; no API, dependency or setting changes.
- Roadmap: a polish change after Phase 5 (release and listing), not a new phase.
- The new icon appears after the next release of the extension.
