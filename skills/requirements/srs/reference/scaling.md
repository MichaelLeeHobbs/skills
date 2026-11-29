# Large SRSs

An SRS with a thousand rows still has to be read by a person in one sitting per file and edited by an
agent without landing on the wrong row. These rules keep each file small, keep IDs stable when rows
move, and keep parallel sessions from taking the same ID.

## How big a file may get

An area or interface file holds at most **60 requirement rows and 300 lines**. Past either limit,
`srs-lint` reports `area-size` and you split the file before going on. The top `README.md` and
`trace.md` are exempt: the change log and the trace are one short line per decision or verdict, read by
date or by ID rather than end to end. An interface spec past the limit is split into smaller contracts,
each with its own version, not into sub-areas.

- **Human review.** A careful reviewer judges about one row a minute, and review quality drops after
  about an hour. 60 rows is one sitting. A 190-row area takes three, and nobody does three.
- **Agent edits.** Requirement rows look alike: the same Pri, Verify and Status cells, often the same
  opening words. The longer the table, the more often an edit's anchor text matches two rows, and the
  more of the file an agent must hold to know what is already there. Small files keep every edit
  unambiguous and every read whole.
- **Lines as well as rows.** Source notes and prose grow beside the rows. 300 lines is about 60 rows
  with their notes.

A team that wants other limits passes `--max-rows <n>` and `--max-lines <n>` and records them in the
README's Conventions (`Size: at most 80 rows and 400 lines per file`). Raise them only with a reason a
reviewer would accept. Never raise them to make one file pass.

## How to split an area

Turn the area file into a folder with an index and one file per sub-area:

```
docs/srs/
  README.md                Areas row: | Moderation | [moderation/](moderation/README.md) | ... |
  moderation/
    README.md              the area's purpose, its code, and a table linking each sub-area file
    dmca.md                # Moderation: DMCA (MOD-DMCA)
    strikes.md             # Moderation: Strikes (MOD-STR)
```

- **Move whole sub-areas.** Every row in `dmca.md` was already `MOD-DMCA-NN`, so no ID changes and the
  prefix still tells a reader which file holds the row.
- Two or three small sub-areas may share a file while it stays under the limits.
- The top README names the folder (or its `README.md`) in Areas. The folder's `README.md` lists each
  of its files. `srs-lint` checks both, and checks that every link in the folder index exists.
- A single sub-area past 60 rows is too broad. Open a new sub-area code for its next coherent slice
  and move the rows that belong there. They keep their old IDs, as below.
- Split when the lint first fires, not at the end of a review. A split that only moves rows is a quick
  change to review: the same IDs, the same text, a new file.

Rejected alternative: sibling files at the top level (`moderation-dmca.md`, `moderation-strikes.md`).
They leave the area with no home for its purpose line, and the top-level index grows by one row per
sub-area across every area.

## A move keeps its ID

A row that moves to another file or another sub-area keeps its ID, its text and its status. Nothing
is left behind: no copy, no pointer row, no `Superseded by`. Git history records the move.

- IDs are cited by tests (`AUTH-USR-03: locks the account`), by `trace.md`, by decision records and by
  tickets. Renumbering on a move breaks every one of those links to say nothing new.
- A copy left behind is two rows with the same meaning. A reviewer reads both, and an agent edits
  whichever it finds first. `srs-lint` reports `duplicate-text` for two live rows (not Superseded,
  not Rejected) with the same requirement text.
- Two rows that genuinely require the same thing in different contexts ("shall record an audit
  event" under both Strikes and DMCA) are reworded to name their context, which also makes each one
  testable on its own.
- A copy that was edited after it was made is still a copy. `srs-lint` reports `near-duplicate` for
  similar rows in different files, and [one rule, one home](one-rule-one-home.md) says how to keep one
  and cite it from the others.
- The prefix records where a row was born, not where it lives. `MOD-GEN-03` inside `dmca.md` is
  correct. Say so in its source note (`moved from the general sub-area when the area was split`).
- `Superseded by` stays for what it means: the requirement changed. A move is not a change.
- The next number for a prefix is one more than the highest ever used with that prefix anywhere in the
  SRS, wherever those rows now live.

## Decision records: one file per decision, from the start

Keep decision records in a folder outside `docs/srs/` (for example `docs/decisions/`), one record per
file, from the first decision. A single decisions log grows with every review round: one team's reached
2,700 lines in a day. It conflicts on every parallel edit, and agents cannot read it whole. Point
`srs-lint --decisions` at the folder. Given a file, it exits 2 and says to split it.

A repo that already keeps one log moves to a folder as soon as the log passes 300 lines or a second
session writes to it, whichever comes first. Both happen early, so in practice: at the next decision.

Name each new record `YYYY-MM-DD-<slug>.md`, for example `2026-11-28-dmca-counter-notice.md`. The file
name without `.md` is the decision's ID, and source notes cite it in full.

## IDs that parallel sessions cannot both take

**Decisions.** A counter (`0042-...`) is what two branches both pick: each sees 0041 as the latest,
each writes 0042, and git merges both files without a conflict because their slugs differ. A date and
slug needs no claim step: two sessions only produce the same name by deciding the same thing on the
same day, and then git reports an add/add conflict on merge, which is loud. Rails moved its database
migrations from counters to timestamps for the same reason. Names still sort by date, so
`--decisions-since` keeps working.

`srs-lint --decisions` reports `decision-id-collision` when two records share an ID (from an `ID:` line
or the file name), or when two counter-named records share a number (`0042-lockout.md` and
`0042-attempts.md`). Run it in CI or before every merge: that is where collisions from parallel
branches meet.

**Requirement rows.** Two branches adding to one sub-area can both take `AUTH-USR-06`. After the merge,
`srs-lint` reports `duplicate-id`. The branch merged second renumbers its rows to the next free number;
a Proposed row may change ID because nothing has been built against it yet. An Accepted row never
changes ID, so accept rows on the main line, not on long-lived branches.

## Moving an existing SRS to these rules

1. Run `srs-lint` on the current SRS. Each `area-size` finding is a file to split; `duplicate-text`
   findings are copies left by earlier moves. `near-duplicate` findings are rules restated across
   areas; fix them as [one rule, one home](one-rule-one-home.md) says, after the copies below.
2. For each copy pair, keep the row with the older ID (the one tests, trace and decisions cite) and ask
   the developer to reject the other as a duplicate, logged in the change log like any decision. Never
   delete a row: its ID would vanish, could be handed out again, and any test or trace line citing it
   would point at nothing. If the copy was Accepted and the original was not, ask which wording stands.
3. Split each oversized area into a folder as above, one change per area, so each review shows only
   moved rows. Update the top README's Areas row to the folder. A folder that already has a
   `README.md` (for example `interfaces/README.md`) is an index: list its files there or keep naming
   them in the top Areas section; either satisfies `srs-lint`. The srs-verify completeness summary then
   shows one line per sub-area file instead of one per area.
4. A single decisions log: move each entry into its own file under the decisions folder. Keep its
   existing ID (an `ID: D-42` line, or a file named `0042-<slug>.md`) so citations still match. Name new
   records by date and slug from then on. `--decisions-since` keeps working across the switch: a
   date-named record counts as newer than any letter-prefixed one (`adr-0010-...`), whatever the sort. Run `srs-lint --decisions <folder>`: any
   `decision-id-collision` it reports is an old collision. Give one record of each pair a new ID and
   update the rows that cite it.
5. Record the change in the README: the Decisions convention names the folder and the naming scheme,
   and a change-log line says the layout changed.
