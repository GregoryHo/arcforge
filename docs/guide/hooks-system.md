# Hooks

arcforge ships six hooks and wires them into Claude Code across six session
events. They load automatically when the plugin is installed — there is nothing
to configure, and nothing to add to your `settings.json`. On Codex CLI two hooks
run, and only after you trust them: `secrets-guard`, and `speccing-pointer`, which
runs nowhere else. Their sections below say how.

Hooks run around the events of a session: it starts, you send a message, a tool
is about to run, a tool just ran, the context is about to be compacted, the
session stops. What follows is what each one actually does to your session.

## What runs, and when

| Event | Registration | What you notice |
|-------|--------------|-----------------|
| SessionStart | `inject-context` | A short summary of what carried over — activated instincts, pending actions, session aliases, and where your newest session archive is |
| SessionStart | `session-start` | Nothing; it creates this session's record in the background |
| UserPromptSubmit | `user-message-counter` | Nothing; it counts your messages |
| PreToolUse | `secrets-guard` | A warning if an edit or a write looks like it contains a credential; a `git commit` that would add one is blocked |
| PreToolUse | `observe-pre` | Nothing, unless you have enabled learning |
| PostToolUse | `compact-suggester` | A suggestion to `/compact` once the session gets long |
| PostToolUse | `observe-post` | Nothing, unless you have enabled learning |
| PreCompact | `pre-compact` | Nothing; it saves what would otherwise be lost to compaction |
| Stop | `session-end` | Nothing; it finalizes the session record |

Nine registrations, six hooks: session tracking accounts for three of them
(`inject-context`, `session-start`, `session-end`) and observation for two
(`observe-pre`, `observe-post`).

## The ones you will actually see

### `secrets-guard` — warns on edits, blocks commits

Before an `Edit` or `Write` lands, this hook scans the new content for credential
shapes: AWS access keys, private-key headers, Slack and GitHub tokens, and
hardcoded assignments like `api_key = "…"`. On a hit you get a warning, and the
edit goes ahead.

Before the agent runs a `git commit`, the hook scans the command text and the
lines the commit would add: what is staged, what a `git add` in the same command
is about to stage, and what `commit -a` or `commit <path>` picks up. On a hit the
commit is **blocked**, and the agent is told which file, which kind of credential,
and what to do:

- Remove it and read the value from an environment variable. If the key is real,
  rotate it.
- If it is a genuine example, put a word such as `example`, `dummy` or `fake` on
  that line, and commit again.
- If neither fits, commit from your own terminal. The hook only sees commands the
  agent runs.

No message ever echoes the matched string, so it cannot leak the secret. Lines and
paths that look like tests, examples, or fixtures are exempt, so the usual false
positives stay quiet. Only added lines count: removing a key is never blocked.

It blocks only when it is sure. It warns instead on a repository's first commit,
during a merge, and when it cannot tell which directory or files are meant, as in
`git add $FILES`. If the change is over 8 MiB, takes more than 3 seconds to read,
or cannot be read, the commit goes ahead and you are told it was not fully checked.
It does not read binary files, a message file passed with `-F`, or a commit made
inside a script, and it knows only the credential shapes above — an unquoted
`API_KEY=…` in a `.env` file is not one of them. Treat it as a safety net, not as
a replacement for keeping secrets out of the repository.

This is also the one of the six that runs on Codex CLI. There a file change
is a single `apply_patch` call, and the hook scans the lines each added or
updated file gains, with the same patterns and exemptions. Codex runs it only
after you trust it — at the *Hooks need review* prompt the first time you start
Codex after installing or upgrading arcforge, or later with `/hooks` — and
shows a warning in the interactive TUI; `codex exec` reports only that the
hook ran. A blocked commit shows in both, and the agent sees why.

### `speccing-pointer` — Codex CLI only

Codex shows its model a skill's name but not its description, so `speccing` does
not fire there on its own. When you start Codex in a directory with a
`product/specs` folder, this hook adds one line to the session's context: read the
`speccing` skill in full before changing code. In any other directory it adds
nothing.

**It does nothing until you trust it**, the same way as `secrets-guard`: at the
*Hooks need review* prompt, or later with `/hooks`, and again after each arcforge
upgrade. Until then, invoke `speccing` from the `$` picker. It looks only at the
directory the session starts in, so start Codex at the repo's root.

In a small trial (codex-cli 0.180.0, one fixture, the hook trusted), 6 of 6 runs
read the skill before their first edit, against 0 of 2 without the hook; in a repo
with no `product/` folder, 0 of 2 opened it.

### `compact-suggester` — a nudge when the session gets long

Counting tool calls, it suggests `/compact` at 50 and then every 25 after that.
Those points are fixed; what you have been doing over the last 20 tool calls
changes only the wording — mostly reads, active implementation, or mixed work —
with one exception: during a heavy writing stretch it skips the reminder at 75,
so it does not interrupt you mid-implementation.

It is a suggestion. Nothing compacts unless you say so.

### `inject-context` — what carries into a new session

At the start of a session — and again after a compaction rebuilds the context —
this hook injects a short summary: which instincts you have activated, and
whether anything is waiting for you — a diary draft ready for review, a finished
loop run, or drafts that never got enriched. You also see how many session
aliases this project has and how many patterns were promoted to global in the
past week.

When a session starts fresh — on startup or after `/clear`, not on a resume or
a compaction — and this project has a saved session archive, the hook adds one
more line, to you and to the model alike:

```
Previous session archive: parser, saved 2026-10-03. Read it: arcforge session resume parser
```

It names the newest archive by its alias, or by its file name and full path when
no alias points at it. That line is all it carries: the archive is not opened
and none of its text is injected, so reading it is still a step someone takes.
It appears whether or not learning is enabled. With no archive saved, there is
no line.

An archive exists only if a session saved one — `/arcforge:sessions` writes the
handover and saves it under a name. The record each session leaves by itself
(see below) is not read back into a new session by any hook.

If you have never enabled learning, there are no instincts and this is close to
silent.

## The quiet ones

`user-message-counter`, `session-start`, and `session-end` maintain the record of
the session itself: how long it ran, how much happened in it. Every session gets
one, as a JSON file under `~/.arcforge/sessions/`. That record is what the
learning loop reads later, and what a diary is built from.

Once a session passes the diary threshold — ten of your messages, or fifty tool
calls — `session-end` also writes a diary draft under `~/.arcforge/diaries/`.
The draft is built from the session record above — the counts and the files the
session touched — and its interpretive sections are left as `TO BE ENRICHED`
stubs.

Three further things happen at that same threshold, and **only if you have
turned learning on**: your ten most recent messages (truncated) are stored in
the session record, a short background run is started to fill the draft's stubs
in, and — once a few enriched diaries have accumulated — a note appears at your next
session start offering to reflect over them. With learning off, none of the
three does, so a draft you open will still have its stubs. That is the intended
state, not a failure: nothing warns you about it and nothing keeps offering to
process it.

`pre-compact` runs just before compaction and captures what is about to be
dropped, so the part of a long session worth keeping survives the boundary.

The two `observe` registrations record tool calls for pattern detection — again
only with learning on. With learning disabled, the default, each checks one
file, finds no configuration, and exits before doing any work. The session
record, its counts, and the diary draft are continuity, and they run either
way. To see where learning stands:

```bash
arcforge learn status
```

See the [learning guide](learning-dashboard.md) for what happens after you do.

## How hooks behave when something goes wrong

Every arcforge hook is **fail-open**. If one throws — a corrupt state file, a
full disk, a permissions problem — it exits quietly and your session continues
exactly as it would have. A hook can decline to do its own job; it can never
take the session down with it.

This is why you will not see hook stack traces. Internal diagnostics go to
stderr, where Claude Code discards them, and only deliberate user-facing messages
(the credential messages, the compact suggestion, the session summary) reach you.

## Blocking versus advisory

Of the events arcforge registers on, only `PreToolUse` is able to stop a tool
call. Everything else is advisory by construction: `PostToolUse` fires after the
work is done, and `SessionStart`, `PreCompact`, and `Stop` are not decision
points at all.

**arcforge denies one thing: a `git commit` that would add a credential.** Edits and
writes only warn, because there a false positive should cost you a sentence to read,
not a blocked edit. A commit is different: once a key is in history, it has to be
rotated.

## Blocking the session, and how arcforge avoids it

A synchronous hook runs on the critical path — the tool waits for it. The two
observation registrations are marked async precisely so their disk writes never
join that path, and the session-start record is built asynchronously for the same
reason. What is left on the synchronous path on every event is small and
bounded: a scan of the text you were about to write, a counter increment, a
context injection at the start. A `git commit` also waits while its changes are
read: usually 20 to 80 ms, and never more than about 3 seconds.

Two costs are added each time the diary threshold trips — 10 messages or 50 tool
calls since the last draft — on the Stop and PreCompact that trip it. The session
transcript is parsed to stamp the tools and files the diary draft shows, and a
short subprocess renders the draft (it is killed after 5 seconds). The parse reads
at most the last 8 MiB of the transcript, so its cost grows with the length of the
session only up to that bound: about 5 ms per MB, roughly 40 ms at most. Past the
bound, the diary's tool and file lists cover only that window, not the whole
session.

In practice hooks are not what makes a session feel slow. If one ever is, the
first thing to check is whether learning is enabled, since that is what turns the
observers from a single existence check into real work.

## Turning things off

There is no per-hook switch, because the hooks that could accumulate anything
about you are already gated behind learning being enabled:

```bash
arcforge learn disable --project
```

That stops observation and analysis for the project. To remove the hooks
entirely, uninstall the plugin — they load and unload with it.
