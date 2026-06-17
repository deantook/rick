import { buildAnalyzerUserPrompt, getAnalyzerPrompt } from "../prompts/index.js";
import { formatPromptDateTime } from "../utils/datetime.js";
import type { AppConfig, AnalyzerResult, UserIntent } from "../types.js";
import { runSimpleCompletion } from "../llm/tool-loop.js";
import { isTaskListQuery } from "./query-intent.js";

export async function analyzeIntent(
  config: AppConfig,
  userMessage: string,
): Promise<AnalyzerResult> {
  try {
    const raw = await runSimpleCompletion(
      config,
      getAnalyzerPrompt(),
      buildAnalyzerUserPrompt(userMessage, formatPromptDateTime()),
    );
    const parsed = JSON.parse(raw) as Partial<AnalyzerResult>;
    const result: AnalyzerResult = {
      intent: (parsed.intent as UserIntent) ?? "query",
      role: parsed.role ?? "general",
      entities: parsed.entities ?? {},
      contextNeeded: parsed.contextNeeded ?? ["projects"],
    };
    if (isTaskListQuery(userMessage)) {
      if (!result.contextNeeded.includes("dateRange")) {
        result.contextNeeded = [...result.contextNeeded, "dateRange"];
      }
      if (result.intent === "query" && result.role === "general") {
        result.role = "scheduler";
      }
    }
    return result;
  } catch {
    return {
      intent: inferIntentHeuristic(userMessage),
      role: inferRoleHeuristic(userMessage),
      entities: {},
      contextNeeded: isTaskListQuery(userMessage)
        ? ["projects", "dateRange"]
        : ["projects"],
    };
  }
}

function inferIntentHeuristic(msg: string): UserIntent {
  if (/拆解|分解|规划|子任务|拆分/.test(msg)) return "breakdown";
  if (/日程|安排|schedule/.test(msg)) return "schedule";
  if (/回顾|清理|过期|review/.test(msg)) return "review";
  if (/创建|添加|新建|create/.test(msg)) return "create";
  if (/完成|更新|修改|删除/.test(msg)) return "update";
  if (isTaskListQuery(msg)) return "query";
  return "query";
}

function inferRoleHeuristic(msg: string): AnalyzerResult["role"] {
  if (/拆解|分解|规划|子任务/.test(msg)) return "planner";
  if (/日程|安排|今天|本周|哪些任务|待办|做什么/.test(msg)) return "scheduler";
  if (/回顾|清理|过期/.test(msg)) return "reviewer";
  return "general";
}
