// Remaining sections: Wiki, Evaluating, Session+Learning, Platforms, Skills grid, Day-in-life, Before/after, Install, Footer

// ─── Before / After ───
function BeforeAfter({theme:t}) {
  return (
    <PageSection theme={t} id="before-after">
      <SectionHeader
        n="03"
        kicker="WHY IT MATTERS"
        title={<>The <em style={{color:t.brass,fontStyle:'italic'}}>before</em>, and the <em style={{color:t.ember,fontStyle:'italic'}}>after</em>.</>}
        sub="What changes when discipline shows up by default — without forcing a workflow on every prompt."
        theme={t}
      />
      <div data-af-reveal className="af-grid-2col" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:40}}>
        <div style={{background:t.card,border:`1px dashed ${t.line}`,padding:'36px 40px',position:'relative'}}>
          <div style={{position:'absolute',top:-12,left:28,background:t.bg,padding:'2px 12px',fontSize:10,letterSpacing:3,color:t.dim,fontFamily:'"JetBrains Mono",monospace'}}>BEFORE</div>
          <h3 style={{fontFamily:'"Fraunces",serif',fontStyle:'italic',fontWeight:400,fontSize:32,margin:'0 0 24px 0',color:t.ink}}>undisciplined</h3>
          {[
            'Skips design. Jumps to code.',
            'Forgets the test-first discipline mid-session.',
            'Context evaporates between sessions.',
            'Parallel work stomps on itself in one branch.',
            'No record of what was tried, what failed, why.',
          ].map(x=>(
            <div key={x} style={{display:'flex',gap:10,alignItems:'flex-start',marginBottom:12,color:t.mute,fontSize:14,lineHeight:1.5}}>
              <span style={{color:t.dim,marginTop:2}}>✕</span><span>{x}</span>
            </div>
          ))}
        </div>
        <div style={{background:t.card,border:`1.5px solid ${t.ember}`,padding:'36px 40px',position:'relative'}}>
          <div style={{position:'absolute',top:-12,left:28,background:t.bg,padding:'2px 12px',fontSize:10,letterSpacing:3,color:t.ember,fontFamily:'"JetBrains Mono",monospace'}}>AFTER</div>
          <h3 style={{fontFamily:'"Fraunces",serif',fontStyle:'italic',fontWeight:400,fontSize:32,margin:'0 0 24px 0',color:t.ink}}>disciplined</h3>
          {[
            ['Designs before building.','brainstorming stops the jump from vague request to code.'],
            ['Tests before shipping.','tdd holds RED → GREEN → REFACTOR on every task.'],
            ['Remembers across sessions.','sessions writes the handover and reads it back.'],
            ['Parallelizes without chaos.','dispatching gives each writer its own worktree.'],
            ['Learns from its runs.','learning turns session diaries into patterns you approve.'],
          ].map(([h,d])=>(
            <div key={h} style={{display:'flex',gap:10,alignItems:'flex-start',marginBottom:14,fontSize:14,lineHeight:1.5}}>
              <span style={{color:t.ember,marginTop:2}}>◆</span>
              <div><span style={{color:t.ink,fontWeight:500}}>{h}</span> <span style={{color:t.mute}}>{d}</span></div>
            </div>
          ))}
        </div>
      </div>
    </PageSection>
  );
}

// ─── Day in the life ───
function DayInLife({theme:t}) {
  const steps = [
    ['09:02', 'session start', 'SessionStart hooks fire. session-tracker opens the session record. No handover is injected — sessions resumes from the file when you ask.', t.brass],
    ['09:04', '"add OAuth login"', 'Vague intent, several plausible designs. brainstorming picks it up before a single line is written.', t.ember],
    ['09:12', 'design settled', 'One approach chosen, its tradeoffs written down. executing turns it into a checkbox task list.', t.brass],
    ['09:24', 'split the work', 'Two independent tracks. dispatching gives each writer its own worktree so neither can stomp the other.', t.brass],
    ['09:38', 'implement (TDD)', 'tdd holds the line per task: failing test first, then the code that passes it, then the cleanup.', t.ember],
    ['11:20', 'compact suggested', 'compact-suggester fires once the session gets long. /compact runs; pre-compact checkpoints state first.', t.dim],
    ['14:05', 'a test fails', 'Not a guess-and-patch. debugging reads the failure to root cause before anything is changed.', t.ember],
    ['17:40', 'wrap up', 'sessions writes the handover for tomorrow. learning captures the diary — opt-in, and only if you enabled it.', t.brass],
    ['17:45', 'finish + merge', 'code-review on the diff, then finishing makes the merge decision and collapses the worktrees.', t.ember],
  ];
  return (
    <PageSection theme={t} id="day">
      <SectionHeader
        n="05"
        kicker="OPTIONAL WORKFLOW · COMPOSED SESSION"
        title={<>One prompt, <em style={{color:t.brass,fontStyle:'italic'}}>a whole shift.</em></>}
        sub="A typical session: intent comes in, the smallest useful skill picks it up, larger workflows compose only when the work earns them."
        theme={t}
      />
      <div data-af-reveal style={{background:t.card,border:`1px solid ${t.line}`,position:'relative',paddingTop:48}}>
        <div style={{position:'absolute',top:16,left:16,fontFamily:'"JetBrains Mono",monospace',fontSize:10,letterSpacing:2,color:t.dim}}>LOG · session_20260502.jsonl</div>
        {steps.map((s,i)=>(
          <div key={i} className="af-day-row" style={{
            display:'grid',gridTemplateColumns:'80px 1fr',alignItems:'stretch',
            borderBottom: i<steps.length-1 ? `1px dashed ${t.line}` : 'none',
          }}>
            <div style={{
              padding:'20px 14px',fontFamily:'"JetBrains Mono",monospace',fontSize:11,color:t.dim,
              borderRight:`1px dashed ${t.line}`,textAlign:'right',
            }}>{s[0]}</div>
            <div style={{padding:'20px 36px',position:'relative'}}>
              <span style={{position:'absolute',left:-6,top:24,width:11,height:11,borderRadius:6,background:t.bg,border:`2px solid ${s[3]}`}}/>
              <div style={{fontFamily:'"Fraunces",serif',fontStyle:'italic',fontSize:20,color:t.ink,marginBottom:4}}>{s[1]}</div>
              <div style={{color:t.mute,fontSize:13,lineHeight:1.55,maxWidth:720}}>{s[2]}</div>
            </div>
          </div>
        ))}
        <div style={{height:32}}/>
      </div>
    </PageSection>
  );
}

// ─── Wiki ───
function Wiki({theme:t}) {
  return (
    <PageSection theme={t} id="wiki">
      <SectionHeader
        n="06"
        kicker="OPTIONAL WORKFLOW · KNOWLEDGE BASE"
        title={<>A knowledge base <em style={{color:t.brass,fontStyle:'italic'}}>the agent writes</em> and reads.</>}
        sub={<>Inspired by Karpathy's LLM-wiki pattern. Arcforge maintains a unified Obsidian vault that agents can ingest, query, and audit — with diagrams as first-class nodes.</>}
        theme={t}
      />
      <div data-af-reveal className="af-grid-2col" style={{display:'grid',gridTemplateColumns:'1fr 1.2fr',gap:56,alignItems:'start'}}>
        <div>
          <SkillRow name="maintaining-obsidian" desc="Unified Obsidian vault lifecycle: ingest, query, audit, bootstrap. Builds a searchable wiki from session artifacts." color={t.brass} t={t}/>
          <SkillRow name="diagramming-obsidian" desc="First-class Excalidraw diagrams inside the vault. Agents draw as they think." color={t.ember} t={t}/>
          <div style={{marginTop:36,padding:'20px 24px',background:t.card,border:`1px dashed ${t.line}`,borderRadius:3}}>
            <div style={{fontSize:10,letterSpacing:3,color:t.dim,fontFamily:'"JetBrains Mono",monospace',marginBottom:8}}>WHY THIS MATTERS</div>
            <p style={{color:t.mute,fontSize:14,lineHeight:1.6,margin:0}}>
              Every session adds to a vault the next session can read. Agents build institutional memory instead of starting from zero.
            </p>
          </div>
        </div>

        {/* vault diagram */}
        <div style={{background:t.card,border:`1px solid ${t.line}`,borderRadius:3,padding:32,position:'relative'}}>
          <CornerMark pos={{top:8,left:8}} color={t.brass}/>
          <CornerMark pos={{top:8,right:8}} flip color={t.brass}/>
          <svg viewBox="0 0 540 420" style={{width:'100%',height:'auto'}}>
            <SketchDefs id="sk-wiki" scale={1} seed={9}/>
            {/* central vault */}
            <g transform="translate(270,210)" filter="url(#sk-wiki)">
              <rect x="-80" y="-36" width="160" height="72" fill={t.bg} stroke={t.ember} strokeWidth="1.6" rx="3"/>
            </g>
            <text x="270" y="206" textAnchor="middle" fill={t.ink} fontSize="14" fontFamily="Fraunces,serif" fontStyle="italic">obsidian vault</text>
            <text x="270" y="224" textAnchor="middle" fill={t.dim} fontSize="10" fontFamily="JetBrains Mono,monospace" letterSpacing="2">KNOWLEDGE · DIAGRAMS</text>

            {/* orbit nodes */}
            {[
              {a:-135,n:'notes',s:'ingested knowledge'},
              {a:-45,n:'diaries',s:'per-session'},
              {a:45,n:'instincts',s:'learned patterns'},
              {a:135,n:'diagrams',s:'.excalidraw'},
            ].map((o)=>{
              const rad = o.a*Math.PI/180;
              const x = 270+Math.cos(rad)*160, y = 210+Math.sin(rad)*110;
              return (
                <g key={o.n}>
                  <g filter="url(#sk-wiki)">
                    <path d={`M${270+Math.cos(rad)*80} ${210+Math.sin(rad)*45} L${x} ${y}`}
                      stroke={t.brass} strokeWidth="1.2" strokeDasharray="3 3" fill="none"/>
                  </g>
                  <g filter="url(#sk-wiki)">
                    <rect x={x-46} y={y-16} width="92" height="32" fill={t.bg} stroke={t.brass} strokeWidth="1.2" rx="3"/>
                  </g>
                  <text x={x} y={y-2} textAnchor="middle" fill={t.ink} fontSize="11" fontFamily="JetBrains Mono,monospace" fontWeight="600">{o.n}</text>
                  <text x={x} y={y+11} textAnchor="middle" fill={t.dim} fontSize="9" fontFamily="Fraunces,serif" fontStyle="italic">{o.s}</text>
                </g>
              );
            })}

            {/* agent reading arrow — routes to central vault, clear of specs node */}
            <g filter="url(#sk-wiki)">
              <path d="M60 60 Q 150 40 250 110 T 270 172" stroke={t.ember} strokeWidth="1.4" fill="none"/>
              <polygon points="266,168 274,170 270,178" fill={t.ember}/>
            </g>
            <g fontFamily="'Caveat',cursive" fontSize="15" fill={t.ember}>
              <text x="44" y="36">agent reads,</text>
              <text x="44" y="54">agent writes</text>
            </g>
          </svg>
        </div>
      </div>
    </PageSection>
  );
}

// ─── Evaluating ───
function Evaluating({theme:t}) {
  return (
    <PageSection theme={t} id="eval">
      <SectionHeader
        n="08"
        kicker="HARNESS + EVAL"
        title={<>Trust comes from <em style={{color:t.brass,fontStyle:'italic'}}>behavior</em>, not promises.</>}
        sub={<>Every skill is graded by what an agent <em style={{color:t.ink,fontStyle:'italic'}}>actually did</em> — parsed from transcript action logs, not vibes. Activation, non-activation, and harness isolation are all measured, so the simple surface stays simple and the strict gates stay strict.</>}
        theme={t}
      />
      <div data-af-reveal className="af-grid-3col" style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:24}}>
        <EvalCard n="A/B" title="Workflow trials" desc="Run the same scenario with and without a skill active. Compare action logs, turns used, outcome." t={t} color={t.ember}/>
        <EvalCard n="BA" title="Behavioral assertions" desc={<>Grade what the agent <em style={{fontStyle:'italic',color:t.ink}}>did</em> — not what it said — via parsed transcript events.</>} t={t} color={t.brass}/>
        <EvalCard n="MIX" title="Mixed grading" desc="Code-graded assertions where possible. Model-graded for qualitative aspects. Best of both." t={t} color={t.ember}/>
      </div>
      <div data-af-reveal style={{marginTop:48,background:t.card,border:`1px solid ${t.line}`,padding:'24px 28px',fontFamily:'"JetBrains Mono",monospace',fontSize:12,color:t.mute,overflowX:'auto'}}>
        <div style={{fontSize:10,letterSpacing:3,color:t.dim,marginBottom:14}}>$ arcforge eval run eval-tdd-test-first-gate --k 3</div>
        <div>{'→ trial 001  '}<span style={{color:t.brass}}>PASS</span>{' ·  12 turns · behavioral: 4/4'}</div>
        <div>{'→ trial 002  '}<span style={{color:t.brass}}>PASS</span>{' ·   9 turns · behavioral: 4/4'}</div>
        <div>{'→ trial 003  '}<span style={{color:t.ember}}>FAIL</span>{' ·  20 turns · behavioral: 2/4 — wrote the code first'}</div>
        <div style={{marginTop:10,color:t.dim}}>summary: 2/3 trials · mean turns 13.7 · baseline 0/3</div>
      </div>
    </PageSection>
  );
}
function EvalCard({n,title,desc,t,color}) {
  return (
    <div style={{border:`1px solid ${t.line}`,padding:'28px 28px',background:t.card,position:'relative'}}>
      <div style={{fontFamily:'"Fraunces",serif',fontSize:60,lineHeight:1,color,fontStyle:'italic',marginBottom:12}}>{n}</div>
      <div style={{fontFamily:'"Fraunces",serif',fontSize:20,color:t.ink,marginBottom:10,fontStyle:'italic'}}>{title}</div>
      <div style={{fontSize:13,color:t.mute,lineHeight:1.55}}>{desc}</div>
    </div>
  );
}

// ─── Session + Learning ───
function SessionLearning({theme:t}) {
  return (
    <PageSection theme={t} id="session">
      <SectionHeader
        n="07"
        kicker="OPTIONAL WORKFLOW · SESSION MEMORY"
        title={<>Pick up where you <em style={{color:t.brass,fontStyle:'italic'}}>left off.</em> Learn only when it earns it.</>}
        sub={<>Lightweight handover by default — a five-section "you are here" file, and a named archive only when you save one. Opt-in learning is <em style={{color:t.ink,fontStyle:'italic'}}>off until you turn it on</em>; once enabled, three explicit gates stand between any pattern and active behavior. The <em style={{color:t.ink,fontStyle:'italic'}}>learning dashboard</em> (<code>arcforge learn dashboard</code>) is the review and control surface where you approve, promote, or deactivate each candidate.</>}
        theme={t}
      />
      <div data-af-reveal style={{background:t.bg2,border:`1px solid ${t.line}`,padding:'56px 56px',position:'relative'}}>
        <CornerMark pos={{top:10,left:10}} color={t.brass}/>
        <CornerMark pos={{top:10,right:10}} flip color={t.brass}/>
        <CornerMark pos={{bottom:10,left:10}} flipV color={t.brass}/>
        <CornerMark pos={{bottom:10,right:10}} flip flipV color={t.brass}/>
        <svg viewBox="0 0 1100 380" style={{width:'100%',height:'auto'}}>
          <SketchDefs id="sk-sess" scale={1.1} seed={13}/>
          {/* loop */}
          <g transform="translate(550,190)">
            <g filter="url(#sk-sess)">
              <ellipse rx="420" ry="150" fill="none" stroke={t.brass} strokeWidth="1.4" strokeDasharray="4 4"/>
            </g>
          </g>
          {[
            {x:150,y:190,n:'sessions',d:'handover / resume',c:t.ember},
            {x:400,y:90,n:'observe hook',d:'tool-call watch',c:t.brass},
            {x:700,y:90,n:'diary',d:'per-session capture',c:t.brass},
            {x:950,y:190,n:'candidates',d:'queued for review',c:t.ember},
            {x:700,y:290,n:'you approve',d:'nothing auto-activates',c:t.brass},
            {x:400,y:290,n:'instincts',d:'active behavior',c:t.brass},
          ].map(o=>{
            const label = o.n;
            // 7.5px per char for JetBrains Mono 12px + 28px padding
            const w = Math.max(132, label.length * 7.5 + 28);
            const hw = w/2;
            return (
              <g key={o.n} transform={`translate(${o.x},${o.y})`}>
                <g filter="url(#sk-sess)">
                  <rect x={-hw} y="-24" width={w} height="48" fill={t.card} stroke={o.c} strokeWidth="1.4" rx="3"/>
                </g>
                <text y="-4" textAnchor="middle" fill={t.ink} fontSize="12" fontFamily="JetBrains Mono,monospace" fontWeight="600">{label}</text>
                <text y="12" textAnchor="middle" fill={t.dim} fontSize="9" fontFamily="Fraunces,serif" fontStyle="italic">{o.d}</text>
              </g>
            );
          })}
          <g fontFamily="'Caveat',cursive" fontSize="18" fill={t.ember}>
            <text x="485" y="210">handoff → resume → improve</text>
          </g>
        </svg>
      </div>
    </PageSection>
  );
}

// ─── Platforms ───
function Platforms({theme:t}) {
  const plats = [
    {name:'Claude Code',tag:'IN FULL',cmd:'/plugin install arcforge@arcforge-dev',note:'Skills, hooks, and the CLI engine all load natively from the plugin marketplace.',primary:true},
    {name:'Codex CLI',tag:'SKILLS + TWO HOOKS',cmd:['codex plugin marketplace add GregoryHo/arcforge','codex plugin add arcforge@arcforge-dev'],note:'All 16 skills load from the same tree \u2014 8 of them work in full. The other 8 shell out to the arcforge CLI, which Codex does not put on PATH: install it once with npm, as the README shows, or those steps fail with command not found. Two hooks run there once you trust them: secrets-guard, which blocks a commit that would add a credential, and speccing-pointer, which makes speccing fire in a repo with product/specs. The other hooks, the learning subsystem, the eval harness and the unattended loop stay Claude Code\u2019s. The README names all 16 before you install.'},
    {name:'Node.js',tag:'THAT IS ALL',cmd:'dependencies: {}',note:'The engine is standard library only. Nothing to audit, nothing to update, nothing to break.'},
  ];
  return (
    <PageSection theme={t} id="platforms">
      <SectionHeader
        n="09"
        kicker="PLATFORM"
        title={<>One tree, <em style={{color:t.brass,fontStyle:'italic'}}>two manifests.</em></>}
        sub="One codebase, no portability layer, no per-host copy of anything. Claude Code gets the whole toolkit; Codex CLI installs the skills and the credential-warning hook. What each host gets is stated up front, and version parity across both manifests is a CI gate, not a habit."
        theme={t}
      />
      <div data-af-reveal className="af-grid-3col" style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:24}}>
        {plats.map(p=>(
          <div key={p.name} style={{
            background:t.card,border:`${p.primary?1.5:1}px solid ${p.primary?t.ember:t.line}`,
            padding:'28px 32px',position:'relative',display:'flex',flexDirection:'column'
          }}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:14}}>
              <h3 style={{fontFamily:'"Fraunces",serif',fontSize:28,margin:0,color:t.ink,fontWeight:400,letterSpacing:-.5}}>{p.name}</h3>
              <Stamp label={p.tag} color={p.primary?t.ember:t.brass} small/>
            </div>
            <div style={{color:t.mute,fontSize:13,lineHeight:1.55,marginBottom:18}}>{p.note}</div>
            <div style={{fontFamily:'"JetBrains Mono",monospace',fontSize:12,color:p.primary?t.ember:t.dim,background:t.bg,padding:'10px 14px',border:`1px dashed ${t.line}`,marginTop:'auto'}}>{Array.isArray(p.cmd)?p.cmd.map(c=><div key={c}>{c}</div>):p.cmd}</div>
          </div>
        ))}
      </div>
    </PageSection>
  );
}

// ─── Skills Grid (every shipped skill) ───
function SkillsGrid({theme:t}) {
  const layers = [
    ['Self-contained', t.ember, 'no shared state', 'Every skill is a closed unit. It can be read, moved, or deleted without touching anything else — and it reaches the engine one way only, through the CLI.'],
    ['Description-triggered', t.brass, 'no global preamble', 'A skill fires because its description matches the situation in front of you. There is no mandatory routing rule injected into every session.'],
    ['Eval-backed', t.dim, 'measured, gaps named', 'Skills are measured against a baseline that lacks them. Where a claim has no A/B evidence yet, the coverage ledger says so.'],
  ];
  const groups = [
    ['Orientation', t.dim, [
      ['using','router · skill index'],
    ]],
    ['Doing the work', t.ember, [
      ['brainstorming','explore before the design settles'],
      ['executing','task list, then run it'],
      ['speccing','specs and decision log move with the code · successor to the v5 pipeline, files not an engine'],
      ['dispatching','parallel work, isolated writers'],
      ['looping','unattended across fresh sessions'],
      ['finishing','merge, PR, keep, or discard'],
    ]],
    ['Quality gates', t.brass, [
      ['tdd','RED → GREEN → REFACTOR'],
      ['debugging','root cause before any fix'],
      ['code-review','review the diff, answer the feedback'],
      ['evaluating','measure behavioral change'],
    ]],
    ['Memory', t.ember, [
      ['sessions','handover, resume, compact'],
      ['learning','opt-in diary → candidate → activate'],
    ]],
    ['Knowledge base', t.brass, [
      ['maintaining-obsidian','vault lifecycle'],
      ['diagramming-obsidian','Excalidraw diagrams'],
    ]],
    ['Authoring', t.dim, [
      ['writing-skills','build a skill that changes behavior'],
    ]],
  ];
  return (
    <PageSection theme={t} id="skills">
      <SectionHeader
        n="02"
        kicker="SKILLS"
        title={<>One skill per situation. <em style={{color:t.brass,fontStyle:'italic'}}>No pipeline</em> to enter through.</>}
        sub="Each one is a closed unit that fires from its own description when the situation matches, and stays quiet when it doesn't. Three of them never auto-fire at all — looping, learning, and writing-skills wait to be asked."
        theme={t}
      />
      <div data-af-reveal style={{display:'flex',flexDirection:'column',gap:36}}>
        <div className="af-grid-3col" style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:20}}>
          {layers.map(([name,color,count,desc])=>(
            <div key={name} style={{background:t.card,border:`1px solid ${color}`,padding:'24px 26px',position:'relative'}}>
              <div style={{fontFamily:'"JetBrains Mono",monospace',fontSize:10,letterSpacing:2,color,marginBottom:10,textTransform:'uppercase'}}>{count}</div>
              <h3 style={{fontFamily:'"Fraunces",serif',fontStyle:'italic',fontSize:24,color:t.ink,margin:'0 0 12px 0',fontWeight:400}}>{name}</h3>
              <p style={{fontSize:13,color:t.mute,lineHeight:1.55,margin:0}}>{desc}</p>
            </div>
          ))}
        </div>
        <div style={{fontFamily:'"JetBrains Mono",monospace',fontSize:10,letterSpacing:2,color:t.dim,textTransform:'uppercase',borderTop:`1px dashed ${t.line}`,paddingTop:18}}>The full catalog · invoke any of them as /arcforge:&lt;name&gt; · arcforge:&lt;name&gt; on Codex</div>
        {groups.map(([name,color,items])=>(
          <div key={name}>
            <div style={{display:'flex',alignItems:'baseline',gap:16,marginBottom:18,paddingBottom:10,borderBottom:`1px dashed ${t.line}`}}>
              <h3 style={{fontFamily:'"Fraunces",serif',fontStyle:'italic',fontSize:22,color:t.ink,margin:0,fontWeight:400}}>{name}</h3>
              <span style={{fontFamily:'"JetBrains Mono",monospace',fontSize:11,color}}>{items.length} skills</span>
            </div>
            <div className="af-skill-grid" style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:'14px 32px'}}>
              {items.map(([n,d])=>(
                <div key={n} style={{display:'flex',flexDirection:'column',gap:3,padding:'8px 0'}}>
                  <div style={{fontFamily:'"JetBrains Mono",monospace',fontSize:13,color,fontWeight:600}}>{n}</div>
                  <div style={{fontSize:12,color:t.mute,lineHeight:1.45,fontStyle:'italic',fontFamily:'"Fraunces",serif'}}>{d}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </PageSection>
  );
}

function SkillRow({name,desc,color,t}) {
  return (
    <div style={{display:'grid',gridTemplateColumns:'240px 1fr',gap:16,padding:'20px 0',borderBottom:`1px dashed ${t.line}`}}>
      <div style={{fontFamily:'"JetBrains Mono",monospace',fontSize:13,color,fontWeight:600}}>{name}</div>
      <div style={{fontSize:14,color:t.mute,lineHeight:1.55}}>{desc}</div>
    </div>
  );
}

// ─── Hooks ───
function Hooks({theme:t}) {
  const hooks = [
    ['SessionStart','session-tracker/inject-context','Injects activated instincts, pending notices, and a pointer to the newest session archive.'],
    ['SessionStart','session-tracker/start','Creates the session file; lazily starts the observer daemon.'],
    ['UserPromptSubmit','user-message-counter','Counts user messages toward the diary threshold.'],
    ['PreToolUse','secrets-guard','Warns on hardcoded credentials in edits and writes; blocks a git commit that would add one.'],
    ['PreToolUse','observe','Appends the pre-tool observation, async and off the blocking path.'],
    ['PostToolUse','observe','Appends the post-tool observation.'],
    ['PostToolUse','compact-suggester','Tracks the tool count and suggests /compact at the threshold.'],
    ['PreCompact','pre-compact','Resets suggester state and captures the diary before compaction.'],
    ['Stop','session-tracker/end','Finalizes the session and runs the threshold-gated diary capture.'],
  ];
  return (
    <PageSection theme={t} id="hooks">
      <SectionHeader
        n="10"
        kicker="IMPLEMENTATION DETAIL · HOOKS"
        title={<>Six components, <em style={{color:t.brass,fontStyle:'italic'}}>working quietly.</em></>}
        sub="Claude Code fires hooks at lifecycle events. Arcforge registers six components across six of them — session continuity, observation, a credential guard, and compaction handling. A few hundred tokens per session, and never a block on your work. On Codex CLI only the credential guard runs, plus a Codex-only pointer to the speccing skill, once you trust them."
        theme={t}
      />
      <div data-af-reveal style={{background:t.card,border:`1px solid ${t.line}`,padding:'0 0'}}>
        <div className="af-hooks-row" style={{display:'grid',gridTemplateColumns:'160px 240px 1fr',padding:'16px 28px',borderBottom:`1px solid ${t.line}`,fontFamily:'"JetBrains Mono",monospace',fontSize:10,letterSpacing:2,color:t.dim}}>
          <span>EVENT</span><span>HOOK</span><span>BEHAVIOR</span>
        </div>
        {hooks.map(([e,h,d],i)=>(
          <div key={i} className="af-hooks-row" style={{
            display:'grid',gridTemplateColumns:'160px 240px 1fr',padding:'14px 28px',
            borderBottom: i<hooks.length-1?`1px dashed ${t.line}`:'none',alignItems:'center',
          }}>
            <span style={{fontFamily:'"JetBrains Mono",monospace',fontSize:11,color:t.ember,letterSpacing:1.5}}>{e}</span>
            <span style={{fontFamily:'"JetBrains Mono",monospace',fontSize:12,color:t.brass,fontWeight:600}}>{h}</span>
            <span style={{color:t.mute,fontSize:13,lineHeight:1.5}}>{d}</span>
          </div>
        ))}
      </div>
    </PageSection>
  );
}

// ─── Install ───
function Install({theme:t}) {
  return (
    <PageSection theme={t} id="install">
      <SectionHeader
        n="11"
        kicker="INSTALL"
        title={<>Two commands, <em style={{color:t.brass,fontStyle:'italic'}}>then ask for the map.</em></>}
        theme={t}
      />
      <div data-af-reveal className="af-grid-2col" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:32}}>
        <div style={{background:t.card,border:`1.5px solid ${t.ember}`,padding:'36px 36px'}}>
          <div style={{fontSize:10,letterSpacing:3,color:t.ember,fontFamily:'"JetBrains Mono",monospace',marginBottom:10,fontWeight:700}}>CLAUDE CODE · THE WHOLE TOOLKIT</div>
          <h3 style={{fontFamily:'"Fraunces",serif',fontSize:26,color:t.ink,margin:'0 0 18px 0',fontStyle:'italic',fontWeight:400}}>Plugin marketplace</h3>
          <div style={{fontFamily:'"JetBrains Mono",monospace',fontSize:13,color:t.ink,lineHeight:2,background:t.bg,padding:'16px 20px',border:`1px dashed ${t.line}`}}>
            <div><span style={{color:t.dim}}>$ </span>/plugin marketplace add GregoryHo/arcforge</div>
            <div><span style={{color:t.dim}}>$ </span>/plugin install arcforge@arcforge-dev</div>
            <div><span style={{color:t.dim}}>$ </span>/arcforge:using</div>
          </div>
          <div style={{color:t.mute,fontSize:13,lineHeight:1.7,marginTop:18}}>
            Register the marketplace, install, then ask for the router: it prints a table mapping situations to skills. Every skill is invoked the same way, <span style={{color:t.brass,fontFamily:'monospace'}}>/arcforge:&lt;name&gt;</span>. Nothing to configure: skills, hooks, and the <span style={{color:t.brass,fontFamily:'monospace'}}>arcforge</span> CLI load together, and learning stays off until you enable it, per project or globally. Update with <span style={{color:t.brass,fontFamily:'monospace'}}>/plugin update arcforge</span>.
          </div>
        </div>
        <div style={{background:t.card,border:`1px solid ${t.line}`,padding:'36px 36px'}}>
          <div style={{fontSize:10,letterSpacing:3,color:t.brass,fontFamily:'"JetBrains Mono",monospace',marginBottom:10,fontWeight:700}}>CODEX CLI · SKILLS + TWO HOOKS</div>
          <h3 style={{fontFamily:'"Fraunces",serif',fontSize:26,color:t.ink,margin:'0 0 18px 0',fontStyle:'italic',fontWeight:400}}>Same repo, second manifest</h3>
          <div style={{fontFamily:'"JetBrains Mono",monospace',fontSize:13,color:t.ink,lineHeight:2,background:t.bg,padding:'16px 20px',border:`1px dashed ${t.line}`}}>
            <div><span style={{color:t.dim}}>$ </span>codex plugin marketplace add GregoryHo/arcforge</div>
            <div><span style={{color:t.dim}}>$ </span>codex plugin add arcforge@arcforge-dev</div>
          </div>
          <div style={{color:t.mute,fontSize:13,lineHeight:1.7,marginTop:18}}>
            All 16 skills load, listed as <span style={{color:t.brass,fontFamily:'monospace'}}>arcforge:&lt;name&gt;</span>. Codex has no slash commands for skills: pick one from the composer{'\u2019'}s <span style={{color:t.brass,fontFamily:'monospace'}}>$</span> mention picker. The 8 skills that call the <span style={{color:t.brass,fontFamily:'monospace'}}>arcforge</span> CLI need it installed with npm first (the README has the line). The credential-warning hook and the speccing pointer run once you trust them; the other hooks, learning, the eval harness and the loop do not run. For the whole toolkit, use Claude Code.
          </div>
        </div>
      </div>
    </PageSection>
  );
}

// ─── Footer ───
function Footer({theme:t}) {
  return (
    <footer style={{borderTop:`1px dashed ${t.line}`,padding:'48px 80px',background:t.bg,color:t.dim,fontSize:12,fontFamily:'"JetBrains Mono",monospace'}}>
      <div className="af-footer" style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',flexWrap:'wrap',gap:24}}>
        <div>
          <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
            <Logo size={20} ember={t.ember} brass={t.brass}/>
            <span style={{fontFamily:'"Fraunces",serif',fontSize:16,color:t.ink,fontWeight:500}}>arcforge</span>
          </div>
          <div style={{color:t.dim}}>MIT · v6.6.0 · By Gregory Ho</div>
        </div>
        <div className="af-footer-links" style={{display:'flex',gap:48,letterSpacing:2,textTransform:'uppercase'}}>
          <a href="https://github.com/GregoryHo/arcforge" style={{color:t.ember,textDecoration:'none'}}>GitHub ↗</a>
          <a href="https://publish.obsidian.md/greghodev/ArcForge/MOC-ArcForge" style={{color:t.mute,textDecoration:'none'}}>Wiki ↗</a>
          <a href="#hero" style={{color:t.mute,textDecoration:'none'}}>Top</a>
        </div>
      </div>
    </footer>
  );
}

Object.assign(window, { BeforeAfter, DayInLife, Wiki, Evaluating, SessionLearning, Platforms, SkillsGrid, Hooks, Install, Footer });
