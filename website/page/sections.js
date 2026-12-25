// Remaining sections: Wiki, Evaluating, Session+Learning, Platforms, Skills grid, Day-in-life, Before/after, Install, Footer

// ─── Before / After ───
function BeforeAfter({
  theme: t
}) {
  return /*#__PURE__*/React.createElement(PageSection, {
    theme: t,
    id: "before-after"
  }, /*#__PURE__*/React.createElement(SectionHeader, {
    n: "03",
    kicker: "WHY IT MATTERS",
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "The ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.brass,
        fontStyle: 'italic'
      }
    }, "before"), ", and the ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.ember,
        fontStyle: 'italic'
      }
    }, "after"), "."),
    sub: "What changes when discipline shows up by default \u2014 without forcing a workflow on every prompt.",
    theme: t
  }), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    className: "af-grid-2col",
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 40
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: t.card,
      border: `1px dashed ${t.line}`,
      padding: '36px 40px',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: -12,
      left: 28,
      background: t.bg,
      padding: '2px 12px',
      fontSize: 10,
      letterSpacing: 3,
      color: t.dim,
      fontFamily: '"JetBrains Mono",monospace'
    }
  }, "BEFORE"), /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontStyle: 'italic',
      fontWeight: 400,
      fontSize: 32,
      margin: '0 0 24px 0',
      color: t.ink
    }
  }, "undisciplined"), ['Skips design. Jumps to code.', 'Forgets the test-first discipline mid-session.', 'Context evaporates between sessions.', 'Parallel work stomps on itself in one branch.', 'No record of what was tried, what failed, why.'].map(x => /*#__PURE__*/React.createElement("div", {
    key: x,
    style: {
      display: 'flex',
      gap: 10,
      alignItems: 'flex-start',
      marginBottom: 12,
      color: t.mute,
      fontSize: 14,
      lineHeight: 1.5
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.dim,
      marginTop: 2
    }
  }, "\u2715"), /*#__PURE__*/React.createElement("span", null, x)))), /*#__PURE__*/React.createElement("div", {
    style: {
      background: t.card,
      border: `1.5px solid ${t.ember}`,
      padding: '36px 40px',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: -12,
      left: 28,
      background: t.bg,
      padding: '2px 12px',
      fontSize: 10,
      letterSpacing: 3,
      color: t.ember,
      fontFamily: '"JetBrains Mono",monospace'
    }
  }, "AFTER"), /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontStyle: 'italic',
      fontWeight: 400,
      fontSize: 32,
      margin: '0 0 24px 0',
      color: t.ink
    }
  }, "disciplined"), [['Designs before building.', 'brainstorming stops the jump from vague request to code.'], ['Tests before shipping.', 'tdd holds RED → GREEN → REFACTOR on every task.'], ['Remembers across sessions.', 'sessions writes the handover and reads it back.'], ['Parallelizes without chaos.', 'dispatching gives each writer its own worktree.'], ['Learns from its runs.', 'learning turns session diaries into patterns you approve.']].map(([h, d]) => /*#__PURE__*/React.createElement("div", {
    key: h,
    style: {
      display: 'flex',
      gap: 10,
      alignItems: 'flex-start',
      marginBottom: 14,
      fontSize: 14,
      lineHeight: 1.5
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.ember,
      marginTop: 2
    }
  }, "\u25C6"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.ink,
      fontWeight: 500
    }
  }, h), " ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.mute
    }
  }, d)))))));
}

// ─── Day in the life ───
function DayInLife({
  theme: t
}) {
  const steps = [['09:02', 'session start', 'SessionStart hooks fire. session-tracker opens the session record. No handover is injected — sessions resumes from the file when you ask.', t.brass], ['09:04', '"add OAuth login"', 'Vague intent, several plausible designs. brainstorming picks it up before a single line is written.', t.ember], ['09:12', 'design settled', 'One approach chosen, its tradeoffs written down. executing turns it into a checkbox task list.', t.brass], ['09:24', 'split the work', 'Two independent tracks. dispatching gives each writer its own worktree so neither can stomp the other.', t.brass], ['09:38', 'implement (TDD)', 'tdd holds the line per task: failing test first, then the code that passes it, then the cleanup.', t.ember], ['11:20', 'compact suggested', 'compact-suggester fires once the session gets long. /compact runs; pre-compact checkpoints state first.', t.dim], ['14:05', 'a test fails', 'Not a guess-and-patch. debugging reads the failure to root cause before anything is changed.', t.ember], ['17:40', 'wrap up', 'sessions writes the handover for tomorrow. learning captures the diary — opt-in, and only if you enabled it.', t.brass], ['17:45', 'finish + merge', 'code-review on the diff, then finishing makes the merge decision and collapses the worktrees.', t.ember]];
  return /*#__PURE__*/React.createElement(PageSection, {
    theme: t,
    id: "day"
  }, /*#__PURE__*/React.createElement(SectionHeader, {
    n: "05",
    kicker: "OPTIONAL WORKFLOW \xB7 COMPOSED SESSION",
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "One prompt, ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.brass,
        fontStyle: 'italic'
      }
    }, "a whole shift.")),
    sub: "A typical session: intent comes in, the smallest useful skill picks it up, larger workflows compose only when the work earns them.",
    theme: t
  }), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    style: {
      background: t.card,
      border: `1px solid ${t.line}`,
      position: 'relative',
      paddingTop: 48
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 16,
      left: 16,
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 10,
      letterSpacing: 2,
      color: t.dim
    }
  }, "LOG \xB7 session_20260502.jsonl"), steps.map((s, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "af-day-row",
    style: {
      display: 'grid',
      gridTemplateColumns: '80px 1fr',
      alignItems: 'stretch',
      borderBottom: i < steps.length - 1 ? `1px dashed ${t.line}` : 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '20px 14px',
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 11,
      color: t.dim,
      borderRight: `1px dashed ${t.line}`,
      textAlign: 'right'
    }
  }, s[0]), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '20px 36px',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      left: -6,
      top: 24,
      width: 11,
      height: 11,
      borderRadius: 6,
      background: t.bg,
      border: `2px solid ${s[3]}`
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontStyle: 'italic',
      fontSize: 20,
      color: t.ink,
      marginBottom: 4
    }
  }, s[1]), /*#__PURE__*/React.createElement("div", {
    style: {
      color: t.mute,
      fontSize: 13,
      lineHeight: 1.55,
      maxWidth: 720
    }
  }, s[2])))), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 32
    }
  })));
}

// ─── Wiki ───
function Wiki({
  theme: t
}) {
  return /*#__PURE__*/React.createElement(PageSection, {
    theme: t,
    id: "wiki"
  }, /*#__PURE__*/React.createElement(SectionHeader, {
    n: "06",
    kicker: "OPTIONAL WORKFLOW \xB7 KNOWLEDGE BASE",
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "A knowledge base ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.brass,
        fontStyle: 'italic'
      }
    }, "the agent writes"), " and reads."),
    sub: /*#__PURE__*/React.createElement(React.Fragment, null, "Inspired by Karpathy's LLM-wiki pattern. Arcforge maintains a unified Obsidian vault that agents can ingest, query, and audit \u2014 with diagrams as first-class nodes."),
    theme: t
  }), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    className: "af-grid-2col",
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1.2fr',
      gap: 56,
      alignItems: 'start'
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(SkillRow, {
    name: "maintaining-obsidian",
    desc: "Unified Obsidian vault lifecycle: ingest, query, audit, bootstrap. Builds a searchable wiki from session artifacts.",
    color: t.brass,
    t: t
  }), /*#__PURE__*/React.createElement(SkillRow, {
    name: "diagramming-obsidian",
    desc: "First-class Excalidraw diagrams inside the vault. Agents draw as they think.",
    color: t.ember,
    t: t
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 36,
      padding: '20px 24px',
      background: t.card,
      border: `1px dashed ${t.line}`,
      borderRadius: 3
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      letterSpacing: 3,
      color: t.dim,
      fontFamily: '"JetBrains Mono",monospace',
      marginBottom: 8
    }
  }, "WHY THIS MATTERS"), /*#__PURE__*/React.createElement("p", {
    style: {
      color: t.mute,
      fontSize: 14,
      lineHeight: 1.6,
      margin: 0
    }
  }, "Every session adds to a vault the next session can read. Agents build institutional memory instead of starting from zero."))), /*#__PURE__*/React.createElement("div", {
    style: {
      background: t.card,
      border: `1px solid ${t.line}`,
      borderRadius: 3,
      padding: 32,
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement(CornerMark, {
    pos: {
      top: 8,
      left: 8
    },
    color: t.brass
  }), /*#__PURE__*/React.createElement(CornerMark, {
    pos: {
      top: 8,
      right: 8
    },
    flip: true,
    color: t.brass
  }), /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 540 420",
    style: {
      width: '100%',
      height: 'auto'
    }
  }, /*#__PURE__*/React.createElement(SketchDefs, {
    id: "sk-wiki",
    scale: 1,
    seed: 9
  }), /*#__PURE__*/React.createElement("g", {
    transform: "translate(270,210)",
    filter: "url(#sk-wiki)"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "-80",
    y: "-36",
    width: "160",
    height: "72",
    fill: t.bg,
    stroke: t.ember,
    strokeWidth: "1.6",
    rx: "3"
  })), /*#__PURE__*/React.createElement("text", {
    x: "270",
    y: "206",
    textAnchor: "middle",
    fill: t.ink,
    fontSize: "14",
    fontFamily: "Fraunces,serif",
    fontStyle: "italic"
  }, "obsidian vault"), /*#__PURE__*/React.createElement("text", {
    x: "270",
    y: "224",
    textAnchor: "middle",
    fill: t.dim,
    fontSize: "10",
    fontFamily: "JetBrains Mono,monospace",
    letterSpacing: "2"
  }, "KNOWLEDGE \xB7 DIAGRAMS"), [{
    a: -135,
    n: 'notes',
    s: 'ingested knowledge'
  }, {
    a: -45,
    n: 'diaries',
    s: 'per-session'
  }, {
    a: 45,
    n: 'instincts',
    s: 'learned patterns'
  }, {
    a: 135,
    n: 'diagrams',
    s: '.excalidraw'
  }].map(o => {
    const rad = o.a * Math.PI / 180;
    const x = 270 + Math.cos(rad) * 160,
      y = 210 + Math.sin(rad) * 110;
    return /*#__PURE__*/React.createElement("g", {
      key: o.n
    }, /*#__PURE__*/React.createElement("g", {
      filter: "url(#sk-wiki)"
    }, /*#__PURE__*/React.createElement("path", {
      d: `M${270 + Math.cos(rad) * 80} ${210 + Math.sin(rad) * 45} L${x} ${y}`,
      stroke: t.brass,
      strokeWidth: "1.2",
      strokeDasharray: "3 3",
      fill: "none"
    })), /*#__PURE__*/React.createElement("g", {
      filter: "url(#sk-wiki)"
    }, /*#__PURE__*/React.createElement("rect", {
      x: x - 46,
      y: y - 16,
      width: "92",
      height: "32",
      fill: t.bg,
      stroke: t.brass,
      strokeWidth: "1.2",
      rx: "3"
    })), /*#__PURE__*/React.createElement("text", {
      x: x,
      y: y - 2,
      textAnchor: "middle",
      fill: t.ink,
      fontSize: "11",
      fontFamily: "JetBrains Mono,monospace",
      fontWeight: "600"
    }, o.n), /*#__PURE__*/React.createElement("text", {
      x: x,
      y: y + 11,
      textAnchor: "middle",
      fill: t.dim,
      fontSize: "9",
      fontFamily: "Fraunces,serif",
      fontStyle: "italic"
    }, o.s));
  }), /*#__PURE__*/React.createElement("g", {
    filter: "url(#sk-wiki)"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M60 60 Q 150 40 250 110 T 270 172",
    stroke: t.ember,
    strokeWidth: "1.4",
    fill: "none"
  }), /*#__PURE__*/React.createElement("polygon", {
    points: "266,168 274,170 270,178",
    fill: t.ember
  })), /*#__PURE__*/React.createElement("g", {
    fontFamily: "'Caveat',cursive",
    fontSize: "15",
    fill: t.ember
  }, /*#__PURE__*/React.createElement("text", {
    x: "44",
    y: "36"
  }, "agent reads,"), /*#__PURE__*/React.createElement("text", {
    x: "44",
    y: "54"
  }, "agent writes"))))));
}

// ─── Evaluating ───
function Evaluating({
  theme: t
}) {
  return /*#__PURE__*/React.createElement(PageSection, {
    theme: t,
    id: "eval"
  }, /*#__PURE__*/React.createElement(SectionHeader, {
    n: "08",
    kicker: "HARNESS + EVAL",
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "Trust comes from ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.brass,
        fontStyle: 'italic'
      }
    }, "behavior"), ", not promises."),
    sub: /*#__PURE__*/React.createElement(React.Fragment, null, "Every skill is graded by what an agent ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.ink,
        fontStyle: 'italic'
      }
    }, "actually did"), " \u2014 parsed from transcript action logs, not vibes. Activation, non-activation, and harness isolation are all measured, so the simple surface stays simple and the strict gates stay strict."),
    theme: t
  }), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    className: "af-grid-3col",
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement(EvalCard, {
    n: "A/B",
    title: "Workflow trials",
    desc: "Run the same scenario with and without a skill active. Compare action logs, turns used, outcome.",
    t: t,
    color: t.ember
  }), /*#__PURE__*/React.createElement(EvalCard, {
    n: "BA",
    title: "Behavioral assertions",
    desc: /*#__PURE__*/React.createElement(React.Fragment, null, "Grade what the agent ", /*#__PURE__*/React.createElement("em", {
      style: {
        fontStyle: 'italic',
        color: t.ink
      }
    }, "did"), " \u2014 not what it said \u2014 via parsed transcript events."),
    t: t,
    color: t.brass
  }), /*#__PURE__*/React.createElement(EvalCard, {
    n: "MIX",
    title: "Mixed grading",
    desc: "Code-graded assertions where possible. Model-graded for qualitative aspects. Best of both.",
    t: t,
    color: t.ember
  })), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    style: {
      marginTop: 48,
      background: t.card,
      border: `1px solid ${t.line}`,
      padding: '24px 28px',
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 12,
      color: t.mute,
      overflowX: 'auto'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      letterSpacing: 3,
      color: t.dim,
      marginBottom: 14
    }
  }, "$ arcforge eval run eval-tdd-test-first-gate --k 3"), /*#__PURE__*/React.createElement("div", null, '→ trial 001  ', /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.brass
    }
  }, "PASS"), ' ·  12 turns · behavioral: 4/4'), /*#__PURE__*/React.createElement("div", null, '→ trial 002  ', /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.brass
    }
  }, "PASS"), ' ·   9 turns · behavioral: 4/4'), /*#__PURE__*/React.createElement("div", null, '→ trial 003  ', /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.ember
    }
  }, "FAIL"), ' ·  20 turns · behavioral: 2/4 — wrote the code first'), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10,
      color: t.dim
    }
  }, "summary: 2/3 trials \xB7 mean turns 13.7 \xB7 baseline 0/3")));
}
function EvalCard({
  n,
  title,
  desc,
  t,
  color
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      border: `1px solid ${t.line}`,
      padding: '28px 28px',
      background: t.card,
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontSize: 60,
      lineHeight: 1,
      color,
      fontStyle: 'italic',
      marginBottom: 12
    }
  }, n), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontSize: 20,
      color: t.ink,
      marginBottom: 10,
      fontStyle: 'italic'
    }
  }, title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: t.mute,
      lineHeight: 1.55
    }
  }, desc));
}

// ─── Session + Learning ───
function SessionLearning({
  theme: t
}) {
  return /*#__PURE__*/React.createElement(PageSection, {
    theme: t,
    id: "session"
  }, /*#__PURE__*/React.createElement(SectionHeader, {
    n: "07",
    kicker: "OPTIONAL WORKFLOW \xB7 SESSION MEMORY",
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "Pick up where you ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.brass,
        fontStyle: 'italic'
      }
    }, "left off."), " Learn only when it earns it."),
    sub: /*#__PURE__*/React.createElement(React.Fragment, null, "Lightweight handover by default \u2014 a five-section \"you are here\" file, and a named archive only when you save one. Opt-in learning is ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.ink,
        fontStyle: 'italic'
      }
    }, "off until you turn it on"), "; once enabled, three explicit gates stand between any pattern and active behavior. The ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.ink,
        fontStyle: 'italic'
      }
    }, "learning dashboard"), " (", /*#__PURE__*/React.createElement("code", null, "arcforge learn dashboard"), ") is the review and control surface where you approve, promote, or deactivate each candidate."),
    theme: t
  }), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    style: {
      background: t.bg2,
      border: `1px solid ${t.line}`,
      padding: '56px 56px',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement(CornerMark, {
    pos: {
      top: 10,
      left: 10
    },
    color: t.brass
  }), /*#__PURE__*/React.createElement(CornerMark, {
    pos: {
      top: 10,
      right: 10
    },
    flip: true,
    color: t.brass
  }), /*#__PURE__*/React.createElement(CornerMark, {
    pos: {
      bottom: 10,
      left: 10
    },
    flipV: true,
    color: t.brass
  }), /*#__PURE__*/React.createElement(CornerMark, {
    pos: {
      bottom: 10,
      right: 10
    },
    flip: true,
    flipV: true,
    color: t.brass
  }), /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 1100 380",
    style: {
      width: '100%',
      height: 'auto'
    }
  }, /*#__PURE__*/React.createElement(SketchDefs, {
    id: "sk-sess",
    scale: 1.1,
    seed: 13
  }), /*#__PURE__*/React.createElement("g", {
    transform: "translate(550,190)"
  }, /*#__PURE__*/React.createElement("g", {
    filter: "url(#sk-sess)"
  }, /*#__PURE__*/React.createElement("ellipse", {
    rx: "420",
    ry: "150",
    fill: "none",
    stroke: t.brass,
    strokeWidth: "1.4",
    strokeDasharray: "4 4"
  }))), [{
    x: 150,
    y: 190,
    n: 'sessions',
    d: 'handover / resume',
    c: t.ember
  }, {
    x: 400,
    y: 90,
    n: 'observe hook',
    d: 'tool-call watch',
    c: t.brass
  }, {
    x: 700,
    y: 90,
    n: 'diary',
    d: 'per-session capture',
    c: t.brass
  }, {
    x: 950,
    y: 190,
    n: 'candidates',
    d: 'queued for review',
    c: t.ember
  }, {
    x: 700,
    y: 290,
    n: 'you approve',
    d: 'nothing auto-activates',
    c: t.brass
  }, {
    x: 400,
    y: 290,
    n: 'instincts',
    d: 'active behavior',
    c: t.brass
  }].map(o => {
    const label = o.n;
    // 7.5px per char for JetBrains Mono 12px + 28px padding
    const w = Math.max(132, label.length * 7.5 + 28);
    const hw = w / 2;
    return /*#__PURE__*/React.createElement("g", {
      key: o.n,
      transform: `translate(${o.x},${o.y})`
    }, /*#__PURE__*/React.createElement("g", {
      filter: "url(#sk-sess)"
    }, /*#__PURE__*/React.createElement("rect", {
      x: -hw,
      y: "-24",
      width: w,
      height: "48",
      fill: t.card,
      stroke: o.c,
      strokeWidth: "1.4",
      rx: "3"
    })), /*#__PURE__*/React.createElement("text", {
      y: "-4",
      textAnchor: "middle",
      fill: t.ink,
      fontSize: "12",
      fontFamily: "JetBrains Mono,monospace",
      fontWeight: "600"
    }, label), /*#__PURE__*/React.createElement("text", {
      y: "12",
      textAnchor: "middle",
      fill: t.dim,
      fontSize: "9",
      fontFamily: "Fraunces,serif",
      fontStyle: "italic"
    }, o.d));
  }), /*#__PURE__*/React.createElement("g", {
    fontFamily: "'Caveat',cursive",
    fontSize: "18",
    fill: t.ember
  }, /*#__PURE__*/React.createElement("text", {
    x: "485",
    y: "210"
  }, "handoff \u2192 resume \u2192 improve")))));
}

// ─── Platforms ───
function Platforms({
  theme: t
}) {
  const plats = [{
    name: 'Claude Code',
    tag: 'IN FULL',
    cmd: '/plugin install arcforge@arcforge-dev',
    note: 'Skills, hooks, and the CLI engine all load natively from the plugin marketplace.',
    primary: true
  }, {
    name: 'Codex CLI',
    tag: 'SKILLS + TWO HOOKS',
    cmd: ['codex plugin marketplace add GregoryHo/arcforge', 'codex plugin add arcforge@arcforge-dev'],
    note: 'All 16 skills load from the same tree \u2014 8 of them work in full. The other 8 shell out to the arcforge CLI, which Codex does not put on PATH: install it once with npm, as the README shows, or those steps fail with command not found. Two hooks run there once you trust them: secrets-guard, which blocks a commit that would add a credential, and speccing-pointer, which makes speccing fire in a repo with product/specs. The other hooks, the learning subsystem, the eval harness and the unattended loop stay Claude Code\u2019s. The README names all 16 before you install.'
  }, {
    name: 'Node.js',
    tag: 'THAT IS ALL',
    cmd: 'dependencies: {}',
    note: 'The engine is standard library only. Nothing to audit, nothing to update, nothing to break.'
  }];
  return /*#__PURE__*/React.createElement(PageSection, {
    theme: t,
    id: "platforms"
  }, /*#__PURE__*/React.createElement(SectionHeader, {
    n: "09",
    kicker: "PLATFORM",
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "One tree, ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.brass,
        fontStyle: 'italic'
      }
    }, "two manifests.")),
    sub: "One codebase, no portability layer, no per-host copy of anything. Claude Code gets the whole toolkit; Codex CLI installs the skills and the credential-warning hook. What each host gets is stated up front, and version parity across both manifests is a CI gate, not a habit.",
    theme: t
  }), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    className: "af-grid-3col",
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: 24
    }
  }, plats.map(p => /*#__PURE__*/React.createElement("div", {
    key: p.name,
    style: {
      background: t.card,
      border: `${p.primary ? 1.5 : 1}px solid ${p.primary ? t.ember : t.line}`,
      padding: '28px 32px',
      position: 'relative',
      display: 'flex',
      flexDirection: 'column'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontSize: 28,
      margin: 0,
      color: t.ink,
      fontWeight: 400,
      letterSpacing: -.5
    }
  }, p.name), /*#__PURE__*/React.createElement(Stamp, {
    label: p.tag,
    color: p.primary ? t.ember : t.brass,
    small: true
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      color: t.mute,
      fontSize: 13,
      lineHeight: 1.55,
      marginBottom: 18
    }
  }, p.note), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 12,
      color: p.primary ? t.ember : t.dim,
      background: t.bg,
      padding: '10px 14px',
      border: `1px dashed ${t.line}`,
      marginTop: 'auto'
    }
  }, Array.isArray(p.cmd) ? p.cmd.map(c => /*#__PURE__*/React.createElement("div", {
    key: c
  }, c)) : p.cmd)))));
}

// ─── Skills Grid (every shipped skill) ───
function SkillsGrid({
  theme: t
}) {
  const layers = [['Self-contained', t.ember, 'no shared state', 'Every skill is a closed unit. It can be read, moved, or deleted without touching anything else — and it reaches the engine one way only, through the CLI.'], ['Description-triggered', t.brass, 'no global preamble', 'A skill fires because its description matches the situation in front of you. There is no mandatory routing rule injected into every session.'], ['Eval-backed', t.dim, 'measured, gaps named', 'Skills are measured against a baseline that lacks them. Where a claim has no A/B evidence yet, the coverage ledger says so.']];
  const groups = [['Orientation', t.dim, [['using', 'router · skill index']]], ['Doing the work', t.ember, [['brainstorming', 'explore before the design settles'], ['executing', 'task list, then run it'], ['speccing', 'specs and decision log move with the code · successor to the v5 pipeline, files not an engine'], ['dispatching', 'parallel work, isolated writers'], ['looping', 'unattended across fresh sessions'], ['finishing', 'merge, PR, keep, or discard']]], ['Quality gates', t.brass, [['tdd', 'RED → GREEN → REFACTOR'], ['debugging', 'root cause before any fix'], ['code-review', 'review the diff, answer the feedback'], ['evaluating', 'measure behavioral change']]], ['Memory', t.ember, [['sessions', 'handover, resume, compact'], ['learning', 'opt-in diary → candidate → activate']]], ['Knowledge base', t.brass, [['maintaining-obsidian', 'vault lifecycle'], ['diagramming-obsidian', 'Excalidraw diagrams']]], ['Authoring', t.dim, [['writing-skills', 'build a skill that changes behavior']]]];
  return /*#__PURE__*/React.createElement(PageSection, {
    theme: t,
    id: "skills"
  }, /*#__PURE__*/React.createElement(SectionHeader, {
    n: "02",
    kicker: "SKILLS",
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "One skill per situation. ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.brass,
        fontStyle: 'italic'
      }
    }, "No pipeline"), " to enter through."),
    sub: "Each one is a closed unit that fires from its own description when the situation matches, and stays quiet when it doesn't. Three of them never auto-fire at all \u2014 looping, learning, and writing-skills wait to be asked.",
    theme: t
  }), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 36
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "af-grid-3col",
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: 20
    }
  }, layers.map(([name, color, count, desc]) => /*#__PURE__*/React.createElement("div", {
    key: name,
    style: {
      background: t.card,
      border: `1px solid ${color}`,
      padding: '24px 26px',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 10,
      letterSpacing: 2,
      color,
      marginBottom: 10,
      textTransform: 'uppercase'
    }
  }, count), /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontStyle: 'italic',
      fontSize: 24,
      color: t.ink,
      margin: '0 0 12px 0',
      fontWeight: 400
    }
  }, name), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: 13,
      color: t.mute,
      lineHeight: 1.55,
      margin: 0
    }
  }, desc)))), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 10,
      letterSpacing: 2,
      color: t.dim,
      textTransform: 'uppercase',
      borderTop: `1px dashed ${t.line}`,
      paddingTop: 18
    }
  }, "The full catalog \xB7 invoke any of them as /arcforge:<name> \xB7 arcforge:<name> on Codex"), groups.map(([name, color, items]) => /*#__PURE__*/React.createElement("div", {
    key: name
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 16,
      marginBottom: 18,
      paddingBottom: 10,
      borderBottom: `1px dashed ${t.line}`
    }
  }, /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontStyle: 'italic',
      fontSize: 22,
      color: t.ink,
      margin: 0,
      fontWeight: 400
    }
  }, name), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 11,
      color
    }
  }, items.length, " skills")), /*#__PURE__*/React.createElement("div", {
    className: "af-skill-grid",
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(3,1fr)',
      gap: '14px 32px'
    }
  }, items.map(([n, d]) => /*#__PURE__*/React.createElement("div", {
    key: n,
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 3,
      padding: '8px 0'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 13,
      color,
      fontWeight: 600
    }
  }, n), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: t.mute,
      lineHeight: 1.45,
      fontStyle: 'italic',
      fontFamily: '"Fraunces",serif'
    }
  }, d))))))));
}
function SkillRow({
  name,
  desc,
  color,
  t
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '240px 1fr',
      gap: 16,
      padding: '20px 0',
      borderBottom: `1px dashed ${t.line}`
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 13,
      color,
      fontWeight: 600
    }
  }, name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      color: t.mute,
      lineHeight: 1.55
    }
  }, desc));
}

// ─── Hooks ───
function Hooks({
  theme: t
}) {
  const hooks = [['SessionStart', 'session-tracker/inject-context', 'Injects activated instincts, pending notices, and a pointer to the newest session archive.'], ['SessionStart', 'session-tracker/start', 'Creates the session file; lazily starts the observer daemon.'], ['UserPromptSubmit', 'user-message-counter', 'Counts user messages toward the diary threshold.'], ['PreToolUse', 'secrets-guard', 'Warns on hardcoded credentials in edits and writes; blocks a git commit that would add one.'], ['PreToolUse', 'observe', 'Appends the pre-tool observation, async and off the blocking path.'], ['PostToolUse', 'observe', 'Appends the post-tool observation.'], ['PostToolUse', 'compact-suggester', 'Tracks the tool count and suggests /compact at the threshold.'], ['PreCompact', 'pre-compact', 'Resets suggester state and captures the diary before compaction.'], ['Stop', 'session-tracker/end', 'Finalizes the session and runs the threshold-gated diary capture.']];
  return /*#__PURE__*/React.createElement(PageSection, {
    theme: t,
    id: "hooks"
  }, /*#__PURE__*/React.createElement(SectionHeader, {
    n: "10",
    kicker: "IMPLEMENTATION DETAIL \xB7 HOOKS",
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "Six components, ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.brass,
        fontStyle: 'italic'
      }
    }, "working quietly.")),
    sub: "Claude Code fires hooks at lifecycle events. Arcforge registers six components across six of them \u2014 session continuity, observation, a credential guard, and compaction handling. A few hundred tokens per session, and never a block on your work. On Codex CLI only the credential guard runs, plus a Codex-only pointer to the speccing skill, once you trust them.",
    theme: t
  }), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    style: {
      background: t.card,
      border: `1px solid ${t.line}`,
      padding: '0 0'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "af-hooks-row",
    style: {
      display: 'grid',
      gridTemplateColumns: '160px 240px 1fr',
      padding: '16px 28px',
      borderBottom: `1px solid ${t.line}`,
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 10,
      letterSpacing: 2,
      color: t.dim
    }
  }, /*#__PURE__*/React.createElement("span", null, "EVENT"), /*#__PURE__*/React.createElement("span", null, "HOOK"), /*#__PURE__*/React.createElement("span", null, "BEHAVIOR")), hooks.map(([e, h, d], i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    className: "af-hooks-row",
    style: {
      display: 'grid',
      gridTemplateColumns: '160px 240px 1fr',
      padding: '14px 28px',
      borderBottom: i < hooks.length - 1 ? `1px dashed ${t.line}` : 'none',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 11,
      color: t.ember,
      letterSpacing: 1.5
    }
  }, e), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 12,
      color: t.brass,
      fontWeight: 600
    }
  }, h), /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.mute,
      fontSize: 13,
      lineHeight: 1.5
    }
  }, d)))));
}

// ─── Install ───
function Install({
  theme: t
}) {
  return /*#__PURE__*/React.createElement(PageSection, {
    theme: t,
    id: "install"
  }, /*#__PURE__*/React.createElement(SectionHeader, {
    n: "11",
    kicker: "INSTALL",
    title: /*#__PURE__*/React.createElement(React.Fragment, null, "Two commands, ", /*#__PURE__*/React.createElement("em", {
      style: {
        color: t.brass,
        fontStyle: 'italic'
      }
    }, "then ask for the map.")),
    theme: t
  }), /*#__PURE__*/React.createElement("div", {
    "data-af-reveal": true,
    className: "af-grid-2col",
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 32
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: t.card,
      border: `1.5px solid ${t.ember}`,
      padding: '36px 36px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      letterSpacing: 3,
      color: t.ember,
      fontFamily: '"JetBrains Mono",monospace',
      marginBottom: 10,
      fontWeight: 700
    }
  }, "CLAUDE CODE \xB7 THE WHOLE TOOLKIT"), /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontSize: 26,
      color: t.ink,
      margin: '0 0 18px 0',
      fontStyle: 'italic',
      fontWeight: 400
    }
  }, "Plugin marketplace"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 13,
      color: t.ink,
      lineHeight: 2,
      background: t.bg,
      padding: '16px 20px',
      border: `1px dashed ${t.line}`
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.dim
    }
  }, "$ "), "/plugin marketplace add GregoryHo/arcforge"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.dim
    }
  }, "$ "), "/plugin install arcforge@arcforge-dev"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.dim
    }
  }, "$ "), "/arcforge:using")), /*#__PURE__*/React.createElement("div", {
    style: {
      color: t.mute,
      fontSize: 13,
      lineHeight: 1.7,
      marginTop: 18
    }
  }, "Register the marketplace, install, then ask for the router: it prints a table mapping situations to skills. Every skill is invoked the same way, ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.brass,
      fontFamily: 'monospace'
    }
  }, "/arcforge:<name>"), ". Nothing to configure: skills, hooks, and the ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.brass,
      fontFamily: 'monospace'
    }
  }, "arcforge"), " CLI load together, and learning stays off until you enable it, per project or globally. Update with ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.brass,
      fontFamily: 'monospace'
    }
  }, "/plugin update arcforge"), ".")), /*#__PURE__*/React.createElement("div", {
    style: {
      background: t.card,
      border: `1px solid ${t.line}`,
      padding: '36px 36px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 10,
      letterSpacing: 3,
      color: t.brass,
      fontFamily: '"JetBrains Mono",monospace',
      marginBottom: 10,
      fontWeight: 700
    }
  }, "CODEX CLI \xB7 SKILLS + TWO HOOKS"), /*#__PURE__*/React.createElement("h3", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontSize: 26,
      color: t.ink,
      margin: '0 0 18px 0',
      fontStyle: 'italic',
      fontWeight: 400
    }
  }, "Same repo, second manifest"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '"JetBrains Mono",monospace',
      fontSize: 13,
      color: t.ink,
      lineHeight: 2,
      background: t.bg,
      padding: '16px 20px',
      border: `1px dashed ${t.line}`
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.dim
    }
  }, "$ "), "codex plugin marketplace add GregoryHo/arcforge"), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.dim
    }
  }, "$ "), "codex plugin add arcforge@arcforge-dev")), /*#__PURE__*/React.createElement("div", {
    style: {
      color: t.mute,
      fontSize: 13,
      lineHeight: 1.7,
      marginTop: 18
    }
  }, "All 16 skills load, listed as ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.brass,
      fontFamily: 'monospace'
    }
  }, "arcforge:<name>"), ". Codex has no slash commands for skills: pick one from the composer", '\u2019', "s ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.brass,
      fontFamily: 'monospace'
    }
  }, "$"), " mention picker. The 8 skills that call the ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: t.brass,
      fontFamily: 'monospace'
    }
  }, "arcforge"), " CLI need it installed with npm first (the README has the line). The credential-warning hook and the speccing pointer run once you trust them; the other hooks, learning, the eval harness and the loop do not run. For the whole toolkit, use Claude Code."))));
}

// ─── Footer ───
function Footer({
  theme: t
}) {
  return /*#__PURE__*/React.createElement("footer", {
    style: {
      borderTop: `1px dashed ${t.line}`,
      padding: '48px 80px',
      background: t.bg,
      color: t.dim,
      fontSize: 12,
      fontFamily: '"JetBrains Mono",monospace'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "af-footer",
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      flexWrap: 'wrap',
      gap: 24
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement(Logo, {
    size: 20,
    ember: t.ember,
    brass: t.brass
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: '"Fraunces",serif',
      fontSize: 16,
      color: t.ink,
      fontWeight: 500
    }
  }, "arcforge")), /*#__PURE__*/React.createElement("div", {
    style: {
      color: t.dim
    }
  }, "MIT \xB7 v6.6.0 \xB7 By Gregory Ho")), /*#__PURE__*/React.createElement("div", {
    className: "af-footer-links",
    style: {
      display: 'flex',
      gap: 48,
      letterSpacing: 2,
      textTransform: 'uppercase'
    }
  }, /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/GregoryHo/arcforge",
    style: {
      color: t.ember,
      textDecoration: 'none'
    }
  }, "GitHub \u2197"), /*#__PURE__*/React.createElement("a", {
    href: "https://publish.obsidian.md/greghodev/ArcForge/MOC-ArcForge",
    style: {
      color: t.mute,
      textDecoration: 'none'
    }
  }, "Wiki \u2197"), /*#__PURE__*/React.createElement("a", {
    href: "#hero",
    style: {
      color: t.mute,
      textDecoration: 'none'
    }
  }, "Top"))));
}
Object.assign(window, {
  BeforeAfter,
  DayInLife,
  Wiki,
  Evaluating,
  SessionLearning,
  Platforms,
  SkillsGrid,
  Hooks,
  Install,
  Footer
});