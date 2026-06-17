import type { Dida365McpClient } from "./mcp/client.js";
import { buildUserContext, contextToPrompt } from "./roles/context-builder.js";
import { analyzeIntent } from "./roles/task-analyzer.js";
import { composeAgentSystemPrompt } from "./prompts/index.js";
import { runToolLoop } from "./llm/tool-loop.js";
import {
  isTaskListQuery,
  TASK_LIST_QUERY_INSTRUCTION,
} from "./roles/query-intent.js";
import type {
  AppConfig,
  ChatMessage,
  ConversationStore,
  PendingConfirmation,
  SseEvent,
} from "./types.js";

export class Orchestrator {
  private pendingConfirmations = new Map<string, PendingConfirmation[]>();

  constructor(
    private config: AppConfig,
    private mcp: Dida365McpClient,
    private store: ConversationStore,
  ) {}

  updateConfig(config: AppConfig): void {
    this.config = config;
    this.mcp.updateConfig(config);
  }

  private attachMcpLogging(onEvent: (event: SseEvent) => void): () => void {
    this.mcp.setCallObserver((log) => {
      onEvent({
        type: "mcp_call",
        name: log.name,
        mcpUrl: log.mcpUrl,
        request: log.request,
        response: log.response,
        error: log.error,
        durationMs: log.durationMs,
      });
    });
    return () => this.mcp.setCallObserver(null);
  }

  async handleMessage(
    sessionId: string,
    userMessage: string,
    onEvent: (event: SseEvent) => void,
    allowDestructive = false,
  ): Promise<void> {
    const detachMcpLogging = this.attachMcpLogging(onEvent);
    try {
      if (!this.config.llmApiKey || !this.config.dida365Token) {
        onEvent({
          type: "error",
          message: "请先在设置中配置 LLM API Key 和滴答清单 Token",
        });
        return;
      }

      await this.mcp.connect();

      this.store.appendMessage(sessionId, { role: "user", content: userMessage });

      const analysis = await analyzeIntent(this.config, userMessage);
      const context = await buildUserContext(this.mcp, analysis, userMessage);
      const contextPrompt = contextToPrompt(context);
      let systemPrompt = composeAgentSystemPrompt(analysis.role, contextPrompt);
      if (isTaskListQuery(userMessage)) {
        systemPrompt += `\n\n${TASK_LIST_QUERY_INSTRUCTION}`;
      }

      const history = this.store.getMessages(sessionId).slice(-20);
      const messages = history.map((m) => ({
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
      }));

      const pending = this.pendingConfirmations.get(sessionId) ?? [];

      const { content, pendingConfirmations } = await runToolLoop({
        config: this.config,
        mcp: this.mcp,
        systemPrompt,
        messages,
        onEvent,
        allowDestructive,
        pendingConfirmations: pending,
      });

      this.pendingConfirmations.set(sessionId, pendingConfirmations);
      this.store.appendMessage(sessionId, { role: "assistant", content });

      onEvent({ type: "done", message: content });
    } catch (err) {
      onEvent({
        type: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      detachMcpLogging();
    }
  }

  async confirmAction(
    sessionId: string,
    confirmationId: string,
    onEvent: (event: SseEvent) => void,
  ): Promise<void> {
    const detachMcpLogging = this.attachMcpLogging(onEvent);
    try {
      const pending = this.pendingConfirmations.get(sessionId) ?? [];
      const item = pending.find((p) => p.id === confirmationId);
      if (!item) {
        onEvent({ type: "error", message: "确认项不存在或已过期" });
        return;
      }

      onEvent({ type: "tool_start", name: item.toolName, args: item.toolArgs });
      const result = await this.mcp.callTool(item.toolName, item.toolArgs);
      onEvent({ type: "tool_end", name: item.toolName, result });
      this.pendingConfirmations.set(
        sessionId,
        pending.filter((p) => p.id !== confirmationId),
      );
      onEvent({
        type: "done",
        message: `已执行 ${item.toolName}`,
      });
    } catch (err) {
      onEvent({
        type: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      detachMcpLogging();
    }
  }

  async fetchProjects(): Promise<unknown[]> {
    await this.mcp.connect();
    const { normalizeToolListResult } = await import("./mcp/normalize.js");
    const result = await this.mcp.callTool("list_projects", {});
    return normalizeToolListResult(result);
  }

  getHistory(sessionId: string): ChatMessage[] {
    return this.store.getMessages(sessionId);
  }

  clearHistory(sessionId: string): void {
    this.store.clear(sessionId);
    this.pendingConfirmations.delete(sessionId);
  }
}
