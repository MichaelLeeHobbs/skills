---
name: hill-climb
description: >-
  Improve something fuzzy (a UI, a prompt, generated code, copy, a layout) by turning it into a scored
  loop: freeze a metric or a judge rubric, calibrate the judge, then make one change per round and keep it
  only if the score rises past the noise. Use for "hill climb this", "iterate until it scores 8",
  "make this look like the reference", "loop on it with a judge", "keep improving until it plateaus".
  NOT for a bug with a known fix, a one-shot edit, or a choice between two designs (that is a debate).
---

# Hill climb

One prompt and a hopeful look is a coin toss. A climb is a loop with a number in it: change one thing,
measure, keep it only if the number went up by more than the measuring stick wobbles.

## Gate: can it be scored?

The climb is only as good as its score. Before anything else, name what "better" means in a form two
people could apply and get close to the same number.

- **A deterministic metric wins every time**: tests passing, a benchmark, bundle size, a pixel diff
  against a reference image, an accessibility audit, an eval set's accuracy. Use one when it exists.
- **A judge** (an agent scoring evidence against a rubric) is for qualities with no metric: how a
  screen looks, whether copy reads well, how idiomatic code is.
- If you cannot write either, stop. Ask the user what a good result looks like and get references.
- If the starting version already scores near the top, there is no room to see a gain. Climb something
  else, such as its cost or speed, or stop.

## Phase A: frame (frozen before round 1)

1. **Target sizes.** For a screen only. Other work skips this step. Ask whether it is for desktop, phone or
   both. If the request makes that clear, say which you are using instead of asking. If nobody can be asked,
   state your assumption in the report. Capture and judge only the target sizes. With both, each gets its own
   score and each must pass: [reference/target-sizes.md](reference/target-sizes.md).
2. **Score.** The metric, or a rubric of 3 to 6 criteria, each with anchors that say what a 3, a 6 and a
   9 look like. "Spacing matches the reference within a few pixels" is a criterion. "Polished" is not.
   Add an anchor for a 10: open the references and write down, for each criterion, what the best of them does
   that an ordinary good version does not. A 10 is as good as that, in a way that suits this subject.
   The judge brief template is in [reference/judge-brief.md](reference/judge-brief.md).
3. **Evidence.** What the judge sees each round: screenshots at the target sizes in named states, test
   output, a diff, the rendered text. Same capture, same settings, every round. Take inputs from real use first,
   then from reported problems, then write some by hand. Invent the rest only to fill a gap you can name.
4. **Held-back evidence.** Inputs, user goals or states that the climb is never shown. With
   many cases, split them at random into a climb set and a held-back set. With a single screen or page,
   write a second set of goals or states for it. Without this, a climb learns its own test. A metric
   that covers the whole thing, such as bundle size, needs none. If a judge scores the climb and nothing
   can be held back, tell the user that the final score shows a direction and proves no gain.
5. **References.** The target the judge compares against, when there is one: mockups, screenshots of the
   product you are matching, a gold answer. With no target, use two or three excellent finished pieces of the
   same kind on other subjects. They set the standard. They are not a template to copy.
   Ask the user for ones they admire. If they have none, find some, and say which you used. Keep them out of
   the repository and never publish them: they are other people's work. How, and what to do when you can't:
   [reference/getting-references.md](reference/getting-references.md). A climb scored only by a metric needs none.
6. **Guardrails.** Things that must not regress whatever the score does: tests, type checks, build,
   behaviour the user named. A round that breaks one is rejected without being scored.
7. **Stop rule.** Target score, round budget, and a plateau rule (for example, stop after 3 rounds in a row
   with no accepted change). With two target sizes, both must reach the target score.

Show the frame to the user and get a yes. If nobody can be asked, carry on and put the frame in the report.
Changing the rubric mid-climb resets the baseline.

## Phase B: calibrate the judge

Skip this only for a deterministic metric. A judge you have not calibrated produces numbers, not a score.

1. **Noise floor.** Score the unchanged baseline 3 times with fresh judges. The spread is the noise
   floor. A gain smaller than it is not a gain.
2. **Range.** Score the reference (it should land near the top) and a deliberately damaged copy (it
   should land low). If the judge cannot separate them by several noise floors, rewrite the anchors and
   calibrate again.
3. Record the baseline as the mean of the three scores. Score the held-back evidence the same way.
4. **Judge and builder differ.** Use a different model for the judge than for the changes if you have one,
   because a model tends to prefer its own style. If you have only one, say so when you hand back.
5. **People.** If the user has already judged some examples, score those too. Where the judge and the user
   disagree, read its reasons: that is how you find a vague anchor.

## Phase C: climb

Checkpoint the starting state in version control. Then, each round:

1. **Pick the target.** Read the last judge's lowest criterion and its stated reasons. Work on that, and
   fix the cause: wording copied from a failed case into the work passes that case only.
2. **Make one focused change.** One idea per round, so a score change can be traced to a cause. If you can
   run work in parallel, try 2 to 4 different candidates for the same criterion and keep the best one
   (a small beam). Each candidate starts from the current best, not from another candidate, in its own
   working copy, and its brief carries the block from
   [isolated-agent-rules.md](reference/isolated-agent-rules.md).
3. **Check guardrails.** Any failure: revert, log it, next round.
4. **Capture evidence** exactly as framed.
5. **Judge blind.** A fresh judge each time, given the rubric, references and evidence only. It does not
   see the previous score, the change description or the round number, because each of those pulls the
   score toward a story.
6. **Decide.** Accept if the score beats the current best by more than the noise floor and no criterion
   is below its own best accepted score by more than the noise floor. Comparing with the last version only
   would let a criterion sink a little every round. Otherwise revert. Checkpoint every accepted change.
   **Near the top of a judged climb, compare instead.** Scores bunch up there and stop telling good from better. Once the total,
   or the criterion you are working on, is above 8 in the current best, accept a change only when it wins a
   blind comparison against the current best in both orders. The brief is in
   [reference/compare-brief.md](reference/compare-brief.md). The scores still say what to work on, and the
   floors on the other criteria still hold.
7. **Log one row**: round, change, per-criterion scores, total, accepted or reverted, and why.

With a held-back set of cases, score it each round too, and accept only if both sets rise past their noise.
Near the top the comparison decides, and the held-back score must not fall by more than its noise.
Use its score alone: never read its failures. With a single screen or page, the held-back check is in
[Guarding against gaming](#guarding-against-gaming).

**After 2 flat rounds in a row**, do not just try again. Sort what the judges still complain about by cause:
a real gap, a vague anchor, a fault in the evidence or its capture, a structure that small changes cannot
fix, or noise. Only the first is worth another round as it stands.

Tell the user the score line every few rounds (for example, 6.1, 6.4, 6.4, 7.0) so they can stop you.

## Council (optional, for high stakes or a stubborn plateau)

Score each round with 3 judges, on different model families if you have them, and use the median. When
the judges disagree by more than twice the noise floor, read their reasons before accepting: the
disagreement usually points at a vague anchor.

## Guarding against gaming

A loop optimises what is measured, not what was meant. Watch for changes that move the score while
making the thing worse: text that flatters the rubric's words, hidden elements, a screenshot cropped to
the good part, a test weakened to pass. Every 5 accepted rounds, and at the end, have one judge that has
never seen the rubric compare the baseline and the current best side by side and say which is better and
why. Give it the held-back evidence for both, and let it answer "no difference". Take only its verdict
into the climb, and save its reasons for the user, so the held-back failures never steer a change. If it does not prefer the
current best, the climb has fitted its own evidence or its own rubric: go back to the last version that
passed this check, and show the user.

## Phase D: confirm and hand back

1. Re-score the best version 3 times with fresh judges, on the climb's evidence and on any held-back
   evidence. The climb counts only if each mean beats its baseline by more than the noise floor. If
   one does not, recommend keeping the original. With two target sizes, a size that began under the target score
   can count by itself: see [reference/target-sizes.md](reference/target-sizes.md).
2. Show the user baseline and final evidence side by side, the score line, and the log. Name the references
   and the target sizes. With two sizes, say for each whether it reached the target score.
3. Leave the accepted changes as checkpoints the user can read one by one, and say what the next round
   would have tried.

## If you cannot run separate agents

Judge in a separate pass that starts from only the rubric, references and evidence. Write the score
before you re-read the change you made. Calibrate harder: 5 baseline scores instead of 3, because a judge
that shares your memory of the change is noisier. Near the top, make the blind comparison in two such
passes, one in each order. If you cannot view images, climb only on deterministic
metrics, and say so rather than judging screenshots you cannot see.

## It is working if

The final confirmed mean beats the baseline mean by more than the noise floor, on the climb's evidence and
on any held-back evidence, every guardrail passes, the never-saw-the-rubric judge prefers the final version,
and the log explains each accepted step with a change a reader can find in the checkpoints.
