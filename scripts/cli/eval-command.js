/**
 * eval-command.js - Handler for the `eval` CLI command.
 */

const fs = require('node:fs');
const path = require('node:path');
const { output } = require('./shared');
const { resolveHarnessFor } = require('./eval-harness-option');

/**
 * --plugin-dir belongs to workflow scope. B-1: a plugin-routed comparison
 * measures a workflow, never a skill; B-11: one skill's trigger rate is measured
 * by `claude plugin eval`, outside this harness. Refusing it elsewhere also
 * keeps any run from injecting a skill body while loading the plugin (#197).
 * @param {{ scope: string }} scenario
 * @param {string|undefined} pluginDir - The --plugin-dir option
 * @param {string} cmd - Subcommand name for the message
 */
function refusePluginDirOutsideWorkflow(scenario, pluginDir, cmd) {
  if (!pluginDir || scenario.scope === 'workflow') return;
  throw new Error(
    `eval ${cmd} --plugin-dir is refused for a ${scenario.scope}-scope scenario. A plugin-routed comparison is a workflow measurement: give the scenario ## Scope workflow and ## Plugin Dir (B-1). A single skill's trigger rate is measured with \`claude plugin eval\`, not this harness (B-11).`,
  );
}

/**
 * A workflow A/B with no plugin dir runs its treatment on the user's full
 * configuration, so it needs --model and --effort to keep both arms on one
 * model and effort (runWorkflowEval refuses otherwise). Checked before the
 * preflight gate and in preflight itself, so no remediation ever points at a
 * preflight whose A/B could not run.
 * @param {{ scope: string, pluginDir?: string }} scenario
 * @param {Object} options - Parsed CLI options
 * @param {string} cmd - Subcommand name for the message
 */
function requirePinnedToolkitFlags(scenario, options, cmd) {
  if (scenario.scope !== 'workflow' || options['plugin-dir'] || scenario.pluginDir) return;
  const missing = ['model', 'effort'].filter((flag) => !options[flag]).map((f) => `--${f}`);
  if (missing.length === 0) return;
  throw new Error(
    `eval ${cmd} on a workflow scenario with no plugin dir runs the treatment on your full user config, so both arms need --model and --effort pinned (missing: ${missing.join(', ')}).`,
  );
}

/**
 * `eval run`, `eval preflight` and `eval ab` take the checkout's run lock just
 * before their first trial, and `eval report` before it writes a benchmark;
 * however the subcommand ends, the lock is released here.
 */
function runEvalCommand(args, context) {
  const { withRunLock } = require('../lib/eval-run-lock');
  return withRunLock(context.projectRoot, (take) => {
    const takeRunLock = (cmd) =>
      take(['arcforge eval', cmd, args.positional[1]].filter(Boolean).join(' '));
    return runEvalSubcommand(args, { ...context, takeRunLock });
  });
}

async function runEvalSubcommand(args, { projectRoot, asJson, takeRunLock }) {
  const eval_ = require('../lib/eval');
  const benchmark_ = require('../lib/eval-benchmark');
  const { generateRunId } = require('../lib/utils');
  const { otherPoolLines, pairArms, describeCondition } = require('../lib/eval-pools');
  // Lines for the pools that failed as instruments: never the measurement, but
  // always shown, so a fallback verdict is not read as the latest run's.
  const failureLines = (pools) => otherPoolLines(pools.others.filter((p) => p.instrumentFailure));
  // A verdict is judged on the newest condition's pool (B-8); the others are
  // printed beside it, never combined.
  const currentPool = (evalName, opts) => eval_.loadResultPools(evalName, projectRoot, opts);
  const subcommand = args.positional[0];
  const model = args.options.model;
  const effort = args.options.effort;
  const runId = generateRunId();
  // What --harness is resolved against, for run, preflight and ab (B-23).
  const harnessGiven = {
    harness: args.options.harness,
    pluginDir: args.options['plugin-dir'],
    noIsolate: args.flags['no-isolate'],
    maxTurns: args.options['max-turns'],
  };
  const parseK = (scenario, isAb = false) =>
    args.options.k ? parseInt(args.options.k, 10) : eval_.defaultK(scenario || {}, isAb);
  const formatStatus = (g) => {
    if (g.gradeError) {
      return `GRADE ERROR (${g.errorType || 'unknown'}${g.error ? `: ${g.error}` : ''})`;
    }
    if (g.infraError) {
      return `INFRA ERROR (${g.errorType || 'unknown'}${g.error ? `: ${g.error}` : ''})`;
    }
    const base = g.passed ? `PASS (${g.score})` : `FAIL (${g.score})`;
    if (!g.passed && g.assertionScores) {
      const tags = g.assertionScores.map((s, i) => `A${i + 1}:${s === 1 ? '✓' : '✗'}`);
      return `${base} [${tags.join(' ')}]`;
    }
    return base;
  };

  const requireScenario = (name, cmd) => {
    if (!name) {
      throw new Error(`eval ${cmd} requires a scenario name`);
    }
    const scenario = eval_.findScenario(name, projectRoot);
    if (!scenario) {
      throw new Error(`scenario "${name}" not found`);
    }
    return scenario;
  };

  const printAbSummary = (label, opts) => {
    const { baseline, treatment, delta, deltaCi, verdict, verdictPolicy } = opts;
    const bStats = opts.bStats ?? eval_.statsFromResults(baseline);
    const tStats = opts.tStats ?? eval_.statsFromResults(treatment);
    const showCI = bStats.count >= 5 && tStats.count >= 5;
    const fmtStats = (s) => {
      const base = `${s.count} trials, avg ${s.avg.toFixed(2)}`;
      const ci = showCI ? ` [${s.ci95.lower}, ${s.ci95.upper}]` : '';
      return `${base}${ci}, pass ${(s.passRate * 100).toFixed(0)}%`;
    };
    console.log(`${label}Baseline:  ${fmtStats(bStats)}`);
    console.log(`${label}Treatment: ${fmtStats(tStats)}`);
    const ciStr = deltaCi && showCI ? ` CI[${deltaCi.lower}, ${deltaCi.upper}]` : '';
    console.log(`${label}Delta:     ${delta > 0 ? '+' : ''}${delta.toFixed(2)}${ciStr}`);
    if (verdictPolicy) console.log(`${label}Policy:    ${verdictPolicy}`);
    console.log(`${label}Verdict:   ${verdict}`);
    const remediation = eval_.verdictMessage(verdict);
    if (remediation) console.log(`${label}Remediation: ${remediation}`);
    const warning = eval_.confidenceWarning(baseline) || eval_.confidenceWarning(treatment);
    if (warning) console.log(`${label}${warning}`);

    // Token and duration deltas (fr-gr-002)
    const metricDeltas = eval_.computeMetricDeltas(baseline, treatment);
    const fmtMetricDelta = (name, delta, bMean, tMean, regression) => {
      if (delta === null) return null;
      const sign = delta > 0 ? '+' : '';
      const bStr = bMean !== null ? bMean.toFixed(0) : 'n/a';
      const tStr = tMean !== null ? tMean.toFixed(0) : 'n/a';
      const flag = regression ? ' [!] COST REGRESSION' : '';
      return `${label}${name}: ${sign}${delta.toFixed(0)} (baseline: ${bStr}, treatment: ${tStr})${flag}`;
    };
    const durationLine = fmtMetricDelta(
      'Duration (ms)',
      metricDeltas.durationDelta,
      metricDeltas.baselineMeans.duration_ms,
      metricDeltas.treatmentMeans.duration_ms,
      metricDeltas.durationRegression,
    );
    const inputLine = fmtMetricDelta(
      'Input tokens',
      metricDeltas.inputTokensDelta,
      metricDeltas.baselineMeans.input_tokens,
      metricDeltas.treatmentMeans.input_tokens,
      metricDeltas.inputTokensRegression,
    );
    const outputLine = fmtMetricDelta(
      'Output tokens',
      metricDeltas.outputTokensDelta,
      metricDeltas.baselineMeans.output_tokens,
      metricDeltas.treatmentMeans.output_tokens,
      metricDeltas.outputTokensRegression,
    );
    if (durationLine) console.log(durationLine);
    if (inputLine) console.log(inputLine);
    if (outputLine) console.log(outputLine);
  };

  if (subcommand === 'list') {
    const scenarios = eval_.listScenarios(projectRoot);
    if (scenarios.length === 0) {
      console.log('No scenarios found in evals/scenarios/');
    } else {
      for (const file of scenarios) {
        const s = eval_.parseScenario(file);
        const isAb = s.scope === 'skill' || s.scope === 'workflow';
        const resultsName = isAb ? `${s.name}-treatment` : s.name;
        let pools = currentPool(resultsName, { version: s.version });
        if (pools.current.length === 0 && pools.others.length === 0 && isAb) {
          pools = currentPool(s.name, { version: s.version });
        }
        const results = pools.current;
        const failures = failureLines(pools);
        let verdict = 'NO RUNS';
        if (results.length > 0) verdict = eval_.getVerdict(results);
        else if (failures.length > 0) verdict = 'NO SCORED RUNS';
        const claimType = eval_.inferClaimType(s);
        console.log(`  ${s.name} (${s.scope}, ${s.grader}, ${claimType}) — ${verdict}`);
        for (const line of failures) console.log(`    ${line}`);
      }
    }
  } else if (subcommand === 'run') {
    const scenario = requireScenario(args.positional[1], 'run');
    const harness = resolveHarnessFor(scenario, 'run', harnessGiven);
    eval_.resolveTrialTimeoutMs(); // refuse a bad ceiling before any Setup or session (B-10)
    takeRunLock('run');
    const k = parseK(scenario, false);
    const isolated = !args.flags['no-isolate'];
    const pluginDir = args.options['plugin-dir'];
    const maxTurns = args.options['max-turns']
      ? parseInt(args.options['max-turns'], 10)
      : undefined;
    const modelLabel = model ? ` [model: ${model}]` : '';
    const harnessLabel = harness === 'claude' ? '' : ` [harness: ${harness}]`;
    console.log(`Running ${scenario.name} (k=${k})${modelLabel}${harnessLabel}...`);

    let rl;
    try {
      if (scenario.grader === 'human') {
        const readline = require('node:readline');
        rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      }

      for (let t = 1; t <= k; t++) {
        process.stdout.write(`  Trial ${t}/${k}: `);
        const result = eval_.runTrial(scenario, t, k, {
          projectRoot,
          model,
          effort,
          runId,
          isolated,
          pluginDir,
          maxTurns,
          harness,
        });
        // An infra error is recorded as it is: there is no agent turn to grade.
        let graded = result.infraError
          ? result
          : eval_.gradeTrialResult(result, scenario, projectRoot, result.actions);

        if (graded.grader === 'human-pending') {
          console.log('HUMAN REVIEW');
          console.log('\n--- Trial Output ---');
          const outputText = result.output || result.error || '(no output)';
          console.log(outputText.split('\n').slice(0, 200).join('\n'));
          console.log('--- End Output ---\n');
          graded = await eval_.gradeWithHuman(graded, rl);
        }

        const versioned = eval_.stampRow(graded, scenario, projectRoot);
        eval_.appendResult(versioned, projectRoot);
        console.log(formatStatus(graded));
        eval_.stopIfTrialWroteRepo(versioned, `trial ${t}`);
      }
    } finally {
      if (rl) rl.close();
    }

    // Filter before taking the last k, so an error trial neither moves the
    // verdict nor shrinks the pool it is judged on (B-10).
    const pools = currentPool(scenario.name, {
      version: scenario.version,
      since: args.options.since,
    });
    const results = eval_.scorableResults(pools.current).slice(-k);
    if (!pools.current.some((r) => r.runId === runId)) {
      console.log(
        pools.conditions
          ? `This run produced no scored trial; the verdict below is the most recent scored pool's (${describeCondition(pools.conditions)}), not this run's.`
          : 'This run produced no scored trial, and no earlier scored pool exists.',
      );
    }
    for (const line of failureLines(pools)) console.log(line);
    const verdictOpts = scenario.grader === 'model' ? { useCi: true } : {};
    console.log(`Verdict: ${eval_.getVerdict(results, verdictOpts)}`);
  } else if (subcommand === 'preflight') {
    const scenarioName = args.positional[1];
    if (!scenarioName) {
      throw new Error('eval preflight requires a scenario name');
    }
    const { runPreflight, gradePreflightTrial, PREFLIGHT_LABEL } = require('../lib/eval-preflight');
    const model = args.options.model;
    const effort = args.options.effort;

    // Resolve scenario for trial execution
    const scenario = eval_.findScenario(scenarioName, projectRoot);
    if (!scenario) {
      throw new Error(`scenario "${scenarioName}" not found`);
    }

    refusePluginDirOutsideWorkflow(scenario, args.options['plugin-dir'], 'preflight');
    requirePinnedToolkitFlags(scenario, args.options, 'preflight');
    const harness = resolveHarnessFor(scenario, 'preflight', harnessGiven);
    eval_.resolveTrialTimeoutMs(); // refuse a bad ceiling before any Setup or session (B-10)
    // The baseline the A/B will run: given a text, and its staged files, if the
    // A/B's baseline will be (B-20).
    const baseline = require('./eval-skill-options').preflightBaseline(scenario, projectRoot, {
      baselineSkillFile: args.options['baseline-skill-file'],
      stage: args.flags['stage-skill-files'],
      alsoStage: args.options['also-stage'] ?? args.flags['also-stage'],
    });
    const runLock = takeRunLock('preflight');
    console.log(`Running preflight for "${scenarioName}"...`);
    const runId = generateRunId();

    // Preflight measures the baseline the A/B will run, so it takes the same
    // turn budget that baseline gets (sharedArmOptions), and runs contained like
    // it, so without permission prompts. --plugin-dir only resolves the budget
    // here; nothing is loaded.
    const abPluginDir =
      args.options['plugin-dir'] ||
      (scenario.scope === 'workflow' ? scenario.pluginDir : undefined);
    const baselineArm = eval_.sharedArmOptions(scenario, {
      maxTurns: args.options['max-turns'] ? parseInt(args.options['max-turns'], 10) : undefined,
      pluginDir: abPluginDir,
    });
    const stubRunTrial = (t, totalK) => {
      // Staged skill files are copied for this trial alone (B-19).
      const arm = baseline.arm();
      try {
        return eval_.runTrial(arm.scenario, t, totalK, {
          projectRoot,
          model,
          effort,
          runId,
          isolated: true,
          label: PREFLIGHT_LABEL,
          harness,
          ...baselineArm,
          skillInjection: arm.skillInjection,
        });
      } finally {
        arm.remove();
      }
    };
    const stubGrade = (result) => gradePreflightTrial(result, scenario, projectRoot);

    const outcome = runPreflight(scenarioName, projectRoot, {
      scenario,
      runTrial: stubRunTrial,
      gradeResult: stubGrade,
      model,
      effort,
      conditions: {
        maxTurns: baselineArm.maxTurns,
        pluginDir: abPluginDir,
        effort,
        trialTimeoutMs: eval_.resolveTrialTimeoutMs(),
        ...baseline.conditions,
        harness,
      },
    });

    console.log(`Verdict: ${outcome.verdict}`);
    console.log(`Reason:  ${outcome.reason}`);
    console.log(`Hash:    ${outcome.scenario_hash}`);
    if (outcome.verdict === 'BLOCK') {
      runLock.release(); // process.exit skips the finally that releases it
      process.exit(1);
    }
  } else if (subcommand === 'lint') {
    const scenarioName = args.positional[1];
    if (!scenarioName) {
      throw new Error('eval lint requires a scenario name');
    }
    const { lintScenario, formatDiagnostics } = require('../lib/eval-lint');
    const { resolveScenarioFile } = require('../lib/eval-preflight');

    // Resolve by parsed `# Eval:` name (matching arcforge eval run/ab/preflight),
    // not by literal filename — otherwise renamed scenarios that still pass
    // `arcforge eval run` would falsely fail `arcforge eval lint` with "file not found".
    const scenarioFile = resolveScenarioFile(scenarioName, projectRoot);
    if (!scenarioFile) {
      throw new Error(`scenario "${scenarioName}" not found in evals/scenarios/`);
    }

    const diagnostics = lintScenario(scenarioFile, projectRoot);
    if (diagnostics.length === 0) {
      console.log(`${scenarioName}: ok`);
    } else {
      throw new Error(formatDiagnostics(diagnostics).join('\n'));
    }
  } else if (subcommand === 'audit') {
    const { runAudit } = require('../lib/eval-audit');
    const topN = args.options.top ? parseInt(args.options.top, 10) : 10;

    const result = runAudit(projectRoot);
    console.log(`Eval Audit — ${result.trialCount} graded trials\n`);

    if (result.promotionCandidates.length === 0 && result.retirementCandidates.length === 0) {
      console.log('No candidates found. Run more evals with model grading to accumulate data.');
    } else {
      const promo = result.promotionCandidates.slice(0, topN);
      if (promo.length > 0) {
        console.log('## Promotion Candidates (frequent + failing claims)');
        for (const c of promo) {
          console.log(
            `  [${c.hash}] freq=${c.frequency} fail_rate=${(c.failure_rate * 100).toFixed(0)}% score=${c.score.toFixed(1)}`,
          );
          console.log(`    "${c.text}"`);
          console.log(`    scenarios: ${c.scenarios.join(', ')}`);
        }
        console.log('');
      }

      const retire = result.retirementCandidates.slice(0, topN);
      if (retire.length > 0) {
        console.log('## Retirement Candidates (repeatedly weak assertions)');
        for (const c of retire) {
          console.log(
            `  ${c.assertion_id} [${c.hash}] freq=${c.frequency} across ${c.scenario_count} scenario(s)`,
          );
          console.log(`    scenarios: ${c.scenarios.join(', ')}`);
        }
      }
    }
  } else if (subcommand === 'ab') {
    const scenario = requireScenario(args.positional[1], 'ab');
    refusePluginDirOutsideWorkflow(scenario, args.options['plugin-dir'], 'ab');
    requirePinnedToolkitFlags(scenario, args.options, 'ab');
    const harness = resolveHarnessFor(scenario, 'ab', harnessGiven);
    eval_.resolveTrialTimeoutMs(); // refuse a bad ceiling before any Setup or session (B-10)
    const model = args.options.model;
    const effort = args.options.effort;
    // A skill-scope A/B needs its skill body; refuse before any progress line.
    const { resolveSkillOptions, skillNameFromFile } = require('./eval-skill-options');
    const skill = resolveSkillOptions(scenario, projectRoot, {
      skillFile: args.options['skill-file'],
      baselineSkillFile: args.options['baseline-skill-file'],
      stage: args.flags['stage-skill-files'],
      alsoStage: args.options['also-stage'] ?? args.flags['also-stage'],
    });
    const { skillFile } = skill;
    // Before the gate: it reads the record a running preflight is still writing.
    takeRunLock('ab');

    const pluginDir = args.options['plugin-dir'];
    const maxTurns = args.options['max-turns']
      ? parseInt(args.options['max-turns'], 10)
      : undefined;
    require('./eval-preflight-gate').requirePreflightPass(scenario, projectRoot, {
      model,
      effort,
      pluginDir,
      maxTurns,
      skill,
      harness,
    });

    const k = parseK(scenario, true);
    const interleave = !!args.flags.interleave;
    const onTrialComplete = (label, t, graded) => {
      console.log(`  [${label}] Trial ${t}/${k}: ${formatStatus(graded)}`);
    };

    let result;
    if (scenario.scope === 'workflow') {
      console.log(
        `A/B eval (workflow): ${scenario.name} (k=${k})${interleave ? ' [interleaved]' : ''}`,
      );
      console.log('Baseline: isolated (no plugins/MCP) | Treatment: full toolkit\n');
      result = eval_.runWorkflowEval(scenario, k, {
        projectRoot,
        interleave,
        onTrialComplete,
        model,
        effort,
        runId,
        pluginDir,
        maxTurns,
      });
    } else {
      console.log(
        `A/B eval (skill): ${scenario.name} (k=${k})${interleave ? ' [interleaved]' : ''}`,
      );
      const also = skill.alsoStage ? ` | Also staged: ${skill.alsoStage.dir}` : '';
      console.log(`Skill: ${skillFile}${skill.stageSkillFiles ? ' (files staged)' : ''}${also}`);
      console.log(skill.baselineSkillGiven ? `Baseline text: ${skill.baselineSkillGiven}\n` : '');
      result = eval_.runSkillEval(scenario, k, {
        projectRoot,
        skillInstruction: skill.skillInstruction,
        skillFile: skill.skillPath,
        baselineSkillInstruction: skill.baselineSkillInstruction,
        baselineSkillFile: skill.baselineSkillFile,
        stageSkillFiles: skill.stageSkillFiles,
        alsoStage: skill.alsoStage,
        interleave,
        onTrialComplete,
        model,
        effort,
        runId,
        maxTurns,
        harness,
      });
    }

    printAbSummary('\n', {
      baseline: result.baseline,
      treatment: result.treatment,
      delta: result.delta,
      deltaCi: eval_.ciForDelta(result.baseline, result.treatment),
      verdict: eval_.verdictFromAbPolicy(result.baseline, result.treatment, scenario.verdictPolicy),
      verdictPolicy: scenario.verdictPolicy,
    });

    // fr-gr-005: blind-comparator auto-trigger
    const { runBlindAutoTrigger } = require('../lib/eval-blind-autotrigger');
    // Both arms' names in a two-text A/B: a baseline that repeats its own is as
    // identifying. So is the second skill a treatment was given (B-22).
    const skillName = [skillFile, skill.baselineSkillFile]
      .filter(Boolean)
      .map(skillNameFromFile)
      .concat(skill.alsoStage ? [skill.alsoStage.name] : []);
    const blindResult = runBlindAutoTrigger(
      scenario,
      result.baseline,
      result.treatment,
      projectRoot,
      {
        runId,
        skillName,
      },
    );
    if (!blindResult.skipped) {
      const pr = blindResult.preferenceRate;
      const total = pr.total;
      console.log('\nBlind preference signal (supplementary — not a verdict):');
      console.log(`  treatment: ${pr.treatment}/${total}`);
      console.log(`  baseline:  ${pr.baseline}/${total}`);
      console.log(`  tie:       ${pr.tie}/${total}`);
      if (pr.errors > 0) {
        console.log(
          `  errors:    ${pr.errors}/${total} (comparator failures, not folded into ties)`,
        );
      }
    } else if (blindResult.skipNote) {
      console.log(`\n${blindResult.skipNote}`);
    }
  } else if (subcommand === 'compare') {
    const name = args.positional[1];
    if (!name) {
      throw new Error('eval compare requires a scenario name');
    }

    const scenario = eval_.findScenario(name, projectRoot);
    const filterOpts = {
      version: scenario?.version,
      since: args.options.since,
      ...(model ? { model } : {}),
    };
    const bRows = eval_.loadResults(`${name}-baseline`, projectRoot, filterOpts);
    const tRows = eval_.loadResults(`${name}-treatment`, projectRoot, filterOpts);
    // Both arms on the newest pool pair that shares its conditions (B-8).
    const paired = pairArms(bRows, tRows);
    // An error-only arm is named even when the other arm has no rows (B-13).
    if ((bRows.length === 0 || tRows.length === 0) && !paired.unscoredArm) {
      throw new Error('need both baseline and treatment results. Run: arcforge eval ab <name>');
    }
    const unpairedLines = paired.unpaired.map((p) => otherPoolLines([p], p.arm)[0]);
    if (paired.error) {
      throw new Error([paired.error, ...unpairedLines.map((line) => `  ${line}`)].join('\n'));
    }
    const baseline = paired.baseline;
    const treatment = paired.treatment;

    console.log(`A/B Comparison: ${name}`);
    const skipAnalyzer = Boolean(args.flags['no-analyzer']);
    if (scenario && scenario.grader !== 'code') {
      console.log(
        skipAnalyzer
          ? '(Analyzer skipped: --no-analyzer. The verdict below is the harness verdict.)\n'
          : '(Using eval-analyzer agent for qualitative analysis...)\n',
      );
    }
    const comparison = benchmark_.compareResults(
      scenario || { grader: 'code' },
      baseline,
      treatment,
      projectRoot,
      { skipAnalyzer },
    );
    printAbSummary('  ', {
      baseline,
      treatment,
      delta: comparison.delta,
      deltaCi: comparison.deltaCi,
      verdict: comparison.verdict,
      verdictPolicy: comparison.verdictPolicy,
      bStats: comparison.baseline,
      tStats: comparison.treatment,
    });
    if (comparison.baselineWarning) console.log(`  ${comparison.baselineWarning}`);
    for (const line of unpairedLines) console.log(`  ${line}`);
    if (comparison.modelAnalysis) {
      console.log(`\n  Analysis: ${comparison.modelAnalysis.analysis || ''}`);
      if (comparison.modelAnalysis.delta_explanation) {
        console.log(`  Delta Explanation: ${comparison.modelAnalysis.delta_explanation}`);
      }
      if (
        comparison.modelAnalysis.weak_assertions_patterns &&
        comparison.modelAnalysis.weak_assertions_patterns.length > 0
      ) {
        console.log(
          `  Weak Assertions: ${comparison.modelAnalysis.weak_assertions_patterns.join('; ')}`,
        );
      }
      if (
        comparison.modelAnalysis.variance_notes &&
        comparison.modelAnalysis.variance_notes.length > 0
      ) {
        console.log(`  Variance Notes: ${comparison.modelAnalysis.variance_notes.join('; ')}`);
      }
    }
  } else if (subcommand === 'report') {
    takeRunLock('report'); // its evals/benchmarks/ write would read as a live trial's own
    const benchmark = benchmark_.generateBenchmark(projectRoot, {
      since: args.options.since,
    });
    const name = args.positional[1];

    const pickModelData = (data) => (model && data.by_model?.[model] ? data.by_model[model] : data);

    if (name && benchmark.evals[name]) {
      const data = benchmark.evals[name];
      const display = pickModelData(data);
      if (asJson) {
        output(display === data ? data : { ...display, claim_type: data.claim_type }, true);
      } else {
        console.log(`Claim type: ${data.claim_type || 'infra'}`);
        console.log(
          'Note: SHIP in non-regression, self-improvement-smoke, or infra only supports that claim type; it is not evidence of discriminative lift.',
        );
        output(display, false);
      }
    } else if (asJson) {
      output(benchmark, true);
    } else if (Object.keys(benchmark.evals).length === 0) {
      console.log('No eval results yet. Run: arcforge eval run <scenario>');
    } else {
      console.log(
        'Note: SHIP outside discriminative-lift only supports that claim type; do not cite it as value lift.',
      );
      const claimOrder = [
        'discriminative-lift',
        'non-regression',
        'self-improvement-smoke',
        'infra',
      ];
      for (const claimType of claimOrder) {
        const entries = Object.entries(benchmark.evals).filter(
          ([_evalName, data]) => (data.claim_type || 'infra') === claimType,
        );
        if (entries.length === 0) continue;
        console.log(`\n${claimType}:`);
        for (const [evalName, data] of entries) {
          const displayData = pickModelData(data);
          let verdict;
          if (data.grader === 'model' && displayData.trials >= 5) {
            const scenarioFile = eval_.findScenario(evalName, projectRoot);
            const results = currentPool(evalName, {
              version: scenarioFile?.version,
              ...(model ? { model } : {}),
            }).current;
            verdict =
              eval_.scorableResults(results).length >= 5
                ? eval_.verdictFromCI(results)
                : eval_.verdictFromRate(displayData.pass_rate);
          } else {
            verdict = eval_.verdictFromRate(displayData.pass_rate);
          }
          console.log(
            `  ${evalName}: ${(displayData.pass_rate * 100).toFixed(0)}% (${displayData.trials} trials) — ${verdict}`,
          );
          for (const line of otherPoolLines(data.other_pools || [])) console.log(`    ${line}`);
          if (!model && data.by_model) {
            const parts = Object.entries(data.by_model).map(
              ([m, ms]) => `${m}: ${(ms.pass_rate * 100).toFixed(0)}% (${ms.trials})`,
            );
            console.log(`    ${parts.join(' | ')}`);
          }
        }
      }
    }
  } else if (subcommand === 'history') {
    if (!fs.existsSync(path.join(projectRoot, eval_.BENCHMARKS_DIR))) {
      console.log('No benchmarks yet. Run: arcforge eval report');
    } else {
      const snapshots = benchmark_.listSnapshots(projectRoot);
      if (snapshots.length === 0) {
        console.log('No history snapshots yet. Run: arcforge eval report');
      } else {
        for (const s of snapshots) console.log(`  ${s.name} — ${s.evalCount} evals`);
      }
    }
  } else if (subcommand === 'dashboard') {
    const { startServer } = require('../lib/eval-dashboard/eval-dashboard');
    const port = args.options.port ? parseInt(args.options.port, 10) : 3333;
    startServer(projectRoot, { port });
  } else {
    console.error(
      'Usage: arcforge eval [list|run|preflight|lint|ab|compare|report|history|audit|dashboard]',
    );
    process.exit(1);
  }
}

module.exports = { runEvalCommand };
