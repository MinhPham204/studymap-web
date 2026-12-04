import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import RoadmapKitModal from "./RoadmapKitModal";

vi.mock("./RoadmapKitPanel", () => ({
  default: ({ onClose }: { onClose: () => void }) => <div><h2 id="roadmap-kit-title">Roadmap Kit</h2><button type="button" onClick={onClose}>Close kit</button><button type="button">Add activity</button></div>,
}));

afterEach(() => { document.body.innerHTML = ""; });

describe("RoadmapKitModal", () => {
  it("opens as a named modal and returns to the editor after Escape", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return <><button type="button" onClick={() => setOpen(true)}>Roadmap Kit trigger</button>{open && <RoadmapKitModal roadmapId="roadmap-1" onClose={() => setOpen(false)} />}</>;
    }
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "Roadmap Kit trigger" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Roadmap Kit" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Roadmap Kit" })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Roadmap Kit trigger" })));
  });

  it("blocks canvas-facing backdrop events and closes only on its own backdrop", async () => {
    const onClose = vi.fn();
    render(<RoadmapKitModal roadmapId="roadmap-1" onClose={onClose} />);
    const overlay = document.body.querySelector(".fixed.inset-0");
    expect(overlay).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole("button", { name: "Add activity" }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.mouseDown(overlay!);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
