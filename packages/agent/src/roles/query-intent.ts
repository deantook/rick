/** Detect user messages that ask for a task list (today / date range / todos). */
export function isTaskListQuery(message: string): boolean {
  const asksTasks =
    /哪些任务|有什么任务|什么任务|任务有哪些|待办|todo|to-do|做什么|有什么事|有什么安排|有哪些事|列一下|列出|查一下|查询/.test(
      message,
    );
  const hasDate =
    /今天|今日|明天|后天|本周|这周|这周内|本日/.test(message);
  return asksTasks || (hasDate && /任务|待办|安排|做什么/.test(message));
}

export const TASK_LIST_QUERY_INSTRUCTION = `【重要】用户正在查询任务列表。回答前**必须**调用 list_undone_tasks_by_date（日期用上下文中的「今日日期」或用户指定日期）获取最新数据。不可在未调用工具的情况下断言「没有任务」。`;
