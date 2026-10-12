/* eslint-disable @typescript-eslint/no-explicit-any */
// src/nodeviews/VideoNodeView.tsx
import React, { useRef, useState, useEffect } from "react";
import type { ReactNodeViewProps, Editor } from "@tiptap/react";
import { NodeViewWrapper } from "@tiptap/react";

type VideoAttrs = {
  src: string | null;
  controls?: boolean;
  width?: string;
  height?: string | null;
  align?: "left" | "center" | "right";
  id?: string | null;
};

export default function VideoNodeView(props: ReactNodeViewProps) {
  const { node, updateAttributes, editor } = props as ReactNodeViewProps & {
    node: { attrs: VideoAttrs };
    updateAttributes: (attrs: Partial<VideoAttrs>) => void;
    editor: Editor & any;
  };

  const attrs = node.attrs;
  const [width, setWidth] = useState<string>(attrs.width || "100%");
  const [align, setAlign] = useState<"left" | "center" | "right">(
    attrs.align || "center"
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef<number | null>(null);
  const startWRef = useRef<number | null>(null);

  useEffect(() => {
    setWidth(attrs.width || "100%");
    setAlign(attrs.align || "center");
  }, [attrs.width, attrs.align]);

  const canEdit =
    editor &&
    (typeof (editor as any).isEditable === "boolean"
      ? (editor as any).isEditable
      : typeof (editor as any).isEditable === "function"
      ? (editor as any).isEditable()
      : editor?.options?.editable ?? true);

  const applyAttrs = (newAttrs: Partial<VideoAttrs>) => {
    const merged = { ...attrs, ...newAttrs };
    setWidth(merged.width || "100%");
    setAlign(merged.align || "center");
    updateAttributes(newAttrs);
  };

  // control hiển thị bảng chọn
  const [showControls, setShowControls] = useState<boolean>(false);

  useEffect(() => {
    const isSelected = (props as any).selected as boolean;
    setShowControls(Boolean(isSelected && canEdit));
  }, [props, canEdit]);

  // resize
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
    const wrapper = containerRef.current?.parentElement;
    if (!wrapper) return;
    const wrapperW = wrapper.getBoundingClientRect().width;
    let newWpx = (startWRef.current ?? 0) + dx;
    if (newWpx < 40) newWpx = 40;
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

  const onAlign = (a: "left" | "center" | "right") => {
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

  // khi click vào container
  const onContainerClick = () => {
    if (!canEdit) return;
    try {
      editor.chain().focus().run();
    } catch {
      // ignore
    }
  };

  return (
    <NodeViewWrapper
      as="div"
      className={`w-full flex ${
        align === "left"
          ? "justify-start"
          : align === "right"
          ? "justify-end"
          : "justify-center"
      }`}
    >
      <div
        ref={containerRef}
        className="video-item relative"
        style={{ width, pointerEvents: canEdit ? "auto" : undefined }}
        onClick={onContainerClick}
      >
        {showControls && (
          <div className="absolute -top-8 left-0 right-0 flex justify-center gap-2 z-20 pointer-events-auto">
            <button
              className="px-2 py-1 rounded bg-ink-800 text-white text-xs"
              onClick={() => onAlign("left")}
              type="button"
            >
              L
            </button>
            <button
              className="px-2 py-1 rounded bg-ink-800 text-white text-xs"
              onClick={() => onAlign("center")}
              type="button"
            >
              C
            </button>
            <button
              className="px-2 py-1 rounded bg-ink-800 text-white text-xs"
              onClick={() => onAlign("right")}
              type="button"
            >
              R
            </button>

            <div className="ml-2 flex gap-1">
              {widthPresets.map((p) => (
                <button
                  key={p.value}
                  className="px-2 py-1 rounded bg-ink-700 text-white text-xs"
                  onClick={() => onPreset(p.value)}
                  type="button"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <video
          src={attrs.src ?? undefined}
          controls={!!attrs.controls}
          className="w-full h-auto block"
        />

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
