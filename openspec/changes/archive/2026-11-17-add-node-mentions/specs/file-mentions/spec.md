## ADDED Requirements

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
