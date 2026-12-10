# web-ui Specification

## Purpose
The chat page in a browser: the same conversation as the editor's chat, served by `mittr serve`. It connects with the token from its address, recovers from a lost connection, explains a refused token, offers only what a browser without an editor can do, follows the browser's color scheme, and keeps nothing but the unsent draft.

## Requirements

### Requirement: The page connects with the token from the address
The page SHALL read the token from the fragment of its address, remove the fragment from the address at once, keep the token only in memory, and use it on every call to the server. It SHALL store nothing in the browser except the unsent draft text, which is kept for that tab only.

#### Scenario: Token handling
- **WHEN** the page opens at an address with a token in its fragment
- **THEN** the fragment is gone from the address bar and history, and the token is sent only as an Authorization header

#### Scenario: Nothing else is stored
- **WHEN** a conversation takes place
- **THEN** no token, key, or conversation text is written to browser storage or a cookie

### Requirement: The conversation is the same as in the editor
The page SHALL show the same chat as the editor's chat, from the same messages: it shows what the server sends, in order, and sends what the user does (messages, approvals, answers, stop, mode, history and the rest) through the message call.

#### Scenario: A reply
- **WHEN** the user sends a message
- **THEN** the reply is shown as it streams, and an edit waits for the user's approval in the page before it is made

### Requirement: The page recovers from a lost connection
The page SHALL reconnect to the event stream after it ends, waiting a little longer after each failure up to a limit, and SHALL show that it is reconnecting. After a reconnect it SHALL show the server's fresh snapshot as the whole truth.

#### Scenario: Server restart or a dropped stream
- **WHEN** the stream ends while the page is open
- **THEN** a notice says it is reconnecting, and once connected the conversation shown is the server's current one

### Requirement: A refused token is explained
The page SHALL show a page of its own, without the chat, when the server answers 401 (the token is wrong or missing) or 429 (too many wrong tokens or too many open pages), saying what happened and to open the address `mittr serve` printed again; it SHALL NOT keep retrying a refused token.

#### Scenario: Wrong token
- **WHEN** the page is opened without the token or with a wrong one
- **THEN** the explanation is shown, and no further calls are made

### Requirement: What needs an editor is not offered
The page SHALL NOT show the controls for attaching the active file or selection, because the browser has no editor, and SHALL offer the `@` file picker and the chips of the files the user chose, as the editor's chat does. The setup notice SHALL use words instead of editor buttons: what is missing (the provider's key, a model, a base URL) and that it is set where `mittr serve` runs, followed by restarting it.

#### Scenario: Missing key
- **WHEN** the provider has no key
- **THEN** the notice names the provider, says to set its key in the environment of the `mittr serve` process and restart it, and has no button that does nothing

#### Scenario: The picker
- **WHEN** the user types `@` and part of a name in the message box
- **THEN** the picker lists matching files from the server's folder, and a chosen file appears as a chip and goes with the next message

### Requirement: The page follows the browser's color scheme
The page SHALL use light or dark colors according to the browser's setting and SHALL load nothing from another origin.

#### Scenario: Dark setting
- **WHEN** the browser prefers a dark scheme
- **THEN** the page uses dark colors, and no request goes to another origin
