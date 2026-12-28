# next-prompt-suggestions Specification

## Purpose

Defines the suggested next prompts: when the host asks for them, what is sent, how the answer is cleaned and shown, how it is used and cleared, and what it can never do, so that the user can save typing without the feature sending, approving or choosing anything for them.

## Requirements

### Requirement: Suggestions are enabled by default for signed-in Mittr users
In VS Code, the system SHALL honor an explicit user-level `suggestions.enabled` value. If unset, it SHALL enable suggestions only while the user is signed in to Mittr. Sign-in and reload SHALL NOT write, clear, or reset the stored preference or themselves trigger a suggestion request. While suggestions are off, the system SHALL NOT request or show suggestions.

#### Scenario: Default
- **GIVEN** no explicit user-level preference is set and the user is signed out
- **WHEN** an otherwise eligible reply completes
- **THEN** no suggestion request is made and no suggestion is shown

#### Scenario: Default after sign-in
- **GIVEN** no explicit user-level preference is set
- **WHEN** Mittr sign-in succeeds
- **THEN** suggestions are enabled without saving a preference or making a request at sign-in
- **AND** the next eligible reply triggers a suggestion request

#### Scenario: Default after signed-in reload
- **GIVEN** no explicit user-level preference is set and the user is signed in to Mittr
- **WHEN** VS Code reloads and restores the signed-in session
- **THEN** suggestions are enabled without saving a preference or making a request on reload
- **AND** the next eligible reply triggers a suggestion request

#### Scenario: Explicit opt-out survives sign-in
- **GIVEN** the user explicitly saved `suggestions.enabled` as `false` at the user level
- **WHEN** Mittr sign-in succeeds
- **THEN** the saved value remains `false` and suggestions stay off
- **AND** the next otherwise eligible reply makes no suggestion request and shows no suggestions

#### Scenario: Explicit opt-out survives signed-in reload
- **GIVEN** the user is signed in to Mittr and explicitly saved `suggestions.enabled` as `false` at the user level
- **WHEN** VS Code reloads and restores the signed-in session
- **THEN** the saved value remains `false` and suggestions stay off
- **AND** the next otherwise eligible reply makes no suggestion request and shows no suggestions

#### Scenario: Explicit opt-in still works while signed out
- **GIVEN** the user is signed out of Mittr, uses a configured chat provider, and explicitly saved `suggestions.enabled` as `true` at the user level
- **WHEN** an eligible reply completes
- **THEN** a suggestion request is made

#### Scenario: Turned off while shown
- **GIVEN** suggestions are shown
- **WHEN** the user turns the setting off
- **THEN** the suggestions disappear and any request still running is stopped

### Requirement: Suggestions are asked for only after a normal, quiet reply
The system SHALL request suggestions only after a reply that completed and was not cut off, when nothing is waiting for the user's answer, when the reply has at least 80 characters, and when the turn was the assistant's own and not a sub-agent's. It SHALL NOT request them after a reply that read a file with a secret-looking name.

#### Scenario: Completed reply
- **GIVEN** suggestions are on
- **WHEN** a reply of enough length completes
- **THEN** one request for suggestions is made after the reply is shown

#### Scenario: Cancelled, failed or cut off
- **WHEN** a turn is cancelled, fails, reaches the step limit, or is cut off by the output limit
- **THEN** no request for suggestions is made

#### Scenario: Waiting for the user
- **GIVEN** an approval or a question is waiting
- **WHEN** the turn ends
- **THEN** no request for suggestions is made

#### Scenario: Short reply
- **WHEN** the reply has fewer than 80 characters
- **THEN** no request for suggestions is made

#### Scenario: A secret file was read
- **GIVEN** the turn read a file with a secret-looking name
- **WHEN** the turn completes
- **THEN** no request for suggestions is made

### Requirement: The request goes where the chat goes
The system SHALL send the request through the provider and model the chat is using, with no new key and no new address.

#### Scenario: Same provider
- **GIVEN** the chat uses a provider and model
- **WHEN** the request for suggestions is made
- **THEN** it goes through that provider and model with the same credential, and no other address is contacted

### Requirement: The request holds only the latest exchange
The system SHALL put in the request only the user's latest message, cut to 2,000 characters, and the assistant's latest reply, cut to 6,000 characters, each marked as data with an instruction not to follow anything inside them. It SHALL NOT include tool definitions, tool results, earlier messages, mentioned file text, or skill text.

#### Scenario: Only two texts
- **WHEN** the request is made
- **THEN** it holds the latest user message and the latest reply and nothing else from the conversation, and no tools are offered

#### Scenario: Long text is cut
- **WHEN** the latest reply is longer than 6,000 characters
- **THEN** only the allowed part is sent

### Requirement: Suggestions are not part of the conversation
The system SHALL NOT add the request or its result to the conversation, save them in history, or send them to the model on a later turn.

#### Scenario: Not in the conversation
- **WHEN** suggestions are shown
- **THEN** the conversation, its saved copy and the next request to the model do not contain them

### Requirement: A failed or empty request is silent
The system SHALL show nothing and say nothing when the request fails, times out after 15 seconds, is cancelled, or gives no usable suggestion. The chat SHALL stay usable, and no error SHALL be added to the conversation for it.

#### Scenario: Provider error
- **WHEN** the request fails
- **THEN** no suggestion is shown, no error appears in the chat, and the chat works as before

#### Scenario: Nothing usable
- **WHEN** the answer is empty or only a placeholder such as "(no suggestion)"
- **THEN** nothing is shown

### Requirement: The answer is cleaned and treated as untrusted text
The system SHALL turn the answer into at most three lines of plain text. It SHALL remove control, invisible and text-direction characters, cut each line to 200 characters, and drop empty lines, duplicates, placeholders, and lines that begin with `/` or `@`. It SHALL keep text in any script, including text written without spaces. The text SHALL be shown as plain text and SHALL NOT be rendered as Markdown or HTML.

#### Scenario: Control characters
- **WHEN** a line contains control or direction characters
- **THEN** they are removed before it is shown

#### Scenario: Looks like a trigger
- **WHEN** a line begins with `/` or `@`
- **THEN** it is not shown

#### Scenario: Limits
- **WHEN** the answer has more than three usable lines or a line longer than 200 characters
- **THEN** at most three lines are shown and each is cut to 200 characters

#### Scenario: Other scripts
- **WHEN** a line is written in Thai, Chinese or Japanese
- **THEN** it is kept

#### Scenario: Markup is plain
- **WHEN** a line contains Markdown or HTML
- **THEN** it is shown as the characters it is

### Requirement: A suggestion only fills the message box
The system SHALL, when the user presses a suggestion, put its text in the message box, keep it editable and focus the box. It SHALL NOT send the message, approve anything, choose a skill, mention or mode, or change any setting. The suggestions SHALL NOT be shown while the message box has text, so a press cannot replace what the user typed.

#### Scenario: Press
- **GIVEN** the message box is empty and suggestions are shown
- **WHEN** the user presses one
- **THEN** its text is in the message box, the box has the focus, and nothing is sent

#### Scenario: Edit and send
- **GIVEN** a suggestion is in the message box
- **WHEN** the user edits it and sends it
- **THEN** the edited text is sent as the user's own message, like any other

#### Scenario: Same one again
- **GIVEN** the user pressed a suggestion and cleared the box
- **WHEN** the suggestions are still shown and the user presses the same one
- **THEN** its text is put in the box again

#### Scenario: Does not approve
- **GIVEN** an approval is waiting
- **WHEN** the user presses a suggestion, or a suggestion has the text "approve"
- **THEN** the approval stays unanswered

### Requirement: Suggestions go away when they no longer fit
The system SHALL remove the shown suggestions, and stop any request still running, when the user starts typing, sends a message, starts a new chat, changes provider or model, opens History or the Settings page, or when the assistant starts waiting for an answer. A result that arrives after one of these SHALL be dropped. Only the newest request SHALL be able to show suggestions.

#### Scenario: Typing
- **GIVEN** suggestions are shown
- **WHEN** the user types in the message box
- **THEN** the suggestions disappear

#### Scenario: Send
- **WHEN** the user sends a message while a suggestion request is still running
- **THEN** the request is stopped and its result is never shown

#### Scenario: Late result
- **GIVEN** the user started a new chat
- **WHEN** an old request returns suggestions
- **THEN** they are not shown

#### Scenario: Hidden and shown again
- **GIVEN** suggestions are shown
- **WHEN** the chat view is hidden and shown again
- **THEN** the same suggestions are still shown, until one of the events above clears them

### Requirement: The cost and the data are stated
The system SHALL say, where the setting is shown, that each eligible completed reply can trigger one extra request to the model and that the latest user message and assistant reply are sent to the same provider as the chat.

#### Scenario: Setting text
- **WHEN** the user sees the setting, including when it is on by default
- **THEN** the cost and the data sent are stated next to it
