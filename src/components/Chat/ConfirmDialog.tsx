interface Props {
  confirmation: {
    id: string;
    description: string;
    toolName: string;
  };
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ confirmation, onConfirm, onCancel }: Props) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 max-w-md mx-4">
        <h3 className="font-semibold text-slate-800 mb-2">确认操作</h3>
        <p className="text-sm text-slate-600 mb-1">{confirmation.description}</p>
        <p className="text-xs text-slate-400 mb-4">工具: {confirmation.toolName}</p>
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700"
          >
            确认执行
          </button>
        </div>
      </div>
    </div>
  );
}
