# Authentication

## Users (USR)

| ID | Requirement | Pri | Verify | Status |
|---|---|---|---|---|
| AUTH-USR-01 | The system shall require a password of at least 12 characters. | P1 | Test | Accepted |
| AUTH-USR-02 | The system shall lock an account after 3 failed sign-ins. | P1 | Test | Superseded by AUTH-USR-03 |
| AUTH-USR-03 | The system shall lock an account after 5 failed sign-ins within 15 minutes. | P1 | Test | Accepted |
| AUTH-USR-04 | The system should show remaining attempts \| before lockout. | P3 | Test | Proposed |

AUTH-USR-04: source: discovered while building the sign-in screen.

## Sessions (SES)

| ID | Requirement | Pri | Verify | Status |
|---|---|---|---|---|
| AUTH-SES-01 | The system shall end a session after 30 minutes without activity. | P2 | Inspection | Accepted |
| AUTH-SES-02 | The system may remember a device for 30 days. | P3 | Test | Deferred |

```
| ID | Requirement | Pri | Verify | Status |
|---|---|---|---|---|
| AUTH-USR-01 | A fenced example row is ignored, so this duplicate is not a finding. | P9 | Guess | Maybe |
```

## Tokens (TOK)

| ID | Requirement | Pri | Verify | Status |
|---|---|---|---|---|
| AUTH-TOK-01 | The system shall apply the lockout in AUTH-USR-03 to API token sign-ins. | P1 | Test | Accepted |
| AUTH-TOK-02 | The system shall apply the lockout in AUTH-USR-02 to API token sign-ins. | P1 | Test | Proposed |
| AUTH-TOK-03 | The system shall rate-limit token sign-ins as AUTH-RATE-01 requires. | P2 | Test | Proposed |
| AUTH-TOK-04 | The system shall show remaining attempts for tokens, as in AUTH-USR-04. | P3 | Test | Accepted |
| AUTH-TOK-05 | The system shall reject expired tokens as in AUTH-TOK-06. | P2 | Test | Proposed |
| AUTH-TOK-06 | The system shall reject expired tokens. | P2 | Test | Rejected |
| AUTH-TOK-07 | The system shall sign tokens per `ISO-IEC-27001` and log them under AUTH-TOK-07. | P3 | Inspection | Proposed |
| AUTH-TOK-09 | The system shall apply the lockout in AUTH-USR-02 to service accounts. | P2 | Test | Accepted |
| AUTH-TOK-08 | The system shall accept tokens listed in AUTH-OLD-01. | P3 | Test | Rejected |

AUTH-TOK-09: source: Accepted text is frozen, so citing a superseded rule follows the chain to AUTH-USR-03.
AUTH-TOK-08: source: a Rejected row's citations are not checked; its own text is history.
