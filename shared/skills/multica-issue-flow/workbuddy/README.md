# WorkBuddy installation

WorkBuddy's official Skills guide supports uploading a local skill package. Make a ZIP whose root contains `SKILL.md`, `config.json`, `project-config.example.json`, this README, and the `scripts/` directory containing `config.js`, `flow-state.js`, and `preflight.js`. Open the Skills page, choose **Add Skill → Upload Skill**, and upload that ZIP. Uploaded skills are saved in the user configuration directory by default and can be invoked in conversations across projects. Project-only skills can instead live in a project's skills directory.

For each repository, copy `project-config.example.json` from the package to `<repo>/.codex/multica-issue-flow.json` and fill in that repository's Multica `projectId`. Do not copy one repository's config into another. The state file stays in the repository's `.codex` folder and should remain uncommitted.

The workflow scripts require Node.js and an authenticated Multica CLI (`multica`) in the environment that executes the task. Public WorkBuddy documentation describes skill upload and scope but does not specify a script execution path or package schema, so verify that the imported skill can access its bundled `scripts/` files and run local commands before relying on the Issue gate. If it cannot, stop before remote Issue writes.

Sources: [WorkBuddy Skills](https://www.workbuddy.ai/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Skills) · [System Settings](https://www.workbuddy.ai/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/System-Settings)
