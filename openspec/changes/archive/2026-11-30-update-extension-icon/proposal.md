# Proposal

## Why

The extension's Extensions-list icon (`media/icon.png`) is a generic white speech bubble with an "M" on a blue square. The project now has its own logo (the "mj" mark with the "mittr" wordmark), supplied as `new-icon.png`, and the Extensions list, the Marketplace-style page and the installed-extension view should show it.

## What Changes

- The Extensions-list icon becomes the new logo: a 128 by 128 PNG made from the supplied 1280 by 1280 image, cropped square around the mark and wordmark with an even margin so the logo is not tiny in the list.
- The file keeps its name and place (`media/icon.png`), so the manifest and the packaging rules stay as they are. The previous icon is kept as `media/icon-previous.png` and the supplied image as `media/icon-source.jpg` (it is a JPEG despite its `.png` name), so the change can be reverted or the icon regenerated. Neither is packed into the `.vsix`.
- The Activity Bar icon (`media/mittr.svg`) is unchanged: it must be a single-color shape that follows the theme's icon colors, and the new logo is a two-color raster image on a light background, so it cannot be used there.
- Out of scope: a transparent-background or dark-theme variant of the logo, and redesigning the Activity Bar icon.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `chat-panel`: The Extensions-list icon is the Mittr logo, as a 128 by 128 PNG.

## Impact

- Affects `apps/extension/media/` and `apps/extension/.vscodeignore`; no code, API, dependency or setting changes.
- The icon appears after the next release of the extension.
