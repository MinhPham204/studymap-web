import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import VideoNodeView from "./VideoNodeView";

export type VideoAttrs = {
  src: string | null;
  controls?: boolean;
  width?: string; // ví dụ '100%', '50%', '33%'
  height?: string | null; // optional (we'll keep auto)
  align?: "left" | "center" | "right";
  id?: string; // optional id nếu cần
};

export const Video = Node.create({
  name: "video",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      controls: { default: true },
      width: { default: "100%" },
      height: { default: null },
      align: { default: "center" },
      id: { default: null },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-video-wrap="true"]',
        getAttrs: (dom: HTMLElement) => {
          try {
            const wrapper = dom as HTMLElement;
            // tìm .video-item và video bên trong
            const container = wrapper.querySelector(
              ".video-item"
            ) as HTMLElement | null;
            const videoEl = wrapper.querySelector(
              "video"
            ) as HTMLVideoElement | null;

            const src = videoEl?.getAttribute("src") ?? null;
            const id = videoEl?.getAttribute("id") ?? null;
            const controls = videoEl ? videoEl.hasAttribute("controls") : true;

            // width 
            let width = "100%";
            if (container && container.style && container.style.width) {
              width = container.style.width;
            } else if (videoEl && videoEl.style && videoEl.style.width) {
              width = videoEl.style.width;
            }

            // align detect 
            const wrapperClass = wrapper.getAttribute("class") || "";
            let align: VideoAttrs["align"] = "center";
            if (wrapperClass.includes("justify-start")) align = "left";
            if (wrapperClass.includes("justify-end")) align = "right";

            return {
              src,
              id,
              controls,
              width,
              align,
            };
          } catch (e) {
            console.log(e);
            return null;
          }
        },
      },
      {
        tag: "video[src]",
        getAttrs: (dom: HTMLElement) => {
          const v = dom as HTMLVideoElement;
          return {
            src: v.getAttribute("src"),
            id: v.getAttribute("id"),
            controls: v.hasAttribute("controls"),
            // nếu style width là '33.33%' trên video element
            width: v.style?.width || "100%",
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const attrs = { ...HTMLAttributes } as Record<string, any>;
    // remove null/undef
    Object.keys(attrs).forEach((k) => {
      if (attrs[k] === null || attrs[k] === undefined) delete attrs[k];
    });

    if (attrs.controls) attrs.controls = "";
    else delete attrs.controls;

    const align = attrs.align || "center";
    // keep width as style on video container item
    const width = attrs.width || "100%";
    delete attrs.align;
    delete attrs.width;

    // wrapper is full width flex container, but child video container width controls how many per row.
    return [
      "div",
      {
        "data-video-wrap": "true",
        class: `w-full flex justify-${
          align === "left" ? "start" : align === "right" ? "end" : "center"
        }`,
      },
      [
        "div",
        { class: "video-item", style: `width: ${width};` },
        ["video", mergeAttributes(attrs)],
      ],
    ];
  },

  addCommands() {
    return {
      // insert video node (attrs must include src)
      setVideo:
        (attrs: VideoAttrs) =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ commands }: any) => {
          if (!attrs?.src) return false;
          return commands.insertContent({
            type: this.name,
            attrs,
          });
        },

      // helper to update attributes of current video node
      updateVideoAttrs:
        (attrs: Partial<VideoAttrs>) =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ commands }: any) => {
          return commands.updateAttributes(this.name, attrs);
        },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any;
  },

  // use React NodeView to get interactive UI (resize handles etc.)
  addNodeView() {
    return ReactNodeViewRenderer(VideoNodeView);
  },
});
