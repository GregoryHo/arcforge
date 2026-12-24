/**
 * hooks-schema validator tests — scripts/check-hooks-schema.js.
 *
 * Proves the shipped hooks/claude-code.json passes the schema linter, and that
 * the linter actually catches the failure classes it exists to guard (unknown
 * event, a matcher-group key Claude Code's schema does not know, a duplicate
 * command, missing ${CLAUDE_PLUGIN_ROOT}, and an async guard sneaking onto the
 * blocking path).
 *
 * Also proves the registration-path half, which is the leak guard: the Claude
 * Code manifest declares exactly `./hooks/claude-code.json` (the only thing that
 * loads the registry now that it is off the conventional name), the Codex
 * manifest declares exactly `./hooks/codex.json`, that file holds only the two
 * allowlisted commands (D-073, D-077), and neither `hooks.json` nor
 * `hooks/hooks.json` exists for Codex to auto-discover.
 */

const { describe, it } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  validateHooksJson,
  validateCodexHooksJson,
  validateManifestHooks,
  findCodexDiscoverablePaths,
  validateNoCodexDiscoverablePaths,
  MANIFESTS,
  CODEX_DISCOVERED_PATHS,
  CODEX_HOOK_COMMANDS,
} = require('../../scripts/check-hooks-schema');

// The literal placeholder every valid command must contain. Kept in one const so
// the noTemplateCurlyInString lint suppression lives in a single place.
// biome-ignore lint/suspicious/noTemplateCurlyInString: fixture uses the literal ${CLAUDE_PLUGIN_ROOT} placeholder
const CMD = '${CLAUDE_PLUGIN_ROOT}/x';

function group(command = CMD, extra = {}) {
  return { matcher: '.*', hooks: [{ type: 'command', command, ...extra }] };
}

describe('check-hooks-schema', () => {
  it('the shipped hook registry is valid (zero violations)', () => {
    const config = JSON.parse(
      fs.readFileSync(path.join(__dirname, '..', 'claude-code.json'), 'utf-8'),
    );
    assert.deepStrictEqual(validateHooksJson(config), []);
  });

  it('rejects an unknown event name', () => {
    const errors = validateHooksJson({ hooks: { NotARealEvent: [group()] } });
    assert.ok(errors.some((e) => e.includes('unknown hook event')));
  });

  it("rejects a matcher-group key Claude Code's schema does not know", () => {
    const errors = validateHooksJson({
      hooks: { Stop: [{ ...group(), id: 'session-end', description: 'annotated' }] },
    });
    assert.ok(errors.some((e) => e.includes('unknown matcher-group keys')));
    assert.ok(errors.some((e) => e.includes('"id"') && e.includes('"description"')));
  });

  it('rejects the same command registered twice', () => {
    const errors = validateHooksJson({
      hooks: { PreToolUse: [group()], PostToolUse: [group()] },
    });
    assert.ok(errors.some((e) => e.includes('duplicate command')));
  });

  it('rejects a command that omits the plugin-root placeholder', () => {
    const errors = validateHooksJson({
      hooks: {
        Stop: [{ matcher: '.*', hooks: [{ type: 'command', command: 'node end.js' }] }],
      },
    });
    assert.ok(errors.some((e) => e.includes('CLAUDE_PLUGIN_ROOT')));
  });

  it('rejects a blocking event with no single synchronous dispatcher entry', () => {
    const errors = validateHooksJson({
      hooks: {
        PreToolUse: [group(`${CMD}/pre`, { async: true })],
        PostToolUse: [group(`${CMD}/post`)],
      },
    });
    assert.ok(errors.some((e) => e.includes('PreToolUse') && e.includes('synchronous')));
  });
});

describe('check-hooks-schema — the registration path', () => {
  const repoRoot = path.join(__dirname, '..', '..');

  it('both shipped manifests declare exactly what they owe', () => {
    const reads = MANIFESTS.map(({ file, expectedHooks }) => ({
      file,
      expectedHooks,
      status: 'ok',
      manifest: JSON.parse(fs.readFileSync(path.join(repoRoot, file), 'utf-8')),
    }));
    assert.deepStrictEqual(validateManifestHooks(reads), []);
  });

  it('pins each manifest to its own registry', () => {
    assert.deepStrictEqual(MANIFESTS, [
      { file: '.claude-plugin/plugin.json', expectedHooks: './hooks/claude-code.json' },
      { file: '.codex-plugin/plugin.json', expectedHooks: './hooks/codex.json' },
    ]);
  });

  it('rejects a Claude Code manifest that stops declaring the registry', () => {
    const errors = validateManifestHooks([
      {
        file: '.claude-plugin/plugin.json',
        expectedHooks: './hooks/claude-code.json',
        status: 'ok',
        manifest: {},
      },
    ]);
    assert.strictEqual(errors.length, 1);
    assert.ok(errors[0].includes('only thing that loads'));
  });

  it('rejects a Claude Code manifest pointing at the conventional name', () => {
    const errors = validateManifestHooks([
      {
        file: '.claude-plugin/plugin.json',
        expectedHooks: './hooks/claude-code.json',
        status: 'ok',
        manifest: { hooks: './hooks/hooks.json' },
      },
    ]);
    assert.strictEqual(errors.length, 1);
  });

  for (const hooks of ['./hooks/claude-code.json', './hooks/hooks.json', undefined]) {
    it(`rejects a Codex manifest whose hooks is ${JSON.stringify(hooks)}`, () => {
      const errors = validateManifestHooks([
        {
          file: '.codex-plugin/plugin.json',
          expectedHooks: './hooks/codex.json',
          status: 'ok',
          manifest: hooks === undefined ? {} : { hooks },
        },
      ]);
      assert.strictEqual(errors.length, 1);
      assert.ok(errors[0].includes('./hooks/codex.json'));
    });
  }

  it('reports a missing manifest rather than passing vacuously', () => {
    const errors = validateManifestHooks([
      { file: '.codex-plugin/plugin.json', expectedHooks: './hooks/codex.json', status: 'missing' },
    ]);
    assert.ok(errors.some((e) => e.includes('manifest missing')));
  });

  it('reports an unparseable manifest', () => {
    const errors = validateManifestHooks([
      {
        file: '.claude-plugin/plugin.json',
        expectedHooks: './hooks/claude-code.json',
        status: 'unreadable',
        error: 'Unexpected token',
      },
    ]);
    assert.ok(errors.some((e) => e.includes('cannot read/parse')));
  });

  it('guards both paths Codex auto-discovers hooks at', () => {
    assert.deepStrictEqual(CODEX_DISCOVERED_PATHS, ['hooks.json', 'hooks/hooks.json']);
  });

  it('neither Codex-discovered path exists in the shipped tree', () => {
    assert.deepStrictEqual(findCodexDiscoverablePaths(repoRoot), []);
  });

  // The discovery step is the half a typo silently disables: get the join wrong
  // and it matches nothing, leaving the linter and every assertion above green
  // while the leak guard is dead. So drive it against a tree that really does
  // carry both files, rather than re-deriving the expression in the test body.
  it('finds a planted file at each Codex-discovered path', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'arcforge-codex-leak-'));
    try {
      fs.mkdirSync(path.join(root, 'hooks'));
      fs.writeFileSync(path.join(root, 'hooks.json'), '{}');
      fs.writeFileSync(path.join(root, 'hooks', 'hooks.json'), '{}');
      assert.deepStrictEqual(findCodexDiscoverablePaths(root), ['hooks.json', 'hooks/hooks.json']);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('reports nothing for a tree with neither file', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'arcforge-codex-clean-'));
    try {
      fs.mkdirSync(path.join(root, 'hooks'));
      fs.writeFileSync(path.join(root, 'hooks', 'claude-code.json'), '{}');
      assert.deepStrictEqual(findCodexDiscoverablePaths(root), []);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('rejects a re-introduced hooks/hooks.json even though nothing references it', () => {
    const errors = validateNoCodexDiscoverablePaths(['hooks/hooks.json']);
    assert.strictEqual(errors.length, 1);
    assert.ok(errors[0].includes('leaks'));
  });
});

describe('check-hooks-schema — the Codex registry (D-073, D-077)', () => {
  // biome-ignore lint/suspicious/noTemplateCurlyInString: the literal ${PLUGIN_ROOT} placeholder
  const GUARD = 'node "${PLUGIN_ROOT}/hooks/secrets-guard/codex.js"';
  // biome-ignore lint/suspicious/noTemplateCurlyInString: the literal ${PLUGIN_ROOT} placeholder
  const POINTER = 'node "${PLUGIN_ROOT}/hooks/speccing-pointer/codex.js"';
  // biome-ignore lint/suspicious/noTemplateCurlyInString: the literal ${PLUGIN_ROOT} placeholder
  const OBSERVE = 'node "${PLUGIN_ROOT}/hooks/observe/main.js" post';
  const codex = (hooks) => ({ hooks });
  const guardGroup = (extra = {}) => ({
    matcher: '.*',
    hooks: [{ type: 'command', command: GUARD, ...extra }],
  });
  const pointerGroup = () => ({ hooks: [{ type: 'command', command: POINTER }] });

  it('the shipped hooks/codex.json is valid', () => {
    const config = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'codex.json'), 'utf-8'));
    assert.deepStrictEqual(validateCodexHooksJson(config), []);
  });

  it('allowlists secrets-guard and speccing-pointer, each on its own event', () => {
    assert.deepStrictEqual(
      [...CODEX_HOOK_COMMANDS],
      [
        ['PreToolUse', GUARD],
        ['SessionStart', POINTER],
      ],
    );
  });

  it('rejects a Claude Code hook copied into the Codex registry', () => {
    const errors = validateCodexHooksJson(
      codex({
        PreToolUse: [guardGroup()],
        SessionStart: [pointerGroup()],
        PostToolUse: [
          {
            matcher: '.*',
            hooks: [{ type: 'command', command: OBSERVE }],
          },
        ],
      }),
    );
    assert.ok(errors.some((e) => e.includes('"PostToolUse" is not one Codex may run')));
    assert.ok(errors.some((e) => e.includes('observe/main.js')));
  });

  it('rejects an allowlisted command registered on the other event', () => {
    const errors = validateCodexHooksJson(
      codex({ PreToolUse: [guardGroup(), pointerGroup()], SessionStart: [pointerGroup()] }),
    );
    assert.strictEqual(errors.length, 1);
    assert.ok(errors[0].includes('PreToolUse[1]'));
  });

  it('rejects any hook key beyond type and command', () => {
    const errors = validateCodexHooksJson(
      codex({ PreToolUse: [guardGroup({ async: true })], SessionStart: [pointerGroup()] }),
    );
    assert.strictEqual(errors.length, 1);
    assert.ok(errors[0].includes('async'));
  });

  it('rejects a registry that lost the secrets-guard command', () => {
    const errors = validateCodexHooksJson(
      codex({ PreToolUse: [], SessionStart: [pointerGroup()] }),
    );
    assert.deepStrictEqual(errors, [`hooks/codex.json: missing ${JSON.stringify(GUARD)}`]);
  });

  it('rejects a registry that lost the speccing-pointer command', () => {
    const errors = validateCodexHooksJson(codex({ PreToolUse: [guardGroup()] }));
    assert.deepStrictEqual(errors, [`hooks/codex.json: missing ${JSON.stringify(POINTER)}`]);
  });

  it('rejects a registry with no hooks object', () => {
    assert.strictEqual(validateCodexHooksJson({}).length, 1);
  });
});
