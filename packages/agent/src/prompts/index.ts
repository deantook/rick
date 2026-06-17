import { ANALYZER_PROMPT } from "./analyzer.js";
import { GENERAL_PROMPT } from "./general.js";
import { PLANNER_PROMPT } from "./planner.js";
import { REVIEWER_PROMPT } from "./reviewer.js";
import { SCHEDULER_PROMPT } from "./scheduler.js";
import type { AgentRole } from "../types.js";

/** 所有 prompt 的集中注册表，便于查阅与调试 */
export const PROMPTS = {
  analyzer: ANALYZER_PROMPT,
  roles: {
    general: GENERAL_PROMPT,
    planner: PLANNER_PROMPT,
    scheduler: SCHEDULER_PROMPT,
    reviewer: REVIEWER_PROMPT,
  },
} as const;

export type PromptRole = AgentRole;

export function getAnalyzerPrompt(): string {
  return PROMPTS.analyzer;
}

export function getRoleSystemPrompt(role: string): string {
  const key = role as PromptRole;
  return PROMPTS.roles[key] ?? PROMPTS.roles.general;
}

/** 组装完整 Agent system prompt = 角色 prompt + 运行时上下文 */
export function composeAgentSystemPrompt(
  role: string,
  contextPrompt: string,
): string {
  return `${getRoleSystemPrompt(role)}\n\n${contextPrompt}`;
}

/** 意图分析器的 user prompt */
export function buildAnalyzerUserPrompt(
  userMessage: string,
  nowLabel: string,
): string {
  return `用户消息：${userMessage}\n当前日期时间（Asia/Shanghai）：${nowLabel}`;
}

// 兼容旧导出名称
export {
  ANALYZER_PROMPT,
  GENERAL_PROMPT as GENERAL_SYSTEM,
  PLANNER_PROMPT as PLANNER_SYSTEM,
  SCHEDULER_PROMPT as SCHEDULER_SYSTEM,
  REVIEWER_PROMPT as REVIEWER_SYSTEM,
};
