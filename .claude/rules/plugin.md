# Plugin

arcforge ships **one source tree with two plugin manifests**: Claude Code reads
`.claude-plugin/`, Codex CLI reads `.codex-plugin/` + `.agents/plugins/`. There is
no platform-specific source split — see *The Codex manifest pair* below for what
each target actually loads.

## Plugin Manifest (`.claude-plugin/plugin.json`)

- Required field: `name` (kebab-case, becomes namespace prefix)
- Optional metadata: `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords`
- Component path fields available: `commands`, `agents`, `skills`, `hooks`, `mcpServers`, `outputStyles`, `lspServers`
- `hooks`: declare it as `"./hooks/claude-code.json"`. It is not optional and
  not conventional — see *Hook Registration* below

## Skill Discovery and the `skills` Whitelist

Skills live in **lifecycle buckets** — `skills/core/<name>/`, plus
`in-progress/` and `deprecated/` as needed — and `plugin.json` carries a single
directory entry:

```json
"skills": ["./skills/core/"]
```

**Verified mechanics** (empirically tested against Claude Code, not inferred):

- Nested directories are **not** auto-discovered. Remove the `skills` field and
  a nested layout loads nothing. The whitelist is not a filter — it is the only
  way to load a nested layout.
- The whitelist accepts **directory entries**: `"skills": ["./skills/core/"]`
  loads every skill under that directory in one entry.
- The loaded identifier is the skill's `name` (== dirname); the bucket segment
  does not appear in it, so a move between buckets never changes an invocation.

Consequences to work with, not around:

- Only `core/` ships. `in-progress/` and `deprecated/` are on-disk holding areas
  that never load, so they need no manifest edit and no exclusion rule.
- Promoting or retiring a skill is a **`git mv` between buckets** — the manifest
  does not change.
- The buckets are not tracked when empty; create one at the moment a skill moves
  into it rather than keeping a placeholder.
- Guards resolve skills through the bucket. The bucket list and the shipped
  bucket have a single point, `tests/skill-buckets.json`: `tests/scripts/skill-tree.js`
  reads it for jest, `scripts/check-doc-refs.js` for `check:docs`, and
  `tests/skills/test_skill_structure.py` for pytest, and `tests/scripts/skill-tree.test.js` fails on a second hardcoded
  copy. The D8 lint treats a bucket segment as generic tree access and keys on
  the skill name inside it.

## Versioning

- `plugin.json` is the canonical version (wins if `marketplace.json` also sets one)
- Every other location that must match is enumerated in
  `scripts/check-version-sync.js` (`LOCATIONS`) and enforced by
  `npm run check:versions` — sync against that list, don't maintain a copy of it
- Bumping the version is critical — plugin code is cached by version, so changes
  without a version bump don't propagate to installed copies

## Marketplace (`.claude-plugin/marketplace.json`)

- Required: `name`, `owner.name`, `plugins` array
- Installation: `claude plugin install arcforge@arcforge-dev`
- Source types: GitHub repo, git URL, npm, pip, relative path

## The Codex manifest pair (`.codex-plugin/` + `.agents/plugins/`)

Codex CLI installs from the same repo root over a second manifest pair. Both
files are hand-maintained alongside their Claude Code twins; nothing generates
one from the other.

| File | Read by | Carries |
|---|---|---|
| `.claude-plugin/plugin.json` | Claude Code | canonical `version`, `skills` array |
| `.claude-plugin/marketplace.json` | Claude Code | `owner`, `plugins[0].version`, `source: "./"` |
| `.codex-plugin/plugin.json` | Codex CLI | mirrored `version`, `skills` **string**, `hooks: "./hooks/codex.json"`, `interface` block |
| `hooks/codex.json` | Codex CLI | the two hooks Codex runs: `secrets-guard`'s Codex entry (D-073) and `speccing-pointer` (D-077) |
| `.agents/plugins/marketplace.json` | Codex CLI | `interface.displayName`, `plugins[0].source` object, `policy` |
| `skills/core/<name>/agents/openai.yaml` | Codex CLI | `interface` (required when the file exists), `policy.allow_implicit_invocation` |

Differences that are deliberate, not oversights:

- **`skills` is a bare string** (`"./skills/core/"`), not an array. Both forms
  load identically on codex-cli 0.151.0 — spike-verified byte-identical
  `<skills_instructions>` blocks — so the string is the documented shape and the
  array buys nothing.
- **Skills are namespaced `arcforge:<name>`** on Codex, same as Claude Code's
  `/arcforge:<name>`. All 16 load from one directory entry — re-verified
  2026-10-01 on codex-cli 0.156.1: `codex debug prompt-input` listed 13
  `arcforge:` entries (the 3 user-invoked ones withheld, see below) and 16 with
  their `agents/openai.yaml` moved aside. Codex has no
  slash commands for skills — the user reaches one through the composer's `$`
  mention picker — so the router and the README label the `/` rows as Claude
  Code's. Whether that mention token carries the `arcforge:` namespace was NOT
  established: every bundled `default_prompt` writes a bare `$name`, but those are
  prose examples (two use a display name, `$Presentations`), and no free probe
  resolves a mention. Do not assert a literal `$` token until someone measures it.
- **User-invoked skills need a second declaration, and it is not a manifest
  edit.** `disable-model-invocation: true` is Claude Code's key and does nothing
  on Codex: spike-verified on codex-cli 0.152.1, `codex debug prompt-input`
  listed every shipped skill — the 3 user-invoked ones included — and Codex's own
  bundled validator rejects the key ("must be false"). Codex's equivalent is a
  skill-local `skills/core/<name>/agents/openai.yaml` with
  `policy.allow_implicit_invocation: false`; adding it to the 3 dropped exactly those three
  from the same listing. These files are **Codex-only metadata Claude Code ignores**, they
  live inside the skill so D1 §4.3 holds, and Codex's validator requires a
  non-empty `interface.display_name` + `interface.short_description` whenever the
  file exists — a policy-only manifest is rejected. The two mechanisms are pinned
  to one set, both directions, by `tests/skills/test_skill_structure.py`.
- **The Claude Code hooks are kept out of Codex's reach by the registry's filename, not by a
  manifest key.** Codex auto-discovers plugin hooks at `hooks/hooks.json`
  *whether or not a manifest names them* — spike-verified: a fixture whose
  manifest was silent still fired every event it declared there. So arcforge's
  registry lives at `hooks/claude-code.json`, which Codex never looks for. Same
  spike, same paid turn: the renamed fixture produced zero hook firings while
  the positive control produced sixteen. The Codex manifest names only
  `./hooks/codex.json` (next bullet) — a statement of intent, not the guard,
  since the leak fires from discovery whether a manifest names the path or
  not — and `npm run check:hooks` gates all three halves — the Claude Code
  declaration, the Codex declaration, and the absence of `hooks.json` /
  `hooks/hooks.json`.
  Do not "simplify" this by moving the registry back to the conventional name:
  that re-opens the leak, and no hook-trust prompt stands in the way of a user
  who grants trust once for some other plugin.
- **Two hooks run on Codex, from `hooks/codex.json` (D-073, D-077).** It registers
  `node "${PLUGIN_ROOT}/hooks/secrets-guard/codex.js"` on PreToolUse and
  `node "${PLUGIN_ROOT}/hooks/speccing-pointer/codex.js"` on SessionStart, and
  nothing else; `check:hooks` allowlists exactly those pairs. Measured on codex-cli
  0.179.0 (#329): Codex substitutes `${PLUGIN_ROOT}` (it also exports
  `CLAUDE_PLUGIN_ROOT`), runs a plugin hook only after the user trusts it
  through the startup review or `/hooks`, and pins that trust to the plugin's
  content hash, so any changed file asks again. Its source parses a plugin hook
  file strictly and drops the whole file over an unknown key; which keys beyond
  `type` and `command` it accepts (`async`?) was not measured, so the allowlist
  permits only those two. A file change arrives as
  `apply_patch` with the patch text in `tool_input.command`, which the Codex
  entry maps to Write/Edit before calling `main.js`'s `evaluate`.
- **`.claude-plugin/marketplace.json` stays.** Codex tolerates it and prefers
  `.agents/plugins/marketplace.json` when both exist — spike-verified with two
  distinguishable marketplace names, no warning either way.
- **Version parity is enforced.** `.codex-plugin/plugin.json` is the 9th row in
  `scripts/check-version-sync.js`. The Codex marketplace schema carries no
  version field, so `.agents/plugins/marketplace.json` is not a version location.
- **`package.json` `files` does not gate the Codex payload.** `codex plugin add`
  from a local marketplace copies the whole source tree into
  `$CODEX_HOME/plugins/cache/<marketplace>/<plugin>/<version>/`. Keep `files`
  correct for npm, but never assume it narrows what Codex ships.

Product-level rationale — why Codex gets skills and nothing else — is
`product/specs/codex-harness.md`.

## Hook Registration

- `hooks/claude-code.json`, declared by `.claude-plugin/plugin.json` as
  `"hooks": "./hooks/claude-code.json"`. Claude Code honours a manifest `hooks`
  path — verified on 2.1.258 via `--plugin-dir` against a negative control (key
  removed ⇒ no hooks ran), so the filename is genuinely free. The conventional
  `hooks/hooks.json` is left empty on purpose; see *The Codex manifest pair* above
- **Residual:** that manifest key is now the ONLY thing loading the registry. If
  a future Claude Code stops honouring it, every hook goes silent and no static
  check can tell — `check:hooks` proves the wiring is self-consistent, not that
  the host reads it. A live session is the only proof. Three are on record: the
  source tree via `--plugin-dir` (2.1.258); on 2026-09-30 with 2.1.285, the
  6.1.0 copy installed from the directory-sourced `arcforge-dev` marketplace;
  and on 2026-10-01 with 2.1.286, 6.1.1 installed from the **GitHub-sourced**
  marketplace (`claude plugin marketplace add GregoryHo/arcforge`) into a fresh
  `CLAUDE_CONFIG_DIR` — the payload is a copy under
  `plugins/cache/arcforge-dev/arcforge/6.1.1/`, no git checkout, and one `-p`
  session in an empty directory wrote its record under
  `~/.arcforge/sessions/<dir>/`, which only `session-tracker` does. The same
  session's `--debug` log carries no `unknown keys` line for arcforge, where
  the cached 6.1.0 copy still logs one (#188). Caveat for the directory-sourced
  marketplace: its components resolve from the **source directory**, not the
  cache — the debug log loads skills from `<repo>/skills/core` and the
  observer daemon runs from `<repo>/scripts/`, with `installPath` pointing at
  the cache all the same — so the 2026-09-30 reading proved the manifest key,
  not the cache path. Only the GitHub-sourced install exercises the cache
- Use `${CLAUDE_PLUGIN_ROOT}` (with braces) for all path references in hooks
- Handler types: `command` (shell), `prompt` (LLM evaluation), `agent` (multi-turn subagent)
- Supported events: SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, PostToolUseFailure, PreCompact, Stop, SubagentStop, SubagentStart, SessionEnd, PermissionRequest, Notification, TeammateIdle, TaskCompleted

## Environment Variables (available in hooks)

| Variable | Scope | Description |
|----------|-------|-------------|
| `${CLAUDE_PLUGIN_ROOT}` | All hooks | Absolute path to plugin directory |
| `$CLAUDE_PROJECT_DIR` | All hooks | Project root directory |
| `$CLAUDE_ENV_FILE` | SessionStart only | File to persist env vars |
| `$CLAUDE_CODE_REMOTE` | All hooks | `"true"` in web environments, unset in CLI |

There is no arcforge-specific env var, deliberately: skills reach the engine by
subprocess CLI (D1), never by injected environment. Don't introduce one.

`${CLAUDE_PLUGIN_ROOT}` is a **hooks-only** variable — spike-verified UNSET in
skill-triggered Bash. The skill → engine boundary is the bare `arcforge` CLI
(D9): Claude Code adds every loaded plugin's `bin/` to PATH, and `bin/arcforge`
is the shim to `scripts/cli.js` (D1, see `.claude/rules/architecture.md`). On
Codex, which adds no plugin `bin/`, the global npm install of the same release
supplies the command (`package.json` `bin` → `scripts/cli.js`; D-070).

## Plugin Directory Layout

- `.claude-plugin/` — only `plugin.json` + `marketplace.json` go here
- `.codex-plugin/` — only `plugin.json` goes here; the Codex marketplace file
  lives at `.agents/plugins/marketplace.json` (the location Codex looks in)
- Component dirs at plugin root: `skills/` (bucketed, see above), `hooks/` —
  shared by both manifests, never duplicated per target
- Skills become namespaced when installed: `/arcforge:<skill-name>` on Claude
  Code, `arcforge:<skill-name>` on Codex — the bucket is a layout detail, never
  part of the name
- There is no `agents/`, `templates/`, or `commands/` directory. `.agents/` is
  the Codex marketplace location and is not a component dir. Adding a new
  component type is a design decision, not a convenience

## Distribution

- `package.json` `files` array controls the npm payload — it does **not** gate
  what a marketplace install copies (see the Codex manifest pair above)
- Claude Code: GitHub marketplace (`claude plugin install arcforge@arcforge-dev`)
- Codex CLI: `codex plugin marketplace add GregoryHo/arcforge` then
  `codex plugin add arcforge@arcforge-dev`, then
  `npm install -g github:GregoryHo/arcforge#vX.Y.Z` for the CLI (D-070). arcforge
  is not on the npm registry; the GitHub tag is what pins the CLI to the plugin
  release, and `check:versions` gates the README's two copies of that tag
- Plugin scopes: `user` (default), `project`, `local`, `managed`
