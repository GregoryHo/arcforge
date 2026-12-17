/**
 * eval-harness.js - The model runner seam: which CLI a trial session runs on
 *
 * A trial is one non-interactive agent session. Claude Code (`claude -p`) is the
 * default harness and the only one every eval mode supports; Codex CLI
 * (`codex exec`) can run the contained, skill-injection modes (B-23). This
 * module owns what differs per harness: the argv, how the session's output is
 * read back into the transcript grammar graders match against, and which run
 * modes a harness refuses. Everything else about a trial (the fixture, the
 * environment, the write guard, the outcome classification) is shared.
 *
 * Zero external dependencies — Node.js standard library only.
 */

const path = require('node:path');

const DEFAULT_HARNESS = 'claude';
const HARNESSES = ['claude', 'codex'];

/**
 * Validate a --harness value; undefined means the default.
 * @param {string} [name]
 * @returns {string} The harness name
 */
function resolveHarness(name) {
  if (name === undefined || name === null || name === '') return DEFAULT_HARNESS;
  if (typeof name !== 'string' || !HARNESSES.includes(name)) {
    throw new Error(
      `--harness must be one of ${HARNESSES.join(', ')}, got ${JSON.stringify(name)}`,
    );
  }
  return name;
}

/**
 * Why this harness cannot run the requested mode, or undefined when it can.
 * Codex has no `--plugin-dir` equivalent and no way to run on the operator's
 * whole toolkit that the engine could describe, so it runs contained trials
 * only: a workflow A/B (plugin dir or full toolkit) and `--no-isolate` are refused.
 * @param {string} harness
 * @param {{ scope?: string, pluginDir?: string, isolated?: boolean }} mode
 * @returns {string|undefined}
 */
function harnessModeError(harness, { scope, pluginDir, isolated = true } = {}) {
  if (harness === DEFAULT_HARNESS) return undefined;
  if (scope === 'workflow') {
    return `--harness ${harness} cannot run a workflow scenario: its treatment loads a plugin dir or the full toolkit, which only Claude Code can do`;
  }
  if (pluginDir) return `--harness ${harness} takes no --plugin-dir: only Claude Code loads one`;
  if (!isolated) return `--harness ${harness} runs contained trials only: --no-isolate is refused`;
  return undefined;
}

/**
 * Build the `codex exec` argv for one contained trial.
 *
 * The counterpart of buildClaudeArgs (eval-trial.js), flag for flag where Codex
 * has one: `--json` for the event stream, `--ephemeral` for no session file,
 * `--ignore-user-config` and `--ignore-rules` so the operator's config.toml (its
 * model, MCP servers and plugins) and exec-policy rules stay out, the plugins,
 * apps, hooks, browser-use and computer-use features off, `project_doc_max_bytes=0` so no AGENTS.md from
 * the checkout the trial sits in is read, and the sandbox bypassed exactly as
 * `--dangerously-skip-permissions` bypasses Claude Code's prompts: the trial is
 * unattended, and the write guard is the containment. The isolation advisory is
 * passed as developer instructions, Codex's counterpart of
 * `--append-system-prompt`.
 *
 * What it cannot match: the global `$CODEX_HOME/AGENTS.md` is read whatever the
 * flags say (D-071), and Codex has no turn budget, so `--max-turns` has no
 * counterpart and the per-trial ceiling alone bounds a session.
 * @param {Object} opts
 * @param {string} opts.trialDir - Working root of the session
 * @param {string} opts.advisory - The isolation advisory text
 * @param {string} [opts.model] - Model flag value
 * @param {string} [opts.effort] - Reasoning effort
 * @returns {string[]} argv after `codex`; the prompt is read from stdin (`-`)
 */
function buildCodexArgs({ trialDir, advisory, model, effort }) {
  const args = [
    'exec',
    '--json',
    '--skip-git-repo-check',
    '--ephemeral',
    '--ignore-user-config',
    '--ignore-rules',
    '--dangerously-bypass-approvals-and-sandbox',
    '--disable',
    'plugins',
    '--disable',
    'apps',
    '--disable',
    'hooks',
    '--disable',
    'browser_use',
    '--disable',
    'computer_use',
    '-c',
    'project_doc_max_bytes=0',
    '-c',
    `developer_instructions=${JSON.stringify(advisory)}`,
    '-C',
    path.resolve(trialDir),
  ];
  if (model) args.push('--model', model);
  if (effort) args.push('-c', `model_reasoning_effort=${JSON.stringify(effort)}`);
  args.push('-');
  return args;
}

/**
 * The command a Codex shell item ran, without the login-shell wrapper Codex
 * puts around it (`/bin/zsh -lc "<command>"`), so a `Bash:` pattern written for
 * Claude Code matches the same command. Inner quoting is left as Codex wrote it.
 * @param {string} command
 * @returns {string}
 */
function unwrapShell(command) {
  const match = /^\S*\/?(?:ba|z)?sh -l?c ([\s\S]*)$/.exec(command || '');
  if (!match) return command || '';
  const inner = match[1];
  const quoted = /^(["'])([\s\S]*)\1$/.exec(inner);
  return quoted ? quoted[2] : inner;
}

// file_change kinds, in the tool names a Claude Code transcript uses for them.
const FILE_CHANGE_TOOL = { add: 'Write', update: 'Edit', delete: 'Delete' };

/** Transcript blocks for one completed Codex item, in the grammar of eval-transcript.js. */
function itemBlocks(item) {
  switch (item.type) {
    case 'agent_message':
      return item.text ? [`[Assistant] ${item.text}`] : [];
    case 'command_execution': {
      const blocks = [`[Tool: Bash] $ ${unwrapShell(item.command)}`];
      if (item.status === 'failed' || (item.exit_code != null && item.exit_code !== 0)) {
        blocks.push(
          `[Result: Bash] error${item.exit_code != null ? ` (exit ${item.exit_code})` : ''}`,
        );
      }
      return blocks;
    }
    case 'file_change': {
      const blocks = (item.changes || []).map(
        (c) => `[Tool: ${FILE_CHANGE_TOOL[c.kind] || 'Edit'}] ${c.path || ''}`,
      );
      if (item.status === 'failed') blocks.push('[Result: Edit] error');
      return blocks;
    }
    case 'mcp_tool_call':
      return [
        `[Tool: mcp__${item.server || 'unknown'}__${item.tool || 'unknown'}] ${JSON.stringify(item.arguments ?? {}).slice(0, 200)}`,
      ];
    case 'web_search':
      return [`[Tool: WebSearch] ${item.query || ''}`];
    case 'todo_list':
      return [`[Tool: TodoWrite] ${JSON.stringify(item.items ?? [])}`];
    case 'collab_tool_call':
      return [`[Tool: Agent] ${JSON.stringify(item)}`];
    default:
      // reasoning, the code-mode `tool_call` wrapper and error items carry no action.
      return [];
  }
}

/**
 * Parse `codex exec --json` output into the shape parseStreamJsonOutput returns,
 * so one outcome classifier and one set of graders serve both harnesses.
 *
 * Only completed items are read. A shell command becomes `[Tool: Bash] $ ...`,
 * a file change one `[Tool: Write|Edit|Delete] <path>` block per file (Codex
 * reports no content, so a pattern over written text cannot match on Codex), and
 * a failed command a `[Result: Bash] error (exit N)` block. Output text is never
 * copied, as in the Claude transcript. textResult is the final answer;
 * usage comes from `turn.completed`.
 *
 * A turn that ended in `turn.failed` or an `error` event (a usage limit, an
 * auth failure) was ended by the host, not by the model, so it is reported as
 * endedSynthetic with the host's message as its text: isProviderRefusal then
 * records it as `provider_refusal`, an instrument failure (B-10).
 * @param {string} rawOutput - JSONL stdout of `codex exec --json`
 * @returns {{ textResult: string, richTranscript: string, usage: { input_tokens: number|null, output_tokens: number|null, duration_ms: null }, endedSynthetic: boolean }}
 */
function parseCodexJsonOutput(rawOutput) {
  const usage = { input_tokens: null, output_tokens: null, duration_ms: null };
  const parts = [];
  let textResult = '';
  let lastMessage = '';
  let hostError = '';
  for (const line of String(rawOutput || '').split('\n')) {
    if (!line.trim()) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === 'item.completed' && event.item) {
      const { item } = event;
      parts.push(...itemBlocks(item));
      if (item.type === 'agent_message' && item.text) {
        lastMessage = item.text;
        if (item.phase === 'final_answer') textResult = item.text;
      }
    } else if (event.type === 'turn.completed') {
      usage.input_tokens = event.usage?.input_tokens ?? null;
      usage.output_tokens = event.usage?.output_tokens ?? null;
      hostError = '';
    } else if (event.type === 'turn.failed') {
      hostError = event.error?.message || 'turn failed';
    } else if (event.type === 'error') {
      hostError = event.message || 'error';
    }
  }
  if (hostError) {
    return {
      textResult: hostError,
      richTranscript: parts.join('\n\n'),
      usage,
      endedSynthetic: true,
    };
  }
  return {
    textResult: textResult || lastMessage,
    richTranscript: parts.join('\n\n'),
    usage,
    endedSynthetic: false,
  };
}

module.exports = {
  DEFAULT_HARNESS,
  HARNESSES,
  resolveHarness,
  harnessModeError,
  buildCodexArgs,
  parseCodexJsonOutput,
  unwrapShell,
};
