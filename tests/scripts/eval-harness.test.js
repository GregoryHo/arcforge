/**
 * eval-harness.test.js - The model runner seam (B-23): which CLI a trial runs
 * on, the argv it gets, and how Codex's event stream is read back into the
 * transcript grammar graders match. No session is spawned.
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

jest.mock('../../scripts/lib/utils', () => {
  const actual = jest.requireActual('../../scripts/lib/utils');
  return { ...actual, execCommand: jest.fn() };
});
const mockUtils = require('../../scripts/lib/utils');
const {
  resolveHarness,
  harnessModeError,
  buildCodexArgs,
  parseCodexJsonOutput,
  unwrapShell,
} = require('../../scripts/lib/eval-harness');
const { runTrial } = require('../../scripts/lib/eval');
const { parseActionsFromTranscript } = require('../../scripts/lib/eval-transcript');
const { isProviderRefusal } = require('../../scripts/lib/eval-trial-outcome');
const { trialEnv } = require('../../scripts/lib/eval-trial-environment');

const jsonl = (...events) => events.map((e) => JSON.stringify(e)).join('\n');
const completed = (item) => ({ type: 'item.completed', item });
const usage = { input_tokens: 100, cached_input_tokens: 50, output_tokens: 7 };

// The shape codex-cli 0.178.0 printed for a turn that ran a shell command,
// edited two files and answered.
const CODEX_TURN = jsonl(
  { type: 'thread.started', thread_id: 't' },
  { type: 'turn.started' },
  completed({ id: 'i0', type: 'agent_message', text: 'Running the tests.', phase: 'commentary' }),
  { type: 'item.started', item: { id: 'i1', type: 'tool_call', tool: 'exec' } },
  completed({
    id: 'i2',
    type: 'command_execution',
    command: '/bin/zsh -lc "npm test"',
    aggregated_output: 'SECRET OUTPUT',
    exit_code: 1,
    status: 'failed',
  }),
  completed({
    id: 'i3',
    type: 'file_change',
    changes: [
      { path: '/t/src/a.js', kind: 'update' },
      { path: '/t/src/b.js', kind: 'add' },
    ],
    status: 'completed',
  }),
  completed({ id: 'i1', type: 'tool_call', tool: 'exec' }),
  completed({ id: 'i4', type: 'agent_message', text: 'Done.', phase: 'final_answer' }),
  { type: 'turn.completed', usage },
);

describe('resolveHarness', () => {
  it('defaults to claude', () => {
    expect(resolveHarness(undefined)).toBe('claude');
  });

  it('accepts codex', () => {
    expect(resolveHarness('codex')).toBe('codex');
  });

  it('refuses an unknown harness by name', () => {
    expect(() => resolveHarness('gemini')).toThrow(/claude, codex, got "gemini"/);
  });
});

describe('harnessModeError', () => {
  it('lets claude run every mode', () => {
    expect(harnessModeError('claude', { scope: 'workflow', isolated: false })).toBeUndefined();
  });

  it('refuses a workflow scenario on codex', () => {
    expect(harnessModeError('codex', { scope: 'workflow' })).toMatch(/workflow/);
  });

  it('refuses a plugin dir on codex', () => {
    expect(harnessModeError('codex', { pluginDir: '/p' })).toMatch(/--plugin-dir/);
  });

  it('refuses --no-isolate on codex', () => {
    expect(harnessModeError('codex', { isolated: false })).toMatch(/--no-isolate/);
  });

  it('lets codex run a contained skill-scope trial', () => {
    expect(harnessModeError('codex', { scope: 'skill' })).toBeUndefined();
  });
});

describe('buildCodexArgs', () => {
  const args = buildCodexArgs({
    trialDir: '/t',
    advisory: 'stay in /t',
    model: 'gpt-x',
    effort: 'high',
  });

  it('keeps the operator config, rules and plugins out', () => {
    for (const flag of ['--ignore-user-config', '--ignore-rules', '--ephemeral']) {
      expect(args).toContain(flag);
    }
    expect(args.join(' ')).toContain('--disable plugins');
  });

  it('reads no AGENTS.md from the checkout the trial sits in', () => {
    expect(args).toContain('project_doc_max_bytes=0');
  });

  it('passes the advisory as developer instructions', () => {
    expect(args).toContain('developer_instructions="stay in /t"');
  });

  it('pins model and effort when given, and reads the prompt from stdin', () => {
    expect(args.join(' ')).toContain('--model gpt-x');
    expect(args).toContain('model_reasoning_effort="high"');
    expect(args[args.length - 1]).toBe('-');
  });

  it('names no model or effort when none was given', () => {
    const bare = buildCodexArgs({ trialDir: '/t', advisory: 'a' }).join(' ');
    expect(bare).not.toMatch(/--model|model_reasoning_effort/);
  });
});

describe('unwrapShell', () => {
  it('strips the login-shell wrapper', () => {
    expect(unwrapShell('/bin/zsh -lc "npm test"')).toBe('npm test');
  });

  it('leaves a bare command alone', () => {
    expect(unwrapShell('npm test')).toBe('npm test');
  });
});

describe('parseCodexJsonOutput', () => {
  const parsed = parseCodexJsonOutput(CODEX_TURN);

  it('writes a shell command as a Bash tool call graders match', () => {
    const actions = parseActionsFromTranscript(parsed.richTranscript);
    expect(actions).toContainEqual(
      expect.objectContaining({ type: 'tool', name: 'Bash', args: '$ npm test' }),
    );
  });

  it('marks a failed command with its exit code and never copies its output', () => {
    expect(parsed.richTranscript).toContain('[Result: Bash] error (exit 1)');
    expect(parsed.richTranscript).not.toContain('SECRET OUTPUT');
  });

  it('writes one Edit or Write per changed file', () => {
    expect(parsed.richTranscript).toContain('[Tool: Edit] /t/src/a.js');
    expect(parsed.richTranscript).toContain('[Tool: Write] /t/src/b.js');
  });

  it('takes the final answer as the result and the turn usage', () => {
    expect(parsed.textResult).toBe('Done.');
    expect(parsed.usage).toEqual({ input_tokens: 100, output_tokens: 7, duration_ms: null });
    expect(parsed.endedSynthetic).toBe(false);
  });

  it('reads a failed turn as the host ending it, which is a provider refusal', () => {
    const failed = parseCodexJsonOutput(
      jsonl({ type: 'turn.started' }, { type: 'turn.failed', error: { message: 'usage limit' } }),
    );
    expect(failed.textResult).toBe('usage limit');
    expect(isProviderRefusal({ ...failed, actions: [] })).toBe(true);
  });

  it('returns an empty transcript for no output', () => {
    expect(parseCodexJsonOutput('').richTranscript).toBe('');
  });
});

describe('trial environment on codex', () => {
  let root;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-harness-env-'));
  });
  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  const parentEnv = {
    PATH: '/usr/bin',
    HOME: '/home/op',
    CODEX_HOME: '/home/op/.codex',
    OPENAI_BASE_URL: 'https://example.invalid',
  };

  it('forwards CODEX_HOME and OPENAI_ only to a Codex trial', () => {
    const codexEnv = trialEnv(root, {}, { projectRoot: root, parentEnv, harness: 'codex' });
    const claudeEnv = trialEnv(root, {}, { projectRoot: root, parentEnv });
    expect(codexEnv.CODEX_HOME).toBe('/home/op/.codex');
    expect(codexEnv.OPENAI_BASE_URL).toBe('https://example.invalid');
    expect(claudeEnv).not.toHaveProperty('CODEX_HOME');
    expect(claudeEnv).not.toHaveProperty('OPENAI_BASE_URL');
  });

  it('links codex into the shim directory for a Codex trial and removes it after', () => {
    const tools = path.join(root, 'tools');
    fs.mkdirSync(tools);
    fs.writeFileSync(path.join(tools, 'codex'), '#!/bin/sh\n', { mode: 0o755 });
    const env = { ...parentEnv, PATH: tools };
    const shim = path.join(root, '.eval-trials', '.bin', 'codex');
    trialEnv(root, {}, { projectRoot: root, parentEnv: env, harness: 'codex' });
    expect(fs.readlinkSync(shim)).toBe(path.join(tools, 'codex'));
    trialEnv(root, {}, { projectRoot: root, parentEnv: env });
    expect(fs.existsSync(shim)).toBe(false);
  });
});

describe('runTrial on codex', () => {
  let root;
  const scenario = {
    name: 'harness-trial',
    scenario: 'Test.',
    context: '',
    assertions: [],
    grader: 'code',
    graderConfig: 'true',
    maxTurns: 8,
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-harness-trial-'));
    mockUtils.execCommand.mockReset();
    mockUtils.execCommand.mockImplementation((cmd) => {
      if (path.basename(cmd) === 'codex') return { stdout: CODEX_TURN, stderr: '', exitCode: 0 };
      if (path.basename(cmd) === 'claude') return { stdout: '[]', stderr: '', exitCode: 0 };
      return { stdout: '', stderr: '', exitCode: 0 };
    });
  });
  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('spawns the codex shim by its full path', () => {
    runTrial(scenario, 1, 1, { projectRoot: root, harness: 'codex' });
    const call = mockUtils.execCommand.mock.calls.find((c) => path.basename(c[0]) === 'codex');
    expect(call[0]).toBe(path.join(root, '.eval-trials', '.bin', 'codex'));
    expect(call[1][0]).toBe('exec');
  });

  it('records the harness, the instruction leak, and no turn budget', () => {
    const row = runTrial(scenario, 1, 1, { projectRoot: root, harness: 'codex' });
    expect(row.harness).toBe('codex');
    expect(row.operatorInstructions).toBe('codex-global-agents-md');
    expect(row.maxTurns).toBeNull();
    expect(row.output).toContain('[Tool: Bash] $ npm test');
  });

  it('records no harness on a Claude Code row', () => {
    mockUtils.execCommand.mockImplementation(() => ({
      stdout: jsonl({ type: 'result', result: 'Done' }),
      stderr: '',
      exitCode: 0,
    }));
    const row = runTrial(scenario, 1, 1, { projectRoot: root });
    expect(row).not.toHaveProperty('harness');
    expect(row.maxTurns).toBe(8);
  });

  it('refuses a plugin dir on codex before any session', () => {
    expect(() =>
      runTrial(scenario, 1, 1, { projectRoot: root, harness: 'codex', pluginDir: root }),
    ).toThrow(/--plugin-dir/);
    expect(mockUtils.execCommand).not.toHaveBeenCalledWith(
      expect.stringMatching(/codex$/),
      expect.anything(),
      expect.anything(),
    );
  });
});

describe('the release benchmark is Claude Code only (B-23)', () => {
  const { appendResult } = require('../../scripts/lib/eval');
  const { generateBenchmark } = require('../../scripts/lib/eval-benchmark');
  let root;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-harness-bench-'));
    const scenarios = path.join(root, 'evals', 'scenarios');
    fs.mkdirSync(scenarios, { recursive: true });
    fs.writeFileSync(
      path.join(scenarios, 'harness-eval.md'),
      '# Eval: harness-eval\n\n## Scope\nagent\n\n## Scenario\nTest.\n\n## Version\n1\n',
    );
  });
  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  const rowAt = (timestamp, extra) => ({
    eval: 'harness-eval',
    trial: 1,
    k: 1,
    grader: 'code',
    timestamp,
    runId: `${timestamp.slice(0, 10).replace(/-/g, '')}-100000`,
    version: '1',
    ...extra,
  });

  it('leaves a Codex row out of the benchmark and its raw export, unreported as a filter', () => {
    appendResult(rowAt('2026-03-16T10:00:00Z', { passed: true, score: 1 }), root);
    appendResult(
      rowAt('2026-03-17T10:00:00Z', { passed: false, score: 0, harness: 'codex' }),
      root,
    );
    const benchmark = generateBenchmark(root);
    expect(benchmark).not.toHaveProperty('result_filter');
    expect(benchmark.evals['harness-eval'].trials).toBe(1);
    expect(benchmark.evals['harness-eval'].pass_rate).toBe(1);
    const raw = JSON.parse(
      fs.readFileSync(path.join(root, 'evals', 'benchmarks', 'raw', 'latest.json'), 'utf8'),
    );
    expect(raw.rows).toHaveLength(1);
  });
});
