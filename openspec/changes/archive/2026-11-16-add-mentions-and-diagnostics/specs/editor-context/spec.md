# Spec Delta

## MODIFIED Requirements

### Requirement: Size limit
The system SHALL limit the content attached to a message, the active file or selection and any mentioned files together, to a fixed maximum, and when content is cut, SHALL tell the user in the chip and mark the cut in what is sent.

#### Scenario: Large file
- **GIVEN** the active file is larger than the limit
- **WHEN** the user sends a message with the file chip
- **THEN** only the first part up to the limit is sent, marked as truncated, and the chip shows that it was truncated

#### Scenario: Context and mentions share the limit
- **GIVEN** the active file and a mentioned file together are larger than the limit
- **WHEN** the user sends a message
- **THEN** the content sent in total stays within the limit, what was cut is marked as truncated, and its chip says so
