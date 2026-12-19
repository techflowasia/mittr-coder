## MODIFIED Requirements

### Requirement: A quick action prepares a message and never sends it
Running a quick action SHALL capture the selection at that moment, open and focus the chat, attach the captured selection as a pinned selection chip, and put the action's prompt in the message box with the caret at its end. It SHALL NOT send a message, and nothing SHALL be sent to any provider until the user sends. The extension reveals the chat on every activation, so a quick action never runs while the chat has never been opened; the case that can happen is a chat page that has not finished loading.

#### Scenario: Explain
- **GIVEN** lines 10 to 20 of "src/app.ts" are selected
- **WHEN** the user runs "Explain Selection"
- **THEN** the chat is shown and focused, a pinned selection chip "src/app.ts" lines 10-20 is shown, the message box reads "Explain what the selected code does, step by step.", and no message is sent

#### Scenario: The user edits before sending
- **GIVEN** a quick action filled the message box
- **WHEN** the user changes the text and sends
- **THEN** the user's changed text is sent with the pinned selection as reference material

#### Scenario: Chat not opened yet
- **GIVEN** the chat view is revealed but its page has not finished loading
- **WHEN** the user runs a quick action
- **THEN** once the page has loaded, it shows the pinned chip and the prompt exactly once
