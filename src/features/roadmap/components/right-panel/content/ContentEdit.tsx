import { Extension } from "@tiptap/core";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import {
  BulletList,
  ListItem,
  OrderedList,
  TaskItem,
  TaskList,
} from "@tiptap/extension-list";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Underline from "@tiptap/extension-underline";
import Youtube from "@tiptap/extension-youtube";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { all, createLowlight } from "lowlight";
import { useEffect, useRef, useState } from "react";
import { IoCloseSharp } from "react-icons/io5";
import { HiSparkles } from "react-icons/hi2";
import { useUpdateNode } from "../../../hooks/useUpdateNode";
import {
  ResizableImage,
  type ImageAttrs,
} from "../../../utils/tiptap-extensions/ResizableImage";
import { Video, type VideoAttrs } from "../../../utils/tiptap-extensions/Video";
import MenuBar from "../content/MenuBar";
import { docxToTiptapHtml } from "../../../utils/tiptap-extensions/ConvertDocs";
import { EAIMode, EAIScope } from "../../../../../types/dto/ai.dto";
import { AIService } from "../../../../../service/ai.service";
import { useAppSelector } from "../../../../../store/hooks";

const lowlight = createLowlight(all);

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    videoExtension: {
      setVideo: (attrs: VideoAttrs) => ReturnType;
    };
    imageExtension: {
      setResizableImage: (attrs: ImageAttrs) => ReturnType;
    };
    setYoutubeVideo: {
      (options: {
        src: string;
        width?: number;
        height?: number;
        align?: "left" | "center" | "right";
      }): ReturnType;
    };
    fontFamily: {
      setFontFamily: (fontFamily: string) => ReturnType;
      unsetFontFamily: () => ReturnType;
    };
  }
}

const FontFamily = Extension.create({
  name: "fontFamily",

  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          fontFamily: {
            default: null,
            parseHTML: (element) => element.style.fontFamily || null,
            renderHTML: (attributes) => {
              if (!attributes.fontFamily) {
                return {};
              }

              return {
                style: `font-family: ${attributes.fontFamily}`,
              };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setFontFamily:
        (fontFamily: string) =>
        ({ chain }) =>
          chain().setMark("textStyle", { fontFamily }).run(),
      unsetFontFamily:
        () =>
        ({ chain }) =>
          chain()
            .setMark("textStyle", { fontFamily: null })
            .removeEmptyTextStyle()
            .run(),
    };
  },
});

const extensions = [
  TextStyle,
  FontFamily,
  StarterKit.configure({
    codeBlock: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
  }),
  Highlight.configure({ multicolor: true }),
  Underline,
  Link.configure({
    openOnClick: true,
    autolink: true,
    enableClickSelection: true,
    defaultProtocol: "https",
    protocols: ["http", "https"],
  }),
  CodeBlockLowlight.configure({
    lowlight,
  }),
  Superscript,
  Subscript,
  TextAlign.configure({
    types: ["heading", "paragraph"],
  }),
  TaskList,
  TaskItem.configure({
    nested: true,
  }),
  BulletList,
  ListItem,
  OrderedList,
  Image.configure({}),
  ResizableImage,
  Video,
  Youtube,
];

function ContentEdit({
  id,
  content,
  setOpenContent,
  nodeTitle,
}: {
  id: string;
  content: string | undefined;
  setOpenContent: (openContent: boolean) => void;
  nodeTitle?: string;
}) {
  const updateNode = useUpdateNode();
  const [isGenerating, setIsGenerating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastSyncedContentRef = useRef(content || `<p></p>`);
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);

  const editor = useEditor({
    extensions,
    content: content || `<p></p>`,
    editable: true,
    editorProps: {
      attributes: {
        class:
          "min-h-[360px] cursor-text px-4 py-4 font-serif text-[17px] leading-relaxed text-ink-800 focus:outline-none",
      },
    },
    onUpdate({ editor }) {
      const html = editor.getHTML();
      lastSyncedContentRef.current = html;
      updateNode?.(id, (node) => ({
        ...node,
        data: {
          ...node.data,
          content: html,
        },
      }));
    },
  });

  useEffect(() => {
    if (!editor || content === undefined) return;

    if (
      content !== lastSyncedContentRef.current &&
      content !== editor.getHTML()
    ) {
      lastSyncedContentRef.current = content;
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [content, editor]);

  useEffect(() => {
    if (!editor) return;

    const focusTimer = window.setTimeout(() => {
      editor.chain().focus("end").run();
    }, 50);

    return () => window.clearTimeout(focusTimer);
  }, [editor]);

  const stopEditorKeyPropagation = (
    event: React.KeyboardEvent<HTMLDivElement>,
  ) => {
    event.stopPropagation();
  };

  const handleImportFileClick = () => {
    fileInputRef.current?.click();
  };

  const insertTemplate = (
    template: "overview" | "keyPoints" | "example" | "summary",
  ) => {
    if (!editor) return;

    const templateMap = {
      overview: `
        <h2>Overview</h2>
        <p>Introduce the main idea of this topic here.</p>
      `,
      keyPoints: `
        <h3>Key Points</h3>
        <ul>
          <li>Main concept</li>
          <li>Important detail</li>
          <li>How to apply it</li>
        </ul>
      `,
      example: `
        <h3>Example</h3>
        <p>Add a practical example or classroom explanation here.</p>
      `,
      summary: `
        <h3>Summary</h3>
        <p>Summarize the most important takeaways for learners.</p>
      `,
    };

    editor.chain().focus().insertContent(templateMap[template]).run();
  };

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsGenerating(true);
      const tiptapHtml = await docxToTiptapHtml(file);
      editor?.commands.setContent(tiptapHtml);
      console.log("Imported content:", tiptapHtml);
      updateNode?.(id, (node) => ({
        ...node,
        data: {
          ...node.data,
          content: tiptapHtml,
        },
      }));
    } catch (error) {
      console.error("Error importing file:", error);
      alert("Failed to import file. Please try again.");
    } finally {
      setIsGenerating(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleGenerateDraft = async () => {
    if (!nodeTitle?.trim() || isGenerating) return;

    try {
      setIsGenerating(true);

      const request = {
        scope: EAIScope.NODE,
        mode: EAIMode.GENERATE,
        userPrompt: `Generate a detailed content draft for the topic: ${nodeTitle}`,
        options: {
          roadmapId,
          nodeId: id,
        },
      };

      const response = await AIService.process(request);

      const dataResponse = response.result?.data as string;

      if (!dataResponse) {
        throw new Error("No content received from AI");
      }

      editor?.commands.setContent(dataResponse);

      updateNode?.(id, (node) => ({
        ...node,
        data: {
          ...node.data,
          content: dataResponse,
        },
      }));
    } catch (error) {
      console.error("Error generating draft:", error);
      alert("Failed to generate draft. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl bg-white p-8 shadow-lg">
      <div className="flex min-h-0 flex-1 flex-row gap-4">
        <div className="flex w-full min-h-0 flex-1 flex-col gap-3">
          <div className="flex flex-row items-start justify-between gap-4">
            <div className="w-full">
              <div className="flex w-full items-start justify-between">
                <div>
                  {nodeTitle && (
                    <div className="mb-2 flex items-center gap-2">
                      <span className="rounded-lg bg-ink-900 px-3 py-1 text-sm font-semibold text-white">
                        {nodeTitle}
                      </span>
                      <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                        Auto-saved
                      </span>
                    </div>
                  )}
                  <div className="text-2xl font-medium text-gray-900">
                    Content
                  </div>
                  <p className="text-sm text-gray-500">
                    Write like a normal document. Use the quick section buttons
                    and simple toolbar below.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleImportFileClick}
                    disabled={isGenerating}
                    className="rounded-xl border border-ink-900 px-4 py-2 text-sm font-medium text-ink-900 transition-all duration-200 hover:bg-ink-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isGenerating ? "Importing..." : "Import file"}
                  </button>
                  <button
                    onClick={async () => {
                      if (!nodeTitle || isGenerating) return;
                      setIsGenerating(true);
                      try {
                        await new Promise((resolve) =>
                          setTimeout(resolve, 2000),
                        );
                        const generatedContent = `
                          <h2>${nodeTitle}</h2>
                          <p>This content was automatically generated by AI for the topic <strong>${nodeTitle}</strong>.</p>
                          <h3>Introduction</h3>
                          <p>An introduction to ${nodeTitle}...</p>
                          <h3>Main Content</h3>
                          <ul>
                            <li>Key point 1</li>
                            <li>Key point 2</li>
                            <li>Key point 3</li>
                          </ul>
                          <h3>Summary</h3>
                          <p>A summary of the key points about ${nodeTitle}.</p>
                        `;
                        editor?.commands.setContent(generatedContent);
                      } catch (error) {
                        console.error("Error generating content:", error);
                      } finally {
                        setIsGenerating(false);
                      }
                    }}
                    disabled={isGenerating}
                    className="flex items-center gap-2 rounded-xl border border-ink-900 px-4 py-2 text-sm font-medium text-ink-900 transition-all duration-200 hover:bg-ink-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isGenerating ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                        Generating...
                      </>
                    ) : (
                      <div onClick={handleGenerateDraft}>
                        <HiSparkles className="w-4 h-4" />
                        Generate Draft
                      </div>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <IoCloseSharp
              className="h-[40px] w-[40px] rounded-lg p-2 hover:bg-ink-200"
              onClick={() => setOpenContent(false)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary-100 bg-primary-50 p-3">
            <span className="text-sm font-semibold text-primary-900">Quick sections:</span>
            <button
              type="button"
              onClick={() => insertTemplate("overview")}
              className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-primary-700 shadow-sm hover:bg-primary-600 hover:text-white"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => insertTemplate("keyPoints")}
              className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-primary-700 shadow-sm hover:bg-primary-600 hover:text-white"
            >
              Key points
            </button>
            <button
              type="button"
              onClick={() => insertTemplate("example")}
              className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-primary-700 shadow-sm hover:bg-primary-600 hover:text-white"
            >
              Example
            </button>
            <button
              type="button"
              onClick={() => insertTemplate("summary")}
              className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-primary-700 shadow-sm hover:bg-primary-600 hover:text-white"
            >
              Summary
            </button>
          </div>

          {editor ? (
            <MenuBar editor={editor} />
          ) : (
            <div className="rounded-xl border border-ink-200 bg-ink-50 p-4 text-sm text-ink-500">
              Loading editor...
            </div>
          )}

          <div
            className="mt-1 flex-1 min-h-0 overflow-y-auto rounded-xl border border-ink-200 bg-white shadow-inner transition-all focus-within:border-primary-400 focus-within:ring-4 focus-within:ring-primary-500/10"
            onClick={() => editor?.chain().focus().run()}
            onKeyDownCapture={stopEditorKeyPropagation}
          >
            <EditorContent
              editor={editor}
              className="tiptap-content min-h-[360px] cursor-text"
            />
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".docx,.doc,.txt"
          onChange={handleFileSelected}
          className="hidden"
        />
      </div>
    </div>
  );
}

export default ContentEdit;
