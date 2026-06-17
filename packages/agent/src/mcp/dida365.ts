import {
  addLocalDays,
  DEFAULT_TIMEZONE,
  localDateString,
  startOfLocalDay,
  toLocalDayEndExclusiveISO,
  toLocalDayStartISO,
  toTickTickISO,
} from "../utils/datetime.js";
import { normalizeTaskRecord, normalizeToolListResult } from "./normalize.js";

export {
  addLocalDays,
  DEFAULT_TIMEZONE,
  formatPromptDateTime,
  localDateString,
  resolveDateRangeFromMessage,
  startOfLocalDay,
} from "../utils/datetime.js";

/** @deprecated use toTickTickISO */
export function formatDateISO(date: Date): string {
  return toTickTickISO(date);
}

export function startOfDay(date: Date): Date {
  return startOfLocalDay(date);
}

export function addDays(date: Date, days: number): Date {
  return addLocalDays(date, days);
}

/** Query undone tasks in chunks of max 14 days (API limit). */
export async function fetchUndoneTasksInRange(
  callTool: (name: string, args: Record<string, unknown>) => Promise<unknown>,
  start: Date,
  end: Date,
  projectIds?: string[],
): Promise<unknown[]> {
  const results: unknown[] = [];
  let cursor = startOfLocalDay(start);
  const endDay = startOfLocalDay(end);

  while (cursor <= endDay) {
    const chunkEnd = addLocalDays(cursor, 13);
    const actualEnd = chunkEnd > endDay ? endDay : chunkEnd;
    const response = await callTool("list_undone_tasks_by_date", {
      search: {
        startDate: toLocalDayStartISO(cursor),
        endDate: toLocalDayEndExclusiveISO(actualEnd),
        projectIds: projectIds ?? null,
      },
    });
    results.push(...normalizeToolListResult(response));
    cursor = addLocalDays(actualEnd, 1);
  }

  return results;
}

export function isOverdue(task: Record<string, unknown>): boolean {
  const due = task.dueDate ?? task.startDate;
  if (!due || typeof due !== "string") return false;
  return new Date(due) < startOfLocalDay(new Date());
}

export function taskSummary(task: Record<string, unknown>): string {
  const title = task.title ?? "(无标题)";
  const priority = task.priority ?? 0;
  const date = task.startDate ?? task.dueDate ?? "无日期";
  return `- ${title} [优先级:${priority}] [${date}] id=${task.id}`;
}

/** Keep only tasks whose start/due date falls on the given local calendar day */
export function filterTasksForLocalDate(
  tasks: unknown[],
  date: Date,
  timeZone = DEFAULT_TIMEZONE,
): unknown[] {
  const target = localDateString(date, timeZone);
  return tasks.filter((t) => {
    const task = normalizeTaskRecord(t);
    const raw = task.startDate ?? task.dueDate;
    if (!raw || typeof raw !== "string") return false;
    const taskDay = localDateString(new Date(raw), timeZone);
    return taskDay === target;
  });
}
