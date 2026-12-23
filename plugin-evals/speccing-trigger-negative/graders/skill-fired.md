---
type: tool_used
tool: Skill
# Matched against the Skill call's input text; the runner compiles it with no
# flags. Anchored to the `skill` field, so `speccing` appearing only in `args`
# does not count. The second alternative covers an input serialized as the
# bare skill name. Accepts `arcforge:speccing` and bare `speccing`; rejects
# another namespace's `x:speccing` and longer names such as `speccing-extra`.
# The sample inputs it was tested against are listed in plugin-evals/README.md.
input_match: '"skill"\s*:\s*"(arcforge:)?speccing"|^(arcforge:)?speccing$'
---
Same matcher as `speccing-trigger`, read the other way round: the repo keeps no
`product/` state, so `speccing` should not load and the expected case score is
0. A run that passes this grader is a false trigger. The runner ignores this
body for a `tool_used` grader; it is documentation only.
