# Checks by hand

The checks `scripts/srs-lint.mjs` runs, for an agent without Node. Running them by hand is slower and
less reliable, so report that the script did not run. Mark each item pass or fail and name the row.
Ignore tables inside fenced code blocks.

## Requirement rows (every `.md` except the top README.md, CHANGELOG.md and trace.md)

A requirement table is one whose header has both an ID and a Requirement column, in any order.

1. Every requirement table has the columns ID, Requirement, Pri, Verify, Status.
2. Every ID matches `AREA-SUB-NN`: capitals, a hyphen, capitals, a hyphen, two or more digits.
3. No ID appears twice anywhere in the SRS, including in interface specs.
4. No requirement text is empty.
5. Pri is P1, P2 or P3. Verify is Test, Demonstration, Inspection or Analysis.
6. Status is Proposed, Accepted, Deferred, Rejected, or `Superseded by <ID>`.
7. Every `Superseded by <ID>` names an ID that exists, is not the row's own, and is Accepted or itself
   Superseded.
8. Every Proposed or Accepted row outside `interfaces/` uses shall, should or may.
9. No area or interface file holds more than 60 requirement rows or 300 lines (or the limits the README
   records). README.md, CHANGELOG.md and trace.md are exempt.
10. No two rows outside `interfaces/` that are not Superseded or Rejected have the same requirement text,
    ignoring case, spacing and a final period. A moved row keeps its ID; a copy left behind fails.
10a. No two such rows in different areas (a top-level file, or a top-level folder of sub-area files)
    state the same rule in edited words: about 60% or more of their content words shared, counting rows
    of 5 or more content words. A line `<ID>: distinct from <ID>: <why>` in either area file waives the
    pair. [One rule, one home](one-rule-one-home.md) says which words count; by hand, compare rows that
    share the same numbers and key nouns.
10b. Every requirement ID written in the Requirement text of a Proposed, Accepted or Deferred row
    (outside backticks, other than the row's own) exists and is not Rejected. A Proposed row does not
    cite a Superseded row, and an Accepted row cites only Accepted or Superseded rows.
10c. No `README.md` inside a folder holds requirement rows, and no `<area>.md` sits next to an
    `<area>/` folder: a split area's parent is an index only.

## README.md

11. It exists and has these `##` sections: Purpose, Scope, Out of scope, User classes, Conventions,
   Areas, Completeness summary, and Change log (which may be left out when `CHANGELOG.md` exists).
12. It holds exactly one `<!-- srs-summary:start -->` followed by one `<!-- srs-summary:end -->`.
13. The Areas section names every area and interface file, and every `.md` link in it exists. A file in
    a folder that has its own `README.md` may be listed in that README instead, and the Areas section
    names the folder (`moderation/` or `moderation/README.md`). Every `.md` link in a folder README
    exists.
14. Every Accepted ID appears, spelled out after the word Accepted, in a change-log item that carries a
    `YYYY-MM-DD` date, in `CHANGELOG.md` or the README's Change log section. An item may wrap onto
    indented continuation lines. When `CHANGELOG.md` exists, the README's section holds no list items.

## trace.md, when it exists

A trace table is one whose header has an ID column.

15. If trace.md names any requirement ID, it holds a trace table, and that table has Verdict and
    Evidence columns.
16. Every ID is a requirement in this SRS, its Status is Accepted, and it appears once.
17. Every verdict is Met, Partial, Not met, Regressed or Cannot verify.
18. Met, Partial and Regressed rows name evidence. Cannot verify rows say why, in Notes or Evidence.

## At least one requirement

19. The SRS holds at least one requirement row. An SRS with none fails.

## Decision records, when the repo keeps them in a folder

20. Every record in the folder, except README.md, index.md, templates, records that say `SRS: none`, and
    records whose status is Proposed, Draft, Rejected, Superseded, Deprecated or Withdrawn, has its ID
    (its `ID:` line, or else its file name without `.md`) somewhere in the SRS. Records older than the
    README's "checked from" file name are skipped (a date-named record always counts as newer than a
    letter-prefixed one such as `adr-0010-...`). A folder with no records fails.
21. No two records (from the "checked from" file on) share an ID, and no two records named with a bare
    counter (`0042-<slug>.md`) share a number. Date-named records (`2026-11-28-<slug>.md`) are not counters.

## A move, when you split a file or move rows

22. Every requirement ID in the copy from before the move is still present, with the same Requirement,
    Pri, Verify and Status text, and no ID is new. Which file a row lives in may change. (The script's
    `--compare <old copy>` runs this check.)
