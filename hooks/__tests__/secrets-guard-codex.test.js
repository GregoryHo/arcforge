/**
 * secrets-guard Codex entry tests (Node --test runner).
 *
 * Payload shapes are the ones codex-cli 0.179.0 sent a PreToolUse hook (#329):
 * a file change is `apply_patch` with the patch text in `tool_input.command`,
 * a shell command is `Bash` with the bare command.
 */

const { describe, it } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { patchToWrites, toClaudeInputs, evaluateCodex } = require('../secrets-guard/codex');

const AWS_KEY = 'AKIA1234567890ABCDEF';
const ENTRY = path.join(__dirname, '..', 'secrets-guard', 'codex.js');

function codexPayload(toolName, command) {
  return {
    session_id: 's',
    turn_id: 't',
    transcript_path: '/tmp/t.jsonl',
    cwd: '/tmp/work',
    hook_event_name: 'PreToolUse',
    model: 'm',
    permission_mode: 'bypassPermissions',
    tool_name: toolName,
    tool_input: { command },
    tool_use_id: 'u',
    tool_target_is_remote: false,
  };
}

function patch(...lines) {
  return ['*** Begin Patch', ...lines, '*** End Patch'].join('\n');
}

describe('secrets-guard codex patchToWrites', () => {
  it('maps an added file to a Write of its added lines', () => {
    assert.deepStrictEqual(patchToWrites(patch('*** Add File: config.js', '+a', '+b')), [
      { tool_name: 'Write', tool_input: { file_path: 'config.js', content: 'a\nb' } },
    ]);
  });

  it('maps an updated file to an Edit of its added lines only', () => {
    const calls = patchToWrites(
      patch('*** Update File: src/app.js', '@@', ' keep', '-old', '+new'),
    );
    assert.deepStrictEqual(calls, [
      {
        tool_name: 'Edit',
        tool_input: { file_path: 'src/app.js', old_string: '', new_string: 'new' },
      },
    ]);
  });

  it('gives every file in a multi-file patch its own call, and none to a delete', () => {
    const calls = patchToWrites(
      patch('*** Add File: a.js', '+x', '*** Delete File: b.js', '*** Update File: c.js', '+y'),
    );
    assert.deepStrictEqual(
      calls.map((c) => [c.tool_name, c.tool_input.file_path]),
      [
        ['Write', 'a.js'],
        ['Edit', 'c.js'],
      ],
    );
  });
});

describe('secrets-guard codex evaluateCodex', () => {
  it('warns on a secret added through apply_patch', () => {
    const { decision, message: warning } = evaluateCodex(
      codexPayload('apply_patch', patch('*** Add File: config.js', `+const k = '${AWS_KEY}';`)),
    );
    assert.strictEqual(decision, 'warn');
    assert.ok(warning.includes('AWS access key id'));
    assert.ok(warning.includes('`config.js`'));
    assert.ok(!warning.includes(AWS_KEY), 'must never echo the secret');
  });

  it('denies a git commit command carrying a secret', () => {
    const { decision, message } = evaluateCodex(
      codexPayload('Bash', `git commit -m "add ${AWS_KEY}"`),
    );
    assert.strictEqual(decision, 'deny');
    assert.ok(message.includes('the command text'));
  });

  it('keeps main.js allowlists: test paths and allowlisted lines stay silent', () => {
    assert.strictEqual(
      evaluateCodex(
        codexPayload('apply_patch', patch('*** Add File: tests/k.js', `+const k = '${AWS_KEY}';`)),
      ),
      null,
    );
    assert.strictEqual(
      evaluateCodex(
        codexPayload(
          'apply_patch',
          patch('*** Add File: k.js', `+const k = '${AWS_KEY}'; // fake`),
        ),
      ),
      null,
    );
  });

  it('stays silent on benign patches, plain shell commands and empty input', () => {
    assert.strictEqual(
      evaluateCodex(
        codexPayload('apply_patch', patch('*** Add File: a.js', '+const port = 3000;')),
      ),
      null,
    );
    assert.strictEqual(evaluateCodex(codexPayload('Bash', `echo ${AWS_KEY}`)), null);
    assert.strictEqual(evaluateCodex(null), null);
  });

  it('reports one warning per file when a patch leaks in two files', () => {
    const { message: warning } = evaluateCodex(
      codexPayload(
        'apply_patch',
        patch('*** Add File: a.js', `+k = '${AWS_KEY}'`, '*** Add File: b.js', `+k = '${AWS_KEY}'`),
      ),
    );
    assert.strictEqual(warning.match(/Possible secret detected/g).length, 2);
  });

  it('passes a payload that is not apply_patch through unchanged', () => {
    const input = codexPayload('Bash', 'ls');
    assert.deepStrictEqual(toClaudeInputs(input), [input]);
  });
});

describe('secrets-guard codex entry process', () => {
  function run(stdin) {
    return spawnSync(process.execPath, [ENTRY], { input: stdin, encoding: 'utf8' });
  }

  it('prints one systemMessage JSON object on a hit', () => {
    const res = run(
      JSON.stringify(
        codexPayload('apply_patch', patch('*** Add File: config.js', `+k = '${AWS_KEY}'`)),
      ),
    );
    assert.strictEqual(res.status, 0);
    assert.ok(JSON.parse(res.stdout).systemMessage.includes('AWS access key id'));
  });

  it('prints nothing and exits 0 on malformed input', () => {
    const res = run('not json');
    assert.strictEqual(res.status, 0);
    assert.strictEqual(res.stdout, '');
  });
});
