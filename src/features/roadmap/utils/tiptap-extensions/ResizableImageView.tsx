/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useRef, useState, useEffect } from "react";
import type { ReactNodeViewProps, Editor } from "@tiptap/react";
import { NodeViewWrapper } from "@tiptap/react";
import { TbFloatLeft, TbFloatRight } from "react-icons/tb";

type ImageAttrs = {
  src: string | null;
  alt?: string | null;
  title?: string | null;
  width?: string;
  height?: string | null;
  align?: "left" | "center" | "right" | "float-left" | "float-right";
  caption?: string | null;
  id?: string | null;
};

export default function ResizableImageView(props: ReactNodeViewProps) {
  const { node, updateAttributes, editor } = props as ReactNodeViewProps & {
    node: { attrs: ImageAttrs };
    updateAttributes: (attrs: Partial<ImageAttrs>) => void;
    editor: Editor & any;
  };

  const attrs = node.attrs;

  const [width, setWidth] = useState<string>(attrs.width || "100%");
  const [align, setAlign] = useState<ImageAttrs["align"]>(
    attrs.align || "center"
  );
  const [caption, setCaption] = useState<string | null>(attrs.caption ?? null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef<number | null>(null);
  const startWRef = useRef<number | null>(null);

  // state để điều khiển hiển thị controls
  const [showControls, setShowControls] = useState<boolean>(false);

  useEffect(() => {
    setWidth(attrs.width || "100%");
    setAlign(attrs.align || "center");
    setCaption(attrs.caption ?? null);
  }, [attrs.width, attrs.align, attrs.caption]);

  const canEdit =
    editor &&
    (typeof (editor as any).isEditable === "boolean"
      ? (editor as any).isEditable
      : typeof (editor as any).isEditable === "function"
      ? (editor as any).isEditable()
      : editor?.options?.editable ?? true);

  const applyAttrs = (newAttrs: Partial<ImageAttrs>) => {
    const merged = { ...attrs, ...newAttrs };
    setWidth(merged.width || "100%");
    setAlign(merged.align || "center");
    setCaption(merged.caption ?? null);
    updateAttributes(newAttrs);
  };

  // --- Logic Resize ---
  const onMouseDown = (e: React.MouseEvent) => {
    if (!canEdit) return;
    startXRef.current = e.clientX;
    const el = containerRef.current;
    if (!el) return;
    startWRef.current = el.getBoundingClientRect().width;
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
    e.preventDefault();
  };
  const onMouseMove = (ev: MouseEvent) => {
    if (!canEdit) return;
    if (startXRef.current == null || startWRef.current == null) return;
    const dx = ev.clientX - startXRef.current;

    //Tính wrapperW khác nhau cho float
    let wrapperW;
    if (align === "float-left" || align === "float-right") {
      // Khi float, wrapper là toàn bộ doc
      wrapperW = editor.options.element.clientWidth; // Lấy width của editor
    } else {
      wrapperW =
        containerRef.current?.parentElement?.getBoundingClientRect().width || 0;
    }

    if (!wrapperW) return;

    let newWpx = (startWRef.current ?? 0) + dx;
    if (newWpx < 20) newWpx = 20; // Giữ min width cho ảnh
    if (newWpx > wrapperW) newWpx = wrapperW;
    const newPercent = `${(newWpx / wrapperW) * 100}%`;
    applyAttrs({ width: newPercent });
  };
  const onMouseUp = () => {
    if (!canEdit) return;
    startXRef.current = null;
    startWRef.current = null;
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
  };

  const onAlign = (a: ImageAttrs["align"]) => {
    if (!canEdit) return;
    applyAttrs({ align: a });
  };
  const onPreset = (v: string) => {
    if (!canEdit) return;
    applyAttrs({ width: v });
  };

  const widthPresets = [
    { label: "Full", value: "100%" },
    { label: "Half", value: "50%" },
    { label: "Third", value: "33.33%" },
    { label: "Quarter", value: "25%" },
  ];

  const onCaptionChange = (v: string) => {
    setCaption(v);
    applyAttrs({ caption: v });
  };

  // Xác định class cho NodeViewWrapper (wrapper ngoài cùng)
  const wrapperClass = () => {
    if (align === "float-left" || align === "float-right") {
      return "";
    }
    return `w-full flex justify-${
      align === "left" ? "start" : align === "right" ? "end" : "center"
    }`;
  };

  const containerClass = () => {
    let classes = "image-item relative";
    if (align === "float-left") {
      classes += " float-left mr-4 mb-2";
    } else if (align === "float-right") {
      classes += " float-right ml-4 mb-2";
    }
    return classes;
  };

  // Lắng nghe props.selected để show controls khi node được chọn
  useEffect(() => {
    const isSelected = (props as any).selected as boolean;
    setShowControls(Boolean(isSelected && canEdit));
  }, [props, canEdit]);

  const onContainerClick = () => {
    if (!canEdit) return;
    try {
      editor.chain().focus().run();
    } catch {
      // ignore
    }
  };

  return (
    <NodeViewWrapper as="div" className={wrapperClass()}>
      {" "}
      {/* Dùng wrapperClass */}
      <div
        ref={containerRef}
        className={containerClass()}
        style={{ width, pointerEvents: canEdit ? "auto" : undefined }}
        onClick={onContainerClick}
      >
        {/* Chỉ hiển thị thanh điều khiển khi node được chọn */}
        {showControls && (
          <div className="absolute -top-8 left-0 right-0 flex justify-center gap-2 z-20 pointer-events-auto">
            {/* Align Buttons */}
            <button
              className="px-2 py-1 rounded bg-ink-800 text-white text-xs"
              onClick={() => onAlign("left")}
            >
              L
            </button>
            <button
              className="px-2 py-1 rounded bg-ink-800 text-white text-xs"
              onClick={() => onAlign("center")}
            >
              C
            </button>
            <button
              className="px-2 py-1 rounded bg-ink-800 text-white text-xs"
              onClick={() => onAlign("right")}
            >
              R
            </button>
            {/* NÚT FLOAT */}
            <button
              className="ml-2 px-2 py-1 rounded bg-ink-800 text-white text-xs"
              onClick={() => onAlign("float-left")}
            >
              <TbFloatLeft />
            </button>
            <button
              className="px-2 py-1 rounded bg-ink-800 text-white text-xs"
              onClick={() => onAlign("float-right")}
            >
              <TbFloatRight />
            </button>

            {/* Width Presets */}
            <div className="ml-2 flex gap-1">
              {widthPresets.map((p) => (
                <button
                  key={p.value}
                  className="px-2 py-1 rounded bg-ink-700 text-white text-xs"
                  onClick={() => onPreset(p.value)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* image element */}
        <img
          src={attrs.src ?? undefined}
          alt={attrs.alt ?? ""}
          title={attrs.title ?? ""}
          className="w-full h-auto block"
        />
        {caption !== null && (
          <div className="text-center text-xs text-ink-500 mt-1">
            {canEdit ? (
              <input
                value={caption}
                onChange={(e) => onCaptionChange(e.target.value)}
                className="w-full bg-transparent border-b border-ink-300 text-xs p-1 text-center"
                placeholder="Caption..."
              />
            ) : (
              <div>{caption}</div>
            )}
          </div>
        )}
        {canEdit && (
          <div
            onMouseDown={onMouseDown}
            className="absolute top-0 right-0 h-full w-2 cursor-ew-resize"
            style={{ transform: "translateX(50%)" }}
          />
        )}
      </div>
    </NodeViewWrapper>
  );
}
