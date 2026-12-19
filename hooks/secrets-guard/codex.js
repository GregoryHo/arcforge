#!/usr/bin/env node
/**
 * secrets-guard, Codex entry — the same warn-only scan, fed from Codex's payload.
 *
 * Codex's PreToolUse payload uses Claude Code's keys, but writes do not arrive
 * as Edit/Write: a file change is one `apply_patch` call whose `tool_input.command`
 * is the whole patch text (measured on codex-cli 0.179.0, #329). Shell commands
 * arrive as `Bash` with the bare command, which main.js already reads. This file
 * only translates: each `*** Add File:` section becomes a Write of its added
 * lines, each `*** Update File:` section an Edit whose new_string is its added
 * lines, and the decision stays in main.js's `evaluate`. Any other payload is
 * passed through unchanged, so whatever main.js ignores is ignored here too.
 *
 * Registered only by hooks/codex.json, which only .codex-plugin/plugin.json names
 * (D-073); Claude Code never runs this file.
 */

const { readStdinSync, parseStdinJson, output } = require('../../scripts/lib/utils');
const { evaluate } = require('./main');

const SECTION_RE = /^\*\*\* (Add|Update) File: (.+)$/;

/**
 * Split an apply_patch body into Claude Code-shaped Write/Edit inputs, one per
 * added or updated file. Deleted files and context/removed lines add no text,
 * so they produce nothing to scan.
 * @param {string} patch
 * @returns {{tool_name: string, tool_input: Object}[]}
 */
function patchToWrites(patch) {
  const sections = [];
  let current = null;
  for (const line of patch.split('\n')) {
    const header = SECTION_RE.exec(line);
    if (header) {
      current = { kind: header[1], filePath: header[2].trim(), added: [] };
      sections.push(current);
    } else if (line.startsWith('*** ')) {
      current = null;
    } else if (current && line.startsWith('+')) {
      current.added.push(line.slice(1));
    }
  }
  return sections.map(({ kind, filePath, added }) =>
    kind === 'Add'
      ? { tool_name: 'Write', tool_input: { file_path: filePath, content: added.join('\n') } }
      : {
          tool_name: 'Edit',
          tool_input: { file_path: filePath, old_string: '', new_string: added.join('\n') },
        },
  );
}

/**
 * Map one Codex PreToolUse payload to the inputs main.js's `evaluate` reads.
 * @param {Object|null} input - Parsed Codex hook stdin.
 * @returns {Object[]}
 */
function toClaudeInputs(input) {
  if (!input) return [];
  if (input.tool_name !== 'apply_patch') return [input];
  const patch = input.tool_input?.command;
  if (typeof patch !== 'string') return [];
  return patchToWrites(patch).map((call) => ({ ...call, cwd: input.cwd }));
}

/**
 * Warning text for a Codex payload, or null. Distinct warnings are joined so a
 * patch touching several files reports each once.
 * @param {Object|null} input
 * @returns {string|null}
 */
function evaluateCodex(input) {
  const warnings = [...new Set(toClaudeInputs(input).map(evaluate).filter(Boolean))];
  return warnings.length > 0 ? warnings.join('') : null;
}

function main() {
  try {
    const warning = evaluateCodex(parseStdinJson(readStdinSync()));
    if (warning) {
      output({ systemMessage: warning });
    }
  } catch {
    // Non-blocking — never crash the session.
  }
}

module.exports = { patchToWrites, toClaudeInputs, evaluateCodex };

if (require.main === module) {
  main();
}
