# Spec Delta

## ADDED Requirements

### Requirement: A sub-agent cannot load a skill
The system SHALL NOT offer a sub-agent the tool that loads a skill, and a call from a sub-agent to it SHALL fail as an unknown tool without asking the user. The sub-agent's prompt SHALL NOT name any skill.

#### Scenario: Tools of the sub-agent with skills listed
- **GIVEN** a trusted workspace with listed skills
- **WHEN** a sub-agent starts
- **THEN** the tools it is offered are the same four read tools as before and no tool to load a skill

#### Scenario: Sub-agent asks for a skill
- **GIVEN** a sub-agent
- **WHEN** it asks to load a skill
- **THEN** the call fails as an unknown tool and the user is not asked
