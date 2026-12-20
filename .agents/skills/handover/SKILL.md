---
name: handover
description: Write RESUME.md so the next session can pick up exactly where this one stopped - git state, what was done, what is next, open questions, standing permissions. Use at the end of a session, before a long pause, or when the user says to wrap up.
---

# Handover

`RESUME.md` (repo root) is the bridge between sessions. The next session reads it right after
`AGENTS.md`. Rewrite it whole each time; history belongs in git and `docs/llm/PLAN.md`.

## Gather

- `git status`, `git branch --show-current`, `git log --oneline -15`, and whether `main` is
  ahead of its remote (`git rev-list --count origin/main..main`, if there is a remote).
- What this session did (commits, merges, docs changed), and what is uncommitted or unmerged.
- Answers the user gave that are not yet written down anywhere, and questions still open.
- Any standing permission the user granted ("commit and merge each stage without asking",
  "don't touch X") and its scope.

## Write (under about 80 lines)

```markdown
# Resume here

Written <date>. Read AGENTS.md first, then this, then <the plan section or design doc in play>.
Delete or rewrite this file once it is out of date.

## Where things stand
- Branch, git state (clean? ahead of origin by N? unmerged branches?).
- What works now, in a few lines, with the URL that shows it.

## Next
1. Ordered, concrete next steps (each with the file or plan section it starts from).

## Waiting on the user
- Open questions (with the default being built if they don't answer).
- Things only the user can do (uploads, settings, `sbx` commands on their host).

## Standing permissions and rules in effect
- What the user has allowed or forbidden for this stretch of work, with its scope.

## Gotchas found this session
- Facts that cost time and are not yet in AGENTS.md or the docs. If one is permanent, move it
  into AGENTS.md (or a docs/llm file) instead.
```

Also update the milestone table in `docs/llm/PLAN.md` if a status changed.

## Finish

Show the file and ask whether to commit it. Some projects keep `RESUME.md` out of git; follow
the project's `.gitignore`.
