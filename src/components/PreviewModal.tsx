import { useRef, useState } from "react";
import type { FileEntry } from "../state/store";
import { toAssetUrl } from "../lib/tauri";

interface Props {
  file: FileEntry | null;
  onClose: () => void;
}

export function PreviewModal({ file, onClose }: Props) {
  const [position, setPosition] = useState(50);
  const dragging = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  if (!file || !file.outputPath) return null;

  const beforeUrl = toAssetUrl(file.inputPath);
  const afterUrl = toAssetUrl(file.outputPath);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6"
      onClick={onClose}
    >
      <div
        className="relative max-h-full max-w-5xl overflow-hidden rounded-xl bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2">
          <div className="text-sm text-zinc-700">{file.inputName}</div>
          <button
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100"
          >
            閉じる
          </button>
        </div>
        <div
          ref={containerRef}
          className="relative select-none overflow-hidden"
          style={{ width: "min(80vw, 1024px)", height: "min(70vh, 720px)" }}
          onMouseDown={(e) => {
            dragging.current = true;
            updateFromClientX(e.clientX);
          }}
          onMouseMove={(e) => dragging.current && updateFromClientX(e.clientX)}
          onMouseUp={() => (dragging.current = false)}
          onMouseLeave={() => (dragging.current = false)}
        >
          <img
            src={afterUrl}
            alt="after"
            className="absolute inset-0 h-full w-full object-contain"
          />
          <div
            className="absolute inset-y-0 left-0 overflow-hidden"
            style={{ width: `${position}%` }}
          >
            <img
              src={beforeUrl}
              alt="before"
              className="absolute inset-0 h-full object-contain"
              style={{ width: `${(100 / position) * 100}%`, maxWidth: "none" }}
            />
          </div>
          <div
            className="absolute inset-y-0 w-0.5 bg-white shadow"
            style={{ left: `${position}%` }}
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white p-2 shadow ring-1 ring-zinc-300">
              <span className="text-xs text-zinc-600">⇔</span>
            </div>
          </div>
          <div className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
            Before
          </div>
          <div className="absolute right-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
            After
          </div>
        </div>
      </div>
    </div>
  );
}
