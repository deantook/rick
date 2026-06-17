/** Normalize MCP tool responses into a plain array */
export function normalizeToolListResult(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (data == null) return [];

  if (typeof data === "string") {
    const parsed = parseToolText(data);
    // Avoid infinite recursion when parseToolText returns the same string
    if (parsed === data || typeof parsed === "string") return [];
    return normalizeToolListResult(parsed);
  }

  if (typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.result)) return obj.result;
    if (Array.isArray(obj.tasks)) return obj.tasks;
    if (Array.isArray(obj.projects)) return obj.projects;
    // Single record (e.g. one project line)
    if ("id" in obj) return [data];
  }

  return [];
}

/** Merge a parsed MCP chunk into a flat accumulator */
function appendParsedChunk(target: unknown[], parsed: unknown): void {
  if (Array.isArray(parsed)) {
    target.push(...parsed);
    return;
  }
  if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.result)) {
      target.push(...obj.result);
      return;
    }
    if (Array.isArray(obj.tasks)) {
      target.push(...obj.tasks);
      return;
    }
    if (Array.isArray(obj.projects)) {
      target.push(...obj.projects);
      return;
    }
  }
  target.push(parsed);
}

/** Parse MCP tools/call content blocks (one or more text JSON payloads) */
export function parseMcpToolContent(content: unknown): unknown {
  if (content == null) return null;

  if (typeof content === "string") {
    return parseToolText(content);
  }

  if (!Array.isArray(content)) {
    return content;
  }

  const parsedChunks: unknown[] = [];
  for (const part of content) {
    if (!part || typeof part !== "object") continue;
    const block = part as { type?: string; text?: string };
    if (block.type !== "text" || !block.text?.trim()) continue;
    const parsed = parseToolText(block.text.trim());
    if (parsed == null) continue;
    appendParsedChunk(parsedChunks, parsed);
  }

  if (parsedChunks.length === 0) return null;
  if (parsedChunks.length === 1) return parsedChunks[0];
  return parsedChunks;
}

/** Parse MCP text content: single JSON or JSONL */
export function parseToolText(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed);
  } catch {
    const items: unknown[] = [];
    for (const line of trimmed.split("\n")) {
      const part = line.trim();
      if (!part) continue;
      try {
        items.push(JSON.parse(part));
      } catch {
        // skip non-json lines
      }
    }
    if (items.length === 1) return items[0];
    if (items.length > 1) return items;
    return null;
  }
}

export function dedupeTasksById(tasks: unknown[]): unknown[] {
  const seen = new Set<string>();
  const out: unknown[] = [];
  for (const t of tasks) {
    const task = t as Record<string, unknown>;
    const id = task.id != null ? String(task.id) : null;
    if (id) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    out.push(t);
  }
  return out;
}

/** Map TickTick task to a consistent shape for the UI */
export function normalizeTaskRecord(raw: unknown): Record<string, unknown> {
  const t = (raw ?? {}) as Record<string, unknown>;
  return {
    id: t.id,
    title: t.title ?? t.name,
    startDate: t.startDate ?? t.start_date,
    dueDate: t.dueDate ?? t.due_date,
    priority: t.priority,
    projectId: t.projectId ?? t.project_id,
    status: t.status,
    tags: t.tags,
  };
}

export function normalizeTasksForUi(tasks: unknown[]): Record<string, unknown>[] {
  const list = Array.isArray(tasks) ? tasks : normalizeToolListResult(tasks);
  return list.map(normalizeTaskRecord);
}
