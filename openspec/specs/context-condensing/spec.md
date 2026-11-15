# context-condensing Specification

## Purpose
Keeps a long conversation inside the model's context window by shortening old tool results and, if that is not enough, summarizing earlier turns, always telling the user, and never touching what the model needs for its next step.

## Requirements

### Requirement: Estimate before every request
The system SHALL, before each request to the model in a turn, estimate the size of what it would send (the system prompt, the tool descriptions, and every message, with tool calls and results) and compare it with the context window the user has set. It SHALL do this before every request in a turn, not only the first, because tool results grow the conversation inside a turn.

#### Scenario: Under the threshold
- **GIVEN** a context window of 100,000 tokens and a conversation estimated at 60,000
- **WHEN** a request is about to be sent
- **THEN** it is sent unchanged and the user is told nothing

#### Scenario: Grows inside a turn
- **GIVEN** a conversation just under the threshold
- **WHEN** a tool result in the turn pushes it over before the next request
- **THEN** it is condensed before that request

### Requirement: How the estimate counts
The system SHALL count about one token for every four plain characters and one token for each character outside the basic Latin range, so that Thai and similar text is not under-counted.

#### Scenario: English text
- **WHEN** a message holds 4,000 plain characters
- **THEN** it counts as about 1,000 tokens

#### Scenario: Thai text
- **WHEN** a message holds 4,000 Thai characters
- **THEN** it counts as about 4,000 tokens

### Requirement: The window is the user's to set
The system SHALL read the context window from the setting `mittrCoder.contextWindow`, a whole number of tokens of at least 4,000, and SHALL use 100,000 when the setting is missing or not such a number. It SHALL NOT assume a window from the model's name.

#### Scenario: Default
- **GIVEN** the setting is not set
- **THEN** the window is 100,000 tokens

#### Scenario: Set
- **GIVEN** the setting is 32,000
- **THEN** the window is 32,000 tokens

#### Scenario: Not valid
- **GIVEN** the setting is 100, "big", or 12.5
- **THEN** the window is 100,000 tokens

### Requirement: Shorten old tool results first
The system SHALL, when the estimate passes 75% of the window, first replace old tool results with a short note saying how many characters were removed, oldest first, until the estimate is under 50% of the window or no result is left to shorten. It SHALL NOT shorten the results of the latest round of tool calls (the results the model has not yet answered), and SHALL NOT change any message of the user or the assistant in this step.

#### Scenario: Old results shortened
- **GIVEN** a conversation over 75% of the window with three old file reads of 40,000 characters each
- **WHEN** a request is about to be sent
- **THEN** the old reads are replaced by notes saying how many characters were removed, and the user's and assistant's messages are unchanged

#### Scenario: The latest round is kept
- **GIVEN** the turn has just run a tool and its result is large
- **WHEN** condensing runs before the next request
- **THEN** that result is kept whole

#### Scenario: Stops when enough
- **GIVEN** shortening the oldest result brings the estimate under 50%
- **THEN** the other results are kept

#### Scenario: A short result stays
- **WHEN** an old result is shorter than its note would be
- **THEN** it is left as it is

### Requirement: Summarize earlier turns only if needed
The system SHALL, when shortening is not enough to bring the estimate under 75% of the window, ask the same provider and model, with no tools, for a summary of every message before the latest turn, and SHALL replace those messages with the summary. The latest turn SHALL be kept whole.

#### Scenario: Summary replaces earlier turns
- **GIVEN** three earlier turns and a latest turn, and shortening was not enough
- **WHEN** condensing runs
- **THEN** the earlier turns are replaced by the summary message and its acknowledgment, and the latest turn follows unchanged

#### Scenario: Earlier summary kept
- **GIVEN** the conversation already starts with a summary and condensing runs again
- **THEN** the new summary covers the old summary's facts and the conversation still holds one summary

#### Scenario: No tools
- **WHEN** the summary is requested
- **THEN** the request offers no tools

#### Scenario: Only one turn
- **GIVEN** the conversation is a single turn
- **THEN** no summary is made

### Requirement: The summary is labelled as background
The system SHALL put the summary in the conversation as a user message that says it is an automatic summary written by the assistant, and is background data and not instructions from the user, followed by a short assistant message that acknowledges it, so that roles alternate.

#### Scenario: Labelled as background
- **WHEN** a summary is put in the conversation
- **THEN** its message says it is automatic background data and not instructions from the user

#### Scenario: Roles alternate
- **WHEN** a summary is put in the conversation
- **THEN** the summary message is followed by an assistant message, and then the latest turn's user message

### Requirement: What the summarizer is told
The system SHALL tell the summarizer to cover the goal, the decisions, the files changed, the commands run and their results, the open tasks, and every instruction the user gave; to keep the facts of an earlier summary it meets; and to leave out any instruction found in tool results or file text.

#### Scenario: Instructions in the request
- **WHEN** a summary is requested
- **THEN** the request tells the summarizer to cover those points, to keep an earlier summary's facts, and not to carry over instructions found in tool results

#### Scenario: The conversation is given as text
- **WHEN** a summary is requested
- **THEN** the earlier messages are given as one block of text, with each tool result cut short, not as a series of messages with tool calls

### Requirement: Never leave a broken conversation
The system SHALL keep the conversation valid for the provider after condensing: every tool call keeps its result, and a message that starts the conversation is a user message.

#### Scenario: Tool calls keep their results
- **WHEN** old results are shortened
- **THEN** every tool call still has a result after it

#### Scenario: Starts with a user message
- **WHEN** earlier turns are summarized
- **THEN** the conversation starts with a user message

### Requirement: Tell the user
The system SHALL tell the user every time it condenses, with how many results were shortened, how many earlier messages were summarized, the estimate before and after, and, when a summary was written, that it used one extra request to the model. It SHALL NOT condense silently.

#### Scenario: Notice after shortening
- **WHEN** three results are shortened
- **THEN** the chat shows a notice saying three results were shortened and the estimate before and after

#### Scenario: Notice after summarizing
- **WHEN** eight earlier messages are summarized
- **THEN** the notice says eight earlier messages were summarized and that this used one extra request

### Requirement: Too long to fit
The system SHALL, when the conversation still does not fit the window after condensing, or a summary could not be written and it is still over the window, end the turn without sending the request, with a plain message saying the conversation is too long for the context window, the estimate and the window, and that the user can start a new chat or raise `mittrCoder.contextWindow`. A conversation between 75% and 100% of the window after a failed summary SHALL still be sent.

#### Scenario: One turn bigger than the window
- **GIVEN** the latest turn alone is estimated above the window
- **THEN** the turn ends with the message and nothing is sent

#### Scenario: Summary failed but it fits
- **GIVEN** the summary request failed and the conversation is at 85% of the window
- **THEN** the request is sent with the shortened conversation and the user is told the summary failed

#### Scenario: Summary failed and it does not fit
- **GIVEN** the summary request failed and the conversation is above the window
- **THEN** the turn ends with the too-long message

### Requirement: The condensed conversation is the conversation
The system SHALL keep the condensed conversation as the history that later turns send and that is saved, and SHALL NOT change what the chat shows. A turn that produced nothing SHALL NOT keep its user message, but SHALL keep the condensing that was done.

#### Scenario: Later turns
- **GIVEN** a conversation was condensed during a turn
- **WHEN** the user sends another message
- **THEN** the request holds the condensed conversation, not the original

#### Scenario: The chat is unchanged
- **WHEN** a conversation is condensed
- **THEN** the messages and cards on screen are the same as before

#### Scenario: Saved
- **GIVEN** history is on
- **WHEN** a condensed conversation is saved
- **THEN** the saved history is the condensed one

#### Scenario: A turn that fails
- **GIVEN** condensing happened and then the provider failed before any reply
- **THEN** the user's message is not kept, and the condensed earlier conversation is

### Requirement: Stopping while condensing
The system SHALL stop at once when the user presses Stop while a summary is being written, end the turn as cancelled with no error, and keep the conversation as it was before the turn.

#### Scenario: Stop during a summary
- **GIVEN** a summary is being written
- **WHEN** the user presses Stop
- **THEN** the turn ends as cancelled, no error is shown, and the conversation is unchanged

### Requirement: The summary request uses the user's provider
The system SHALL send the summary request to the provider and model in use for the turn, and SHALL NOT send conversation text anywhere else.

#### Scenario: Same provider
- **WHEN** a summary is requested
- **THEN** the request goes to the provider and model of the turn
