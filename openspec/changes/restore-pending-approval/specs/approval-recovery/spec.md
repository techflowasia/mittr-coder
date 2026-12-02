# Spec Delta

## Purpose

Preserve supported pending file proposals across extension-host replacement without persisting consent or automatically replaying tools or model turns.

## ADDED Requirements

### Requirement: Durable supported proposals
The editor SHALL persist built-in file create/edit proposals before exposing their approval when workspace history is enabled and trusted storage is available. Commands, MCP, secret reads, questions and sub-agent requests SHALL NOT be recovered. Storage failure SHALL refuse the supported call rather than claim it is recoverable.

#### Scenario: Host replacement while waiting
- **WHEN** the host reloads with a durably pending file proposal
- **THEN** it restores the proposal with a fresh response identity, disabled composer and automatic Reject focus without running a tool or contacting a model

#### Scenario: Persistence disabled
- **WHEN** history is disabled or the workspace is untrusted
- **THEN** no recovery record is read or written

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

### Requirement: Recovery does not resume a model turn
Recovery SHALL restore proposal context separately from ordinary saved history and SHALL NOT restart the agent loop, other queued calls or a provider request. Unsupported and historical waiting cards SHALL retain cancellation semantics. Successful consumption SHALL be durable before any tool side effect.

#### Scenario: Startup with a proposal
- **WHEN** a recovered proposal is shown and left unanswered
- **THEN** no tool runs, no model is contacted and another host restart can show the still-pending proposal
