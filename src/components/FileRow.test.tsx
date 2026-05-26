import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FileRow } from "./FileRow";

const base = {
  id: "1",
  inputPath: "/a/photo.jpg",
  inputName: "photo.jpg",
  percent: 0,
};

describe("FileRow", () => {
  it("shows pending label", () => {
    render(
      <FileRow file={{ ...base, status: "pending" }} onPreview={() => {}} onCancel={() => {}} />
    );
    expect(screen.getByText("photo.jpg")).toBeInTheDocument();
    expect(screen.getByText("待機中")).toBeInTheDocument();
  });

  it("shows running percent", () => {
    render(
      <FileRow
        file={{ ...base, status: "running", percent: 42.5 }}
        onPreview={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByText(/42/)).toBeInTheDocument();
  });

  it("shows done status with output", () => {
    render(
      <FileRow
        file={{ ...base, status: "done", percent: 100, outputPath: "/a/photo_x4.png" }}
        onPreview={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByText("完了")).toBeInTheDocument();
  });

  it("shows error message", () => {
    render(
      <FileRow
        file={{ ...base, status: "error", errorMessage: "GPU init failed" }}
        onPreview={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByText(/GPU init failed/)).toBeInTheDocument();
  });
});
