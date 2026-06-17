# Rick - 滴答清单 Agent

基于 Tauri + React 的桌面应用，通过 OpenAI 兼容 LLM 和滴答清单 MCP 帮助管理任务、日程、清单。

## 架构

- **前端**: React + Tailwind CSS
- **桌面壳**: Tauri 2（凭证明文存储 + Sidecar 管理）
- **Agent Sidecar**: TypeScript（Orchestrator + Planner / Scheduler / Reviewer / Task Analyzer）
- **工具层**: 滴答清单 HTTP MCP (`https://mcp.dida365.com`)

## 前置要求

- Node.js 20+
- pnpm（`corepack enable && corepack prepare pnpm@latest --activate`）
- Rust + Tauri 依赖（[Tauri 前置条件](https://v2.tauri.app/start/prerequisites/)）

## 开发

```bash
# 安装依赖
pnpm install

# 终端 1：仅启动 Agent sidecar（可选，Tauri 会自动启动）
pnpm agent:dev

# 终端 2：启动 Tauri 桌面应用
pnpm tauri dev
```

首次使用请在 **设置** 页配置：

- LLM Base URL（默认 `https://api.openai.com/v1`，可改为 DeepSeek 等兼容端点）
- LLM API Key
- LLM Model（默认 `gpt-4o-mini`）
- 滴答清单 Token（在滴答开发者设置获取，格式 `dp_...`）

## 构建

```bash
pnpm build:all   # 编译 agent + 前端
pnpm tauri build # 打包桌面应用
```

## Agent API（Sidecar）

Sidecar 默认监听 `http://127.0.0.1:3847`：

| 端点 | 说明 |
|------|------|
| `GET /health` | 健康检查 |
| `POST /config` | 更新运行时配置 |
| `POST /chat` | SSE 对话 |
| `POST /confirm` | 确认破坏性操作 |
| `GET /tasks?days=7` | 获取未完成任务 |
| `GET /projects` | 获取项目列表 |

## 测试

```bash
pnpm --filter @rick/agent test
```

## 安全说明

- API Key 和滴答 Token **以明文**保存在应用数据目录的 `settings.json` 中
- 删除/批量修改任务需用户在 UI 确认
- 请勿将 `settings.json` 提交到版本库或分享给他人
