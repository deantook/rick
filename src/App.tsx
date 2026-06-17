import { useState } from "react";
import { ChatPanel } from "./components/Chat/ChatPanel";
import { ConfirmDialog } from "./components/Chat/ConfirmDialog";
import { DebugLogPanel } from "./components/Chat/DebugLogPanel";
import { SettingsPanel } from "./components/Settings/SettingsPanel";
import { useAgent } from "./hooks/useAgent";

type Tab = "chat" | "settings";

function App() {
  const [tab, setTab] = useState<Tab>("chat");
  const {
    messages,
    streaming,
    debugMode,
    requestLogs,
    pendingConfirmation,
    sendMessage,
    confirmAction,
    clearHistory,
    toggleDebugMode,
    clearRequestLogs,
    dismissConfirmation,
  } = useAgent();

  return (
    <div className="h-screen flex flex-col bg-slate-50">
      <header className="shrink-0 bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm">
            R
          </div>
          <h1 className="font-semibold text-slate-800">Rick · 滴答清单 Agent</h1>
        </div>
        <nav className="flex gap-1 bg-slate-100 rounded-lg p-1">
          {(
            [
              ["chat", "对话"],
              ["settings", "设置"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
                tab === id
                  ? "bg-white text-indigo-600 shadow-sm font-medium"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 p-4 min-h-0">
        {tab === "chat" && (
          <div
            className={`h-full mx-auto flex gap-4 min-h-0 ${
              debugMode ? "max-w-6xl" : "max-w-3xl"
            }`}
          >
            <div className={`min-h-0 ${debugMode ? "flex-1 min-w-0" : "w-full"}`}>
              <ChatPanel
                messages={messages}
                streaming={streaming}
                debugMode={debugMode}
                onSend={sendMessage}
                onClear={clearHistory}
                onToggleDebug={toggleDebugMode}
              />
            </div>
            {debugMode && (
              <div className="w-[420px] shrink-0 min-h-0 hidden md:block">
                <DebugLogPanel
                  logs={requestLogs}
                  onClear={clearRequestLogs}
                  onClose={toggleDebugMode}
                />
              </div>
            )}
          </div>
        )}
        {debugMode && tab === "chat" && (
          <div className="mt-4 max-w-6xl mx-auto md:hidden h-64 min-h-0">
            <DebugLogPanel
              logs={requestLogs}
              onClear={clearRequestLogs}
              onClose={toggleDebugMode}
            />
          </div>
        )}
        {tab === "settings" && <SettingsPanel />}
      </main>

      {pendingConfirmation && (
        <ConfirmDialog
          confirmation={pendingConfirmation}
          onConfirm={() => confirmAction(pendingConfirmation.id)}
          onCancel={() => dismissConfirmation()}
        />
      )}
    </div>
  );
}

export default App;
