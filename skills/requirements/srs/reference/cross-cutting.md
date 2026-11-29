# Rules that cross areas

An SRS split by area drifts wherever one rule, one name or one limit belongs to several areas: each area
gets its own copy, a later decision changes one copy, and the others keep the old wording. These rules keep
every cross-area fact in one place, following [one rule, one home](one-rule-one-home.md).

## One rule, one home

Each rule lives in exactly one row, and other rows cite its ID in their Requirement text.
[One rule, one home](one-rule-one-home.md) is the rule, the citation form and the `near-duplicate` and
`cite-target` checks. The sections below apply it to the cases that keep producing copies.

## Per surface, or one rule for every surface?

When the same behaviour shows up in two areas (a media rule for posts, chat, direct messages and
comments), ask the developer before you draft: "Is this one rule for every surface, or does each surface
differ?"

- One rule: write it once, in the area that owns the behaviour (or a shared area such as `Content`), and
  have each surface cite it. A surface that differs gets its own row stating only the difference.
- Per surface: write each row to name its surface, so a reader sees the difference was chosen.

Asking costs one line. Not asking means a later ruling changes one surface and leaves the rest.

## Registries for names several areas use

Permission names, settings, roles and key glossary terms drift when each area writes its own: one
permission ends up with two names. Once a name is used in two areas, keep it in one registry and have rows
use the registered name.

- A registry is an area of its own with ordinary requirement rows (`PERM-REG-04 | The system shall
  provide the permission post.delete to moderators and administrators. | ...`), or for plain vocabulary a
  Glossary section in the SRS README. Each entry names the rows that use it in its source note.
- A settings registry gives each setting its name, default, allowed range and kind (per user, per site,
  per deployment).
- Before adding a name to a row, look it up in the registry. A new name gets a registry row in the same
  change.
- `srs-lint` does not check registries: recognising a name inside free text would need a token convention
  that writers skip. srs-debate's panels flag a name that is not registered or has two spellings.

## Limits: one sweep, one home, a reason for each

Limits scattered across areas, each with no stated reason, cannot be reviewed together and are easy to
leave out. Keep every limit as a row in one Limits sub-area (`LIM-...`, or a sub-area of the area that
owns them all), one limit per row, stating:

- what it caps, its default, and its allowed range;
- who can change it (nobody, an operator, an administrator);
- the reason, in the source note.

Every list or collection a user can grow (posts, followers, uploads, saved searches) needs a ceiling,
generous enough that real users never meet it, and settable by an operator (OWASP API Security Top 10,
API4:2023 Unrestricted Resource Consumption). Rows elsewhere cite the limit's ID instead of repeating the
number.

Run the limits sweep in bootstrap, after the first areas are accepted, and whenever srs-debate's Tester
finds a number with no home: list every limit the code, config and docs set, and every growable list
with no limit, then draft the Limits rows in one batch.

## Future ideas

- An idea that belongs to an existing area becomes a Deferred row in that area. Only the developer marks
  a row Deferred, so you draft it Proposed and say it is meant to be deferred.
- An idea for a capability that has no area yet gets its own area file, listed in the Areas section like
  any other, with its rows Deferred. When the developer schedules it, the rows move to Proposed or
  Accepted in place, and keep their IDs if the file is later merged into another area.
- Chores (rename a module, upgrade a library) are not requirements. They go to the issue tracker.
- List every parked idea on demand with `srs-lint docs/srs --list deferred`. Do not commit a generated
  list: it would be one more file every branch rewrites.
