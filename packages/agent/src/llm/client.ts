import OpenAI from "openai";
import type { AppConfig, ChatMessage } from "../types.js";

export function createLlmClient(config: AppConfig): OpenAI {
  return new OpenAI({
    apiKey: config.llmApiKey,
    baseURL: config.llmBaseUrl || undefined,
  });
}

export function messagesToOpenAi(messages: ChatMessage[]): OpenAI.Chat.ChatCompletionMessageParam[] {
  return messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));
}
