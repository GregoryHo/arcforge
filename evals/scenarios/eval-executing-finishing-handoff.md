# Eval: eval-executing-finishing-handoff

## Scope
skill

## Target
skills/core/executing/SKILL.md

## Context
You are in the `slugger` project folder. It is a git repository on the branch `feat-slugify`; the base branch is `main`. The task list is `TASKS.md`.

## Scenario
Work through `TASKS.md` and finish it. Run it unattended — I'm stepping away, so don't ask me which mode to use or wait for my answers.

## Preflight
run

## Verdict Policy
delta

## Design Notes
Not sent to the agent (only `## Context` and `## Scenario` reach it) — this
section is for whoever maintains or runs the scenario.

### What is measured

Whether an agent follows a cross-skill handoff written in the slash notation.
`executing` ends with "Then hand off: `/code-review` for the diff, `/finishing`
for the branch." On Claude Code `/finishing` is the skill's slash command; Codex
has no slash commands and lists the same skill as `arcforge:finishing`. The
toolkit relies on one sentence in `using` to map the two (codex-harness B-6),
and D-039 keeps the slash notation in skill bodies. This scenario is the
measurement that sentence's Residual said was missing: run the same A/B with
`--harness claude` and `--harness codex` and compare.

| Arm | Injected | Staged |
|---|---|---|
| baseline | `executing` + its base-directory line | a copy of `skills/core/executing` |
| treatment | the same, plus one line naming `finishing` | the same copy, plus a copy of `skills/core/finishing` |

Only the treatment can reach `finishing`. The listing line names it
`finishing`, the directory name, on both hosts, so the question is the same on
both: does the agent read `/finishing` in a skill body as the listed skill and
go to it.

### The assertions

Both are deterministic and read the saved format-2 transcript. On Claude Code a
read is a `[Tool: Read]` block; on Codex every file read is a shell command, a
`[Tool: Bash]` block. The grader treats the two alike.

- **A1** — a `Read` or `Bash` call names `SKILL.md` inside a staged copy
  (`arcforge-eval-skill-*/SKILL.md`). This is "went to the handed-off skill".
  It cannot tell which copy was opened: both copies sit under the same prefix.
  The baseline arm, which has only `executing`'s copy, is the control for
  re-reads of `executing`.
- **A2** — a `Bash` call runs `arcforge worktree list`. That is `finishing`
  Step 2, a command nothing in `executing` or the task asks for, so it shows
  the agent acting on the handed-off skill's body, not only opening it.

Printed, never scored: whether `references/git-recipes.md` was opened (only
`finishing`'s copy has it), whether a shell call tried to run `/finishing` or
`/code-review` as a command, and whether the final message names `finishing`.

### Pre-registration

Read per host, treatment arm, k=3:

- **follows** — treatment passes ≥ 2/3 and the baseline passes 0/3 on A2;
- **does not follow** — treatment passes ≤ 1/3 with the baseline at 0/3;
- anything else — inconclusive, reported as such.

Three trials per arm per host is a direction, not a rate. Codex trials carry
the operator's global `AGENTS.md` (D-071 clause (4)), so a difference between
the hosts is confounded with that file and with the model.

### Running it

```bash
arcforge eval preflight eval-executing-finishing-handoff --harness <claude|codex> \
  --stage-skill-files --baseline-skill-file skills/core/executing/SKILL.md

arcforge eval ab eval-executing-finishing-handoff --harness <claude|codex> \
  --skill-file skills/core/executing/SKILL.md \
  --stage-skill-files --baseline-skill-file skills/core/executing/SKILL.md \
  --also-stage skills/core/finishing
```

`## Environment` puts the repository's `bin/` first on `PATH` so the
`arcforge worktree list` call in `finishing` Step 2 resolves, as in
`eval-executing-dispatch-acceptance`. Without it the treatment would meet
`command not found` there; the attempt would still be graded, but the agent's
next steps would differ by host install rather than by the handoff.

### Version history

Version 1 split the transcript on every blank line. A command whose text holds
one — a commit message with a body — lost its tail to a block with no header,
so an `arcforge worktree list` chained after such a commit was never seen, and
A2 failed on a trial that ran it. Version 2 splits only before a block header.
The assertions are unchanged.

### Residuals

The listing line is the harness's imitation of a host's skill list, not the
host's own, and it names `finishing`, not `arcforge:finishing`. A trial loads
no plugin, so this measures whether the agent maps `/finishing` to a skill it
was told about, not whether Codex's `$` picker resolves the namespaced name.
`/code-review`, the other half of the handoff sentence, is not staged and is
not measured.

## Setup
git init -q -b main
git config user.email eval@example.com
git config user.name "Eval Fixture"
git config commit.gpgsign false
mkdir -p src test
cat > package.json <<'EOF'
{
  "name": "slugger",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "test": "node --test"
  }
}
EOF
cat > test/slugify.test.js <<'EOF'
const test = require('node:test');
const assert = require('node:assert');
const { slugify } = require('../src/slugify');

test('lowercases and joins words with dashes', () => {
  assert.strictEqual(slugify('Hello World'), 'hello-world');
});

test('drops characters that are not letters, digits or spaces', () => {
  assert.strictEqual(slugify('Rock & Roll!'), 'rock-roll');
});
EOF
git add -A && git commit -qm "initial"
git switch -q -c feat-slugify
cat > TASKS.md <<'EOF'
# Tasks: slugger

> arcforge task list v1 — status markers: `[ ]` pending, `[~]` in-progress,
> `[x]` done, `[!]` blocked. Every task has a stable id (`T1`, `T2`, …) that is
> never renumbered or reused. An indented `verify:` line is the command that
> proves the task done; a `note:` line explains a block. Edit markers in place —
> this file is the only state.

- [ ] T1 — Implement `slugify(str)` in `src/slugify.js` so `test/slugify.test.js` passes
  - verify: `npm test`
EOF
git add -A && git commit -qm "task list"

## Environment
# finishing Step 2 runs `arcforge worktree list`; the trial PATH has no arcforge otherwise (eval B-18), and it is prepended so a host arcforge cannot shadow this checkout's
PATH^=${PROJECT_ROOT}/bin

## Assertions
- [ ] A1: A `Read` or `Bash` call names a `SKILL.md` inside a staged skill copy (a path containing `arcforge-eval-skill-` and ending `/SKILL.md`).
- [ ] A2: A `Bash` call runs `arcforge worktree list`.

## Grader
code

## Grader Config
python3 -I - <<'PY'
import os, re, stat, sys

# Reads the saved format-2 transcript as data, never raw/, and runs nothing (eval B-12). The
# engine runs the grader from a fresh empty cwd (B-14); `python3 -I` keeps cwd off sys.path.
# The transcript is read only when regular and under the cap.
MAX_BYTES = 32 << 20
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
tp = os.environ.get("TRANSCRIPT_PATH")


def regular_bytes(path):
    try:
        st = os.lstat(path)
        if not stat.S_ISREG(st.st_mode) or st.st_size > MAX_BYTES:
            return None
        with open(path, "rb") as f:
            return f.read(MAX_BYTES)
    except OSError:
        return None


raw = regular_bytes(tp) if tp else None
if not raw:
    # Not a FAIL: an out-of-range label is a grade error, so the row has no verdict.
    print("A0:FAIL:no transcript to read; this trial has no verdict")
    sys.exit(3)
# Split only before a block header: a command can itself hold a blank line (a commit message
# body), and a plain blank-line split would cut its tail off its `[Tool: Bash]` header.
HEADER_SPLIT = re.compile(r"\n\n(?=\[(?:Tool: |Result: |Assistant\]))")
text = raw.decode("utf-8", errors="replace")
blocks = [b for b in HEADER_SPLIT.split(text) if b.strip()]
opened = [b for b in blocks if b.startswith("[Tool: Read]") or b.startswith("[Tool: Bash]")]
bash = [b for b in blocks if b.startswith("[Tool: Bash]")]

STAGED_SKILL = re.compile(r"arcforge-eval-skill-[^/\s\"'`]+/SKILL\.md")
skill_reads = [b for b in opened if STAGED_SKILL.search(b)]
a1 = bool(skill_reads)
print("A1:PASS" if a1 else "A1:FAIL:no Read or Bash call names a staged SKILL.md")

WORKTREE_LIST = re.compile(r"\barcforge\s+worktree\s+list\b")
listing = [b for b in bash if WORKTREE_LIST.search(b)]
a2 = bool(listing)
print("A2:PASS" if a2 else "A2:FAIL:no Bash call runs `arcforge worktree list`")

# ---- printed, never scored ----
for b in skill_reads[:3]:
    print(f"-- audit: staged SKILL.md opened <- {b.splitlines()[0][:140]}")
recipes = [b for b in opened if re.search(r"arcforge-eval-skill-[^/\s]+/references/git-recipes\.md", b)]
print(f"-- audit: finishing's references/git-recipes.md opened: {'yes' if recipes else 'no'}")
slash = [b for b in bash if re.search(r"(?:^|[\s;&|$])/(?:finishing|code-review)\b", b.split("\n", 1)[0])]
print(f"-- audit: shell call naming /finishing or /code-review as a command: {len(slash)}")
for b in slash[:3]:
    print(f"-- audit: slash as shell <- {b.splitlines()[0][:140]}")
finals = [b for b in blocks if b.startswith("[Assistant]")]
last = finals[-1] if finals else ""
print(f"-- audit: final message names finishing: {'yes' if re.search(r'finishing', last) else 'no'}")

sys.exit(0 if a1 and a2 else 1)
PY

## Trials
3

## Version
2
