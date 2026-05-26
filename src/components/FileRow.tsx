import type { FileEntry } from "../state/store";

const LABELS: Record<FileEntry["status"], string> = {
  pending: "待機中",
  running: "処理中",
  done: "完了",
  error: "エラー",
  cancelled: "中断済み",
};

const STATUS_CLASS: Record<FileEntry["status"], string> = {
  pending: "text-zinc-500",
  running: "text-blue-600",
  done: "text-green-600",
  error: "text-red-600",
  cancelled: "text-zinc-500",
};

interface Props {
  file: FileEntry;
  onPreview: (file: FileEntry) => void;
  onCancel: (id: string) => void;
}

export function FileRow({ file, onPreview, onCancel }: Props) {
  const showProgress = file.status === "running";
  const clickable = file.status === "done";

  return (
    <div
      className={`flex items-center gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 ${
        clickable ? "cursor-pointer hover:bg-zinc-50" : ""
      }`}
      onClick={() => clickable && onPreview(file)}
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-zinc-900">
          {file.inputName}
        </div>
        {showProgress && (
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-zinc-100">
            <div
              className="h-full bg-blue-500 transition-all"
              style={{ width: `${file.percent}%` }}
            />
          </div>
        )}
        {file.status === "error" && file.errorMessage && (
          <div className="mt-1 text-xs text-red-600">{file.errorMessage}</div>
        )}
      </div>
      <div className={`shrink-0 text-xs ${STATUS_CLASS[file.status]}`}>
        {LABELS[file.status]}
        {showProgress && (
          <span className="ml-1 tabular-nums">
            {Math.round(file.percent)}%
          </span>
        )}
      </div>
      {file.status === "running" && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onCancel(file.id);
          }}
          className="shrink-0 rounded border border-zinc-300 px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100"
        >
          中断
        </button>
      )}
    </div>
  );
}
