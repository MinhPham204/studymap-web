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
import type { NodeData } from "../../../../../types/Node";
import NodeResourcesEditor from "../Properties/NodeResourcesEditor";
import NodeActivityEditor from "./NodeActivityEditor";
import StarterKit from "@tiptap/starter-kit";
import { all, createLowlight } from "lowlight";
import { useEffect, useRef, useState } from "react";
import { IoCloseSharp } from "react-icons/io5";
import { HiSparkles } from "react-icons/hi2";
import { FaRegFileAlt, FaRegListAlt } from "react-icons/fa";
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
import { creditErrorMessage, isInsufficientCredits } from "../../../../ai-credit/ai-credit";
import { AiCostHint, InsufficientCreditsNotice } from "../../../../ai-credit/AiCreditNotices";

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
  nodeData,
  resourcesOnly = false,
  focusResources = false,
  workspaceMode = false,
  onWorkspaceRiskChange,
}: {
  id: string;
  content: string | undefined;
  setOpenContent: (openContent: boolean) => void;
  nodeTitle?: string;
  nodeData: NodeData;
  resourcesOnly?: boolean;
  focusResources?: boolean;
  workspaceMode?: boolean;
  onWorkspaceRiskChange?: (risk: { type: "task" | "form"; label: string } | null) => void;
}) {
  const updateNode = useUpdateNode();
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTaskLabel, setActiveTaskLabel] = useState<string | null>(null);
  const [draftCreditError, setDraftCreditError] = useState<{ message: string; insufficient: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastSyncedContentRef = useRef(content || `<p></p>`);
  const roadmapId = useAppSelector((state) => state.roadmap.editor.roadmapId);
  const [activeSidePanel, setActiveSidePanel] = useState<"RESOURCES" | "ACTIVITIES" | null>(null);

  useEffect(() => {
    if (!workspaceMode) return;
    onWorkspaceRiskChange?.(isGenerating && activeTaskLabel ? { type: "task", label: activeTaskLabel } : null);
    return () => onWorkspaceRiskChange?.(null);
  }, [activeTaskLabel, isGenerating, onWorkspaceRiskChange, workspaceMode]);

  useEffect(() => {
    if (focusResources && !resourcesOnly) setActiveSidePanel("RESOURCES");
  }, [focusResources, resourcesOnly]);

  useEffect(() => {
    if (!activeSidePanel) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveSidePanel(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [activeSidePanel]);

  const editor = useEditor({
    extensions,
    content: content || `<p></p>`,
    editable: true,
    editorProps: {
      attributes: {
        class: workspaceMode
          ? "min-h-full w-full min-w-full cursor-text px-4 py-4 font-serif text-[18px] leading-relaxed text-ink-800 focus:outline-none sm:px-6 sm:py-5"
          : "min-h-[560px] cursor-text px-6 py-6 font-serif text-[18px] leading-relaxed text-ink-800 focus:outline-none",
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
    if (!editor || workspaceMode) return;

    const focusTimer = window.setTimeout(() => {
      editor.chain().focus("end").run();
    }, 50);

    return () => window.clearTimeout(focusTimer);
  }, [editor, workspaceMode]);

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
      setActiveTaskLabel("Importing content");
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
      setActiveTaskLabel(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleGenerateDraft = async () => {
    if (!nodeTitle?.trim() || isGenerating) return;

    try {
      setDraftCreditError(null);
      setIsGenerating(true);
      setActiveTaskLabel("AI generation");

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
      const creditMessage = creditErrorMessage(error);
      if (creditMessage) {
        setDraftCreditError({ message: creditMessage, insufficient: isInsufficientCredits(error) });
      } else {
        alert("Failed to generate draft. Please try again.");
      }
    } finally {
      setIsGenerating(false);
      setActiveTaskLabel(null);
    }
  };

  if (resourcesOnly) {
    return (
      <div className="flex h-full flex-col overflow-hidden rounded-2xl bg-white p-8 shadow-lg">
        <header className="mb-5 flex items-center justify-between border-b border-ink-200 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">Resource node</p>
            <h2 className="text-xl font-bold text-ink-900">{nodeTitle || "Manage resources"}</h2>
            <p className="mt-1 text-sm text-ink-600">These resources belong to this node and appear when learners open it.</p>
          </div>
          <button type="button" onClick={() => setOpenContent(false)} aria-label="Close resource editor" className="rounded-lg p-2 text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"><IoCloseSharp className="h-6 w-6" /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-ink-200 bg-ink-50 p-4">
          <NodeResourcesEditor nodeId={id} data={nodeData} />
        </div>
      </div>
    );
  }

  return (
    <div className={`relative flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden ${workspaceMode ? "bg-white" : "rounded-2xl bg-white p-8 shadow-lg"}`}>
      <div className={`flex min-h-0 flex-1 ${workspaceMode ? "flex-col" : "flex-row gap-4"}`}>
        <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${workspaceMode ? "gap-2" : "w-full gap-3"}`}>
          {!workspaceMode && <div className="flex flex-row items-start justify-between gap-4">
            <div className="w-full">
              <div className="flex w-full items-start justify-between">
                <div>
                  {nodeTitle && (
                    <div className="mb-2 flex items-center gap-2">
                      <span className="rounded-lg bg-ink-900 px-3 py-1 text-sm font-semibold text-white">
                        {nodeTitle}
                      </span>
                      {!workspaceMode && (
                        <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                          Changes sync to Draft
                        </span>
                      )}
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
                <div className="grid w-full max-w-[24rem] grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSidePanel((current) => current === "RESOURCES" ? null : "RESOURCES")}
                    aria-expanded={activeSidePanel === "RESOURCES"}
                    aria-controls={`node-resources-panel-${id}`}
                    className={`flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-center text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 ${activeSidePanel === "RESOURCES" ? "border-primary-300 bg-primary-50 text-primary-800 shadow-sm" : "border-ink-200 bg-white text-ink-700 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800"}`}
                  >
                    <FaRegFileAlt className="h-4 w-4 shrink-0" />
                    <span className="truncate">Learning Resources</span>
                    <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-xs text-ink-600">{nodeData.resources?.length ?? 0}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSidePanel((current) => current === "ACTIVITIES" ? null : "ACTIVITIES")}
                    aria-expanded={activeSidePanel === "ACTIVITIES"}
                    aria-controls={`node-activities-panel-${id}`}
                    className={`flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-center text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 ${activeSidePanel === "ACTIVITIES" ? "border-primary-300 bg-primary-50 text-primary-800 shadow-sm" : "border-ink-200 bg-white text-ink-700 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800"}`}
                  >
                    <FaRegListAlt className="h-4 w-4 shrink-0" />
                    <span className="truncate">Learning Activities</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleImportFileClick}
                    disabled={isGenerating}
                    className="min-h-11 rounded-xl border border-ink-300 bg-white px-4 py-2 text-sm font-semibold text-ink-800 shadow-sm transition-colors duration-200 hover:border-ink-400 hover:bg-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isGenerating ? "Importing..." : "Import file"}
                  </button>
                  <button
                    type="button"
                    onClick={handleGenerateDraft}
                    disabled={isGenerating}
                    className="min-h-11 rounded-xl border border-primary-600 bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:border-primary-700 hover:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isGenerating ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                        Generating...
                      </>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <HiSparkles className="h-4 w-4" />
                        <span>Generate Draft</span>
                      </div>
                    )}
                  </button>
                  <AiCostHint operation="node-generate" className="w-full text-right" />
                </div>
              </div>
            </div>

            <IoCloseSharp
              className="h-[40px] w-[40px] rounded-lg p-2 hover:bg-ink-200"
              onClick={() => setOpenContent(false)}
            />
          </div>}

          {draftCreditError && (
            draftCreditError.insufficient ? (
              <InsufficientCreditsNotice message={draftCreditError.message} />
            ) : (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {draftCreditError.message}
              </div>
            )
          )}

          {!workspaceMode && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary-100 bg-primary-50 p-3">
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
          </div>}

          {workspaceMode && (
            <div className="flex shrink-0 justify-end">
              <button
                type="button"
                onClick={handleGenerateDraft}
                disabled={isGenerating}
                className="min-h-10 rounded-lg border border-primary-600 bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:border-primary-700 hover:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isGenerating ? "Generating..." : "Generate Draft"}
              </button>
            </div>
          )}

          {editor ? (
            <MenuBar
              editor={editor}
              workspaceMode={workspaceMode}
              onInsertStructure={insertTemplate}
              onImportFile={handleImportFileClick}
              isImporting={isGenerating}
            />
          ) : (
            <div className={workspaceMode ? "shrink-0 py-2 text-sm text-ink-500" : "rounded-xl border border-ink-200 bg-ink-50 p-4 text-sm text-ink-500"}>
              Loading editor...
            </div>
          )}

          <div
            className={workspaceMode
              ? "node-workspace-content min-h-0 min-w-0 flex-1 overflow-auto"
              : "mt-1 min-h-0 flex-1 overflow-y-auto rounded-xl border border-ink-200 bg-white shadow-inner transition-all focus-within:border-primary-400 focus-within:ring-4 focus-within:ring-primary-500/10"}
            onClick={() => editor?.chain().focus().run()}
            onKeyDownCapture={stopEditorKeyPropagation}
          >
            <EditorContent
              editor={editor}
              className={workspaceMode ? "tiptap-content min-h-full w-full min-w-full cursor-text" : "tiptap-content min-h-[560px] cursor-text"}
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
        {!workspaceMode && activeSidePanel && (
          <>
            <button
              type="button"
              aria-label="Close node panel"
              onClick={() => setActiveSidePanel(null)}
              className="absolute inset-0 z-30 cursor-default bg-ink-900/20 backdrop-blur-[1px]"
            />
            <aside
              id={activeSidePanel === "RESOURCES" ? `node-resources-panel-${id}` : `node-activities-panel-${id}`}
              role="dialog"
              aria-modal="true"
              aria-label={activeSidePanel === "RESOURCES" ? "Learning Resources panel" : "Learning Activities panel"}
              className="absolute inset-y-0 right-0 z-40 flex w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl animate-in slide-in-from-right-4 duration-200 motion-reduce:animate-none"
            >
              <header className="flex shrink-0 items-center justify-between border-b border-ink-100 bg-gradient-to-r from-primary-50 to-white px-5 py-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary-700">Node workspace</p>
                  <h3 className="mt-1 text-lg font-bold text-ink-900">{activeSidePanel === "RESOURCES" ? "Learning Resources" : nodeTitle || "Selected node"}</h3>
                  <p className="mt-0.5 line-clamp-2 text-sm text-ink-600">{(typeof nodeData.content === "string" ? nodeData.content.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().slice(0, 180) : "") || "Manage resources and learning activities for this node."}</p>
                </div>
                <button type="button" onClick={() => setActiveSidePanel(null)} aria-label="Close panel" className="rounded-xl p-2 text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                  <IoCloseSharp className="h-5 w-5" />
                </button>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                {activeSidePanel === "RESOURCES" ? (
                  <div className="rounded-xl border border-ink-200 bg-ink-50 p-4">
                    <p className="mb-3 text-sm leading-5 text-ink-600">Files and links that support learning this node. Changes save to Draft and appear to learners after Publish.</p>
                    <NodeResourcesEditor nodeId={id} data={nodeData} />
                  </div>
                ) : roadmapId ? (
                  <NodeActivityEditor roadmapId={roadmapId} nodeId={id} nodeTitle={nodeTitle} />
                ) : (
                  <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Save this roadmap before adding learning activities.</p>
                )}
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}

export default ContentEdit;
