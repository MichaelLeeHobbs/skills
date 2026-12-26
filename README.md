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
network, and tests with fixtures beside it. Today only `srs`, `srs-verify` and `youtube-transcript` carry
scripts. Read those before you install them; no other skill has code to read. The `evals/` folder
holds test harnesses that start agents and a browser to measure whether a skill change helps. It is
never installed with a skill, and you never need it to use one.

## Install

```bash
npx skills add MichaelLeeHobbs/skills
```

That is the [`skills` CLI](https://github.com/vercel-labs/skills). It detects which agents you have and
copies the skills into the right place for each. To take one instead of all of them:

```bash
npx skills add MichaelLeeHobbs/skills --skill postmortem
```

Or read the markdown and copy what you want. Every skill is one file you can hold in your head, plus its reference docs and, for the few that have one, its `scripts/` folder.

### As a Claude Code plugin

The repo is also a Claude Code plugin marketplace with one plugin per group below, so you install only
the groups you use. Add the marketplace once:

```bash
claude plugin marketplace add MichaelLeeHobbs/skills
```

Then run the line for each group you want:

```bash
claude plugin install mlh-agent-workflow@michaelleehobbs
claude plugin install mlh-clean-room@michaelleehobbs
claude plugin install mlh-media@michaelleehobbs
claude plugin install mlh-operations@michaelleehobbs
claude plugin install mlh-requirements@michaelleehobbs
```

Each plugin is named `mlh-<group>`. Plugin skills are namespaced by plugin, so `postmortem` runs as
`/mlh-operations:postmortem`. To take new commits, run `claude plugin marketplace update michaelleehobbs`,
then `claude plugin update mlh-<group>@michaelleehobbs`, or turn on auto-update for the marketplace in
`/plugin`.

The prefix keeps these plugins from clashing with plugins of the same name from other sources, such as
the official marketplace or plugins synced from claude.ai. When two enabled plugins share a name, Claude
Code loads only one of them and skips the other.

#### Upgrading from the unprefixed names

Plugins installed before the rename keep their old names (`operations`, `requirements` and so on), stop
receiving updates, and can still hide a same-named plugin from another source. Run `claude plugin list`,
note each `<group>@michaelleehobbs` entry, and replace each one, for example:

```bash
claude plugin uninstall operations@michaelleehobbs
claude plugin marketplace update michaelleehobbs
claude plugin install mlh-operations@michaelleehobbs
```

If you installed at project or local scope, add `-s project` or `-s local` to the uninstall, and in that
repo's `.claude/settings.json` change `<group>@michaelleehobbs` to `mlh-<group>@michaelleehobbs` under
`enabledPlugins`.

Restart Claude Code, then check that `/mlh-<group>:` offers every skill the group lists below (for
example `/mlh-operations:postmortem`), and that `claude plugin list` reports no plugin as not loaded.

An `@michaelleehobbs` plugin that `claude plugin list` shows but this README does not list is no longer
published here. Uninstall it with `claude plugin uninstall <name>@michaelleehobbs`.

## The skills

Grouped by area. Different topics, no unifying theme beyond being useful.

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
| `hill-climb` | Improve something fuzzy (a screen, a prompt, generated code) as a scored loop. Freezes a metric or a judge rubric with anchors, measures the judge's noise floor, then keeps one change per round only if the score beats the noise or, near the top, it wins a blind comparison. Asks for work you admire as the standard, and finds some if you have none. For a screen, settles desktop, phone or both first, and with both each must pass. Blind judges, guardrails, and a gaming check. |
| `harden-small-library` | Drive a small, narrow JavaScript or TypeScript library toward near-perfect before a major or final release. Repeats a full round (fresh-eyes code review, property-based fuzzing, type-level tests, mutation testing, a docs check, a packaging check) until one finds no bugs. Every bug claim needs a failing test, and a part that could not run, or ran over nothing, does not count as passed. Warns before starting on a codebase too large for the loop to end. |

### clean-room

Specifying a system you can observe but must not copy.

| Skill | What it does |
|---|---|
| `ui-feature-spec` | Reverse-engineer a live web page into a build-ready spec by operating it: scrolling, clicking, breaking forms on purpose, exercising every variant, reading the network. Captures behaviour exactly and describes appearance by intent rather than copying values. Needs browser control. |

### media

Getting usable text out of media.

| Skill | What it does |
|---|---|
| `youtube-transcript` | Get a YouTube video's captions as clean prose, timestamped lines or JSON. The agent downloads the caption track with yt-dlp; the bundled script, which reads local files only, picks the best track for the language, drops auto-caption repeats and adds the title, channel and length. |

### Open Integration Engine and Mirth Connect

The OIE channel code review and plugin development skills live in their own repo,
[MichaelLeeHobbs/oie-agent-skills](https://github.com/MichaelLeeHobbs/oie-agent-skills).
If you installed `mlh-domains@michaelleehobbs` (or the older `domains@michaelleehobbs`), replace it:

```bash
claude plugin uninstall mlh-domains@michaelleehobbs
claude plugin marketplace add MichaelLeeHobbs/oie-agent-skills
claude plugin install mlh-oie@oie-agent-skills
```

## The rules

One limit on code and three quality bars. The reasoning is in [AGENTS.md](./AGENTS.md).

1. **Scripts only on strict terms.** Node ESM under a skill's `scripts/` folder, Node built-ins only, no
   dependencies, with tests and fixtures that pass under `node --test`. Prose first. The one other place
   for code is `evals/`, which is never installed.
2. **No agent-specific names.** No model names, no tool names, no `~/.claude` paths. A skill that names
   one agent is a skill that breaks on every other.
3. **Degrade gracefully.** A skill that wants eight parallel workers still has to do something useful on
   an agent that has none.
4. **Every skill ships its own check.** If a skill cannot tell you how you would know it worked, it is
   not finished.

## Credits

- `codebase-design` and `grilling` are [mattpocock's](https://github.com/mattpocock/skills). Not vendored
  here. Go get them from the source.

## License

MIT. Copy them, fork them, put them in your company's repo. See [LICENSE](./LICENSE).
