# WorkBuddy 专属规则

## Multica Issue Flow — 实施任务默认流程

- 在所有项目中，开始新功能、Bug 修复、UI/文案修改、优化或重构之前，读取用户配置目录 `~/.workbuddy/skills/multica-issue-flow/SKILL.md`。简单任务、快速修改同样适用，不受“简单任务不用技能”影响；自定义目录以 setup.json 的 skillsTarget 为准。
- 普通咨询、解释代码和只读审查不创建 Issue。用户明确要求当前功能链退出跟踪时，不创建、评论或补建 Issue，直接继续；退出仅适用于当前链。
- 每个目标仓库独立配置 `.codex/multica-issue-flow.json`；缺失时先确认该仓库的 Multica 项目，不借用其他仓库的 projectId。
- 新任务首次建链由用户明确选择外部父 Issue 或无父级，同链追问复用绑定。脚本的 `--repo` 指向目标仓库，本地状态排除提交。
- 按技能先绑定、后实施、验证后回写。未经用户指定目标状态，不改变远端 Issue 状态。
