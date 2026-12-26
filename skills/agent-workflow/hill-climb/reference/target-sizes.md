# Target sizes

For a climb on a screen. One score over a desktop and a phone can hide a phone version that is hard to use, so
settle the sizes first and score each on its own.

This step and the two scores have not been tested. They come from a person finding high-scoring screens that were
hard to use on a phone.

## Settle the target

- **Ask** before you capture anything: "Is this for desktop, phone or both?" Ask for references in the same
  message ([getting-references.md](getting-references.md)).
- **The request already says**: "a page for our field staff's phones" is phone. Say which target you are using and
  carry on. Do not ask.
- **Nobody can be asked**: use what the work shows, such as a brief that says where people open it. If it shows
  nothing, assume both. State the assumption in the report.

Capture desktop at 1280 by 800 and phone at 390 by 844 with touch on, unless the user or the product names other
sizes. Write the sizes in the frame. If you cannot capture one of two target sizes, say so and climb on the other.
If you cannot capture any, climb only on a deterministic metric, or stop if there is none, and tell the user. Never
report a size you did not capture as passed.

With one target, that is all: capture, judge and report that size, and every rule reads as written.

## With both

Each judge sees the evidence for both sizes and scores every criterion once for each, with the answer shape in
[judge-brief.md](judge-brief.md). From those scores:

- **A criterion's score** is the mean of its desktop and phone scores.
- **The total** is the mean of the desktop score and the phone score.
- **Keep or revert** uses those two, exactly as written: the noise floor, the floors on the other criteria and the
  switch to comparing above 8. A blind comparison shows both sizes of both versions and gives one answer.
- **What to work on** is the lowest criterion at the size with the lower score. A change that helps only one size
  moves the total by half as much, so make it big enough to show past the noise floor.
- **The target score** is reached when the desktop score and the phone score of the same version both reach it. The
  total does not count here. A 9 on desktop and a 6 on a phone is not a 7.5 that passes. It is a phone version
  that fails.
- **Confirming it**: when you re-score the best version, take the mean of the three desktop scores and the mean of
  the three phone scores on the climb's evidence. If either is under the target score, the climb is not finished.
  Go on if the round budget and the plateau rule allow.
- **Room to climb**: there is room while either size is under the target score, however high the total.
- **Whether the climb counts**: fixing one weak size can leave the total inside the noise floor. The climb still
  counts if a size that began under the target score beat its own baseline by more than its own noise floor, and the
  other size did not fall by more than its own. A size's noise floor is the spread of its three baseline scores.
  Check this on any held-back evidence too.
- **Stopping short**: the round budget and the plateau rule still end the climb. Report it as stopped short, with
  the size that did not pass, its score, and what its judges still complain about.

## Check

The report names the target sizes and says whether the user chose them, the request made them clear, or you
assumed them. Every size it calls passed has a confirmed score of its own at or above the target score.
