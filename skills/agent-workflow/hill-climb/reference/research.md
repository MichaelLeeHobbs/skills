# Research: why a climb plateaus at polished-average

Background for a planned revision of this skill (stage 1 of MichaelLeeHobbs/software-factory#137). It is evidence and a test plan, not instructions. The round that followed was smaller than the plan and used screens only. Its result comes first.

Every linked source was opened on 2026-12-08, most at abstract level. Evidence labels: **strong** (peer-reviewed or replicated, with numbers), **medium** (one solid study, or strong evidence from a neighbouring domain), **thin** (one preprint, an essay, or inference). No study found tests an edit-and-score loop on subjective work, so every "for this skill" paragraph is an inference that stage 2 has to test.

## What was measured, December 2026

- **What was compared.** The skill as it was, against two changed versions: `pairwise`, and `pairwise` plus divergent whole drafts. Each climbed seven screen tasks twice, 42 climbs in all. Finished screens were scored on a frozen ten-point rubric.
- **Result.** `pairwise` scored 0.49 points higher (standard error 0.16) and lost one task of seven. With divergent drafts added, the gain over the old skill was 0.56 (standard error 0.08). That is a tie with `pairwise`, and it cost 71% more a climb. `pairwise` went into the skill: the anchor for a 10, references when there is no target to match, and the blind comparison near the top.
- **What the gain depended on.** Every `pairwise` climb was also given stills of two excellent shipped screens, and the old skill was given none. No run separates the wording from the references.
- **Not tested.** References that the user or the agent picked, climbing without any, settling the target sizes first, a score for each size, and any work that isn't a screen. The measurement says nothing about them.

Numbers by task: [results](https://github.com/MichaelLeeHobbs/skills/issues/68#issuecomment-8080207327), and [the owner's blind picks](https://github.com/MichaelLeeHobbs/skills/issues/68#issuecomment-8082700392).

## 1. Typicality bias and mode collapse

**Known.** Human preference data favours typical text: across 6,874 correctness-matched answer pairs, raters picked the answer a base model found more likely 52 to 61% of the time ([Zhang et al. 2025](https://arxiv.org/abs/2510.01171); thin, one preprint and likelihood is a proxy). Preference tuning cuts output diversity ([Kirk et al. 2023](https://arxiv.org/abs/2310.06452)). People who write with a preference-tuned model produce text more alike than people who write alone ([Padmakumar and He 2023](https://arxiv.org/abs/2309.05196); [Doshi and Hauser 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11244532), randomized, 293 stories, each story rated better and the set more similar; strong, but across writers, not inside one loop). On the judge side, LLM judges score low-perplexity text higher than humans do, whoever wrote it ([Wataoka et al. 2024](https://arxiv.org/abs/2410.21819); medium), and pick model-written over human-written text more often than human raters do ([Laurito et al. 2025](https://arxiv.org/abs/2407.12856); mechanism disputed). Non-expert readers rated model-written poems above famous poets' because they were easier to read ([Porter and Machery 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11564748), d = 0.67). One countermeasure has numbers: asking for five answers with stated probabilities ("verbalized sampling") raised creative-writing diversity 1.6 to 2.1 times at similar quality, more on larger models (Zhang et al.; thin). Temperature barely moves novelty ([Peeperkorn et al. 2024](https://arxiv.org/abs/2405.00492)).

**For this skill.** The issue's theory holds up, with indirect evidence on the judge side. "Keep it only if the score rises" filters out edits that are better but unfamiliar. One edit per round is one draw from the collapsed mode, so ask the generator for several approaches with probabilities and build from the unlikely ones. Force the difference before judging: a judge that picks its favourite of N concentrates on its own mode.

## 2. Judge biases

**Known.** Position: a strong judge kept its verdict under an order swap only 65% of the time ([Zheng et al. 2023](https://arxiv.org/abs/2306.05685)), and position bias grows as the quality gap shrinks, which is the top of a climb ([Shi et al. 2024](https://arxiv.org/abs/2406.07791), 15 judges, 22 tasks; strong). Pairwise judging is no cure: with a distractor feature present, pairwise preferences flipped in about 35% of cases against 9% for absolute scores ([Tripathi et al. 2025](https://arxiv.org/abs/2504.14716); medium), and length and confident tone sway pairwise verdicts more ([Jeong et al. 2024](https://arxiv.org/abs/2406.12319)). Controlling for length raised a win-rate metric's correlation with human rankings from 0.94 to 0.98 ([Dubois et al. 2024](https://arxiv.org/abs/2404.04475)). Provenance: with the text held constant, a "written by a human" label shifted 13 model evaluators by 34 points and humans by 14 ([Haverals and Martin 2025](https://arxiv.org/abs/2510.08831); preprint). Creative quality: on 48 stories and 14 expert tests, no LLM judge correlated positively with expert writers ([Chakrabarty et al. 2024](https://arxiv.org/abs/2309.14556); strong, fiction only), and LLMs and non-experts rate model stories higher on novelty where experts rate them lower ([Ismayilzada et al. 2025](https://arxiv.org/abs/2411.02316)). Absolute scores have their own biases, including the score shown on a reference ([Li et al. 2025](https://arxiv.org/abs/2506.22316)).

| Bias | Pairwise | Reference anchoring | Fix with evidence |
|---|---|---|---|
| Score compression at the top | removes it | no evidence | compare, do not rate |
| Position | adds it | not applicable | both orders, a split counts as a tie |
| Length, confident tone | worse | untested | cap or match length |
| Familiarity, self-preference | no evidence | no evidence | decomposed criteria (section 8), a human |
| Provenance, fame | untested | untested | strip names, brands, labels |

**For this skill.** Keep blind absolute scores for diagnosis (which criterion is weakest) and for the floor. Near the top, where scores compress, decide by pairwise comparison in both orders with length matched and identifying marks stripped. LLM judges are weakest on the quality the issue wants (distinctive, surprising), so that judgement needs a human.

## 3. Local versus divergent search

**Known.** Single-lineage refinement plateaus. The first refinement round gives most of the gain ([Madaan et al. 2023](https://arxiv.org/abs/2303.17651)), and over 10 rounds a model's own score kept rising while human scores stayed flat ([Xu et al. 2024](https://arxiv.org/abs/2402.11436); medium, the closest analogue to this loop). Populations beat greedy where it was measured: choosing parents from a Pareto front scored 61.3 against 54.9 for always-take-the-best in prompt optimisation ([Agrawal et al. 2025](https://arxiv.org/abs/2507.19457); medium, objective metrics), and in program search hill climbing "starts strong" then stalls, rejecting near-duplicate candidates helped, and an LLM novelty judge added little ([Lange et al. 2025](https://arxiv.org/abs/2509.19349)). Island restarts exist because single runs get stuck ([Romera-Paredes et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10794145)). Quality-diversity search keeps the best of each kind along chosen axes ([Mouret and Clune 2015](https://arxiv.org/abs/1504.04909)) because objectives can be deceptive ([Lehman and Stanley 2011](https://gpbib.cs.ucl.ac.uk/gp-html/Lehman_2011_EC.html)), but a diversity axis unrelated to quality did worse than plain fitness ([Pugh et al. 2016](https://www.frontiersin.org/articles/10.3389/frobt.2016.00040/full)). In the one LLM-judged creative-writing test, an archive beat quality-only search on human ratings (0.77 against 0.65) but barely beat a fixed few-shot baseline at 0.767 ([Bradley et al. 2023](https://arxiv.org/abs/2310.13032); medium). Not found: an equal-budget comparison of fresh drafts against more polishing on subjective text.

**For this skill.** A beam of edits to one criterion from one parent is the narrowest kind of breadth. Add whole-draft divergence: 3 to 4 versions that differ in approach (structure, angle, audience), at the start and again when 2 rounds in a row fail to beat the noise floor. Drop near-duplicates, refine the best one or two, and keep the best of each approach instead of a single incumbent. Cap divergence at about a quarter of the budget. Expect little from more than 4 drafts.

## 4. Rubrics that reward the exceptional

**Known.** Human comparative judgement reaches reliability 0.7 at 10 to 14 comparisons per item and 0.9 at 26 to 37 ([Verhavert et al. 2019](https://research.vu.nl/en/publications/a-meta-analysis-on-the-reliability-of-comparative-judgement/), 49 assessments; [Kinnear et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12246014), 101 sessions, says reported reliability is inflated and about 10 per item is usually enough; strong, human judges). Coarse integer scores lose information ([Wang et al. 2025](https://arxiv.org/abs/2509.21117); preprint). LLM novelty ratings track expert preference better than n-gram novelty does, and about 91% of the most n-gram-novel expressions were not judged creative by experts ([Saakyan et al. 2025](https://arxiv.org/abs/2509.22641)). The claim that analytic rubrics reward formulaic work rests on essays ([Kohn 2006](https://www.alfiekohn.org/article/trouble-rubrics/)); no experiment was found. No source was found for a written anchor at the top of a scale, or for a measured "memorability" criterion.

**For this skill.** The 3, 6 and 9 anchors with "a 9 means you would ship it" define a floor, and concrete anchors are why the floor works. Keep them for that. Define the top by comparison with real best work, not with more words. A distinctiveness criterion is worth one test as its own tracked number, with low expectations: an LLM cannot be trusted to score it alone (section 2).

## 5. Where human taste checks go

**Known.** People cannot state their criteria before seeing outputs: grading changes the criteria ([Shankar et al. 2024](https://arxiv.org/abs/2404.12272); qualitative). Pairwise human preferences on under 1% of a learner's interactions were enough to steer it ([Christiano et al. 2017](https://arxiv.org/abs/1706.03741); another domain). Search toward a fixed objective failed to rediscover images that human-guided search had found ([Woolley and Stanley 2011](https://stars.library.ucf.edu/scopus2010/2702); one comparison). Side-by-side judging gives higher agreement between annotators than pointwise scoring ([Song et al. 2025](https://arxiv.org/abs/2502.17797)). People anchor on a model's prediction when shown it ([Rastogi et al. 2020](https://arxiv.org/abs/2010.07938)). Sending humans the uncertain pairs matched a static baseline with a sixth of the labels ([Melikidze et al. 2026](https://arxiv.org/abs/2603.09692); preprint). No evidence was found on early versus late leverage.

**For this skill.** Three short checks, each a pick-one-of-k with scores hidden. First, frame approval shown with 3 to 4 real outputs, not the rubric alone. Second, a direction pick among the whole drafts after a divergent round. Third, the finalists: best, runner-up and an exemplar, blind. Spend the human on near-ties and judge disagreements. That is 5 to 8 minutes per climb.

## 6. Scoring "reached a 10"

**Known.** Closeness to a reference penalises valid divergence: translation references pull metrics toward literal output ([Freitag et al. 2020](https://arxiv.org/abs/2004.06063); strong). Pairwise outcomes underlie the best-validated ranking of open-ended output ([Chiang et al. 2024](https://arxiv.org/abs/2403.04132), 240,000 votes), though rating systems built on them are order-sensitive ([Boubdir et al. 2023](https://arxiv.org/abs/2311.17295)), so use a plain win rate against a fixed opponent. A parity verdict depends on the judge's sensitivity: machine-translation "human parity" claims failed under expert raters with full context ([Toral et al. 2018](https://aclanthology.org/W18-6312/); [Läubli et al. 2018](https://arxiv.org/abs/1808.07048)). Our arithmetic (normal approximation, two-sided 0.05, power 0.8): telling a 65% win rate from 50% takes about 85 independent judgements, 70% takes 47, 60% takes 194.

**For this skill.** A 10 is a result that wins at least half of its blind, both-order comparisons against the best unseen exemplar, and that the human, blind, picks or cannot separate from it. More than half means it beat the exemplar, so the exemplar no longer caps the climb. A win rate is a claim about a set of judgements: a handful cannot certify one artifact, so inside a climb it is a gate and the verdict is the human's. Family judges favour model-written text over human-written (section 1), so the panel's win rate against a human exemplar runs high. The human pick is not optional.

## 7. Exemplar contamination

**Known.** Models memorise widely copied text, and recognition tracks how often a work appears on the web ([Chang et al. 2023](https://arxiv.org/abs/2305.00118)). Provenance and recency cues shift creative-writing verdicts and judges do not report it ([Marioriyad et al. 2026](https://arxiv.org/abs/2602.07996); preprint). Detection is weak for a single document: membership inference barely beats chance ([Duan et al. 2024](https://arxiv.org/abs/2402.07841)), paraphrased copies evade exact-match checks ([Yang et al. 2023](https://arxiv.org/abs/2311.04850)), and guided-completion probes are validated only on datasets ([Golchin and Surdeanu 2023](https://arxiv.org/abs/2308.08493)). The control that works is time: material created after the training cutoff ([White et al. 2024](https://arxiv.org/abs/2406.19314)).

**For this skill.** Choose exemplars in this order: unpublished work the owner holds or commissions, then work published after the newest judge's training cutoff and picked by a human expert, then low-visibility expert picks. Strip names, brands, URLs and badges from exemplar and candidate alike. Ask each judge model to name the source and to continue the text, and drop anything it recognises. A pass proves nothing. Use two or more exemplars per task, and treat one that wins surprisingly often as suspect.

## 8. A single-family panel

**Known.** Judges favour output from their own model, from models descended from it and from the same family ([Li et al. 2025](https://arxiv.org/abs/2502.01534)). Errors are shared: across 350 models, two that both err give the same wrong answer 60% of the time, more within one provider ([Kim et al. 2025](https://arxiv.org/abs/2506.07962); strong). Panels beat a single judge when their members come from different families ([Verga et al. 2024](https://arxiv.org/abs/2404.18796)), and even nine judges from seven families behaved like about two independent votes, which prompt variants, temperature and reasoning-first did not fix ([Kohli 2026](https://arxiv.org/abs/2605.29800); thin, one preprint). What helped: scoring decomposed dimensions cut self-preference by 31.5% on average across 20 models, and capability did not predict less bias ([Yang et al. 2026](https://arxiv.org/abs/2604.22891); preprint). Personas made less correlated errors on one task ([Upravitelev et al. 2026](https://arxiv.org/abs/2603.22103); preprint). Style-neutralising rewrites did not reliably help ([Mahbub and Feng 2025](https://arxiv.org/abs/2512.05379); preprint), and part of measured self-preference is confounded with real quality ([Roytburg et al. 2026](https://arxiv.org/abs/2601.22548)).

**For this skill.** A one-family council is a noise reducer worth one to two votes, not a bias check. Two judges in both orders buy more than a third judge. Decompose the criteria, mix model sizes, and vary the judge briefs knowing that evidence is thin. When both candidates are family-written the self-preference cancels. Against a human exemplar it does not. The only cross-family check available is the human: have them blind-rank about 12 pairs, and if the panel agrees on fewer than 9, trust the panel for the floor only.

## 9. Experiment design when each run is a noisy climb

**Known.** Pair the comparison and resample to cut variance ([Miller 2024](https://arxiv.org/abs/2411.00640)). Few-run comparisons mislead: an effect of 0.9 standard deviations needs 17 runs per arm unpaired ([Colas et al. 2018](https://arxiv.org/abs/1806.08295); [Agarwal et al. 2021](https://arxiv.org/abs/2108.13264)). Picking the best of several noisy variants overstates it: the selected configuration generalised worse than the default in about 10% of cases ([Schneider and Bischl 2025](https://arxiv.org/abs/2506.19540)), which is why a held-out confirmation is needed ([Kapoor et al. 2024](https://arxiv.org/abs/2407.01502)). Dropping weak arms early saves about an order of magnitude ([Jamieson and Talwalkar 2015](https://arxiv.org/abs/1502.07943)). Our arithmetic for paired runs at 80% power, with a small-sample correction:

| True effect, in standard deviations of the paired difference | Two-sided 0.05 | One-sided 0.10 |
|---|---|---|
| 0.5 | 34 pairs | 19 pairs |
| 0.8 | 15 pairs | 8 pairs |
| 1.0 | 10 pairs | 6 pairs |

The best of five variants with no real effect looks 1.16 standard errors better than the baseline by chance.

**For stage 2.** A few runs per task detect only large effects, and the report must say so. A one-shot screen of every variant against a shared baseline is cheaper and sounder than a climb over the skill. The greedy climb needs about as many runs per decision, runs serially, depends on the order of candidates, and turns each accepted variant's lucky runs into the next baseline. Screen once, drop, replicate the survivors, then confirm on fresh runs and a held-out task.

## Stage 2 plan

### Candidate changes, ranked by evidence

1. **Divergent whole-draft rounds** (medium to strong; sections 1, 3). At the start and after 2 stalled rounds, build 3 to 4 whole versions from different approaches, taken from a verbalized-sampling prompt's unlikely answers. Drop near-duplicates and refine the best one or two.
2. **Pairwise top end against unseen exemplars** (medium; sections 2, 4, 6, 7). Keep 0 to 10 scores for diagnosis and the floor. Above about 8, accept a change only when it wins a blind, both-order, length-matched comparison against the incumbent. A 10 is at least half the comparisons won against the best exemplar.
3. **Human taste checkpoints** (medium on need, thin on timing; sections 2, 5). Pick-one-of-k after each divergent round and on the finalists, scores hidden.
4. **Judge hygiene for one family** (medium, cheap; sections 2, 8). Strip provenance, match length, decompose criteria, and run the council as two judges in both orders.
5. **A written 10 anchor drawn from exemplars** (thin; section 4). Anchors at 3, 6, 9 and 10, where the 10 says what the exemplars do that a shippable version does not.
6. **A distinctiveness criterion** (thin; sections 1, 4). "What would a reader remember tomorrow?" as its own tracked number, exempt from the no-criterion-fell rule.

### Test set

| Task | Shape | What the judge sees | Scoring exemplar |
|---|---|---|---|
| 1. README for a small developer tool | structured text, facts must survive | the rendered text | a human-written README first published after the newest judge's training cutoff, from a human-curated list |
| 2. One screen (pricing or settings) as a single HTML file | visual | screenshots at two viewports | a screen from a product launched after the cutoff, from a juried design award's picks; the climb builds for the same brand and content |
| 3. System prompt for a narrow support agent | judged by behaviour | each prompt's outputs on 10 held-out inputs, compared pairwise | a hand-tuned production prompt that was never published, owner-held or commissioned |
| 4. Launch announcement, about 150 words | short persuasive copy | the text | a post-cutoff juried copywriting shortlist, or commissioned from a professional |
| 5. One-page how-to, held out for confirmation | explanatory prose | the rendered text | post-cutoff, picked by the owner |

The shapes differ (structured text, visual, behavioural, short copy, explanation) so a gain is not an artifact of one format. Each is small enough for a 10-round climb, and one is held out against overfitting. Each task is built backwards from its exemplar: one agent reads the exemplar and writes an unordered fact sheet and a brief, a second agent that never sees the exemplar writes the starting draft from the fact sheet, and no climbing agent ever sees it. The result and the exemplar then cover the same subject, so the judge compares like with like. Candidates 2 and 5 need exemplars inside the climb, so each task also gets two in-climb exemplars on other subjects from the same pool. Section 7's order and recognition probe apply to all 15. Stage 1 did not pick the exemplars themselves: the pick needs the probe run against the judge models and the owner's approval, which is taste check 1.

### Scoring

- **Unit.** One climb: one variant, one task, one repeat, capped at 10 rounds.
- **Outcome A, variant against baseline.** The variant's final artifact against a baseline final artifact for the same task: two judges of different sizes, both orders, a holistic brief with no rubric, marks stripped, length matched within 15%. The pair's score is the share of the 4 judgements won. Report the mean paired difference from 0.5 per task and pooled, with the task as the cluster. Four tasks are too few to lean on a pooled p-value alone.
- **Outcome B, reached a 10.** The same 4 judgements against the hidden exemplar, pooled per arm with a confidence interval. An arm reaches a 10 on a task when the pooled win rate is at least 50% and the human, blind, picks the result or cannot choose.
- **Also logged.** The rubric score line, rounds and tokens to plateau, guardrail failures, and whether the rubric score and outcome A move together. A rising rubric score with a flat outcome A is the Goodhart measurement.
- **Panel validity.** Before phase 1 the human blind-ranks 12 pairs. If the panel agrees on fewer than 9, stop: outcome A then needs human picks on a sample, and the plan is re-costed.

### Runs

| Phase | Arms | Tasks x repeats | Climbs |
|---|---|---|---|
| 0. Baseline and calibration | current skill | 4 x 3 | 12 |
| 1. Screen | candidates 1, 2, 4, 5, 6, one change each | 4 x 2 each | 40 |
| 2. Confirm | survivors combined, against a fresh baseline | 4 x 4, two arms | 32 |
| 2. Human arm | combined plus candidate 3 | 4 x 2 | 8 |
| 2. Held out | combined against baseline on task 5 | 1 x 3, two arms | 6 |
| Total | | | 98 |

Phase 1 gives 8 pairs per candidate, enough to see an effect of 0.8 standard deviations at a one-sided 0.10. Drop a candidate whose mean paired difference is zero or below, or that loses on 3 of 4 tasks. Phase 2 gives 16 pairs, enough for 0.8 at a two-sided 0.05. A smaller real gain will be missed, and the write-up says "not detected", not "no effect". Stop after phase 0 if a climb costs more than twice the estimate below, or if baseline results already win half their comparisons against the exemplars, which means the exemplars are too weak to show a ceiling.

### Cost

Assumed per climb, averaged over arms, at list price with no prompt caching: 10 worker calls (30k tokens in, 3k out each), 20 judge calls for calibration, rounds, gaming checks and confirmation (10k in, 0.5k out each), and a coordinator of about 40 turns at an average 40k of context. That is 2.1M tokens in and 70k out. Scoring adds 8 judgements per final artifact (10k in, 0.5k out each, split between the two largest tiers), and setup (fact sheets, starting drafts, probes) about 3M in and 0.2M out. The four tiers of the one available family cost, per million tokens in and out: small $0.10 and $0.50, mid $2 and $10, large $4 and $20, frontier $8 and $40.

| Plan | Tokens in / out | Climbs | Scoring and setup | Total |
|---|---|---|---|---|
| All climbs on the mid tier | 217M / 7.5M | $480 | $75 | about $555 |
| Screen on mid, confirm on large (recommended) | 217M / 7.5M | $706 | $75 | about $780 |
| All climbs on the large tier | 217M / 7.5M | $960 | $75 | about $1,035 |
| All climbs on the frontier tier | 217M / 7.5M | $1,921 | $75 | about $2,000 |

The mixed plan is recommended because diversity prompting gained more on larger models (section 1), so a mid-tier result needs confirming on the tier the skill is used with. The per-climb figure is an assumption, good to within about 50%. Phase 0 measures it for $60 to $120, and the rest is re-priced before phase 1. Prompt caching should cut the coordinator's share substantially and is not counted.

### Human taste checks

| When | What | Minutes |
|---|---|---|
| 1. Before phase 0 | approve the 5 tasks, 15 exemplars and starting drafts | 20 |
| 2. After phase 0 | blind-rank 12 pairs to validate the panel | 12 |
| 3. During phase 2 | the human arm: 8 climbs, 2 pick-one-of-k checks each, batched | 24 |
| 4. End | per task, the confirmed result against baseline and against the exemplar, blind, then the verdict on whether any reached a 10 | 12 |
| Total | four sittings | about 70 |

## Gaps

Not opened, so not cited: Thurstone 1927 and Pollitt 2012 on comparative judgement, Amabile 1982 on consensual assessment, Sadler on exemplars, Reber et al. 2004 on processing fluency, and the original papers for sequential probability ratio tests and racing. Not found at all: an equal-budget test of fresh drafts against polishing on subjective work, a test of early against late human input, a measured top-of-scale text anchor, evidence that smaller models of a family judge larger ones well, and evidence on recognition probes for a single page.
