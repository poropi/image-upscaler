import { create } from "zustand";
import type { Model, Scale } from "../lib/tauri";

export type FileStatus =
  | "pending"
  | "running"
  | "done"
  | "error"
  | "cancelled";

export interface FileEntry {
  id: string;
  inputPath: string;
  inputName: string;
  outputPath?: string;
  status: FileStatus;
  percent: number;
  errorMessage?: string;
}

export interface Settings {
  scale: Scale;
  model: Model;
}

interface State {
  files: FileEntry[];
  settings: Settings;
  addFiles: (paths: string[]) => void;
  removeFile: (id: string) => void;
  clearAll: () => void;
  setStatus: (id: string, status: FileStatus) => void;
  setProgress: (id: string, percent: number) => void;
  markDone: (id: string, outputPath: string) => void;
  markError: (id: string, message: string) => void;
  setScale: (scale: Scale) => void;
  setModel: (model: Model) => void;
  cancelAll: () => void;
}

const initial: Pick<State, "files" | "settings"> = {
  files: [],
  settings: { scale: 4, model: "realesrgan-x4plus" },
};

function basename(p: string): string {
  const parts = p.split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

function clampPercent(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export const useAppStore = create<State>((set, get) => ({
  ...initial,

  addFiles: (paths) => {
    const existing = new Set(get().files.map((f) => f.inputPath));
    const additions: FileEntry[] = paths
      .filter((p) => !existing.has(p))
      .map((p) => ({
        id: crypto.randomUUID(),
        inputPath: p,
        inputName: basename(p),
        status: "pending",
        percent: 0,
      }));
    if (additions.length === 0) return;
    set({ files: [...get().files, ...additions] });
  },

  removeFile: (id) =>
    set({ files: get().files.filter((f) => f.id !== id) }),

  clearAll: () => set({ files: [] }),

  setStatus: (id, status) =>
    set({
      files: get().files.map((f) =>
        f.id === id ? { ...f, status } : f
      ),
    }),

  setProgress: (id, percent) =>
    set({
      files: get().files.map((f) =>
        f.id === id ? { ...f, percent: clampPercent(percent) } : f
      ),
    }),

  markDone: (id, outputPath) =>
    set({
      files: get().files.map((f) =>
        f.id === id
          ? { ...f, status: "done", outputPath, percent: 100 }
          : f
      ),
    }),

  markError: (id, message) =>
    set({
      files: get().files.map((f) =>
        f.id === id
          ? { ...f, status: "error", errorMessage: message }
          : f
      ),
    }),

  setScale: (scale) => set({ settings: { ...get().settings, scale } }),
  setModel: (model) => set({ settings: { ...get().settings, model } }),

  cancelAll: () =>
    set({
      files: get().files.map((f) =>
        f.status === "pending" || f.status === "running"
          ? { ...f, status: "cancelled" }
          : f
      ),
    }),
}));
