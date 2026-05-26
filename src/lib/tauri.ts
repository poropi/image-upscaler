import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { convertFileSrc } from "@tauri-apps/api/core";

export type Model = "realesrgan-x4plus" | "realesrgan-x4plus-anime";
export type Scale = 2 | 4;

export interface ProgressEvent {
  file_id: string;
  percent: number;
}

export function upscaleImage(args: {
  fileId: string;
  inputPath: string;
  scale: Scale;
  model: Model;
}): Promise<string> {
  return invoke<string>("upscale_image", {
    fileId: args.fileId,
    inputPath: args.inputPath,
    scale: args.scale,
    model: args.model,
  });
}

export function cancelUpscale(fileId: string): Promise<void> {
  return invoke<void>("cancel_upscale", { fileId });
}

export function onProgress(
  handler: (e: ProgressEvent) => void
): Promise<UnlistenFn> {
  return listen<ProgressEvent>("upscale://progress", (event) =>
    handler(event.payload)
  );
}

export async function pickImages(): Promise<string[]> {
  const result = await openDialog({
    multiple: true,
    filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp"] }],
  });
  if (!result) return [];
  return Array.isArray(result) ? result : [result];
}

export function toAssetUrl(path: string): string {
  return convertFileSrc(path);
}
