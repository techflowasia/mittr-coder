## ADDED Requirements

### Requirement: Open chat on every activation
The system SHALL reveal and focus the existing chat on every activation, including application startup and Reload, without requiring Open Chat. A marker from an earlier version that records the chat as already introduced SHALL NOT suppress the reveal. The reveal SHALL keep the view at its editor-managed location, keep a single chat and leave unrelated layout alone. A failed reveal SHALL be reported to the person and SHALL NOT be retried until the next activation.

#### Scenario: New profile starts
- **WHEN** the extension activates in a new profile
- **THEN** the existing chat is revealed at its editor-managed location without Open Chat being run

#### Scenario: Application restart or Reload
- **GIVEN** the chat was revealed on an earlier activation, with or without a legacy marker
- **WHEN** the extension activates after an application restart or Reload
- **THEN** the chat is revealed again at its existing location without clearing the conversation or changing how history is initialized

#### Scenario: Chat was hidden or moved
- **GIVEN** the person hid the chat or moved it to the Secondary Side Bar
- **WHEN** the extension activates again
- **THEN** the same view is revealed where the editor keeps it, with no relocation and no second chat

#### Scenario: Reveal fails
- **WHEN** revealing the chat fails during activation
- **THEN** the person is told how to open it manually, activation still completes, and no automatic retry runs until the next activation

### Requirement: Opening chat does not initiate authenticated actions
Revealing the chat, by its open command or on activation, SHALL NOT start a browser sign-in, send a model message or run a tool. Existing account-status and model-catalog initialization, approval rules and secret-storage boundaries SHALL be unchanged.

#### Scenario: Reveal without a model request
- **WHEN** the chat is revealed by the open command or on any activation
- **THEN** no model message, tool execution or browser sign-in starts merely because the view appeared

#### Scenario: Reveal while work is running
- **GIVEN** a reply or tool is running, or an approval is pending
- **WHEN** the chat is revealed
- **THEN** the reveal does not cancel, restart or duplicate that work and does not answer the request

### Requirement: Revealing chat restores the safe approval focus
When the editor reveals a chat page that is already loaded and an approval is pending, the page SHALL put keyboard focus on Reject. This focus restoration SHALL be a UI-only effect: it SHALL NOT change the conversation, answer the request, or run any action. A page that loads after the reveal SHALL focus the pending approval when its first state arrives.

#### Scenario: Open Chat while an approval is pending
- **GIVEN** the chat page is loaded and an approval is waiting
- **WHEN** the chat is revealed again, by the open command or by an activation
- **THEN** Reject has keyboard focus and the approval is still pending

#### Scenario: Reveal with nothing pending
- **GIVEN** the chat page is loaded and no approval or question is waiting
- **WHEN** the chat is revealed
- **THEN** no approval-related focus change occurs and the conversation is unchanged

#### Scenario: Page loads after the reveal
- **GIVEN** an approval is pending and the chat page has not loaded yet
- **WHEN** the page loads and receives its first state
- **THEN** Reject receives keyboard focus

### Requirement: Composer focus preserves approval decisions
The composer SHALL receive keyboard focus when it mounts enabled. It SHALL NOT take focus merely because an approval or question appears, is answered or ends. While an approval or question is pending the composer SHALL stay disabled.

#### Scenario: Enabled composer mounts
- **WHEN** the composer mounts enabled with nothing pending
- **THEN** it has keyboard focus

#### Scenario: Approval appears
- **WHEN** an approval card appears
- **THEN** Reject has keyboard focus and the disabled composer does not take it

#### Scenario: Approval ends
- **WHEN** a pending approval is answered or ends
- **THEN** the composer becomes enabled under the existing rules without taking keyboard focus solely because the approval state changed
