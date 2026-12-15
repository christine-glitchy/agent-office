#!/usr/bin/env python3
"""PreToolUse guard for the IDOLVERSE subagent team (decision D27).

The main session (no `agent_type` in the hook input) is never restricted here.
Subagents:
  - team members (.claude/agents/*.md) may write only the files they own, plus
    any the Lead Developer assigns in .claude/assignments.local.json:
        {"frontend-developer": ["src/campus/layout.ts"], ...}
  - every subagent is refused git changes, installs, release builds, and the
    user's real ~/.claude, ~/.agent-office and app data folder.
"""
import json
import os
import re
import sys
from fnmatch import fnmatch

OWNS = {
    "creative-director": ["docs/DESIGN-SYSTEM.md", "docs/CAMPUS-ENVIRONMENT.md"],
    "character-designer": [
        "src/campus/art.ts", "src/campus/font.ts", "src/characters/*.ts",
        "scripts/import-characters.py", "docs/CHARACTER-SYSTEM.md",
    ],
    "frontend-developer": [
        "src/App.tsx", "src/ui/**", "src/office/world.ts", "src/office/Office.tsx",
        "src/office/preview.ts", "src/styles.css", "src/themes/**",
        "src/characters/characters.css", "src/api.ts",
    ],
    "backend-developer": ["src-tauri/**", "src/api.ts"],
    "game-designer": ["docs/GAME-MECHANICS.md"],
    "qa-engineer": ["**/*.test.ts", "**/__fixtures__/**", "tests/**"],
    "architect-reviewer": [],
}

BASH_BLOCKS = [
    (r"\bgit\s+(-C\s+\S+\s+)?(commit|push|add|reset|checkout|switch|merge|rebase|stash|tag|restore|rm|mv|clean|"
     r"cherry-pick|revert|am|apply|pull|fetch|config|branch\s+-[dDmM]|update-ref|update-index)\b",
     "changing git state (the Lead Developer commits and pushes)"),
    (r"\b(npm|pnpm|yarn|bun)\s+(install|i|add|ci|uninstall|remove|rm|update|up|publish|link)\b",
     "installing or changing dependencies (needs the Product Owner's approval)"),
    (r"\bcargo\s+(add|install|remove|rm|update|publish)\b",
     "installing or changing dependencies (needs the Product Owner's approval)"),
    (r"\b(brew|pip3?|gem|pipx)\s+install\b", "installing software"),
    (r"\btauri\s+build\b", "building the release app (the Lead Developer builds and installs)"),
    (r"/Applications/IDOLVERSE", "touching the installed app"),
    (r"(~|\$HOME|\$\{HOME\}|/Users/[^/\s]+)/(\.claude|\.agent-office)\b",
     "the user's real ~/.claude or ~/.agent-office (use a temporary HOME)"),
    (r"com\.raghav\.agentoffice", "the user's real app data folder"),
]


def deny(reason):
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": "deny",
        "permissionDecisionReason": "IDOLVERSE team rules: " + reason,
    }}))
    sys.exit(0)


def main():
    data = json.load(sys.stdin)
    agent = data.get("agent_type")
    if not agent:
        return  # the main session: the Lead Developer
    tool = data.get("tool_name", "")
    inp = data.get("tool_input") or {}
    root = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()

    if tool == "Bash":
        cmd = inp.get("command", "")
        for pattern, what in BASH_BLOCKS:
            if re.search(pattern, cmd):
                deny(f"subagents may not do this: {what}. Ask the Lead Developer.")
        return

    if tool in ("Edit", "Write", "MultiEdit", "NotebookEdit"):
        path = inp.get("file_path") or inp.get("notebook_path") or ""
        full = os.path.realpath(os.path.join(root, path))
        real_root = os.path.realpath(root)
        home = os.path.expanduser("~")
        for p in (".claude", ".agent-office", "Library/Application Support/com.raghav.agentoffice"):
            if full.startswith(os.path.join(home, p) + os.sep):
                deny("the user's real settings and data are off limits to subagents.")
        if agent not in OWNS:
            return  # not a team member: only the rules above apply
        if not full.startswith(real_root + os.sep):
            deny(f"{agent} may only write inside the project.")
        rel = os.path.relpath(full, real_root)
        allowed = list(OWNS[agent])
        try:
            with open(os.path.join(real_root, ".claude", "assignments.local.json")) as f:
                allowed += json.load(f).get(agent, [])
        except (OSError, ValueError):
            pass
        if not any(fnmatch(rel, g) for g in allowed):
            deny(f"{rel} isn't owned by {agent} (see docs/AGENT-ARCHITECTURE.md). "
                 "Report back and ask the Lead Developer to assign it.")


if __name__ == "__main__":
    main()
