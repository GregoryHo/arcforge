# Reflecting over diaries

The four steps behind `SKILL.md`'s *Reflecting over diaries*, in order.

## Step 1 — Find out what is in scope

Run `arcforge learn reflect scan`. It reports the strategy, the diaries it
covers, and whether enough have accumulated. Under three diaries there is nothing
to generalize from — report the count and stop.

- [ ] Done when the strategy, the diary list, and the readiness flag are known.

## Step 2 — Read the diaries and the project's rules

Read every diary the scan listed. Read `CLAUDE.md` if the project has one, so a
correction the user repeated can be matched against the rule it broke.

Look for repeated decisions, consistent preferences, recurring challenges, and
rule violations the user had to correct.

- [ ] Done when every listed diary has been read.

## Step 3 — Separate patterns from observations

Three or more diaries showing the same thing is a **Pattern**. One or two is an
**Observation**, and it stays labelled that way. Every one of them cites the
specific diaries it came from; a claim with no citation does not go in the
report.

Report what happened, not what should happen: "chose TypeScript in four of five
projects", not "always use TypeScript". The user decides what to do about it.

Write the report in the shape given in `references/reflection-format.md`, rule
violations first.

- [ ] Done when every pattern names three or more citing diaries and no line prescribes a rule.

## Step 4 — Record it

Run `arcforge learn reflect record reflect-<id> --diaries "<files>" --reflection
<file> --summary "..."`. One command marks those diaries processed and writes the
evidence record. Skip it and the same diaries get analyzed again next time.

Save each Pattern as an instinct with `arcforge learn instinct save <id>
--source reflection --trigger "..." --action "..." --evidence-count <N>`.

Report rule violations to the user and ask before changing `CLAUDE.md`. Never
edit the rules unasked.

- [ ] Done when the record command has run and every Pattern has been saved or explicitly skipped.
