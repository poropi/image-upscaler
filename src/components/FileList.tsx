import { useAppStore } from "../state/store";
import type { FileEntry } from "../state/store";
import { FileRow } from "./FileRow";
import { cancelUpscale } from "../lib/tauri";

interface Props {
  onPreview: (file: FileEntry) => void;
}

export function FileList({ onPreview }: Props) {
  const files = useAppStore((s) => s.files);
  const setStatus = useAppStore((s) => s.setStatus);

  if (files.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-200 p-6 text-center text-sm text-zinc-400">
        まだ画像が追加されていません
      </div>
    );
  }

  const handleCancel = async (id: string) => {
    try {
      await cancelUpscale(id);
    } catch {
      // ignore — process may have just finished
    } finally {
      setStatus(id, "cancelled");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {files.map((f) => (
        <FileRow key={f.id} file={f} onPreview={onPreview} onCancel={handleCancel} />
      ))}
    </div>
  );
}
