# Spec Delta

## MODIFIED Requirements

### Requirement: Show suggested prompts above the message box
The system SHALL show the suggestions, when there are any, as up to three buttons in a labelled group directly above the message box, each with the suggestion as its accessible name, with a button to dismiss them all. The bar SHALL be hidden while the message box has text, while a reply is running, while a request is waiting, and while History or Settings is shown. It SHALL work at sidebar width, wrap long text, and follow the editor theme. The suggestion buttons SHALL have hover effects, proper spacing, and smooth animations that match the visual polish and interaction quality of the provider picker.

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

#### Scenario: Hover effect matches provider picker
- **GIVEN** the suggestion bar is shown
- **WHEN** the user hovers over a suggestion button
- **THEN** the button shows a hover effect with visual feedback matching the provider picker's hover quality

#### Scenario: Smooth animation on appearance
- **GIVEN** the message box is empty and suggestions are available
- **WHEN** the suggestion bar appears
- **THEN** it appears with a smooth fade-in or slide animation, not abruptly

#### Scenario: Smooth animation on dismissal
- **GIVEN** the suggestion bar is shown
- **WHEN** the user presses dismiss or starts typing
- **THEN** the bar disappears with a smooth fade-out or slide animation

#### Scenario: Proper spacing and layout
- **GIVEN** the suggestion bar is shown
- **WHEN** the user views the suggestions
- **THEN** the buttons have consistent spacing, padding, and visual hierarchy matching the provider picker's layout quality