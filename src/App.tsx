import { useState } from "react";
import type { FileEntry } from "./state/store";
import { DropZone } from "./components/DropZone";
import { FileList } from "./components/FileList";
import { SettingsPanel } from "./components/SettingsPanel";
import { ActionBar } from "./components/ActionBar";
import { PreviewModal } from "./components/PreviewModal";

function App() {
  const [preview, setPreview] = useState<FileEntry | null>(null);

  return (
    <div className="min-h-screen bg-zinc-100 p-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-zinc-900">imageUpscaling</h1>
          <p className="text-sm text-zinc-500">
            Real-ESRGAN による画像高解像度化
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_280px]">
          <div className="flex flex-col gap-4">
            <DropZone />
            <FileList onPreview={setPreview} />
          </div>
          <div className="flex flex-col gap-4">
            <SettingsPanel />
            <ActionBar />
          </div>
        </div>
      </div>

      <PreviewModal file={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

export default App;
