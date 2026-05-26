import { useEffect, useRef, useState } from "react";
import { useAppStore } from "../state/store";
import {
  cancelUpscale,
  onProgress,
  upscaleImage,
} from "../lib/tauri";

export function ActionBar() {
  const files = useAppStore((s) => s.files);
  const settings = useAppStore((s) => s.settings);
  const setStatus = useAppStore((s) => s.setStatus);
  const setProgress = useAppStore((s) => s.setProgress);
  const markDone = useAppStore((s) => s.markDone);
  const markError = useAppStore((s) => s.markError);
  const cancelAll = useAppStore((s) => s.cancelAll);

  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    (async () => {
      unlisten = await onProgress(({ file_id, percent }) => {
        setProgress(file_id, percent);
      });
    })();
    return () => {
      unlisten?.();
    };
  }, [setProgress]);

  const pendingCount = files.filter((f) => f.status === "pending").length;
  const runningCount = files.filter((f) => f.status === "running").length;

  const handleStart = async () => {
    if (running) return;
    setRunning(true);
    stopRef.current = false;

    try {
      while (!stopRef.current) {
        const next = useAppStore
          .getState()
          .files.find((f) => f.status === "pending");
        if (!next) break;

        setStatus(next.id, "running");
        setProgress(next.id, 0);
        try {
          const outputPath = await upscaleImage({
            fileId: next.id,
            inputPath: next.inputPath,
            scale: settings.scale,
            model: settings.model,
          });
          // If user cancelled meanwhile, store will already be 'cancelled'
          const fresh = useAppStore
            .getState()
            .files.find((f) => f.id === next.id);
          if (fresh?.status === "cancelled") continue;
          markDone(next.id, outputPath);
        } catch (e) {
          const fresh = useAppStore
            .getState()
            .files.find((f) => f.id === next.id);
          if (fresh?.status === "cancelled") continue;
          markError(next.id, String(e));
        }
      }
    } finally {
      setRunning(false);
    }
  };

  const handleCancelAll = async () => {
    stopRef.current = true;
    const inFlight = useAppStore
      .getState()
      .files.filter((f) => f.status === "running");
    await Promise.all(
      inFlight.map((f) =>
        cancelUpscale(f.id).catch(() => undefined)
      )
    );
    cancelAll();
  };

  const startDisabled = running || pendingCount === 0;

  return (
    <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-3">
      <div className="text-sm text-zinc-600">
        {pendingCount > 0 && (
          <span>{pendingCount} 件 待機中</span>
        )}
        {runningCount > 0 && (
          <span className="ml-2 text-blue-600">{runningCount} 件 処理中</span>
        )}
      </div>
      <div className="flex gap-2">
        <button
          onClick={handleCancelAll}
          disabled={!running && runningCount === 0 && pendingCount === 0}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
        >
          すべて中断
        </button>
        <button
          onClick={handleStart}
          disabled={startDisabled}
          className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40"
        >
          アップスケール開始
        </button>
      </div>
    </div>
  );
}
