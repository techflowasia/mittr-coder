# Proposal

## Why

Nothing keeps a long conversation inside the model's context window. Reading a few large files or running a noisy command can fill it, and when it is full the provider answers with an error and the user is stuck: the only way out is New chat, losing the thread of the work. Phase 3's goal is that multi-step tasks run reliably across a long session; that needs the conversation to shrink itself before it overflows, in a way the user can see.

## What Changes

Roadmap phase: **Phase 3, Agentic** (`docs/architecture.md`), second of four planned changes (`add-history-persistence` is done; `add-mentions-and-diagnostics` and `add-modes` follow).

- Before every request to the model, the agent **estimates how big the conversation is** (about one token per four plain characters, and one per character outside the basic Latin range such as Thai, counting the system prompt, the tool descriptions, and every message) and compares it with a **context window the user states** in a new setting, `mittrCoder.contextWindow` (default 100,000 tokens; the model name is free text, so the window cannot be known).
- When the estimate passes **75%** of the window, the conversation is **condensed**, in two steps:
  1. **Shorten old tool results.** Old results (file contents, command output) are replaced by a short note saying how many characters were removed, oldest first, until the estimate is under **50%**. The results of the latest tool round are never touched: the model needs them for its next step.
  2. **Summarize the earlier turns**, only if the first step was not enough. The same provider and model write a summary of everything before the latest turn; the summary replaces those messages. It is **one extra request**, and it is labelled as background data, not as instructions.
- The user is **always told**: a notice in the chat says how many results were shortened, how many earlier messages were summarized, the estimate before and after, and, when a summary was made, that it took one extra request. Nothing is condensed silently.
- If condensing cannot make the conversation fit (a single turn is larger than the window, or the summary failed and it is still too big), the turn **ends with a plain message** that the conversation is too long for the model's window and what to do (start a new chat, or raise the setting), instead of sending a request that is certain to fail.
- The **condensed conversation becomes the conversation**: it is what later turns send and what History saves. The messages the user sees in the chat are untouched, so older messages can still be read on screen.
- Stopping while a summary is being written stops it cleanly.

**Explicitly out of scope:**
- Counting tokens exactly with a tokenizer, or reading usage from the provider.
- Remembering a window per model, or a built-in table of models.
- Condensing images or other attachments (there are none yet) or the system prompt.
- A button to condense by hand, a setting to choose the thresholds, or choosing what to keep.
- Summarizing with a different model than the one in use.
- Removing the summary or restoring the removed results (the full text stays on screen but not in the model's context).

## Capabilities

### New Capabilities
- `context-condensing`: when a conversation is condensed, in what order, what is never touched, what the summary is and how it is labelled, what the user is told, and what happens when it cannot fit.

### Modified Capabilities
- `chat-panel`: a notice tells the user when the conversation was condensed, and a plain message when it is too long.

## Impact

- `packages/protocol`: an event that reports a condensing, with its numbers.
- `packages/core`: the estimate, shortening old results, the summarizing request, the decision, the loop calling it before each request and handing the rewritten history back to the session; no new port (it uses the provider the loop already has).
- `apps/extension`: the setting `mittrCoder.contextWindow` and its validation, the controller turning the event into a notice and keeping the condensed history (and saving it through History), README and changelog.
- `apps/webview-ui`: nothing new; notices already render.
- Privacy and cost: a summary sends earlier conversation text to the provider a second time (it was already sent in earlier turns) and costs one extra request; the notice says so. A summary written by the model is untrusted text that now sits in the conversation, so it is labelled as background and the summarizer is told not to carry instructions over.
