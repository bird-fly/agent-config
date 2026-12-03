# agent-config

> 🤖 统一管理 Claude Code、Codex、OpenCode 的智能体配置、规则和技能

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![技能数量](https://img.shields.io/badge/技能-41个-blue.svg)](#技能列表)
[![平台支持](<https://img.shields.io/badge/平台-Claude%20%7C%20Codex%20%7C%20OpenCode-green.svg>)](#支持的平台)

---

## Codex 与 WorkBuddy 的 Multica 流程

`multica-issue-flow` 的源文件统一维护在 `shared/skills/multica-issue-flow/`。Codex 的默认启用规则由 `clients/codex/rules/multica.md` 生成；WorkBuddy 的规则由 `clients/workbuddy/rules/workbuddy.md` 同步到用户 `USER.md` 的独立管理区块，保留已有偏好和其他技能。

新电脑安装（需要 PowerShell 7、Git；运行流程还需要 Node.js 和已登录的 Multica CLI）：

```powershell
git clone --recursive https://github.com/bird-fly/agent-config.git
cd agent-config
Copy-Item setup.example.json setup.json
.\setup.ps1 -Mode Copy
```

已有电脑若保留旧版 `setup.json`，将 `setup.example.json` 中的 `workbuddy` 客户端配置合并进去，再执行 setup。默认目录为 `~/.codex/skills/multica-issue-flow` 和 `~/.workbuddy/skills/multica-issue-flow`；WorkBuddy 无需再次上传 ZIP。重启客户端或创建新任务以加载规则。文件同步不等同于客户端端到端验收，WorkBuddy 新任务是否加载 USER.md 仍需实际确认。

每个项目单独将技能中的 `project-config.example.json` 复制到 `<repo>/.codex/multica-issue-flow.json`，填入自己的项目 UUID；不要同步登录凭据、项目 ID 或本地状态到全局技能。实施类任务默认使用流程；纯咨询不创建 Issue；用户可明确让当前功能链退出跟踪。

只重新部署这两端的流程（不清理其他本地技能）：

```powershell
.\scripts\build-prompts.ps1 -RepoRoot .
.\scripts\sync-multica-flow.ps1 -RepoRoot .
.\scripts\test-multica-sync.ps1 -RepoRoot .
```

同步脚本会备份并迁移早前安装器生成的 Codex `AGENTS.override.md`，使后续生成的 `AGENTS.md` 生效；自定义 override 保留并提示。`setup.json`、安装状态和生成结果不提交，规则源、技能源和 `setup.example.json` 需要提交并推送后，新电脑才能从远端获取。

## 🎯 核心特性

- **一处编写，多处生效** - 共享规则和技能，自动同步到所有平台
- **智能同步** - 符号链接优先，自动回退到复制模式
- **完整的技能库** - 41 个精选技能，涵盖工程、生产力和代码分析
- **自动化工具** - 一键安装、同步、检查和诊断

---

## 🚀 快速开始

### 安装

```powershell
# 克隆仓库（包含子模块）
git clone --recursive https://github.com/bird-fly/agent-config.git
cd agent-config

# 同步插件到统一管理中心（插件始终复制，删除项目后仍可用）
.\scripts\sync-plugins.ps1

# 首次设置（生成 prompt 并同步技能）
.\setup.ps1 -Mode Copy
```

**插件管理**: 所有插件集中存储在 `%USERPROFILE%\.localAi\plugins`（始终复制，删除项目后仍可用），各平台通过符号链接引用技能。可在 `setup.json` 中配置启用/禁用插件。📖 [详细说明](docs/PLUGIN_MANAGEMENT_CENTER.md)

### 日常使用

```powershell
# 同步插件到管理中心（插件始终复制）
.\scripts\sync-plugins.ps1

# 修改规则或技能后，重新同步
.\setup.ps1 -Mode Copy

# 技能使用 Link 模式（先复制到 .localAi/skills，再链接）
.\setup.ps1 -Mode Link

# 检查配置状态
.\scripts\doctor.ps1 -RepoRoot .

# 查询技能来源
.\scripts\skill-source.ps1 grill-me

# 交互式查询
.\scripts\skill-source.ps1 -Interactive
```

**说明**：
- **Copy 模式**（推荐）：直接复制技能到平台，最稳定
- **Link 模式**：先复制到 `.localAi/skills`，再创建符号链接
- 可在 `setup.json` 的 `skillSyncModes` 中为每个技能单独配置模式

📖 完整说明见 [项目概述](docs/PROJECT_OVERVIEW.md)

---

## 📁 目录结构

```
agent-config/
├── shared/                      # 共享资源（核心）
│   ├── rules/                   # 共享规则
│   │   ├── core.md             # 核心规则
│   │   ├── workflow.md         # 工作流规则
│   │   └── frontend-design.md # 前端设计规则
│   ├── skills/                  # 共享技能（41个）
│   └── plugins/                 # 插件（如 understand-anything）
│
├── clients/                     # 客户端特定配置
│   ├── claude/
│   │   ├── rules/              # Claude 专属规则
│   │   └── skills.manifest.json # Claude 技能清单
│   ├── codex/
│   └── openCode/
│
├── generated/                   # 自动生成（不要手动编辑）
│   ├── claude/CLAUDE.md        # Claude 最终 prompt
│   ├── codex/AGENTS.md         # Codex 最终 prompt
│   └── openCode/AGENTS.md      # OpenCode 最终 prompt
│
├── scripts/                     # 自动化脚本
│   ├── build-prompts.ps1       # 生成 prompt
│   ├── sync-skills.ps1         # 同步技能
│   ├── sync-plugins.ps1        # 同步插件到管理中心 ⭐
│   ├── skill-source.ps1        # 技能来源查询
│   ├── analyze-skills.js       # 技能分析
│   └── doctor.ps1              # 配置诊断
│
├── docs/                        # 文档
│   ├── PLUGIN_MANAGEMENT_CENTER.md    # 插件管理中心 ⭐
│   ├── UNDERSTAND_ANYTHING_PLUGIN.md  # Understand插件文档
│   └── AGENT_INSTALLATION_GUIDE.md    # 智能体安装指南
│
└── setup.ps1                    # 一键设置脚本
```

---

## 🎨 技能列表

### 📊 总览

- **总技能数**: 41 个
- **Matt Pocock 系列**: 6 个
- **Understand 系列**: 8 个
- **Multica 系列**: 5 个
- **其他核心技能**: 22 个

### 🔥 热门技能

| 技能                     | 分类     | 描述               |
| ------------------------ | -------- | ------------------ |
| `understand`           | 代码分析 | 生成代码库知识图谱 |
| `understand-dashboard` | 代码分析 | 交互式可视化看板   |
| `grill-with-docs`      | 工程     | 带文档的代码审查   |
| `triage`               | 工程     | Issue 分流状态机   |
| `prototype`            | 工程     | 快速构建原型       |
| `tdd`                  | 工程     | 测试驱动开发       |
| `ask-matt`             | 生产力   | 技能路由器         |
| `research`             | 生产力   | 调研并生成文档     |
| `teach`                | 生产力   | 多会话教学         |
| `last30days`           | 研究     | 研究过去30天的讨论 |

**查看完整列表**:

```powershell
# 按来源分组查看
.\scripts\skill-source.ps1 -BySource

# 详细分析
node scripts\analyze-skills.js
```

---

## 🔧 常用操作

### 修改规则

1. 编辑共享规则：

   ```
   shared/rules/core.md
   shared/rules/workflow.md
   shared/rules/frontend-design.md
   ```
2. 或编辑客户端专属规则：

   ```
   clients/claude/rules/claude.md
   clients/codex/rules/codex.md
   clients/openCode/rules/openCode.md
   ```
3. 重新同步：

   ```powershell
   .\setup.ps1 -Mode Copy
   ```

### 添加新技能

1. 将技能添加到 `shared/skills/<skill-name>/`
2. 更新客户端清单：

   ```json
   // clients/claude/skills.manifest.json
   {
     "skills": [
       "existing-skill",
       "new-skill-name"  // 添加这里
     ]
   }
   ```
3. 同步到本机：

   ```powershell
   .\setup.ps1 -Mode Copy
   ```

### 导入已安装的技能

如果你本机已经有技能想导入到仓库：

```powershell
# 自动扫描 ~/.claude, ~/.codex, ~/.openCode 等目录
.\setup.ps1 -ImportInstalledSkills -Mode Copy
```

### 查询技能来源

```powershell
# 查询单个技能
.\scripts\skill-source.ps1 grill-me

# 交互模式（推荐）
.\scripts\skill-source.ps1 -Interactive

# 查看所有技能
.\scripts\skill-source.ps1 -All

# 按来源分组
.\scripts\skill-source.ps1 -BySource
```

---

## 🌟 特色功能

### 1. 统一插件管理中心 ⭐

**三层架构**: 仓库层 → 插件中心 → 平台层

所有插件集中存储在 `%USERPROFILE%\.localAi\plugins`，各平台通过符号链接引用技能：

```
仓库 (shared/plugins/)
    ↓ 复制（默认）
插件中心 (~/.localAi/plugins/)
    ↓ 链接技能
平台 (Claude/Codex/OpenCode)
```

**优势**:

- ✅ 统一管理 - 所有插件只存一份
- ✅ 项目独立 - 删除项目后插件仍可用
- ✅ 版本一致 - 所有平台使用相同版本
- ✅ 灵活配置 - 可在 setup.json 中启用/禁用插件

**使用**:

```powershell
# 同步插件到管理中心（默认复制模式）
.\scripts\sync-plugins.ps1

# 验证安装
ls $env:USERPROFILE\.localAi\plugins

# 检查平台技能链接
ls $env:USERPROFILE\.claude\skills\understand*
```

**配置插件启用/禁用**:

```json
// setup.json
{
  "plugins": {
    "understand-anything": true,   // 启用
    "another-plugin": false        // 禁用
  }
}
```

📖 [完整文档](docs/PLUGIN_MANAGEMENT_CENTER.md)

### 2. Understand-Anything 插件

完整的代码库分析插件，包含 8 个技能：

- 🔍 **understand** - 生成知识图谱
- 💬 **understand-chat** - 对话式问答
- 📊 **understand-dashboard** - 可视化看板
- 🔄 **understand-diff** - 变更影响分析
- 🏢 **understand-domain** - 业务域分析
- 📖 **understand-explain** - 深度代码解释
- 📚 **understand-knowledge** - 知识库分析
- 👥 **understand-onboard** - 新人入职指南

**使用**:

```bash
# 分析项目
/understand

# 打开可视化看板
/understand-dashboard

# 对话式问答
/understand-chat 认证流程是如何工作的？
```

📖 [详细文档](docs/UNDERSTAND_ANYTHING_PLUGIN.md) | [安装总结](docs/INSTALLATION_SUMMARY.md)

### 3. 技能来源查询

不记得某个技能来自哪里？一键查询：

```powershell
# 快速查询
.\scripts\skill-source.ps1 grill-me

# 输出示例：
# ✓ grill-me
#   来源: Matt Pocock (官方技能)
#   分类: Productivity
#   描述: 对计划或设计进行无情审问
```

### 4. 自动化检查

确保配置正确：

```powershell
# 完整健康检查
.\scripts\doctor.ps1 -RepoRoot .

# 运行测试
.\scripts\test-agent-config.ps1 -RepoRoot .
```

---

## 🖥️ 支持的平台

| 平台                  | 状态    | Prompt 路径               | 技能路径                |
| --------------------- | ------- | ------------------------- | ----------------------- |
| **Claude Code** | ✅ 支持 | `~/.claude/CLAUDE.md`   | `~/.claude/skills/`   |
| **Codex**       | ✅ 支持 | `~/.codex/AGENTS.md`    | `~/.codex/skills/`    |
| **OpenCode**    | ✅ 支持 | `~/.openCode/AGENTS.md` | `~/.opencode/skills/` |

---

## 📚 文档

所有文档位于 [`docs/`](docs/) 目录：

- [📘 项目概述](docs/PROJECT_OVERVIEW.md) ⭐ 项目架构和核心概念（新手必读）
- [🔌 插件管理中心](docs/PLUGIN_MANAGEMENT_CENTER.md) - 插件统一管理详解
- [⚡ 常用命令速查](docs/COMMANDS.md) - 所有脚本命令参考

---

## 🔍 故障排查

### 问题：技能没有同步到本机

```powershell
# 检查配置
.\scripts\doctor.ps1 -RepoRoot .

# 强制重新同步
.\setup.ps1 -Mode Copy
```

### 问题：Understand 技能找不到核心包

确保使用了符号链接模式：

```powershell
.\setup.ps1 -Mode Link
```

### 问题：权限不足无法创建符号链接

使用复制模式：

```powershell
.\setup.ps1 -Mode Copy
```

---

## 🤝 贡献

欢迎贡献新技能、规则改进或文档更新！

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/my-skill`)
3. 提交更改 (`git commit -m 'Add my skill'`)
4. 推送到分支 (`git push origin feature/my-skill`)
5. 创建 Pull Request

---

## 📄 许可证

MIT License - 详见 [LICENSE](LICENSE)

---

## 🙏 致谢

- [Matt Pocock](https://github.com/mattpocock/skills) - 提供优秀的工程和生产力技能
- [Understand-Anything](https://github.com/Lum1104/Understand-Anything) - 强大的代码分析插件
- [Multica](https://github.com/multica) - Issue 管理技能集

---

**最后更新**: 2026-07-08
**仓库**: https://github.com/bird-fly/agent-config
**技能数**: 41 个
