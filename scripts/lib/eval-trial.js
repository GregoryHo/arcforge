/**
 * eval-trial.js - Run one eval trial: spawn the agent session, classify how it ended
 *
 * Owns the per-trial ceiling, the trial prompt, the transcript file, and the
 * TrialResult row a trial produces before grading. eval.js orchestrates trials
 * and re-exports the public functions here; this module never imports ./eval.
 *
 * Zero external dependencies — Node.js standard library only.
 */

const fs = require('node:fs');
const path = require('node:path');
const { execCommand, ensureDir, getTimestamp, CLAUDE_MAX_BUFFER } = require('./utils');
const {
  compactDate,
  parseEvalName,
  resolveMaxTurns,
  reservedNameError,
} = require('./eval-scenario');
const {
  repoCommit,
  createTrialDir,
  cleanupTrialDir,
  runSetup,
  writeIsolationSettings,
  buildIsolationSettings,
} = require('./eval-trial-env');
const { sessionShim, declaredEnvironment, trialEnv } = require('./eval-trial-environment');
const {
  DEFAULT_HARNESS,
  resolveHarness,
  harnessModeError,
  buildCodexArgs,
  parseCodexJsonOutput,
} = require('./eval-harness');
const {
  TRANSCRIPT_FORMAT,
  parseStreamJsonOutput,
  parseActionsFromTranscript,
} = require('./eval-transcript');
const {
  isTrialKilled,
  isOutputComplete,
  isProviderRefusal,
  isSpawnFailure,
} = require('./eval-trial-outcome');
const { watchForWrites } = require('./eval-trial-guard');
const { changedCopies } = require('./eval-skill-staging');

// Roots already reported as too large for the write check in this process.
const warnedTooLarge = new Set();

// Mirror of eval.js constants to avoid circular imports
const RESULTS_DIR = path.join('evals', 'results');

// Per-trial ceiling for the spawned `claude -p` session. 900s is the standing
// instrument (see the lineage note at the execCommand call); a treatment whose
// pipeline builds or renders can run past it on a loaded machine, so one run can
// move the ceiling without editing the engine. A killed trial never scores.
const DEFAULT_TRIAL_TIMEOUT_MS = 900000;

/**
 * Resolve the per-trial timeout: ARCFORGE_EVAL_TRIAL_TIMEOUT_MS when set, else the default.
 * @param {NodeJS.ProcessEnv} [env] - Environment to read (injectable for tests)
 * @returns {number} Timeout in milliseconds
 */
function resolveTrialTimeoutMs(env = process.env) {
  const raw = env.ARCFORGE_EVAL_TRIAL_TIMEOUT_MS;
  if (raw === undefined || raw === '') return DEFAULT_TRIAL_TIMEOUT_MS;
  const ms = Number(raw);
  if (!Number.isInteger(ms) || ms <= 0) {
    throw new Error(
      `ARCFORGE_EVAL_TRIAL_TIMEOUT_MS must be a positive integer of milliseconds, got ${JSON.stringify(raw)}`,
    );
  }
  return ms;
}

/**
 * Run a single eval trial by spawning a Claude session.
 * Runs in a temp directory for workspace safety. When isolated (default),
 * plugins are disabled and MCP servers stripped. When not isolated,
 * the agent has access to the full toolkit (plugins, MCP, skills, hooks).
 * @param {EvalScenario} scenario - The eval scenario
 * @param {number} trialNumber - Trial number (1-indexed)
 * @param {number} totalTrials - Total number of trials (k)
 * @param {Object} options - Run options
 * @param {string} [options.projectRoot] - Project root (for transcript storage + code grading)
 * @param {string} [options.isolationSettings] - Cached isolation settings JSON
 * @param {boolean} [options.isolated=true] - Whether to disable plugins and MCP
 * @param {string} [options.pluginDir] - Plugin directory for semi-isolated mode
 * @param {number} [options.maxTurns] - Max turns for Claude CLI
 * @param {string} [options.harness='claude'] - Which CLI runs the session (B-23)
 * @param {string[]} [options.watchRoots] - Extra directories the write check watches;
 *   nothing is loaded from them (a comparison's baseline watches the plugin root)
 * @param {{ baseDir?: string, alsoBaseDir?: string, alsoName?: string, textHash?: string, filesHash?: string, staged?: boolean, alsoStaged?: boolean, alsoFilesHash?: string, copies?: Array<{ dir: string, filesHash: string }>, baselineHash?: string, baselineFilesHash?: string }} [options.skillInjection] -
 *   What this arm was injected with: its staged skill directory, the hash of
 *   its skill text and the digest of its staged files. And the conditions both
 *   arms record: whether the run stages skill files, the hash of the text the
 *   baseline was given, if any, and the digest of the files staged for it;
 *   whether the treatment was given a second staged skill, and its digest
 *   (B-22). copies is every directory staged for this trial: each is watched for
 *   writes while it runs and digested again after it
 * @returns {TrialResult} Trial result
 */
function runTrial(scenario, trialNumber, totalTrials, options = {}) {
  const {
    projectRoot = process.cwd(),
    label,
    isolationSettings,
    isolated = true,
    model,
    effort,
    runId,
    pluginDir: rawPluginDir,
    maxTurns: rawMaxTurns,
    watchRoots = [],
    skillInjection = {},
  } = options;
  const harness = resolveHarness(options.harness);
  // Refused before any session: no row of such a run could be filed correctly.
  const reserved = reservedNameError(scenario.name);
  if (reserved) throw new Error(reserved);
  // Read ahead of the first session, so a run's rows name the commit it
  // started from (stampRow), not one a trial or the operator moved to.
  repoCommit(projectRoot);
  // Resolved before anything else so a bad override is refused ahead of the
  // fixture Setup and the session (B-10), and recorded on every row it produces.
  const trialTimeoutMs = resolveTrialTimeoutMs();
  declaredEnvironment(scenario, projectRoot); // a bad ## Environment line is refused the same way
  const timestamp = getTimestamp();

  const buildInfraError = (error, errorType, extra = {}) => {
    const evalName = label ? `${scenario.name}-${label}` : scenario.name;
    return {
      eval: evalName,
      trial: trialNumber,
      k: totalTrials,
      passed: false,
      grader: scenario.grader,
      score: 0,
      timestamp,
      duration_ms: null,
      api_duration_ms: null,
      input_tokens: null,
      output_tokens: null,
      trialTimeoutMs,
      error,
      errorType,
      infraError: true,
      ...ranWith(),
      ...(runId ? { runId } : {}),
      ...extra,
    };
  };

  // Merge CLI overrides with scenario defaults (only when not fully isolated)
  const pluginDir = rawPluginDir || (!isolated ? scenario.pluginDir : undefined) || undefined;
  const resolvedMaxTurns = resolveMaxTurns({
    maxTurns: rawMaxTurns,
    scenarioMaxTurns: scenario.maxTurns,
    pluginDir,
  });
  const contained = isolated || Boolean(pluginDir);
  // Refused before the fixture exists: a mode this harness cannot run (B-23).
  const modeError = harnessModeError(harness, { pluginDir, isolated });
  if (modeError) throw new Error(modeError);
  const codex = harness !== DEFAULT_HARNESS;
  // The run conditions every row records, which readers pool by (B-8). Model and
  // effort are the flag when one was passed; else Claude Code's default for a
  // contained trial (it does not read the user settings file), or whatever that
  // file sets for one that does. The scenario's ## Environment declaration is
  // recorded beside them as written; it is not a pooling condition, since a
  // scenario that changes it bumps its ## Version.
  function ranWith() {
    const unset = isolated || pluginDir ? 'default' : 'user-settings';
    return {
      model: model || unset,
      effort: effort || unset,
      // Codex has no turn budget: its trials ran with none, whatever was asked.
      maxTurns: codex ? null : (resolvedMaxTurns ?? null),
      pluginDir: Boolean(pluginDir),
      isolation: pluginDir ? 'plugin-dir' : isolated ? 'isolated' : 'toolkit',
      environment: scenario.environment || [],
      // Recorded only off the default harness, so Claude Code rows pool with
      // those written before the field existed (B-23). A Codex row also says
      // that the operator's global AGENTS.md reached it (D-071).
      ...(codex ? { harness, operatorInstructions: 'codex-global-agents-md' } : {}),
      // Recorded only by a run that staged skill files, so a run that did not
      // pools with rows written before the field existed (B-19).
      ...(skillInjection.staged ? { stageSkillFiles: true } : {}),
      // Which text the baseline of this run was given, on both arms' rows; a
      // run whose baseline was given none records nothing (B-20).
      ...(skillInjection.baselineHash ? { baselineSkillHash: skillInjection.baselineHash } : {}),
      // And which files were staged for that baseline: the same text over
      // other files is another baseline.
      ...(skillInjection.baselineFilesHash
        ? { baselineSkillFilesHash: skillInjection.baselineFilesHash }
        : {}),
      // Not a pooling condition: which text this arm was injected with.
      ...(skillInjection.textHash ? { skillTextHash: skillInjection.textHash } : {}),
      // Nor is this: the digest of the directory staged for this arm.
      ...(skillInjection.filesHash ? { skillFilesHash: skillInjection.filesHash } : {}),
      // Whether the treatment was given a second staged skill, on both arms'
      // rows; a run without one records nothing (B-22).
      ...(skillInjection.alsoStaged ? { alsoStaged: true } : {}),
      // Not a pooling condition: the digest of that second directory.
      ...(skillInjection.alsoFilesHash
        ? { alsoStagedFilesHash: skillInjection.alsoFilesHash }
        : {}),
    };
  }

  // Validate pluginDir exists before running trial
  if (pluginDir && !fs.existsSync(path.resolve(pluginDir))) {
    return buildInfraError(`Plugin dir does not exist: ${pluginDir}`, 'plugin_dir_missing');
  }

  // Always run in trial dir for workspace safety
  const trialDir = createTrialDir(scenario.name, trialNumber, projectRoot);
  // One environment for Setup and the session; an arm never gets its own.
  let env;
  try {
    env = trialEnv(trialDir, scenario, { projectRoot, contained, harness });
  } catch (error) {
    // No row can describe a trial that never had an environment: leave nothing behind.
    cleanupTrialDir(trialDir);
    throw error;
  }
  try {
    if (scenario.setup) runSetup(scenario.setup, trialDir, projectRoot, env);
  } catch (error) {
    return buildInfraError(error.message || String(error), 'setup_failed', { trialDir });
  }

  // Isolation mode: full isolation uses writeIsolationSettings; a pluginDir
  // trial gets the same settings (CLAUDE.md excludes included) but leaves hooks
  // on, so the plugin under test keeps its own hooks.
  if (pluginDir) {
    const semiSettings = isolationSettings || buildIsolationSettings({ forPluginDir: true });
    writeIsolationSettings(trialDir, semiSettings);
  } else if (isolated) {
    writeIsolationSettings(trialDir, isolationSettings);
  }

  const prompt = buildTrialPrompt(scenario);

  const skillBaseDirs = [
    ...(skillInjection.baseDir ? [{ dir: skillInjection.baseDir }] : []),
    ...(skillInjection.alsoBaseDir
      ? [{ dir: skillInjection.alsoBaseDir, name: skillInjection.alsoName }]
      : []),
  ];
  const claudeArgs = codex
    ? buildCodexArgs({
        trialDir,
        advisory: isolationAdvisory(trialDir, skillBaseDirs),
        model,
        effort,
      })
    : buildClaudeArgs({
        trialDir,
        contained,
        pluginDir,
        maxTurns: resolvedMaxTurns,
        model,
        effort,
        skillBaseDirs,
      });

  // A contained trial's session is the shim, by its full path: a directory the
  // scenario prepends, or a `claude` its Setup writes there, is on the session's
  // PATH and still cannot stand in for it. `--no-isolate` keeps the operator's
  // own lookup.
  const claudeBin = contained ? sessionShim(projectRoot, harness) : harness;

  // Debug: log command for troubleshooting
  if (process.env.EVAL_DEBUG) {
    console.error(`[eval-debug] cwd: ${trialDir}`);
    console.error(`[eval-debug] cmd: ${claudeBin} ${claudeArgs.join(' ')}`);
    console.error(`[eval-debug] prompt: ${prompt.slice(0, 100)}...`);
  }
  const copies = skillInjection.copies || [];
  const copyDirs = copies.map(({ dir }) => path.resolve(dir));
  const writesSince = watchForWrites([projectRoot, pluginDir, ...watchRoots, ...copyDirs]);
  const t0 = Date.now();
  const result = execCommand(claudeBin, claudeArgs, {
    input: prompt,
    cwd: trialDir,
    // 900s: same instrument-fix lineage as the 300s→600s raise below. P6's
    // brainstorming scenario (a design conversation, baseline avg 472s) had
    // 2/5 baseline trials ETIMEDOUT at the 600s ceiling and their partial
    // transcripts scored as real behavior — the exact defect class P4 recorded
    // (killed AND incomplete must not score). Raising the ceiling is an
    // instrument fix, not a rubric change (scenario hashes unaffected).
    // P4 history: 300s clipped four of five two-axis treatment trials.
    // ARCFORGE_EVAL_TRIAL_TIMEOUT_MS moves the ceiling for one run.
    timeout: trialTimeoutMs,
    maxBuffer: CLAUDE_MAX_BUFFER,
    env,
  });
  const wallDuration = Date.now() - t0;
  const repoWrites = writesSince();
  for (const { root, seen } of repoWrites.incomplete) {
    if (warnedTooLarge.has(root)) continue; // one line per run, not per trial
    warnedTooLarge.add(root);
    process.stderr.write(
      `Error: ${root} is too large for the write check (stopped after ${seen} files); the trial is recorded as repo_check_skipped and does not score.\n`,
    );
  }

  if (process.env.EVAL_DEBUG) {
    console.error(`[eval-debug] exitCode: ${result.exitCode}`);
    console.error(`[eval-debug] stdout length: ${(result.stdout || '').length}`);
    console.error(`[eval-debug] stderr: ${(result.stderr || '').slice(0, 300)}`);
  }

  const evalName = label ? `${scenario.name}-${label}` : scenario.name;
  // With stream-json, stdout may contain valid tool-use data even on non-zero exit
  // (e.g., max-turns reached). Try stdout first, fall back to stderr.
  const rawOutput = result.stdout || result.stderr || '';
  const parseOutput = codex ? parseCodexJsonOutput : parseStreamJsonOutput;
  const { textResult, richTranscript, usage, endedSynthetic } = parseOutput(rawOutput);
  // duration_ms is the trial's wall-clock cost, measured around the subprocess.
  // The CLI's own `duration_ms` (result event) covers only the API turn — it
  // excludes process start, hook and MCP init, and teardown, so preferring it
  // under-reports a trial by seconds (measured: 1,882 ms reported vs 6,994 ms
  // wall on a one-turn trial) and, because a killed trial emits no result event
  // at all, it silently mixes two different clocks across a pool. Both clocks
  // are kept: duration_ms for cost/ceiling analysis, api_duration_ms for the
  // model-side time the CLI attributes to the turn.
  const duration_ms = wallDuration;
  const api_duration_ms = usage.duration_ms;
  const parsedOutput = richTranscript || textResult;
  const transcriptOutput = parsedOutput || rawOutput;
  const transcript = saveTranscript(evalName, trialNumber, transcriptOutput, projectRoot, runId);
  // stdout only: a session that never wrote any (a spawn failure) has no
  // stream-json to keep, and its stderr is already the transcript.
  if (result.stdout) saveRawOutput(evalName, trialNumber, result.stdout, projectRoot, runId);
  const actions = parseActionsFromTranscript(richTranscript);

  const base = {
    eval: evalName,
    trial: trialNumber,
    k: totalTrials,
    passed: false, // Will be set by grader
    grader: scenario.grader,
    score: 0,
    timestamp,
    duration_ms,
    api_duration_ms,
    input_tokens: usage.input_tokens,
    output_tokens: usage.output_tokens,
    trialTimeoutMs,
    transcript,
    // Recorded only, not a pooling condition: which transcript shape the
    // assertions were matched against.
    transcript_format: TRANSCRIPT_FORMAT,
    trialDir,
    ...(actions.length > 0 ? { actions } : {}),
    ...ranWith(),
    ...(runId ? { runId } : {}),
  };
  // A tree too large to snapshot was not checked, so the trial may have changed
  // it unseen: fail closed rather than score an unverified trial.
  if (repoWrites.incomplete.length > 0) {
    return {
      ...base,
      output: parsedOutput || '',
      repoCheck: 'skipped',
      error: `Repository too large for the write check: ${repoWrites.incomplete
        .map(({ root, seen }) => `${root} (${seen}+ files)`)
        .join(', ')}`,
      errorType: 'repo_check_skipped',
      infraError: true,
    };
  }

  // A trial that changed the repository it ran from measured a different
  // environment than its arm describes, and may have changed what the next
  // trial sees. It is an instrument failure whatever it scored (eval-10).
  // A write into the trial's own staged copy is told apart below: that copy
  // is no later trial's.
  const inCopy = (file) => copyDirs.some((dir) => file === dir || file.startsWith(dir + path.sep));
  const wroteRepo = repoWrites.changed.filter((file) => !inCopy(file));
  if (wroteRepo.length > 0) {
    const shown = wroteRepo.slice(0, 5).join(', ');
    const more = wroteRepo.length > 5 ? ` and ${wroteRepo.length - 5} more` : '';
    return {
      ...base,
      output: parsedOutput || '',
      error: `Trial wrote outside its directory: ${shown}${more}`,
      errorType: 'trial_wrote_repo',
      infraError: true,
    };
  }

  // A trial that wrote into its staged copy ran, from that write on, with
  // other skill files than its arm records (B-19). The snapshot above compares
  // mtime, size and mode, not content, so each copy is digested again as well.
  const wroteCopy = repoWrites.changed.filter(inCopy);
  const copiesChanged = wroteCopy.length > 0 ? wroteCopy.slice(0, 5) : changedCopies(copies);
  if (copiesChanged.length > 0) {
    const more = wroteCopy.length > 5 ? ` and ${wroteCopy.length - 5} more` : '';
    return {
      ...base,
      output: parsedOutput || '',
      error: `Trial changed the staged skill files: ${copiesChanged.join(', ')}${more}`,
      errorType: 'trial_wrote_skill_files',
      infraError: true,
    };
  }

  // A trial the runner killed before the agent finished its turn is an
  // instrument failure, not behaviour: its half transcript otherwise grades as
  // if the agent had chosen to stop there (P4 defect A — four of five two-axis
  // treatment trials clipped at the 300s ceiling scored 0.2 with no error flag,
  // so scorableResults() kept them and the delta moved against the treatment).
  // Killed AND incomplete, both: a killed trial that had already delivered its
  // answer is a valid measurement (the same P4 pool has one, scored 1.0).
  if (isTrialKilled(result) && !isOutputComplete({ textResult, actions })) {
    return {
      ...base,
      output: parsedOutput || '',
      error: 'Trial killed before the agent finished its turn (runner timeout)',
      errorType: 'trial_killed_incomplete',
      infraError: true,
    };
  }

  // A provider refusal (session limit, quota) is the provider talking, not the
  // agent: scored, the fixture's own files pass some assertions and an exhausted
  // quota reads as a behavioral regression (#195). Excluded like a killed trial.
  // One that lands mid-session cuts the agent off: refusalAfterActions records
  // how far it had got.
  if (isProviderRefusal({ textResult, actions, usage, endedSynthetic })) {
    const toolCalls = actions.filter((a) => a.type === 'tool').length;
    const after = toolCalls > 0 ? ` after ${toolCalls} tool calls` : '';
    return {
      ...base,
      output: parsedOutput || '',
      error: `Provider refused the trial in place of the agent's turn${after}: ${textResult.trim().slice(0, 200)}`,
      errorType: 'provider_refusal',
      infraError: true,
      refusalAfterActions: toolCalls,
    };
  }

  // A session that never started measured nothing, and scored it would read as
  // the agent failing every assertion. Nothing ran in the trial directory, so
  // nothing in it is worth keeping.
  if (isSpawnFailure(result)) {
    cleanupTrialDir(trialDir);
    return {
      ...base,
      output: '',
      error: `Trial session could not be started: ${result.stderr}`,
      errorType: 'trial_spawn_failed',
      infraError: true,
    };
  }

  if (result.exitCode !== 0 && !parsedOutput) {
    // Only treat as error if no usable output was captured
    return { ...base, error: result.stderr };
  }

  if (parsedOutput) {
    return { ...base, output: parsedOutput };
  }

  return {
    ...base,
    output: '',
    error: 'No assistant output captured from stream-json output',
    errorType: 'trial_output_missing',
    infraError: true,
  };
}

/**
 * Stop the run after a trial that wrote outside its directory. Every later
 * trial (the treatment in particular) would run against the modified repository
 * or plugin and still score, so a detected write ends the run rather than one
 * row. Rows already recorded, the offending one included, stay on disk; the
 * repository is not restored here: that is the operator's call.
 * @param {Object} row - The TrialResult the trial produced
 * @param {string} where - Which trial, for the message (e.g. 'baseline trial 2')
 * A trial that changed its staged skill copy (trial_wrote_skill_files) does
 * not end the run: the copy was that trial's alone and is removed with it.
 * @throws {Error} when the row is trial_wrote_repo
 */
function stopIfTrialWroteRepo(row, where) {
  if (row?.errorType !== 'trial_wrote_repo') return;
  const paths = String(row.error || '').replace(/^Trial wrote outside its directory:\s*/, '');
  throw new Error(
    `${where} wrote outside its directory: ${paths}. The run is stopped so no later trial runs against the modified files; rows already recorded are kept. Inspect and reset the repository (git status) before rerunning.`,
  );
}

/**
 * The advisory's sentence naming the staged skill directories a trial may
 * read: with one, the sentence before 6.6.0, word for word (B-22).
 * @param {Array<{ dir: string, name?: string }>} dirs - Injected skill's first
 * @returns {string} Empty with no directory
 */
function exceptionSentence(dirs) {
  if (dirs.length === 0) return '';
  const [given, also] = dirs;
  if (!also) {
    return ` The one exception is ${given.dir}, the base directory of the skill you were given: you may read and run the files in it, and must not write to it.`;
  }
  return ` The exceptions are ${given.dir}, the base directory of the skill you were given, and ${also.dir}, the base directory of the \`${also.name}\` skill: you may read and run the files in them, and must not write to them.`;
}

/**
 * The advisory a contained trial's session is given, on either harness.
 * @param {string} trialDir - Trial working directory
 * @param {Array<{ dir: string, name?: string }>} skillBaseDirs - Staged skill directories
 * @returns {string}
 */
function isolationAdvisory(trialDir, skillBaseDirs) {
  return `You are running in an isolated eval trial. Your working directory is ${trialDir}, and every file you need is already in it — do not read, search, or access files outside this directory.${exceptionSentence(skillBaseDirs)}`;
}

/**
 * Build the `claude -p` argv for one trial.
 *
 * Everything but `--plugin-dir` is a function of options a comparison passes to
 * both arms alike, so the two arms' argv differ only by the plugin injection.
 * A contained trial (isolated, or loading a plugin under test) drops the user
 * settings file (`--setting-sources project,local`): that is what keeps the
 * operator's hooks, output style, model and effort level out of both arms at
 * once, while a plugin-dir arm still gets its plugin's hooks (B-7, #170). The
 * same file is where the operator's permission mode lived, so a contained trial
 * also runs with `--dangerously-skip-permissions`: it is unattended, nobody can
 * answer a prompt, and a `-p` session would otherwise be denied every Bash,
 * Write and Edit. The write guard and the redirected state are the containment.
 * @param {Object} opts
 * @param {string} opts.trialDir - Trial working directory (named in the advisory)
 * @param {boolean} opts.contained - Isolated or plugin-dir trial (not --no-isolate)
 * @param {string} [opts.pluginDir] - Plugin to load
 * @param {number} [opts.maxTurns] - Resolved turn budget
 * @param {string} [opts.model] - Model flag value
 * @param {string} [opts.effort] - Effort flag value
 * @param {Array<{ dir: string, name?: string }>} [opts.skillBaseDirs] - Staged skill
 *   directories this arm was given: the injected skill's, then a second one by
 *   name (B-22); the advisory names each as an exception (B-19)
 * @returns {string[]} argv after `claude`
 */
function buildClaudeArgs({
  trialDir,
  contained,
  pluginDir,
  maxTurns,
  model,
  effort,
  skillBaseDirs = [],
}) {
  const args = [
    '-p',
    '--output-format',
    'stream-json',
    '--verbose',
    '--no-session-persistence',
    '--disable-slash-commands',
  ];
  if (contained) {
    args.push('--strict-mcp-config', '--setting-sources', 'project,local');
    args.push('--dangerously-skip-permissions');
    // Advisory only — the trial is not a sandbox; watchForWrites() catches the
    // trials that ignore it.
    args.push('--append-system-prompt', isolationAdvisory(trialDir, skillBaseDirs));
  }
  if (pluginDir) args.push('--plugin-dir', path.resolve(pluginDir));
  if (maxTurns != null) args.push('--max-turns', String(maxTurns));
  if (model) args.push('--model', model);
  if (effort) args.push('--effort', effort);
  return args;
}

/**
 * Save full trial output to a transcript file
 * @param {string} evalName - Eval name (may include label suffix)
 * @param {number} trialNumber - Trial number
 * @param {string} output - Full output text
 * @param {string} projectRoot - Project root directory
 * @returns {string} Path to transcript file
 */
function saveTranscript(evalName, trialNumber, output, projectRoot, runId) {
  const { scenarioName, condition } = parseEvalName(evalName);
  const prefix = runId || compactDate();
  const transcriptsPath = path.join(projectRoot, RESULTS_DIR, scenarioName, prefix, 'transcripts');
  ensureDir(transcriptsPath);
  const fileName =
    condition === 'results' ? `trial-${trialNumber}.txt` : `${condition}-trial-${trialNumber}.txt`;
  const filePath = path.join(transcriptsPath, fileName);
  fs.writeFileSync(filePath, output);
  return filePath;
}

/**
 * Save a trial's raw stream-json stdout beside its transcript, under raw/:
 * the transcript keeps only what grading reads, this keeps everything.
 * @param {string} evalName - Eval name (may include label suffix)
 * @param {number} trialNumber - Trial number
 * @param {string} rawOutput - The session's stream-json stdout
 * @param {string} projectRoot - Project root directory
 * @returns {string} Path to the raw file
 */
function saveRawOutput(evalName, trialNumber, rawOutput, projectRoot, runId) {
  const { scenarioName, condition } = parseEvalName(evalName);
  const prefix = runId || compactDate();
  const rawPath = path.join(projectRoot, RESULTS_DIR, scenarioName, prefix, 'raw');
  ensureDir(rawPath);
  const fileName =
    condition === 'results'
      ? `trial-${trialNumber}.jsonl`
      : `${condition}-trial-${trialNumber}.jsonl`;
  const filePath = path.join(rawPath, fileName);
  fs.writeFileSync(filePath, rawOutput);
  return filePath;
}

/**
 * Build a prompt for a trial run
 * @param {EvalScenario} scenario - The eval scenario
 * @returns {string} Prompt text
 */
function buildTrialPrompt(scenario) {
  const parts = [];

  if (scenario.context) {
    parts.push(`## Context\n${scenario.context}`);
  }

  parts.push(`## Task\n${scenario.scenario}`);

  // Assertions are NOT included in the prompt — they are grading criteria
  // for the grader (Step 4), not requirements for the agent (Step 3).

  return parts.join('\n\n');
}

module.exports = {
  DEFAULT_TRIAL_TIMEOUT_MS,
  resolveTrialTimeoutMs,
  runTrial,
  stopIfTrialWroteRepo,
  buildClaudeArgs,
  saveTranscript,
  buildTrialPrompt,
};
