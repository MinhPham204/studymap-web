import CommunityImages from "./CommunityImages";
import CommunityClipField from "./CommunityClipField";
import { clipRejectionMessage } from "../community-clips";
import { useAuthenticatedImages } from "../useAuthenticatedImages";
import { Bold, Italic, Underline, List, ListOrdered, Quote, Code, Link as LinkIcon, Smile, Image as ImageIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import type { CommunityPostPayload, CommunityTopic, CommunityVideo } from "../../../types/dto/community";
import { RoadmapService } from "../../../service/roadmap.service";
import { communityTextLength, communityDisplayHtml, communitySubmitHtml, communityRelativeImageSrc } from "../sanitizeCommunityHtml";
import "./community.css";

function plainEditorHtml(text: string): string {
    const node = document.createElement("div"); node.textContent = text;
    return "<p>" + node.innerHTML.replace(/\r?\n/g, "<br>") + "</p>";
}
const EMOJI = ["😀", "🚀", "💡", "🔥", "👍", "🎯", "⚡", "✨", "💻", "🛠️", "☕", "📦", "🌱", "📚", "🎓", "🐛", "🔍", "❓", "✅", "⚠️", "💯", "👏", "🎉", "❤️"];
export default function PostComposer({ initial, onSubmit, onCancel, topics = [], topicId = "", initialSource, initialVideo }: {
    initialSource?: {status: "AVAILABLE" | "UNAVAILABLE"; name?: string};
    /** The clip the post (or its pending edit) currently has. */
    initialVideo?: CommunityVideo | null;
    initial?: CommunityPostPayload; topics?: CommunityTopic[]; topicId?: string;
    onSubmit: (payload: CommunityPostPayload, topicId?: string) => Promise<void>;
    onCancel?: () => void;
}) {
    const [title, setTitle] = useState(initial?.title ?? "");
    const [topic, setTopic] = useState(topicId);
    const [postType, setType] = useState<CommunityPostPayload["postType"]>(initial?.postType ?? "QUESTION");
    const [source, setSource] = useState(initial?.sourceRoadmapId ?? "");
    const [search, setSearch] = useState("");
    const [chosenName, setChosenName] = useState(initialSource?.status === "AVAILABLE" ? initialSource.name ?? "Current source" : "Source unavailable");
    const [searchError, setSearchError] = useState("");
    const [searchLoading, setSearchLoading] = useState(false);
    const [titleTouched, setTitleTouched] = useState(false);
    const [contentTouched, setContentTouched] = useState(false);
    const [discard, setDiscard] = useState(false);
    const [transaction, setTransaction] = useState(0);
    const [options, setOptions] = useState<{id: string; name: string}[]>([]);
    const [imagesBlocked, setImagesBlocked] = useState(false);
    const [clipId, setClipId] = useState<string | null>(initialVideo?.fileId ?? null);
    const [clipBlocked, setClipBlocked] = useState(false);
    const onClip = useCallback((fileId: string | null, blocked: boolean) => { setClipId(fileId); setClipBlocked(blocked); }, []);
    const acceptFiles = useRef<(files: File[]) => void>(() => {});
    const imagePicker = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [linkOpen, setLinkOpen] = useState(false);
    const [link, setLink] = useState("");
    const [linkError, setLinkError] = useState("");
    const [html, setHtml] = useState(() => initial?.bodyFormat === "HTML" ? communityDisplayHtml(initial.body) : plainEditorHtml(initial?.body ?? ""));
    const baseline = useRef({title: initial?.title ?? "", topic: topicId, postType: initial?.postType ?? "QUESTION", source: initial?.sourceRoadmapId ?? "", html});
    const escape = useRef<() => void>(() => {});
    const dialog = useRef<HTMLDivElement>(null);
    useAuthenticatedImages(dialog, html);
    const titleInput = useRef<HTMLInputElement>(null);
    const busyRef = useRef(false);
    
    const editor = useEditor({
        extensions: [StarterKit.configure({ heading: false, horizontalRule: false, strike: false,
            link: { openOnClick: false, autolink: false }, trailingNode: false }), Image.extend({ addInputRules: () => [], parseHTML() { return [{tag:"img[src]", getAttrs: node => communityRelativeImageSrc(node.getAttribute("src") ?? "") ? null : false}]; } }).configure({ allowBase64: false })],
        content: html,
        editorProps: { transformPastedHTML: raw => communityDisplayHtml(communitySubmitHtml(raw)), attributes: { role: "textbox", "aria-label": "Content", "aria-multiline": "true", class: "community-rich-editor" } },
        onCreate: ({editor: value}) => { baseline.current.html = value.getHTML(); setHtml(value.getHTML()); },
        onUpdate: ({ editor: value }) => setHtml(value.getHTML()),
        onBlur: () => setContentTouched(true),
        onTransaction: () => setTransaction(v => v + 1),
    });
    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        const overflow = document.body.style.overflow; document.body.style.overflow = "hidden";
        titleInput.current?.focus();
        const keydown = (event: KeyboardEvent) => {
            if (event.key === "Escape") { event.preventDefault(); if (!busyRef.current) escape.current(); }
            if (event.key !== "Tab") return;
            const scope=dialog.current?.querySelector('[role="alertdialog"]')??dialog.current;
            const nodes = Array.from(scope?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),[contenteditable="true"],[tabindex="0"]') ?? []);
            const first = nodes[0], last = nodes[nodes.length - 1];
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        };
        document.addEventListener("keydown", keydown);
        return () => { document.removeEventListener("keydown", keydown); document.body.style.overflow = overflow; previous?.focus(); };
    }, []);
    useEffect(() => { editor?.setEditable(!busy); busyRef.current = busy; }, [busy, editor]);
    const clean = communitySubmitHtml(html);
    const length = communityTextLength(clean);
    const valid = !imagesBlocked && !clipBlocked && !!title.trim() && title.length <= 200 && length > 0 && length <= 10000 && clean.length <= 100000 && (!!initial || !!topic);
    const dirty = title !== baseline.current.title || topic !== baseline.current.topic || postType !== baseline.current.postType || source !== baseline.current.source || html !== baseline.current.html || imagesBlocked || clipBlocked || clipId !== (initialVideo?.fileId ?? null) || !!search.trim() || !!link.trim();
    const requestClose = () => { if (busyRef.current) return; if (initial && dirty) setDiscard(true); else onCancel?.(); };
    escape.current = () => { if (emojiOpen || linkOpen || discard) { setEmojiOpen(false); setLinkOpen(false); setDiscard(false); editor?.chain().focus().run(); } else requestClose(); };
    useEffect(() => { if (!search.trim() || source) { setOptions([]); setSearchError(""); setSearchLoading(false); return; } let active = true;
        const timer = setTimeout(() => { setSearchLoading(true); setSearchError(""); RoadmapService.getPublicRoadmaps({page:1,size:20,search:search.trim()}).then(r => { if(active) setOptions(r.result?.data ?? []); }).catch(() => {if(active) setSearchError("Could not load public roadmaps.");}).finally(() => {if(active) setSearchLoading(false);}); }, 250);
        return () => { active=false; clearTimeout(timer); };
    }, [search,source]);
    const icons = {Bold,Italic,Underline,"Bulleted list":List,"Numbered list":ListOrdered,Quote,"Code block":Code,Link:LinkIcon,Emoji:Smile};
    const activeNames: Record<string,string> = {Bold:"bold",Italic:"italic",Underline:"underline","Bulleted list":"bulletList","Numbered list":"orderedList",Quote:"blockquote","Code block":"codeBlock",Link:"link"};
    const button = (name: keyof typeof icons, action: () => void) => { const Icon=icons[name]; return <button key={name} type="button" aria-label={name} title={name} aria-pressed={name === "Emoji" ? emojiOpen : !!editor?.isActive(activeNames[name])} disabled={busy || !editor} onMouseDown={e => e.preventDefault()} onClick={action}><Icon size={17} aria-hidden="true" /></button>; };
    void transaction;
    return createPortal(<div className="community-modal-overlay"><div onDragOverCapture={event => { if (Array.from(event.dataTransfer.types).includes("Files")) { event.preventDefault(); event.stopPropagation(); } }} onDropCapture={event => { const files = Array.from(event.dataTransfer.files); if(files.length) { event.preventDefault(); event.stopPropagation(); acceptFiles.current(files); } }} onPasteCapture={event => { if (!(event.target instanceof Element) || !event.target.closest('[contenteditable="true"]')) return; const files = Array.from(event.clipboardData.files); if(!files.length) for(const item of Array.from(event.clipboardData.items)) { if(item.kind === "file") { const file=item.getAsFile(); if(file) files.push(file); } } if(files.length) {event.preventDefault();event.stopPropagation();acceptFiles.current(files);} }} ref={dialog} className="community-discussions community-composer-modal" role="dialog" aria-modal="true" aria-labelledby="community-composer-heading">
        <header><h2 id="community-composer-heading">{initial ? "Edit post" : "Create post"}</h2><button type="button" aria-label="Close" disabled={busy} onClick={requestClose}>×</button></header>
        <form onSubmit={async e => { e.preventDefault(); if (!valid || busyRef.current) return; busyRef.current = true; setBusy(true); setError("");
            try { const body = communitySubmitHtml(editor?.getHTML() ?? html);
                await onSubmit({ title: title.trim(), body, bodyFormat: "HTML", postType,
                    ...(initial ? (clipId !== (initialVideo?.fileId ?? null) ? { videoFileId: clipId ?? "" } : {}) : (clipId ? { videoFileId: clipId } : {})),
                    ...(initial ? (source !== (initial.sourceRoadmapId ?? "") ? {sourceRoadmapId: source} : {}) : (source ? {sourceRoadmapId: source} : {})) }, initial ? undefined : topic);
            } catch (failure) { setError(clipRejectionMessage(failure) ?? "Could not save post. Please try again."); } finally { busyRef.current = false; setBusy(false); }
        }}><div className="community-composer-fields">
            {!initial && <div className="community-composer-columns"><label>Topic<select disabled={busy} value={topic} onChange={e => setTopic(e.target.value)}><option value="">Select topic</option>{topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label>Post type<select disabled={busy} value={postType} onChange={e => setType(e.target.value as CommunityPostPayload["postType"])}><option value="QUESTION">Question</option><option value="POST">Post</option></select></label></div>}
            <label htmlFor="community-title">Title</label><input id="community-title" ref={titleInput} required maxLength={200} value={title} disabled={busy} onBlur={() => setTitleTouched(true)} onChange={e => setTitle(e.target.value)} /><p className="community-meta">{title.length}/200</p>
            {titleTouched && !title.trim() && <p className="community-meta">Title is required.</p>}
            <label>Content</label><div className="community-editor-toolbar" role="toolbar" aria-label="Text formatting">
                {button("Bold", () => { editor?.chain().focus().toggleBold().run(); })}{button("Italic", () => { editor?.chain().focus().toggleItalic().run(); })}{button("Underline", () => { editor?.chain().focus().toggleUnderline().run(); })}
                <span role="separator" aria-orientation="vertical" />{button("Bulleted list", () => { editor?.chain().focus().toggleBulletList().run(); })}{button("Numbered list", () => { editor?.chain().focus().toggleOrderedList().run(); })}
                <span role="separator" aria-orientation="vertical" />{button("Quote", () => { editor?.chain().focus().toggleBlockquote().run(); })}{button("Code block", () => { editor?.chain().focus().toggleCodeBlock().run(); })}
                <span role="separator" aria-orientation="vertical" />{button("Link", () => { setEmojiOpen(false); setLinkOpen(v => !v); setLinkError(""); })}<span role="separator" aria-orientation="vertical" /><button type="button" aria-label="Image" title="Image" disabled={busy} onClick={() => imagePicker.current?.click()}><ImageIcon size={17} aria-hidden="true" /></button>{button("Emoji", () => { setLinkOpen(false); setEmojiOpen(v => !v); })}
            </div>
            {linkOpen && <div><label>Link URL<input value={link} onChange={e => setLink(e.target.value)} disabled={busy} /></label><button type="button" disabled={busy} onClick={() => { if (!/^https?:\/\/\S+$/i.test(link)) { setLinkError("Use an http or https URL."); return; } if (editor?.state.selection.empty) editor.chain().focus().insertContent({type:"text",text:link,marks:[{type:"link",attrs:{href:link}}]}).run(); else editor?.chain().focus().setLink({href: link}).run(); setLink(""); setLinkOpen(false); }}>Insert link</button>{linkError && <p role="alert">{linkError}</p>}</div>}
            {emojiOpen && <div role="group" aria-label="Emoji picker" className="community-emoji-grid">{EMOJI.map((value, i) => <button type="button" key={value} aria-label={"Insert emoji " + (i + 1)} disabled={busy} onMouseDown={e => e.preventDefault()} onClick={() => { editor?.chain().focus().insertContent(value).run(); setEmojiOpen(false); }}>{value}</button>)}</div>}
            <EditorContent editor={editor} /><p className="community-meta">{length}/10000</p>
            {((contentTouched && length === 0) || length > 10000 || clean.length > 100000) && <p role="alert">Content must contain text and be within the size limits.</p>}
            <CommunityImages editor={editor} html={html} onBlocked={setImagesBlocked} pickerRef={imagePicker} acceptRef={acceptFiles} disabled={busy} />
            <CommunityClipField initial={initialVideo} disabled={busy} onChange={onClip} />
            <section aria-label="Source selection">{source ? <div className="community-selected-source"><span>{chosenName}</span><button type="button" disabled={busy} aria-label="Remove source" title="Remove source" onClick={() => {setSource("");setSearch("");setOptions([]);}}>×</button></div> : <><label>Related roadmap (optional)<input value={search} disabled={busy} onChange={e => setSearch(e.target.value)} placeholder="Search public roadmaps" /></label>{searchLoading && <p role="status">Searching roadmaps...</p>}{searchError && <p role="alert">{searchError}</p>}{options.length > 0 && <ul aria-label="Roadmap suggestions">{options.map(o => <li key={o.id}><button type="button" onClick={() => {setSource(o.id);setChosenName(o.name);setOptions([]);setSearch("");}}>{o.name}</button></li>)}</ul>}</>}</section>{error && <p role="alert">{error}</p>}

        </div><footer><button type="button" disabled={busy} onClick={requestClose}>Cancel</button><button disabled={busy || !valid}>{busy ? "Saving..." : "Post"}</button></footer></form>
        {discard && <div className="community-discard-overlay"><section role="alertdialog" aria-modal="true" aria-labelledby="community-discard-heading" className="community-discard-dialog"><h3 id="community-discard-heading">Discard draft?</h3><p>Discard your unsaved changes?</p><button type="button" autoFocus onClick={() => {setDiscard(false);editor?.chain().focus().run();}}>Keep editing</button><button type="button" onClick={onCancel}>Discard draft</button></section></div>}
    </div></div>, document.body);
}
