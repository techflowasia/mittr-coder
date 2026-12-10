# chat-history Specification

## Purpose
Keeps a workspace's conversations across closing the editor window and reloading it, so that a long task can be continued, while keeping what is written to disk out of the repository, free of keys and of the content of secret-looking files, and bounded in size.

## Requirements

### Requirement: Conversations are saved automatically
The system SHALL save the conversation of the chat to the editor's storage for the current workspace, after each reply (including a reply that was stopped or failed), when the user presses New chat, and when the chat session ends (for example, the editor window is closed). Nothing SHALL be saved to the workspace folder itself. A conversation with no messages SHALL NOT be saved.

#### Scenario: Saved after a reply
- **GIVEN** history is on
- **WHEN** the assistant finishes a reply
- **THEN** the conversation is saved

#### Scenario: Saved after a stopped reply
- **WHEN** the user presses Stop in the middle of a reply
- **THEN** the conversation as it stands is saved, and nothing that was waiting or running is left in it as waiting or running

#### Scenario: Saved when the tab closes
- **GIVEN** a conversation with two turns
- **WHEN** the editor window is closed
- **THEN** the conversation is saved

#### Scenario: Empty conversation
- **WHEN** the user presses New chat before sending anything
- **THEN** nothing is saved

#### Scenario: Not in the repository
- **WHEN** a conversation is saved
- **THEN** no file is created in the workspace folder

### Requirement: When nothing is saved
The system SHALL NOT save or list conversations when the setting `mittrCoder.history.enabled` is off, when no folder is open, or when the workspace is not trusted.

#### Scenario: Setting off
- **GIVEN** `mittrCoder.history.enabled` is off
- **WHEN** the assistant finishes a reply
- **THEN** nothing is written, and the list is empty

#### Scenario: No folder open
- **GIVEN** no folder is open
- **WHEN** the assistant finishes a reply
- **THEN** nothing is written

#### Scenario: Untrusted workspace
- **GIVEN** the workspace is not trusted
- **THEN** nothing is written and no saved conversation is read

#### Scenario: Turned off later
- **GIVEN** conversations were saved
- **WHEN** the user turns the setting off
- **THEN** the saved conversations stay on disk untouched, and are not listed until it is turned on again

### Requirement: What is left out of a saved conversation
The system SHALL NOT save API keys. It SHALL replace the content of a tool result that came from reading a secret-looking file with a short note that it was not saved, and SHALL cut every other saved tool result to 4,000 characters with a note of how much was cut.

#### Scenario: Secret file content not kept
- **GIVEN** the user approved the assistant reading ".env"
- **WHEN** the conversation is saved
- **THEN** the saved copy holds a note instead of the file's text, and the note does not contain any of the text

#### Scenario: Long result cut
- **GIVEN** a command printed 20,000 characters
- **WHEN** the conversation is saved
- **THEN** the saved result holds 4,000 characters and says how many were cut

#### Scenario: Short result kept
- **WHEN** a tool result is under 4,000 characters
- **THEN** it is saved as it is

#### Scenario: Keys
- **WHEN** any conversation is saved
- **THEN** no API key is in the saved data

### Requirement: Limits
The system SHALL keep at most 50 conversations per workspace, deleting the one saved longest ago when another is saved, and SHALL keep one saved conversation to about 1,000,000 characters by dropping its oldest whole turns, never leaving a tool call without its result.

#### Scenario: The 51st conversation
- **GIVEN** 50 conversations are saved
- **WHEN** a new one is saved
- **THEN** the one that was updated longest ago is deleted and 50 remain

#### Scenario: A very long conversation
- **WHEN** a conversation is longer than the limit
- **THEN** its oldest turns are dropped from the saved copy, and what remains starts at a user message and has every tool call answered

#### Scenario: Updating does not count twice
- **WHEN** an already saved conversation is saved again
- **THEN** it replaces its saved copy and the number of saved conversations does not change

### Requirement: Restore a conversation
The system SHALL, when the user opens a saved conversation, show its messages and tool cards as they were and continue it with its history, so the assistant sees what it saw before. Cards that were waiting or running when it was saved SHALL appear as cancelled. The provider and model SHALL stay what the user has chosen now. The assistant SHALL NOT be told that the conversation was restored.

#### Scenario: Continue
- **GIVEN** a saved conversation about a failing test
- **WHEN** the user opens it and sends "and now the second test"
- **THEN** the request to the provider holds the earlier messages followed by the new one

#### Scenario: Cards
- **WHEN** a saved conversation with an edit card and a command card is opened
- **THEN** both cards are shown with the state they ended in

#### Scenario: Was waiting
- **GIVEN** the conversation was saved while a request waited for the user
- **WHEN** it is opened
- **THEN** that card is shown as cancelled and no request is waiting

#### Scenario: Provider unchanged
- **GIVEN** a conversation was held with one provider
- **WHEN** it is opened while another provider is chosen
- **THEN** the chosen provider stays

#### Scenario: A reply is running
- **GIVEN** the assistant is replying
- **WHEN** the user tries to open another conversation
- **THEN** nothing is opened

### Requirement: Stored data is checked before it is used
The system SHALL treat a saved file as untrusted: it SHALL check its shape, types, sizes, and that every tool call has its result, SHALL skip a file that fails, and SHALL never let a bad file break the list or another conversation. A file from a newer version SHALL be skipped.

#### Scenario: Damaged file
- **GIVEN** one saved file is not valid
- **WHEN** the list is shown
- **THEN** the other conversations are listed and the damaged one is not

#### Scenario: Wrong shape
- **GIVEN** a saved file has a message with a role that does not exist
- **WHEN** it is opened
- **THEN** it is not opened and the user is told it could not be opened

#### Scenario: Newer version
- **GIVEN** a saved file declares a version this one does not know
- **THEN** it is not listed and not changed

#### Scenario: Index lost
- **GIVEN** the index of saved conversations is missing or damaged
- **WHEN** the list is shown
- **THEN** it is rebuilt from the saved files

### Requirement: Delete
The system SHALL let the user delete one saved conversation or all of them, removing the files from disk. Deleting the conversation that is open SHALL leave the chat as it is, and a later save SHALL save it again as a new entry only if the user keeps talking.

#### Scenario: Delete one
- **WHEN** the user deletes a conversation from the list
- **THEN** its file is removed and it is no longer listed

#### Scenario: Delete all
- **WHEN** the user deletes all after confirming
- **THEN** every saved conversation of this workspace is removed

#### Scenario: Delete the open one
- **GIVEN** the conversation in the chat is saved
- **WHEN** the user deletes it from the list
- **THEN** the chat still shows it, and it is saved again only after the next reply

### Requirement: Titles
The system SHALL title a conversation with its first user message, cut to 60 characters on one line, and SHALL list conversations with the most recently updated first.

#### Scenario: Title
- **WHEN** the first message is "Fix the failing test in\ncalc.js and tell me why it failed, in detail please, thanks a lot"
- **THEN** the title is that text on one line, cut to 60 characters

#### Scenario: Order
- **GIVEN** three saved conversations
- **THEN** the list shows the one updated last first

### Requirement: A saved conversation keeps its mode
The system SHALL save the mode with a conversation and SHALL restore it when the conversation is opened from the list. A saved conversation with no mode, or a mode the system does not know, SHALL open in Code and SHALL still open.

#### Scenario: Mode restored
- **GIVEN** a conversation saved in Debug
- **WHEN** the user opens it from the list
- **THEN** the mode is Debug

#### Scenario: Older conversation
- **GIVEN** a conversation saved before modes existed
- **WHEN** the user opens it
- **THEN** it opens in Code

#### Scenario: Unknown mode in a file
- **GIVEN** a saved file whose mode is not one of the known modes
- **WHEN** the user opens it
- **THEN** it opens in Code

### Requirement: A saved conversation keeps sub-agent cards under their delegation
The system SHALL save which tool cards belong to which delegation, and SHALL show them nested again when the conversation is opened. A saved conversation made before sub-agents existed SHALL still open, and a card that names a delegation that is not in the file SHALL be shown as an ordinary card.

#### Scenario: Reopened
- **GIVEN** a saved conversation with a delegation and two cards belonging to it
- **WHEN** the user opens it
- **THEN** the two cards are nested under the delegation

#### Scenario: Older conversation
- **GIVEN** a conversation saved before sub-agents existed
- **WHEN** the user opens it
- **THEN** it opens as it was saved

#### Scenario: Unknown delegation
- **GIVEN** a saved card names a delegation that is not in the file
- **WHEN** the conversation is opened
- **THEN** the card is shown as an ordinary card
