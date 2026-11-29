# One rule, one home

Each rule lives in exactly one requirement row: its home. Any other area that depends on the rule cites
the home's ID and never restates it.

A restated rule drifts. When the rule changes, whoever changes it updates the copies they find, and the
others keep the old clause. A builder reading one of those builds the old rule, and nothing tells a
reviewer the copies disagree, because no review reads every area at once.

## Citing a rule

Write the home's ID, bare, in the citing row's Requirement text. Say what this area adds, and leave the
rule's content (its numbers, its wording) to the home row:

| ID | Requirement | Pri | Verify | Status |
|---|---|---|---|---|
| MED-UPL-04 | The media library shall apply UPL-CNF-01 to every file in a bulk import before the import starts. | P1 | Test | Proposed |

- Cite only when the area adds behaviour. If the home row already covers this area, the area needs no
  row at all. A citing row is a requirement of its own, not a pointer left by a move: a moved row leaves
  nothing behind ([large SRSs](scaling.md)).
- Citations live in the Requirement text. Source notes may name any ID (`moved from MOD-GEN-03`,
  `replaces AUTH-USR-02`) without being checked as citations.
- An outside name shaped like an ID (`ISO-IEC-27001`) goes in backticks, which tells `srs-lint` it is
  not a citation.

`srs-lint` reports `cite-target` when a Proposed, Accepted or Deferred row cites an ID that:

- does not exist, or is Rejected;
- is Superseded, and the citing row is Proposed (revise it to cite the replacement);
- is not Accepted, and the citing row is Accepted. A row is accepted with or after the rule it cites,
  never before it, because the builder would otherwise build toward text the developer has not agreed.

An Accepted or Deferred row that cites a Superseded rule is not a finding. Its text is frozen, so the
citation follows the `Superseded by` chain to the rule's current row. That is what makes "change it in
one place" true: superseding the home does not force a replacement for every row that cites it. Rows
whose Status cell is malformed are skipped here, since `bad-status` already reports them.

## Finding restated rules

`srs-lint` reports two kinds of copy among live area rows (not Superseded, not Rejected, not in
`interfaces/`):

- `duplicate-text`: the same text, ignoring case, spacing and a final period. Any two files, or one.
- `near-duplicate`: two rows in different areas whose content words overlap by 60% or more (Jaccard
  similarity of the two word sets). Each later row in file order is reported once, naming its closest
  match and any others. The reported row is not necessarily the copy: it may be the home.

How the near-duplicate check counts words, so you can predict it:

- It lowercases the text, drops requirement IDs, splits on anything that is not a letter or digit, and
  drops one-letter words, a fixed list of filler words (articles, prepositions, `shall`, `should`,
  `may`, `system`) and a final plural `s`.
- In an SRS of 20 or more compared rows, it also drops every word that appears in more than a quarter
  of them. That removes a house template (`on the patient banner`) without a list per project.
- It skips a row left with fewer than 5 words. Short rows match each other by chance (`shall export
  the audit log as CSV`, `... as PDF`), so only exact copies of them are reported.
- It compares rows in different areas only. An area is a top-level file, or a top-level folder with all
  the sub-area files under it. An area's rows are written together and often share a template on
  purpose, while drift happens between areas, where no single review reads both copies.

The check is a finding, not a warning: `srs-lint` has no warning level, and a warning nobody acts on is
how one rule came to live in four places. The check uses no network and no model, so the same SRS always
gives the same findings. It catches copies that were pasted and then edited. It cannot catch a rule
restated in entirely different words, so also search for the rule's numbers and key nouns when you add
or change a row (mode 2 of the skill).

### When two similar rows are different rules

Write one line outside the tables, in the area file of either row (not the top README), in exactly this
form: IDs, a colon, `distinct from`, IDs, a colon, and the reason.

```
MED-UPL-02: distinct from UPL-CNF-02 and UPL-CNF-03: the media library confirms an owner, not a size.
```

Every ID before `distinct from` is waived against every ID after it, for `near-duplicate` only. IDs on
either side are separated by commas or `and`. The line must start with the IDs (a list marker is
allowed) and end with a reason, so a sentence that merely contains the words, such as "it is not
distinct from UPL-CNF-01", waives nothing. The finding's message spells out the line to add, naming
every match. An exact
duplicate is never waived: reword each row to name its context. A waiver is a claim the developer can
dispute, so propose it in the same report as any other change rather than adding it silently.

## Fixing a restated rule

1. **Find every copy.** Start from the lint finding, then search all SRS files for the rule's numbers
   and key nouns. Copies that drifted far may not trip the check.
2. **Pick the home.** It is the row in the area that owns the behaviour (uploads own upload
   confirmation). If that is unclear, it is the oldest ID, because tests, `trace.md` and decision records
   already cite it. Name the home in your report.
3. **If the copies disagree, stop and ask.** Which wording stands is the developer's decision. List
   each copy's wording side by side and recommend one.
4. **Bring the home up to date.** If the wording that stands is not the home's, draft a Proposed
   replacement for the home row. On acceptance the old home row becomes `Superseded by <new ID>`, as for
   any change. New and Proposed rows cite the new ID. Accepted rows that cite the old ID keep it and
   follow the chain, but list them in your report so the developer sees every area the change reaches.
5. **Retire each copy by rejection, never deletion.** A deleted row's ID vanishes, can be handed out
   again, and leaves tests and trace lines citing nothing.
   - A copy that says only the rule: ask the developer to reject it as a duplicate of the home. A
     Proposed copy is rejected the same way.
   - A copy that also carries behaviour of its own area: draft a Proposed replacement that keeps that
     behaviour and cites the home's ID. On acceptance the copy becomes `Superseded by <replacement>`,
     because its text changed. A Proposed copy may instead be revised in place to cite the home.
6. **Log it.** Each rejection or acceptance gets its change-log line in the developer's words, as in
   mode 4 (`- 2026-11-26: Rejected MED-UPL-01. "Duplicate of UPL-CNF-01; cite it."`).
7. **Leave verification to the verifier.** You never write `trace.md`. Once a copy that had a verdict is
   Rejected or Superseded, `srs-lint` reports `trace-stale` for it until the next verification run
   rewrites the trace. Name in your report each such ID, and any test whose name cites a retired copy's
   ID, so the build renames it to the home's.
8. **Run `srs-lint`.** It must report no `duplicate-text`, `near-duplicate` or `cite-target` findings.
   A `trace-stale` finding for a retired copy is the only one that may stay open, and only as a named
   item waiting on verification.
