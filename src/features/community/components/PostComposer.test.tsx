import { setEditorHtml } from "../editor-test-utils";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Editor } from "@tiptap/core";
import { RoadmapService } from "../../../service/roadmap.service";
import PostComposer from "./PostComposer";
vi.mock("../../../service/roadmap.service", () => ({RoadmapService:{getPublicRoadmaps:vi.fn()}}));
afterEach(cleanup);
const initial = {title:"Title",body:"AB",postType:"POST" as const};
const editor = () => (screen.getByRole("textbox",{name:"Content"}) as HTMLElement & {editor:Editor}).editor;
it("does not show errors on fresh empty modal, validates only touched fields", () => {
    render(<PostComposer onSubmit={vi.fn()} />);expect(screen.queryByRole("alert")).toBeNull();expect(screen.queryByText("Title is required.")).toBeNull();
    fireEvent.blur(screen.getByLabelText("Title"));expect(screen.getByText("Title is required.")).toBeTruthy();
});
it("Escape closes popovers and returns focus to editor before closing modal", async () => {
    const cancel=vi.fn();render(<PostComposer initial={initial} onSubmit={vi.fn()} onCancel={cancel}/>);
    fireEvent.click(screen.getByRole("button",{name:"Emoji"}));fireEvent.keyDown(document,{key:"Escape"});
    expect(screen.queryByRole("group",{name:"Emoji picker"})).toBeNull();expect(cancel).not.toHaveBeenCalled();
    await waitFor(()=>expect(document.activeElement).toBe(screen.getByRole("textbox",{name:"Content"})));
    fireEvent.click(screen.getByRole("button",{name:"Link"}));fireEvent.keyDown(document,{key:"Escape"});
    expect(screen.queryByLabelText("Link URL")).toBeNull();expect(cancel).not.toHaveBeenCalled();
});
it.each(["Escape","Close","Cancel"])("%s asks inline before discarding changed draft", trigger => {
    const cancel=vi.fn(), confirm=vi.spyOn(window,"confirm");render(<PostComposer initial={initial} onSubmit={vi.fn()} onCancel={cancel}/>);
    fireEvent.change(screen.getByLabelText("Title"),{target:{value:"Changed"}});
    if(trigger==="Escape")fireEvent.keyDown(document,{key:"Escape"});else fireEvent.click(screen.getByRole("button",{name:trigger}));
    expect(screen.getByRole("alertdialog",{name:"Discard draft?"})).toBeTruthy();expect(cancel).not.toHaveBeenCalled();expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Keep editing"));expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Close"}));fireEvent.click(screen.getByText("Discard draft"));expect(cancel).toHaveBeenCalledOnce();confirm.mockRestore();
});
it("links selected text or inserts URL text when selection is empty, resetting input", () => {
    render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);act(()=>{editor().commands.setTextSelection({from:1,to:3});});
    fireEvent.click(screen.getByRole("button",{name:"Link"}));fireEvent.change(screen.getByLabelText("Link URL"),{target:{value:"https://one.test"}});fireEvent.click(screen.getByText("Insert link"));
    expect(screen.getByRole("textbox",{name:"Content"}).querySelector("a")?.textContent).toBe("AB");
    act(()=>{editor().commands.setTextSelection(editor().state.doc.content.size-1);});
    fireEvent.click(screen.getByRole("button",{name:"Link"}));expect((screen.getByLabelText("Link URL") as HTMLInputElement).value).toBe("");
    fireEvent.change(screen.getByLabelText("Link URL"),{target:{value:"https://two.test"}});fireEvent.click(screen.getByText("Insert link"));
    expect(editor().getText()).toContain("https://two.test");
});
it("toolbar icons have tooltips, separators and active pressed state", () => {
    render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);const bold=screen.getByRole("button",{name:"Bold"});
    expect(bold.querySelector("svg")).toBeTruthy();expect(bold.getAttribute("title")).toBe("Bold");
    act(()=>{editor().commands.setTextSelection({from:1,to:3});});fireEvent.click(bold);expect(bold.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByRole("separator")).toHaveLength(4);
});
it("unifies source search into suggestions and removable chip", async () => {
    vi.mocked(RoadmapService.getPublicRoadmaps).mockResolvedValue({code:1000,result:{data:[{id:"r",name:"Public roadmap"}],totalPages:1}} as never);
    const save=vi.fn().mockResolvedValue(undefined);render(<PostComposer initial={initial} onSubmit={save}/>);
    fireEvent.change(screen.getByLabelText("Related roadmap (optional)"),{target:{value:"public"}});
    fireEvent.click(await screen.findByRole("button",{name:"Public roadmap"}));expect(screen.queryByLabelText("Related roadmap (optional)")).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Post"}));await waitFor(()=>expect(save).toHaveBeenCalledWith(expect.objectContaining({sourceRoadmapId:"r"}),undefined));
});
it("private current source shows no supplied name and unchanged source is omitted", () => {
    render(<PostComposer initial={{...initial,sourceRoadmapId:"private"}} initialSource={{status:"UNAVAILABLE",name:"Secret"}} onSubmit={vi.fn()}/>);
    expect(screen.getByText("Source unavailable")).toBeTruthy();expect(screen.queryByText("Secret")).toBeNull();
});
it("does not silently discard an existing permitted HTML image on edit", async () => {
    const save=vi.fn().mockResolvedValue(undefined),src="/storage/file/6aef5fbe02b495ed44bf8249/access";
    render(<PostComposer initial={{...initial,bodyFormat:"HTML",body:`<p>AB</p><img src="${src}">`}} onSubmit={save}/>);
    fireEvent.click(screen.getByRole("button",{name:"Post"}));await waitFor(()=>expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0].body).toContain(src);expect(screen.getByRole("button",{name:"Image"})).toBeTruthy();
});
it("format buttons produce supported HTML", () => {
    render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);
    act(()=>{editor().commands.setTextSelection({from:1,to:3});});fireEvent.click(screen.getByRole("button",{name:"Bold"}));
    expect(editor().getHTML()).toContain("<strong>AB</strong>");
    fireEvent.click(screen.getByRole("button",{name:"Quote"}));expect(editor().getHTML()).toContain("<blockquote>");
});
it("empty modal has topic/type and counters, no dead image controls", () => {
    render(<PostComposer onSubmit={vi.fn()} topics={[{id:"t",name:"Topic"}]} />);
    expect(screen.getByRole("dialog",{name:"Create post"})).toBeTruthy();expect(screen.getByLabelText("Topic")).toBeTruthy();
    expect((screen.getByRole("button",{name:"Post"}) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("0/200")).toBeTruthy();expect(screen.getByText("0/10000")).toBeTruthy();
    expect(screen.getByRole("button",{name:"Image"})).toBeTruthy();expect(screen.getByText("Images (optional)")).toBeTruthy();
});
it("edit hides immutable fields, escapes PLAIN and emits sanitized HTML", async () => {
    const save=vi.fn().mockResolvedValue(undefined);const raw="<img src=x onerror=alert(1)>\n<strong>Text</strong>";
    render(<PostComposer initial={{...initial,body:raw,bodyFormat:"PLAIN"}} onSubmit={save}/>);
    expect(screen.queryByLabelText("Topic")).toBeNull();expect(screen.queryByLabelText("Post type")).toBeNull();
    expect(screen.getByRole("textbox",{name:"Content"}).querySelector("img,strong")).toBeNull();
    expect(screen.getByRole("textbox",{name:"Content"}).textContent).toContain("<strong>Text</strong>");
    fireEvent.click(screen.getByRole("button",{name:"Post"}));
    await waitFor(()=>expect(save).toHaveBeenCalled());expect(save.mock.calls[0][0].bodyFormat).toBe("HTML");expect(save.mock.calls[0][0].body).toContain("&lt;img");
});
it("toolbar uses supported formatting and inserts Unicode emoji at caret", async () => {
    render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);
    expect(screen.getByRole("toolbar")).toBeTruthy();
    for(const name of ["Bold","Italic","Underline","Bulleted list","Numbered list","Quote","Code block","Link","Emoji"]) expect(screen.getByRole("button",{name})).toBeTruthy();
    act(()=>{editor().commands.setTextSelection(2);});fireEvent.click(screen.getByRole("button",{name:"Emoji"}));
    expect(screen.getByRole("group",{name:"Emoji picker"}).querySelectorAll("button")).toHaveLength(24);
    fireEvent.click(screen.getByRole("button",{name:"Insert emoji 1"}));await waitFor(()=>expect(editor().getText()).toBe("A😀B"));
});
it("title/content caps disable posting including UTF-16 emoji length", () => {
    render(<PostComposer initial={initial} onSubmit={vi.fn()}/>);expect((screen.getByLabelText("Title") as HTMLInputElement).maxLength).toBe(200);
    setEditorHtml("<p>"+"x".repeat(10001)+"</p>");expect(screen.getByText("10001/10000")).toBeTruthy();
    expect((screen.getByRole("button",{name:"Post"}) as HTMLButtonElement).disabled).toBe(true);
    setEditorHtml("<p>A&amp;😀</p>");expect(screen.getByText("4/10000")).toBeTruthy();
});
it("sanitizes unsupported pasted HTML before submit and keeps draft on failure", async () => {
    const save=vi.fn().mockRejectedValue(Error("offline"));render(<PostComposer initial={initial} onSubmit={save}/>);
    setEditorHtml("<p onclick='bad()'>Safe<script>bad()</script></p>");fireEvent.click(screen.getByRole("button",{name:"Post"}));
    await screen.findByText("Could not save post. Please try again.");expect(save.mock.calls[0][0].body).not.toMatch(/script|onclick/);
    expect(editor().getText()).toContain("Safe");expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Title");
});
it("traps keyboard focus, Escape cancels and restores trigger focus", () => {
    const cancel=vi.fn();const trigger=document.createElement("button");document.body.append(trigger);trigger.focus();
    const view=render(<PostComposer initial={initial} onSubmit={vi.fn()} onCancel={cancel}/>);
    expect(document.activeElement).toBe(screen.getByLabelText("Title"));act(()=>{screen.getByRole("button",{name:"Close"}).focus();});
    fireEvent.keyDown(document,{key:"Tab",shiftKey:true});expect(document.activeElement).toBe(screen.getByRole("button",{name:"Post"}));
    fireEvent.keyDown(document,{key:"Escape"});expect(cancel).toHaveBeenCalledOnce();view.unmount();expect(document.activeElement).toBe(trigger);trigger.remove();
});
it("rejects unsafe links and prevents duplicate submissions while saving", async () => {
    let finish!:()=>void;const save=vi.fn().mockImplementation(()=>new Promise<void>(resolve=>{finish=resolve;}));
    render(<PostComposer initial={initial} onSubmit={save}/>);fireEvent.click(screen.getByRole("button",{name:"Link"}));
    fireEvent.change(screen.getByLabelText("Link URL"),{target:{value:"javascript:bad()"}});fireEvent.click(screen.getByText("Insert link"));expect(screen.getByText("Use an http or https URL.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Post"}));fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);expect(save).toHaveBeenCalledOnce();
    await act(async()=>{finish();});
});

it.each(['Close','Cancel'])('fresh Create post closes with %s without discard prompt',async trigger=>{const cancel=vi.fn();render(<PostComposer topics={[{id:'t',name:'Topic'}]} onSubmit={vi.fn()} onCancel={cancel}/>);await act(async()=>{await new Promise(resolve=>setTimeout(resolve,20));});fireEvent.click(screen.getByRole('button',{name:trigger}));expect(cancel).toHaveBeenCalledOnce();expect(screen.queryByRole('alertdialog')).toBeNull();});

it('edit discard confirmation is outside scrolling fields and traps Tab until resolved',()=>{const cancel=vi.fn();render(<PostComposer initial={initial} onSubmit={vi.fn()} onCancel={cancel}/>);fireEvent.change(screen.getByLabelText('Title'),{target:{value:'Draft'}});fireEvent.click(screen.getByRole('button',{name:'Close'}));const confirmation=screen.getByRole('alertdialog',{name:'Discard draft?'});expect(confirmation.closest('.community-composer-fields')).toBeNull();const keep=screen.getByRole('button',{name:'Keep editing'}),discard=screen.getByRole('button',{name:'Discard draft'});discard.focus();fireEvent.keyDown(document,{key:'Tab'});expect(document.activeElement).toBe(keep);fireEvent.click(discard);expect(cancel).toHaveBeenCalledOnce();});

it.each(['Close','Cancel','Escape'])('Create post %s immediately discards entered content without confirmation',trigger=>{const cancel=vi.fn(),submit=vi.fn();render(<PostComposer onSubmit={submit} onCancel={cancel}/>);fireEvent.change(screen.getByLabelText('Title'),{target:{value:'Unsaved title'}});setEditorHtml('<p>Unsaved body</p>');if(trigger==='Escape')fireEvent.keyDown(document,{key:'Escape'});else fireEvent.click(screen.getByRole('button',{name:trigger}));expect(cancel).toHaveBeenCalledOnce();expect(submit).not.toHaveBeenCalled();expect(screen.queryByRole('alertdialog')).toBeNull();});
