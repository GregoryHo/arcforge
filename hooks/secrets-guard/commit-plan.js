/**
 * Reads a Bash command and says which commits it would make: in which directory,
 * after which `git add`, with which paths. PreToolUse runs before the command, so
 * `git add x && git commit` has nothing staged yet and the command text is the
 * only place that names `x`.
 *
 * This is a reader, not a shell: it follows quotes, heredocs, `$(…)`, subshells,
 * `cd`, `git -C` and `bash -c`, and expands nothing. Whatever it cannot resolve
 * (a variable, a brace list, a git command it does not model) is marked as not
 * certain, and what is not certain may warn but never deny (hooks B-3).
 */

const os = require('node:os');
const path = require('node:path');

const PREFIX_WORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', '}']);
const WRAPPERS = new Set(['time', 'command', 'exec', 'env', 'nohup', 'nice', 'sudo', 'timeout']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);
const WHOLE_TREE = { magic: 'top', path: '' };

// Subcommands whose effect this file does not model. The first set leaves the
// files alone but changes what is staged; the second can change the files too.
const INDEX_COMMANDS = new Set(['mv', 'read-tree', 'reset', 'rm', 'update-index']);
const TREE_COMMANDS = new Set(
  'am apply checkout cherry-pick merge pull rebase restore revert stash switch'.split(' '),
);

const COMMIT_ARG_OPTIONS = new Set([
  '--message',
  '--file',
  '--author',
  '--date',
  '--template',
  '--reuse-message',
  '--reedit-message',
  '--fixup',
  '--squash',
  '--trailer',
  '--cleanup',
]);

/** Index just past the heredoc bodies that start at `i`. */
function skipHeredocs(src, i, heredocs) {
  let pos = i;
  for (const { delimiter, stripTabs } of heredocs) {
    while (pos < src.length) {
      const newline = src.indexOf('\n', pos);
      const end = newline === -1 ? src.length : newline;
      const line = src.slice(pos, end);
      pos = end + 1;
      if ((stripTabs ? line.replace(/^\t+/, '') : line) === delimiter) break;
    }
  }
  return Math.min(pos, src.length);
}

/** Read `<<WORD` / `<<-WORD` at `i`; returns the delimiter and the next index. */
function readHeredocStart(src, i) {
  const m = /^<<(-?)[ \t]*(?:'([^'\n]*)'|"([^"\n]*)"|\\?([^\s\d;&|<>()'"][^\s;&|<>()'"]*))/.exec(
    src.slice(i, i + 300),
  );
  if (!m) return null;
  return { delimiter: m[2] ?? m[3] ?? m[4], stripTabs: m[1] === '-', end: i + m[0].length };
}

/** Index just past a `$…` or backtick expansion at `i`, or `i` when it is a literal `$`. */
function skipExpansion(src, i) {
  if (src[i] === '`') {
    let j = i + 1;
    while (j < src.length && src[j] !== '`') j += src[j] === '\\' ? 2 : 1;
    return j + 1;
  }
  const next = src[i + 1];
  if (next === '(') return lex(src, i + 2, true).end;
  if (next === '{') {
    const close = src.indexOf('}', i);
    return close === -1 ? src.length : close + 1;
  }
  const name = /^\$(?:\w+|[@*#?$!-])/.exec(src.slice(i, i + 200));
  return name ? i + name[0].length : i;
}

/** Read one quoted span at `i` into `word`; returns the next index. */
function readQuoted(src, i, word) {
  if (src[i] === "'") {
    const close = src.indexOf("'", i + 1);
    const end = close === -1 ? src.length : close;
    word.text += src.slice(i + 1, end);
    return end + 1;
  }
  let j = i + 1;
  while (j < src.length && src[j] !== '"') {
    if (src[j] === '\\' && /[$`"\\\n]/.test(src[j + 1] ?? '')) {
      if (src[j + 1] !== '\n') word.text += src[j + 1];
      j += 2;
      continue;
    }
    if (src[j] === '$' || src[j] === '`') {
      const end = skipExpansion(src, j);
      if (end > j) {
        word.dynamic = true;
        j = end;
        continue;
      }
    }
    word.text += src[j];
    j += 1;
  }
  return j + 1;
}

/** Collects words into commands, and commands and subshell marks into `items`. */
class Collector {
  constructor() {
    this.items = [];
    this.words = [];
    this.word = null;
    this.dropNext = false;
  }

  current() {
    if (!this.word) this.word = { text: '', dynamic: false, glob: false, tilde: false };
    return this.word;
  }

  endWord() {
    if (this.word && !this.dropNext) this.words.push(this.word);
    if (this.word) this.dropNext = false;
    this.word = null;
  }

  endCommand(mark) {
    this.endWord();
    this.dropNext = false;
    if (this.words.length > 0) this.items.push({ words: this.words });
    this.words = [];
    if (mark) this.items.push({ mark });
  }

  /** A redirection: `2>` drops its file descriptor, and the target is not an argument. */
  redirect() {
    if (this.word && /^\d+$/.test(this.word.text)) this.word = null;
    this.endWord();
    this.dropNext = true;
  }
}

/** Read an unquoted character at `i` that is part of a word. */
function readBare(src, i, out) {
  const c = src[i];
  const atStart = !out.word;
  const word = out.current();
  if (c === '\\') {
    word.text += src[i + 1] ?? '';
    return i + 2;
  }
  if (c === '$' || c === '`') {
    const ansi = /^\$'(?:[^'\\]|\\[\s\S])*'/.exec(src.slice(i));
    const end = ansi ? i + ansi[0].length : skipExpansion(src, i);
    if (end > i) {
      word.dynamic = true;
      return end;
    }
  }
  if (c === '~' && atStart) word.tilde = true;
  if (c === '*' || c === '?' || c === '[') word.glob = true;
  if (c === '{' && /^\{[^\s}]*(?:,|\.\.)/.test(src.slice(i, i + 300))) word.dynamic = true;
  word.text += c;
  return i + 1;
}

/** Read an operator at `i`; returns the next index, or -1 when `i` holds none. */
function readOperator(src, i, out, heredocs) {
  const c = src[i];
  if (c === '<' && src[i + 1] === '<' && src[i + 2] !== '<') {
    const start = readHeredocStart(src, i);
    if (start) {
      out.endWord();
      heredocs.push(start);
      return start.end;
    }
  }
  if ((c === '<' || c === '>') && src[i + 1] === '(') {
    out.current().dynamic = true;
    return lex(src, i + 2, true).end;
  }
  if (c === '<' || c === '>' || (c === '&' && src[i + 1] === '>')) {
    out.redirect();
    return i + /^&?[<>]+[&|]?/.exec(src.slice(i, i + 8))[0].length;
  }
  if (c === '(' || c === ')') {
    out.endCommand(c === '(' ? 'open' : 'close');
    return i + 1;
  }
  if (c === ';' || c === '|' || c === '&') {
    out.endCommand();
    return i + 1;
  }
  return -1;
}

/**
 * Split a command line into simple commands and subshell marks. A nested call
 * (inside `$(…)`) stops just past its closing parenthesis.
 * @returns {{items: Object[], end: number}}
 */
function lex(src, start = 0, nested = false) {
  const out = new Collector();
  let heredocs = [];
  let depth = 0;
  let i = start;
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') {
      out.endCommand();
      i = skipHeredocs(src, i + 1, heredocs);
      heredocs = [];
      continue;
    }
    if (nested && c === ')' && depth === 0) return { items: out.items, end: i + 1 };
    if (c === '(') depth += 1;
    if (c === ')') depth -= 1;
    if (c === ' ' || c === '\t') {
      out.endWord();
      i += 1;
    } else if (c === '\\' && src[i + 1] === '\n') {
      i += 2;
    } else if (c === '#' && !out.word) {
      const newline = src.indexOf('\n', i);
      i = newline === -1 ? src.length : newline;
    } else if (c === "'" || c === '"') {
      i = readQuoted(src, i, out.current());
    } else {
      const next = readOperator(src, i, out, heredocs);
      i = next === -1 ? readBare(src, i, out) : next;
    }
  }
  out.endCommand();
  return { items: out.items, end: src.length };
}

/** Absolute path a word names from `dir`, or null when it cannot be known. */
function resolveWord(word, dir) {
  if (word.dynamic || !word.text) return null;
  if (word.tilde) {
    if (word.text !== '~' && !word.text.startsWith('~/')) return null;
    return path.join(os.homedir(), word.text.slice(1));
  }
  if (path.isAbsolute(word.text)) return path.resolve(word.text);
  return dir === null ? null : path.resolve(dir, word.text);
}

/**
 * Pathspecs for one path argument, or null when it cannot be resolved. A glob the
 * shell would expand skips dotfiles and stays in its directory, and a directory it
 * matches is added whole, so it needs two specs.
 */
function toPathspecs(word, dir) {
  if (word.text === ':/' && !word.dynamic) return [WHOLE_TREE];
  if (word.text.startsWith(':')) return null;
  const target = resolveWord(word, dir);
  if (target === null) return null;
  if (word.glob) {
    const pattern = target.replace(/\/([*?])/g, (m, c, at) => {
      if (target[at + 2] === '*') return m;
      return c === '*' ? '/[!.]*' : '/[!.]';
    });
    return [
      { magic: 'glob', path: pattern },
      { magic: 'glob', path: `${pattern}/**` },
    ];
  }
  // A quoted glob reaches git as written, and git expands it itself.
  return [{ magic: /[*?[\\]/.test(word.text) ? '' : 'literal', path: target }];
}

/** Pathspecs for every path argument; an unresolved one widens to the whole tree. */
function collectPaths(words, dir) {
  const specs = words.map((word) => toPathspecs(word, dir));
  const certain = specs.every(Boolean);
  return { paths: certain ? specs.flat() : [WHOLE_TREE], certain };
}

/** Split arguments into option texts and path words, given the options that take a value. */
function splitArgs(args, takesValue) {
  const options = [];
  const paths = [];
  for (let i = 0; i < args.length; i++) {
    const { text, dynamic } = args[i];
    if (text === '--' && !dynamic) {
      paths.push(...args.slice(i + 1));
      break;
    }
    if (!text.startsWith('-') || text === '-') {
      paths.push(args[i]);
      continue;
    }
    options.push(text);
    if (takesValue(text)) i += 1;
  }
  return { options, paths };
}

/** Single-letter flags of `-abc`, cut at the first one whose value is attached. */
function shortFlags(options, valueFlags = '') {
  let flags = '';
  for (const option of options) {
    if (option.startsWith('--')) continue;
    for (const c of option.slice(1)) {
      if (valueFlags.includes(c)) break;
      flags += c;
    }
  }
  return flags;
}

function parseAdd(args, dir) {
  const { options, paths } = splitArgs(args, () => false);
  const flags = shortFlags(options);
  const has = (c, ...names) => flags.includes(c) || names.some((name) => options.includes(name));
  if (has('n', '--dry-run') || options.includes('--refresh')) return null;
  const update = has('u', '--update');
  const partial =
    has('p', '--patch') ||
    has('i', '--interactive') ||
    has('e', '--edit') ||
    has('N', '--intent-to-add') ||
    options.some((o) => o.startsWith('--pathspec-from-file'));
  const whole = paths.length === 0 && (update || partial || has('A', '--all'));
  const found = whole ? { paths: [WHOLE_TREE], certain: true } : collectPaths(paths, dir);
  return {
    dir,
    paths: found.paths,
    certain: found.certain && !partial,
    update,
    force: has('f', '--force'),
  };
}

function parseCommit(args, dir) {
  const { options, paths } = splitArgs(
    args,
    (option) => COMMIT_ARG_OPTIONS.has(option) || /^-[^-SumFCct]*[mFCct]$/.test(option),
  );
  const flags = shortFlags(options, 'mFCctSu');
  const has = (c, name) => flags.includes(c) || options.includes(name);
  const partial =
    has('p', '--patch') ||
    options.includes('--interactive') ||
    options.some((o) => o.startsWith('--pathspec-from-file'));
  const found = collectPaths(paths, dir);
  return {
    all: has('a', '--all'),
    include: has('i', '--include'),
    // `--amend --only` with no path rewords a commit and leaves the index out.
    nothing:
      options.includes('--dry-run') || (has('o', '--only') && paths.length === 0 && !partial),
    paths: found.paths,
    certain: found.certain && !partial,
  };
}

// Variables that point git at another repository or index; GIT_EDITOR and the like do not.
const GIT_LOCATION_RE = /^GIT_(?:DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|NAMESPACE)=/;

/** Drop assignments, keywords and wrappers in front of the command that runs. */
function stripPrefix(words) {
  let gitEnv = false;
  let i = 0;
  while (i < words.length) {
    const { text } = words[i];
    if (/^[A-Za-z_]\w*=/.test(text)) {
      if (GIT_LOCATION_RE.test(text)) gitEnv = true;
    } else if (WRAPPERS.has(text)) {
      const runs = words.findIndex(
        (w, at) => at > i && (path.basename(w.text) === 'git' || SHELLS.has(path.basename(w.text))),
      );
      if (runs === -1) return { words: [], gitEnv };
      if (words.slice(i, runs).some((w) => GIT_LOCATION_RE.test(w.text))) gitEnv = true;
      i = runs;
      break;
    } else if (!PREFIX_WORDS.has(text)) {
      break;
    }
    i += 1;
  }
  return { words: words.slice(i), gitEnv };
}

/** Split `git <global options> <subcommand> <args>`, following `-C`. */
function parseGit(words, startDir) {
  let dir = startDir;
  let certain = true;
  let i = 1;
  while (i < words.length && words[i].text.startsWith('-')) {
    const { text } = words[i];
    if (text === '-C' && words[i + 1]) dir = resolveWord(words[i + 1], dir);
    if (/^--(?:git-dir|work-tree|namespace)/.test(text)) certain = false;
    i += /^(?:-[cC]|--(?:git-dir|work-tree|namespace|config-env))$/.test(text) ? 2 : 1;
  }
  return { dir, certain, subcommand: words[i]?.text, args: words.slice(i + 1) };
}

function changeDir(state, words) {
  const target = words.slice(1).find((w) => !/^-[PL-]$/.test(w.text));
  if (words[0].text !== 'cd' || target?.text === '-' || target?.glob) state.dir = null;
  else state.dir = target ? resolveWord(target, state.dir) : os.homedir();
}

function runGit(state, words, gitEnv) {
  const git = parseGit(words, state.dir);
  if (git.subcommand === 'add' || git.subcommand === 'stage') {
    const add = parseAdd(git.args, git.dir);
    const known = git.certain && git.dir !== null && !gitEnv;
    if (add) state.adds.push({ ...add, certain: add.certain && known });
  } else if (INDEX_COMMANDS.has(git.subcommand)) {
    state.indexKnown = false;
    // It may undo an add that came before it.
    state.adds = state.adds.map((add) => ({ ...add, certain: false }));
  } else if (TREE_COMMANDS.has(git.subcommand)) {
    // `checkout -b` and `switch -c` only name a branch; they are how a commit often starts.
    const newBranch = git.args.length === 2 && /^-[bBcC]$/.test(git.args[0].text);
    if (!newBranch) state.filesKnown = false;
  } else if (git.subcommand === 'commit') {
    const commit = parseCommit(git.args, git.dir);
    state.plans.push({
      ...commit,
      dir: git.dir,
      certain: commit.certain && git.certain && !gitEnv && state.filesKnown,
      indexKnown: state.indexKnown,
      adds: [...state.adds],
    });
  }
}

function walk(command, state, depth) {
  const saved = [];
  for (const item of lex(command).items) {
    if (item.mark === 'open') saved.push(state.dir);
    if (item.mark === 'close' && saved.length > 0) state.dir = saved.pop();
    if (item.mark) continue;
    const { words, gitEnv } = stripPrefix(item.words);
    if (words.length === 0) continue;
    const name = path.basename(words[0].text);
    if (name === 'git') runGit(state, words, gitEnv);
    else if (name === 'cd' || name === 'pushd' || name === 'popd') changeDir(state, words);
    else if (SHELLS.has(name) && depth < 3) {
      const flag = words.findIndex((w) => /^-[a-z]*c$/.test(w.text));
      const script = flag === -1 ? undefined : words[flag + 1];
      if (script && !script.dynamic) {
        const { dir } = state;
        walk(script.text, state, depth + 1);
        state.dir = dir;
      }
    }
  }
}

/**
 * The commits a Bash command would make, in order.
 * @param {string} command
 * @param {string} cwd - Directory the command starts in.
 * @returns {{dir: string|null, certain: boolean, indexKnown: boolean, all: boolean,
 *   include: boolean, nothing: boolean, paths: {magic: string, path: string}[], adds: Object[]}[]}
 */
function planCommits(command, cwd) {
  const state = { dir: cwd, adds: [], indexKnown: true, filesKnown: true, plans: [] };
  walk(command, state, 0);
  return state.plans;
}

module.exports = { planCommits, WHOLE_TREE };
