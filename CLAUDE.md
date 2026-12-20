@AGENTS.md

## Claude Code

- The skills in the index above are also `/name` slash commands: Claude Code finds them through
  `.claude/skills`, a symlink to `.agents/skills`. Invoke a skill rather than reading its file.
- Look at screenshots with the Read tool. Ask the kickoff questions with AskUserQuestion.
- When stuck, a second opinion comes from a subagent (Agent tool).
- `.claude/settings.json` pre-approves the dev-loop commands and asks before `git push`.
