# Multica Issue Flow — 实施任务默认流程

- 在所有仓库中，开始新功能、Bug 修复、UI/文案修改、优化或重构之前，读取并使用用户级 `multica-issue-flow` 技能。本流程对简单任务、快速修改同样生效，不受“简单任务不用技能”影响。
- 用户级技能位于 `~/.codex/skills/multica-issue-flow/SKILL.md`；若 setup.json 自定义了 skillsTarget，以安装记录中的目录为准。
- 普通咨询、解释代码和只读审查无需创建 Issue。用户明确要求当前功能链退出跟踪时，不创建、评论或补建 Issue，直接继续；退出仅适用于当前链。
- 从目标仓库的 `.codex/multica-issue-flow.json` 读取项目配置；缺少时先确认该仓库的 Multica 项目，再设置 projectId，不得借用其他仓库的配置。
- 新会话首次建链由用户明确选择父 Issue 或无父级，同链追问复用绑定。脚本的 `--repo` 指向实际目标仓库，本地状态排除提交。
- 按技能执行绑定、实施、验证和结果回写。未经用户指定目标状态，不改变远端 Issue 状态。
