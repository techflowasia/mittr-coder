# extension-listing Specification

## Purpose
Defines what the packaged Mittr Coder extension carries so it can be listed publicly on an extension marketplace: a license, listing metadata and install instructions that match where it is published.

## Requirements

### Requirement: The package carries a license
The extension package SHALL include a `LICENSE` file and declare the same license in its manifest, so a person who installs or downloads it knows the terms of use.

#### Scenario: The license is in the package
- **WHEN** the extension is packaged
- **THEN** the `.vsix` contains the license text (as `LICENSE.txt`, the name `vsce` gives it) and the manifest's `license` field names the license in it

#### Scenario: No packaging warning about the license
- **WHEN** the extension is packaged with `vsce`
- **THEN** it does not warn that a license file is missing

### Requirement: The manifest has listing metadata
The extension manifest SHALL give a place to report problems (`bugs`), a project page (`homepage`), and search `keywords`, so a marketplace listing shows them.

#### Scenario: Listing links and search terms
- **WHEN** the manifest is read
- **THEN** it has `bugs`, `homepage` and a non-empty `keywords` list

### Requirement: Install instructions match where the extension is published
The README SHALL tell a user to install from the marketplace the extension is published on (by name or by extension id `techflowasia.mittr-coder`) and SHALL keep the instructions for installing from a `.vsix` file for editors that do not use that marketplace and for a specific version.

#### Scenario: Install from the marketplace
- **WHEN** a user reads the Installation section
- **THEN** it says to search the Extensions view for "Mittr Code" or to install `techflowasia.mittr-coder`, and then lists the `.vsix` steps for other editors and versions

### Requirement: The extension is published under the team's publisher
The extension manifest SHALL name `techflowasia` as its publisher, so that the extension id and the sign-in return address are built from it and the package can be published to the Marketplace publisher of that name.

#### Scenario: The manifest names the publisher
- **WHEN** the manifest is read
- **THEN** `publisher` is `techflowasia` and the extension id is `techflowasia.mittr-coder`

#### Scenario: The sign-in return address uses the id
- **WHEN** the extension builds its sign-in return address for an editor scheme
- **THEN** it is `<scheme>://techflowasia.mittr-coder/auth/callback`
