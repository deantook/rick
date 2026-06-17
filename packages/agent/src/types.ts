export type UserIntent =
  | "create"
  | "update"
  | "schedule"
  | "breakdown"
  | "review"
  | "query";

export type AgentRole = "general" | "planner" | "scheduler" | "reviewer";

export interface AppConfig {
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  dida365Token: string;
  dida365McpUrl?: string;
}

export interface UserContext {
  projects: unknown[];
  recentTasks: unknown[];
  dateRangeTasks: unknown[];
  tags: unknown[];
  intent: UserIntent;
  entities: {
    projectNames?: string[];
    dateRange?: { start: string; end: string };
    keywords?: string[];
  };
  dateRangeLabel?: string;
}

export interface PendingConfirmation {
  id: string;
  description: string;
  toolName: string;
  toolArgs: Record<string, unknown>;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export type SseEvent =
  | { type: "text_delta"; delta: string }
  | { type: "tool_start"; name: string; args: Record<string, unknown> }
  | { type: "tool_end"; name: string; result: unknown }
  | {
      type: "mcp_call";
      name: string;
      mcpUrl: string;
      request: {
        method: "tools/call";
        name: string;
        arguments: Record<string, unknown>;
      };
      response?: { raw: unknown; parsed: unknown };
      error?: string;
      durationMs: number;
    }
  | { type: "plan_proposal"; items: string[] }
  | {
      type: "confirmation_required";
      confirmation: PendingConfirmation;
    }
  | { type: "done"; message: string; actions?: string[] }
  | { type: "error"; message: string };

export interface AnalyzerResult {
  intent: UserIntent;
  role: AgentRole;
  entities: UserContext["entities"];
  contextNeeded: ("projects" | "tasks" | "dateRange" | "tags")[];
}

export interface ConversationStore {
  getMessages(sessionId: string): ChatMessage[];
  appendMessage(sessionId: string, message: ChatMessage): void;
  clear(sessionId: string): void;
}

export const MVP_TOOLS = [
  "list_projects",
  "get_project_by_id",
  "get_project_with_undone_tasks",
  "create_project",
  "update_project",
  "filter_tasks",
  "search_task",
  "list_undone_tasks_by_date",
  "get_task_by_id",
  "list_tags",
  "create_task",
  "update_task",
  "complete_task",
  "delete_task",
  "batch_add_tasks",
  "batch_update_tasks",
  "move_task",
] as const;

export const DESTRUCTIVE_TOOLS = new Set([
  "delete_task",
  "batch_update_tasks",
  "move_task",
]);
