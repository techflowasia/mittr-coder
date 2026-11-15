# edit-tools Specification

## Purpose
Lets the assistant change the workspace by editing an existing file or creating a new one, with every change shown to the user as an exact diff and applied only after they approve that call.

## Requirements

### Requirement: Edit a file by replacing exact text
The system SHALL offer a tool that replaces one piece of text in an existing workspace file. The text to find SHALL match exactly once, character for character; when it matches nowhere or more than once, the call SHALL fail, say which, and change nothing. The file SHALL be text that can be shown, and the replacement SHALL differ from the text it replaces.

#### Scenario: One exact match
- **GIVEN** "src/app.ts" contains the line `const a = 1;` once
- **WHEN** the assistant replaces `const a = 1;` with `const a = 2;` and the user approves
- **THEN** the file contains `const a = 2;` in that place and the assistant is told the edit was applied

#### Scenario: No match
- **WHEN** the text to find is not in the file
- **THEN** the call fails with a result saying the text was not found and asking the assistant to read the file again, and the user is not asked anything

#### Scenario: More than one match
- **WHEN** the text to find appears twice in the file
- **THEN** the call fails with a result saying it matched more than once and asking for more surrounding text, the file is unchanged, and the user is not asked anything

#### Scenario: Nothing would change
- **WHEN** the replacement equals the text to find
- **THEN** the call fails with a result saying nothing would change

#### Scenario: Missing file
- **WHEN** the assistant edits a file that does not exist
- **THEN** the call fails with a result saying the file was not found and that `write_file` creates new files

#### Scenario: Not a text file
- **WHEN** the assistant edits a binary file or a file too large to show as a diff
- **THEN** the call fails with a result saying why, and the file is unchanged

### Requirement: Create a new file
The system SHALL offer a tool that creates a new workspace file with the given text. It SHALL NOT replace an existing file. Folders on the path that do not exist SHALL be created, and only when the user approves. The text SHALL not be larger than the size limit.

#### Scenario: New file
- **GIVEN** "src/util/math.ts" does not exist
- **WHEN** the assistant creates it with some text and the user approves
- **THEN** the file exists with exactly that text and the assistant is told it was created

#### Scenario: File already exists
- **GIVEN** "src/app.ts" exists
- **WHEN** the assistant tries to create "src/app.ts"
- **THEN** the call fails with a result saying the file exists and that `edit_file` changes existing files, and the user is not asked anything

#### Scenario: Too large
- **WHEN** the text to write is larger than the limit
- **THEN** the call fails with a result saying so, and no file is created

### Requirement: Every change needs the user's approval
The system SHALL ask the user to approve each edit and each new file, showing the change, before anything is written. The call runs only if the user approves; when the user rejects, nothing is written and the assistant is told the user did not allow it. When the host has no way to ask the user, the call SHALL be refused and nothing written.

#### Scenario: User rejects an edit
- **WHEN** the user rejects the request for an edit
- **THEN** the file is unchanged and the assistant is told the user did not allow it

#### Scenario: No way to ask
- **GIVEN** a host that cannot ask the user
- **THEN** the edit tools are not offered, and a call to one is refused with nothing written

#### Scenario: Each change is its own request
- **GIVEN** the user approved an edit to "src/app.ts"
- **WHEN** the assistant edits the same file again
- **THEN** the user is asked again

### Requirement: The user sees the exact change
The system SHALL show, in the request, the change as the host works it out from the real file: the path, whether it is an edit or a new file, and the lines removed and added with a few lines of context. The diff SHALL come from the file's current text and the call's text, never from a description the assistant wrote. A diff longer than the display limit SHALL be cut, with the cut stated, and a very long line SHALL be shortened, with the shortening stated.

#### Scenario: Edit shown as a diff
- **WHEN** the assistant edits `const a = 1;` to `const a = 2;`
- **THEN** the request shows the removed line, the added line, and the unchanged lines around them

#### Scenario: New file shown
- **WHEN** the assistant creates a file
- **THEN** the request shows the path, that it is a new file, and its first lines as additions

#### Scenario: Long diff
- **WHEN** a change is longer than the display limit
- **THEN** the request shows the first part and says how much more there is

### Requirement: Nothing is written if the file changed after the diff was shown
The system SHALL check, at the moment of writing, that the file still has the text the diff was made from, and SHALL otherwise write nothing and tell the assistant the file changed and must be read again.

#### Scenario: File changed while waiting
- **GIVEN** the user is looking at the request for an edit to "src/app.ts"
- **WHEN** the file changes and the user approves
- **THEN** nothing is written and the assistant is told the file changed since the change was shown

#### Scenario: New file appeared while waiting
- **GIVEN** the user is looking at a request to create "notes.md"
- **WHEN** a file with that name appears and the user approves
- **THEN** nothing is written and the assistant is told the file now exists

### Requirement: Open files are changed through the editor
The system SHALL, when the file is open in an editor, make the change in that editor so the user can undo it and keep any unsaved text, and SHALL save it only if the file had no unsaved changes before. A file that is not open SHALL be written to disk. The edit SHALL be made against the text in the editor, so the diff the user saw is the change that happens.

#### Scenario: Open file with unsaved changes
- **GIVEN** "src/app.ts" is open with unsaved changes
- **WHEN** the assistant edits it and the user approves
- **THEN** the edit appears in the editor on top of the unsaved text, the file stays unsaved, and the user can undo it

#### Scenario: Open file without unsaved changes
- **GIVEN** "src/app.ts" is open and saved
- **WHEN** the assistant edits it and the user approves
- **THEN** the edit appears in the editor and the file is saved

#### Scenario: File not open
- **WHEN** the assistant edits a file that is not open in an editor
- **THEN** the file on disk is changed

### Requirement: Secret-looking files cannot be changed
The system SHALL NOT edit or create a file whose name indicates secrets (the same rule as for reading), and SHALL refuse the call, saying the file is excluded because it may contain secrets. The user is not asked.

#### Scenario: Environment file
- **WHEN** the assistant edits ".env" or creates "config/.env.production"
- **THEN** the call is refused, nothing is written, and the user is not asked

#### Scenario: Key file
- **WHEN** the assistant creates "deploy/server.pem"
- **THEN** the call is refused and nothing is written

### Requirement: Changes stay inside the workspace
The system SHALL only change files inside the workspace folder, and SHALL refuse a path that leaves it, whether written with `..`, as an absolute path, or through a link, and SHALL NOT follow a link when it creates a file outside.

#### Scenario: Path outside
- **WHEN** the assistant edits "../other/file.ts" or an absolute path
- **THEN** the call fails with a result saying the path is outside the workspace, and nothing is written

#### Scenario: Link that leaves the workspace
- **GIVEN** "docs/link.md" is a link to a file outside the workspace
- **WHEN** the assistant edits "docs/link.md"
- **THEN** the call fails and the outside file is unchanged

### Requirement: The result tells the assistant what happened
The system SHALL return to the assistant a short result for each call: for an applied edit or a new file, what was done and how many lines were added and removed; for a failure or a refusal, the reason. The result SHALL NOT contain the file's text.

#### Scenario: Edit applied
- **WHEN** an edit is applied
- **THEN** the result says the file was edited and gives the lines added and removed

#### Scenario: Declined
- **WHEN** the user rejects
- **THEN** the result says the user did not allow the change
