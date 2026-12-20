"""Checks the agent skills and keeps the skills index in AGENTS.md in step with them.

Every skill in .agents/skills must pass the Agent Skills reference validator (skills-ref), so
any agent that reads the format can load it; .claude/skills must be the symlink that lets Claude
Code find the same files; and the index between the markers in AGENTS.md (for agents that do not
load skills themselves) must list exactly the skills there are. Run through scripts/skills.sh:

    scripts/skills.sh            check (exit 1 on any problem)
    scripts/skills.sh --write    rewrite the index from the skills, then check
"""

import re
import sys
from pathlib import Path

from skills_ref import read_properties, validate

ROOT = Path(__file__).resolve().parent.parent
SKILLS = ROOT / ".agents" / "skills"
AGENTS = ROOT / "AGENTS.md"
START, END = "<!-- skills:start -->", "<!-- skills:end -->"


def when(description: str) -> str:
    """The description's last 'Use ...' sentence, without 'Use': the index's second column."""
    uses = re.findall(r"\bUse (.+?\.)(?=\s|$)", description)
    if not uses:
        raise ValueError("the description needs a sentence starting with 'Use' that says when to use the skill")
    return uses[-1].rstrip(".")


def index(dirs: list[Path]) -> str:
    rows = [f"| `{read_properties(d).name}` | {when(read_properties(d).description)} |" for d in dirs]
    return "\n".join([START, "| Skill | Use it |", "|---|---|", *rows, END])


def main() -> int:
    problems = []
    dirs = sorted(d for d in SKILLS.iterdir() if (d / "SKILL.md").exists())
    for d in dirs:
        problems += [f"{d.name}: {e}" for e in validate(d)]
        try:
            when(read_properties(d).description)
        except ValueError as e:
            problems.append(f"{d.name}: {e}")

    link = ROOT / ".claude" / "skills"
    if not link.is_symlink() or link.resolve() != SKILLS.resolve():
        problems.append(".claude/skills must be a symlink to ../.agents/skills (Claude Code reads skills there)")

    text = AGENTS.read_text()
    if START not in text or END not in text:
        problems.append(f"AGENTS.md has no {START} ... {END} block for the skills index")
    elif not problems:
        current = text[text.index(START) : text.index(END) + len(END)]
        wanted = index(dirs)
        if "--write" in sys.argv[1:]:
            AGENTS.write_text(text.replace(current, wanted))
            print("rewrote the skills index in AGENTS.md")
        elif current != wanted:
            problems.append("the skills index in AGENTS.md is out of date: run scripts/skills.sh --write")

    for p in problems:
        print(f"FAIL  {p}")
    if not problems:
        print(f"ok    {len(dirs)} skills valid, index in step, .claude/skills linked")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
