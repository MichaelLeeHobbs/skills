# Skills

**Agent skills across a range of topics. Mostly prose; the few scripts are small, dependency-free and tested.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
&nbsp;Works with Claude Code, Cursor, Codex, opencode, Windsurf, Gemini CLI and 70 other agents.

Installing a skill normally means copying a folder into your agent's skills directory and then letting
the agent do whatever the skill body tells it to. If that folder contains a script, one command just
bought you code execution from a repo you probably skimmed.

This repo keeps that small enough to audit. Almost every skill is prose only. A skill that needs a
deterministic job done (parsing a table, counting IDs) may ship a script, and only on strict terms: Node
ESM in the skill's own `scripts/` folder, Node built-ins only, no dependencies, no install step, no
network, and tests with fixtures beside it. Today only `srs` and `srs-verify` carry scripts. Read
those before you install them; everything else has no code to read.

## Install

```bash
npx skills add MichaelLeeHobbs/skills
```

That is the [`skills` CLI](https://github.com/vercel-labs/skills). It detects which agents you have and
copies the skills into the right place for each. To take one instead of all of them:

```bash
npx skills add MichaelLeeHobbs/skills --skill write-tests
```

Or read the markdown and copy what you want. Every skill is one file you can hold in your head, plus its reference docs and, for the few that have one, its `scripts/` folder.

### As a Claude Code plugin

The repo is also a Claude Code plugin marketplace with one plugin per group below, so you install only
the groups you use:

```bash
claude plugin marketplace add MichaelLeeHobbs/skills
claude plugin install mlh-engineering@michaelleehobbs
```

Each plugin is named `mlh-<group>`: `mlh-agent-workflow`, `mlh-clean-code`, `mlh-clean-room`,
`mlh-domains`, `mlh-engineering`, `mlh-github`, `mlh-operations`, `mlh-requirements` and
`mlh-thinking`. Plugin skills are namespaced by plugin, so `triage-card` runs as
`/mlh-engineering:triage-card`. To take new commits, run `claude plugin marketplace update michaelleehobbs`,
then `claude plugin update mlh-<group>@michaelleehobbs`, or turn on auto-update for the marketplace in
`/plugin`.

The prefix keeps these plugins from clashing with plugins of the same name from other sources, such as
the official marketplace or plugins synced from claude.ai. When two enabled plugins share a name, Claude
Code loads only one of them and skips the other.

#### Upgrading from the unprefixed names

Plugins installed before the rename keep their old names (`engineering`, `thinking` and so on), stop
receiving updates, and can still hide a same-named plugin from another source. Run `claude plugin list`,
note each `<group>@michaelleehobbs` entry, and replace each one, for example:

```bash
claude plugin uninstall engineering@michaelleehobbs
claude plugin marketplace update michaelleehobbs
claude plugin install mlh-engineering@michaelleehobbs
```

If you installed at project or local scope, add `-s project` or `-s local` to the uninstall, and in that
repo's `.claude/settings.json` change `<group>@michaelleehobbs` to `mlh-<group>@michaelleehobbs` under
`enabledPlugins`.

Restart Claude Code, then check that `/mlh-<group>:` offers every skill the group lists below (for
example `/mlh-engineering:triage-card`), and that `claude plugin list` reports no plugin as not loaded.

## The skills

Grouped by area. Different topics, no unifying theme beyond being useful.

### thinking

Reaching a decision. Nothing here touches code.

| Skill | What it does |
|---|---|
| `brainstorm` | Explore a problem you have not solved. You bring the problem and the goal, the agent brings the option space instead of running with its first idea. |
| `steelman` | Settle a binary design question that keeps getting deferred. Both positions argued at full strength, both tested against ground truth, judged on a rubric written before the arguing started. |
| `shape-plan` | Work an idea into an agreed plan in short loops with you, calling a debate or project skills when they earn it, then file it as one ticket or an epic with children, holding a run brief a fresh session can build from and labelled `plan-ready`. Changes no code. |
| `debate-plan` | Turn a vague ticket or idea into buildable work by having panels argue it: builders open and rebut, real users and guardians review, and the report comes back as a design, slices in build order and numbered decisions with defaults. Runs serially on an agent that cannot work in parallel. |

### engineering

Writing and reviewing code.

| Skill | What it does |
|---|---|
| `write-tests` | Write a test that would actually catch the bug it claims to cover. Covers the traps: vacuous assertions, tests that encode the bug, green from two cancelling faults, fixtures the product never produces. |
| `deep-code-review` | Exhaustive file-by-file review of a package or service. Splits the tree into disjoint slices so every file is actually read, then verifies the load-bearing findings against the source before reporting them. |
| `triage-card` | Judge a ticket before anyone builds it. Pins a revision, checks each claim in code, finds where the ticket's diagnosis is wrong, and records a verdict with file:line evidence on the ticket. |
| `cve-sweep` | Weekly CVE patch sweep of one repo. Counts CVEs from the audit, an image scan and the cloud registry, plans every bump to the latest LTS runtime, base image and dependencies with majors flagged, stops for review, then ships in at most three releases and counts again. Keeps a risk register with expiry dates and a ledger that checks last week's fixes reached production. |
| `batch-work` | Build several small tickets as one batch: a branch per ticket inside one batch branch, one review, one test run, one pull request. Keeps each ticket's state honest and checks the merge history proves it. |
| `open-card` | File one small ticket a fresh session can build from alone. Checks the claim in code at a pinned revision, looks for duplicates, stops at a size gate, and writes a one-slice run brief into the description before labelling it `plan-ready`. |
| `run-plan` | Build a `plan-ready` ticket or epic from its run brief: claims the tickets, builds the slices wave by wave (in parallel where your agent can), keeps the tickets and brief true, one review and one test run, and stops at open pull requests. |
| `find-work` | List what to work on next from the project's tracker on one screen: Easy (checked against the code), Quick questions, Risky, Plan it and Close these, numbered so you pick by number. Read-only until you pick. |
| `land-pr` | Land a teammate's pull request: one adversarial review, minor findings fixed on its branch with tests, updated with the base, checks green, merged and deployed where that is the route, ticket moved. Checks the pull request's diagnosis and history, not only its diff, and flags a wrong root cause to you; major rework goes back to the author. |
| `tracker-verbs` | The shared verb list (search, read, file, label, claim, link, close and the rest, plus pull request verbs: search, read, open, comment, merge) that every ticket and pull request step here is written in, with what each verb must guarantee and how to check it. A tracker layer maps the verbs onto one tracker. |

### clean-code

Gardening and weeding an existing codebase: finding what is duplicated, dead, drifted or bloated, proving it, and reporting what to cut.

| Skill | What it does |
|---|---|
| `clean-code-steward` | Start here. Surveys which clean-code skills apply to a repo, recommends the one or two to run next with a reason each, hands off the run, and keeps a shared ledger and scorecard of how each domain measures over time, from facts rather than grades. Every skill below appends one line to that ledger when it runs. |
| `find-reinvention` | Find helpers that do the same job under different code or names across a whole package. Builds a catalog of every named function with cheap workers and a proven bookkeeping tool, groups rows by job, judges each group from source, runs the copies side by side, and reports the behaviour differences as decisions. The catalog lives in the repo, so re-runs reuse it, track removed functions and show cleanup progress. |
| `optimize-comments` | Cut comments to the few an agent needs. Deletes by default: a comment stays only when it prevents a named mistake and states an outside fact, a deliberate oddity, a caller rule or a security limit, in a form that cannot drift. Strips doc comments that repeat types, narration, banners, commented-out code and claims about the repo's own speed, size or cost; keeps license headers, tool directives and published API docs. |
| `optimize-docs` | Audit the prose docs in a repository and make them smaller. Extracts every path, command, flag, symbol and link the docs claim and checks it against the repo, so prose gets graded on evidence instead of on how it reads. Deletes what the code already says, routes a real decision to a dated record, and refuses to create a new home for anything that failed the test. |
| `find-dependency-overlap` | Find direct dependencies that do the same job (two date libraries, two HTTP clients), count every import and call site, measure what each adds to the shipped bundle from the repo's own build, and recommend which to keep. |
| `find-token-drift` | Inventory every colour, spacing, radius, font size, shadow and z-index in source, cluster near-duplicates (colours by perceptual distance), and propose the token each cluster should use. No browser needed. |
| `find-dead-code` | Find code that is still wired in but never runs in production: routes, message handlers, jobs, feature flags and screens. A finding needs zero hits in logs, traces or analytics over a proven window and no outside caller. |
| `find-component-reinvention` | Find UI widgets built several ways (tables, badges, empty states, dialogs), group them by what they show, and prove how the copies differ by rendering each in the same states side by side. |
| `test-garden` | Rank slow tests by measured time times how often CI runs them, flaky tests by rerun cost, prove assertions that cannot fail by mutating the code under test, and group duplicated fixtures and helpers. |
| `pattern-census` | Count every site of each cross-cutting job (data fetching, error display, permission checks, logging), group the ways it is done, and measure how many follow the one way the repo's own conventions state. |
| `find-contract-drift` | Find hand-written copies of one data shape on client and server or across features whose fields drifted apart, and prove each drift with a field-by-field table. |
| `find-dead-css` | Crawl every route of a running app in each planned state and report a CSS rule as dead only when it never matched and no file references it, then prove the delete list by rebuilding without it. |
| `debt-ledger` | Inventory every TODO, FIXME, inline lint or type suppression and lint-baseline entry with its age and owner, and split a baseline's change into fixed, moved inline, deleted and hidden, so a shrink that is not a fix shows. |
| `triage-todos` | Judge each TODO and FIXME against its linked issue's state, the file's history since it was written, and the code as it is now, so markers that point at closed issues or deleted code get proposed for deletion with the evidence, and nothing is removed without approval. |
| `css-override-census` | Count CSS that fights itself: `!important` by cause, selectors reaching into a component library's internals, deep chains, specificity hot spots and the z-index ladder, then draft a small set of layers and tokens. |
| `theme-parity` | Render every screen in each theme, measure text contrast on the real colour pairs, find colours fixed to one theme, and report the few token edits that fix most failures, each proven by re-rendering. |
| `type-rhythm` | Measure the font sizes, weights and line heights each text role actually renders with, and whether spacing sits on the design scale, then list the off-scale values with the sites that set them. |
| `vocabulary-drift` | Find concepts that go by several names across code, schema, routes, UI text and docs, propose one canonical name per concept, and flag names that mean different things in different places. |
| `asset-garden` | Weed static assets: identical images and SVGs under different names, unused images and fonts, oversized files, and one meaning drawn by several icon families, each finding proven before it is reported. |

### requirements

Keeping a Software Requirements Specification (SRS) in the repo as the contract agents build toward. The
SRS README carries the format, so each skill works without the others installed. `srs` and `srs-verify`
ship Node scripts (built-ins only, tested with `node --test`).

| Skill | What it does |
|---|---|
| `srs` | Write and maintain `docs/srs/`: bootstrap it from an existing repo a few areas at a time, add or change requirements from a conversation or ticket, log requirements discovered during a build as Proposed, apply the developer's accept decisions with a dated change log, draft interface specs, split large areas into one file per sub-area without changing IDs, and keep cross-area rules, names and limits in one place each. `srs-lint` checks the format, file size, index-only area folders, copies left by moves, and decision-ID collisions, proves a move changed nothing (`--compare`), and lists parked rows (`--list deferred`). |
| `srs-debate` | Challenge the SRS with panels (a contractor hunting ambiguity, the customer, a tester, a domain guardian, a scope guardian) and return numbered findings per requirement ID with proposed rewrites and decisions with defaults, five at a time, re-checked against the current default branch before the report. Read-only until the developer approves. |
| `srs-verify` | Prove or disprove requirements from the requirement side: assume Not met, find the evidence its Verify method demands, and write verdicts to `trace.md`. `srs-coverage` maps IDs to test names first and rewrites the README summary. Never edits requirement text. |

### operations

Running things that are already live.

| Skill | What it does |
|---|---|
| `postmortem` | Write a blameless incident postmortem as a conversation, not a deliverable. Refuses to invent the timeline, detection story and severity, because you were there and the model was not. |

### agent-workflow

Directing the agent itself.

| Skill | What it does |
|---|---|
| `optimize-agent-instructions` | Audit and tighten any file that instructs an agent: a context file (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.cursorrules`), a skill, a command, a subagent definition. Sizes the cut by when the file loads, strips rationale that does not change behavior, and catches a description too vague to ever fire. |
| `hill-climb` | Improve something fuzzy (a screen, a prompt, generated code) as a scored loop. Freezes a metric or a judge rubric with anchors, measures the judge's noise floor, then keeps one change per round only if the score beats the noise. Blind judges, guardrails, and a gaming check. |
| `where-we-stand` | Check in on a session after time away. Rebuilds what it committed to, verifies each pull request, pipeline, deploy and ticket against live state, finds the steps only you can do, tidies what is safe and reports in one screen. "Everything is merged" is treated as a claim to check. |

### github

Tracker layers. Each maps the shared `tracker-verbs` onto one tracker, so the ticket skills above work on
it unchanged.

| Skill | What it does |
|---|---|
| `github-issues` | GitHub Issues and pull requests through `gh`. Labels `triaged`, `plan-ready` and `in-progress` carry status (no Projects board), assignees and a hidden comment marker carry claims, and native sub-issues and dependencies carry structure, with plain-text fallbacks on an older `gh`. |

### clean-room

Specifying a system you can observe but must not copy.

| Skill | What it does |
|---|---|
| `ui-feature-spec` | Reverse-engineer a live web page into a build-ready spec by operating it: scrolling, clicking, breaking forms on purpose, exercising every variant, reading the network. Captures behaviour exactly and describes appearance by intent rather than copying values. Needs browser control. |

### domains

Tied to one technology. Useful only if you use that thing.

| Skill | What it does |
|---|---|
| `oie-plugin-development` | Scaffold and build a plugin for Open Integration Engine or Mirth Connect. Maven layout, `plugin.xml`, server and admin-GUI classes, connectors, migrations, packaging and signing. Nine reference docs. |
| `oie-channel-code-review` | Review channel and code-template JavaScript before it deploys. The Rhino block-scoping trap that costs people days, E4X fields that are empty rather than null, scope-map leaks, and PHI heading for the logs. |

## The rules

One limit on code and three quality bars. The reasoning is in [AGENTS.md](./AGENTS.md).

1. **Scripts only on strict terms.** Node ESM under a skill's `scripts/` folder, Node built-ins only, no
   dependencies, with tests and fixtures that pass under `node --test`. Prose first.
2. **No agent-specific names.** No model names, no tool names, no `~/.claude` paths. A skill that names
   one agent is a skill that breaks on every other.
3. **Degrade gracefully.** A skill that wants eight parallel workers still has to do something useful on
   an agent that has none.
4. **Every skill ships its own check.** If a skill cannot tell you how you would know it worked, it is
   not finished.

## Credits

- `codebase-design` and `grilling` are [mattpocock's](https://github.com/mattpocock/skills). Not vendored
  here. Go get them from the source.
- The parallel-argument method in `steelman` owes a lot to Ousterhout's "design it twice".

## License

MIT. Copy them, fork them, put them in your company's repo. See [LICENSE](./LICENSE).
