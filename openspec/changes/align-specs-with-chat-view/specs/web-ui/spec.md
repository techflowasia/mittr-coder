# Spec Delta

## MODIFIED Requirements

### Requirement: The conversation is the same as in the editor
The page SHALL show the same chat as the editor's chat, from the same messages: it shows what the server sends, in order, and sends what the user does (messages, approvals, answers, stop, mode, history and the rest) through the message call.

#### Scenario: A reply
- **WHEN** the user sends a message
- **THEN** the reply is shown as it streams, and an edit waits for the user's approval in the page before it is made

### Requirement: What needs an editor is not offered
The page SHALL NOT show the controls for attaching the active file or selection, because the browser has no editor, and SHALL offer the `@` file picker and the chips of the files the user chose, as the editor's chat does. The setup notice SHALL use words instead of editor buttons: what is missing (the provider's key, a model, a base URL) and that it is set where `mittr serve` runs, followed by restarting it.

#### Scenario: Missing key
- **WHEN** the provider has no key
- **THEN** the notice names the provider, says to set its key in the environment of the `mittr serve` process and restart it, and has no button that does nothing

#### Scenario: The picker
- **WHEN** the user types `@` and part of a name in the message box
- **THEN** the picker lists matching files from the server's folder, and a chosen file appears as a chip and goes with the next message
