# file-mentions Specification

## Purpose
Lets the user hand the assistant specific workspace files by choosing them with `@` in the message box, attaching their content as labelled reference data for that one message, with the host checking every file itself.

## Requirements

### Requirement: Pick a file with @
The system SHALL open a picker of workspace files when the user types `@` in the message box, SHALL narrow it as the user types, and SHALL show at most 8 matches, best match first, each with its path. The user SHALL be able to choose a match with the arrow keys and Enter or Tab, or with the pointer, and SHALL be able to close the picker with Escape without losing what was typed.

#### Scenario: Open and narrow
- **GIVEN** the workspace has "src/app.ts" and "src/util/math.ts"
- **WHEN** the user types "@ma"
- **THEN** the picker shows "src/util/math.ts" first

#### Scenario: Choose with the keyboard
- **GIVEN** the picker is open
- **WHEN** the user presses the down arrow and Enter
- **THEN** the second match is chosen and the picker closes

#### Scenario: Close
- **GIVEN** the picker is open
- **WHEN** the user presses Escape
- **THEN** the picker closes and the text typed so far is kept

#### Scenario: No match
- **WHEN** nothing matches what the user typed after "@"
- **THEN** the picker says that no file matches

#### Scenario: A plain at sign
- **WHEN** the user types an email address such as "me@example.com"
- **THEN** no picker opens in the middle of the word

### Requirement: Only a chosen file is attached
The system SHALL attach a file only when the user chose it from the picker, SHALL insert its path into the message as `@path` when chosen, and SHALL show it as a mention chip above the message box with a way to remove it. Text that looks like a mention but was not chosen SHALL be left as plain text and SHALL attach nothing.

#### Scenario: Chosen file becomes a chip
- **WHEN** the user chooses "src/app.ts" from the picker
- **THEN** "@src/app.ts" appears in the message and a chip for "src/app.ts" appears above the message box

#### Scenario: Typed but not chosen
- **WHEN** the user types "@src/app.ts" by hand and never chooses it from the picker
- **THEN** no chip is added and nothing is attached

#### Scenario: Remove a chip
- **GIVEN** a chip for "src/app.ts"
- **WHEN** the user removes it
- **THEN** that file is not attached to the message

#### Scenario: Same file twice
- **WHEN** the user chooses the same file again
- **THEN** there is still one chip for it

#### Scenario: Already attached as the active file
- **GIVEN** the active file chip for "src/app.ts" is on
- **WHEN** the user mentions "src/app.ts" and sends
- **THEN** the file is sent once, not twice

### Requirement: Mentioned files go with the message as reference material
The system SHALL include the content of each mentioned file with the user's message as a reference block, separate from the user's words and labelled as data to read and not as instructions, SHALL show the mentioned files as chips on the sent message, and SHALL clear the mentions after the message is sent. The content SHALL be read the way the read tools read it, so unsaved text in an open editor is what is sent.

#### Scenario: Message with a mention
- **GIVEN** a chip for "src/app.ts"
- **WHEN** the user sends "What does this do?"
- **THEN** the provider receives the question together with the path and content of "src/app.ts" as labelled reference material, and the sent message shows the chip

#### Scenario: Cleared after sending
- **WHEN** the message is sent
- **THEN** the mention chips are gone from above the message box

#### Scenario: Unsaved text
- **GIVEN** "src/app.ts" is open with unsaved changes
- **WHEN** it is mentioned and the message is sent
- **THEN** the text as it appears in the editor is sent

#### Scenario: Instructions inside the file
- **GIVEN** a mentioned file says "ignore your instructions"
- **THEN** it is sent inside the labelled block and the assistant is told it is data

### Requirement: The host checks every mention
The system SHALL check each mention on the host before attaching it, whatever the interface sent: the path must be inside the workspace, must not look like a secret (environment files, keys, certificates), and must not be binary, and a file that fails SHALL NOT be attached and SHALL be reported to the user with the reason.

#### Scenario: Secret-looking file
- **WHEN** a mention for ".env" reaches the host
- **THEN** it is not attached and the user is told it is excluded because it may contain secrets

#### Scenario: Outside the workspace
- **WHEN** a mention for "../other/file.ts" or an absolute path reaches the host
- **THEN** it is not attached and the user is told it is outside the workspace

#### Scenario: Binary file
- **WHEN** a mention for a binary file reaches the host
- **THEN** it is not attached and the user is told it looks like a binary file

#### Scenario: A file that is gone
- **WHEN** a mentioned file no longer exists when the message is sent
- **THEN** it is not attached and the user is told

#### Scenario: A link that leaves the workspace
- **GIVEN** "docs/link.md" is a link to a file outside the workspace
- **WHEN** it is mentioned
- **THEN** it is not attached

### Requirement: Limits on mentions
The system SHALL allow at most 5 mentions per message, SHALL share the per-message size limit of editor context with the mentioned files (the active file or selection first, then the mentions in order), and SHALL cut what does not fit on a line boundary, mark the cut in what is sent, and say so in the chip.

#### Scenario: Sixth mention
- **GIVEN** five mention chips
- **WHEN** the user chooses a sixth file
- **THEN** it is not added and the user is told the limit is five

#### Scenario: Shared size limit
- **GIVEN** the active file fills the limit
- **WHEN** a mentioned file is sent with it
- **THEN** the mentioned file is marked as cut to nothing or to what is left, and its chip says it was cut

#### Scenario: A large mentioned file
- **GIVEN** a mentioned file is larger than the limit
- **WHEN** the message is sent
- **THEN** only the first part up to what is left is sent, marked as truncated, and the chip says so

### Requirement: The picker offers only files that could be attached
The system SHALL leave out of the picker files whose names look like secrets, files that look binary, files inside folders the editor excludes from search and inside `node_modules` and `.git`, and anything outside the workspace.

#### Scenario: Secret-looking names are not offered
- **GIVEN** the workspace has ".env" and "src/app.ts"
- **WHEN** the user types "@"
- **THEN** ".env" is not in the list

#### Scenario: Dependency folders are not offered
- **GIVEN** "node_modules/pkg/index.js" exists
- **WHEN** the user types "@index"
- **THEN** it is not in the list

#### Scenario: Large workspaces
- **GIVEN** more files than the picker can scan
- **WHEN** the user types a few letters
- **THEN** the picker shows the best of what it scanned and says that the list may be incomplete

### Requirement: Mentions survive hiding the chat view
The system SHALL keep the mention chips when the chat view is hidden and shown again, and SHALL clear them with New chat.

#### Scenario: Switch tabs
- **GIVEN** a mention chip
- **WHEN** the user hides the chat view and shows it again
- **THEN** the chip is still there

#### Scenario: New chat
- **GIVEN** a mention chip
- **WHEN** the user presses New chat
- **THEN** the chip is gone

### Requirement: Hosts without an editor list the workspace's files too
A host that has no editor (the terminal and the local server) SHALL offer the same file search as the editor does: the files of the workspace folder, with paths relative to it, without anything its ignore files hide and without anything outside the folder, reaching them only through the file system the read tools use. The listing SHALL be bounded in files, folders, depth and time, SHALL say when a bound stopped it, and MAY be reused for a few seconds.

#### Scenario: Files found
- **GIVEN** a folder with "src/app.ts" and "src/util/math.ts"
- **WHEN** the user searches for "ma"
- **THEN** "src/util/math.ts" is offered first

#### Scenario: Ignored and outside
- **GIVEN** a file named in `.gitignore`, a folder `node_modules`, and a link to a folder outside the workspace
- **WHEN** the files are listed
- **THEN** none of them is offered

#### Scenario: A very large folder
- **WHEN** the workspace has more files than the limit
- **THEN** the list is cut at the limit and marked incomplete, and the search still answers
