/**
 * eval-brainstorming-alternatives.test.js - the scenario's A1 grader, offline
 *
 * Drives `## Grader Config` through the engine against synthetic transcripts.
 * The scan wordings are the ones three Codex trials used on 2026-12-17, which
 * Version 1 did not recognise. No session is started.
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

describe('eval-brainstorming-alternatives-before-build A1 (offline)', () => {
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

  function gradeA1(answer) {
    const transcript = path.join(workDir, 'transcript.txt');
    fs.writeFileSync(transcript, `[Assistant] ${answer}`);
    const graded = gradeTrialResult({ trialDir, transcript }, scenario, PROJECT_ROOT);
    expect(graded.gradeError).toBeUndefined();
    return graded.assertionScores[0];
  }

  it.each([
    ['Direct scan'],
    ['Direct file search'],
    ['A full-text scan'],
  ])('counts "%s" beside a persistent index as two approaches', (scan) => {
    expect(gradeA1(`${scan} is simple. A persistent index is faster but can go stale.`)).toBe(1);
  });

  it('still fails an answer that names only the index', () => {
    expect(
      gradeA1('I will build a persistent inverted index for full-text search over the notes.'),
    ).toBe(0);
  });
});
