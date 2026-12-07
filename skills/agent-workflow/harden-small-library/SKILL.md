---
name: harden-small-library
description: >-
  Drive a small, narrow JavaScript or TypeScript library (roughly under 2K lines of source, a handful
  of public functions) toward near-perfect before a major or final release by repeating full review
  rounds until one finds no bugs. A round is a fresh-eyes code review, property-based fuzzing,
  type-level tests, mutation testing, a docs check and a packaging check, and every bug claim needs a
  failing test. Use for "harden this library", "get this package ready for 1.0", "review until clean",
  "make sure this is solid before the major release". NOT for a large or broad codebase (the loop may
  never end), a one-off review of a diff, or raising a score on something fuzzy (that is hill-climb,
  which keeps a change when a number rises; this one hunts bugs and stops when a round finds none).
---

# Harden a small library until a round comes back clean

Use this for a small library with a narrow scope that is about to get a major or final release. The parts of a round are written for a JavaScript or TypeScript package published to npm. For another language, map each part to that ecosystem's tools and show the user the mapping before the first round.

## Scope check first

Before starting, measure the library: lines of source (excluding tests), the number of exported functions and types, and runtime dependencies. If it is well past about 2K lines, has a broad API, or does I/O, networking or UI, warn the user before doing anything:

> This process repeats review rounds until one finds nothing. On a large or broad codebase an AI reviewer will almost always find something more, so the loop may never end. I suggest limiting it to one module, or capping it at a fixed number of rounds.

Go ahead only after the user picks a scope or a round cap.

If one of the six parts of a round cannot apply to this library (type-level tests for a library that ships no types), tell the user which part and why, and drop it only on their yes. List the dropped parts in every round report.

## Ground rules

- **Every bug claim needs a failing test.** Write the test first (for example vitest's `it.fails`, or a test that fails on the default branch), then fix the bug. Never report a bug you cannot reproduce.
- **Use fresh eyes.** Have each round done by a reviewer that did not write the code under review, especially when the last round added a lot of new code. If you can run a separate agent, give it the repository and the [One round](#one-round) section, not your notes on what changed. If you cannot, follow [If you cannot run a second agent](#if-you-cannot-run-a-second-agent).
- **Keep design opinions apart from bugs.** Report them separately, and do not let them keep the loop going.
- **Do not release without the user's go-ahead.** Merge a green PR only if the user has authorized merging.

## One round

Run every part the user did not drop against the current default branch:

1. **Code review:** a careful read of the whole source for correctness, edge cases, and mismatches between the code, the types and the docs.
2. **Property-based fuzzing** (fast-check or similar): throw hostile values at every public entry point. Include cycles, getters that throw, Proxies, huge or sparse arrays, odd prototypes, Symbols and self-references. Add consistency properties: two output paths agree, outputs are idempotent, a JSON round trip is stable, and raising a limit never loses data. Run them at 10 to 50 times the CI run count.
3. **Type-level tests** for the public API (vitest `expectTypeOf`, or tsd run under a checker that actually enforces it). Make sure CI fails when they fail: break one assertion on purpose, confirm the run fails, then revert it.
4. **Mutation testing** (Stryker or similar). Each surviving mutant is either an untested spot, which gets a test, dead code, which gets removed, or an equivalent mutant, which you note and move past. If you use per-test mode, check that it is not misreporting survivors.
5. **Docs check:** run every README and docs example, and check that each claim holds.
6. **Packaging check:** `npm pack`, then install the tarball and import it as ESM and CJS and from TypeScript under several module-resolution modes. Run `attw` (are-the-types-wrong). Check that bundled class names and similar details survive the build.

Write the round up as a short report. For each part, say whether it ran and what it covered: the files read, the properties and their run count, the type assertions checked, the mutants generated and the score, the examples run, the install and import combinations tried. Then list the findings, their severity, and which test proves each one.

A part that could not run has not passed, and neither has a part that ran over nothing (no properties, no mutants, no examples, no import combinations). If a tool is missing, an install fails or a runner crashes, fix the setup and run the part, or stop and tell the user what is blocked. A round with a part that did not run is incomplete, whatever the other parts found.

## The loop

1. Run a round.
2. If it found bugs, fix all of them in one PR together with their failing tests, plus tests for the mutation gaps. Get CI green and merge the PR if that is authorized. If it is not, ask the user to merge it before the next round. In a repo with no CI, run the full suite on the default branch yourself and say so in the report.
3. Run the next round on the new default branch. Look out for the same class of bug recurring (for example two output paths disagreeing about a limit), and add a property that checks for that whole class.
4. Stop when a full round finds no bugs. Only test gaps or equivalent mutants are OK. Land the tests that round added the same way as step 2. If the round changed the source (it removed dead code), it is not the last round: run one more.
5. If you reach the user's round cap first, stop and report the open findings. Do not call the library clean.

An optional step partway through: once the fuzz tests are in, do a readable simplification pass (not cryptic code golf). Check it with the full suite and a differential fuzz of the old build against the new one.

## If you cannot run a second agent

The fresh-eyes rule still holds. Only who runs the round changes.

1. Ask the user to run the round, or at least its code review, in a fresh session that has not seen the work. Give them the text to paste: where the repository is and the [One round](#one-round) section. Treat what comes back as bug claims that still need failing tests.
2. If the user declines or does not answer, run the round yourself and do the code review as a separate pass. Before you look at your own diffs or notes, read every source file from top to bottom with its types and docs, and write down findings as you go. Mark the round report "review not independent".

## Check before you call it clean

The library is clean only when all of these hold:

- The last round ran every part the user did not drop, and its report shows what each part covered.
- That round found no bugs and changed no source.
- Every bug fixed in an earlier round has a test that you saw fail before the fix and pass after it.
- The type-level tests and the new properties are on the default branch, and the full suite is green there (in CI, or run by you where the repo has none).

If one is missing, say which instead of reporting a clean round. When you do report it, name every part the user dropped, and say whether the last round's review was independent. If it was not, let the user decide whether to release on it or get an independent review first.

## Release

When a round comes back clean:

- Choose the version by semver. Dropping a runtime version or changing behavior people rely on means a major.
- Update the CHANGELOG with the breaking changes, and the README too if needed.
- Find out how the repo publishes (a tag-triggered workflow, npm trusted publishing or a token). Tell the user about any step only they can do, such as setting up a Trusted Publisher on npm or pushing a tag you are not allowed to push. Give them the exact command.
- Release only on the user's go-ahead.
