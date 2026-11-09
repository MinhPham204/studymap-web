import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import CommunityPage from "./CommunityPage";
vi.mock("../features/community/components/TopicList",()=>({default:()=> <p>Discussion feed</p>}));
afterEach(cleanup);
it.each(['/community','/community?tab=discussions&other=1','/community?tab=roadmaps'])("Community always shows discussions at %s",path=>{render(<MemoryRouter initialEntries={[path]}><CommunityPage/></MemoryRouter>);expect(screen.getByText('Discussion feed')).toBeTruthy();expect(screen.getByRole('heading',{name:'Community'})).toBeTruthy();expect(screen.queryByRole('button',{name:'Roadmaps'})).toBeNull();expect(screen.queryByRole('heading',{name:'Public Roadmaps'})).toBeNull();});
