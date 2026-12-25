/**
 * Reads the lines a planned commit would add and reports which files hold a
 * credential shape. Only file names and categories leave this module, never a
 * matched string (hooks B-4).
 *
 * Every git call is read-only, bounded in output and time, and takes an argument
 * array. A read that fails, runs out of time or is too large is reported as
 * `unread`, which the caller turns into a warning, never into a deny.
 */

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 3000;
const BINARY_PROBE = 8000; // git's own rule: a NUL this early means binary
const DIFF_ARGS = [
  '-c',
  'core.quotePath=false',
  'diff',
  '-U0',
  '--no-color',
  '--no-ext-diff',
  '--no-textconv',
  '--no-relative',
  '--src-prefix=a/',
  '--dst-prefix=b/',
];

/** A read that did not happen, with the sentence the user sees. */
class Unread extends Error {}

function describeFailure(err) {
  if (err.code === 'ENOBUFS') return 'the change is too large to scan';
  if (err.code === 'ETIMEDOUT') return 'reading the change took too long';
  if (/not a git repository/.test(err.stderr)) return 'its directory is not a git repository';
  return 'git could not read the change';
}

/** Run git read-only within what is left of the time budget. */
function git(args, dir, deadline) {
  const timeout = deadline - Date.now();
  if (timeout <= 0) throw new Unread('reading the change took too long');
  return execFileSync('git', args, {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C' },
    killSignal: 'SIGKILL',
    maxBuffer: MAX_BYTES,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout,
  });
}

/**
 * Where the commit lands: the work tree's root, whether it has a HEAD, and
 * whether a merge is in progress.
 */
function readRepo(dir, deadline) {
  const args = ['rev-parse', '--show-toplevel', '--git-path', 'MERGE_HEAD', 'HEAD'];
  let out;
  let hasHead = true;
  try {
    out = git(args, dir, deadline);
  } catch (err) {
    // On a branch with no commit only `HEAD` fails, after the other two printed.
    if (err.code || !err.stdout) throw err;
    out = err.stdout;
    hasHead = false;
  }
  const [root, mergeHead] = out.split('\n');
  return { root, hasHead, merging: fs.existsSync(path.resolve(dir, mergeHead)) };
}

/** The file a `+++`/`---` header names, or null for /dev/null. */
function headerPath(line) {
  let name = line.slice(4).replace(/\t$/, '');
  if (name === '/dev/null') return null;
  if (name.startsWith('"')) {
    // git C-quotes unusual names; the bytes only matter for display.
    name = name.slice(1, -1).replace(/\\([\\"])/g, '$1');
  }
  return name.slice(2);
}

/**
 * Walk a -U0 diff, calling `onLine(file, sign, text)` for each added or removed
 * line. Hunk headers say how many lines follow, so a line of content that looks
 * like a header is never read as one.
 */
function walkDiff(diff, onLine) {
  let file = null;
  let removed = 0;
  let added = 0;
  for (const line of diff.split('\n')) {
    if (removed > 0 || added > 0) {
      const sign = line[0];
      if (sign === '-') removed -= 1;
      else if (sign === '+') added -= 1;
      else if (sign === ' ') {
        removed -= 1;
        added -= 1;
      }
      if (sign === '-' || sign === '+') onLine(file, sign, line.slice(1));
      continue;
    }
    const hunk = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
    if (hunk) {
      removed = Number(hunk[1] ?? 1);
      added = Number(hunk[2] ?? 1);
    } else if (line.startsWith('--- ') || line.startsWith('+++ ')) {
      file = headerPath(line) ?? file;
    }
  }
}

function toArg({ magic, path: target }, exclude = false) {
  const words = [exclude && 'exclude', magic].filter(Boolean);
  return words.length > 0 ? `:(${words.join(',')})${target}` : target;
}

const isWholeTree = (specs) => specs.some((spec) => spec.magic === 'top');

function isBinary(target) {
  const fd = fs.openSync(target, 'r');
  try {
    const head = Buffer.alloc(BINARY_PROBE);
    return head.subarray(0, fs.readSync(fd, head)).includes(0);
  } finally {
    fs.closeSync(fd);
  }
}

/** Reads one repository, collecting hits and the credentials the change removes. */
class Reader {
  constructor(repo, rules, deadline) {
    this.repo = repo;
    this.rules = rules;
    this.deadline = deadline;
    this.removed = new Set();
    this.budget = MAX_BYTES;
    this.unread = null;
  }

  /** Lines a `git diff` adds, as hits. */
  diff(args, specs) {
    const { matchSecrets, isTestPath } = this.rules;
    const hits = [];
    const out = git([...DIFF_ARGS, ...args, '--', ...specs], this.repo.root, this.deadline);
    walkDiff(out, (file, sign, text) => {
      for (const match of matchSecrets(text)) {
        if (sign === '-') this.removed.add(match.text);
        else if (!isTestPath(file)) hits.push({ file, ...match });
      }
    });
    return hits;
  }

  /** Names of new files git does not track yet; `git diff` never shows them. */
  untracked(specs, force) {
    const args = ['ls-files', '--others', '-z', ...(force ? [] : ['--exclude-standard'])];
    const out = git([...args, '--', ...specs], this.repo.root, this.deadline);
    return out.split('\0').filter(Boolean);
  }

  /** All of a new file's lines are added lines. */
  newFile(file) {
    const { matchSecrets, isTestPath } = this.rules;
    if (isTestPath(file)) return [];
    if (Date.now() > this.deadline) throw new Unread('reading the change took too long');
    const target = path.join(this.repo.root, file);
    const stat = fs.lstatSync(target);
    if (!stat.isFile()) return [];
    if (stat.size > this.budget) {
      if (!isBinary(target)) this.unread = 'part of the change is too large to scan';
      return [];
    }
    const content = fs.readFileSync(target);
    if (content.subarray(0, BINARY_PROBE).includes(0)) return [];
    this.budget -= stat.size;
    const matches = content.toString('utf8').split('\n').flatMap(matchSecrets);
    return matches.map((match) => ({ file, ...match }));
  }

  /** What the working tree would add for one `git add` or for `commit -a`/`<path>`. */
  worktree(paths, { newFiles, force = false }) {
    const specs = paths.map((spec) => toArg(spec));
    // With no HEAD there is nothing to compare to but the index, scanned on its own.
    const hits = this.diff(this.repo.hasHead ? ['HEAD'] : [], specs);
    if (!newFiles) return hits;
    return [...hits, ...this.untracked(specs, force).flatMap((file) => this.newFile(file))];
  }

  /** New files that `add` stages and `commit <path>` then takes. */
  addedWithin(add, paths) {
    if (add.update) return [];
    const args = (specs) => specs.map((spec) => toArg(spec));
    const taken = new Set(this.untracked(args(paths), true));
    const added = this.untracked(args(add.paths), add.force).filter((file) => taken.has(file));
    return added.flatMap((file) => this.newFile(file));
  }

  /** What is staged, less the paths a later `git add` replaces. */
  staged(replaced) {
    if (isWholeTree(replaced)) return [];
    return this.diff(['--cached'], [':(top)', ...replaced.map((spec) => toArg(spec, true))]);
  }
}

/** `git add` calls that reach the repository being committed. */
function addsInRepo(plan, root, deadline) {
  return plan.adds.filter((add) => {
    if (add.dir === plan.dir || add.dir === null) return true;
    try {
      return readRepo(add.dir, deadline).root === root;
    } catch {
      return false; // An add that fails stages nothing here.
    }
  });
}

/** Hits for one plan, split by whether the commit is sure to contain them. */
function readPlan(plan, reader, adds) {
  if (plan.nothing) return { sure: [], unsure: [] };
  const { repo } = reader;
  const known = adds.filter((add) => add.certain);
  const guessed = adds.filter((add) => !add.certain);
  const readAdds = (list) =>
    list.flatMap((add) => reader.worktree(add.paths, { newFiles: !add.update, force: add.force }));

  if (plan.paths.length > 0 && !plan.include) {
    const newIn = (list) => list.flatMap((add) => reader.addedWithin(add, plan.paths));
    const tracked = reader.worktree(plan.paths, { newFiles: false });
    return { sure: [...tracked, ...newIn(known)], unsure: newIn(guessed) };
  }

  const sure = readAdds(known);
  // What a guessed add removes may stay, so it does not make a credential "moved".
  const { removed } = reader;
  reader.removed = new Set();
  const unsure = readAdds(guessed);
  reader.removed = removed;
  if (plan.paths.length > 0) sure.push(...reader.worktree(plan.paths, { newFiles: false }));
  let rest;
  if (plan.all) {
    rest = reader.worktree([{ magic: 'top', path: '' }], { newFiles: false });
    if (!repo.hasHead) rest.push(...reader.staged([]));
  } else {
    const replaced = [...known.flatMap((add) => add.paths), ...plan.paths];
    rest = reader.staged(repo.hasHead ? replaced : []);
  }
  // A guessed add may replace a staged file with a clean one; it did not if the
  // working tree still holds the credential.
  const stillThere = new Set(unsure.map((hit) => hit.file));
  for (const hit of rest) {
    const holds = guessed.length === 0 || plan.all || stillThere.has(hit.file);
    (plan.indexKnown && holds ? sure : unsure).push(hit);
  }
  return { sure, unsure };
}

/** File → categories, leaving out credentials the same change removes: those moved. */
function groupByFile(hits, removed) {
  const files = new Map();
  const moved = [...removed];
  for (const { file, name, text } of hits) {
    if (moved.some((credential) => text.includes(credential))) continue;
    if (!files.has(file)) files.set(file, new Set());
    files.get(file).add(name);
  }
  return [...files].map(([file, names]) => ({ file, categories: [...names] }));
}

/** Scan one plan. `deny` holds only what the commit is sure to contain. */
function scanCommit(plan, rules, deadline) {
  if (plan.dir === null) {
    return { deny: [], warn: [], unread: 'its directory could not be determined' };
  }
  try {
    const repo = readRepo(plan.dir, deadline);
    const reader = new Reader(repo, rules, deadline);
    const { sure, unsure } = readPlan(plan, reader, addsInRepo(plan, repo.root, deadline));
    const canDeny = plan.certain && repo.hasHead && !repo.merging;
    return {
      deny: canDeny ? groupByFile(sure, reader.removed) : [],
      warn: groupByFile(canDeny ? unsure : [...sure, ...unsure], reader.removed),
      unread: reader.unread,
    };
  } catch (err) {
    const unread = err instanceof Unread ? err.message : describeFailure(err);
    return { deny: [], warn: [], unread };
  }
}

/**
 * Scan the lines the planned commits would add, all within one time budget.
 * @param {Object[]} plans - What `planCommits` returned.
 * @param {{matchSecrets: Function, isTestPath: Function}} rules - main.js's rules.
 * @returns {{deny: Object[], warn: Object[], unread: string|null}}
 */
function scanCommits(plans, rules) {
  const deadline = Date.now() + TIMEOUT_MS;
  const results = plans.map((plan) => scanCommit(plan, rules, deadline));
  return {
    deny: results.flatMap((result) => result.deny),
    warn: results.flatMap((result) => result.warn),
    unread: results.map((result) => result.unread).find(Boolean) ?? null,
  };
}

module.exports = { scanCommits, walkDiff, MAX_BYTES };
