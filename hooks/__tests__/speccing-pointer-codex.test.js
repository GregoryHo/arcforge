/**
 * speccing-pointer Codex entry tests (Node --test runner).
 *
 * The hook prints one context line in a repo that keeps `product/specs`, and
 * nothing anywhere else (D-077).
 */

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { POINTER, pointerFor } = require('../speccing-pointer/codex');

const ENTRY = path.join(__dirname, '..', 'speccing-pointer', 'codex.js');

describe('speccing-pointer codex entry', () => {
  let cwd;

  beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'arcforge-speccing-pointer-'));
  });

  afterEach(() => {
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  function run(stdin) {
    return spawnSync(process.execPath, [ENTRY], { input: stdin, encoding: 'utf8' });
  }

  function sessionStart() {
    return JSON.stringify({ cwd, hook_event_name: 'SessionStart', source: 'startup' });
  }

  it('names a skill this plugin ships', () => {
    const [, name] = /arcforge:([a-z-]+) skill/.exec(POINTER);
    const skill = path.join(__dirname, '..', '..', 'skills', 'core', name, 'SKILL.md');
    assert.ok(fs.existsSync(skill), `${skill} is missing`);
  });

  it('prints one SessionStart context line when the repo keeps product/specs', () => {
    fs.mkdirSync(path.join(cwd, 'product', 'specs'), { recursive: true });
    const res = run(sessionStart());
    assert.strictEqual(res.status, 0);
    assert.deepStrictEqual(JSON.parse(res.stdout), {
      hookSpecificOutput: {
        hookEventName: 'SessionStart',
        additionalContext:
          'This repo keeps product specs under product/specs. Before changing code, read the arcforge:speccing skill in full and follow it.',
      },
    });
  });

  it('prints nothing in a repo without product/specs', () => {
    fs.mkdirSync(path.join(cwd, 'product'));
    const res = run(sessionStart());
    assert.strictEqual(res.status, 0);
    assert.strictEqual(res.stdout, '');
  });

  it('prints nothing and exits 0 on malformed input', () => {
    const res = run('not json');
    assert.strictEqual(res.status, 0);
    assert.strictEqual(res.stdout, '');
  });

  it('returns null for a payload with no cwd', () => {
    assert.strictEqual(pointerFor(null), null);
    assert.strictEqual(pointerFor({}), null);
  });
});
