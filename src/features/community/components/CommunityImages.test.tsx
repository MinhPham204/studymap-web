import "../editor-test-utils";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PostComposer from "./PostComposer";
import { storageService } from "../../../service/storage.service";
import { validateCommunityImage, MAX_COMMUNITY_IMAGE_BYTES } from "../community-images";
import { communitySubmitHtml, communityDisplayHtml, sanitizeCommunityHtml } from "../sanitizeCommunityHtml";
vi.mock("../../../constants/api-config",()=>({API_BACKEND_CONFIG:{BASE_URL:"https://gateway.test"}}));
vi.mock("../../../service/storage.service",()=>({storageService:{upload:vi.fn(),getAccessUrl:(id:string)=>`/storage/file/${id}/access`}}));
vi.mock("../../../service/roadmap.service",()=>({RoadmapService:{getPublicRoadmaps:vi.fn()}}));
const id="6aef5fbe02b495ed44bf8249",path=`/storage/file/${id}/access`;
const initial={title:"Title",body:"Text",postType:"POST" as const};
it("modal/editor file drops are prevented and use image pipeline once",async()=>{
 render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);const modal=screen.getByRole("dialog");
 const drop=new Event("drop",{bubbles:true,cancelable:true});Object.defineProperty(drop,"dataTransfer",{value:{files:[file()],types:["Files"]}});
 fireEvent(screen.getByRole("textbox",{name:"Content"}),drop);expect(drop.defaultPrevented).toBe(true);await waitFor(()=>expect(storageService.upload).toHaveBeenCalledTimes(1));
 const second=new Event("drop",{bubbles:true,cancelable:true});Object.defineProperty(second,"dataTransfer",{value:{files:[file()],types:["Files"]}});fireEvent(modal,second);expect(second.defaultPrevented).toBe(true);await waitFor(()=>expect(storageService.upload).toHaveBeenCalledTimes(2));
});
it("clipboard files use the same pipeline and reject invalid files",async()=>{
 render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);const box=screen.getByRole("textbox",{name:"Content"});
 const paste=new Event("paste",{bubbles:true,cancelable:true});Object.defineProperty(paste,"clipboardData",{value:{files:[file()],items:[]}});fireEvent(box,paste);expect(paste.defaultPrevented).toBe(true);await waitFor(()=>expect(storageService.upload).toHaveBeenCalledOnce());
 fireEvent.paste(box,{clipboardData:{files:[new File(["x"],"bad.svg",{type:"image/svg+xml"})],items:[]}});await screen.findByText(/matching file extension/);expect(storageService.upload).toHaveBeenCalledOnce();
});
it("copying app gateway HTML keeps images but external images are removed",()=>{
 const copied=communityDisplayHtml(communitySubmitHtml(`<p>x</p><img src="https://gateway.test${path}"><img src="https://evil.test/x.png">`));
 expect(copied).toContain(`https://gateway.test${path}`);expect(copied).not.toContain("evil.test");
 render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);const input=screen.getByLabelText("Choose images");expect(input.className).toContain("community-file-input");expect(screen.getByRole("button",{name:"Choose images"})).toBeTruthy();
});
const uploaded={code:1000,result:{fileId:id}};
const file=()=>new File(["image"],"photo.PNG",{type:"image/png"});
beforeEach(()=>{vi.mocked(storageService.upload).mockReset();vi.mocked(storageService.upload).mockResolvedValue(uploaded as never);});
afterEach(cleanup);
it.each([["a.png","image/png"],["a.jpg","image/jpeg"],["a.JPEG","image/jpeg"],["a.webp","image/webp"]])("accepts MIME-extension pair %s",(name,type)=>expect(validateCommunityImage(new File(["x"],name,{type}))).toBeNull());
it.each([["a.svg","image/svg+xml"],["a.png","image/jpeg"],["a.exe","image/png"],["a.jpg",""]])("rejects MIME-extension mismatch %s",(name,type)=>expect(validateCommunityImage(new File(["x"],name,{type}))).not.toBeNull());
it("accepts exact 5MB and rejects above it",()=>{const image=file();Object.defineProperty(image,"size",{value:MAX_COMMUNITY_IMAGE_BYTES,configurable:true});expect(validateCommunityImage(image)).toBeNull();Object.defineProperty(image,"size",{value:MAX_COMMUNITY_IMAGE_BYTES+1});expect(validateCommunityImage(image)).not.toBeNull();});
it("toolbar opens same chooser and drop reserves pending slots before upload resolves",()=>{
 vi.mocked(storageService.upload).mockImplementation(()=>new Promise(()=>{}));render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);
 const picker=screen.getByLabelText("Choose images") as HTMLInputElement,click=vi.spyOn(picker,"click");fireEvent.click(screen.getByRole("button",{name:"Image"}));expect(click).toHaveBeenCalledOnce();
 fireEvent.drop(screen.getByRole("region",{name:"Images (optional)"}),{dataTransfer:{files:Array.from({length:6},()=>file())}});
 expect(storageService.upload).toHaveBeenCalledTimes(5);expect(screen.getByText("A post can contain at most 5 images.")).toBeTruthy();
 expect((screen.getByRole("button",{name:"Post"}) as HTMLButtonElement).disabled).toBe(true);
});
it("renders saved image through gateway and submits only relative src without duplicate base",async()=>{
 const save=vi.fn().mockResolvedValue(undefined);render(<PostComposer initial={{...initial,bodyFormat:"HTML",body:`<p>Text</p><img src="${path}">`}} onSubmit={save}/>);
 const box=screen.getByRole("textbox",{name:"Content"});expect(box.querySelector("img")?.getAttribute("src")).toBe(`https://gateway.test${path}`);
 fireEvent.click(screen.getByRole("button",{name:"Post"}));await waitFor(()=>expect(save).toHaveBeenCalled());const body=save.mock.calls[0][0].body;
 expect(body).toContain(path);expect(body).not.toContain("https://gateway.test");expect(communityDisplayHtml(body)).not.toContain("https://gateway.testhttps://gateway.test");
});
it("keeps canonical sanitizer strict while normalizing only exact gateway img sources",()=>{
 expect(sanitizeCommunityHtml(`<p>x</p><img src="https://gateway.test${path}">`)).not.toContain("<img");
 expect(communitySubmitHtml(`<p>x</p><img src="https://gateway.test${path}">`)).toContain(`src="${path}"`);
 for(const src of [`https://gateway.test.evil${path}`,`https://gateway.test${path}?x=1`,`https://gateway.test${path}#x`,`https://gateway.test/storage/../file/${id}/access`,`data:image/png;base64,AA`])expect(communitySubmitHtml(`<p>x</p><img src="${src}">`)).not.toContain("<img");
});
it("blocks pending/error uploads, retries only failed item, and never sends roadmapId",async()=>{
 let reject!:(error:Error)=>void;vi.mocked(storageService.upload).mockImplementationOnce(()=>new Promise((_resolve,fail)=>{reject=fail;}));
 const save=vi.fn();render(<PostComposer initial={initial} onSubmit={save}/>);fireEvent.change(screen.getByLabelText("Choose images"),{target:{files:[file()]}});
 expect(screen.getByText("Uploading...")).toBeTruthy();expect((screen.getByRole("button",{name:"Post"}) as HTMLButtonElement).disabled).toBe(true);
 await act(async()=>{reject(Error("offline"));});await screen.findByText(/Upload failed/);expect((screen.getByRole("button",{name:"Post"}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByText("Retry"));await waitFor(()=>expect(screen.queryByText("Uploading...")).toBeNull());
 expect(storageService.upload).toHaveBeenCalledTimes(2);expect(vi.mocked(storageService.upload).mock.calls.every(args=>args.slice(1,4).every(value=>value===undefined)&&args[4]==="COMMUNITY")).toBe(true);
 expect(screen.getByRole("textbox",{name:"Content"}).querySelector("img")?.getAttribute("src")).toBe(`https://gateway.test${path}`);
 expect((screen.getByRole("button",{name:"Post"}) as HTMLButtonElement).disabled).toBe(false);
});
it("rejects UUID fileId, keeps Post locked until failed upload is removed",async()=>{
 vi.mocked(storageService.upload).mockResolvedValue({code:1000,result:{fileId:"550e8400-e29b-41d4-a716-446655440000"}} as never);
 render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);fireEvent.change(screen.getByLabelText("Choose images"),{target:{files:[file()]}});
 await screen.findByText("Upload failed");expect((screen.getByRole("button",{name:"Post"}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(screen.getByRole("button",{name:"Remove upload photo.PNG"}));expect((screen.getByRole("button",{name:"Post"}) as HTMLButtonElement).disabled).toBe(false);
});
it("retries only the failed file without reuploading successful images",async()=>{
 vi.mocked(storageService.upload).mockResolvedValueOnce(uploaded as never).mockRejectedValueOnce(Error("offline")).mockResolvedValueOnce({code:1000,result:{fileId:"6aef5fbe02b495ed44bf8250"}} as never);
 render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);fireEvent.change(screen.getByLabelText("Choose images"),{target:{files:[new File(["x"],"a.png",{type:"image/png"}),new File(["x"],"b.png",{type:"image/png"})]}});
 await screen.findByText(/Upload failed/);fireEvent.click(screen.getByText("Retry"));await waitFor(()=>expect(screen.getByRole("textbox",{name:"Content"}).querySelectorAll("img")).toHaveLength(2));
 expect(vi.mocked(storageService.upload).mock.calls.map(args=>args[0].name)).toEqual(["a.png","b.png","b.png"]);
});
it("limits existing plus pending to five and removal changes editor document",async()=>{
 render(<PostComposer initial={{...initial,bodyFormat:"HTML",body:`<p>Text</p>${`<img src="${path}">`.repeat(5)}`}} onSubmit={vi.fn()}/>);
 fireEvent.change(screen.getByLabelText("Choose images"),{target:{files:[file()]}});expect(storageService.upload).not.toHaveBeenCalled();expect(screen.getByText("A post can contain at most 5 images.")).toBeTruthy();
 fireEvent.click(screen.getAllByRole("button",{name:/Remove image/})[0]);expect(screen.getByRole("textbox",{name:"Content"}).querySelectorAll("img")).toHaveLength(4);
 fireEvent.change(screen.getByLabelText("Choose images"),{target:{files:[file()]}});await waitFor(()=>expect(screen.getByRole("textbox",{name:"Content"}).querySelectorAll("img")).toHaveLength(5));
});
it("ignores upload completion after modal unmount and validates before any upload",async()=>{
 let finish!:(value:unknown)=>void;vi.mocked(storageService.upload).mockImplementation(()=>new Promise(resolve=>{finish=resolve as (value:unknown)=>void;}));
 const view=render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);fireEvent.change(screen.getByLabelText("Choose images"),{target:{files:[new File(["x"],"bad.svg",{type:"image/svg+xml"})]}});expect(storageService.upload).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText("Choose images"),{target:{files:[file()]}});view.unmount();render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);await act(async()=>{finish(uploaded);});expect(screen.getByRole("textbox",{name:"Content"}).querySelector("img")).toBeNull();
});
