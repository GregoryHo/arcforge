# codex-harness — spec

> Status: shipped v6.2.0 · extended by 6.7.0 (next) · [ROADMAP](../ROADMAP.md)
> Living document — keep in sync with the shipped behavior; record the *why* of any
> change in the ROADMAP Decision Log.
> Tracks: `.codex-plugin/plugin.json`, `.agents/plugins/marketplace.json`,
> `.claude-plugin/plugin.json`, `hooks/claude-code.json`, `hooks/codex.json`,
> `hooks/secrets-guard/codex.js`, `hooks/speccing-pointer/codex.js`,
> `skills/core/*/agents/openai.yaml`, `package.json` (`bin`),
> `scripts/check-version-sync.js`, `scripts/check-hooks-schema.js`

## Purpose

arcforge installs on a second host. Codex CLI users get the skills — the part of
the toolkit that is portable markdown — from the same source tree Claude Code
installs from, with no second copy of anything to keep in sync.

The point is not parity. It is that a Codex user gets the sixteen skills and an
honest, up-front account of what they do not get, instead of a plugin that looks
whole and fails halfway through a workflow.

## Scope

- **In scope:** the manifest pair Codex reads; what loads on Codex and what does
  not; how arcforge's Claude Code hooks are kept out of Codex; the version-parity
  gate across the two manifests; the two install paths; the boundary as
  documented to users.
- **Out of scope:** porting any Claude Code hook beyond `secrets-guard` (B-2b),
  learning, or the loop to Codex (`runner-seam-learning-loop` is a Backlog wish);
  how eval trials run on Codex, which is [eval](eval.md) B-23;
  publishing the CLI to the npm registry, which B-3a does not need; narrowing
  what the Codex install copies — a local marketplace install copies the whole
  source tree and no `files`-style filter is known to gate it; the skills
  themselves, which are [skill-system](skill-system.md)'s, and the CLI contract
  they lean on, which is [cli](cli.md)'s.

## Behavior

### Packaging

- **B-1 One tree, two manifests.** Claude Code reads `.claude-plugin/`; Codex
  reads `.codex-plugin/plugin.json` plus `.agents/plugins/marketplace.json`. The
  manifest pair, and the hook registry each one names (B-2, B-2b), are the
  *entire* difference between the two targets: one `skills/` tree, one `hooks/` tree, one
  engine, no per-host copy of any component, and no build step that emits one
  target from the other. Both Codex files are hand-maintained beside their
  Claude Code twins.
- **B-2 Skills port; the Claude Code hooks are invisible to Codex by construction.** All sixteen
  skills load on Codex from a single `"skills": "./skills/core/"` entry and
  appear namespaced `arcforge:<name>`. Hooks, the learning subsystem, the eval
  harness and the unattended loop do not run there: they are built on Claude
  Code's hook protocol and on spawning `claude`. The exceptions are B-2b's
  `secrets-guard` and B-2c's Codex-only `speccing-pointer`, through a registry
  of their own. Re-verified 2026-10-01 on
  codex-cli 0.156.1 against a local-directory install of 6.1.1: all sixteen
  skill directories were installed, `codex debug prompt-input` listed thirteen
  `arcforge:<name>` entries with the three user-invoked ones absent (B-2a), and
  the same command with those three skills' Codex metadata files moved aside
  listed all sixteen.

  Not running is not enough, though — Codex *auto-discovers* plugin hooks at
  `hooks/hooks.json` <!-- doc-ref-lint: ignore R1 names the path that must NOT exist; its absence is the guard (check:hooks) --> whether or not a manifest names them, so
  arcforge's Claude-shaped hooks would otherwise execute inside Codex sessions.
  The registry therefore lives at `hooks/claude-code.json`, a path Codex does
  not look for, and `.claude-plugin/plugin.json` names it explicitly with
  `"hooks": "./hooks/claude-code.json"`. The Codex manifest names only
  `./hooks/codex.json` (B-2b), and Codex does not read `.claude-plugin/plugin.json`
  at all when `.codex-plugin/plugin.json` exists, so that declaration cannot
  reach it either.

  `npm run check:hooks` gates all three halves: the Claude Code declaration is
  exactly that path, the Codex declaration is exactly `./hooks/codex.json`, and neither `hooks.json` nor
  `hooks/hooks.json` <!-- doc-ref-lint: ignore R1 names the path that must NOT exist; its absence is the guard (check:hooks) --> exists. A file at either discovered path is a finding even
  when nothing references it, because discovery does not need a reference. What
  is deliberately *not* relied on: Codex's hook-trust gate, which asks the user
  to hold a security boundary that one careless grant defeats. B-2b does ask
  for a grant, but for a hook written for Codex, not as the guard keeping
  Claude Code's out.
- **B-2b One hook crosses: `secrets-guard` (D-073).** The Codex
  manifest declares `"hooks": "./hooks/codex.json"`, whose PreToolUse
  command runs `hooks/secrets-guard/codex.js`. That entry translates and
  decides nothing: Codex sends a file change as one `apply_patch` call with the
  patch text in `tool_input.command`, so each added file becomes a Write of its
  added lines and each updated file an Edit of its added lines, and the result
  goes to the same `evaluate` Claude Code runs; a `Bash` payload already has
  Claude Code's shape and passes through. Same patterns, same allowlists, same
  decisions: a file change only warns, and a `git commit` that would add a
  credential is denied, with a reason the agent reads ([hooks](hooks.md) B-3,
  B-4, D-078). `codex exec` prints that reason too. Checked on codex-cli 0.180.0:
  the deny stops the commit, also when the shell call sets its own `workdir`.

  Codex runs a plugin hook only once the user trusts it: at startup it shows
  *Hooks need review* with this hook and B-2c's listed, and `/hooks` trusts them.
  Untrusted, it does not run and Codex says nothing more. The trust is pinned
  to the plugin's content hash, so each upgrade asks again. A warning renders
  in the TUI under the hook's line; `codex exec` reports only that the hook
  completed. Measured on codex-cli 0.179.0 (#329, D-073).

  `check:hooks` holds the registry to an allowlist: this command on PreToolUse,
  B-2c's on SessionStart, and no key beyond `type` and `command`. Codex's own source
  parses a plugin hook file strictly and drops the whole file over an unknown
  key; which keys it accepts beyond those two was not measured, so the
  registry uses none. Porting another hook is a decision and an edit to that allowlist,
  not a line of JSON.
- **B-2c One hook is Codex's own: `speccing-pointer` (D-077).** Codex's
  `omit_skill_descriptions` feature, on by default in codex-cli 0.179.0 and
  0.180.0, leaves its model a skill's name and path and no description, so
  `speccing` has nothing to fire from. The registry's SessionStart command,
  `hooks/speccing-pointer/codex.js`, prints one `additionalContext` line when the
  session's `cwd` has a `product/specs` directory: read `arcforge:speccing` in full
  before changing code. The line gives no path, because a hook never names a
  skill's directory (D8 in `.claude/rules/architecture.md`); the model has it from
  Codex's own skill list. With no such directory, or on any error, it prints
  nothing. It reads no spec, runs no
  skill and blocks nothing. It is not registered on Claude Code, where the skill
  fires from its description (D-076).

  It runs under B-2b's trust rule: **until the user trusts it, it does nothing**,
  and `speccing` is reached by name. Measured on codex-cli 0.180.0 with no model
  call, against a local stand-in for the model API: untrusted, the line is absent
  from the request; trusted, it arrives as a developer message; after a change to
  an installed file the hook reads `modified` and the line is absent again.

  With the hook trusted, 6 of 6 runs read the skill in full before their first
  edit, and 0 of 2 opened it in a repo with no `product/` (D-077).

  Residual: that reading is one fixture and one model; only `cwd` itself is checked, so a session started in a subdirectory
  gets no line; a resumed session gets the line a second time; any repo with a
  `product/specs` directory gets it, whoever wrote those specs.
- **B-2a The explicit-intent gate is re-declared in Codex's own vocabulary.**
  `disable-model-invocation: true` is Claude Code's mechanism and buys nothing on
  Codex — verified against codex-cli 0.152.1, when the shipped set was fifteen
  skills, where `codex debug prompt-input` listed all fifteen, the three
  user-invoked ones included, in the
  `<skills_instructions>` block the model selects from. Codex's bundled validator
  goes further and rejects the key outright — "frontmatter field
  `disable-model-invocation` must be false". Codex spells the same intent
  `policy.allow_implicit_invocation: false` in a skill-local
  `skills/core/<name>/agents/openai.yaml`; with those three files in place the
  same command listed twelve skills (thirteen of sixteen once `speccing` joined,
  re-verified 2026-10-01 on codex-cli 0.156.1), the three gated ones absent, while staying
  explicitly reachable — that is what `allow_implicit_invocation` gates, per
  Codex's own field docs: "not injected into the model context by default, but can
  still be invoked explicitly".

  The file is skill-local, so D1 §4.3 holds and no manifest edit is involved. It
  carries the `interface.display_name` and `interface.short_description` that
  Codex's validator requires whenever the manifest exists, and nothing else —
  Claude Code never reads it. The two mechanisms are asserted as one set in
  `tests/skills/test_skill_structure.py`, in both directions, so a skill cannot
  gain the flag without the policy or keep the policy after losing the flag.
- **B-3 The CLI does not reach Codex, and says so at the call site.** The bare
  `arcforge` command is Claude Code's mechanism: it puts every loaded plugin's
  `bin/` on PATH, and Codex does not — verified twice with a fixture plugin,
  once under an inherited environment and once with Codex's own environment
  policy: `command -v <plugin bin>` was empty both times, and the same turn's
  `PATH` dump carried no Codex plugin `bin/` entry while the Claude Code plugin
  `bin/` directories inherited from the parent shell were plainly visible in it.
  The engine-free skills work in full without it; the CLI-backed ones load and
  read correctly but, until B-3a's install step has run, report
  `command not found` at their first engine step. That failure stays loud and
  located: the alternative, a skill that constructs its own path to the engine,
  would break the black-box boundary that makes the engine safe to change
  (D1/D9 in `.claude/rules/architecture.md`), so no skill carries a fallback.
- **B-3a On Codex the CLI is an install step, not a plugin component.** From
  6.6.1 the Codex install path carries a third line,
  `npm install -g github:GregoryHo/arcforge#v<version>`, which installs the
  same tagged tree as a global npm package. `package.json`'s `bin` maps
  `arcforge` to `scripts/cli.js`, so npm links the bare command into its global
  `bin/`, which every Codex shell inherits; skills keep calling the bare
  `arcforge` and nothing under `skills/` knows which host supplied it (D-070).
  arcforge is not on the npm registry, so the GitHub tag is the version pin: the
  README carries it twice (install and update), and `npm run check:versions`
  fails when either copy drifts from the canonical version.

  Verified 2026-12-16 on codex-cli 0.178.0 with the 6.6.0 plugin installed: for
  each of the eight CLI-backed skills, one `codex exec` turn naming the skill
  ran that skill's engine command with every Claude Code plugin `bin/` stripped
  from `PATH`. Without the install, eight of eight exited 127 with
  `command not found: arcforge`; with `v6.6.0` installed by `npm install -g`
  into a prefix whose `bin/` was on `PATH`, eight of eight resolved to that
  `bin/arcforge` and reached the engine — six exited 0, and `loop` and
  `eval ab`, run without their required arguments, exited 1 on the engine's own
  usage error.

  A global install is visible to every host on that machine. Claude Code adds
  its plugin `bin/` *after* the inherited `PATH`, so with both present the npm
  copy wins there too — observed on Claude Code 2.1.348, where the same
  command resolved to the plugin's `bin/arcforge` without the npm prefix on
  `PATH` and to the npm copy with it. At matching tags the two are the same
  tree. A stale tag is the Residual in B-8.
- **B-4 Version parity is a gate, not a habit.** `.codex-plugin/plugin.json`
  carries its own `version`, so it is the ninth row in
  `npm run check:versions` and a bump that misses it fails CI. The Codex
  marketplace schema carries no version field, so `.agents/plugins/marketplace.json`
  is deliberately not a version location.

### What a user meets

- **B-5 Two install paths, both first-class.** Claude Code:
  `/plugin marketplace add GregoryHo/arcforge` then
  `/plugin install arcforge@arcforge-dev`. Codex: `codex plugin marketplace add`
  on the same repo, then `codex plugin add arcforge@arcforge-dev`, then the CLI
  install of B-3a; updating on Codex repeats that last line at the new tag. Neither is a
  footnote on the other; the README documents both, and the release audit checks
  both.
- **B-6 The boundary is documented before install, not discovered after.** The
  README's Codex section names which skills work fully, which need the CLI
  install of B-3a and report `command not found` without it, which subsystems do not run at all, and how a skill is
  actually reached on each host — a `/arcforge:<name>` slash command on Claude
  Code, the composer's `$` mention picker on Codex, which has no slash commands for
  skills. The router carries that same per-host note below its Skill Map, whose
  rows are written in the Claude Code spelling; without it the index reads as a
  list of commands a Codex user cannot run. A Codex user
  should be able to decide whether to install without running anything, and
  that includes the trust question the install asks: the README names both hooks,
  says that neither runs until trusted, what each does, that `secrets-guard`
  blocks a commit that would add a credential and otherwise only warns, in the
  TUI and not in `codex exec`, and that declining
  leaves every skill working when invoked (B-2b, B-2c).

  The note is scoped to the whole toolkit, not to the table under it: **wherever
  a skill says `/<name>` — including the handoffs skills write to each other
  mid-workflow — that is the `arcforge:<name>` skill on Codex, reached the same
  way.** Stating it once is the only available move, not a shortcut. The frozen
  skill schema admits exactly two cross-skill spellings (`/<name>` and
  `/arcforge:<name>`, §4.1/§5), and both cross-reference parsers resolve only
  those, so a third notation inside skill bodies would drop every handoff out of
  enforcement; a per-host table inside a skill is B-7's forbidden branch. What
  the single statement buys is measurability: the instruction lives in the one
  file an eval can target.

  **Residual, partly closed by D-072.** Whether a Codex agent follows a
  slash handoff is now measured once, in an isolated trial: in
  `eval-executing-finishing-handoff`, `executing`'s `/finishing` handoff, with
  `finishing` staged and listed beside it, was followed in 3/3 treatment trials
  on Codex and 3/3 on Claude Code, against 0/3 in either baseline. What stays
  unmeasured: a session with the plugin installed, where Codex lists the skill
  as `arcforge:<name>` and the `using` mapping is the only bridge; any handoff
  other than that one; and the router note's own share, since the trial
  injects `executing`, not `using`.

### What this must not become

- **B-7 No source-level split.** No `platform/` directories, no per-host skill
  variants, no conditional branches in a skill body on which host is running.
  If a future host needs behavior arcforge cannot express in one tree, that is a
  decision to record, not a directory to add.
- **B-8 The boundary does not move in 6.2.0.** Each item below stays where
  D-013 drew it, as a Residual here with its wish left in the Backlog (D-039):
  - Closed in 6.6.1 by D-070: the eight CLI-backed skills reporting
    `command not found` on Codex (B-3). Neither route this item named was
    taken — a skill-relative engine path would break D1/D9, and a
    SessionStart-hook route would re-open the discovery guard of B-2 — the CLI
    is installed instead (B-3a). What remains is the install's own Residual:
    the plugin and the npm CLI are upgraded by two commands, nothing checks
    that the installed tags match, and on a machine with both hosts a stale npm
    tag also serves Claude Code's skills an older CLI (B-3a). And the command
    resolving does not move the Claude Code-only subsystems: `arcforge learn`,
    `eval` and `loop` run on Codex but capture nothing from its sessions, and
    `eval` and `loop` still spawn `claude`, item four below.
  - Partly closed in 6.7.0 by D-073: `secrets-guard` runs on Codex once the
    user trusts it (B-2b). Residual: the other five hooks do not run there —
    session tracking reads Claude Code's transcript format, observation keys on
    its tool names, and PreCompact's stdout contract is its own.
  - Residual: cross-skill handoffs keep the slash notation, read through the
    router's per-host note (B-6) — a host-neutral spelling reopens the frozen
    skill schema §4.1/§5 (`host-neutral-skill-handoffs`).
  - Partly closed in 6.7.0 by D-071: eval trials can run on Codex through
    the runner seam ([eval](eval.md) B-23), so a skill's behaviour on Codex
    can be measured; the measurement runs from the operator's machine and
    adds nothing to what a Codex install loads (B-2, B-2b).
    Residual: learning's enricher and curator and the loop still spawn
    `claude` (`runner-seam-learning-loop`).

## Data / domain model

The manifest pair — four hand-maintained files, each owned by one host:

| File | Read by | Carries |
|---|---|---|
| `.claude-plugin/plugin.json` | Claude Code | canonical `version`; `skills` as an array; `hooks` naming the registry |
| `.claude-plugin/marketplace.json` | Claude Code | `owner`, `plugins[0].version`, `source: "./"` |
| `.codex-plugin/plugin.json` | Codex CLI | mirrored `version`; `skills` as a string; `hooks` naming `./hooks/codex.json`; `interface` block |
| `.agents/plugins/marketplace.json` | Codex CLI | `interface.displayName`; `plugins[0].source` object; `policy` |
| `skills/core/<name>/agents/openai.yaml` | Codex CLI | `interface` (required when present); `policy.allow_implicit_invocation` for the three user-invoked skills |

Shapes worth knowing, verified rather than inferred — against codex-cli 0.151.0
unless a bullet names a later version:

- Codex's `skills` is a **bare string**, not an array. Both forms load
  identically — the rendered `<skills_instructions>` blocks were byte-identical
  across the two — so the string is the documented shape and the array buys
  nothing.
- Codex resolves skills through a **roots table**: one absolute root per source,
  with per-skill entries written relative to it. arcforge's root is
  `<codex-home>/plugins/cache/arcforge-dev/arcforge/<version>/skills/core`. A
  verification that counts absolute per-skill paths will read zero; count the
  `arcforge:<name>` entries instead — thirteen, because the three gated skills
  (B-2a) are kept out of the listing; sixteen with their Codex metadata files
  moved aside (codex-cli 0.156.1, 2026-10-01).
- **`.codex-plugin/plugin.json` wins outright.** A fixture whose Codex manifest
  declared no components, while its `.claude-plugin/plugin.json` declared both a
  skills directory and a `hooks` path, loaded neither — the Claude Code manifest
  was cached but never read. This is what makes the `hooks` key on the Claude
  Code manifest safe to add.
- `.claude-plugin/marketplace.json` **stays**. Codex tolerates it and prefers
  `.agents/plugins/marketplace.json` when both exist, with no warning either way.
- A local marketplace install copies the **whole source tree** into the plugin
  cache — `package.json`'s `files` array gates the npm payload and nothing about
  Codex. So `hooks/claude-code.json` *is* present in a Codex install; being
  present is harmless, being discoverable was not.

## Decisions

- **D-002** — Codex as a wrapped second harness was directionally decided at
  6.0.0 and left unscheduled.
- **D-013** — Codex packaging ships at 6.1.0, skills only, with the hook registry
  renamed out of Codex's discovery path.
- **D-039** — the boundary stays where D-013 drew it for 6.2.0; each open item
  is a Residual here and a wish in the backlog (B-2, B-3, B-6, B-7, B-8).
- **D-070** — 6.6.1 puts the CLI on Codex's `PATH` with a global npm install of
  the release tag, leaving D1/D9 and every skill unchanged (B-3, B-3a, B-5, B-6,
  B-8).
- **D-071** — 6.7.0 lets eval trials run on Codex through a runner seam, with
  the plugin's Codex payload unchanged (B-8).
- **D-072** — the slash handoff is measured on both hosts and kept as written;
  the notation question stays closed until a measurement says otherwise (B-6).
- **D-073** — 6.7.0 runs `secrets-guard` on Codex through a Codex-only
  registry the user trusts; the other hooks stay Claude Code only (B-1, B-2,
  B-2b, B-6, B-8).
- **D-077** — 6.7.0 adds a Codex-only SessionStart hook that points at `speccing`
  in a repo with `product/specs`, once the user trusts it (B-2, B-2b, B-2c, B-6).
- **D-078** — `secrets-guard` denies a commit that would add a credential, on
  Codex as on Claude Code (B-2b, B-6).

See the [ROADMAP Decision Log](../ROADMAP.md#decision-log).
