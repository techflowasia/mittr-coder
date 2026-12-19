## ADDED Requirements

### Requirement: The host can fill an empty message box without sending
The chat SHALL accept a fill request from the host, used only by editor quick actions. It SHALL apply it only when the message box is empty and enabled, and SHALL report back whether it applied it. When applied, the chat SHALL put the text in the box, keep the draft in step, move the caret to the end and take the focus. A fill SHALL never send.

#### Scenario: Applied
- **GIVEN** the message box is empty and enabled
- **WHEN** the host asks to fill it with "Explain what the selected code does, step by step."
- **THEN** the box shows that text with the caret at the end and the focus in it, the host is told it was applied, and nothing is sent

#### Scenario: Refused when the box has text
- **GIVEN** the message box holds "my question"
- **WHEN** the host asks to fill it
- **THEN** the box still holds "my question" and the host is told the fill was not applied

#### Scenario: Refused when the box is off
- **GIVEN** an approval is waiting and the message box is off
- **WHEN** the host asks to fill it
- **THEN** nothing changes, the approval keeps its focus, and the host is told the fill was not applied

#### Scenario: Draft kept
- **GIVEN** a fill was applied
- **WHEN** the chat view is hidden and shown again
- **THEN** the text is still in the message box

#### Scenario: Other hosts
- **GIVEN** the chat runs in the terminal host or the browser page
- **WHEN** the chat is used
- **THEN** no fill request is ever sent, and the chat behaves as before

### Requirement: A fill request is applied at most once
A fill request that is repeated, or that arrives after a newer one, SHALL be applied at most once and SHALL NOT replace the newer one. A request made before the chat page has loaded SHALL be applied once the page loads, and only the newest such request SHALL be kept.

#### Scenario: Repeated request
- **GIVEN** a fill request was applied
- **WHEN** the same request arrives again
- **THEN** the message box is unchanged

#### Scenario: Older request after a newer one
- **GIVEN** fill request 2 was handled
- **WHEN** fill request 1 arrives
- **THEN** it is ignored

#### Scenario: Before the page loads
- **GIVEN** the chat page has not loaded
- **WHEN** two quick actions run one after the other
- **THEN** after the page loads, only the second action's prompt is in the message box
