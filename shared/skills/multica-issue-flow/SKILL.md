---
name: multica-issue-flow
description: Use when implementing features, bug fixes, UI or copy changes, and refactors tracked in Multica, across Codex or WorkBuddy projects.
---

# Multica Issue Flow

Issue creation and result comments are pre-authorized; never change a remote Issue status unless the user names the target status. If the user opts out for this chain, make no Issue writes and do not create a catch-up Issue. Preserve unrelated edits.

## Install and configure

- **Codex:** use this repository skill or install it under `~/.agents/skills/multica-issue-flow` for all repositories.
- **WorkBuddy:** upload the provided skill package from the Skills page. WorkBuddy stores uploaded skills in the user configuration directory by default, making them available across projects. See `workbuddy/README.md`.
- **Every repository:** copy `project-config.example.json` to `<repo>/.codex/multica-issue-flow.json` and set that repository's Multica `projectId`. `config.json` contains shared defaults only. The local chain state remains in `.codex/multica-issue-flow-state.json` and must stay uncommitted.
- Node.js and the Multica CLI must be available in the execution environment. If either is unavailable, stop before remote writes and report the missing prerequisite.

## Start gate

Before implementation edits:

1. State success criteria and resolve the repository root.
2. Build chain ID `<conversation-id>:<feature-slug>` and run `flow-state.js resolve --repo <repo-root> --chain <chain-id>`.
3. For an unbound chain, confirm the parent or none, run compact preflight, create the Issue, then bind it. For multi-outcome work, bind every required Issue first.
4. Edit only after the gate passes. A create/bind failure stops work unless resolved or the user opts out.

Run scripts from this skill package (repo-local or user-installed):

```text
node <skill-root>/scripts/flow-state.js help
node <skill-root>/scripts/preflight.js --repo <repo-root> [--parent <issue-ref>]
```

## Parent and scope

- On the first chain in each Codex thread or WorkBuddy task, the user must name the external parent or choose none. Never infer it from local state, another conversation, history, keywords, or a merely valid Issue.
- One user outcome is one functional chain. Same-chain follow-ups reuse its Issue. A new conversation is a new chain; reuse an existing Issue only when the user identifies it. Never create a duplicate to resolve an uncertain prior create. A response-lost create is unknown: stop, reconcile remotely, and never blindly retry.
- Large requirements have at least two independently acceptable user outcomes. Split by vertical value, not technical layers, files, stages, or ownership alone. Default to one umbrella Issue plus one child per slice. If the user explicitly rejects an umbrella, use the confirmed external parent or roots; if the selected parent is the umbrella, do not create another. Create and bind each Issue immediately. Start editing only after every required Issue is bound.

## Issue and finish rules

- Classify each Issue by its primary intent: `【Bug】` for incorrect behavior, `【优化】` for changes without new capability, `【需求】` for new capabilities or workflows.
- Use the confirmed parent or configured project; assign the current member unless the user names another. Include goal, scope, acceptance criteria, repository, and verification plan. Do not set status, priority, dates, or labels.
- Verify focused tests, applicable lint/typecheck/build, `git diff --check`, scoped diff, and dirty-worktree state. Use `waiting_manual` for pending external/manual acceptance, `verified` when complete, and `blocked` for failed required checks.
- Comment once per implementation Issue with behavior/files, evidence, manual status, and risk; then mark local state. Never auto-change remote status. Keep workflow discussion, secrets, unrelated files, and duplicate summaries out of comments.
