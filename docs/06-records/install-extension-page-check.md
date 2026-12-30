# Install page check: `install-extension.md`

Checked on `develop` at `38ab124`, page `docs/01-getting-started/install-extension.md`. The page was opened in Google Chrome at its GitHub URL, and the screenshot was read with Apple's Vision text recognition. This record covers what text recognition can show. It does not cover layout, scrolling or link appearance.

## Headings (as rendered)

| Level | Text | Source |
|---|---|---|
| `#` | Installing the extension | line 1 |
| `##` | Requirements | line 5 |
| `##` | Installation methods | line 11 |

The rendered page has these three headings and no others. This matches the source.

## Code blocks (as rendered)

Four `sh` blocks, in the same order as the source:

1. `code --install-extension techflowasia.mittr-coder`
2. `code --install-extension ./mittr-coder-0.13.1.vsix`
3. `curl -fL -o mittr-coder-0.13.1.vsix https://github.com/techflowasia/mittr-coder/releases/download/v0.13.1/mittr-coder-0.13.1.vsix` followed by `code --install-extension ./mittr-coder-0.13.1.vsix`
4. `code-insiders --install-extension ./mittr-coder-0.13.1.vsix`

The text recognition joined the second command of block 3 with the `curl` line and dropped a space. The source has the space, so this is a recognition error, not a page error.

## Links

HTTP requests from the check, `curl -sIL` (following redirects):

| Link | Result |
|---|---|
| `releases/tag/v0.13.1` | 200 |
| `releases/download/v0.13.1/mittr-coder-0.13.1.vsix` | 200 (redirects to the release asset host) |
| `releases` | 200 |

Relative targets exist in the repo: `06-records/install-history.md` (including the anchor `#antigravity-ide-and-sign-in-callback`), `apps/extension/README.md` (anchor `#install`) and `03-contributing/development.md`.

## Not checked

- Visual layout: whether code boxes scroll or overflow, and how headings and links look. Needs a person to look at the page.
- Whether the rendered anchor `#antigravity-ide-and-sign-in-callback` jumps to the right place when clicked.
