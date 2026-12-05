---
name: land-pr
description: >-
  Land someone else's open pull request: review it adversarially, check its diagnosis, fix the minor
  findings on its branch, bring it up to date with the base, get its checks green, merge it, deploy when
  that is the route, move its ticket and tell the author what changed. Flags it to the user when it fixes
  the wrong cause, and sends it back to the author only for major rework. Use for "review PR <url>", "PR
  review <url>", "land this PR", "review, fix and merge <url>", "review Jason's PRs", or a brief that
  says to land a pull request. Works on any code host and tracker through the shared tracker and change
  verbs. NOT for the user's own pull requests, and not for auditing a whole service or package
  (deep-code-review).
---

# Land a pull request

The user hands you a teammate's open pull request (a URL, or a repository and number) or names a teammate
whose open pull requests to take. You take each one all the way: review, fix, update, merge, deploy where
that is the route, close out.

**Asking for a review is asking for this.** The user's request that names the pull request (or the
teammate) is their go-ahead to push fixes to its branch, approve it where the host requires an approval,
and merge it once it is green: the `merge-change` go-ahead for each pull request in that set. A merge that
deploys by itself (the base's pipeline ships every merge) is covered too. Only "review only", "don't
merge" or "don't push" in the user's words narrows it; then review, post the findings with
`comment-change`, and stop.

Steps use the shared [tracker verbs](../tracker-verbs/SKILL.md) and its change verbs (installed alone?
read `skills/engineering/tracker-verbs/SKILL.md` in github.com/MichaelLeeHobbs/skills). The project's own
rules (its agent context file, contributor guide, review or release skill) win where they differ.

## Handing it to another agent

One line, the user's own words quoted: `Land <pull request URL> with the land-pr skill: review, fix minor
issues, update with the base, merge when green[, then deploy]. The user said: "<their words>".` An agent
that cannot hand work on runs the skill itself.

Don't, in the hand-off or in the run:

- Don't brief "review PR <url>" as read-only ("don't push, comment or merge"). It cost three extra user
  turns on a clean pull request.
- Don't borrow own-PR rules ("merge only on the user's click", "don't rewrite the author's branch"). They
  block the fixes and hold the merge.
- Don't pass a go-ahead on later. A yes relayed from another agent may be refused, and the user has to say
  it again. Put the user's words in the hand-off.
- Don't write "no deploys" by default. Deploy when the user asked, or when deploying is how the repository
  ships a merge.
- Don't send a red lint or format check, a stale snapshot, a needed rebase or a conflict back to the
  author. Fix it.
- Don't stop after a clean review to ask whether to merge.
- Don't land a clean diff that fixes the wrong cause. One pull request cured failing chats by deleting the
  assistant's opening greeting for every model; the cause was one provider's model rejecting a
  conversation that opens with an assistant turn. Merging it would have made every model worse to work
  around one (step 3).

## 1. Take it in hand

- `read-change` it: description, author, branches, checks, conflicts, commits and diff. Closed, merged or
  a draft: report that and stop.
- A teammate's queue: `search-changes` for their open ones in the named repository. Land them one at a
  time, each after those it depends on (stacked on its branch, or "merge after #12"), otherwise oldest
  first. If your agent can run work in parallel, independent ones can go side by side.
- Check out its source branch in a separate working copy (a git worktree, or a fresh clone) so no other
  work in the checkout is touched.
- `read` its ticket for the goal and acceptance criteria, and `claim <key> mark-only`: the ticket stays
  the author's. No ticket: take the goal from the description, skip the ticket steps, and say so.
- Read the repository's agent context file and contributor rules; find its pre-merge checks (build,
  typecheck, lint, format, tests, snapshots or baselines) and how it deploys.

## 2. Review it

Use the repository's own review step if it has one. Otherwise one reviewer with a fresh context reviews
the diff once, adversarially, given the diff, the goal and the repository's rules, not your reading of the
change: correctness, missed criteria, broken rules, security and data handling, missing tests. If your
agent cannot start a fresh context, review in a separate pass from those three inputs alone, and say in
the final pull request comment that the review was not independent.

Check each finding against the code, and sort it: **fix** or **dismiss** (with the reason).

## 3. Check the diagnosis

A clean diff can still fix the wrong thing.

- **Verify the root cause.** Reproduce or trace the failure it claims to fix, and confirm the change
  removes the cause rather than hiding a symptom. If you can do neither (a production-only failure, no
  access), the diagnosis is unverified: say so in the final comment, and flag it if the next check also
  raises doubt.
- **Read the history of the code it changes:** log and blame of the touched lines, and the tickets and
  pull requests they link. Be suspicious when it removes or reverses behaviour added on purpose (above all
  as a fix for a similar problem), or changes shared behaviour (every model, tenant or caller) for one case.

When either check fails, don't fix it and don't send it back. Flag it to the user: what it does, what the
real cause looks like, who wrote the original code and why, and your pick (decline, redirect the author,
or an alternative fix). This stops landing even with clean code and green checks.

## 4. Send back only for major rework

Major rework is a wrong approach, a design or product change, or work bigger than the pull request (it
would double the diff, or touch an area the author has to decide). Then `comment-change` it with each
finding, where it is and what would make it mergeable, change nothing else, and report. When the call is
close, fix it yourself.

## 5. Fix and update

- Fix every **fix** finding on its branch, with a regression test wherever one can pin it, inside the pull
  request's scope and the repository's style.
- Update with the base: rebase when the repository allows a force-push to the branch, otherwise merge the
  base in. Resolve conflicts from both sides' intent; one that needs a product call is a stop.
- Run the pre-merge checks locally, autofix lint and format first, and regenerate snapshots or baselines
  the change moves (read each diff: it must show the intended change and nothing else).
- Before each push, `read-change`: still open, head unchanged. Force-push only with a lease on that head.
  If the author pushed meanwhile, review their new commits as in steps 2 and 3, then rebase your fixes
  onto them.
- Wait for the host's checks and fix what fails. One you cannot fix (an outside service, missing access, a
  failure that predates the pull request) is a stop.

## 6. Merge and deploy

- Merge with `merge-change` at the head you checked, when every check is green. A host with no checks:
  your local pre-merge run on that head is the gate, and the final comment says so. A required approval
  you cannot give is a stop.
- Deploy when the user asked or the merge is the repository's route to production (watch a pipeline that
  deploys on merge). A deploy the project marks as gated, or one needing a manual step the user owns (a
  secret, a migration, a flag), is a stop: say exactly what.
- Verify the deploy: the running build is the merge commit, its health check passes, and its logs show no
  new errors since it started.

## 7. Close out

- `comment-change` the pull request: what you fixed (with commits), what you dismissed and why, and how it
  was deployed and verified.
- Move the ticket as far as the project's rules allow (`close done`; a board that closes only after a
  verified deploy waits for step 6's check), then `release` it.
- List what the change left unfinished. Fix what can be fixed now; put the rest on at most one follow-up
  ticket (`file`, then `link` it to this one).

## When to stop for the user

At the stops the steps name, and otherwise only for a real decision: a diagnosis that fails step 3, a
product or design direction, a gated production change, a red check you cannot fix, or a manual step only
the user can do. Ask one question with your pick, and carry on with the rest of the set meanwhile.

## Check

Before reporting, for each pull request:

- Every review finding is fixed (with its commit and test, or why no test fits), dismissed (with the
  reason), or sent back; the diagnosis check shows the cause you traced and the history you read.
- Merged: a `read-change` after the merge shows it merged, and the merge commit is an ancestor of the
  base. Sent back or flagged: still open and unmerged, the comment or question on record.
- Deployed: step 6's evidence (build or commit, health result, log query and its window). A deploy you
  could not verify is reported as unverified, never as done.
- Run the [tracker verbs check](../tracker-verbs/SKILL.md#check) for every ticket and pull request write.

Report one line per pull request: merged and deployed, merged, sent back, flagged, or stopped, each with why.
