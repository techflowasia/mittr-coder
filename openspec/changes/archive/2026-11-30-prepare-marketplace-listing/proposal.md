# Proposal

## Why

The extension is shared only as `.vsix` files on GitHub Releases. The owner wants to publish it on the Visual Studio Code Marketplace. The package is not ready for a public listing: it has no license (`vsce` warns that no `LICENSE` file is found, and an extension with no license cannot be lawfully reused), the manifest lacks the links and keywords a listing shows, and the README tells users to install from a downloaded file.

This change prepares the package. It does not publish anything: creating the Marketplace publisher and token and running the publish command are the owner's actions.

## What Changes

- Add an MIT `LICENSE` file at the repository root and a copy in `apps/extension` (packaged in the `.vsix`), and set `license` to `MIT` in the extension manifest.
- Add `bugs`, `homepage` and `keywords` to the extension manifest, so the listing shows where to report problems, the project page, and search terms.
- Rewrite the README's Installation section: the Marketplace is the main way to install (an Extensions search for "Mittr Code" or the extension id `techflow.mittr-coder`), and installing from a `.vsix` stays for other editors and for a specific version.
- Document the publishing steps (publisher, token, `vsce publish`) in `docs/releasing.md`, as a step the owner runs after the GitHub Release.
- Out of scope: publishing, creating the publisher or token, Open VSX, screenshots, and any behavior change. The repository stays private.

## Capabilities

### New Capabilities

- `extension-listing`: What the packaged extension must carry to be listed publicly: a license, listing metadata, and install instructions that match the places it is published.

### Modified Capabilities

None.

## Impact

- Affects `apps/extension/package.json`, `apps/extension/README.md`, `apps/extension/.vscodeignore` (no change expected), new `LICENSE` files, and `docs/releasing.md`.
- No code, dependency, setting or API changes. The `.vsix` gains one small file (`LICENSE.txt`, the name `vsce` gives the license).
- The copyright holder in the license is "Techflow", matching the publisher name; the owner must confirm the legal name before publishing.
