# Spec Delta

## Purpose

Lets the user, in their own settings, approve in advance the kinds of change they trust, while keeping those approvals out of reach of the workspace, the assistant, and anything it reads. This delta adds the Settings page as a second way for the user to change them.

## ADDED Requirements

### Requirement: The Settings page may change them, with the host's confirmation
The system SHALL allow the three auto-approve settings to be changed from the Settings page under the rules of `settings-page`: written only to the user's own level, never while a reply is running, and, when a change widens what is approved, only after the host's own confirmation. Every other requirement of this specification SHALL apply unchanged to a value set from the page. No tool, file or tool result SHALL be able to use the page.

#### Scenario: Turn on from the page
- **GIVEN** automatic approval of edits is off
- **WHEN** the user turns it on from the page and confirms the dialog
- **THEN** the setting is on at the user level and the next edit is approved without a question

#### Scenario: Declined
- **WHEN** the user turns it on from the page and declines the dialog
- **THEN** the setting stays off and the next edit asks

#### Scenario: Not in the workspace
- **WHEN** a setting is changed from the page in a window that also has a workspace value
- **THEN** only the user's own value is written, and the workspace value still has no effect

#### Scenario: Untrusted workspace
- **GIVEN** the workspace is not trusted and the user turned a setting on from the page
- **WHEN** the assistant edits a file
- **THEN** the user is asked, and the page says that nothing is approved in advance until the workspace is trusted

#### Scenario: The bar follows the page
- **WHEN** a switch is turned on from the page
- **THEN** the auto-approve bar appears, and its Pause works as before
