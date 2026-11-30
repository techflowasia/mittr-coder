# Spec Delta

## ADDED Requirements

### Requirement: The extension is published under the team's publisher
The extension manifest SHALL name `techflowasia` as its publisher, so that the extension id and the sign-in return address are built from it and the package can be published to the Marketplace publisher of that name.

#### Scenario: The manifest names the publisher
- **WHEN** the manifest is read
- **THEN** `publisher` is `techflowasia` and the extension id is `techflowasia.mittr-coder`

#### Scenario: The sign-in return address uses the id
- **WHEN** the extension builds its sign-in return address for an editor scheme
- **THEN** it is `<scheme>://techflowasia.mittr-coder/auth/callback`

## MODIFIED Requirements

### Requirement: Install instructions match where the extension is published
The README SHALL tell a user to install from the marketplace the extension is published on (by name or by extension id `techflowasia.mittr-coder`) and SHALL keep the instructions for installing from a `.vsix` file for editors that do not use that marketplace and for a specific version.

#### Scenario: Install from the marketplace
- **WHEN** a user reads the Installation section
- **THEN** it says to search the Extensions view for "Mittr Code" or to install `techflowasia.mittr-coder`, and then lists the `.vsix` steps for other editors and versions
