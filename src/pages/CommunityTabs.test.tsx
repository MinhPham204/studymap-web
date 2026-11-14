import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import CommunityPage from "./CommunityPage";
vi.mock("../features/community/components/CommunityFeed", () => ({
    default: ({ showHeader }: { showHeader?: boolean }) => <div>{showHeader ? <h1>Community</h1> : null}<p>Discussion feed</p></div>,
}));
afterEach(cleanup);
it.each(["/community", "/community?tab=discussions&other=1", "/community?tab=roadmaps"])("Community always shows the discussion feed with its header at %s", path => {
    render(<MemoryRouter initialEntries={[path]}><CommunityPage /></MemoryRouter>);
    expect(screen.getByText("Discussion feed")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Community" })).toBeTruthy();
    expect(screen.queryByRole("tab")).toBeNull();
});
