# Tasks

## 1. Icon

- [x] 1.1 Replace `apps/extension/media/mittr.svg` with the single-color "mj" mark drawn from `media/icon-source.jpg`: 24 by 24 `viewBox`, `fill="currentColor"`, no hard-coded color.

## 2. Test

- [x] 2.1 Update the Activity Bar icon test in `apps/extension/src/test/manifest-view.test.ts`: the icon takes the theme color through `currentColor` (fill or stroke), holds no script, image, link or style, and is not the previous speech-bubble drawing.

## 3. Verification

- [x] 3.1 The extension tests and `pnpm run ci:local` pass (extension 80 passing); `openspec validate --strict --all` passes.
- [x] 3.2 Packaged the extension: the `.vsix` contains `media/mittr.svg` (identical to the file in the repository) and `media/icon.png`.
- [x] 3.3 Installed the `.vsix` in an isolated VS Code 1.150.0 profile and looked at the Activity Bar in a dark and a light theme: the icon is the "mj" mark in the theme's icon color, with smooth curves.
