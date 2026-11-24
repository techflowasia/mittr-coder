## ADDED Requirements

### Requirement: Readable conversational layout
The system SHALL present the conversation in a calm, readable hierarchy with a centered content measure within the available chat width. User and assistant turns SHALL be visually distinguishable through spacing, alignment, or restrained theme-aware surfaces without relying on color alone. Long replies, code, tool activity, and approval content SHALL remain readable and usable at sidebar widths.

#### Scenario: Readable conversation at sidebar width
- **WHEN** the chat is shown in a sidebar of at least 320 pixels
- **THEN** message text is comfortably readable, controls remain reachable, and the page does not scroll horizontally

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

#### Scenario: Composer in a narrow sidebar
- **WHEN** the chat is shown at a width of 320 pixels
- **THEN** the composer and its controls fit without page-level horizontal scrolling and can be operated with a keyboard

### Requirement: Composer layout and accent
The composer SHALL use a polished rounded outline with blue and orange accents. The primary Send action SHALL be positioned on the right, and provider/model selection SHALL be placed in a bottom control row.

#### Scenario: Composer visual structure
- **WHEN** the composer is displayed
- **THEN** its rounded border visibly combines blue and orange accents, Send is aligned on the right, and provider/model selection is in the bottom row

### Requirement: Concise mode selection and action help
The mode selector SHALL preserve all existing modes, including `Code`, `Architect`, and `Debug`, and show only concise mode labels without explanatory copy beside the choices. Controls SHALL retain accessible names.

#### Scenario: Concise mode selector
- **WHEN** the mode selector is shown
- **THEN** the existing choices include `Code`, `Architect`, and `Debug`, displayed without inline explanations

### Requirement: Action help uses tooltips
Action-button explanations SHALL be available in tooltips on pointer hover and keyboard focus, not as persistent inline text. Controls SHALL retain accessible names.

#### Scenario: Action help uses tooltips
- **WHEN** the pointer hovers over an action button or keyboard focus reaches it
- **THEN** explanatory help is available in a tooltip without redundant persistent inline text

#### Scenario: Existing message behavior is preserved
- **WHEN** the user sends, stops, resumes a draft, or uses an attachment/mention/skill control
- **THEN** existing chat semantics and keyboard behavior are unchanged

### Requirement: Cohesive theme-aware chat chrome
The system SHALL use a restrained visual hierarchy for the header, provider/model and mode controls, account/setup states, history actions, tool and approval cards, and composer. Surfaces, borders, typography, and focus indicators SHALL follow the active VS Code theme and SHALL remain legible in light, dark, and high-contrast themes. The interface SHALL use Mittr Code identity and SHALL NOT use Claude trademarks or assets.

#### Scenario: Existing message behavior is preserved
- **WHEN** the user sends, stops, resumes a draft, or uses an attachment/mention/skill control
- **THEN** existing chat semantics and keyboard behavior are unchanged

#### Scenario: Theme change
- **WHEN** the editor theme changes
- **THEN** chat surfaces, text, borders, and focus indicators remain legible and update using editor theme tokens

#### Scenario: Secondary controls remain discoverable
- **WHEN** the user views the chat header and composer
- **THEN** History, New chat, provider/model, mode, account, and send/stop controls remain identifiable and operable

#### Scenario: High-contrast presentation
- **WHEN** the editor uses a high-contrast theme
- **THEN** controls, cards, focus indicators, and user/assistant turns remain distinguishable without depending only on subtle background-color differences
