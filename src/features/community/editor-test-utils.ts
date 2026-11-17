import { act, screen } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
if (!Range.prototype.getClientRects) Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
if (!Range.prototype.getBoundingClientRect) Range.prototype.getBoundingClientRect = () => new DOMRect();
if (!document.elementFromPoint) document.elementFromPoint = () => null;
export function setEditorHtml(html: string, name = "Content") {
    const node = screen.getByRole("textbox", { name }) as HTMLElement & { editor: Editor };
    act(() => { node.editor.commands.setContent(html); });
}
