# Settings page delta

## MODIFIED Requirements

### Requirement: Suggested prompts have a switch on the page
The Behavior group SHALL show a switch for `suggestions.enabled` that reflects the effective value, including the signed-in default when no explicit user preference is saved. The switch SHALL disclose that an eligible completed reply can trigger one extra request and that the latest user message and assistant reply are sent to the same provider as the chat. Changing the switch SHALL NOT require host confirmation.

#### Scenario: Turn on
- **GIVEN** the switch is off
- **WHEN** the user turns it on
- **THEN** the value is on and no dialog is shown

#### Scenario: Turn off
- **WHEN** the user turns it off
- **THEN** it is off at once, shown suggestions disappear, and no dialog is shown

#### Scenario: Show the signed-in default
- **GIVEN** no explicit user-level preference is set
- **WHEN** the user views the switch after Mittr sign-in or a reload that restores the signed-in session
- **THEN** the switch shows on

#### Scenario: Show the saved opt-out after sign-in
- **GIVEN** the user explicitly saved the switch as off
- **WHEN** the user views the switch after successfully signing in to Mittr
- **THEN** the switch still shows off and the saved value remains `false`

#### Scenario: Show the saved opt-out after reload
- **GIVEN** the user is signed in to Mittr and explicitly saved the switch as off
- **WHEN** the user views the switch after reloading VS Code and restoring the signed-in session
- **THEN** the switch still shows off and the saved value remains `false`

#### Scenario: Statement of cost
- **WHEN** the user looks at the switch, including when it is on by default
- **THEN** the line next to it names the extra request and what is sent

### Requirement: Only the user's own value counts for suggestions
The system SHALL write `suggestions.enabled` to the user's own level only. Only an explicit user-level value SHALL override the signed-in default. The system SHALL ignore workspace values regardless of sign-in state.

#### Scenario: Written at the user level
- **WHEN** the user changes the switch
- **THEN** only the user's own value is written

#### Scenario: Not from the workspace
- **GIVEN** a workspace file sets the key to on, the user is signed out, and no user-level preference is set
- **WHEN** an otherwise eligible reply completes
- **THEN** no request for suggestions is made and the switch stays off

#### Scenario: Workspace cannot override the signed-in default
- **GIVEN** a workspace file sets the key to off, the user is signed in, and no user-level preference is set
- **WHEN** an eligible reply completes
- **THEN** a request for suggestions is made and the switch stays on
