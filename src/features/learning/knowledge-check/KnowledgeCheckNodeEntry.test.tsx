import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import KnowledgeCheckNodeEntry from "./KnowledgeCheckNodeEntry";
import { knowledgeCheckApi } from "./knowledge-check-api";
import { KnowledgeCheckClientError } from "./knowledge-check-draft";
vi.mock("./knowledge-check-api", () => ({ knowledgeCheckApi: { source: vi.fn() } }));
vi.mock("./knowledge-check-sync", () => ({ ensureNodePersisted: vi.fn().mockResolvedValue(undefined) }));
import { ensureNodePersisted } from "./knowledge-check-sync";
afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); vi.mocked(knowledgeCheckApi.source).mockResolvedValue({ roadmapId:"r",nodeId:"n",kind:"DRAFT",revision:"rev" }); });
const mount=()=>render(<KnowledgeCheckNodeEntry roadmapId="r" nodeId="n" contextKey="teacher" nodeContent="saved" />);
it("opens a separate workspace with source preselected and no inline editor", async()=>{
 mount(); const link=await screen.findByRole("link",{name:/Mở Learning materials/});
 expect(link.getAttribute("href")).toBe("/materials?roadmapId=r&nodeId=n"); expect(link.getAttribute("target")).toBe("_blank");
 expect(ensureNodePersisted).toHaveBeenCalledWith(expect.anything(),"saved"); expect(screen.queryByText("Difficulty")).toBeNull();
});
it("does not expose entry when ownership is rejected",async()=>{
 vi.mocked(knowledgeCheckApi.source).mockRejectedValue(new KnowledgeCheckClientError("FORBIDDEN")); mount();
 await waitFor(()=>expect(screen.queryByRole("status")).toBeNull()); expect(screen.queryByRole("link")).toBeNull();
});
it("keeps link hidden until persisted HTML gate succeeds",async()=>{
 vi.mocked(ensureNodePersisted).mockRejectedValueOnce(new KnowledgeCheckClientError("SOURCE_CHANGED")); mount();
 await screen.findByRole("alert"); expect(screen.queryByRole("link")).toBeNull(); fireEvent.click(screen.getByRole("button",{name:"Thử tải lại nguồn"})); await screen.findByRole("link");
});
