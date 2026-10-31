import { beforeEach, expect, it, vi } from "vitest";
import axios from "../../../service/axios-instance";
import { publicationApi } from "./knowledge-check-publication-api";
import type { KnowledgeCheckDraft } from "./knowledge-check-draft";
vi.mock("../../../service/axios-instance",()=>({default:{post:vi.fn(),get:vi.fn()}}));
beforeEach(()=>{vi.resetAllMocks();});
it("uses authenticated B1 endpoints and exact edit revision without browser owner",async()=>{
 vi.mocked(axios.post).mockResolvedValue({code:1000,result:{id:"p"}});const draft:KnowledgeCheckDraft={id:"d/1",editRevision:4,source:{roadmapId:"r",nodeId:"n",kind:"DRAFT",revision:"rev"},items:[]};
 await publicationApi.approve(draft);expect(axios.post).toHaveBeenCalledWith("/roadmap/api/v1/knowledge-check/drafts/d%2F1/approve",{editRevision:4});
 const settings={title:"Java",durationMinutes:null,maxAttempts:null,quizRequired:false,flashcardRequired:null};await publicationApi.publish(draft,settings);expect(axios.post).toHaveBeenLastCalledWith("/roadmap/api/v1/knowledge-check/drafts/d%2F1/publish",{editRevision:4,settings});
 vi.mocked(axios.get).mockResolvedValue({code:1000,result:[]});await publicationApi.list("r","n");expect(axios.get).toHaveBeenCalledWith("/roadmap/api/v1/knowledge-check/publications",{params:{roadmapId:"r",nodeId:"n"}});
});
