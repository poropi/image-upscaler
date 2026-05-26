import { useEffect, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useAppStore } from "../state/store";
import { pickImages } from "../lib/tauri";

const ACCEPTED = /\.(png|jpe?g|webp)$/i;

export function DropZone() {
  const addFiles = useAppStore((s) => s.addFiles);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    let unlisten: UnlistenFn | undefined;
    (async () => {
      unlisten = await listen<{ paths: string[] }>(
        "tauri://drag-drop",
        (e) => {
          setHover(false);
          const paths = (e.payload?.paths ?? []).filter((p) =>
            ACCEPTED.test(p)
          );
          if (paths.length > 0) addFiles(paths);
        }
      );
    })();
    const unlistenEnter = listen("tauri://drag-enter", () => setHover(true));
    const unlistenLeave = listen("tauri://drag-leave", () => setHover(false));
    return () => {
      unlisten?.();
      void unlistenEnter.then((u) => u());
      void unlistenLeave.then((u) => u());
    };
  }, [addFiles]);

  const handlePick = async () => {
    const paths = await pickImages();
    if (paths.length > 0) addFiles(paths);
  };

  return (
    <div
      className={`rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
        hover
          ? "border-blue-400 bg-blue-50"
          : "border-zinc-300 bg-zinc-50"
      }`}
    >
      <p className="text-zinc-700">
        画像をドラッグ&ドロップ、または
      </p>
      <button
        onClick={handlePick}
        className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
      >
        ファイルを選択
      </button>
      <p className="mt-2 text-xs text-zinc-500">PNG / JPG / WebP に対応</p>
    </div>
  );
}
