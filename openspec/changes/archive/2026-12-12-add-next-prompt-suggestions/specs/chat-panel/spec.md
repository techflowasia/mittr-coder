# Spec Delta

## Purpose

Adds the suggestion bar to the chat and a way to put text into the message box without sending it.

## ADDED Requirements

### Requirement: Show suggested prompts above the message box
The system SHALL show the suggestions, when there are any, as up to three buttons in a labelled group directly above the message box, each with the suggestion as its accessible name, with a button to dismiss them all. The bar SHALL be hidden while the message box has text, while a reply is running, while a request is waiting, and while History or Settings is shown. It SHALL work at sidebar width, wrap long text, and follow the editor theme.

#### Scenario: Shown after a reply
- **GIVEN** the host has suggestions and the message box is empty
- **WHEN** the conversation is shown
- **THEN** the buttons are shown above the message box

#### Scenario: Hidden while typing
- **GIVEN** the bar is shown
- **WHEN** the user types a character
- **THEN** the bar disappears

#### Scenario: Dismiss
- **WHEN** the user presses the dismiss button
- **THEN** the bar disappears and no message is sent

#### Scenario: Keyboard and screen reader
- **WHEN** the user moves through the buttons with the keyboard
- **THEN** each can be reached, pressed with Enter or Space, and is read by its text

#### Scenario: Narrow width
- **GIVEN** the chat is at sidebar width
- **WHEN** a suggestion is long
- **THEN** it wraps and does not push the message box off the screen

### Requirement: The message box can be filled from the host's suggestions without sending
The message box SHALL accept text inserted by pressing a suggestion: it SHALL replace its (empty) content with the text, keep the draft in step so the text survives hiding and showing the view, move the caret to the end and take the focus. Inserting SHALL NOT send, and SHALL NOT be possible while the box is off because the assistant is waiting.

#### Scenario: Draft kept
- **GIVEN** the user pressed a suggestion
- **WHEN** the chat view is hidden and shown again
- **THEN** the text is still in the message box

#### Scenario: Box is off
- **GIVEN** an approval is waiting and the box is off
- **WHEN** the conversation is shown
- **THEN** no suggestion is shown and nothing can be inserted
