import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AddResourceModal from "./AddResource";

afterEach(cleanup);

describe("node resource authoring", () => {
  it("accepts an external http link with metadata and keyboard focusable controls", () => {
    const onSubmit = vi.fn();
    const onClose = vi.fn();
    render(<AddResourceModal open onClose={onClose} onSubmit={onSubmit} allowExternalUrl />);

    fireEvent.click(screen.getByRole("button", { name: "External URL" }));
    fireEvent.change(screen.getByLabelText("External URL"), { target: { value: "https://example.org/lesson" } });
    fireEvent.change(screen.getByPlaceholderText("Enter a name for this resource"), { target: { value: "Lesson link" } });
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));

    expect(onSubmit).toHaveBeenCalledWith({
      file: null,
      url: "https://example.org/lesson",
      title: "Lesson link",
      kind: "REFERENCE",
      purpose: "LESSON",
      required: true,
    });
    expect(screen.getByRole("button", { name: "Upload file" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("rejects non-http external protocols", () => {
    const onSubmit = vi.fn();
    render(<AddResourceModal open onClose={() => undefined} onSubmit={onSubmit} allowExternalUrl />);
    fireEvent.click(screen.getByRole("button", { name: "External URL" }));
    fireEvent.change(screen.getByLabelText("External URL"), { target: { value: "javascript:alert(1)" } });
    fireEvent.change(screen.getByPlaceholderText("Enter a name for this resource"), { target: { value: "Unsafe" } });
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("infers video resources from the selected file instead of defaulting to PDF", () => {
    const onSubmit = vi.fn();
    const { container } = render(<AddResourceModal open onClose={() => undefined} onSubmit={onSubmit} />);
    const file = new File(["video"], "intro.mp4", { type: "video/mp4" });
    const fileInput = container.querySelector('input[type="file"]');

    expect(fileInput).not.toBeNull();
    fireEvent.change(fileInput!, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Upload" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
      file,
      title: "intro",
      kind: "VIDEO",
      purpose: "LESSON",
      required: true,
    }));
  });
});
