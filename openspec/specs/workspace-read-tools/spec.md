# workspace-read-tools Specification

## Purpose

Defines the read-only workspace tools the assistant can use to look at the user's project (read a file, list a folder, search text) and the safety rules that bound what those tools can reach, so the assistant can answer questions about the whole project without being able to change anything or reach secrets or files outside it.

## Requirements

### Requirement: Read a file
The system SHALL provide a `read_file` tool that returns the text of one file in the workspace, optionally limited to a range of lines (1-based, inclusive). The result SHALL say which file and which lines it shows and how many lines the file has. Content beyond a fixed maximum per call SHALL be cut on a line boundary, and the result SHALL say it was cut and how to ask for the rest.

#### Scenario: Whole small file
- **GIVEN** the file "src/app.ts" with 12 lines
- **WHEN** the assistant reads "src/app.ts"
- **THEN** the result holds all 12 lines and states the file name and that it shows lines 1 to 12 of 12

#### Scenario: Line range
- **GIVEN** a file with 120 lines
- **WHEN** the assistant reads lines 10 to 40
- **THEN** the result holds exactly those lines and states that it shows lines 10 to 40 of 120

#### Scenario: Range beyond the end
- **GIVEN** a file with 12 lines
- **WHEN** the assistant reads lines 10 to 500
- **THEN** the result holds lines 10 to 12 and states the real range

#### Scenario: Large file is cut
- **GIVEN** a file larger than the per-call maximum
- **WHEN** the assistant reads it without a range
- **THEN** the result holds the first part up to a line boundary, says it was cut, and says the assistant can request a later line range

#### Scenario: Missing file
- **WHEN** the assistant reads a path that does not exist
- **THEN** the call returns a failed result saying the file was not found

### Requirement: Read what the user sees
The system SHALL return the text currently open in an editor for a file, including unsaved changes, in preference to the text on disk.

#### Scenario: Unsaved edits
- **GIVEN** "src/app.ts" is open with unsaved changes
- **WHEN** the assistant reads "src/app.ts"
- **THEN** the result holds the text as it appears in the editor, not the text on disk

### Requirement: List a folder
The system SHALL provide a `list_files` tool that lists the entries directly inside one workspace folder (the workspace root when none is given), marking folders, in a stable order, and capped at a fixed maximum number of entries with a statement when it is cut. It SHALL leave out files ignored by version control and the version-control metadata folder.

#### Scenario: List the root
- **GIVEN** a workspace with "src/", "README.md", and an ignored "dist/"
- **WHEN** the assistant lists the root
- **THEN** the result shows "src/" and "README.md", marks "src/" as a folder, and does not show "dist/"

#### Scenario: Folder with many entries
- **GIVEN** a folder with more entries than the maximum
- **WHEN** the assistant lists it
- **THEN** the result shows the maximum number of entries and says how many more exist

#### Scenario: Not a folder
- **WHEN** the assistant lists a path that is a file or does not exist
- **THEN** the call returns a failed result saying so

#### Scenario: Secret-looking names are listed
- **GIVEN** a workspace root containing ".env"
- **WHEN** the assistant lists the root
- **THEN** ".env" appears in the list, because a name is not a secret, and reading it is governed by the secret-file rule

### Requirement: Search text
The system SHALL provide a `search_files` tool that finds lines containing a given text, case-insensitively and literally (not as a pattern), across workspace files, optionally limited by a file-name glob. Each hit SHALL give the file, the line number, and the line text.

#### Scenario: Hits with locations
- **GIVEN** "src/a.ts" line 3 and "src/b.ts" line 8 contain "parseConfig"
- **WHEN** the assistant searches for "parseconfig"
- **THEN** the result lists both hits with file, line number, and line text

#### Scenario: Limited by glob
- **WHEN** the assistant searches for "TODO" with the glob "src/**/*.ts"
- **THEN** only files matching the glob are searched

#### Scenario: No hits
- **WHEN** nothing matches
- **THEN** the result says no matches were found, and the call is not a failure

### Requirement: Search is bounded and skips unsuitable files
The system SHALL cap the number of hits at a fixed maximum, saying when more exist, and SHALL cut long lines. It SHALL skip files ignored by version control, binary files, files larger than a fixed size, and secret-looking files.

#### Scenario: Too many hits
- **GIVEN** more matching lines than the maximum
- **WHEN** the assistant searches
- **THEN** the result lists the maximum number and says more matches exist

#### Scenario: Long line
- **GIVEN** a matching line longer than the line limit
- **WHEN** the assistant searches
- **THEN** the hit shows the line cut at the limit and marked as cut

#### Scenario: Ignored and binary files
- **GIVEN** a match inside an ignored folder and another inside a binary file
- **WHEN** the assistant searches
- **THEN** neither is returned

#### Scenario: Secret-looking files are not searched
- **GIVEN** ".env" contains the searched text
- **WHEN** the assistant searches for it
- **THEN** no hit from ".env" is returned

### Requirement: Stay inside the workspace
The system SHALL accept only paths relative to the workspace root and SHALL refuse a path that is absolute, that climbs out of the workspace with parent-folder segments, or that resolves outside the workspace after following links. When no workspace folder is open, the tools SHALL fail with a message saying so. Only the first workspace folder is used.

#### Scenario: Parent-folder escape
- **WHEN** the assistant reads "../outside.txt"
- **THEN** the call returns a failed result saying the path is outside the workspace, and nothing is read

#### Scenario: Absolute path
- **WHEN** the assistant reads "/etc/hosts"
- **THEN** the call returns a failed result saying paths must be relative to the workspace

#### Scenario: Link pointing outside
- **GIVEN** a link inside the workspace that points to a file outside it
- **WHEN** the assistant reads the link
- **THEN** the call returns a failed result saying the path is outside the workspace, and the target is not read

#### Scenario: No workspace open
- **GIVEN** no workspace folder is open
- **WHEN** the assistant uses any read tool
- **THEN** the call returns a failed result saying no workspace is open

### Requirement: Secret-looking files are never read by a tool
The system SHALL NOT read a file whose name indicates secrets (such as `.env`, key and certificate files) unless the user approves that specific call. It SHALL ask first, and SHALL tell the assistant when the user does not allow it. With no way to ask, the file SHALL be refused as excluded because it may contain secrets. Searching and listing SHALL never return the content of such files.

#### Scenario: Environment file
- **WHEN** the assistant reads ".env" or "config/.env.production"
- **THEN** the user is asked first; if the user approves, the call returns the file's text, and if the user rejects, it returns a result saying the user did not allow reading it and the file is not read

#### Scenario: Key file
- **WHEN** the assistant reads "deploy/server.pem" and the user rejects the request
- **THEN** the call returns a result saying the user did not allow it, and the file is not read

#### Scenario: Another secret file needs its own approval
- **GIVEN** the user approved reading ".env"
- **WHEN** the assistant reads "deploy/server.pem"
- **THEN** the user is asked again for that file

#### Scenario: The user is asked before the file is touched
- **WHEN** the assistant reads ".env"
- **THEN** the file is not read until the user has answered

#### Scenario: Secret file open in the editor
- **GIVEN** ".env" is open in an editor with unsaved changes
- **WHEN** the assistant reads ".env" and the user approves
- **THEN** the call returns the text as it appears in the editor; if the user rejects, neither the saved nor the unsaved text is returned

#### Scenario: No way to ask
- **GIVEN** a host that cannot ask the user
- **WHEN** the assistant reads ".env"
- **THEN** the call returns a failed result saying the file is excluded because it may contain secrets, and the file is not read

#### Scenario: Search does not reveal secret text
- **GIVEN** ".env" contains the searched text and the user would approve a read of it
- **WHEN** the assistant searches for the text
- **THEN** no hit from ".env" is returned

### Requirement: Only regular files are read
The system SHALL read only regular files and SHALL refuse a pipe, device, or other special file with a message saying it is not a regular file, without waiting on it.

#### Scenario: A pipe in the workspace
- **GIVEN** a named pipe inside the workspace
- **WHEN** the assistant reads it
- **THEN** the call returns a failed result saying the path is not a regular file, and nothing blocks

### Requirement: Binary files are not returned
The system SHALL NOT return the content of a binary file and SHALL tell the assistant that the file looks binary.

#### Scenario: Image file
- **WHEN** the assistant reads "logo.png"
- **THEN** the call returns a failed result saying the file looks binary, and no content is returned
