# Uppah game design and player modeling

Working reference for the next browser game · 22 December 2026

**Current project** — [The Great Snow Race · working plan and open gameplay questions](snow-race.md)

Use this guide when proposing a mechanic, changing a tuning parameter or reviewing a playtest. Leaf Piles is a worked example. The sledding mechanics, course designs and engine remain open. No Uppah player model has been validated yet.

## Start with the experience

Write one sentence describing what a player should discover. For example, “I can make Ansel sail farther by diving into the leaves at just the right moment.” Then specify the feedback, the decision and the evidence that would change the design.

| Principle | Design implication | What to watch |
| --- | --- | --- |
| Meaningful play [1] | Show the immediate effect of a choice and let it matter on the next move. | Can a player deliberately repeat a long bounce? |
| Mechanics, dynamics, aesthetics [2] | Work backward from the desired feeling to the behavior and rule that might produce it. | Does momentum create anticipation or make the next landing feel predetermined? |
| Playcentric iteration [3] | Try one question in a playable sketch before investing in production art. Include enough feedback to read the action. | What happens before anyone explains the controls? |
| Situational balance [4] | Give distinct choices circumstances in which each makes sense. | Does diving immediately always outperform waiting? |
| Skill and recovery [5] | Separate basic progress from mastery. | Can a missed dive still lead to another attempt while skilled timing opens a longer route? |

For young children, chasing a sound or deliberately scattering leaves may be the whole game. Record that as an observation. Avoid assigning intent from score alone. Keep separate measures for playful discovery, deliberate control and expert performance.

## Pick the least complex test that answers the question

| Question | First method | Limit |
| --- | --- | --- |
| Can this gap be cleared? | Sweep legal inputs from reachable entry states. Save successful traces. | A failed search proves impossibility only if exhaustive over the stated domain. |
| Is one tactic dominant? | Compare never dive, always dive, regular tapping and cue-based timing across matched levels. | Finds counterexamples among tested tactics. Says little about human adoption. |
| Will earlier feedback improve timing? | Compare two cue timings in counterbalanced playtests. Fit a timing model only after observing responses. | Replaying old inputs cannot predict how a new cue changes behavior. |
| Is banking too attractive? | In Pumpkin Patch, compare fixed bank thresholds with a rule sensitive to lean, weight and remaining time. Include sunset auto-banking and fetch time. | For actual choice predictions, estimate bank probability at each opportunity from observed choices. |
| Does a landing feel satisfying? | Observe unprompted play and ask verbal players what they expected. | Score, retry rate and session length cannot establish enjoyment. |

## First experiment · Leaf Piles

**Hypothesis.** A visible change in the pile before contact helps players deliberately time a dive. A forgiving landing should still leave room for a skilled player to choose a longer route.

1. Build a short repeatable approach with one dive input. Give every landing a small bounce. Award extra range for timing. Keep the next ordinary pile reachable after a weak bounce.
2. From a saved approach, sweep the dive tick and include a no-input run. Map ordinary landings, long routes and misses. Retain disjoint success windows. Repeat at multiple speeds and entry heights. Inspect whether the target is visible in portrait and landscape.
3. Test the original cue against an earlier cue with identical physics. Rotate A/B and B/A order across players or sessions. Record first discovery separately from practiced runs. Allow unprompted play before a demonstration. Stop when the player wants to stop.
4. Choose a primary outcome in advance, such as deliberate long-route success after demonstration. Define the observable proxy, such as a requested long bounce for verbal players. With nonverbal players, report repeated cue-aligned taps and landings separately. Leave intention unknown when ambiguous.
5. Reserve a fresh approach and later session for evaluation. Change only one factor at a time initially. If earlier cues help only at high speed, test the speed interaction before changing every pile.

### Minimal local recording

Record one row per **opportunity**, including no-input opportunities. Keep the raw input sequence separately for deterministic replay.

| Group | Fields |
| --- | --- |
| Reproduction | build, config hash, level seed, tick rate, initial state or snapshot ID, ordered tick inputs |
| Context | anonymous local player code, session, attempt, encounter, condition, demonstration status, device class, viewport |
| Visible information | first rendered cue time, visible approach speed and distance, obscured cue flag |
| Response | raw press and release times on the same monotonic clock, applied ticks, repeated presses, no action, pause or interruption |
| Outcomes | valid tick intervals, route, next landing, recovery, points, session end reason if known |

Keep identifiable family data and raw logs off GitHub. Store locally, allow deletion and use synthetic fixtures in tests. Rendering timestamps approximate what was visible. Avoid assigning device delay to player skill. Keep frame stalls distinguishable from clean attempts.

## Fit a narrow model [5–7]

Begin with observed success rates by speed and cue condition. Next, resample whole recorded attempts under closely matched conditions to preserve bursts and omissions. Only introduce more parameters if they improve predictions on unseen data.

For a single intended press, estimate the probability of acting and the distribution of applied press ticks relative to a visible cue. Use separate estimates for first exposure and practice when there is enough evidence. An anticipatory player may act before a cue. Avoid a universal reaction-time constant.

    P(long route | context)
      = P(press | context) × P(valid tick | press, context)

This identity assumes a press is necessary and sufficient when in the valid window, with entry state fixed. For repeated taps, holds, changing trajectories or automatic success, simulate the entire input sequence. For multiple encounters, recompute actions from the current visible state after each landing. Never give a human predictor access to hidden future terrain or the solver's best tick.

**Illustrative arithmetic only.** In 20 identical approaches, 16 contain a press and 10 presses fall inside the long-route window. Estimated success is 10/20, not 10/16. Widening the window to include three more recorded presses gives 13/20 under unchanged behavior. This is a mechanical replay estimate. Test the wider window live because strategy may change.

## Decide whether to trust it

- **State the decision first.** Select which variant to playtest next, estimate absolute difficulty, or diagnose a failure. Each requires different evidence.
- **Use genuine holdouts.** Reserve whole sessions for predicting the same player later, whole players for generalizing to others and unseen layouts for predicting new content. Adjacent taps from one run are correlated. With one child, conclusions apply to that child and tested conditions.
- **Compare against simple baselines.** Use the training-set success rate, then a speed-only estimate. For probability predictions compare mean squared probability error (Brier score) and predicted versus observed rates. For prioritizing variants check the direction and magnitude of paired differences.
- **Inspect where the model fails.** Compare omissions, early and late misses, recovery, and failure at each encounter among those who reached it. Track voluntary stops separately. Equal mean scores can hide different experiences.
- **Represent uncertainty.** Show raw counts per player and session. With enough independent units, resample players or sessions as appropriate. Vary plausible parameters and flag rankings that reverse. More simulated trials reduce simulation noise only.
- **Limit use.** If the model misses a consequential direction on fresh tests, cannot beat the baseline or is too uncertain to distinguish candidates, use it only for mechanical checks. Revalidate after control, camera, cue or scoring changes. Keep final judgments of delight and frustration with players.

## Reading shelf

The links below point to original papers, author materials and publisher pages. The applications above are Uppah design proposals. Book links are reading references, not copies of the texts.

1. Katie Salen and Eric Zimmerman, [Rules of Play](https://mitpress.mit.edu/9780262240451/rules-of-play/). Start with meaningful play and the link between an action and its consequence.
2. Robin Hunicke, Marc LeBlanc and Robert Zubek, [MDA](https://aaai.org/papers/ws04-04-001-mda-a-formal-approach-to-game-design-and-game-research/). Use the framework to explain why a rule should produce a particular experience.
3. Tracy Fullerton, [Game Design Workshop, fifth edition](https://www.routledge.com/Game-Design-Workshop/Fullerton/p/book/9781032607016). Consult the sections on prototyping, playtesting and balance when planning the next test.
4. Ian Schreiber, [Game Balance Concepts](https://gamebalanceconcepts.wordpress.com/2010/07/07/level-1-intro-to-game-balance/) and [Situational Balance](https://gamebalanceconcepts.wordpress.com/2010/08/11/level-6-situational-balance/). Free course readings for reasoning about tradeoffs and dominant options.
5. Aaron Isaksen, Dan Gopstein, Julian Togelius and Andy Nealen, [Exploring Game Space of Minimal Action Games via Parameter Tuning and Survival Analysis](https://www.nealen.net/papers/08030128.pdf). Closest technical precedent. Read the motor model, hazard analysis and limitations before modeling a runner.
6. Byungjoo Lee and Antti Oulasvirta, [Modelling Error Rates in Temporal Pointing](https://doi.org/10.1145/2858036.2858143). Use for actions aimed at a time window. Fit parameters locally. The paper supplies no Uppah-specific toddler calibration.
7. Gudmundsson et al., [Human-Like Playtesting with Deep Learning](https://ieeexplore.ieee.org/abstract/document/8490442/) · [paper](https://gwern.net/doc/reinforcement-learning/imitation-learning/2018-gudmundsson.pdf). A data-rich example of learning from moves and evaluating difficulty predictions against human results. Consider imitation learning only if simpler methods fail and sufficient data exists.

## Decision record for each experiment

Copy into a dated design note. Keep the results even when they contradict the original hypothesis.

- Intended experience and observable behavior
- Rule under test and alternative explanation
- Build, configurations, seeds and devices
- Baseline, primary outcome and smallest difference worth acting on
- Prediction recorded before the holdout test
- Observed counts, uncertainty and surprising behavior
- Decision, scope of validity and trigger for retesting
