/* eslint-disable @typescript-eslint/no-explicit-any */
import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import ResizableImageView from "./ResizableImageView";

export type ImageAttrs = {
  src: string | null;
  alt?: string | null;
  title?: string | null;
  width?: string; // '100%', '50%', '33%'
  height?: string | null;
  align?: "left" | "center" | "right" | "float-left" | "float-right";
  caption?: string | null;
  id?: string | null;
};

export const ResizableImage = Node.create({
  name: "imageNode",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      title: { default: null },
      width: { default: "100%" },
      height: { default: null },
      align: { default: "center" },
      caption: { default: null },
      id: { default: null },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-image-wrap="true"]',
        getAttrs: (dom: HTMLElement) => {
          try {
            const wrapper = dom as HTMLElement;
            const container = wrapper.querySelector(
              ".image-item"
            ) as HTMLElement | null;
            const imgEl = wrapper.querySelector(
              "img"
            ) as HTMLImageElement | null;
            const fig = wrapper.querySelector(
              "figcaption"
            ) as HTMLElement | null;

            const src = imgEl?.getAttribute("src") ?? null;
            const id = imgEl?.getAttribute("id") ?? null;
            const caption = fig?.textContent ?? null;

            // width
            let width: string | null = null;
            if (container?.style && container.style.width) {
              width = container.style.width;
            } else if (container?.getAttribute("style")) {
              const m = container
                .getAttribute("style")!
                .match(/width\s*:\s*([^;]+)/);
              if (m) width = m[1].trim();
            } else if (imgEl?.style?.width) {
              width = imgEl.style.width;
            } else if (imgEl?.getAttribute("style")) {
              const m = imgEl
                .getAttribute("style")!
                .match(/width\s*:\s*([^;]+)/);
              if (m) width = m[1].trim();
            }

            // detect alignment:
            // - if wrapper has justify-start / justify-end -> left/right
            // - if container or wrapper has class float-left/float-right -> float-left/float-right
            const wrapperClass =
              (wrapper.getAttribute("class") || "") +
              " " +
              (container?.getAttribute("class") || "");
            let align: ImageAttrs["align"] = "center";
            if (
              wrapperClass.includes("justify-start") ||
              wrapperClass.includes("justify-left")
            )
              align = "left";
            if (
              wrapperClass.includes("justify-end") ||
              wrapperClass.includes("justify-right")
            )
              align = "right";

            if (
              wrapperClass.includes("float-left") ||
              wrapperClass.includes("image-item float-left")
            )
              align = "float-left";
            if (
              wrapperClass.includes("float-right") ||
              wrapperClass.includes("image-item float-right")
            )
              align = "float-right";

            return {
              src,
              id,
              caption,
              width: width || "100%",
              align,
            };
          } catch (e) {
            console.log(e);
            return null;
          }
        },
      },

      {
        tag: "figure",
        getAttrs: (dom: HTMLElement) => {
          try {
            const figWrapper = dom as HTMLElement;
            const imgEl = figWrapper.querySelector(
              "img"
            ) as HTMLImageElement | null;
            const captionEl = figWrapper.querySelector(
              "figcaption"
            ) as HTMLElement | null;

            const src = imgEl?.getAttribute("src") ?? null;
            const id = imgEl?.getAttribute("id") ?? null;
            const caption = captionEl?.textContent ?? null;

            // width
            let width: string | null = null;
            if (figWrapper.style?.width) width = figWrapper.style.width;
            else if (figWrapper.getAttribute("style")) {
              const m = figWrapper
                .getAttribute("style")!
                .match(/width\s*:\s*([^;]+)/);
              if (m) width = m[1].trim();
            }
            // detect floats
            const cls = figWrapper.getAttribute("class") || "";
            let align: ImageAttrs["align"] = "center";
            if (cls.includes("float-left")) align = "float-left";
            if (cls.includes("float-right")) align = "float-right";
            if (cls.includes("justify-start")) align = "left";
            if (cls.includes("justify-end")) align = "right";

            return {
              src,
              id,
              caption,
              width: width || "100%",
              align,
            };
          } catch (e) {
            console.log(e);
            return null;
          }
        },
      },

      {
        tag: "img[src]",
        getAttrs: (dom: HTMLElement) => {
          const img = dom as HTMLImageElement;
          // try parse inline style width
          let width = img.style?.width || null;
          if (!width && img.getAttribute("style")) {
            const m = img.getAttribute("style")!.match(/width\s*:\s*([^;]+)/);
            if (m) width = m[1].trim();
          }
          return {
            src: img.getAttribute("src"),
            id: img.getAttribute("id"),
            width: width || "100%",
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const attrs = { ...HTMLAttributes } as Record<string, any>;
    Object.keys(attrs).forEach((k) => {
      if (attrs[k] === null || attrs[k] === undefined) delete attrs[k];
    });

    const align = attrs.align || "center";
    const width = attrs.width || "100%";
    const caption = attrs.caption ?? null;

    // Xóa các thuộc tính của wrapper
    delete attrs.align;
    delete attrs.width;
    delete attrs.caption;

    const content = ["img", mergeAttributes(attrs)];

    // logic xử lý float
    if (align === "float-left" || align === "float-right") {
      const wrapperAttrs = {
        "data-image-wrap": "true",
        class: `image-item ${
          align === "float-left"
            ? "float-left mr-4 mb-2"
            : "float-right ml-4 mb-2"
        }`, // Tailwind classes
        style: `width: ${width};`, // Wrapper chính sẽ có width
      };

      // Dùng <figure> nếu có caption
      const tag = caption ? "figure" : "div";

      if (caption) {
        return [tag, wrapperAttrs, content, ["figcaption", {}, caption]];
      }
      return [tag, wrapperAttrs, content];
    }

    // full-width, dùng flex để căn chỉnh
    const wrapperAttrs = {
      "data-image-wrap": "true",
      class: `w-full flex justify-${
        align === "left" ? "start" : align === "right" ? "end" : "center"
      }`,
    };

    const containerAttrs = {
      class: "image-item",
      style: `width: ${width};`,
    };

    // Thêm logic figcaption
    if (caption) {
      return [
        "div",
        wrapperAttrs,
        ["div", containerAttrs, content, ["figcaption", {}, caption]],
      ];
    }

    // Không có caption
    return ["div", wrapperAttrs, ["div", containerAttrs, content]];
  },

  addCommands() {
    return {
      setResizableImage:
        (attrs: ImageAttrs) =>
        ({ commands }: any) => {
          if (!attrs?.src) return false;
          return commands.insertContent({
            type: this.name,
            attrs,
          });
        },

      updateImageAttrs:
        (attrs: Partial<ImageAttrs>) =>
        ({ commands }: any) => {
          return commands.updateAttributes(this.name, attrs);
        },
    } as any;
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageView);
  },
});
