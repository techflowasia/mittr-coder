## MODIFIED Requirements

### Requirement: What needs an editor is not offered
The page SHALL NOT show the controls for attaching the active file or selection, because the browser has no editor, and SHALL offer the `@` file picker and the chips of the files the user chose, as the editor's tab does. The setup notice SHALL use words instead of editor buttons: what is missing (the provider's key, a model, a base URL) and that it is set where `mittr serve` runs, followed by restarting it.

#### Scenario: Missing key
- **WHEN** the provider has no key
- **THEN** the notice names the provider, says to set its key in the environment of the `mittr serve` process and restart it, and has no button that does nothing

#### Scenario: The picker
- **WHEN** the user types `@` and part of a name in the message box
- **THEN** the picker lists matching files from the server's folder, and a chosen file appears as a chip and goes with the next message
