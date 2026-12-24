---
paths:
  - "hooks/**"
---

# Hooks

## Language

- Node.js only — no bash for hook logic
- Must be cross-platform

## Structure

```
hooks/
  claude-code.json        # Hook registry (named by the plugin manifest)
  __tests__/              # Node --test suites
  <hook-name>/
    main.js               # Entry point
    README.md             # Hook documentation
```

`session-tracker` is the one component with multiple entry points
(`start.js`, `end.js`, `inject-context.js`) because it spans the session
lifecycle; each is registered separately in `claude-code.json`.

## Error Handling

Silent catch — hooks must never crash the session:
```js
try { /* hook logic */ } catch { /* silently continue */ }
```

## Hook Input Schema

All hooks receive JSON via stdin. Common fields across all events:

| Field | All Events | Notes |
|-------|-----------|-------|
| `session_id` | ✓ | UUID |
| `transcript_path` | ✓ | Full path to session transcript |
| `cwd` | ✓ | Project working directory |
| `hook_event_name` | ✓ | Event type string |

Event-specific fields:

| Event | Extra Fields |
|-------|-------------|
| SessionStart | `source` (`startup\|resume\|clear\|compact`) |
| UserPromptSubmit | `permission_mode`, `prompt` |
| PreToolUse | `permission_mode`, `tool_name`, `tool_input`, `tool_use_id` |
| PostToolUse | `permission_mode`, `tool_name`, `tool_input`, `tool_response`, `tool_use_id` |
| Stop | `permission_mode`, `stop_hook_active`, `last_assistant_message` |
| SessionEnd | `reason` |

**IMPORTANT**: SessionStart uses `source` (not `trigger`). Values: `startup`, `resume`, `clear`, `compact`.

Use `readStdinSync()` + `parseStdinJson()` from `scripts/lib/utils.js` to read.

## Output Visibility

**Who sees hook output depends on the mechanism used:**

| Mechanism | Audience | Visible? | Use for |
|-----------|----------|----------|---------|
| `stderr` (`log()`, `console.error()`) | **Nobody** | **NO** — condensed into "N hooks ran", invisible even in Ctrl+O | Internal diagnostics only |
| `stdout` `{"systemMessage": "..."}` | **User** | **YES** — shown as "HookEvent:Tool says:" | Suggestions, warnings, notifications |
| `stdout` `{"hookSpecificOutput": {"additionalContext": "..."}}` | **Claude** | YES — injected into context | Context injection (SessionStart, UserPromptSubmit, PostToolUse — PostToolUse spike-verified v2.1.172, incl. Task-subagent tool calls; rendered as "PostToolUse:Tool hook additional context:") |
| `stdout` `{"decision": "block", "reason": "..."}` | **Claude** | YES — reason fed back to the model (PostToolUse renders it as "hook blocking error"; spike-verified v2.1.172) | Stop hooks (`outputDecision`); PostToolUse corrective blocking only — for non-error feedback prefer `additionalContext` |
| Exit code 2 | Claude Code engine | N/A — blocks action | Blocking hooks only (PreToolUse, UserPromptSubmit, Stop) |

**CRITICAL**: `stderr` is **invisible** in all events (verified: PostToolUse, Stop). Claude Code condenses it regardless of hook count. Do NOT use stderr for anything the user needs to see.

**PreCompact exception**: PreCompact stdout is reserved for transcript modification. `systemMessage` JSON is displayed as raw text in the status line, NOT rendered as a user-facing message. For user-visible notifications from PreCompact, use `addPendingAction()` — the next `SessionStart(source: "compact")` will pick it up via inject-context.js.

**Rules:**
- User-visible message → `output({ systemMessage: "..." })` (only mechanism that works)
- Context for Claude → `outputContext(text, eventName)` (SessionStart/UserPromptSubmit)
- Both at once → `outputCombined(userMsg, claudeCtx, eventName)` (verified: Claude Code processes all keys in a single JSON)
- PostToolUse feedback for Claude → `outputPostToolUseFeedback(reason, { systemMessage })` (exactly one merged JSON object; spike-verified v2.1.172 — model still receives `additionalContext` when `systemMessage` is present)
- Internal diagnostics → `log(msg)` (stderr, but user will never see it)
- Never use `console.log` — goes to stdout, contaminates hook protocol

## Shared Utilities

Import from `scripts/lib/utils.js` (canonical source):
- `readStdinSync()` — read stdin for hook chaining
- `log(msg)` — log to stderr
- `execCommand(cmd, args)` — safe execution (no shell injection)

## Dependencies

- Hooks have no npm dependencies and no separate package.json — tests run from
  the repo root via `npm run test:hooks` (Node native test runner)
- Do not add dependencies to the root `package.json` for hook-only needs

## Registration

Register hooks in `hooks/claude-code.json` — the path
`.claude-plugin/plugin.json` declares as its `hooks` key, which is the only
thing that loads the registry. It is deliberately NOT `hooks/hooks.json`: that
is the path Codex auto-discovers plugin hooks at, and `npm run check:hooks`
fails if a file reappears there.
- A matcher-group carries **only** `matcher` and `hooks`. Claude Code's schema
  knows no other key: an `id`, a `description` or any other annotation is
  dropped on load and warned about ("unknown keys ... ignored") at every
  session start. Names and descriptions for the entries live in
  `hooks/README.md`; `npm run check:hooks` fails if one returns to the JSON
- Use `"async": true` for non-blocking hooks (e.g., logging, tracking)
- Use `${CLAUDE_PLUGIN_ROOT}` (with braces) for all path references
- Handler types: `command` (shell), `prompt` (LLM evaluation), `agent` (multi-turn subagent)

`hooks/codex.json` is the Codex registry, named only by
`.codex-plugin/plugin.json`. It carries two commands: `secrets-guard`'s Codex
entry (`hooks/secrets-guard/codex.js`, which maps Codex's payload and calls the
same `evaluate`) and the Codex-only `hooks/speccing-pointer/codex.js` (D-077).
`check:hooks` allowlists exactly those, each on its own event. A Claude Code hook
does not go there by adding a line: running another hook on Codex is a decision
(D-073), and the allowlist edit is how it is recorded. Its commands use
`${PLUGIN_ROOT}`, Codex's placeholder.

## Module Pattern

```js
if (require.main === module) { main(); }
```

Export testable functions separately from the entry point.

## Testing

- Tests live in `hooks/__tests__/` — run with `npm run test:hooks` (Node `--test`)
- Use `require('node:test')` + `require('node:assert')`
- Module cache: tests must `delete require.cache[...]` in `beforeEach` (hooks use module-level state)
- Isolate environment variables in tests — restore in teardown

## Safe Execution

Use `execCommand()` from utils or `execFileSync` with array arguments — never string interpolation with shell commands. See `security.md` for details.
