## ADDED Requirements

### Requirement: Recovered proposals are shown by the activation reveal
Interrupted-approval recovery SHALL complete its check before the chat is revealed on activation, so that a recovered proposal is part of the first state the chat page receives and has Reject focused. Recovery SHALL NOT reveal the chat on its own: the single reveal on every activation covers it, and a recovered proposal SHALL NOT cause a second reveal. A failed recovery check SHALL warn that no recovered tool was executed and SHALL NOT prevent the chat from being revealed.

#### Scenario: Recovered proposal at startup
- **GIVEN** a durably pending file proposal exists for the trusted workspace
- **WHEN** the extension activates
- **THEN** the chat is revealed once, shows the recovered proposal with Reject focused, and no tool runs and no model is contacted

#### Scenario: Nothing to recover
- **WHEN** the extension activates and no recoverable proposal exists
- **THEN** the chat is revealed once and shows no recovered approval

#### Scenario: Recovery check fails
- **WHEN** the recovery check fails during activation
- **THEN** the person is warned that no recovered tool was executed, and the chat is still revealed without a recovered proposal
