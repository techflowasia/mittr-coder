# Spec Delta

## MODIFIED Requirements

### Requirement: Action buttons expose their purpose on hover
Action buttons with a `title` SHALL expose that description in a theme-aware tooltip on pointer hover and keyboard focus, without persistent inline explanatory text. Accessible names SHALL remain available to assistive technology.

#### Scenario: Hover or focus an action button
- **WHEN** the user hovers over or focuses an action button with a `title`
- **THEN** a visible tooltip shows its purpose without requiring a hover delay

### Requirement: Cohesive theme-aware chat chrome
The system SHALL use a restrained visual hierarchy for the header, provider/model and mode controls, account/setup states, history actions, tool and approval cards, and composer. Surfaces, borders, typography, and focus indicators SHALL follow the active VS Code theme and SHALL remain legible in light, dark, and high-contrast themes. The interface SHALL use Mittr Code identity and SHALL NOT use Claude trademarks or assets.

#### Scenario: Theme change
- **WHEN** the editor theme changes
- **THEN** chat surfaces, text, borders, and focus indicators remain legible and update using editor theme tokens

#### Scenario: Secondary controls remain discoverable
- **WHEN** the user views the chat header and composer
- **THEN** History, New chat, provider/model, mode, account, and send/stop controls remain identifiable and operable

#### Scenario: High-contrast presentation
- **WHEN** the editor uses a high-contrast theme
- **THEN** controls, cards, focus indicators, and user/assistant turns remain distinguishable without depending only on subtle background-color differences

### Requirement: Action buttons include purposeful icons
Every action button SHALL include an icon that represents its purpose. Buttons that show text alongside the icon SHALL keep the text label. Icon-only buttons SHALL include a `title` attribute and an `aria-label` that describes the action.

#### Scenario: Icon + text buttons
- **WHEN** the user views the Send, Stop, Approve, Reject, Undo, Sign in, Sign out, Set API key, Open settings, and Resume/Ask me every time buttons
- **THEN** each button displays an icon followed by its text label

#### Scenario: Icon-only buttons
- **WHEN** the user views the History, New chat, Copy, Back, Delete, and chip toggle (+/×) buttons
- **THEN** each button displays only an icon, with a `title` attribute and an `aria-label` describing the action

#### Scenario: Icons follow the theme
- **WHEN** the editor theme changes
- **THEN** all icons use `currentColor` and adapt to the theme's icon color

#### Scenario: Narrow sidebar
- **WHEN** the chat is displayed at sidebar width (~320 px)
- **THEN** all action buttons remain fully clickable and visually distinct without text overflow
