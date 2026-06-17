---
name: Rick TickTick Agent
overview: 从零搭建 Tauri + React 桌面应用，内置 OpenAI 兼容 Agent 运行时（Planner / Scheduler / Reviewer / Task Analyzer），通过 HTTP MCP 客户端对接已有滴答清单 MCP（mcp.dida365.com），实现对话式任务、日程、拆解与回顾管理。
todos:
  - id: scaffold
    content: 初始化 pnpm monorepo + Tauri 2 + React + agent sidecar 脚手架
    status: completed
  - id: credentials
    content: 实现 Settings 页与 Keychain 凭证存储（LLM API + dida365 Token）
    status: completed
  - id: mcp-client
    content: 实现 dida365 HTTP MCP client（initialize / tools/list / tools/call）
    status: completed
  - id: tool-loop
    content: 实现 OpenAI 兼容 tool-calling 循环 + MVP 15 工具注册
    status: completed
  - id: orchestrator
    content: 实现 Orchestrator + Task Analyzer 意图路由与上下文预取
    status: completed
  - id: roles
    content: 实现 Planner / Scheduler / Reviewer 三角色 prompt 与工具策略
    status: completed
  - id: chat-ui
    content: 实现 Chat UI + SSE 流式 + 工具调用 trace + 写操作确认对话框
    status: completed
  - id: task-view
    content: 实现今日/本周任务日程视图（MCP 直读刷新）
    status: completed
  - id: polish
    content: 错误处理、对话持久化、README 与 mock 测试
    status: completed
isProject: false
---

# Rick 滴答清单 Agent 开发计划

## 现状

- [`/Users/dean/code/rick`](/Users/dean/code/rick) 目前为空仓库，需从零搭建。
- 滴答清单 MCP 已在 Cursor 中配置为 **HTTP 传输**：`https://mcp.dida365.com`，Bearer Token 鉴权（见 [`~/.cursor/mcp.json`](/Users/dean/.cursor/mcp.json)）。
- MCP 提供 **47 个工具**，覆盖项目、任务 CRUD、批量操作、筛选搜索、习惯、专注等；MVP 仅使用任务/项目相关子集。

## 目标架构

```mermaid
flowchart TB
  subgraph desktop [DesktopApp_TauriReact]
    ChatUI[ChatPanel]
    TaskView[TaskScheduleView]
    Settings[SettingsPanel]
  end

  subgraph sidecar [AgentSidecar_TypeScript]
    Orchestrator[Orchestrator]
    Analyzer[TaskAnalyzer]
    Planner[Planner]
    Scheduler[Scheduler]
    Reviewer[Reviewer]
    LLM[OpenAICompatibleClient]
    MCPClient[Dida365McpClient]
  end

  subgraph external [External]
    LLMAPI[LLM_API]
    TickTickMCP[mcp.dida365.com]
  end

  ChatUI -->|"localhost IPC"| Orchestrator
  TaskView --> Orchestrator
  Settings --> Orchestrator
  Orchestrator --> Analyzer
  Orchestrator --> Planner
  Orchestrator --> Scheduler
  Orchestrator --> Reviewer
  Analyzer --> LLM
  Planner --> LLM
  Scheduler --> LLM
  Reviewer --> LLM
  LLM --> LLMAPI
  Orchestrator --> MCPClient
  MCPClient --> TickTickMCP
```

## 技术选型

| 层级 | 选型 | 理由 |
|------|------|------|
| 桌面壳 | Tauri 2 + React + Vite + TypeScript | 轻量、跨平台，与现有 TS 生态一致 |
| Agent 运行时 | TypeScript Sidecar 进程 | MCP HTTP + OpenAI SDK 在 Node/TS 生态最成熟；Rust 重写 MCP 协议成本高 |
| LLM | OpenAI 兼容 API（`openai` npm 包） | 用户选定；可接 OpenAI / DeepSeek / 本地 vLLM 等 |
| 滴答清单 | 复用现有 HTTP MCP | 无需重复封装 TickTick Open API；与 Cursor 侧能力一致 |
| 凭证存储 | `tauri-plugin-store` + OS Keychain | API Key 与 dida365 Token 不入源码、不入 git |
| 进程通信 | Sidecar localhost HTTP + SSE | 支持流式回复；前端实时展示 Agent 思考与工具调用 |

## 项目结构（建议）

```
rick/
├── src/                          # React 前端
│   ├── components/
│   │   ├── Chat/                 # 对话面板、工具调用卡片
│   │   ├── Tasks/                # 今日/本周任务列表
│   │   └── Settings/             # LLM + 滴答 Token 配置
│   ├── hooks/useAgent.ts
│   └── App.tsx
├── src-tauri/                    # Rust 壳
│   ├── src/main.rs               # 启动 sidecar、暴露 keychain commands
│   └── tauri.conf.json           # sidecar 二进制配置
├── packages/agent/               # Agent 运行时（sidecar 入口）
│   ├── src/
│   │   ├── server.ts             # HTTP + SSE 服务
│   │   ├── orchestrator.ts       # 意图路由 + 多角色编排
│   │   ├── roles/
│   │   │   ├── task-analyzer.ts  # 意图识别 + 上下文拉取
│   │   │   ├── planner.ts        # 目标拆解
│   │   │   ├── scheduler.ts      # 日程安排
│   │   │   └── reviewer.ts       # 回顾与建议
│   │   ├── llm/
│   │   │   ├── client.ts         # OpenAI 兼容 client
│   │   │   └── tool-loop.ts      # tool-calling 循环
│   │   └── mcp/
│   │       ├── client.ts         # MCP HTTP transport
│   │       ├── tools.ts          # 工具 schema 注册（从 MCP 描述符生成）
│   │       └── dida365.ts        # 滴答专用 helper
│   └── package.json
├── package.json                  # workspace root
└── README.md
```

## Agent Runtime 设计

### 1. Orchestrator（主编排器）

单次用户消息的 processing pipeline：

1. **Task Analyzer** 分析意图（`create` / `update` / `schedule` / `breakdown` / `review` / `query`）并决定需要拉取的上下文。
2. **预取上下文**：按意图调用 MCP 只读工具（见下表），构建 `UserContext`（项目列表、相关任务、日期范围内未完成任务）。
3. **路由到角色模块**：根据 intent 选择 Planner / Scheduler / Reviewer，或直接进入通用 executor。
4. **Tool-calling 循环**：角色模块携带专属 system prompt + 共享 MCP 工具集，执行读写操作。
5. **结果汇总**：生成用户可读回复 + 结构化 `actions`（供 UI 刷新任务视图）。

### 2. 四角色职责

| 角色 | 触发场景 | 核心行为 |
|------|----------|----------|
| **Task Analyzer** | 每条消息第一步 | 意图分类、实体提取（项目名/日期/优先级）、决定 context 范围 |
| **Planner** | 「帮我规划…」「拆解这个项目」 | 调用 `batch_add_tasks` 创建父子任务；输出拆解树 |
| **Scheduler** | 「安排到本周」「今天做什么」 | 读取 `list_undone_tasks_by_date`，检测时间冲突，调用 `update_task` 设置 `startDate`/`dueDate` |
| **Reviewer** | 「回顾」「清理过期任务」 | 筛选过期/无日期/高优先级堆积任务，给出完成/推迟/删除建议，经用户确认后执行 |

### 3. Tool-calling 循环（[`packages/agent/src/llm/tool-loop.ts`](packages/agent/src/llm/tool-loop.ts)）

标准 OpenAI function calling 循环：

```
while (finish_reason === "tool_calls") {
  execute MCP tools → append tool results → continue
}
```

关键约束写入 system prompt：
- 写操作前必须先读取相关任务/项目（避免误改）。
- 批量创建优先用 `batch_add_tasks`。
- 日期查询 `list_undone_tasks_by_date` 单次最多 14 天，长范围需分段查询。
- 删除/批量修改需 Orchestrator 标记 `requiresConfirmation: true`，UI 弹出确认后再执行。

### 4. MVP 使用的 MCP 工具子集（约 15 个）

**读取**
- `list_projects`, `get_project_with_undone_tasks`
- `filter_tasks`, `search_task`, `list_undone_tasks_by_date`
- `get_task_by_id`, `list_tags`

**写入**
- `create_task`, `update_task`, `complete_task`, `delete_task`
- `batch_add_tasks`, `batch_update_tasks`, `move_task`

习惯、专注、评论等工具留到 Phase 2。

## MCP Client 层

实现 [`packages/agent/src/mcp/client.ts`](packages/agent/src/mcp/client.ts)：

- 基于 MCP Streamable HTTP 协议连接 `https://mcp.dida365.com`。
- 启动时 `initialize` + `tools/list`，缓存工具 schema。
- `tools/call` 封装为 TypeScript 函数，供 tool-loop 调用。
- 将 Cursor 侧已有的工具 JSON schema（[`mcps/user-dida365/tools/*.json`](/Users/dean/.cursor/projects/Users-dean-code-rick/mcps/user-dida365/tools/)）作为开发参考，运行时以 MCP `tools/list` 为准。

Credentials 由 Tauri 通过环境变量或启动参数注入 sidecar，**不硬编码**（当前 `mcp.json` 中的 token 应视为敏感信息，迁移到应用设置）。

## 前端 UI（MVP）

### 布局

三栏或可切换 Tab：

1. **对话区** — 用户输入 + Agent 流式回复 + 工具调用 trace（可折叠）。
2. **任务/日程视图** — 今日 + 未来 7 天未完成任务（调用 MCP 直读，不经过 LLM）。
3. **设置** — LLM Base URL、API Key、Model Name、dida365 Token；连接测试按钮。

### 关键交互

- 用户说「帮我把 XX 项目拆成子任务」→ Planner 执行 → 任务视图自动刷新。
- Reviewer 建议删除/推迟时 → 确认对话框 → 确认后才调用写工具。
- SSE 事件类型：`text_delta`, `tool_start`, `tool_end`, `plan_proposal`, `done`, `error`。

## Tauri 集成

- Sidecar：[`packages/agent`](packages/agent) 编译为独立二进制，Tauri 启动时 spawn。
- Rust commands：`get_credentials`, `save_credentials`, `restart_sidecar`。
- 前端通过 `http://127.0.0.1:{port}/chat` 与 sidecar 通信（port 由 sidecar 写入临时文件或通过 Tauri command 获取）。

## 分阶段交付

### Phase 0 — 脚手架（1-2 天）

- 初始化 monorepo：`pnpm` workspace + Tauri 2 + React + TypeScript。
- Sidecar 空服务 + Tauri 启动/健康检查。
- 凭证设置页 + Keychain 存储。

### Phase 1 — MCP + 基础对话（2-3 天）

- 实现 MCP HTTP client，验证 `list_projects` / `filter_tasks`。
- OpenAI tool-calling 循环 + 5 个核心读写工具。
- Chat UI + SSE 流式输出。
- **验收**：「列出所有项目」「创建一个明天截止的任务」可用。

### Phase 2 — 四角色编排（3-4 天）

- Task Analyzer 意图路由。
- Planner：`batch_add_tasks` 拆解。
- Scheduler：日期安排 + 冲突提示。
- Reviewer：过期任务扫描 + 确认流。
- 任务/日程视图组件。
- **验收**：用户选定的 4 项 MVP 能力均可通过对话完成。

### Phase 3 — 打磨（1-2 天）

- 错误重试、rate limit 处理。
- 对话历史持久化（SQLite / 本地 JSON）。
- README：安装、配置、构建说明。
- 基础 E2E 测试（mock MCP + mock LLM）。

## 风险与对策

| 风险 | 对策 |
|------|------|
| MCP HTTP 协议细节与 Cursor 内置实现有差异 | Phase 1 最早打通 `tools/list` + 一个读工具；必要时参考 `@modelcontextprotocol/sdk` |
| LLM 误操作任务 | 写操作前强制 read；删除/批量修改需 UI 确认 |
| `list_undone_tasks_by_date` 14 天限制 | Scheduler/Reviewer 内封装分段查询 helper |
| Sidecar 进程崩溃 | Tauri 监听 exit code 并自动重启；前端显示断连提示 |
| Token 泄露 | 仅 Keychain 存储；`.gitignore` 排除 `.env`；README 提醒轮换 token |

## 依赖清单（核心）

- 前端：`react`, `@tauri-apps/api`, `tailwindcss`
- Agent：`openai`, `@modelcontextprotocol/sdk`（或自研轻量 HTTP client）, `express`/`hono`, `zod`
- Tauri：`tauri-plugin-store`, `tauri-plugin-shell`

## 不在 MVP 范围

- 习惯管理、番茄专注、Kanban 列操作
- 多用户/云同步
- 离线模式（依赖 MCP 在线）
