/**
 * eval-harness-option.js - The --harness option of `eval run`, `preflight` and `ab`.
 */

/**
 * The --harness a trial command runs on, refused before the run lock, any
 * Setup or any session when the harness cannot run this mode (B-23).
 * @param {{ scope: string, pluginDir?: string }} scenario
 * @param {string} cmd - Subcommand name for the message
 * @param {{ harness?: string, pluginDir?: string, noIsolate?: boolean, maxTurns?: string }} given -
 *   The --harness, --plugin-dir, --no-isolate and --max-turns values, as eval-command read them
 * @returns {string} The harness name
 */
function resolveHarnessFor(scenario, cmd, given) {
  const { resolveHarness, harnessModeError } = require('../lib/eval-harness');
  const harness = resolveHarness(given.harness);
  const error = harnessModeError(harness, {
    scope: cmd === 'run' ? undefined : scenario.scope,
    pluginDir: given.pluginDir || (cmd === 'run' ? undefined : scenario.pluginDir),
    isolated: !given.noIsolate,
  });
  if (error) throw new Error(`eval ${cmd}: ${error}`);
  // A scenario's own budget is recorded as none on Codex; an explicit flag that
  // would change nothing is refused rather than ignored.
  if (harness !== 'claude' && given.maxTurns) {
    throw new Error(
      `eval ${cmd}: --harness ${harness} has no turn budget, so --max-turns is refused`,
    );
  }
  return harness;
}

module.exports = { resolveHarnessFor };
