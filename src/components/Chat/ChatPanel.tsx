import { useRef, useEffect, useState } from "react";
import type { ChatMessage } from "../../types";
import { MarkdownContent } from "./MarkdownContent";

interface Props {
  messages: ChatMessage[];
  streaming: boolean;
  debugMode?: boolean;
  onSend: (text: string) => void;
  onClear: () => void;
  onToggleDebug: () => void;
}

const DEBUG_CLICKS = 5;
const DEBUG_CLICK_WINDOW_MS = 2500;

export function ChatPanel({
  messages,
  streaming,
  debugMode = false,
  onSend,
  onClear,
  onToggleDebug,
}: Props) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const clearClickCountRef = useRef(0);
  const clearClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (clearClickTimerRef.current) {
        clearTimeout(clearClickTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSend(input.trim());
    setInput("");
  };

  const handleClearClick = () => {
    clearClickCountRef.current += 1;

    if (clearClickTimerRef.current) {
      clearTimeout(clearClickTimerRef.current);
    }
    clearClickTimerRef.current = setTimeout(() => {
      clearClickCountRef.current = 0;
    }, DEBUG_CLICK_WINDOW_MS);

    if (clearClickCountRef.current >= DEBUG_CLICKS) {
      clearClickCountRef.current = 0;
      if (clearClickTimerRef.current) {
        clearTimeout(clearClickTimerRef.current);
        clearClickTimerRef.current = null;
      }
      onToggleDebug();
      return;
    }

    onClear();
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold text-slate-800">对话</h2>
          {debugMode && (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 border border-amber-200">
              调试模式
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleClearClick}
          className={`text-xs hover:text-slate-700 ${
            debugMode ? "text-amber-600 font-medium" : "text-slate-500"
          }`}
        >
          清空历史
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
        {messages.length === 0 && (
          <p className="text-slate-400 text-sm text-center py-8">
            试试：「列出所有项目」「帮我把学习计划拆解成子任务」「今天做什么」
          </p>
        )}
        {messages.map((msg, i) => {
          const isUser = msg.role === "user";
          const isEmptyAssistant =
            !isUser && !msg.content && streaming && i === messages.length - 1;

          return (
            <div
              key={i}
              className={`flex ${isUser ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                  isUser
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-800"
                }`}
              >
                {isEmptyAssistant ? (
                  <span className="text-slate-400">...</span>
                ) : msg.content ? (
                  <MarkdownContent
                    content={msg.content}
                    variant={isUser ? "user" : "assistant"}
                  />
                ) : null}
                {(debugMode || msg.toolCalls?.length) &&
                  msg.toolCalls?.map((tc, j) => (
                    <details key={j} className="mt-2 text-xs opacity-80" open={debugMode}>
                      <summary className="cursor-pointer">工具: {tc.name}</summary>
                      <pre className="mt-1 overflow-x-auto text-[10px] whitespace-pre-wrap">
                        {JSON.stringify(tc.args, null, 2)}
                      </pre>
                      {tc.result !== undefined && (
                        <pre className="mt-1 overflow-x-auto text-[10px] max-h-32 whitespace-pre-wrap">
                          {JSON.stringify(tc.result, null, 2)}
                        </pre>
                      )}
                    </details>
                  ))}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="p-4 border-t border-slate-100">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入消息..."
            disabled={streaming}
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={streaming || !input.trim()}
            className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg disabled:opacity-50 hover:bg-indigo-700"
          >
            发送
          </button>
        </div>
      </form>
    </div>
  );
}
