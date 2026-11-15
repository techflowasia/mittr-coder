# Spec Delta

## MODIFIED Requirements

### Requirement: Show tool activity
The system SHALL show each tool the assistant uses as a read-only card in the conversation, in the order it happened between the assistant's messages. A card SHALL show a short summary of what the tool does (for example which file is read or what text is searched) and its state: running, waiting for the user, done, failed, refused, declined, or cancelled. A failed, refused, or declined card SHALL show the reason. The card SHALL NOT show the content a tool returned.

#### Scenario: Tool in progress then done
- **WHEN** the assistant starts reading "src/app.ts" and the read finishes
- **THEN** a card showing "Read src/app.ts" appears as running and then changes to done, between the assistant's messages

#### Scenario: Failed tool
- **WHEN** a tool call fails because the file does not exist
- **THEN** its card shows the failed state with the reason

#### Scenario: Waiting for the user
- **WHEN** the assistant asks to read ".env" and the user has not answered yet
- **THEN** its card shows the waiting state

#### Scenario: Declined by the user
- **WHEN** the user rejects a request to read ".env"
- **THEN** its card shows the declined state and says the user did not allow it

#### Scenario: Refused secret file
- **GIVEN** a host that cannot ask the user
- **WHEN** the assistant asks to read ".env"
- **THEN** its card shows the refused state and says the file is excluded because it may contain secrets

#### Scenario: Cancelled tool
- **GIVEN** a tool is running
- **WHEN** the user presses Stop
- **THEN** its card shows the cancelled state

#### Scenario: Content is not shown
- **WHEN** a read tool returns the text of a file
- **THEN** the card shows no file text

## ADDED Requirements

### Requirement: Ask the user in the conversation
The system SHALL show a pending approval or question as a card at the end of the conversation. An approval card SHALL show what is being approved and offer Approve and Reject, with Reject listed first and holding the keyboard focus when the card appears. A question card SHALL show the question, any suggested answers as buttons, a box for an answer of the user's own, a way to send it, a way to decline to answer, and a note that the answer is sent to the model.

#### Scenario: Approval card focus
- **WHEN** an approval card appears
- **THEN** the Reject button has the keyboard focus, so pressing Enter or Space rejects

#### Scenario: Approval details
- **WHEN** an approval card for reading ".env" appears
- **THEN** it shows the path, the provider and host the text would go to, and the Approve and Reject buttons

#### Scenario: Question card
- **WHEN** the assistant asks "Which environment?" with the suggestions "staging" and "production"
- **THEN** a card shows the question, two suggestion buttons, an answer box, a send button, a decline button, and the note that the answer is sent to the model

#### Scenario: Pick a suggestion
- **WHEN** the user presses the "staging" suggestion
- **THEN** that answer is sent at once and the card closes

#### Scenario: Card closes after an answer
- **WHEN** the user answers or rejects
- **THEN** the card disappears and the turn continues

### Requirement: The message box is off while the assistant waits
The system SHALL disable the message box while an approval or question is pending, so that a message cannot be sent and a stray Enter cannot answer it, and SHALL enable it again when the request is answered or ends.

#### Scenario: Box disabled during a request
- **GIVEN** an approval card is showing
- **WHEN** the user tries to type or press Enter in the message box
- **THEN** nothing is sent and the request stays pending

#### Scenario: Box enabled afterwards
- **GIVEN** the user answered the request and the turn finished
- **WHEN** the card is gone
- **THEN** the message box is enabled and ready for the next message

### Requirement: A waiting request survives hiding the tab
The system SHALL keep a pending approval or question, with its details, when the tab is hidden and shown again, and SHALL show it exactly as before.

#### Scenario: Switch tabs while waiting
- **GIVEN** a request is pending
- **WHEN** the user switches to another editor tab and comes back
- **THEN** the same card is shown and can still be answered

### Requirement: Alert the user when the assistant is waiting
The system SHALL, when a request is pending and the tab is not in front, show a count in the tab title and a notification that does not block the editor and offers to bring the tab to the front. The title count SHALL go away when the request ends.

#### Scenario: Waiting in the background
- **GIVEN** a request is pending and another editor tab is in front
- **THEN** the tab title shows that one request is waiting and a notification offers to show it

#### Scenario: Go to the request
- **WHEN** the user chooses to show it
- **THEN** the tab comes to the front with the card visible

#### Scenario: Tab already in front
- **GIVEN** the tab is in front when a request appears
- **THEN** no notification is shown

#### Scenario: Request ends
- **WHEN** the request is answered or ends
- **THEN** the count disappears from the tab title
