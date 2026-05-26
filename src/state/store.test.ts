import { describe, it, expect, beforeEach } from "vitest";
import { useAppStore } from "./store";

beforeEach(() => {
  useAppStore.setState(useAppStore.getInitialState(), true);
});

describe("store: file operations", () => {
  it("adds files in pending state", () => {
    useAppStore.getState().addFiles(["/a/photo.jpg", "/a/anim.png"]);
    const files = useAppStore.getState().files;
    expect(files).toHaveLength(2);
    expect(files[0].status).toBe("pending");
    expect(files[0].inputPath).toBe("/a/photo.jpg");
    expect(files[0].inputName).toBe("photo.jpg");
    expect(files[0].percent).toBe(0);
  });

  it("dedupes by inputPath", () => {
    useAppStore.getState().addFiles(["/a/photo.jpg"]);
    useAppStore.getState().addFiles(["/a/photo.jpg", "/a/other.png"]);
    expect(useAppStore.getState().files).toHaveLength(2);
  });

  it("removes a file by id", () => {
    useAppStore.getState().addFiles(["/a/photo.jpg"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().removeFile(id);
    expect(useAppStore.getState().files).toHaveLength(0);
  });
});

describe("store: status transitions", () => {
  it("setStatus updates a single file", () => {
    useAppStore.getState().addFiles(["/a/x.png"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().setStatus(id, "running");
    expect(useAppStore.getState().files[0].status).toBe("running");
  });

  it("setProgress clamps to 0-100", () => {
    useAppStore.getState().addFiles(["/a/x.png"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().setProgress(id, 150);
    expect(useAppStore.getState().files[0].percent).toBe(100);
    useAppStore.getState().setProgress(id, -10);
    expect(useAppStore.getState().files[0].percent).toBe(0);
  });

  it("markDone sets status and outputPath", () => {
    useAppStore.getState().addFiles(["/a/x.png"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().markDone(id, "/a/x_x4.png");
    const f = useAppStore.getState().files[0];
    expect(f.status).toBe("done");
    expect(f.outputPath).toBe("/a/x_x4.png");
    expect(f.percent).toBe(100);
  });

  it("markError sets status and message", () => {
    useAppStore.getState().addFiles(["/a/x.png"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().markError(id, "boom");
    const f = useAppStore.getState().files[0];
    expect(f.status).toBe("error");
    expect(f.errorMessage).toBe("boom");
  });
});

describe("store: settings", () => {
  it("has default scale 4 and model realesrgan-x4plus", () => {
    const s = useAppStore.getState().settings;
    expect(s.scale).toBe(4);
    expect(s.model).toBe("realesrgan-x4plus");
  });

  it("setScale and setModel update settings", () => {
    useAppStore.getState().setScale(2);
    useAppStore.getState().setModel("realesrgan-x4plus-anime");
    const s = useAppStore.getState().settings;
    expect(s.scale).toBe(2);
    expect(s.model).toBe("realesrgan-x4plus-anime");
  });
});

describe("store: cancellation", () => {
  it("cancelAll marks pending → cancelled and running stays for caller to kill", () => {
    useAppStore.getState().addFiles(["/a/1.png", "/a/2.png", "/a/3.png"]);
    const [a, b, c] = useAppStore.getState().files.map((f) => f.id);
    useAppStore.getState().setStatus(a, "done");
    useAppStore.getState().setStatus(b, "running");
    useAppStore.getState().cancelAll();
    const files = useAppStore.getState().files;
    expect(files.find((f) => f.id === a)!.status).toBe("done");
    expect(files.find((f) => f.id === b)!.status).toBe("cancelled");
    expect(files.find((f) => f.id === c)!.status).toBe("cancelled");
  });
});
