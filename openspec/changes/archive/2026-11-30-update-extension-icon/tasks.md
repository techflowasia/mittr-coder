# Tasks

## 1. Icon files

- [x] 1.1 Keep the previous icon as `apps/extension/media/icon-previous.png` and the supplied image as `apps/extension/media/icon-source.jpg`.
- [x] 1.2 Write the new logo as `apps/extension/media/icon.png`: cropped square around the logo and wordmark with an even margin, scaled to 128 by 128, PNG.
- [x] 1.3 List `media/icon-previous.png` and `media/icon-source.jpg` in `apps/extension/.vscodeignore` so only `icon.png` and `mittr.svg` are packed.

## 2. Verification

- [x] 2.1 The manifest tests pass (the icon is named in the manifest, is a 128 by 128 PNG, is not ignored by the packaging rules, is not the previous icon, and the two originals are ignored) and `pnpm run ci:local` passes: host 807, CLI 205, core 520, protocol 137, server 51, extension 65; `openspec validate --strict --all` passed; CLI package and smoke passed.
- [x] 2.2 Packaged the extension: the `.vsix` contains only `media/icon.png` (128 by 128, identical to the file in the repository) and `media/mittr.svg`; neither `icon-previous.png` nor `icon-source.jpg` is inside.
