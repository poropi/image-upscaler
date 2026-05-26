import { useAppStore } from "../state/store";
import type { Model, Scale } from "../lib/tauri";

const SCALES: Scale[] = [2, 4];
const MODELS: { value: Model; label: string }[] = [
  { value: "realesrgan-x4plus", label: "一般" },
  { value: "realesrgan-x4plus-anime", label: "アニメ" },
];

export function SettingsPanel() {
  const settings = useAppStore((s) => s.settings);
  const setScale = useAppStore((s) => s.setScale);
  const setModel = useAppStore((s) => s.setModel);

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-4">
      <div>
        <div className="mb-2 text-sm font-medium text-zinc-700">倍率</div>
        <div className="inline-flex rounded-lg border border-zinc-200 p-0.5">
          {SCALES.map((s) => (
            <button
              key={s}
              onClick={() => setScale(s)}
              className={`px-3 py-1 text-sm rounded-md ${
                settings.scale === s
                  ? "bg-blue-600 text-white"
                  : "text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-2 text-sm font-medium text-zinc-700">モデル</div>
        <div className="inline-flex rounded-lg border border-zinc-200 p-0.5">
          {MODELS.map((m) => (
            <button
              key={m.value}
              onClick={() => setModel(m.value)}
              className={`px-3 py-1 text-sm rounded-md ${
                settings.model === m.value
                  ? "bg-blue-600 text-white"
                  : "text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
