/** Basic smoke tests for helpers (no live API). */
import { isOverdue, taskSummary } from "../mcp/dida365.js";
import { normalizeToolListResult, parseMcpToolContent, parseToolText } from "../mcp/normalize.js";
import { localDateString, resolveDateRangeFromMessage, toLocalDayStartISO } from "../utils/datetime.js";
import { isTaskListQuery } from "../roles/query-intent.js";
import { inferIntentFromMessage } from "./helpers.js";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

// Re-export heuristic for test
function runTests() {
  assert(
    isOverdue({ dueDate: "2020-01-01T00:00:00Z" }),
    "overdue task should be detected",
  );
  assert(
    !isOverdue({ dueDate: "2099-01-01T00:00:00Z" }),
    "future task should not be overdue",
  );
  assert(
    taskSummary({ title: "Test", id: "abc", priority: 3 }).includes("Test"),
    "task summary should include title",
  );
  assert(
    inferIntentFromMessage("帮我拆解这个项目") === "breakdown",
    "breakdown intent",
  );
  assert(
    inferIntentFromMessage("今天做什么") === "query" ||
      isTaskListQuery("今天做什么"),
    "today task query",
  );
  assert(isTaskListQuery("我今天有哪些任务"), "today task list query");
  const todayRange = resolveDateRangeFromMessage("我今天有哪些任务");
  assert(todayRange !== null, "today range detected");
  assert(todayRange!.label.includes("今日"), "today label");
  assert(/^\d{4}-\d{2}-\d{2}$/.test(localDateString(new Date())), "local date format");
  assert(
    toLocalDayStartISO(new Date("2026-06-18T12:00:00+08:00")).startsWith(
      "2026-06-18T00:00:00+08:00",
    ),
    "local day start iso",
  );
  const list = normalizeToolListResult({ result: [{ id: "1" }] });
  assert(list.length === 1, "normalize wrapped result");
  const arr = normalizeToolListResult([{ id: "2" }]);
  assert(arr.length === 1, "normalize array");
  const jsonl = parseToolText('{"id":"a"}\n{"id":"b"}');
  assert(Array.isArray(jsonl) && jsonl.length === 2, "parse jsonl");
  const multiBlock = parseMcpToolContent([
    {
      type: "text",
      text: '{\n  "id": "task-a",\n  "title": "A"\n}',
    },
    {
      type: "text",
      text: '{\n  "id": "task-b",\n  "title": "B"\n}',
    },
  ]);
  assert(Array.isArray(multiBlock) && multiBlock.length === 2, "parse multi text blocks");
  assert(
    normalizeToolListResult(multiBlock).length === 2,
    "normalize multi-block tasks",
  );
  assert(normalizeToolListResult("not json").length === 0, "non-json string safe");
  console.log("All mock tests passed");
}

runTests();
