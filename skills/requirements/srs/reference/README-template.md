# <Product> Software Requirements Specification

## Purpose

What this product is for and who it serves, in three to five sentences. This SRS is the contract agents
and people build toward: a requirement here is the definition of done for the work that meets it. It is
allowed to change, and the product's developer decides what gets in.

## Scope

What the product does at the level of capabilities, one line each. Name the systems it talks to.

## Out of scope

Things a reader might expect this product to do that it will not. Each line is a decision, not a gap.
A requirement that falls under one of these lines is scope creep and gets rejected or the line changes
first.

- <Capability the product will not provide, and the reason in one clause>

## User classes

| Class | Who they are | What they need most |
|---|---|---|
| <Operator> | <Day, volume, stakes> | <The job this product does for them> |

## Conventions

These rules govern every file in this folder. Skills and agents that read or write the SRS follow them.

**Files.** `README.md` (this file), one `<area>.md` per area with nested headings for sub-areas,
`interfaces/<name>.md` for contracts other code builds against (each with its own semver in its header),
`CHANGELOG.md` for the change log, and `trace.md`, which only the verifier writes. An area or interface
file holds at most 60 requirement rows and 300 lines. A larger area is a folder, `<area>/README.md` (its
purpose, code and a table of its files, and no rows) plus one `<area>/<sub-area>.md` per sub-area. A row
that moves keeps its ID, leaves no copy behind, and its source note says where it moved from. Each rule
lives in one row; other rows cite its ID instead of restating it.

**One rule, one home.** Each rule lives in one row. Another area that depends on it writes that row's
ID in its own Requirement text ("shall apply UPL-CNF-01 to bulk imports") and never restates the rule.
Two similar rows in different areas that are different rules carry a line under a table in either
row's area file: `<ID>: distinct from <ID>: <why>`.

**Requirement rows.** Every requirement is one row of a table with exactly these columns:

| ID | Requirement | Pri | Verify | Status |
|---|---|---|---|---|

- **ID** `AREA-SUB-NN`: capitals, then a sub-area, then two or more digits. Never reused. A changed
  requirement gets a new ID; the old row's Status becomes `Superseded by <new ID>`. A moved row keeps
  its ID, so the prefix names the sub-area where the row was born.
- **Pri** `P1` required for the end state, `P2` expected, `P3` nice to have.
- **Verify** how proof is obtained (ISO/IEC/IEEE 29148): `Test` (an automated test asserts it),
  `Demonstration` (steps run and observed), `Inspection` (a file and line show it), `Analysis`
  (reasoning written out).
- **Status** `Proposed`, `Accepted`, `Deferred`, `Rejected`, or `Superseded by <ID>`. Anyone may add a
  Proposed row. Only the developer moves a row to Accepted, Deferred or Rejected, in their own words, and
  each such decision gets a dated line in `CHANGELOG.md` naming every ID it moved, with the word
  Accepted before the IDs it accepts.

**Wording.** `shall` is mandatory, `should` is expected, `may` is permitted. Each requirement is
necessary, singular (one behaviour per row), unambiguous, verifiable, and says what the product does,
not how it is built. Interface specs are the exception: there the exact shape is the requirement.

**Source notes.** A Proposed row discovered during a build or drafted from existing material carries its
source in a note under the table: `AUTH-USR-07: source: discovered while building the login screen, PR 214`.

**Decisions.** A decision that sets how the product behaves changes this SRS in the same change that
records the decision, even when the build comes later. Each row it adds or revises cites the decision's
ID in its source note or change-log line. Decision records live in `<decisions folder, for example
docs/decisions/, or "none">`, one file per decision named `YYYY-MM-DD-<slug>.md`, checked from
`<first file name the SRS answers for, or "the first">`.

**Tests.** A test that proves a requirement carries its ID in its name, for example
`AUTH-USR-03: locks the account after 5 failed logins`. Where a language forbids hyphens in names, use
underscores (`test_auth_usr_03_locks_account`).

**Verdicts.** `trace.md` records, per Accepted requirement, one of `Met`, `Partial`, `Not met`,
`Regressed`, or `Cannot verify` (with the reason), and the evidence. Whoever built the work never marks
it Met.

## Areas

| Area | File | What it covers |
|---|---|---|
| <Authentication> | [auth.md](auth.md) | <Sign-in, sessions, lockout> |

Interfaces:

| Interface | File | Version |
|---|---|---|
| <Connector API> | [interfaces/connector.md](interfaces/connector.md) | <1.0.0> |

## Completeness summary

Written by the coverage script. Do not edit between the markers.

<!-- srs-summary:start -->
Not generated yet.
<!-- srs-summary:end -->

## Change log

In [CHANGELOG.md](CHANGELOG.md): one dated line per decision, newest first, never edited once written.
