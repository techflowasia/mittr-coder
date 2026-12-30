# Publishing the extension to the Marketplaces

This page is the step-by-step for putting a verified release on the two extension registries. It supplements [releasing.md](releasing.md), which holds the authorization rules, the exact-artifact checks and the recovery procedure. Read that first. Nothing here is run automatically.

| Registry | Management page | Extension id |
|---|---|---|
| Visual Studio Marketplace | <https://marketplace.visualstudio.com/manage/publishers/techflowasia> | `techflowasia.mittr-coder` |
| Open VSX | <https://open-vsx.org/user-settings/extensions/techflowasia/mittr-coder> | `techflowasia.mittr-coder` |

The two channels are independent. A failure on one must not remove the GitHub Release or affect the other. Publish the same exact VSIX to both, and record the SHA-256 for each.

## 0. Before either registry

1. The release is merged, tagged, and has a GitHub Release with the VSIX and the CLI tarball attached. Follow [releasing.md](releasing.md) through "Verify the merged source and package both assets".
2. You have the owner's explicit permission for each registry. Permission for the GitHub Release does not cover publication.
3. The VSIX you publish is the one attached to the GitHub Release. Download it into an isolated folder outside the repository, and record its SHA-256:

   ```sh
   shasum -a 256 /absolute/staging/mittr-coder-X.Y.Z.vsix
   ```

4. Acceptance on that exact file is complete (see the acceptance rules in [releasing.md](releasing.md)). A rebuilt file, a new version or a different hash needs the checks repeated.

## 1. Visual Studio Marketplace

### 1a. Check the publisher

1. Open <https://marketplace.visualstudio.com/manage/publishers/techflowasia> while signed in with the owner account.
2. Confirm the publisher id is exactly `techflowasia`. Do not rename or create a new publisher: installed copies update by this identity.
3. Confirm the extension `mittr-coder` appears with the expected name and icon, and note its current published version.

### 1b. Create a token (only if none is usable)

1. In Azure DevOps, create a Personal Access Token for the Marketplace owner account.
2. Set the scope to **Marketplace (Manage)** and the organization to **All accessible organizations**. Set an expiry.
3. Keep it in your password manager. Do not paste it into a chat, a file, a shell command or the repository.

### 1c. Publish the exact file

Choose one of two ways:

- **Upload in the web page (no token on the command line).** On the publisher page, open `mittr-coder`, choose **Update** (or **New extension** for the first upload), select the staged VSIX, and submit. Compare the file name with the version you verified.
- **Command line, token injected for one command only.** From the repository, using the pinned tool version:

  ```sh
  VSCE_PAT="$(read -s -p 'VSCE token: ' t; printf "%s" "$t")" pnpm --filter mittr-coder exec vsce publish --packagePath /absolute/staging/mittr-coder-X.Y.Z.vsix
  ```

  Do not use `--pat`, do not enable shell tracing, and do not export the token into a longer session. If you cannot inject it this way, use the web upload.

### 1d. Verify

1. On the publisher page, the new version appears as the latest, with the same date.
2. In a clean VS Code profile, run:

   ```sh
   code --install-extension techflowasia.mittr-coder@X.Y.Z
   ```

3. Check that the installed files match the staged VSIX (the same check used for the GitHub Release).

## 2. Open VSX

### 2a. Check the namespace and extension

1. Open <https://open-vsx.org/user-settings/extensions/techflowasia/mittr-coder> while signed in with the account linked to the namespace.
2. Confirm the namespace is `techflowasia` and the extension is `mittr-coder`. Note the current published version.
3. Confirm the Publisher Agreement is accepted, as described in [releasing.md](releasing.md#registry-prerequisites).

### 2b. Create a token (only if none is usable)

1. In the same user settings area, open the access tokens section and create a new token. Give it a name that says what it is for, and keep it in your password manager.
2. Do not paste it into a chat, a file, a shell command or the repository.

### 2c. Publish the exact file

Use the pinned tool (`ovsx` 1.4.0 as a development dependency) and inject the token for that one command:

```sh
OVSX_PAT="$(read -s -p 'OVSX token: ' t; printf "%s" "$t")" pnpm --filter mittr-coder exec ovsx publish /absolute/staging/mittr-coder-X.Y.Z.vsix --registryUrl https://open-vsx.org
```

Do not use `--pat`, do not enable shell tracing, and do not persist the token.

### 2d. Verify

1. Check the registry's metadata for the version:

   ```sh
   curl -fsS https://open-vsx.org/api/techflowasia/mittr-coder/X.Y.Z
   ```

2. Download the registry file (the download link is in the metadata) and compare its SHA-256 with the staged VSIX. They must match.
3. In a clean editor profile, install from Open VSX by version, and check that the installed files match the staged VSIX apart from editor-added metadata.

## 3. Record the result

Add a dated entry for each registry to the release's acceptance record in `docs/06-records/`. Record:

- the version and the SHA-256 of the file;
- the registry, the date, and whether the registry file matched the GitHub Release file;
- the editor and version used for the install check;
- anything not tested.

## If something fails

- **Upload rejected** (version exists, metadata error, agreement not accepted): fix the cause and retry on that registry only. Do not bump the version just to get past a rejected upload unless the owner decides to release a new version.
- **Published file differs from the staged file**: stop. Do not publish anything else. Report it to the owner and follow the recovery section of [releasing.md](releasing.md).
- **Token rejected or expired**: create a new token and retry. Never paste a token into a chat to get help with it.
- **One registry succeeded and the other failed**: leave the successful one as it is. Retry only the failed registry.

## Security

- Tokens are injected for one command, never stored, never printed, never put in arguments or in this repository.
- Use the verified VSIX only. Do not rebuild or repackage it for publication.
- The owner account and tokens are not recorded in documentation.
