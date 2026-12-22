# Spec Delta

## ADDED Requirements

### Requirement: The browser setup text states the sandbox limit
The browser setup text for contributors SHALL state that the browser suites run Chromium with Playwright's default of no sandbox, and that a launch with the sandbox enabled was observed to fail on Ubuntu 24.04 under its default AppArmor settings. It SHALL say that setting belongs to the machine's owner, and SHALL NOT tell contributors to relax it.

#### Scenario: A reader sees "No usable sandbox"
- **WHEN** a contributor on Ubuntu 24.04 reads the browser setup text after a launch with the sandbox enabled fails with "No usable sandbox"
- **THEN** the text tells them this comes from the machine's AppArmor setting, which its owner controls, and not from a defect in the browser suites

#### Scenario: The text claims only what was observed
- **WHEN** a reader looks for the distributions and settings the text covers
- **THEN** it names only Ubuntu 24.04 with default AppArmor as observed, and does not say any other distribution or kernel was tested

#### Scenario: No instruction weakens the machine
- **WHEN** the browser setup text is searched for commands that change kernel or AppArmor settings
- **THEN** it contains none and does not advise contributors to turn the restriction off
