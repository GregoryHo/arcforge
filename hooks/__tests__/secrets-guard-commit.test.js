/**
 * secrets-guard commit-scan tests (Node --test runner).
 *
 * Every case runs both hosts' entry files as processes, the way a host runs them,
 * against a throwaway repository, and expects the same answer from each. The keys
 * are fake and assembled at run time, so this file never holds one.
 */

const { describe, it, before, beforeEach, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

// Keep the developer's git config (signing, hooks, aliases) out of the fixtures.
process.env.GIT_CONFIG_GLOBAL = os.devNull;
process.env.GIT_CONFIG_NOSYSTEM = '1';
for (const who of ['AUTHOR', 'COMMITTER']) {
  process.env[`GIT_${who}_NAME`] = 'T';
  process.env[`GIT_${who}_EMAIL`] = 't@t.invalid';
}

const GUARD_DIR = path.join(__dirname, '..', 'secrets-guard');
const ENTRIES = {
  claude: path.join(GUARD_DIR, 'main.js'),
  codex: path.join(GUARD_DIR, 'codex.js'),
};
const KEY = ['AKIA', 'QWERTYUIOPASDFGH'].join('');
const KEY_2 = ['AKIA', 'ZXCVBNMASDFGHJKL'].join('');
const LEAK = `const id = "${KEY}";\n`;
const CLEAN = 'const id = process.env.AWS_ID;\n';

let root;
let repo;
let count = 0;

before(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'secrets-guard-commit-')));
});
after(() => fs.rmSync(root, { recursive: true, force: true }));

function git(...args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: 'pipe' });
}

function write(file, content, dir = repo) {
  const target = path.join(dir, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

/** Run both entries on one command; assert they agree, leak nothing, and return the answer. */
function run(command, cwd = repo) {
  const answers = Object.values(ENTRIES).map((entry) => {
    const input = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Bash',
      tool_input: { command },
      cwd,
    };
    const res = spawnSync(process.execPath, [entry], {
      input: JSON.stringify(input),
      encoding: 'utf8',
    });
    assert.strictEqual(res.status, 0, res.stderr);
    for (const key of [KEY, KEY_2]) {
      assert.ok(!(res.stdout + res.stderr).includes(key), 'must never print the credential');
    }
    return res.stdout;
  });
  assert.strictEqual(answers[0], answers[1], 'both hosts must answer the same');
  if (!answers[0]) return { decision: 'silent', text: '' };
  const out = JSON.parse(answers[0]);
  if (out.systemMessage) return { decision: 'warn', text: out.systemMessage };
  assert.strictEqual(out.hookSpecificOutput.hookEventName, 'PreToolUse');
  return {
    decision: out.hookSpecificOutput.permissionDecision,
    text: out.hookSpecificOutput.permissionDecisionReason,
  };
}

function denies(command, file, cwd) {
  const { decision, text } = run(command, cwd);
  assert.strictEqual(decision, 'deny', `${command} → ${decision} ${text}`);
  if (file) assert.ok(text.includes(`\`${file}\``), `${text} should name ${file}`);
  return text;
}

function silent(command, cwd) {
  assert.deepStrictEqual(run(command, cwd), { decision: 'silent', text: '' }, command);
}

function warns(command, pattern, cwd) {
  const { decision, text } = run(command, cwd);
  assert.strictEqual(decision, 'warn', `${command} → ${decision} ${text}`);
  assert.match(text, pattern);
}

beforeEach(() => {
  count += 1;
  repo = path.join(root, `r${count}`);
  fs.mkdirSync(repo);
  git('init', '-q', '-b', 'main');
  write('app.js', 'const port = 3000;\n');
  write('old.js', `const old = "${KEY_2}";\nconst a = 1;\nconst b = 2;\n`);
  git('add', '.');
  git('commit', '-q', '-m', 'base');
});

describe('secrets-guard commit scan: what is staged', () => {
  it('denies a staged credential and says which file, what kind and what to do', () => {
    write('src/config.js', LEAK);
    git('add', '.');
    const reason = denies('git commit -m "add config"', 'src/config.js');
    assert.match(reason, /AWS access key id/);
    assert.match(reason, /environment variable/);
    assert.match(reason, /rotated/);
    assert.match(reason, /"example"/);
  });

  it('stays silent on a clean commit, and on a key left in an unstaged file', () => {
    write('app.js', CLEAN);
    git('add', 'app.js');
    write('scratch.js', LEAK);
    silent('git commit -m "clean"');
  });

  it('scans added lines only: context, deletions and renames do not fire', () => {
    write('old.js', `const old = "${KEY_2}";\nconst a = 9;\nconst b = 2;\n`);
    git('add', '.');
    silent('git commit -m "edit another line"');
    write('old.js', 'const a = 1;\nconst b = 2;\n');
    git('add', '.');
    silent('git commit -m "remove the key"');
    git('reset', '-q', '--hard');
    git('mv', 'old.js', 'renamed.js');
    silent('git commit -m rename');
  });

  it('exempts test paths and allowlisted lines', () => {
    write('tests/keys.js', LEAK);
    write('docs.js', `const id = "${KEY}"; // example\n`);
    git('add', '.');
    silent('git commit -m "fixtures"');
  });

  it('ignores binary files', () => {
    write('blob.bin', Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from(LEAK)]));
    git('add', '.');
    silent('git commit -m binary');
    git('rm', '-q', '--cached', 'blob.bin');
    silent('git add blob.bin && git commit -m binary');
  });

  it('reads content that looks like a diff header as content', () => {
    write('app.js', `++ b/tests/x.js\n${LEAK}`);
    git('add', '.');
    denies('git commit -m x', 'app.js');
  });

  it('works in a linked worktree', () => {
    const linked = path.join(root, `linked${count}`);
    git('worktree', 'add', '-q', linked, '-b', 'side');
    write('leak.js', LEAK, linked);
    denies('git add leak.js && git commit -m x', 'leak.js', linked);
    silent('git commit --allow-empty -m x');
  });
});

describe('secrets-guard commit scan: what the command itself adds', () => {
  it('denies git add of a new or changed file followed by a commit', () => {
    write('new.js', LEAK);
    denies('git add new.js && git commit -m x', 'new.js');
    denies('git add new.js; git commit -m x', 'new.js');
    denies('git add new.js\ngit commit -m x', 'new.js');
    write('app.js', LEAK);
    denies('git add app.js && git commit -m x', 'app.js');
    silent('git add old.js && git commit -m x');
  });

  it('scans every change for -A and ., tracked files only for -u', () => {
    write('sub/new.js', LEAK);
    for (const add of ['git add -A', 'git add --all', 'git add .', 'git add sub', 'git add -Av']) {
      denies(`${add} && git commit -m x`, 'sub/new.js');
    }
    silent('git add -u && git commit -m x');
    denies('git add -A && git commit -m x', 'sub/new.js', path.join(repo, 'sub'));
  });

  it('honours .gitignore, and git add -f over it', () => {
    write('.gitignore', '.env\n');
    write('.env', LEAK);
    silent('git add -A && git commit -m x');
    denies('git add -f .env && git commit -m x', '.env');
  });

  it('expands an unquoted glob the way the shell does', () => {
    write('.hidden.js', LEAK);
    silent('git add *.js && git commit -m x');
    write('sub/deep.js', LEAK);
    silent('git add *.js && git commit -m x');
    denies('git add * && git commit -m x', 'sub/deep.js');
    write('top.js', LEAK);
    denies('git add *.js && git commit -m x', 'top.js');
  });

  it('scans the working tree for commit -a, -am and commit <path>', () => {
    write('app.js', LEAK);
    for (const args of ['-am x', '-a -m x', '--all -m x', '-m x app.js', '-m x -- app.js']) {
      denies(`git commit ${args}`, 'app.js');
    }
    silent('git commit -m x old.js');
    silent('git commit -m "app.js -a"');
  });

  it('commit <path> ignores what else is staged; -i does not', () => {
    write('leak.js', LEAK);
    git('add', '.');
    write('app.js', CLEAN);
    silent('git commit -m x app.js');
    denies('git commit -m x -i app.js', 'leak.js');
  });

  it('lets a fix through: the working tree replaces what was staged', () => {
    write('app.js', LEAK);
    git('add', '.');
    write('app.js', CLEAN);
    denies('git commit -m x', 'app.js');
    for (const fix of ['git add app.js && git commit -m x', 'git add -A && git commit -m x']) {
      silent(fix);
    }
    silent('git commit -am x');
  });

  it('does not take a moved file for a new credential', () => {
    fs.renameSync(path.join(repo, 'old.js'), path.join(repo, 'moved.js'));
    silent('git add -A && git commit -m move');
  });

  it('finds a new credential on a line that already held one', () => {
    write('old.js', `const old = ["${KEY_2}", "${KEY}"];\nconst a = 1;\nconst b = 2;\n`);
    denies('git commit -am x', 'old.js');
    write('old.js', `const renamed = ["${KEY_2}"];\nconst a = 1;\nconst b = 2;\n`);
    silent('git commit -am x');
  });

  it('is not sure of an add that a later command may undo', () => {
    write('leak.js', LEAK);
    warns('git add leak.js && git reset -q -- leak.js && git commit -m x', /leak\.js/);
    denies('git reset -q && git add leak.js && git commit -m x', 'leak.js');
  });

  it('does not count a removal that may not be staged as a move', () => {
    write('leak.js', `const id = "${KEY_2}";\n`);
    git('add', '.');
    write('old.js', 'const a = 1;\nconst b = 2;\n');
    warns('git add -p old.js && git commit -m x', /leak\.js/);
  });

  it('is not sure of an add in a repository it cannot name', () => {
    write('leak.js', LEAK);
    warns('git -C "$OTHER" add -A && git commit --allow-empty -m x', /leak\.js/);
    warns('GIT_INDEX_FILE=other git add -A && git commit --allow-empty -m x', /leak\.js/);
    denies('GIT_EDITOR=true git add -A && git commit -m x', 'leak.js');
  });

  it('knows the forms that stage or commit nothing', () => {
    write('leak.js', LEAK);
    git('add', '.');
    silent('git commit --amend --only -m rename');
    silent('git commit --dry-run -m x');
    write('leak.js', CLEAN);
    denies('git add --refresh leak.js && git commit -m x', 'leak.js');
    write('leak.js', LEAK);
    denies('git commit --amend -m rename', 'leak.js');
  });

  it('commit <path> takes only the new files an earlier add names', () => {
    write('src/app.js', CLEAN);
    write('src/leak.js', LEAK);
    silent('git add src/app.js && git commit -m x -- src');
    denies('git add src && git commit -m x -- src', 'src/leak.js');
    silent('git add src/leak.js && git commit -m x -- app.js');
  });

  it('denies a credential in the commit message', () => {
    const reason = denies(`git commit --allow-empty -m "use ${KEY}"`);
    assert.match(reason, /the command text/);
  });
});

describe('secrets-guard commit scan: which repository', () => {
  it('follows git -C, cd and subshells', () => {
    write('leak.js', LEAK);
    git('add', '.');
    const name = path.basename(repo);
    denies(`git -C ${repo} commit -m x`, 'leak.js', root);
    denies(`git -C "${name}" commit -m x`, 'leak.js', root);
    denies(`cd ${name} && git commit -m x`, 'leak.js', root);
    denies(`(cd ${name} && git commit -m x)`, 'leak.js', root);
    denies(`bash -lc "cd ${name} && git commit -m x"`, 'leak.js', root);
  });

  it('scans the repository committed to, not the one the session is in', () => {
    write('leak.js', LEAK);
    git('add', '.');
    const other = path.join(root, `other${count}`);
    execFileSync('git', ['clone', '-q', repo, other]);
    silent(`cd ${other} && git commit --allow-empty -m x`);
    silent(`git -C ${repo} add -A && git -C ${other} commit --allow-empty -m x`);
  });

  it('never denies when the directory or the paths cannot be resolved', () => {
    write('leak.js', LEAK);
    warns('cd "$DIR" && git commit -m x', /directory could not be determined/);
    warns('git add $FILES && git commit -m x', /leak\.js/);
    git('add', '.');
    denies('git add $FILES && git commit -m x', 'leak.js');
    write('leak.js', CLEAN);
    warns('git add $FILES && git commit -m x', /leak\.js/);
    warns('git reset -q && git commit -m x', /leak\.js/);
  });

  it('reads through the heredoc message form agents use', () => {
    write('leak.js', LEAK);
    const message = "$(cat <<'EOF'\nfeat: don't; add (things\n\ngit add nothing\nEOF\n)";
    denies(`git add leak.js && git commit -m "${message}"`, 'leak.js');
    git('add', 'app.js');
    silent(`git commit -m "${message}"`);
  });

  it('does not take a mention of git commit for a commit', () => {
    silent('grep -rn "git commit" .', root);
    write('leak.js', LEAK);
    silent('grep -rn "git commit" .');
    git('add', '.');
    warns('some-launcher git commit -m x', /leak\.js/);
  });
});

describe('secrets-guard commit scan: fails open', () => {
  it('allows with a notice outside a repository', () => {
    warns('git commit -m x', /not a git repository/, root);
    warns('cd nowhere && git commit -m x', /could not read/, root);
  });

  it('allows with a notice when the command is nested too deeply to read', () => {
    warns(`git commit -m "${'$(('.repeat(20000)}"`, /could not be determined/);
  });

  it('allows with a notice when the change is too large', () => {
    const line = 'const filler = 1;\n';
    write('huge.js', line.repeat(Math.ceil((9 * 1024 * 1024) / line.length)) + LEAK);
    warns('git add huge.js && git commit -m x', /too large/);
    git('add', '.');
    warns('git commit -m x', /too large/);
  });

  it('allows with a notice when git does not answer in time or is missing', () => {
    const bin = path.join(root, `bin${count}`);
    fs.mkdirSync(bin);
    const saved = process.env.PATH;
    try {
      process.env.PATH = bin;
      warns('git commit -m x', /could not read/);
      fs.writeFileSync(path.join(bin, 'git'), '#!/bin/sh\nexec /bin/sleep 20\n', { mode: 0o755 });
      warns('git commit -m x', /too long/);
    } finally {
      process.env.PATH = saved;
    }
  });

  it('warns, never denies, on the first commit and during a merge', () => {
    write('leak.js', LEAK);
    git('checkout', '-q', '-b', 'side');
    git('add', '.');
    git('commit', '-q', '-m', 'side');
    git('checkout', '-q', 'main');
    git('merge', '-q', '--no-ff', '--no-commit', 'side');
    warns('git commit --no-edit', /leak\.js/);

    repo = path.join(root, `fresh${count}`);
    fs.mkdirSync(repo);
    git('init', '-q');
    write('leak.js', LEAK);
    warns('git add . && git commit -m first', /leak\.js/);
    git('add', '.');
    warns('git commit -m first', /leak\.js/);
    warns('git commit -am first', /leak\.js/);
    write('leak.js', LEAK.replace(KEY, KEY_2));
    git('rm', '-q', '--cached', '-f', 'leak.js');
    write('ok.js', CLEAN);
    silent('git add ok.js && git commit -m first');
  });
});

describe('secrets-guard commit scan: what it prints', () => {
  it('cleans file names, even one that holds a credential', () => {
    write(`a\u0007\`b/${KEY}.js`, LEAK);
    git('add', '.');
    const reason = denies('git commit -m x');
    // biome-ignore lint/suspicious/noControlCharactersInRegex: the point of the test
    assert.ok(!/[\x00-\x09\x0b-\x1f\x7f]/.test(reason));
  });

  it('caps the list of files', () => {
    for (let i = 0; i < 14; i++) write(`f${i}.js`, LEAK);
    assert.match(denies('git add -A && git commit -m x'), /and 4 more/);
  });

  it('runs git read-only: the index is untouched', () => {
    write('leak.js', LEAK);
    const index = path.join(repo, '.git', 'index');
    const before = fs.readFileSync(index);
    denies('git add -A && git commit -m x', 'leak.js');
    assert.ok(before.equals(fs.readFileSync(index)));
  });
});
