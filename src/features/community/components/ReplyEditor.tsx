import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Bold, Italic, List, ListOrdered, Quote, Code, SquareCode, Link as LinkIcon, Image as ImageIcon } from "lucide-react";
import { communityDisplayHtml, communityRelativeImageSrc } from "../sanitizeCommunityHtml";
import CommunityImages from "./CommunityImages";
import { useAuthenticatedImages } from "../useAuthenticatedImages";
import "./community.css";

export const REPLY_MAX_IMAGES = 3;

/** Compact formatting editor for replies: no emoji picker, up to 3 uploaded images. */
export default function ReplyEditor({ label, initialHtml = "", disabled, placeholder, editorRef, onChange, onBlocked }: {
    label: string; initialHtml?: string; disabled?: boolean; placeholder?: string;
    editorRef?: MutableRefObject<Editor | null>;
    onChange: (html: string) => void;
    /** True while an image is uploading, failed, or over the limit: the parent must not submit. */
    onBlocked?: (blocked: boolean) => void;
}) {
    const [html, setHtml] = useState(initialHtml);
    const wrap = useRef<HTMLDivElement>(null);
    useAuthenticatedImages(wrap, html);
    const acceptFiles = useRef<(files: File[]) => void>(() => {});
    const imagePicker = useRef<HTMLInputElement>(null);
    const [, tick] = useState(0);
    const [linkOpen, setLinkOpen] = useState(false);
    const [link, setLink] = useState("");
    const [linkError, setLinkError] = useState("");
    const editor = useEditor({
        extensions: [StarterKit.configure({ heading: false, horizontalRule: false, strike: false, link: { openOnClick: false, autolink: false }, trailingNode: false }),
            Image.extend({ addInputRules: () => [], parseHTML() { return [{ tag: "img[src]", getAttrs: node => communityRelativeImageSrc(node.getAttribute("src") ?? "") ? null : false }]; } }).configure({ allowBase64: false })],
        content: communityDisplayHtml(initialHtml),
        editorProps: {
            handlePaste: (_view, event) => {
                const files = Array.from(event.clipboardData?.files ?? []);
                if (!files.length) return false;
                event.preventDefault(); acceptFiles.current(files); return true;
            },
            handleDrop: (_view, event) => {
                const files = Array.from((event as DragEvent).dataTransfer?.files ?? []);
                if (!files.length) return false;
                event.preventDefault(); acceptFiles.current(files); return true;
            }, attributes: { role: "textbox", tabindex: "0", "aria-label": label, "aria-multiline": "true", "data-placeholder": placeholder ?? "", class: "community-rich-editor community-reply-editor" } },
        onUpdate: ({ editor: value }) => { setHtml(value.getHTML()); onChange(value.getHTML()); },
        onTransaction: () => tick(v => v + 1),
    });
    useEffect(() => { if (editorRef) editorRef.current = editor; return () => { if (editorRef) editorRef.current = null; }; }, [editor, editorRef]);
    useEffect(() => { editor?.setEditable(!disabled); }, [disabled, editor]);
    const tool = (name: string, Icon: typeof Bold, active: string, run: () => void) =>
        <button key={name} type="button" aria-label={name} title={name} aria-pressed={!!editor?.isActive(active)} disabled={disabled || !editor} onMouseDown={e => e.preventDefault()} onClick={run}><Icon size={14} aria-hidden="true" /></button>;
    return <div ref={wrap} className="community-reply-editor-wrap">
        <div className="community-editor-toolbar" role="toolbar" aria-label="Reply formatting">
            {tool("Bold", Bold, "bold", () => editor?.chain().focus().toggleBold().run())}
            {tool("Italic", Italic, "italic", () => editor?.chain().focus().toggleItalic().run())}
            {tool("Bulleted list", List, "bulletList", () => editor?.chain().focus().toggleBulletList().run())}
            {tool("Numbered list", ListOrdered, "orderedList", () => editor?.chain().focus().toggleOrderedList().run())}
            {tool("Quote", Quote, "blockquote", () => editor?.chain().focus().toggleBlockquote().run())}
            {tool("Inline code", Code, "code", () => editor?.chain().focus().toggleCode().run())}
            {tool("Code block", SquareCode, "codeBlock", () => editor?.chain().focus().toggleCodeBlock().run())}
            {tool("Link", LinkIcon, "link", () => { setLinkOpen(v => !v); setLinkError(""); })}
            <button type="button" aria-label="Insert image" title="Insert image" disabled={disabled || !editor} onMouseDown={e => e.preventDefault()} onClick={() => imagePicker.current?.click()}><ImageIcon size={14} aria-hidden="true" /></button>
        </div>
        {linkOpen && <div className="community-reply-link"><label>Link URL<input value={link} disabled={disabled} onChange={e => setLink(e.target.value)} /></label>
            <button type="button" disabled={disabled} onClick={() => {
                if (!/^https?:\/\/\S+$/i.test(link)) { setLinkError("Use an http or https URL."); return; }
                if (editor?.state.selection.empty) editor.chain().focus().insertContent({ type: "text", text: link, marks: [{ type: "link", attrs: { href: link } }] }).run();
                else editor?.chain().focus().setLink({ href: link }).run();
                setLink(""); setLinkOpen(false); setLinkError("");
            }}>Add link</button>{linkError && <p role="alert">{linkError}</p>}</div>}
        <EditorContent editor={editor} />
        <CommunityImages editor={editor} html={html} limit={REPLY_MAX_IMAGES} noun="reply" onBlocked={blocked => onBlocked?.(blocked)}
            pickerRef={imagePicker} acceptRef={acceptFiles} disabled={!!disabled} />
    </div>;
}
