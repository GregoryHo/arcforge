/**
 * help.js - Usage help text for the arcforge CLI.
 */

// Print usage help
function printHelp() {
  console.log(`
arcforge CLI - engine surface for the arcforge skill toolkit

USAGE:
  arcforge <command> [options]

COMMANDS:
  worktree add <name> [--branch <b>] [--from <ref>] [--setup]
      Create a generic (non-epic) worktree at ~/.arcforge/worktrees/.
      --branch         Branch to check out (default: <name>; created if missing)
      --from           Base ref when creating a new branch (default: HEAD)
      --setup          Auto-detect and run installer (npm/pip/cargo/go)

  worktree list [--json]
      List all worktrees annotated by kind: base|epic|generic|external.

  worktree remove <name> [--force]
      Remove a generic worktree and prune git metadata. Worktrees carrying an
      .arcforge-epic marker are refused.
      --force          Remove even with uncommitted changes

  loop --tasks <file> [--max-runs N] [--max-cost N] [--task-timeout N] [--model <tier>]
       [--permission-mode <mode>] [--allowed-tools <tools>] [--verify-cmd "..."]
       [--verifier] [--max-retries N] [--reset]
      Run autonomous cross-session execution loop over a markdown task list.
      --tasks            Task list to work through (required); the loop's only task state
      --max-runs         Maximum iterations (default: 50)
      --max-cost         Maximum cost in dollars (default: unlimited)
      --task-timeout     Per-session timeout in seconds (default: 600)
      --model            Pass --model through to spawned claude sessions
      --permission-mode  Pass --permission-mode through to spawned claude sessions
      --allowed-tools    Pass --allowed-tools through to spawned claude sessions
      --verify-cmd       Fallback acceptance floor for tasks with no own verify: line
      --verifier         After the floor passes, spawn an independent verifier agent;
                         FAIL → retry with feedback, exhausted/unparseable → block (opt-in)
      --max-retries      Verifier feedback retries before blocking (default: 2)
      --reset            Archive prior state to .arcforge-loop.archive/ and start fresh

  eval list                          List eval scenarios
  eval run <name> [--k N] [--model]  Run eval trials
      --no-isolate   Run without isolation (default: isolated)
      --plugin-dir   Plugin directory for semi-isolated mode
      --max-turns    Max turns for Claude CLI (overrides scenario)
      --effort       Reasoning effort passed to spawned trials
      --harness      CLI the trials run on: claude (default) or codex
  eval preflight <name>              Run baseline trials to check scenario discriminability
      --plugin-dir   Plugin dir the A/B will load (sets the baseline budget; nothing is loaded)
      --max-turns    Max turns for the baseline trials (pass what you will pass to eval ab)
      --baseline-skill-file  Run the baseline a two-text eval ab will run, injected with this file's text
      --stage-skill-files  With --baseline-skill-file: stage that file's directory for the baseline
      --effort       Reasoning effort passed to spawned trials
      --harness      CLI the baseline trials run on: claude (default) or codex
  eval lint <name>                   Validate scenario file (sections, assertion shape)
  eval ab <name> [--skill-file path] A/B skill/workflow eval (requires prior PASS preflight)
      --plugin-dir   Plugin directory for treatment trials (workflow scope only)
      --max-turns    Max turns for both arms (overrides scenario)
      --stage-skill-files  Skill scope: copy the skill file's directory outside the trial for the injected arm
      --baseline-skill-file  Skill scope: inject the baseline with this file's text, comparing two skill texts
      --also-stage   With --stage-skill-files: also stage this skill directory for the treatment
      --interleave   Alternate baseline/treatment trials instead of running arms back-to-back
      --effort       Reasoning effort passed to spawned trials
      --harness      CLI both arms run on: claude (default) or codex (skill scope only)
  eval compare <name>                Compare A/B results
      --no-analyzer  Print the verdict without spawning the analyzer session
  eval report [name] [--since ISO] [--json]
                                     Benchmark report, optionally bounded to recent result rows
  eval history                       List benchmark snapshots
  eval audit [--top N]               Audit grading history for promotion/retirement candidates
  eval dashboard [--port N]          Live web dashboard (default: 3333)

  learn status [--json]
                                     Show optional learning enablement state.
  learn enable --project|--global [--json]
                                     Explicitly enable learning for project or global scope.
  learn disable --project|--global [--json]
                                     Disable new learning observations/analyzer runs for a scope.
  learn analyze                      DEPRECATED — the statistical analyzer was retired;
                                     use 'learn dashboard' for candidate review.
  learn inbox --project [--json]
                                     Compact grouped review queue with next commands (project scope only).
  learn review --project [--json]
                                     Every candidate for this project, as the dashboard's cards (project scope only).
  learn drafts --project [--json]
                                     List candidates with materialized drafts awaiting activation (project scope only).
  learn inspect <candidate-id> --project [--json]
                                     Read-only review summary: evidence summaries, a redacted body
                                     preview, draft paths and next actions (project scope only).
  learn approve|reject <candidate-id> --project [--json]
                                     Record user authorization decision for a candidate; reject also
                                     retires an approval that cannot proceed (project scope only).
  learn accept <candidate-id> --project [--json]
                                     Approve and materialize drafts in one step; never activates.
  learn materialize <candidate-id> --project [--json]
                                     Write approved candidate drafts without activating behavior, or
                                     rewrite a materialized candidate's lost or edited draft from the
                                     stored record (project scope only).
  learn activate <candidate-id> --project [--json]
                                     Promote materialized drafts to active artifacts (project scope only).
  learn dashboard [--port N]
                                     Start a localhost review dashboard for learning suggestions
                                     (default port: 3334). User-friendly alternative to the
                                     inbox/inspect/accept/activate CLI flow.

  The workflow subgroups below take the entity id POSITIONALLY; everything else
  is a flag. --project defaults to the current project directory name, --date to
  today, and --session to $CLAUDE_SESSION_ID.

  learn diary path [--draft] [--project P] [--date D] [--session S]
                                     Print the diary path (or its draft path) for that session.
  learn diary save --content "..." [--project P] [--date D] [--session S]
                                     Write a diary entry.
  learn diary finalize [--project P] [--date D] [--session S]
                                     Promote an auto-generated draft to the final diary (rename,
                                     not a merge — edit the draft first).
  learn reflect scan [--project P] [--json]
                                     Pick the reflection strategy and list the diaries it covers.
  learn reflect record <reflect-id> [--diaries "a,b"] [--reflection FILE] [--summary "..."]
                                     Mark those diaries processed AND write the curator's
                                     reflection evidence record. Id must start with 'reflect-'.
  learn instinct status [--project P] [--json]
                                     Show instincts with confidence bars, grouped by domain.
  learn instinct check <id> [--project P]
                                     Report whether that instinct id already exists.
  learn instinct save <id> --trigger "..." --action "..." [--source manual|reflection]
                       [--domain D] [--evidence "..."] [--evidence-count N]
                                     Write an instinct. --source selects the confidence cap.
  learn instinct confirm|contradict <id> [--project P] [--json]
                                     Record agreement/disagreement with a detected pattern;
                                     a contradiction below the archive threshold archives it.
  learn instinct deactivate <id> --project [--json]
                                     Take an activated instinct of this project out of the
                                     injected set — the dashboard's Deactivate, audited the same.
                                     Future sessions no longer receive it. --project takes no value.
  learn instinct restore <name> --project [--json]
                                     Move an archived instinct of this project back, whether decay
                                     or a contradiction archived it; refused when an active
                                     instinct of that name exists. --project takes no value.
  learn recall record <recall-id> [--query "..."] [--instinct-ids "a,b"] [--summary "..."]
                                     Write the curator's evidence record for a manual recall.
                                     Id must start with 'recall-'.

  obsidian register --path <p> --name <n> [--default] [--preset <p>] [--scope "..."]
                          [--search-preferred filesystem|qmd|obsidian-cli] [--qmd-collection <name>]
                                     Add a vault to the registry at ~/.arcforge/obsidian-vaults.json.
                                     First-registered vault becomes default automatically.
                                     --qmd-collection implies --search-preferred=qmd.
  obsidian unregister <name>         Remove the named vault entry (vault files untouched).
  obsidian set-default <name>        Set the default vault.
  obsidian list-vaults [--json]      List registered vaults.

  session save <alias> --from <path|-> [--session <id-prefix>] [--force]
                                     Archive the five handover sections (Where it stands, Done,
                                     Unfinished, Decisions, Next) from a file, or stdin with -,
                                     under an engine-written metrics header, and point <alias> at
                                     it. Stored in ~/.arcforge/sessions/<project>/<date>/.
                                     The header's counts are as the session-tracker record holds
                                     them at its lastUpdated stamp — since the record's last diary
                                     capture or resume, not since the session began.
                                     --session        Read that record instead of the latest one
                                     --force          Repoint an existing alias (no archive is replaced)
  session resume <alias|path>        Print an archive or a .handovers/ file — its five sections only.
  session list [--limit N] [--json]  List this project's archives, newest first (default: 20).
  session alias set <name> <archive-path> [--force]
                                     Point an alias at an archive; --force overwrites a name.
  session alias remove <name>        Remove an alias (the archive stays).
  session alias list [--json]        List this project's aliases.

ENVIRONMENT:
  All optional; each has a default.
  CLAUDE_PROJECT_DIR              Project root directory (default: cwd)
  CLAUDE_SESSION_ID               Default --session for learn diary
  ARCFORGE_HOME                   State root (default: ~/.arcforge)
  ARCFORGE_EVAL_TRIAL_TIMEOUT_MS  Eval per-trial ceiling in ms (default: 900000)
  CLAUDE_PACKAGE_MANAGER          Installer for worktree add --setup
  EVAL_DEBUG                      Print eval trial diagnostics to stderr
  NO_COLOR                        Never color stderr output

EXAMPLES:
  arcforge worktree list --json
  arcforge loop --tasks TASKS.md --max-runs 10
  arcforge eval list
`);
}

module.exports = { printHelp };
