# chat-panel Specification

## Purpose

Defines the Mittr Code editor tab where the user chats with the agent: opening it, showing and controlling a streaming conversation, choosing the provider and model, and the security rules the webview runs under.

## Requirements

### Requirement: Open the Mittr Code tab
The system SHALL provide a command and an editor-title button that open a tab named "Mittr Code" in the editor area. Opening it while it already exists SHALL reveal the existing tab instead of creating another.

#### Scenario: Open from the command palette
- **WHEN** the user runs the "Mittr Code: Open Chat" command
- **THEN** a "Mittr Code" tab opens in the editor area showing an empty chat with a message box

#### Scenario: Already open
- **GIVEN** the tab is open but in the background
- **WHEN** the user runs the open command again
- **THEN** the existing tab is brought to the front and no second tab is created

### Requirement: Show the conversation as it streams
The system SHALL render the user's messages and the assistant's reply in order, updating the reply as text arrives, and SHALL render the reply as markdown with fenced code shown as code blocks with a copy button.

#### Scenario: Streaming reply
- **WHEN** the user sends "Hi" and the assistant streams "Hel" then "lo"
- **THEN** the user message "Hi" appears, then an assistant message that shows "Hel" and then "Hello" without waiting for the end

#### Scenario: Code block
- **WHEN** the reply contains a fenced code block
- **THEN** it is shown as a code block with a button that copies its text to the clipboard

#### Scenario: Reply markup is not executed
- **WHEN** the reply contains raw HTML such as a script tag or an inline event handler
- **THEN** it is shown as text or dropped and nothing in it runs

### Requirement: Send and stop
The system SHALL let the user send the text in the message box with Enter (Shift+Enter inserts a newline), SHALL ignore empty messages, and SHALL show a Stop button instead of Send while a reply is running. Stop SHALL cancel the running reply and keep the text received so far.

#### Scenario: Send with Enter
- **WHEN** the user types "Hi" and presses Enter
- **THEN** the message is sent and the message box is cleared

#### Scenario: Empty message
- **WHEN** the message box is empty or only whitespace and the user presses Enter
- **THEN** nothing is sent

#### Scenario: Stop a reply
- **GIVEN** a reply that has streamed "Hel"
- **WHEN** the user presses Stop
- **THEN** the reply ends with "Hel" kept in the conversation and the message box is ready for the next message

#### Scenario: No overlapping sends
- **GIVEN** a reply is running
- **WHEN** the user presses Enter in the message box
- **THEN** no new message is sent

### Requirement: Show failures
The system SHALL show a provider or configuration failure in the conversation as a readable error message, and SHALL leave the tab usable for the next message.

#### Scenario: Provider error
- **WHEN** the provider fails with an authentication error
- **THEN** an error message with the failure text appears in the conversation and the user can send again

### Requirement: New chat
The system SHALL provide a New chat button that clears the conversation and its attached context. If a reply is running it SHALL be cancelled first.

#### Scenario: Start over
- **GIVEN** a conversation with two turns
- **WHEN** the user presses New chat
- **THEN** the conversation view is empty and the next message starts with no history

### Requirement: Conversation survives hiding the tab
The system SHALL keep the conversation, a running reply, and the unsent draft when the tab is hidden and shown again, and SHALL end the conversation and any running reply when the tab is closed.

#### Scenario: Switch tabs mid-reply
- **GIVEN** a reply is streaming
- **WHEN** the user switches to another editor tab and comes back
- **THEN** the full conversation is shown, including the text that arrived while hidden, and the reply keeps streaming if not finished

#### Scenario: Close the tab
- **GIVEN** a reply is streaming
- **WHEN** the user closes the tab
- **THEN** the reply is cancelled and the next open starts an empty chat

### Requirement: Choose provider and model
The system SHALL show the current provider and model in the tab and let the user change them from the tab. The choice SHALL apply to the next message and SHALL keep the conversation so far. Provider options are the supported providers; the model is entered as text with the previously used values offered as suggestions.

#### Scenario: Switch model between turns
- **GIVEN** a completed turn with model "m1"
- **WHEN** the user selects model "m2" and sends a message
- **THEN** the request uses "m2" and carries the earlier messages

#### Scenario: Defaults from settings
- **GIVEN** settings define provider and model
- **WHEN** the tab opens
- **THEN** it shows those values

#### Scenario: Cannot change during a reply
- **GIVEN** a reply is running
- **WHEN** the user looks at the provider and model controls
- **THEN** they are disabled until the reply ends

### Requirement: Setup guidance
The system SHALL, when the selected provider cannot be used because the API key is missing, the model is empty, or a required base URL is missing, show what is missing in the tab with an action to fix it, and SHALL NOT send the message.

#### Scenario: Missing key
- **GIVEN** the Anthropic provider is selected and no key is stored
- **WHEN** the user sends a message
- **THEN** the tab shows that an API key is needed with a button that starts the set-key flow, and no request goes to the provider

#### Scenario: Missing base URL
- **GIVEN** the OpenAI-compatible provider is selected and no base URL is configured anywhere
- **WHEN** the user sends a message
- **THEN** the tab says the base URL is missing and names the setting to fill in

### Requirement: Webview isolation
The system SHALL load only the extension's own bundled scripts and styles in the tab, with no remote scripts, no inline scripts, and file access limited to the bundled UI. The host SHALL ignore any message from the tab that does not match the defined message shapes.

#### Scenario: Remote content blocked
- **WHEN** the page tries to load a script or style from a remote address
- **THEN** the load is blocked

#### Scenario: Malformed message ignored
- **WHEN** the tab posts a message with an unknown type or wrong field types
- **THEN** the host ignores it, runs nothing, and the conversation is unaffected

### Requirement: Follow the editor theme
The system SHALL use the editor's current theme colors and fonts and update when the theme changes.

#### Scenario: Theme change
- **WHEN** the user switches between a light and a dark theme
- **THEN** the tab colors change to match without reloading the conversation

### Requirement: Show tool activity
The system SHALL show each tool the assistant uses as a read-only card in the conversation, in the order it happened between the assistant's messages. A card SHALL show a short summary of what the tool does (for example which file is read or what text is searched) and its state: running, done, failed, refused, or cancelled. A failed or refused card SHALL show the reason. The card SHALL NOT show the content a tool returned.

#### Scenario: Tool in progress then done
- **WHEN** the assistant starts reading "src/app.ts" and the read finishes
- **THEN** a card showing "Read src/app.ts" appears as running and then changes to done, between the assistant's messages

#### Scenario: Failed tool
- **WHEN** a tool call fails because the file does not exist
- **THEN** its card shows the failed state with the reason

#### Scenario: Refused secret file
- **WHEN** the assistant asks to read ".env" and the system refuses
- **THEN** its card shows the refused state and says the file is excluded because it may contain secrets

#### Scenario: Cancelled tool
- **GIVEN** a tool is running
- **WHEN** the user presses Stop
- **THEN** its card shows the cancelled state

#### Scenario: Content is not shown
- **WHEN** a read tool returns the text of a file
- **THEN** the card shows no file text

### Requirement: Tool cards survive hiding the tab
The system SHALL keep tool cards and their states when the tab is hidden and shown again, the same as the rest of the conversation, and SHALL clear them with New chat.

#### Scenario: Switch tabs during tool use
- **GIVEN** a turn is using tools
- **WHEN** the user switches to another editor tab and comes back
- **THEN** all cards are shown with their current states and the turn keeps going if not finished

#### Scenario: New chat clears cards
- **GIVEN** a conversation with tool cards
- **WHEN** the user presses New chat
- **THEN** the cards are gone along with the rest of the conversation

### Requirement: Tell the user when a turn ends early
The system SHALL show a neutral notice in the conversation, not an error, when a turn stops because the step limit was reached, saying that the limit was reached and that the user can send a message to continue. A turn the user stopped SHALL end without an error message.

#### Scenario: Step limit notice
- **WHEN** a turn ends because the step limit was reached
- **THEN** a notice appears saying the step limit was reached and that sending a message continues, styled differently from an error

#### Scenario: Stopped by the user
- **WHEN** the user presses Stop during a turn that uses tools
- **THEN** the turn ends with no error message and the message box is ready for the next message
