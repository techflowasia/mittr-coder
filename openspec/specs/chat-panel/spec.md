# chat-panel Specification

## Purpose

Defines the Mittr Code chat, a sidebar view with its own Activity Bar icon, where the user chats with the agent: opening it, showing and controlling a streaming conversation, choosing the provider and model, and the security rules the webview runs under.

## Requirements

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
The composer SHALL use a thin rounded outline around the entire box with a left-to-right gradient transitioning from blue on the left to orange on the right. Gradient colors SHALL be derived from theme-aware CSS tokens with contrast-safe fallbacks. The outline SHALL retain the active VS Code focus indicator independently of the gradient.

#### Scenario: Composer outline and focus
- **WHEN** the composer is displayed and then receives focus
- **THEN** its thin rounded outline transitions from blue on the left to orange on the right, and the active VS Code focus indicator remains visible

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

### Requirement: Concise mode selection
The mode selector SHALL preserve all existing modes, including `Code`, `Architect`, and `Debug`, and show only concise mode labels without explanatory copy beside the choices. Controls SHALL retain accessible names.

#### Scenario: Concise mode selector
- **WHEN** the mode selector is shown
- **THEN** the existing choices include `Code`, `Architect`, and `Debug`, displayed without inline explanations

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

### Requirement: Action buttons expose their purpose on hover
Action buttons with a `title` SHALL expose that description in a theme-aware tooltip on pointer hover and keyboard focus, without persistent inline explanatory text. Accessible names SHALL remain available to assistive technology.

#### Scenario: Hover or focus an action button
- **WHEN** the user hovers over or focuses an action button with a `title`
- **THEN** a visible tooltip shows its purpose without requiring a hover delay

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

### Requirement: Open the Mittr Code chat view
The system SHALL show the chat in a view named "Chat" inside its own "Mittr Code" container in the Activity Bar, and SHALL provide a command that opens the Activity Bar container and puts the keyboard focus in the chat. There SHALL be only one chat: running the command while the chat is already shown only focuses it.

#### Scenario: Open from the command palette
- **WHEN** the user runs the "Mittr Code: Open Chat" command
- **THEN** the Chat view of the Mittr Code container opens in the sidebar showing the chat with a message box

#### Scenario: Open from the Activity Bar
- **WHEN** the user clicks the Mittr Code icon in the Activity Bar
- **THEN** the same chat view opens

#### Scenario: Already open
- **GIVEN** the chat view is open but another sidebar view is in front
- **WHEN** the user runs the open command again
- **THEN** the existing chat is brought to the front and no second chat is created

### Requirement: Show the conversation as it streams
The system SHALL render the user's messages and the assistant's reply in order, updating the reply as text arrives, and SHALL render the reply as markdown with fenced code shown as code blocks with a copy button.

#### Scenario: Streaming reply
- **WHEN** the user sends "Hi" and the assistant streams "Hel" then "lo"
- **THEN** the user message "Hi" appears, then an assistant message that shows "Hel" and then "Hello" without waiting for the end

#### Scenario: Code block
- **WHEN** the reply contains a fenced code block
- **THEN** it is shown as a code block with a button that copies its text to the clipboard

#### Scenario: Reply markup is not executed
- **WHEN** the reply contains raw HTML such as a script tag or an inline event handler
- **THEN** it is shown as text or dropped and nothing in it runs

### Requirement: Send and stop
The system SHALL let the user send the text in the message box with Enter (Shift+Enter inserts a newline), SHALL ignore empty messages, and SHALL show a Stop button instead of Send while a reply is running. Stop SHALL cancel the running reply and keep the text received so far.

#### Scenario: Send with Enter
- **WHEN** the user types "Hi" and presses Enter
- **THEN** the message is sent and the message box is cleared

#### Scenario: Empty message
- **WHEN** the message box is empty or only whitespace and the user presses Enter
- **THEN** nothing is sent

#### Scenario: Stop a reply
- **GIVEN** a reply that has streamed "Hel"
- **WHEN** the user presses Stop
- **THEN** the reply ends with "Hel" kept in the conversation and the message box is ready for the next message

#### Scenario: No overlapping sends
- **GIVEN** a reply is running
- **WHEN** the user presses Enter in the message box
- **THEN** no new message is sent

### Requirement: Show failures
The system SHALL show a provider or configuration failure in the conversation as a readable error message, and SHALL leave the chat usable for the next message.

#### Scenario: Provider error
- **WHEN** the provider fails with an authentication error
- **THEN** an error message with the failure text appears in the conversation and the user can send again

### Requirement: New chat
The system SHALL provide a New chat button that clears the conversation and its attached context. If a reply is running it SHALL be cancelled first, and the conversation it leaves SHALL be saved when history is on.

#### Scenario: Start over
- **GIVEN** a conversation with two turns
- **WHEN** the user presses New chat
- **THEN** the conversation view is empty and the next message starts with no history

#### Scenario: The old one is kept
- **GIVEN** history is on and a conversation with two turns
- **WHEN** the user presses New chat
- **THEN** the conversation it left is in the list of saved conversations

### Requirement: Conversation survives hiding the chat view
The system SHALL keep the conversation, a running reply, and the unsent draft when the chat view is hidden and shown again (another sidebar view in front, the sidebar collapsed, or the view moved), and SHALL end any running reply when the editor window is closed, after which the conversation is available only as a saved conversation.

#### Scenario: Switch views mid-reply
- **GIVEN** a reply is streaming
- **WHEN** the user switches to another sidebar view and comes back
- **THEN** the full conversation is shown, including the text that arrived while hidden, and the reply keeps streaming if not finished

#### Scenario: Close the window
- **GIVEN** a reply is streaming
- **WHEN** the editor window is closed
- **THEN** the reply is cancelled, and the next window shows the latest saved conversation when saved conversations are enabled and available, as described in "Restore the latest conversation after reload or sign-in", and starts an empty chat otherwise

### Requirement: Choose provider and model
The system SHALL show the current provider and model in the chat and let the user change them. Changes apply to the next message without clearing the conversation. Mittr models are chosen by catalog label; other models accept text with prior-value suggestions. In VS Code, `mittr` is the default only when no provider is explicitly configured.

#### Scenario: Switch model between turns
- **GIVEN** a completed turn with model "m1"
- **WHEN** the user selects model "m2" and sends a message
- **THEN** the request uses "m2" and carries the earlier messages

#### Scenario: Defaults from settings
- **GIVEN** settings explicitly define a non-Mittr provider and model
- **WHEN** the chat view opens
- **THEN** it shows those values

#### Scenario: Default provider in VS Code
- **GIVEN** no provider is explicitly configured
- **WHEN** the VS Code chat view opens
- **THEN** the provider is `mittr`

#### Scenario: Configured Mittr model is available
- **GIVEN** `mittr` is selected and the configured model matches an alias in the account catalog
- **WHEN** the catalog loads during initialization or after sign-in
- **THEN** the matching model remains selected

#### Scenario: Configured model belongs to another provider
- **GIVEN** `mittr` is selected and the configured model does not match an alias in the account catalog
- **WHEN** the catalog loads successfully during initialization or after sign-in
- **THEN** the first catalog model is selected

#### Scenario: No model is selected after view reload
- **GIVEN** `mittr` is selected and the chat view reloads with no model selected
- **WHEN** the account catalog loads successfully and contains at least one model
- **THEN** the first catalog model is selected and the user can send a prompt

#### Scenario: Catalog loading fails
- **GIVEN** a configured model has not yet been reconciled with the Mittr catalog
- **WHEN** loading the catalog fails
- **THEN** the model is not cleared solely because of the failure and no fallback is selected

#### Scenario: Empty catalog
- **GIVEN** `mittr` is selected and no model is selected
- **WHEN** the catalog loads successfully with no available models
- **THEN** the model remains unselected and existing setup guidance is shown

#### Scenario: Model list is empty after sign-out
- **GIVEN** the user signs out while `mittr` is selected
- **WHEN** the model selector is displayed
- **THEN** it contains no catalog model options

#### Scenario: Default model is restored after signing in again
- **GIVEN** the user signed out with `mittr` selected and no model selected
- **WHEN** the user signs in again and the catalog loads successfully with available models
- **THEN** the first catalog model is selected

#### Scenario: Configured model belongs to another provider
- **GIVEN** `mittr` is selected and the configured model does not match an alias in the account catalog
- **WHEN** the catalog loads successfully during initialization or after sign-in
- **THEN** the first catalog model is selected

#### Scenario: No model is selected after view reload
- **GIVEN** `mittr` is selected and the chat view reloads with no model selected
- **WHEN** the account catalog loads successfully and contains at least one model
- **THEN** the first catalog model is selected and the user can send a prompt

#### Scenario: Catalog loading fails
- **GIVEN** a configured model has not yet been reconciled with the Mittr catalog
- **WHEN** loading the catalog fails
- **THEN** the model is not cleared solely because of the failure and no fallback is selected

#### Scenario: Empty catalog
- **GIVEN** `mittr` is selected and no model is selected
- **WHEN** the catalog loads successfully with no available models
- **THEN** the model remains unselected and existing setup guidance is shown

#### Scenario: Model list is empty after sign-out
- **GIVEN** the user signs out while `mittr` is selected
- **WHEN** the model selector is displayed
- **THEN** it contains no catalog model options

#### Scenario: Default model is restored after signing in again
- **GIVEN** the user signed out with `mittr` selected and no model selected
- **WHEN** the user signs in again and the catalog loads successfully with available models
- **THEN** the first catalog model is selected

#### Scenario: Explicitly selected model is withdrawn
- **GIVEN** the user explicitly selected a Mittr model in the current session
- **WHEN** that model is no longer in the catalog
- **THEN** the selection remains visible as unavailable rather than being silently replaced

#### Scenario: Cannot change during a reply
- **GIVEN** a reply is running
- **WHEN** the user looks at the provider and model controls
- **THEN** they are disabled until the reply ends

#### Scenario: Catalog models for mittr
- **GIVEN** the `mittr` provider is selected and the catalog lists "MITTR Fast"
- **WHEN** the user opens the model control
- **THEN** it lists "MITTR Fast" by label, and choosing it sends the catalog's alias as the model

#### Scenario: Text box for other providers
- **GIVEN** the OpenAI-compatible provider is selected
- **WHEN** the user views the model control
- **THEN** the model is a text box with the previously used values as suggestions

### Requirement: Setup guidance
The system SHALL, when the selected provider cannot be used because the API key is missing, the model is empty, or a required base URL is missing, show what is missing in the chat with an action to fix it, and SHALL NOT send the message. When the selected provider is `mittr`, the editor offers sign-in, and the person is not signed in, the system SHALL show only a Login button in place of the chat interface, and SHALL NOT send any message.

#### Scenario: Missing key
- **GIVEN** the Anthropic provider is selected and no key is stored
- **WHEN** the user sends a message
- **THEN** the chat shows that an API key is needed with a button that starts the set-key flow, and no request goes to the provider

#### Scenario: Missing base URL
- **GIVEN** the OpenAI-compatible provider is selected and no base URL is configured anywhere
- **WHEN** the user sends a message
- **THEN** the chat says the base URL is missing and names the setting to fill in

#### Scenario: Not signed in
- **GIVEN** the `mittr` provider is selected in the editor and there is no session
- **WHEN** the chat view is shown
- **THEN** it shows only a Login button that starts the sign-in flow, with no top bar, history, banner, account bar, composer, or mode and model controls, and no request goes to the gateway

#### Scenario: Signing in restores the chat
- **GIVEN** the Login-only view is shown
- **WHEN** the sign-in completes and the host reports the person as signed in
- **THEN** the normal chat interface is shown with the person's display name and a way to sign out

#### Scenario: Signed in
- **GIVEN** the `mittr` provider is selected and a session exists
- **THEN** the chat shows the person's display name and a way to sign out, and shows no token

#### Scenario: Other providers and browsers keep the full interface
- **GIVEN** a provider other than `mittr` is selected, or the chat is open in a browser through `mittr serve`
- **THEN** the full interface is shown whether or not a Mittr session exists

### Requirement: Webview isolation
The system SHALL load only the extension's own bundled scripts and styles in the chat view, with no remote scripts, no inline scripts, and file access limited to the bundled UI. The host SHALL ignore any message from the chat view that does not match the defined message shapes.

#### Scenario: Remote content blocked
- **WHEN** the page tries to load a script or style from a remote address
- **THEN** the load is blocked

#### Scenario: Malformed message ignored
- **WHEN** the chat view posts a message with an unknown type or wrong field types
- **THEN** the host ignores it, runs nothing, and the conversation is unaffected

### Requirement: Follow the editor theme
The system SHALL use the editor's current theme colors and fonts and update when the theme changes.

#### Scenario: Theme change
- **WHEN** the user switches between a light and a dark theme
- **THEN** the chat colors change to match without reloading the conversation

### Requirement: Show tool activity
The system SHALL show each tool the assistant uses as a read-only card in the conversation, in the order it happened between the assistant's messages. A card SHALL show a short summary of what the tool does (for example which file is read or what text is searched) and its state: running, waiting for the user, done, failed, refused, declined, or cancelled. A failed, refused, or declined card SHALL show the reason. The card SHALL NOT show the content a tool returned.

#### Scenario: Tool in progress then done
- **WHEN** the assistant starts reading "src/app.ts" and the read finishes
- **THEN** a card showing "Read src/app.ts" appears as running and then changes to done, between the assistant's messages

#### Scenario: Failed tool
- **WHEN** a tool call fails because the file does not exist
- **THEN** its card shows the failed state with the reason

#### Scenario: Waiting for the user
- **WHEN** the assistant asks to read ".env" and the user has not answered yet
- **THEN** its card shows the waiting state

#### Scenario: Declined by the user
- **WHEN** the user rejects a request to read ".env"
- **THEN** its card shows the declined state and says the user did not allow it

#### Scenario: Refused secret file
- **GIVEN** a host that cannot ask the user
- **WHEN** the assistant asks to read ".env"
- **THEN** its card shows the refused state and says the file is excluded because it may contain secrets

#### Scenario: Cancelled tool
- **GIVEN** a tool is running
- **WHEN** the user presses Stop
- **THEN** its card shows the cancelled state

#### Scenario: Content is not shown
- **WHEN** a read tool returns the text of a file
- **THEN** the card shows no file text

### Requirement: Tool cards survive hiding the chat view
The system SHALL keep tool cards and their states when the chat view is hidden and shown again, the same as the rest of the conversation, and SHALL clear them with New chat.

#### Scenario: Switch views during tool use
- **GIVEN** a turn is using tools
- **WHEN** the user switches to another sidebar view and comes back
- **THEN** all cards are shown with their current states and the turn keeps going if not finished

#### Scenario: New chat clears cards
- **GIVEN** a conversation with tool cards
- **WHEN** the user presses New chat
- **THEN** the cards are gone along with the rest of the conversation

### Requirement: Tell the user when a turn ends early
The system SHALL show a neutral notice in the conversation, not an error, when a turn stops because the step limit was reached, saying that the limit was reached and that the user can send a message to continue. A turn the user stopped SHALL end without an error message.

#### Scenario: Step limit notice
- **WHEN** a turn ends because the step limit was reached
- **THEN** a notice appears saying the step limit was reached and that sending a message continues, styled differently from an error

#### Scenario: Stopped by the user
- **WHEN** the user presses Stop during a turn that uses tools
- **THEN** the turn ends with no error message and the message box is ready for the next message

### Requirement: Ask the user in the conversation
The system SHALL show a pending approval or question as a card at the end of the conversation. An approval card SHALL show what is being approved and offer Approve and Reject, with Reject listed first and holding the keyboard focus when the card appears. A question card SHALL show the question, any suggested answers as buttons, a box for an answer of the user's own, a way to send it, a way to decline to answer, and a note that the answer is sent to the model.

#### Scenario: Approval card focus
- **WHEN** an approval card appears
- **THEN** the Reject button has the keyboard focus, so pressing Enter or Space rejects

#### Scenario: Approval details
- **WHEN** an approval card for reading ".env" appears
- **THEN** it shows the path, the provider and host the text would go to, and the Approve and Reject buttons

#### Scenario: Question card
- **WHEN** the assistant asks "Which environment?" with the suggestions "staging" and "production"
- **THEN** a card shows the question, two suggestion buttons, an answer box, a send button, a decline button, and the note that the answer is sent to the model

#### Scenario: Pick a suggestion
- **WHEN** the user presses the "staging" suggestion
- **THEN** that answer is sent at once and the card closes

#### Scenario: Card closes after an answer
- **WHEN** the user answers or rejects
- **THEN** the card disappears and the turn continues

### Requirement: The message box is off while the assistant waits
The system SHALL disable the message box while an approval or question is pending, so that a message cannot be sent and a stray Enter cannot answer it, and SHALL enable it again when the request is answered or ends.

#### Scenario: Box disabled during a request
- **GIVEN** an approval card is showing
- **WHEN** the user tries to type or press Enter in the message box
- **THEN** nothing is sent and the request stays pending

#### Scenario: Box enabled afterwards
- **GIVEN** the user answered the request and the turn finished
- **WHEN** the card is gone
- **THEN** the message box is enabled and ready for the next message

### Requirement: A waiting request survives hiding the chat view
The system SHALL keep a pending approval or question, with its details, when the chat view is hidden and shown again, and SHALL show it exactly as before.

#### Scenario: Switch views while waiting
- **GIVEN** a request is pending
- **WHEN** the user switches to another sidebar view and comes back
- **THEN** the same card is shown and can still be answered

### Requirement: Alert the user when the assistant is waiting
The system SHALL, when a request is pending and the chat view is not visible, show the number of pending requests as a badge on the chat's Activity Bar icon and show a notification that does not block the editor and offers to show the chat. The badge SHALL go away when the request ends.

#### Scenario: Waiting in the background
- **GIVEN** a request is pending and another sidebar view is in front, or the sidebar is collapsed
- **THEN** the Mittr Code icon shows a badge with the count and a notification offers to show the chat

#### Scenario: Go to the request
- **WHEN** the user chooses to show it
- **THEN** the chat opens with the card visible

#### Scenario: Chat already visible
- **GIVEN** the chat is visible when a request appears
- **THEN** no notification is shown

#### Scenario: Request ends
- **WHEN** the request is answered or ends
- **THEN** the badge disappears

### Requirement: Show the change in the approval card
The system SHALL show the diff of a requested change inside the approval card: removed lines and added lines marked in a way that does not depend on colour alone, with a few unchanged lines around them, the path, and whether the file is edited or created. A cut diff SHALL say how much was left out. The card SHALL follow the editor theme and SHALL keep Reject first and focused.

#### Scenario: Diff in the card
- **WHEN** an approval card for an edit appears
- **THEN** it shows the path, the removed lines marked as removed, the added lines marked as added, and the Approve and Reject buttons with Reject focused

#### Scenario: Marks without colour
- **WHEN** the card is shown in a high-contrast or single-colour theme
- **THEN** added and removed lines are still told apart by a mark at the start of each line

#### Scenario: Cut diff
- **WHEN** the diff was cut for length
- **THEN** the card says how many more lines the change has

#### Scenario: File text is not rendered as markup
- **WHEN** a changed line contains text that looks like HTML or markdown
- **THEN** it is shown as plain text

#### Scenario: Survives hiding the chat view
- **GIVEN** an approval card with a diff is waiting
- **WHEN** the user hides the chat view and shows it again
- **THEN** the same diff is shown and the request can still be answered

### Requirement: Show the command in the approval card
The system SHALL show a requested command inside the approval card as plain text in its own block that keeps line breaks and spacing, in full and never shortened, together with the folder it runs in, the time limit, a line saying it runs on the user's computer with the user's permissions, and a line saying where its output is sent. The card SHALL follow the editor theme and SHALL keep Reject first and focused. The card SHALL NOT show the command's output.

#### Scenario: Command in the card
- **WHEN** an approval card for `npm test` appears
- **THEN** it shows the command in a text block, the folder, the time limit, the line that it runs on the user's computer, the provider and host for the output, and the Approve and Reject buttons with Reject focused

#### Scenario: Several lines
- **WHEN** the command has several lines and indented parts
- **THEN** the block shows every line with its indentation

#### Scenario: Markup is plain text
- **WHEN** the command contains text that looks like HTML or markdown
- **THEN** it is shown as plain text and creates no elements

#### Scenario: Long command
- **WHEN** the command is longer than the block is tall
- **THEN** the block scrolls and the whole command can be read

#### Scenario: Survives hiding the chat view
- **GIVEN** an approval card for a command is waiting
- **WHEN** the user hides the chat view and shows it again
- **THEN** the same command is shown and the request can still be answered

#### Scenario: Output is not shown
- **WHEN** an approved command has run
- **THEN** its tool card shows what ran and how it ended, not its output

### Requirement: Show when calls are approved without asking
The system SHALL show, while any auto-approve setting is on, a bar above the message box that says which kinds of call are approved without asking, with a button "Ask me every time" that makes every call ask and, while paused, says so with a button to turn auto-approve back on. The card of a call approved automatically SHALL say "Approved automatically". The bar SHALL follow the editor theme and SHALL be reachable by keyboard.

#### Scenario: Bar with a pause button
- **GIVEN** automatic approval of edits is on
- **THEN** the bar says that edits are approved without asking, and has the button "Ask me every time"

#### Scenario: Paused
- **WHEN** the user presses "Ask me every time"
- **THEN** the bar says that every call will ask, and has a button to resume

#### Scenario: No bar when nothing is on
- **GIVEN** no auto-approve setting is on
- **THEN** no bar is shown

#### Scenario: Marked card
- **WHEN** a command is approved automatically
- **THEN** its card shows "Approved automatically" next to its state

#### Scenario: Survives hiding the chat view
- **GIVEN** auto-approve is paused
- **WHEN** the user hides the chat view and shows it again
- **THEN** the bar still says it is paused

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

### Requirement: Show and use the saved conversations
The system SHALL provide a History button next to New chat that shows the saved conversations of this workspace, most recent first, each with its title, when it was last updated, and how many messages it holds. From the list the user SHALL be able to open a conversation, delete one, delete all (asking a second time before deleting), and go back to the conversation they were in. The list SHALL say so when nothing is saved and when saving is off.

#### Scenario: Open the list
- **GIVEN** two saved conversations
- **WHEN** the user presses History
- **THEN** both are listed with title, time, and message count, and a way back

#### Scenario: Open a conversation
- **WHEN** the user opens one from the list
- **THEN** the list closes and the conversation is shown, ready to continue

#### Scenario: Delete all asks twice
- **WHEN** the user presses "Delete all"
- **THEN** a confirmation is asked, and nothing is deleted until it is confirmed

#### Scenario: Nothing saved
- **GIVEN** no conversation is saved
- **WHEN** the user presses History
- **THEN** the list says that no conversation is saved yet

#### Scenario: Saving is off
- **GIVEN** `mittrCoder.history.enabled` is off
- **WHEN** the user presses History
- **THEN** the list says that saving is off and how to turn it on

#### Scenario: Back
- **WHEN** the user presses the way back
- **THEN** the conversation they were in is shown unchanged

#### Scenario: A reply is running
- **GIVEN** the assistant is replying
- **THEN** conversations cannot be opened or deleted from the list until it finishes or is stopped

#### Scenario: Survives hiding the chat view
- **GIVEN** the list is open
- **WHEN** the user hides the chat view and shows it again
- **THEN** the list is still open

### Requirement: Tell the user when the conversation was condensed
The system SHALL show a neutral notice in the conversation, not an error, each time the conversation sent to the model was condensed. The notice SHALL say what was done (results shortened, earlier messages summarized), the size estimate before and after against the context window, and that a summary used one extra request when one was made. The messages and cards already on screen SHALL stay as they are.

#### Scenario: Notice
- **WHEN** a turn condenses the conversation
- **THEN** a notice appears with what was done and the estimate before and after, styled differently from an error

#### Scenario: The screen keeps its messages
- **WHEN** a conversation is condensed
- **THEN** every message and card shown before is still shown

### Requirement: Tell the user when the conversation is too long
The system SHALL, when a turn ends because the conversation cannot fit the context window, show a plain message saying so, with the estimate and the window, and that the user can start a new chat or raise `mittrCoder.contextWindow`.

#### Scenario: Too long
- **WHEN** a turn ends because the conversation cannot fit the window
- **THEN** a message says it is too long and offers a new chat or a larger `mittrCoder.contextWindow`

### Requirement: The user picks the mode in the chat
The system SHALL show the current mode in the chat panel and let the user choose Code, Architect or Debug. The choice SHALL be disabled while a reply is running, SHALL survive hiding and showing the chat view, and SHALL return to Code on New chat. The control SHALL be usable with the keyboard and SHALL have an accessible name.

#### Scenario: Choose a mode
- **WHEN** the user chooses Architect
- **THEN** the panel shows Architect and the next message is sent in that mode

#### Scenario: Locked while running
- **GIVEN** a reply is running
- **THEN** the mode control is disabled

#### Scenario: View hidden and shown
- **GIVEN** the mode is Debug
- **WHEN** the chat view is hidden and shown again
- **THEN** the mode is still Debug

#### Scenario: New chat
- **GIVEN** the mode is Architect
- **WHEN** the user starts a new chat
- **THEN** the mode is Code

### Requirement: The chat offers to undo the last changes
The system SHALL show, between replies, a bar naming the files the assistant changed in its newest reply with changes and what undo will do for each (restore, or delete a new file), with an Undo button. The bar SHALL be absent while a reply runs, when there is nothing to undo, and after the changes were undone. After an undo the chat SHALL tell the user which files were restored and which were left alone and why. The bar SHALL be usable with the keyboard and SHALL have an accessible name.

#### Scenario: Bar after a change
- **GIVEN** the assistant changed "src/app.ts" and created "notes/plan.md"
- **WHEN** the reply ends
- **THEN** the bar names both files, says one is restored and one is deleted, and offers Undo

#### Scenario: No bar while running
- **GIVEN** a reply is running
- **THEN** the bar is not shown

#### Scenario: Result shown
- **GIVEN** one of two files was changed by the user after the assistant's edit
- **WHEN** the user presses Undo
- **THEN** the chat says one file was restored and names the other as left alone, with the reason

#### Scenario: Command note
- **GIVEN** a command also ran in the reply
- **THEN** the bar says that commands are not undone

### Requirement: Sub-agent work is shown under its delegation
The system SHALL show the tool cards a sub-agent produces indented under the card of the delegation they belong to, in the order they happen, and SHALL make clear to assistive technology that they are steps of a sub-agent. The delegation card SHALL show the task on one line. Messages from the sub-agent SHALL NOT appear in the chat.

#### Scenario: Nested cards
- **GIVEN** a sub-agent reads "src/a.ts" and "src/b.ts"
- **WHEN** the chat shows the delegation
- **THEN** two read cards appear indented below the delegation card, each ending as done

#### Scenario: Request from a sub-agent
- **GIVEN** a sub-agent waits for approval to read ".env"
- **WHEN** the request card is shown
- **THEN** it says a sub-agent is asking

### Requirement: Idle means ready
Once the panel has been told that no reply is running, the system SHALL accept the next message, mode change or undo without dropping it, even if the finished reply's conversation is still being saved. Saves SHALL complete in the order they were requested, so the newest conversation text is what ends up stored.

#### Scenario: A message right after idle
- **WHEN** the panel reports that no reply is running and a message arrives while the previous reply's save is still in progress
- **THEN** the message starts a reply, and both conversations' text is stored in order

#### Scenario: A mode change or undo right after idle
- **WHEN** a mode change or an undo arrives in that same moment
- **THEN** it is applied, not ignored

#### Scenario: A start already in progress
- **WHEN** a second message arrives while the first one is still being started
- **THEN** only one reply starts

### Requirement: The chat has an icon and is usable at sidebar width
The extension SHALL have an icon in the Activity Bar for the chat and an icon for the Extensions list, and the chat SHALL be usable at the width of a sidebar, down to the editor's minimum of 170 pixels: nothing overlaps, the page does not scroll sideways, every control is reachable, and long text, paths and code wrap or scroll inside their own blocks. The Extensions-list icon SHALL be the Mittr logo as a 128 by 128 PNG, and the Activity Bar icon SHALL be its mark as one single-color SVG.

#### Scenario: The Activity Bar icon
- **WHEN** the extension is installed
- **THEN** the Mittr Code icon in the Activity Bar is the Mittr logo mark without the wordmark, and it follows the theme's icon colors

#### Scenario: The Extensions-list icon
- **WHEN** the extension is shown in the Extensions list or on its details page
- **THEN** its icon is the Mittr logo (the mark with the "mittr" wordmark), a 128 by 128 PNG included in the installed package

#### Scenario: A narrow sidebar
- **WHEN** the chat is shown at a width of 320 pixels
- **THEN** the page does not scroll sideways and the top bar, the message box, the mode and model controls, an approval card with a diff, and the history list are all fully usable

#### Scenario: The narrowest sidebar
- **WHEN** the chat is shown at a width of 170 pixels
- **THEN** the top bar buttons, the message box, and its Mode, Provider, Model and Send controls do not overlap each other, nothing is cut off at the right edge, and the page does not scroll sideways

#### Scenario: Send does not sit on the Model field
- **GIVEN** Mode, Provider, Model and Send do not fit on one line
- **THEN** Send is shown on a line of its own below the other controls, and every control can still be reached and used

### Requirement: The chat tells the user when a reply was cut off
The system SHALL show a neutral notice in the conversation, not an error, when the model's reply ended at its output limit, saying that the reply was cut and that the user can ask it to continue.

#### Scenario: Cut-off notice
- **WHEN** a reply ends with the finish reason "length"
- **THEN** a notice appears after the reply saying it was cut and that the user can ask to continue, styled differently from an error

### Requirement: Restore the latest conversation after reload or sign-in
When a VS Code chat view is initialized after a reload or a successful Mittr sign-in, the system SHALL restore the saved conversation most recently updated for the current workspace as the current chat, when history is enabled and available. It SHALL NOT replace an active current conversation during an ordinary session update.

#### Scenario: Restore latest after view reload
- **GIVEN** history is enabled and at least one valid conversation is saved for the trusted current workspace
- **WHEN** the chat view is initialized after a reload
- **THEN** the conversation most recently updated is shown as the current chat

#### Scenario: Restore latest after successful sign-in
- **GIVEN** history is enabled, the workspace is trusted, and saved conversations are available
- **WHEN** the user successfully signs in to Mittr
- **THEN** the current conversation is saved when eligible, then the most recently updated saved conversation is shown as the current chat; if no saved conversation can be restored, the current conversation remains open

#### Scenario: Do not replace an active conversation
- **GIVEN** the chat has an active current conversation in the current editor session
- **WHEN** the Mittr session is refreshed or its status changes without a new sign-in initialization
- **THEN** the current conversation remains open and is not replaced by a saved conversation

#### Scenario: No saved conversations
- **GIVEN** history is enabled for a trusted workspace but no valid saved conversations exist
- **WHEN** the chat is initialized after a reload
- **THEN** the chat starts empty

#### Scenario: No prior saved conversation at sign-in
- **GIVEN** history is enabled for a trusted workspace but no conversation was saved before the current chat
- **WHEN** the user successfully signs in to Mittr
- **THEN** the current chat is saved when eligible and remains open

#### Scenario: Current conversation cannot be saved at sign-in
- **GIVEN** history is enabled for a trusted workspace and the current conversation has messages that could not be saved
- **WHEN** the user successfully signs in to Mittr
- **THEN** the current conversation remains open and is not replaced by a saved conversation

#### Scenario: History unavailable or disallowed
- **GIVEN** history is disabled, no workspace folder is open, or the workspace is untrusted
- **WHEN** the chat is initialized after a reload or a successful sign-in
- **THEN** no saved conversation is read or restored; after a reload the chat starts empty, and after a sign-in the current conversation remains open

#### Scenario: Empty history does not create storage
- **GIVEN** history is enabled and allowed but no saved conversations exist
- **WHEN** the chat is initialized after a reload
- **THEN** the chat starts empty without creating or rewriting the history index

#### Scenario: Latest saved conversation cannot be read
- **GIVEN** the most recently updated saved conversation is invalid or cannot be opened
- **WHEN** the chat is initialized after a reload or successful sign-in
- **THEN** the system skips it and restores the next most recently updated valid conversation; if none can be restored, the chat starts empty after a reload and the current conversation remains open after a sign-in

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

### Requirement: Settings button next to History in the top bar
Where the host offers settings, the top bar SHALL show a gear button in the group of buttons at its right, directly before History, so that the group reads Settings, History, New chat and the title is the first thing in the bar. The button SHALL have the accessible name "Settings", a hover title, and a pressed state that shows whether the page is open. Where the host does not offer settings the button SHALL NOT be shown.

#### Scenario: Position
- **WHEN** the chat opens in the editor
- **THEN** the top bar shows the title first, then Settings, History and New chat together at the right, in that order

#### Scenario: Open state
- **GIVEN** the Settings page is open
- **THEN** the button is shown as pressed and its title says it closes the page

#### Scenario: No settings in this host
- **GIVEN** the host does not offer settings
- **THEN** the top bar shows no Settings button

#### Scenario: Keyboard
- **WHEN** the user tabs through the top bar
- **THEN** the Settings button is reached before History and New chat and can be pressed with Enter or Space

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

### Requirement: Suggestion buttons have visual polish matching the provider picker
The suggestion buttons SHALL have hover effects, proper spacing, and smooth animations that match the visual polish and interaction quality of the provider picker.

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

### Requirement: The host can fill an empty message box without sending
The chat SHALL accept a fill request from the host, used only by editor quick actions. It SHALL apply it only when the message box is empty and enabled, and SHALL report back whether it applied it. When applied, the chat SHALL put the text in the box, keep the draft in step, move the caret to the end and take the focus. A fill SHALL never send.

#### Scenario: Applied
- **GIVEN** the message box is empty and enabled
- **WHEN** the host asks to fill it with "Explain what the selected code does, step by step."
- **THEN** the box shows that text with the caret at the end and the focus in it, the host is told it was applied, and nothing is sent

#### Scenario: Refused when the box has text
- **GIVEN** the message box holds "my question"
- **WHEN** the host asks to fill it
- **THEN** the box still holds "my question" and the host is told the fill was not applied

#### Scenario: Refused when the box is off
- **GIVEN** an approval is waiting and the message box is off
- **WHEN** the host asks to fill it
- **THEN** nothing changes, the approval keeps its focus, and the host is told the fill was not applied

#### Scenario: Draft kept
- **GIVEN** a fill was applied
- **WHEN** the chat view is hidden and shown again
- **THEN** the text is still in the message box

#### Scenario: Other hosts
- **GIVEN** the chat runs in the terminal host or the browser page
- **WHEN** the chat is used
- **THEN** no fill request is ever sent, and the chat behaves as before

### Requirement: A fill request is applied at most once
A fill request that is repeated, or that arrives after a newer one, SHALL be applied at most once and SHALL NOT replace the newer one. A request made before the chat page has loaded SHALL be applied once the page loads, and only the newest such request SHALL be kept.

#### Scenario: Repeated request
- **GIVEN** a fill request was applied
- **WHEN** the same request arrives again
- **THEN** the message box is unchanged

#### Scenario: Older request after a newer one
- **GIVEN** fill request 2 was handled
- **WHEN** fill request 1 arrives
- **THEN** it is ignored

#### Scenario: Before the page loads
- **GIVEN** the chat page has not loaded
- **WHEN** two quick actions run one after the other
- **THEN** after the page loads, only the second action's prompt is in the message box
