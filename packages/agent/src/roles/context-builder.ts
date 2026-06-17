import {
  addLocalDays,
  DEFAULT_TIMEZONE,
  fetchUndoneTasksInRange,
  formatPromptDateTime,
  localDateString,
  resolveDateRangeFromMessage,
  startOfLocalDay,
} from "../mcp/dida365.js";
import { normalizeToolListResult } from "../mcp/normalize.js";
import type { Dida365McpClient } from "../mcp/client.js";
import type { AnalyzerResult, UserContext } from "../types.js";
import { isTaskListQuery } from "./query-intent.js";

export async function buildUserContext(
  mcp: Dida365McpClient,
  analysis: AnalyzerResult,
  userMessage: string,
): Promise<UserContext> {
  const context: UserContext = {
    projects: [],
    recentTasks: [],
    dateRangeTasks: [],
    tags: [],
    intent: analysis.intent,
    entities: analysis.entities,
    dateRangeLabel: undefined,
  };

  const needed = new Set(analysis.contextNeeded);
  if (isTaskListQuery(userMessage)) {
    needed.add("dateRange");
  }

  if (needed.has("projects") || needed.size === 0) {
    try {
      const projects = await mcp.callTool("list_projects", {});
      context.projects = normalizeToolListResult(projects);
    } catch {
      context.projects = [];
    }
  }

  if (needed.has("tags")) {
    try {
      const tags = await mcp.callTool("list_tags", {});
      context.tags = normalizeToolListResult(tags);
    } catch {
      context.tags = [];
    }
  }

  if (needed.has("tasks") || analysis.entities.keywords?.length) {
    try {
      const keyword = analysis.entities.keywords?.[0];
      if (keyword) {
        const found = await mcp.callTool("search_task", { keyword });
        context.recentTasks = normalizeToolListResult(found);
      } else {
        const filter = await mcp.callTool("filter_tasks", {
          filter: { status: [0] },
        });
        context.recentTasks = normalizeToolListResult(filter).slice(0, 30);
      }
    } catch {
      context.recentTasks = [];
    }
  }

  const needsDateRange =
    needed.has("dateRange") ||
    ["schedule", "review", "query"].includes(analysis.intent) ||
    isTaskListQuery(userMessage) ||
    /今天|今日|明天|后天|本周|这周/.test(userMessage);

  if (needsDateRange) {
    const fromMessage = resolveDateRangeFromMessage(userMessage);
    let start: Date;
    let end: Date;
    let label: string | undefined;

    if (fromMessage) {
      ({ start, end, label } = fromMessage);
    } else if (analysis.entities.dateRange?.start) {
      start = new Date(analysis.entities.dateRange.start);
      end = analysis.entities.dateRange.end
        ? new Date(analysis.entities.dateRange.end)
        : addLocalDays(start, 7);
      label = `${localDateString(start)} ~ ${localDateString(end)}`;
    } else {
      start = startOfLocalDay(new Date());
      end = addLocalDays(start, 7);
      label = `未来 7 天 (${localDateString(start)} ~ ${localDateString(end)})`;
    }

    context.dateRangeLabel = label;

    try {
      context.dateRangeTasks = await fetchUndoneTasksInRange(
        (name, args) => mcp.callTool(name, args),
        start,
        end,
      );
    } catch {
      context.dateRangeTasks = [];
    }
  }

  return context;
}

export function contextToPrompt(ctx: UserContext): string {
  const nowLabel = formatPromptDateTime();
  const todayYmd = localDateString(new Date());

  const parts: string[] = [
    `## 当前日期时间（${DEFAULT_TIMEZONE}）`,
    nowLabel,
    `今日日期：${todayYmd}`,
    "",
    "**重要**：用户说「今天」「今日」时，指的是上述「今日日期」，不要使用 UTC 日期。",
    `意图: ${ctx.intent}`,
  ];

  if (ctx.dateRangeLabel) {
    parts.push(`查询范围: ${ctx.dateRangeLabel}`);
  }

  if (ctx.projects.length) {
    parts.push(`### 项目 (${ctx.projects.length})`);
    parts.push(JSON.stringify(ctx.projects.slice(0, 20), null, 2));
  }

  if (ctx.recentTasks.length) {
    parts.push(`### 相关任务 (${ctx.recentTasks.length})`);
    parts.push(JSON.stringify(ctx.recentTasks.slice(0, 20), null, 2));
  }

  if (ctx.dateRangeTasks.length) {
    const heading = ctx.dateRangeLabel
      ? `### ${ctx.dateRangeLabel} 未完成任务 (${ctx.dateRangeTasks.length})`
      : `### 日期范围内未完成任务 (${ctx.dateRangeTasks.length})`;
    parts.push(heading);
    parts.push(JSON.stringify(ctx.dateRangeTasks.slice(0, 30), null, 2));
  } else if (ctx.dateRangeLabel) {
    parts.push(`### ${ctx.dateRangeLabel} 预取任务 (0)`);
    parts.push(
      "（系统预取未返回任务；回答用户前仍须调用 list_undone_tasks_by_date 核实，不可直接断言无任务）",
    );
  }

  if (ctx.tags.length) {
    parts.push(`### 标签`);
    parts.push(JSON.stringify(ctx.tags.slice(0, 20), null, 2));
  }

  return parts.join("\n\n");
}
