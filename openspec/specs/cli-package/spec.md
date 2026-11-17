# cli-package Specification

## Purpose
The command as one installable file: `mittr` and the web page it serves, packed into a single tarball that installs with the Node package manager on a machine without the repository, fetches and runs nothing when installed, carries the release's version, and states and tests the Node versions it supports.

## Requirements

### Requirement: The command can be installed from one file
The project SHALL provide `mittr` as a single installable package file that contains the command and the web page it serves, and installing it with the Node package manager SHALL give the `mittr` command, including `mittr serve` with the page, on a machine that has no copy of the repository.

#### Scenario: Install and run
- **WHEN** the file is installed into an empty location with `npm install`
- **THEN** `mittr --version` prints the release version, `mittr --help` prints the usage, and `mittr serve` serves the chat page and refuses an API call without the token

### Requirement: Installing runs nothing and fetches nothing
The package SHALL have no dependencies and no install-time scripts, so that installing it downloads nothing else and runs no code, and it SHALL NOT contain configuration, keys, tests, source maps of the repository, or anything outside the command, the page, its description and its readme.

#### Scenario: What is in it
- **WHEN** the package's contents are listed
- **THEN** they are the command file, the page files, the package description and a readme, and the description names no dependency and no install script

### Requirement: The version is the release's
The command's reported version SHALL be the same as the editor extension's version, and a build SHALL fail when the two differ.

#### Scenario: Versions differ
- **WHEN** the command's version and the extension's version are not equal
- **THEN** the check fails and names both

### Requirement: Supported Node versions are stated and tested
The package SHALL state the Node versions it supports, and the project SHALL run the installed package on each supported major version it claims on every change.

#### Scenario: An unsupported Node
- **WHEN** the package is installed with a Node older than the stated minimum
- **THEN** the package manager warns that the Node version is not supported

#### Scenario: Claimed versions
- **WHEN** a change is made
- **THEN** the installed package is run on Node 22 and Node 24 as part of the checks
