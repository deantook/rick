import type OpenAI from "openai";
import type { Dida365McpClient } from "../mcp/client.js";
import type { PendingConfirmation, SseEvent } from "../types.js";
import { DESTRUCTIVE_TOOLS } from "../types.js";
import { createLlmClient } from "./client.js";
import type { AppConfig } from "../types.js";

export interface ToolLoopOptions {
  config: AppConfig;
  mcp: Dida365McpClient;
  systemPrompt: string;
  messages: OpenAI.Chat.ChatCompletionMessageParam[];
  onEvent: (event: SseEvent) => void;
  allowDestructive?: boolean;
  pendingConfirmations?: PendingConfirmation[];
}

export async function runToolLoop(
  options: ToolLoopOptions,
): Promise<{ content: string; pendingConfirmations: PendingConfirmation[] }> {
  const client = createLlmClient(options.config);
  const tools = options.mcp.getOpenAiTools();
  const pending = [...(options.pendingConfirmations ?? [])];
  const messages = [
    { role: "system" as const, content: options.systemPrompt },
    ...options.messages,
  ];

  let iterations = 0;
  const maxIterations = 12;

  while (iterations < maxIterations) {
    iterations += 1;

    const stream = await client.chat.completions.create({
      model: options.config.llmModel,
      messages,
      tools: tools.length > 0 ? (tools as unknown as OpenAI.Chat.ChatCompletionTool[]) : undefined,
      stream: true,
    });

    let assistantContent = "";
    const toolCalls: Map<
      number,
      { id: string; name: string; arguments: string }
    > = new Map();

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;
      if (delta?.content) {
        assistantContent += delta.content;
        options.onEvent({ type: "text_delta", delta: delta.content });
      }
      if (delta?.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index ?? 0;
          if (!toolCalls.has(idx)) {
            toolCalls.set(idx, {
              id: tc.id ?? `call_${idx}`,
              name: tc.function?.name ?? "",
              arguments: tc.function?.arguments ?? "",
            });
          } else {
            const existing = toolCalls.get(idx)!;
            if (tc.function?.name) existing.name = tc.function.name;
            if (tc.function?.arguments) {
              existing.arguments += tc.function.arguments;
            }
          }
        }
      }
    }

    if (toolCalls.size === 0) {
      return { content: assistantContent, pendingConfirmations: pending };
    }

    const formattedToolCalls = Array.from(toolCalls.values()).map((tc) => ({
      id: tc.id,
      type: "function" as const,
      function: { name: tc.name, arguments: tc.arguments },
    }));

    messages.push({
      role: "assistant",
      content: assistantContent || null,
      tool_calls: formattedToolCalls,
    });

    for (const tc of formattedToolCalls) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function.arguments || "{}");
      } catch {
        args = {};
      }

      if (
        DESTRUCTIVE_TOOLS.has(tc.function.name) &&
        !options.allowDestructive
      ) {
        const confirmation: PendingConfirmation = {
          id: crypto.randomUUID(),
          description: `确认执行 ${tc.function.name}？`,
          toolName: tc.function.name,
          toolArgs: args,
        };
        pending.push(confirmation);
        options.onEvent({ type: "confirmation_required", confirmation });
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify({
            status: "pending_confirmation",
            message: "操作需要用户确认，已向用户展示确认对话框。",
          }),
        });
        continue;
      }

      options.onEvent({ type: "tool_start", name: tc.function.name, args });

      try {
        const result = await options.mcp.callTool(tc.function.name, args);
        options.onEvent({
          type: "tool_end",
          name: tc.function.name,
          result,
        });
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        options.onEvent({
          type: "tool_end",
          name: tc.function.name,
          result: { error: message },
        });
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify({ error: message }),
        });
      }
    }
  }

  return {
    content: "已达到最大工具调用次数，请简化请求后重试。",
    pendingConfirmations: pending,
  };
}

export async function runSimpleCompletion(
  config: AppConfig,
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  const client = createLlmClient(config);
  const response = await client.chat.completions.create({
    model: config.llmModel,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    response_format: { type: "json_object" },
  });
  return response.choices[0]?.message?.content ?? "{}";
}
