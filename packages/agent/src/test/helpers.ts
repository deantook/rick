export function inferIntentFromMessage(msg: string): string {
  if (/拆解|分解|规划|子任务|拆分/.test(msg)) return "breakdown";
  if (/日程|安排|今天|本周|明天/.test(msg)) return "schedule";
  if (/回顾|清理|过期/.test(msg)) return "review";
  if (/创建|添加|新建/.test(msg)) return "create";
  if (/完成|更新|修改|删除/.test(msg)) return "update";
  return "query";
}
