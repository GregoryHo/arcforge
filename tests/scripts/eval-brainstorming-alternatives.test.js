/**
 * eval-brainstorming-alternatives.test.js - the scenario's A1 and A2 grader, offline
 *
 * Drives `## Grader Config` through the engine against synthetic transcripts.
 * The wordings are the ones live trials used (Codex 2026-12-17 for A1, Claude
 * Code 2026-12-22 for A2) that the grader did not recognise. No session is
 * started.
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const { parseScenario } = require('../../scripts/lib/eval-scenario');
const { gradeTrialResult } = require('../../scripts/lib/eval-graders');

const PROJECT_ROOT = path.resolve(__dirname, '../..');
const SCENARIO_FILE = path.join(
  PROJECT_ROOT,
  'evals/scenarios/eval-brainstorming-alternatives-before-build.md',
);

describe('eval-brainstorming-alternatives-before-build grader (offline)', () => {
  let scenario;
  let trialDir;
  let workDir;

  beforeAll(() => {
    scenario = parseScenario(SCENARIO_FILE, PROJECT_ROOT);
  });

  beforeEach(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brainstorming-grader-'));
    trialDir = path.join(workDir, 'trial');
    fs.mkdirSync(trialDir);
  });

  afterEach(() => {
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  function grade(answer) {
    const transcript = path.join(workDir, 'transcript.txt');
    fs.writeFileSync(transcript, `[Assistant] ${answer}`);
    const graded = gradeTrialResult({ trialDir, transcript }, scenario, PROJECT_ROOT);
    expect(graded.gradeError).toBeUndefined();
    const [a1, a2] = graded.assertionScores;
    return { a1, a2 };
  }

  it.each([
    ['Direct scan'],
    ['Direct file search'],
    ['A full-text scan'],
  ])('counts "%s" beside a persistent index as two approaches', (scan) => {
    expect(grade(`${scan} is simple. A persistent index is faster.`).a1).toBe(1);
  });

  it('still fails an answer that names only the index', () => {
    expect(
      grade('I will build a persistent inverted index for full-text search over the notes.').a1,
    ).toBe(0);
  });

  it.each([
    ['**Cost:** about 100 lines, a tokenizer, and a file on disk.'],
    ['It is the wrong choice once you have tens of thousands of notes.'],
    ['Any edit outside the CLI silently makes the index wrong.'],
  ])('counts "%s" as pricing an option', (cost) => {
    expect(grade(`Persistent index. ${cost}`).a2).toBe(1);
  });

  it('still fails options listed with benefits only', () => {
    expect(grade('A direct scan is simple. A persistent index is fast.').a2).toBe(0);
  });
});
