## ADDED Requirements

### Requirement: Readable conversational layout
The system SHALL present the conversation in a calm, readable hierarchy with a centered content measure within the available chat width. User and assistant turns SHALL be visually distinguishable through spacing, alignment, or restrained theme-aware surfaces without relying on color alone. Long replies, code, tool activity, and approval content SHALL remain readable and usable at sidebar widths.

#### Scenario: Readable conversation at user-selected chat width
- **WHEN** the user resizes the chat to an available width
- **THEN** message content and controls adapt to that width without page-level horizontal scrolling

#### Scenario: Distinguish conversation roles
- **WHEN** user and assistant turns are shown
- **THEN** their hierarchy is clear from labels, spacing, or layout and remains clear in high-contrast themes

#### Scenario: Long code and content
- **WHEN** a reply contains long prose, paths, or fenced code
- **THEN** prose and paths wrap appropriately, code remains in its own scrollable block, and copy controls remain usable

### Requirement: Persistent, accessible composer
The system SHALL present the message composer as a persistent writing area at the bottom of the chat, visually distinct from the transcript and following the active editor theme. Existing send, stop, draft, attachment, mention, skill, and keyboard behavior SHALL be preserved. Controls SHALL be reachable by keyboard and usable at sidebar widths.

#### Scenario: Composer remains available
- **WHEN** the conversation is scrolled
- **THEN** the composer remains available at the bottom of the chat without obscuring the transcript

#### Scenario: Composer at user-selected chat width
- **WHEN** the user resizes the chat to an available width
- **THEN** the composer and its controls adapt without page-level horizontal scrolling and remain keyboard-operable

#### Scenario: Existing message behavior is preserved
- **WHEN** the user sends, stops, resumes a draft, or uses an attachment/mention/skill control
- **THEN** existing chat semantics and keyboard behavior are unchanged

### Requirement: Composer gradient outline
The composer SHALL use a thin rounded outline around the entire box with a left-to-right gradient transitioning from blue on the left to orange on the right. Gradient colors SHALL be derived from theme-aware CSS tokens with contrast-safe fallbacks. When the composer receives focus, its outline SHALL become 1px thicker than its normal thickness while retaining the active VS Code focus indicator independently of the gradient.

#### Scenario: Composer outline and focus
- **WHEN** the composer is displayed and then receives focus
- **THEN** its thin rounded outline transitions from blue on the left to orange on the right, and becomes 1px thicker than its normal thickness on focus

### Requirement: Composer controls
The primary Send action SHALL be positioned on the right. Provider and model controls SHALL be grouped in the bottom control row. For catalog-backed Mittr models, details supplied by the catalog SHALL be shown; otherwise, the detail SHALL be omitted without placeholder copy.

#### Scenario: Composer control placement
- **WHEN** the composer is displayed
- **THEN** Send is aligned on the right and the grouped provider and model controls are in the bottom row

#### Scenario: Optional Mittr model details
- **WHEN** the signed-in Mittr account provides model options with catalog details
- **THEN** those details are shown in the model options, and no placeholder detail is shown when the catalog provides none

#### Scenario: Provider and catalog model selection popups
- **WHEN** the user opens the Provider selector or a Model selector backed by catalog options in the composer
- **THEN** its custom popup opens above the composer, matches the composer width, and presents options consistently with the Mode selector

#### Scenario: Popup dismissal and keyboard selection
- **WHEN** a Mode, Provider, or catalog-backed Model popup is open
- **THEN** clicking outside closes it; the user can open the selector, navigate options with the arrow keys, choose with Enter or Space, or dismiss with Escape, as well as select an option with the mouse

### Requirement: Concise mode selection and action help
The mode selector SHALL preserve all existing modes, including `Code`, `Architect`, and `Debug`, and show only concise mode labels without explanatory copy beside the choices. Controls SHALL retain accessible names.

#### Scenario: Concise mode selector
- **WHEN** the mode selector is shown
- **THEN** the existing choices include `Code`, `Architect`, and `Debug`, displayed without inline explanations

### Requirement: Action help uses tooltips
Action-button explanations SHALL be available in tooltips after a 4-second pointer-hover delay and immediately when reached by keyboard focus, not as persistent inline text. Controls SHALL retain accessible names.

#### Scenario: Action help uses tooltips
- **WHEN** the pointer hovers over an action button for 4 seconds or keyboard focus reaches it
- **THEN** explanatory help is available in a tooltip without redundant persistent inline text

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
