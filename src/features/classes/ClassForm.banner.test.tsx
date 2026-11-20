import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ClassForm from "./ClassForm";
import { CLASS_BANNERS, classBanner } from "./class-banners";

afterEach(cleanup);

it("submits selected banner and retains selection across busy state", () => {
  const save = vi.fn().mockResolvedValue(undefined);
  const { rerender } = render(<ClassForm busy={false} onSave={save} onCancel={() => {}} />);
  expect(screen.getAllByRole("radio")).toHaveLength(8);
  fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "Biology" } });
  fireEvent.click(screen.getByRole("radio", { name: "Natural Sciences" }));
  fireEvent.click(screen.getByRole("button", { name: "Save class" }));
  expect(save).toHaveBeenCalledWith({ name: "Biology", description: "", bannerId: "natural-sciences" });
  rerender(<ClassForm busy={true} onSave={save} onCancel={() => {}} />);
  expect(screen.getByRole("radio", { name: /Natural Sciences/ }).matches(":disabled")).toBe(true);
  rerender(<ClassForm busy={false} onSave={save} onCancel={() => {}} />);
  expect((screen.getByRole("radio", { name: /Natural Sciences/ }) as HTMLInputElement).checked).toBe(true);
});

it("uses the selected banner and stable fallback for unsupported or absent IDs", () => {
  for (const banner of CLASS_BANNERS) expect(classBanner("class-a", banner.id)).toBe(banner);
  expect(classBanner("class-a", "unsupported")).toBe(classBanner("class-a"));
  expect(classBanner("class-a")).toBe(classBanner("class-a"));
  expect(new Set(CLASS_BANNERS.map(banner => banner.id)).size).toBe(8);
});
