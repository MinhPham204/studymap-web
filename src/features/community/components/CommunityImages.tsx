import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { storageService } from "../../../service/storage.service";
import { communityImageUrl, communityRelativeImageSrc } from "../sanitizeCommunityHtml";
import { validateCommunityImage } from "../community-images";

type Pending = { id: number; file: File; status: "pending" | "failed"; error?: string };
export default function CommunityImages({ editor, html, onBlocked, pickerRef, disabled, acceptRef }: {
    editor: Editor | null; html: string; onBlocked: (value: boolean) => void;
    pickerRef: React.RefObject<HTMLInputElement | null>; disabled: boolean; acceptRef: React.MutableRefObject<(files: File[]) => void>;
}) {
    const [queue, setQueue] = useState<Pending[]>([]);
    const [error, setError] = useState("");
    const pending = useRef<Pending[]>([]);
    const nextId = useRef(0);
    const mounted = useRef(true);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    const images: { src: string; pos: number }[] = [];
    editor?.state.doc.descendants((node, pos) => { if (node.type.name === "image") { const src = communityRelativeImageSrc(String(node.attrs.src)); if (src) images.push({ src, pos }); } });
    useEffect(() => { onBlocked(queue.length > 0 || images.length > 5); }, [queue.length, images.length, onBlocked, html]);
    const update = (values: Pending[]) => { pending.current = values; if (mounted.current) setQueue(values); };
    async function upload(entry: Pending) {
        update(pending.current.map(item => item.id === entry.id ? { ...item, status: "pending", error: undefined } : item));
        try {
            const response = await storageService.upload(entry.file);
            const id = response.result?.fileId;
            if (!id || !/^[0-9a-fA-F]{24}$/.test(id) || id.length !== 24) throw Error("Upload failed");
            if (!mounted.current || editor?.isDestroyed || !pending.current.some(item => item.id === entry.id)) return;
            let count = 0; editor?.state.doc.descendants(node => { if (node.type.name === "image") count++; });
            if (count >= 5) throw Error("A post can contain at most 5 images.");
            editor?.chain().focus().setImage({ src: communityImageUrl(storageService.getAccessUrl(id)), alt: entry.file.name }).run();
            update(pending.current.filter(item => item.id !== entry.id));
        } catch (failure) {
            if (!mounted.current) return;
            update(pending.current.map(item => item.id === entry.id ? { ...item, status: "failed", error: failure instanceof Error ? failure.message : "Upload failed" } : item));
        }
    }
    function accept(files: File[]) {
        if (disabled || !editor) return;
        setError("");
        for (const file of files) {
            const invalid = validateCommunityImage(file);
            if (invalid) { setError(invalid); continue; }
            let count = 0; editor.state.doc.descendants(node => { if (node.type.name === "image") count++; });
            if (count + pending.current.length >= 5) { setError("A post can contain at most 5 images."); continue; }
            const entry: Pending = { id: ++nextId.current, file, status: "pending" };
            update([...pending.current, entry]); void upload(entry);
        }
    }
    acceptRef.current = accept;
    return <section aria-label="Images (optional)" className="community-image-area" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); accept(Array.from(event.dataTransfer.files)); }}>
        <h3>Images (optional)</h3><p className="community-meta">PNG, JPG, WEBP · 5 MB each · Up to 5 images</p>
        <button type="button" disabled={disabled} onClick={() => pickerRef.current?.click()}>Choose images</button><input className="community-file-input" ref={pickerRef} type="file" aria-label="Choose images" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" multiple disabled={disabled} onChange={event => { accept(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
        {error && <p role="alert">{error}</p>}
        <ul>{images.map(image => <li key={`${image.pos}:${image.src}`}><img src={communityImageUrl(image.src)} alt="Attached image" /><button type="button" disabled={disabled} aria-label={`Remove image ${image.pos}`} onClick={() => editor?.chain().focus().deleteRange({ from: image.pos, to: image.pos + 1 }).run()}>Remove image</button></li>)}
            {queue.map(item => <li key={item.id}><span>{item.file.name}</span>{item.status === "pending" ? <p role="status">Uploading...</p> : <><p role="alert">Upload failed{item.error && item.error !== "Upload failed" ? `: ${item.error}` : ""}</p><button type="button" disabled={disabled} onClick={() => void upload(item)}>Retry</button></>}
                <button type="button" disabled={disabled} aria-label={`Remove upload ${item.file.name}`} onClick={() => update(pending.current.filter(value => value.id !== item.id))}>Remove</button></li>)}</ul>
    </section>;
}
