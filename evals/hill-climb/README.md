# Hill-climb evaluation harness

Tests whether a change to the `hill-climb` skill makes the skill produce better interactive screens. It is not part of any skill and is never installed with one.

It answers two questions stills cannot: what it is like to use a screen, and whether its features fit the job.

## Parts

| File | What it does |
|---|---|
| `drive.mjs` | Opens a screen in headless Chrome and works it like a person: look, click, type, drag, scroll. Logs every action, and marks the ones that did nothing or that a field refused. Can open a copy of a signed-in browser profile, for a screen behind a sign-in. Network off unless asked: every request goes to a proxy that refuses it, IP addresses and loopback included, except the screen's own local address. A climb's copy has no network flag, opens only files inside the climb's own folder, and serves them from that folder over a local server, so a page cannot load or go to a file outside it. |
| `walk.mjs` | Sends a first-time user through a task on a laptop and on a phone, and writes an evidence bundle: stills, the action log, counts and the user's own account. One more walk, on a tablet, is written beside the bundle's evidence, where no judge sees it. |
| `judge.mjs` | Blind judges over those bundles. `pair` compares two versions, `score` applies the frozen rubric and measures its noise, `features` weighs each feature against the needs in the brief. |
| `climb.mjs` | Runs one climb: a fresh agent follows one version of the skill on one task, in an empty folder with no network. |
| `arms/<name>/` | What each version changes: `edits.json` against the current `SKILL.md`, plus any extra reference file. `baseline` is the skill as it is. |
| `climb-tools/` | What every climb gets beside the driver: the same stills every time, and a check that the page is one self-contained file. |
| `draft.mjs` | Has a small model write a task's starting draft from its brief and facts. |
| `rubric.md` | The frozen rubric. The same five criteria for every task. |
| `tasks/<id>/` | `brief.md` (the job and its numbered needs), `facts.md`, `start.html`, and two goal lists, each with its own user. `walk.json` is held out: only finished screens are walked with it, and no climb sees it. `practice.json` is for judges inside a climb. |
| `harness.test.mjs` | Tests for all of it, with no model calls. Fails when there is no browser. |

Needs Node 22 or later, Chrome or Edge, and the `claude` command signed in. No packages.

## Tasks

| Id | Screen | Role |
|---|---|---|
| `payback` | When does a computer pay for itself against a hosted AI model | phase 1 climb |
| `speed` | Feel how fast a model answers on a computer, two side by side | phase 1 climb |
| `retire` | Which countries would these savings last in | phase 1 climb |
| `poster` | Make and print a seasonal produce poster | held out: climbed only in a confirm step, by the baseline and the arms that passed the screen step |
| `transfer` | Send money abroad in steps: amount, payment, recipient details, review | phase 2 climb: tool, form |
| `stockroom` | A parts list worked as a table: filter, sort, edit in place, change many, undo | phase 2 climb: tool, data table |
| `rota` | Plan a week of classes on a calendar by dragging, with clashes shown | phase 2 climb: tool, drag |
| `invoice` | Write an invoice: customer, priced lines, tax by rate, deposit, send | phase 2 climb: tool, business data entry |
| `floods` | A long data-journalism explainer with navigation | phase 2 climb: information page |
| `reservoirs` | A dashboard of reservoir levels, read at a glance | phase 2 climb: information page |

All names and figures in the tasks are made up. Each task has one real, shipped screen as its quality bar, its exemplar. Those belong to other people: their copies, and the goal lists that walk them, stay out of this repository, and no climb is shown them.

## Exemplars

An exemplar is walked like a finished screen, with its own copy of the task's goal list rewritten for its data, and with the network on. A pair judgement against it takes `--exemplar`, which marks the result advisory: the judges named most phase 2 exemplars from screenshots alone, so a win rate against one is not a verdict. The live exemplars also cannot run the tasks: they stop at a sign-up, or hold other data than the brief needs, so judges reading the brief mark them down. An exemplar is a reference for the owner's blind sense of look and feel, and no result stops on how often a climb beats one.

```
node evals/hill-climb/walk.mjs https://example.com/tool --net --task <exemplar goals.json> --out bundles/ex
node evals/hill-climb/judge.mjs pair bundles/a bundles/ex --exemplar --task evals/hill-climb/tasks/<id>/brief.md --out a-ex.json
```

### Screens behind a sign-in

Some exemplars are reached only through an account. A person signs a dedicated browser profile in once, by hand, and walks then use it:

```
node evals/hill-climb/drive.mjs signin <profile folder> <sign-in url>
node evals/hill-climb/walk.mjs <screen url> --net --profile <profile folder> --task <goals.json> --out bundles/ex
```

`signin` opens an ordinary browser window with no debugging port, so nothing typed there reaches the harness or a log. It runs only from a terminal, never inside a climb. Each walk opens a copy of the profile and deletes it at close, so walks never change the profile and several can run at once. The copy leaves out saved passwords and autofill, and a walk never sees what a password field holds. When the site signs the profile out, run `signin` again. Keep the profile outside the repository, use an account made for this with nothing in it you would mind a walker changing, and close the sign-in browser before a walk: a profile open in a browser is refused.

## Use

```
node evals/hill-climb/climb.mjs payback --arm baseline --out climbs
node evals/hill-climb/walk.mjs final.html --task evals/hill-climb/tasks/payback/walk.json --out bundles/a
node evals/hill-climb/judge.mjs pair bundles/a bundles/b --task evals/hill-climb/tasks/payback/brief.md --out a-b.json
node evals/hill-climb/judge.mjs score bundles/a --task evals/hill-climb/tasks/payback/brief.md --out a-score.json
node evals/hill-climb/judge.mjs features bundles/a --task evals/hill-climb/tasks/payback/brief.md --out a-features.json
node --test evals/hill-climb/harness.test.mjs
```

The model names default to aliases, which move to a newer model over time. To compare runs, pin full ids: `--model` on `climb.mjs`, `walk.mjs` and `judge.mjs score` or `features`, `--models <id>,<id>` on `judge.mjs pair`, and `ANTHROPIC_DEFAULT_OPUS_MODEL` and `ANTHROPIC_DEFAULT_SONNET_MODEL` in the environment for the agents a climb starts by alias. A climb that is carried on keeps its model. Each ledger row lists the models a run really used.

Give every arm in a comparison the same `--refs <folder of stills>`, or none. The skill asks for references, and a climb has no network to find any.

The `pairwise` arm of phase 2 is now part of the skill, so `baseline` includes it, and scores from phase 2 do not compare with a new baseline. To rerun phase 2's arms, use commit `0e34b98`.

Add `--ledger costs.jsonl` to any of them to record what each call cost. Keep bundles and results out of the repository.

## How to read the results

- **A walk is one person's path.** The walker is a model and takes a slightly different path each time. A missed goal, a dead end or a refused value is evidence. Two clicks more or less is luck. `walk.mjs --repeat <n>` walks the laptop and the phone n times each with separate walkers and gives the judges every walk, so a snag only one walk hit reads as luck. The stills and the screen text come from the first walk. Walk everything you compare with the same `--repeat`: a pair walked a different number of times is refused, and rubric scores from different repeats do not compare.
- **The tablet walk is reported beside the score, never in it.** The rubric is frozen and speaks of two sizes, laptop and phone, so a third size in the evidence would change what a score means. Every screen gets one tablet walk, whatever `--repeat` says. A tablet walk that did not finish says so at the top of `tablet.md`: leave it out, or run it again with `--only tablet`. Compare arms on the rest by counting over all their screens: goals reached, dead ends, and controls that `desktop-start.txt` and `phone-start.txt` list and `tablet-start.txt` does not. A climb is not told about this size.
- **The log and the user are kept apart.** Counts marked "log" come from the page. Moments marked "user" are the walker's own words. The walk's result also lists, per goal, any `expect` pattern from `walk.json` the page text did not match. That list never reaches the judges: a screen may say the right thing in words the pattern does not know, so check it by hand before you rely on it.
- **Practice goals and scoring goals are kept apart.** A climb may fix whatever its own judge complains about. It counts as better only when the gain holds on goals that it never saw.
- **A pair verdict counts only when it is stable.** Two models judge in both orders. A model that changes its pick with the order counts as split, and the panel agrees only when both models are stable and pick the same version.
- **The overall pick is the result; the four lines explain it.** Both can come out "same", which is worth half a vote to each side.
- **A pick gives a direction, never a size.** All four judgements took a side on a pair that a person had called the same. Judges also say whether the difference is clear or slight, and on known pairs they said clear only when something worked worse. Better looks and less clutter came out slight even where the person saw an improvement, so the size of those is for a person to say.
- **Why "same" exists.** When the judges had to pick a side on every line, the overall winner won all four, whatever the real difference was. Allowed to say "same", they put the votes on the line where a defect had been planted.
- **On complex screens the pair panel is advisory.** In the phase 2 pilot the panel picked the later version in all eight of the owner's blind pairs, including three the owner called the same, and agreed with the owner on five. Arms are compared on rubric scores, with the owner's blind picks on a sample of about eight pairs per wave.
- **A score change smaller than the noise floor is not a change.** The floor is the spread of three scores of the same bundle, and never under 0.3.
- **The walker cannot judge looks, and the judges do not touch the screen.** Motion, sound and how it feels under the finger are for a human.
