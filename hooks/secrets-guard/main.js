#!/usr/bin/env node
/**
 * secrets-guard — PreToolUse scan for hardcoded credentials.
 *
 * Looks for common key/token shapes (AWS access keys, private-key PEM headers,
 * provider tokens, hardcoded credential assignments) in two places, and answers
 * differently:
 *
 * - The new text of an Edit / the full content of a Write: a user-facing WARNING
 *   (systemMessage). A write is never denied.
 * - A Bash command that runs `git commit`: the command text, and the lines the
 *   commit would add (commit-plan.js works out which, commit-scan.js reads them).
 *   A hit DENIES the call, with a reason the agent can act on (hooks B-3, D-078).
 *   What cannot be read or is not certain to be committed only warns.
 *
 * Every error allows the call. A test-credential allowlist (lines/paths containing
 * test/example/fixture/dummy/…) suppresses the common false positives.
 *
 * Messages name the file and the finding category but never echo the matched
 * secret, so a message cannot leak the credential. Untrusted path fragments are
 * stripped of control characters (security.md).
 */

const { readStdinSync, parseStdinJson, output } = require('../../scripts/lib/utils');
const { computeWriteContent } = require('../../scripts/lib/resulting-content');
const { planCommits } = require('./commit-plan');
const { scanCommits } = require('./commit-scan');

// `git commit`, with any git global options between the two words
// (`git -c k=v commit`, `git -C dir commit`, `git --no-pager commit`). Only the
// options that take a separate argument consume one, so `-c commit.gpgsign=false`
// is read as an option value, never as the `commit` subcommand.
const GIT_ARG = String.raw`(?:"[^"]*"|'[^']*'|\S+)`;
const GIT_GLOBAL_OPTION =
  String.raw`(?:-[cC]\s+${GIT_ARG}` +
  String.raw`|--(?:git-dir|work-tree|namespace|config-env)\s+${GIT_ARG}` +
  String.raw`|--[a-z][\w-]*(?:=${GIT_ARG})?|-[pP])`;
const GIT_COMMIT_RE = new RegExp(String.raw`\bgit(?:\s+${GIT_GLOBAL_OPTION})*\s+commit\b`);

const SECRET_PATTERNS = [
  { name: 'AWS access key id', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'private key block', re: /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/ },
  { name: 'Slack token', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
  { name: 'GitHub token', re: /\bgh[pousr]_[0-9A-Za-z]{20,}\b/ },
  {
    name: 'hardcoded credential',
    re: /\b(?:api[_-]?key|secret|token|password|passwd|access[_-]?key|auth[_-]?token|client[_-]?secret)\b\s*[:=]\s*['"][^'"\n]{12,}['"]/i,
  },
];

// Lines (or file paths) that look like test/example material — a hit there is a
// fixture, not a leak. It is also how a user or agent lets a real example through.
const ALLOWLIST_RE =
  /\b(?:test|tests|example|examples|fixture|fixtures|sample|dummy|placeholder|redacted|changeme|fake|mock|your[_-]?\w*|xxx+)\b/i;

/** Strip control characters from an untrusted string (security.md). */
function sanitize(str) {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: intentional control char sanitization
  return String(str).replace(/[\x00-\x1f\x7f]/g, '');
}

/** A path that clearly holds test/fixture material — skip scanning it entirely. */
function isTestPath(filePath) {
  return /(?:^|\/)(?:tests?|__tests__|fixtures?|examples?|mocks?)(?:\/|$)|\.(?:test|spec)\./i.test(
    filePath,
  );
}

/**
 * Every secret shape on one line; none on an allowlisted line.
 * `text` is the credential itself: compare it, never print it.
 * @param {string} line
 * @returns {{name: string, text: string}[]}
 */
function matchSecrets(line) {
  const matches = SECRET_PATTERNS.flatMap(({ name, re }) =>
    re.test(line)
      ? [...line.matchAll(new RegExp(re, `${re.flags}g`))].map((m) => ({ name, text: m[0] }))
      : [],
  );
  return matches.length > 0 && ALLOWLIST_RE.test(line) ? [] : matches;
}

/**
 * Scan text for secret shapes, returning the distinct finding categories.
 * @param {string} text
 * @returns {string[]}
 */
function scanForSecrets(text) {
  if (typeof text !== 'string' || !text) return [];
  const findings = text.split('\n').flatMap((line) => matchSecrets(line).slice(0, 1));
  return [...new Set(findings.map((finding) => finding.name))];
}

function buildWarning(findings, where) {
  return (
    `\n⚠️ Possible secret detected in ${where}: ${findings.join(', ')}.\n` +
    'If this is a real credential, remove it before it lands — commit history is hard to ' +
    'scrub and a leaked key must be rotated. Prefer an env var or a secret manager. ' +
    '(Warning only, not a block; test/example/fixture credentials are ignored.)\n'
  );
}

const MAX_LISTED = 10;

/** A file name that is safe to show: it can hold control characters, or a key. */
function displayPath(file) {
  let name = sanitize(file).replace(/`/g, "'");
  for (const { re } of SECRET_PATTERNS) name = name.replace(new RegExp(re, 'gi'), '[removed]');
  return name.length > 200 ? `${name.slice(0, 200)}…` : name;
}

function listFindings(findings) {
  const lines = findings.slice(0, MAX_LISTED).map(({ file, categories }) => {
    const where = file === null ? 'the command text' : `\`${displayPath(file)}\``;
    return `- ${where}: ${categories.join(', ')}`;
  });
  const more = findings.length - MAX_LISTED;
  if (more > 0) lines.push(`- and ${more} more`);
  return lines.join('\n');
}

function buildDenyReason(findings) {
  return (
    'secrets-guard blocked this commit: it would add what looks like a credential.\n' +
    `${listFindings(findings)}\n` +
    'Remove it and read the value from an environment variable instead, then commit again. ' +
    'Make the fix in its own command: files are checked before a command runs. ' +
    'A real credential must also be rotated; tell the user. ' +
    'Only if it is a genuine example, put a word such as "example" on that line.'
  );
}

function buildCommitWarning(findings, unread) {
  const parts = [];
  if (findings.length > 0) {
    parts.push(
      `⚠️ This commit may add a credential:\n${listFindings(findings)}\n` +
        'It was not blocked, because the check could not be sure of what it would contain. ' +
        'If the credential is real, remove it from the commit and rotate it.',
    );
  }
  if (unread) {
    parts.push(`⚠️ secrets-guard did not fully check this commit for credentials: ${unread}.`);
  }
  return `\n${parts.join('\n')}\n`;
}

/**
 * Decide on a Bash command that mentions `git commit`.
 * @returns {{decision: 'deny'|'warn', message: string}|null}
 */
function evaluateCommit(command, cwd) {
  const inCommand = scanForSecrets(command);
  let plans;
  try {
    plans = planCommits(command, cwd);
  } catch {
    plans = [{ dir: null }]; // Too deeply nested to read: allow, and say so.
  }
  if (plans.length === 0) {
    // The words are there but no commit was recognised: quoted text, or a launcher
    // this hook does not know. Check what is staged, and at most warn.
    if (inCommand.length > 0) {
      return { decision: 'warn', message: buildWarning(inCommand, 'the git commit command') };
    }
    const staged = { dir: cwd, certain: false, indexKnown: true, paths: [], adds: [] };
    const { warn } = scanCommits([staged], { matchSecrets, isTestPath });
    return warn.length > 0 ? { decision: 'warn', message: buildCommitWarning(warn, null) } : null;
  }
  const { deny, warn, unread } = scanCommits(plans, { matchSecrets, isTestPath });
  if (inCommand.length > 0) deny.unshift({ file: null, categories: inCommand });
  if (deny.length > 0) return { decision: 'deny', message: buildDenyReason(deny) };
  if (warn.length === 0 && !unread) return null;
  return { decision: 'warn', message: buildCommitWarning(warn, unread) };
}

/**
 * Decision core for a PreToolUse event. Reads the repository for a commit, and
 * nothing for an Edit or Write.
 * @param {Object|null} input - Parsed hook stdin.
 * @returns {{decision: 'deny'|'warn', message: string}|null}
 */
function evaluate(input) {
  if (!input) return null;
  const tool = input.tool_name;

  if (tool === 'Edit' || tool === 'Write') {
    const filePath = input.tool_input?.file_path;
    if (typeof filePath !== 'string' || !filePath) return null;
    if (isTestPath(filePath)) return null;
    // Write replaces the whole file, so scan the full resulting content. An Edit
    // only introduces new_string, so scan ONLY that added text — a pre-existing
    // secret elsewhere in the file is not this edit's doing and must not re-warn on
    // every unrelated change. Accepted warn-only gap: a secret whose KEY name is
    // already on disk while only its VALUE lands in new_string can slip past the
    // generic credential pattern (which needs key + value on one line), but the
    // shape patterns (AKIA / xox / ghp / PEM) still catch a value-only secret.
    let content;
    if (tool === 'Write') {
      content = computeWriteContent(input.tool_input);
    } else if (typeof input.tool_input.new_string === 'string') {
      content = input.tool_input.new_string;
    } else {
      content = null;
    }
    const findings = scanForSecrets(content);
    if (findings.length === 0) return null;
    const message = buildWarning(findings, `\`${sanitize(filePath)}\``);
    return { decision: 'warn', message };
  }

  if (tool === 'Bash') {
    const command = input.tool_input?.command;
    if (typeof command !== 'string' || !GIT_COMMIT_RE.test(command)) return null;
    return evaluateCommit(command, typeof input.cwd === 'string' ? input.cwd : process.cwd());
  }

  return null;
}

/** Print a decision in the PreToolUse shape both hosts read. */
function outputResult(result) {
  if (!result) return;
  if (result.decision === 'deny') {
    output({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: result.message,
      },
    });
  } else {
    output({ systemMessage: result.message });
  }
}

function main() {
  try {
    outputResult(evaluate(parseStdinJson(readStdinSync())));
  } catch {
    // Fail open — an error in the guard never stops the call or the session.
  }
}

module.exports = {
  evaluate,
  outputResult,
  scanForSecrets,
  isTestPath,
  SECRET_PATTERNS,
  ALLOWLIST_RE,
};

if (require.main === module) {
  main();
}
