# arcforge

[![Version](https://img.shields.io/badge/version-6.6.0-blue)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![CI](https://github.com/GregoryHo/arcforge/actions/workflows/ci.yml/badge.svg)](https://github.com/GregoryHo/arcforge/actions/workflows/ci.yml)

arcforge is a skill toolkit for coding agents. It gives your agent 16 self-contained skills, a small CLI engine, and six background hooks — so disciplined workflows are available when the work needs them, and never in the way when it doesn't. Claude Code gets all of it; Codex CLI installs the skills and the credential-warning hook.

## Why arcforge

Coding agents are capable but uneven. Left to their defaults they skip design, forget to test, and lose the thread between sessions. Bolting an always-on process on top creates the opposite failure: the agent performs workflow ceremony when a two-line answer was the right move.

arcforge takes the middle path. Every skill is a self-contained unit that fires from its own description when the situation matches — and stays quiet otherwise. There is no mandatory routing preamble and no global pipeline you have to enter through.

## How it works

Three pieces, and that is the whole system:

1. **Skills** — 16 markdown skills under `skills/core/`, each a closed unit. A skill is selected because its description matches the situation in front of you, not because a pipeline scheduled it.
2. **CLI engine** — the `arcforge` command, six subcommand groups. Skills reach engine functionality only by calling this CLI; nothing else crosses the boundary.
3. **Hooks** — six background components on Claude Code lifecycle events: session continuity, observation logging, a secrets guard, and compaction handling.

Start anywhere. `/arcforge:using` is a router and index if you want a map; otherwise invoke the skill you already know you need.

## Installation

arcforge has zero external runtime dependencies — Node.js standard library only.

### Claude Code

Register the marketplace, then install the plugin:

```bash
/plugin marketplace add GregoryHo/arcforge
/plugin install arcforge@arcforge-dev
```

Verify by asking for the router:

```
/arcforge:using
```

It prints a table mapping situations to skills. Every skill is invocable the same way — `/arcforge:<name>`, for example `/arcforge:tdd` or `/arcforge:debugging`.

### Codex CLI

The same repo is a Codex plugin marketplace:

```bash
codex plugin marketplace add GregoryHo/arcforge
codex plugin add arcforge@arcforge-dev
npm install -g github:GregoryHo/arcforge#v6.6.0
```

The third line puts the `arcforge` CLI on your `PATH`. Claude Code does that for every plugin it loads; Codex does not, so on Codex the CLI is a separate install. It needs Node.js and git, and it installs the same tagged release the plugin came from: keep the tag in step with the plugin version when you upgrade (see *Updating* below). If you also use arcforge on Claude Code, this global `arcforge` comes before the plugin's own on `PATH` there too, so a stale tag would serve Claude Code an older CLI as well. Without it, everything still loads, but the CLI steps of eight skills report `command not found`.

All 16 skills load, listed as `arcforge:<name>`. Codex has no slash commands for skills: you invoke one from the composer's `$` mention picker, so every `/arcforge:<name>` spelling elsewhere in this README is Claude Code's. The same mapping covers the handoffs skills write to each other: wherever a skill says `/<name>` — `/tdd`, `/finishing` — that is the `arcforge:<name>` skill on Codex, reached from the same picker. **Skills and two hooks are all that loads.** The rest of the toolkit is Claude Code only, and it is worth knowing which half you get:

| On Codex | Status |
|---|---|
| The 8 skills that need no engine — `using`, `brainstorming`, `speccing`, `executing`, `tdd`, `debugging`, `code-review`, `diagramming-obsidian` | Work fully |
| The 8 skills that shell out to the `arcforge` CLI — `dispatching`, `looping`, `finishing`, `evaluating`, `learning`, `writing-skills`, `maintaining-obsidian`, `sessions` | Work once the CLI is installed with `npm install -g` as above; without it, their CLI steps report `command not found`, because Codex does not put a plugin's `bin/` on `PATH`. Where a step needs one of the Claude Code-only subsystems below, the command runs but that subsystem does not |
| `sessions`, one of those eight | Handovers, resuming from a `.handovers/` file, the when-to-compact table, and, with the CLI installed, the named archive (`arcforge session`) work. The compaction indicator it describes does not appear: that line comes from a Claude Code hook, so on Codex you decide when to run the table yourself |
| `secrets-guard`, the credential check | Runs once you trust it (below) |
| `speccing-pointer`, which makes `speccing` fire on its own | Runs once you trust it (below) |
| The other five hooks, the learning subsystem, the eval harness, the unattended loop | Do not run — they are built on Claude Code's hook protocol and on spawning `claude` |

Two hooks run on Codex, and **neither does anything until you trust it**. Codex runs no plugin hook you have not trusted, so the first time you start Codex after installing, it shows **Hooks need review** with two arcforge hooks listed. Trust them there or later with `/hooks`; if you decline, every skill still works when you invoke it. Codex asks again after each arcforge upgrade, because the trust is tied to the installed files.

- `secrets-guard` (`PreToolUse`) warns when a file change looks like it carries a credential, and blocks a `git commit` that would add one, telling the agent which file and what to do. It never stops a file change. A warning appears in the interactive TUI, under the hook's line; `codex exec` shows only that the hook ran, not what it said. A blocked commit shows in both.
- `speccing-pointer` (`SessionStart`) adds one line to the session's context when the directory you start Codex in has a `product/specs` folder: read the `speccing` skill before changing code. Anywhere else it adds nothing. Codex shows its model a skill's name but not its description, so without this line `speccing` does not fire on its own there.

The other hooks ship in the same tree, but Codex never loads them. Their registry is named `hooks/claude-code.json` and only the Claude Code manifest names it; the Codex manifest names `hooks/codex.json`, which holds the two hooks above, and Codex's default hook location, `hooks/hooks.json`, is deliberately left empty. <!-- doc-ref-lint: ignore R1 names the path that must NOT exist; its absence is the guard (check:hooks) -->

The three user-invoked skills — `learning`, `looping`, `writing-skills` — stay explicit-intent gates on Codex. Codex has no `disable-model-invocation`, so each ships a skill-local `skills/core/<name>/agents/openai.yaml` setting `policy.allow_implicit_invocation: false`: the skill is kept out of the list Codex offers the model, and still runs when you pick it yourself.

If you want the whole toolkit, use Claude Code.

## Quick start

| You want to | Invoke |
|---|---|
| A map of what's here | `/arcforge:using` |
| Think through an underspecified request | `/arcforge:brainstorming` |
| Turn work into a task list and run it | `/arcforge:executing` |
| Write code test-first | `/arcforge:tdd` |
| Chase down a failure you can't explain | `/arcforge:debugging` |
| Review a change before it merges | `/arcforge:code-review` |

Those are the Claude Code spellings. On Codex CLI the same skills are listed as `arcforge:using`, `arcforge:tdd`, and so on, and you invoke one from the composer's `$` mention picker rather than by typing a slash command.

Most skills also fire on their own when their trigger condition shows up. The three marked _user-invoked_ below never do, on either host. `speccing` depends on the host. On Claude Code it fires on its own in a repo that keeps its specs and decisions under `product/` (8 of 8 isolated runs; 0 of 2 in a repo without that folder), and `/arcforge:speccing` asks for it by name. On Codex it needs the `speccing-pointer` hook, which runs only once you trust it (see *Codex CLI* above): in a small trial, 6 of 6 runs read the skill before changing code; without it, 0 of 6 did. If you have not trusted the hook, invoke `speccing` from the `$` picker.

## The 16 skills

**Getting oriented**

- **using** — router and index: maps the situation in front of you to the smallest skill that fits

**Doing the work**

- **brainstorming** — structured exploration before a design is settled
- **executing** — break work into a checkbox task list and run it, attended or unattended
- **speccing** — keep a project's living specs, roadmap, and append-only decision log in step with the code; the file-based successor to v5's spec-driven pipeline — it keeps the product intent, not the automation (spec refinement, `dag.yaml` generation, and build orchestration were removed in 6.0.0)
- **dispatching** — split work that can run in parallel, isolate each writer, accept on evidence
- **looping** _(user-invoked)_ — hand a task list to an unattended loop that keeps working across fresh sessions
- **finishing** — integrate completed work: merge, PR, keep, or discard

**Quality gates**

- **tdd** — test-first implementation, RED → GREEN → REFACTOR
- **debugging** — root-cause discipline for a failure you cannot yet explain
- **code-review** — review a change before hand-off, then answer the feedback on evidence
- **evaluating** — measurement discipline for claims about agent behavior

**Memory and continuity**

- **sessions** — handover when work stops mid-task, save it as a named archive, resume when it restarts, decide when to compact
- **learning** _(user-invoked)_ — the opt-in learning loop: session diaries, pattern extraction, review of what activates

**Knowledge base**

- **maintaining-obsidian** — ingest, query, audit, or bootstrap an Obsidian vault
- **diagramming-obsidian** — Excalidraw diagrams inside that vault

**Authoring**

- **writing-skills** _(user-invoked)_ — write an arcforge skill that actually changes agent behavior

Full per-skill detail lives in the **[Skills Reference](docs/guide/skills-reference.md)**.

## Hooks

Six components register on six Claude Code lifecycle events; on Codex only `secrets-guard` runs, beside a Codex-only hook, `speccing-pointer` (see *Codex CLI* above). They run in the background, add at most a few hundred tokens per session, and never block your work, with one exception: a `git commit` that would add a credential.

| Component | Event(s) | What it does |
|---|---|---|
| `session-tracker` | SessionStart, Stop | Creates the session record, injects activated instincts, pending notices, and a one-line pointer to the newest session archive, finalizes on stop |
| `user-message-counter` | UserPromptSubmit | Counts user messages for the diary threshold |
| `secrets-guard` | PreToolUse | Warns on hardcoded credentials in edits and writes; blocks a `git commit` that would add one |
| `observe` | PreToolUse, PostToolUse | Appends tool observations for the opt-in learning subsystem |
| `compact-suggester` | PostToolUse | Suggests `/compact` once a session gets long |
| `pre-compact` | PreCompact | Checkpoints state before compaction |

See the **[Hooks System guide](docs/guide/hooks-system.md)** for per-hook behavior.

## CLI

Skills call the CLI for you; you rarely run it by hand. When you do, the bare `arcforge` form works anywhere Claude Code has loaded the plugin — it puts every plugin's `bin/` on PATH. From a local checkout with no plugin loaded, use `node scripts/cli.js <cmd>`. Codex does not add plugin `bin/` directories to PATH, so on Codex the bare command resolves only after the `npm install -g` step in the Codex install above.

Six command groups:

```bash
# 1. worktree — generic isolated workspaces
arcforge worktree add <name> --from main --setup
arcforge worktree list --json
arcforge worktree remove <name> --force

# 2. loop — unattended execution over a markdown task list
arcforge loop --tasks tasks.md --max-runs 10 --verifier

# 3. eval — behavioral measurement harness
arcforge eval list
arcforge eval run <scenario> --k 5
arcforge eval report

# 4. learn — the opt-in learning subsystem (off until you enable it)
arcforge learn status
arcforge learn enable --project
arcforge learn dashboard --port 3334

# 5. obsidian — vault registry
arcforge obsidian register --path <path> --name <name> --default
arcforge obsidian list-vaults --json

# 6. session — session archives: the five handover sections, saved and aliased
arcforge session save <alias> --from .handovers/<date>-<slug>.md
arcforge session list
arcforge session resume <alias>
```

`arcforge --help` prints the full flag surface for every group.

## Optional subsystems

Three systems ship with arcforge and stay out of your way until you ask for them.

- **Learning** is off until you run `arcforge learn enable` with `--project` or `--global`. Once on, observations become candidates, candidates need your approval, and approved drafts still need an explicit activation step before they change behavior. The **[Learning Dashboard](docs/guide/learning-dashboard.md)** (`arcforge learn dashboard`) is the review surface for that queue.
- **Eval** measures whether a skill or instruction actually changes what an agent does — trials, behavioral assertions, A/B comparison against a baseline. See the **[Eval System guide](docs/guide/eval-system.md)**.
- **Obsidian** connects a vault so sessions can file knowledge into it and answer from it later. Register a vault, then use `/arcforge:maintaining-obsidian`.

## Development

```bash
npm install
pip install pytest pyyaml    # required for npm run test:skills
```

Run the suites:

```bash
# All 5 test runners
npm test

npm run test:scripts          # Jest — engine (scripts/lib/)
npm run test:hooks            # Node --test — hook behavior
npm run test:node             # Custom — CLI contract, YAML parser, locking
npm run test:skills           # pytest — skill structure validation
npm run test:observer-daemon  # Bash — observer daemon behavior
```

Plus seven static checks, all of which run in CI:

```bash
npm run check:versions        # version strings in sync
npm run check:docs            # docs don't promise what the engine lacks
npm run check:cli-consumers   # CLI callers match the CLI surface
npm run check:hooks           # hook registry schema + manifest wiring
npm run check:eval-targets    # eval scenarios target things that exist
npm run check:product         # product/ roadmap, decisions, and specs agree
npm run check:file-size       # no .js file grows past the 700-line hard limit
npm run lint                  # Biome
```

`npm run dev` starts a Claude Code session with the plugin loaded from your local checkout. See [CONTRIBUTING.md](CONTRIBUTING.md) for the full developer guide.

## Philosophy

- **Smallest useful workflow** — reach for a skill when it adds leverage; skip the ceremony when a direct answer is enough
- **Evidence over claims** — verify before declaring success
- **Incremental progress** — small changes that compile and pass tests
- **Clear intent** — boring, obvious code

## Documentation

In-repo guides under `docs/guide/`:

| Guide | Link |
|-------|------|
| Skills Reference | [docs/guide/skills-reference.md](docs/guide/skills-reference.md) |
| CLI Invocation Convention | [docs/guide/cli-invocation.md](docs/guide/cli-invocation.md) |
| Hooks System | [docs/guide/hooks-system.md](docs/guide/hooks-system.md) |
| Worktree Workflow | [docs/guide/worktree-workflow.md](docs/guide/worktree-workflow.md) |
| Eval System | [docs/guide/eval-system.md](docs/guide/eval-system.md) |
| Learning Dashboard | [docs/guide/learning-dashboard.md](docs/guide/learning-dashboard.md) |

There is also a published **[Knowledge Base](https://publish.obsidian.md/greghodev/ArcForge/MOC-ArcForge)** wiki covering architecture and design history.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). It covers the Iron Law (no skill without a failing test first), the test runner map, and the PR process.

## Updating

On Claude Code:

```bash
/plugin update arcforge
```

On Codex CLI, refresh the marketplace snapshot, then reinstall:

```bash
codex plugin marketplace upgrade arcforge-dev
codex plugin add arcforge@arcforge-dev
npm install -g github:GregoryHo/arcforge#v6.6.0
```

The last line moves the CLI to the same release; use the tag of the version you just installed. On the next start Codex asks you to review the two arcforge hooks again.

## Acknowledgements

arcforge draws inspiration from these excellent projects:

- [superpowers](https://github.com/obra/superpowers) — Skill-based workflow system for Claude Code by Jesse Vincent
- [everything-claude-code](https://github.com/affaan-m/everything-claude-code) — Complete Claude Code configuration collection by Affaan
- [claude-diary](https://github.com/rlancemartin/claude-diary) — Session memory and reflection system by Lance Martin

## License

MIT
