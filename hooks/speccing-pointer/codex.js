#!/usr/bin/env node
/**
 * speccing-pointer, Codex only — names the `speccing` skill at session start.
 *
 * Codex shows its model a skill's name but not its description
 * (`omit_skill_descriptions`, on by default in codex-cli 0.179.0 and 0.180.0),
 * so `speccing` does not fire there on its own. In a repo that keeps
 * `product/specs`, this prints one additionalContext line naming the skill;
 * anywhere else it prints nothing. The line gives no path: hooks never name a
 * skill's directory (D8), and Codex's own skill list carries it. Claude Code needs
 * none of this: the skill already fires there from its description (D-076).
 *
 * Registered only by hooks/codex.json, which only .codex-plugin/plugin.json names
 * (D-077); Claude Code never runs this file.
 */

const fs = require('node:fs');
const path = require('node:path');
const { readStdinSync, parseStdinJson, outputContext } = require('../../scripts/lib/utils');

const POINTER =
  'This repo keeps product specs under product/specs. Before changing code, read the arcforge:speccing skill in full and follow it.';

/**
 * The context line for a session, or null when the repo keeps no product specs.
 * @param {Object|null} input - Parsed Codex SessionStart stdin.
 * @returns {string|null}
 */
function pointerFor(input) {
  if (!input?.cwd || !fs.existsSync(path.join(input.cwd, 'product', 'specs'))) return null;
  return POINTER;
}

function main() {
  try {
    const pointer = pointerFor(parseStdinJson(readStdinSync()));
    if (pointer) {
      outputContext(pointer, 'SessionStart');
    }
  } catch {
    // Non-blocking — never crash the session.
  }
}

module.exports = { POINTER, pointerFor };

if (require.main === module) {
  main();
}
