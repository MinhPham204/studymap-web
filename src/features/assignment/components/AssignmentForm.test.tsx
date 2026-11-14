import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AssignmentForm from "./AssignmentForm";

describe("AssignmentForm schedule fields", () => {
  it("does not ask for Start or End dates when creating or editing an asset", async () => {
    render(<AssignmentForm onSubmit={vi.fn()} onCancel={vi.fn()} initialData={{
      title: "Legacy assignment", description: "Instructions", type: "text", startDate: "2024-01-01", endDate: "2024-02-01", visibility: "visible",
    }} isEditing/>);
    await waitFor(() => {
      expect(screen.queryByLabelText("Starts")).toBeNull();
      expect(screen.queryByLabelText("Ends")).toBeNull();
    });
  });
});
