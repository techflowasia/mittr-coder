# approval-recovery Specification

## Purpose

Preserve supported pending file proposals across extension-host replacement without persisting consent or automatically replaying tools or model turns.

## Requirements

### Requirement: Durable supported proposals
The editor SHALL persist built-in file create/edit proposals before exposing their approval when workspace history is enabled and trusted storage is available. Commands, MCP, secret reads, questions and sub-agent requests SHALL NOT be recovered. Storage failure SHALL refuse the supported call rather than claim it is recoverable.

#### Scenario: Host replacement while waiting
- **WHEN** the host reloads with a durably pending file proposal
- **THEN** it restores the proposal with a fresh response identity, disabled composer and automatic Reject focus without running a tool or contacting a model

#### Scenario: Persistence disabled
- **WHEN** history is disabled or the workspace is untrusted
- **THEN** no recovery record is read or written

#### Scenario: Untrusted startup with an existing proposal
- **WHEN** the host starts in an untrusted workspace with a previously pending journal record
- **THEN** it does not load, save or consume the record, show a recovered approval, execute a tool or contact a model

#### Scenario: Live proposal while persistence is gated
- **WHEN** a live file proposal requires consent while history is disabled or the workspace is untrusted
- **THEN** it uses ordinary manual approval without journal access, and no file is written while unanswered or after rejection

### Requirement: Recovered consent is explicit and single use
Recovered proposals SHALL bypass auto-approve and require a fresh explicit UI answer. Before running, the host SHALL atomically consume the durable proposal. Duplicate, stale or competing answers SHALL NOT execute it again. Failure to consume SHALL prevent execution. Interrupted execution SHALL NOT be automatically replayed.

#### Scenario: Approve twice
- **WHEN** an approved recovered request receives a duplicate answer or another host tries to consume it
- **THEN** the proposed tool executes at most once

#### Scenario: Reject or Stop
- **WHEN** the user rejects or stops a recovered proposal or starts a new chat
- **THEN** its durable proposal is consumed without running the tool

### Requirement: Revalidate before execution
The host SHALL validate bounded stored data as untrusted, bind recovery to the original workspace, and regenerate the proposal through the current built-in tool. A changed proposal, invalid input, unsupported tool or lost workspace trust SHALL fail closed. File checked-write protections SHALL remain active after approval.

#### Scenario: File changed during downtime
- **WHEN** re-review differs from the stored proposal or fails
- **THEN** the host does not execute the tool and reports the stale proposal

#### Scenario: File changed after restored review
- **WHEN** the user approves after another writer changes the reviewed file
- **THEN** the checked write refuses to overwrite that change

#### Scenario: Workspace trust lost after restored review
- **WHEN** workspace trust is lost after a recovered proposal is displayed and the user then approves
- **THEN** the host consumes the pending record without writing the file or contacting a model, and a later trusted restart does not replay it

### Requirement: Recovery does not resume a model turn
Recovery SHALL restore proposal context separately from ordinary saved history and SHALL NOT restart the agent loop, other queued calls or a provider request. Unsupported and historical waiting cards SHALL retain cancellation semantics. Successful consumption SHALL be durable before any tool side effect.

#### Scenario: Startup with a proposal
- **WHEN** a recovered proposal is shown and left unanswered
- **THEN** no tool runs, no model is contacted and another host restart can show the still-pending proposal

### Requirement: Shared editor API baseline
The candidate SHALL declare `engines.vscode: ^1.107.0`, pin development typings to `1.107.0` and contribute its view through the Activity Bar without overriding saved layouts. Cross-editor verification SHALL use one VSIX and distinguish candidate observations from published releases and blanket runtime certification.

#### Scenario: Candidate manifest and view contribution
- **WHEN** the shared-baseline candidate is built and its manifest is checked
- **THEN** its engine and typings target API 1.107.0 and its view container uses `viewsContainers.activitybar` without a static `secondarySidebar` contribution

#### Scenario: Exact-package editor evidence
- **WHEN** candidate lifecycle results are recorded for multiple editors
- **THEN** the evidence identifies the same VSIX hash, each tested API version and observed lifecycle outcomes separately from published-release requirements and automated guarantees

### Requirement: Recovered proposals are shown by the activation reveal
Interrupted-approval recovery SHALL complete its check before the chat is revealed on activation, so that a recovered proposal is part of the first state the chat page receives and has Reject focused. Recovery SHALL NOT reveal the chat on its own: the single reveal on every activation covers it, and a recovered proposal SHALL NOT cause a second reveal. A failed recovery check SHALL warn that no recovered tool was executed and SHALL NOT prevent the chat from being revealed.

#### Scenario: Recovered proposal at startup
- **GIVEN** a durably pending file proposal exists for the trusted workspace
- **WHEN** the extension activates
- **THEN** the chat is revealed once, shows the recovered proposal with Reject focused, and no tool runs and no model is contacted

#### Scenario: Nothing to recover
- **WHEN** the extension activates and no recoverable proposal exists
- **THEN** the chat is revealed once and shows no recovered approval

#### Scenario: Recovery check fails
- **WHEN** the recovery check fails during activation
- **THEN** the person is warned that no recovered tool was executed, and the chat is still revealed without a recovered proposal
