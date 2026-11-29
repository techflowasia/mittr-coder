# Spec Delta

## ADDED Requirements

### Requirement: Reflect the latest Mittr session in an open chat
An open VS Code chat SHALL update its visible Mittr account status and account-specific model state when the stored Mittr session changes, without requiring the chat view to reload.

#### Scenario: Signed-out state is reflected
- **GIVEN** the chat is open with a signed-in Mittr account and its catalog is displayed
- **WHEN** that session is removed in another editor window
- **THEN** the chat shows the signed-out status and removes the account name, catalog models, and selected Mittr model

#### Scenario: Signed-in state and catalog are reflected
- **GIVEN** the chat is open with no signed-in Mittr account
- **WHEN** another editor window completes sign-in and the model catalog loads successfully
- **THEN** the chat shows the signed-in status and display name, and displays the latest catalog without requiring a reload

#### Scenario: A valid explicit model selection is preserved
- **GIVEN** the chat is open, the user has explicitly selected a Mittr model, and the same alias is available in the refreshed account catalog
- **WHEN** the stored session changes and the catalog refresh succeeds
- **THEN** the explicit model remains selected

#### Scenario: No model selection exists after session refresh
- **GIVEN** the chat is open with Mittr signed in and no model selected
- **WHEN** the session change is observed and the catalog refresh succeeds with at least one model
- **THEN** the first available catalog model is selected

#### Scenario: Catalog refresh fails
- **GIVEN** the chat is open and the stored session changes to a signed-in session
- **WHEN** refreshing the model catalog fails
- **THEN** the chat reflects the latest signed-in status without displaying token material, and does not choose a model based on an unsuccessful catalog load
