import { Editor, useEditorState } from "@tiptap/react";
import { useState } from "react";
import { PiYoutubeLogo } from "react-icons/pi";
import { Icons } from "../../../../../assets/icons";
import AddImage from "../content/AddImage";
import AddVideo from "./AddVideo";
import AddYoutube from "./AddYoutube";

const fontOptions = [
  {
    label: "Default",
    value: "default",
  },
  {
    label: "Nunito",
    value: '"Nunito", sans-serif',
  },
  {
    label: "Noto Serif",
    value: '"Noto Serif", serif',
  },
];

const normalizeFontValue = (fontFamily?: string | null) => {
  if (!fontFamily) {
    return "default";
  }

  if (fontFamily.includes("Nunito")) {
    return '"Nunito", sans-serif';
  }

  if (fontFamily.includes("Noto Serif")) {
    return '"Noto Serif", serif';
  }

  return "default";
};

const highlightColors = [
  {
    color: "rgba(234, 179, 8, 0.4)",
    border: "rgba(234, 178, 8, 1)",
    label: "Yellow",
  },
  {
    color: "rgba(34, 197, 94, 0.4)",
    border: "rgba(34, 197, 94, 1)",
    label: "Green",
  },
  {
    color: "rgba(59, 130, 246, 0.4)",
    border: "rgba(59, 131, 246, 1)",
    label: "Blue",
  },
  {
    color: "rgba(239, 68, 68, 0.4)",
    border: "rgba(239, 68, 68, 1)",
    label: "Red",
  },
  {
    color: "rgba(168, 85, 247, 0.4)",
    border: "rgba(169, 85, 247, 1)",
    label: "Purple",
  },
];

type StructureTemplate = "overview" | "keyPoints" | "example" | "summary";

function Menubar({
  editor,
  workspaceMode = false,
  onInsertStructure,
  onImportFile,
  isImporting = false,
}: {
  editor: Editor;
  workspaceMode?: boolean;
  onInsertStructure?: (template: StructureTemplate) => void;
  onImportFile?: () => void;
  isImporting?: boolean;
}) {
  const editorState = useEditorState({
    editor,
    selector: (ctx) => ({
      isBold: ctx.editor.isActive("bold") ?? false,
      isItalic: ctx.editor.isActive("italic") ?? false,
      isUnderline: ctx.editor.isActive("underline") ?? false,
      isHighlight: ctx.editor.isActive("highlight") ?? false,
      isLink: ctx.editor.isActive("link") ?? false,
      isSuperscript: ctx.editor.isActive("superscript") ?? false,
      isSubscript: ctx.editor.isActive("subscript") ?? false,
      isAlignLeft: ctx.editor.isActive({ textAlign: "left" }) ?? false,
      isAlignCenter: ctx.editor.isActive({ textAlign: "center" }) ?? false,
      isAlignRight: ctx.editor.isActive({ textAlign: "right" }) ?? false,
      isAlignJustify: ctx.editor.isActive({ textAlign: "justify" }) ?? false,
      isHeading1: ctx.editor.isActive("heading", { level: 1 }) ?? false,
      isHeading2: ctx.editor.isActive("heading", { level: 2 }) ?? false,
      isHeading3: ctx.editor.isActive("heading", { level: 3 }) ?? false,
      isBulletList: ctx.editor.isActive("bulletList") ?? false,
      isOrderedList: ctx.editor.isActive("orderedList") ?? false,
      isTaskList: ctx.editor.isActive("taskList") ?? false,
      isCode: ctx.editor.isActive("code") ?? false,
      isCodeBlock: ctx.editor.isActive("codeBlock") ?? false,
      isBlockquote: ctx.editor.isActive("blockquote") ?? false,
      currentFontFamily:
        (ctx.editor.getAttributes("textStyle").fontFamily as string | null | undefined) ?? null,
      canUndo: ctx.editor.can().chain().undo().run() ?? false,
      canRedo: ctx.editor.can().chain().redo().run() ?? false,
    }),
  });

  const [openHeading, setOpenHeading] = useState(false);
  const [openList, setOpenList] = useState(false);
  const [openHighlight, setOpenHighlight] = useState(false);
  const [openLinkEditor, setOpenLinkEditor] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [addImage, setAddImage] = useState(false);
  const [addYoutube, setAddYoutube] = useState(false);
  const [linkValue, setLinkValue] = useState("");

  const headingLabel = editorState.isHeading1
    ? "Heading 1"
    : editorState.isHeading2
      ? "Heading 2"
      : editorState.isHeading3
        ? "Heading 3"
        : "Text style";

  const selectedFont = normalizeFontValue(editorState.currentFontFamily);

  const listLabel = editorState.isBulletList
    ? "Bullet list"
    : editorState.isOrderedList
      ? "Numbered list"
      : editorState.isTaskList
        ? "Checklist"
        : "List";

  const closeMenus = () => {
    setOpenHeading(false);
    setOpenList(false);
    setOpenHighlight(false);
  };

  const toggleLinkEditor = () => {
    setLinkValue(editor.getAttributes("link").href ?? "");
    setOpenLinkEditor((prev) => !prev);
  };

  const applyLink = () => {
    const url = linkValue.trim();

    if (!url) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setOpenLinkEditor(false);
      return;
    }

    const normalizedUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: normalizedUrl })
      .run();
    setOpenLinkEditor(false);
  };

  return (
    <div className={workspaceMode ? "node-workspace-toolbar shrink-0" : "space-y-3 rounded-xl border border-ink-200 bg-ink-50 p-3"}>
      <div className={workspaceMode ? "flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto py-1 scrollbar-hide" : "flex flex-wrap items-center gap-2"}>
        <div className="flex items-center gap-0.5 rounded-lg bg-white p-1 shadow-sm">
          <button
            className="tiptap-button"
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editorState.canUndo}
            title="Undo"
          >
            {Icons.Editor.Undo}
          </button>
          <button
            className="tiptap-button"
            onClick={() => editor.chain().focus().redo().run()}
            disabled={!editorState.canRedo}
            title="Redo"
          >
            {Icons.Editor.Redo}
          </button>
        </div>

        {workspaceMode && (
          <select
            aria-label="Insert Structure"
            defaultValue=""
            onChange={(event) => {
              if (event.target.value) onInsertStructure?.(event.target.value as StructureTemplate);
              event.currentTarget.value = "";
            }}
            className="h-9 shrink-0 rounded-lg border border-ink-200 bg-white px-2 text-sm font-medium text-ink-700 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
          >
            <option value="" disabled>Insert Structure</option>
            <option value="overview">Overview</option>
            <option value="keyPoints">Key points</option>
            <option value="example">Example</option>
            <option value="summary">Summary</option>
          </select>
        )}

        <div className="relative">
          <button
            type="button"
            className="flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 shadow-sm transition-colors hover:border-primary-300 hover:text-primary-600"
            onClick={() => {
              setOpenHeading((prev) => !prev);
              setOpenList(false);
              setOpenHighlight(false);
            }}
          >
            {Icons.Editor.Heading}
            <span>{headingLabel}</span>
            <span className="w-3">{Icons.Editor.Dropdown}</span>
          </button>

          {openHeading && (
            <div className="absolute left-0 z-50 mt-2 min-w-[160px] rounded-xl border border-ink-200 bg-white p-2 shadow-xl">
              {[1, 2, 3].map((level) => (
                <button
                  key={level}
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink-700 transition-colors hover:bg-primary-50 hover:text-primary-600"
                  onClick={() => {
                    editor.chain().focus().toggleHeading({ level: level as 1 | 2 | 3 }).run();
                    setOpenHeading(false);
                  }}
                >
                  <span>{level === 1 ? Icons.Editor.Heading1 : level === 2 ? Icons.Editor.Heading2 : Icons.Editor.Heading3}</span>
                  <span>Heading {level}</span>
                </button>
              ))}
              <button
                type="button"
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink-700 transition-colors hover:bg-primary-50 hover:text-primary-600"
                onClick={() => {
                  editor.chain().focus().setParagraph().run();
                  setOpenHeading(false);
                }}
              >
                <span>Paragraph</span>
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            className="flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 shadow-sm transition-colors hover:border-primary-300 hover:text-primary-600"
            onClick={() => {
              setOpenList((prev) => !prev);
              setOpenHeading(false);
              setOpenHighlight(false);
            }}
          >
            {Icons.Editor.List}
            <span>{listLabel}</span>
            <span className="w-3">{Icons.Editor.Dropdown}</span>
          </button>

          {openList && (
            <div className="absolute left-0 z-50 mt-2 min-w-[170px] rounded-xl border border-ink-200 bg-white p-2 shadow-xl">
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink-700 transition-colors hover:bg-primary-50 hover:text-primary-600"
                onClick={() => {
                  editor.chain().focus().toggleBulletList().run();
                  setOpenList(false);
                }}
              >
                {Icons.Editor.BulletList}
                <span>Bullet list</span>
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink-700 transition-colors hover:bg-primary-50 hover:text-primary-600"
                onClick={() => {
                  editor.chain().focus().toggleOrderedList().run();
                  setOpenList(false);
                }}
              >
                {Icons.Editor.OrderedList}
                <span>Numbered list</span>
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink-700 transition-colors hover:bg-primary-50 hover:text-primary-600"
                onClick={() => {
                  editor.chain().focus().toggleTaskList().run();
                  setOpenList(false);
                }}
              >
                {Icons.Editor.TaskList}
                <span>Checklist</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 shadow-sm">
          <label className="text-sm font-medium text-ink-600">Font</label>
          <select
            value={selectedFont}
            onChange={(event) => {
              const nextFont = event.target.value;

              if (nextFont === "default") {
                editor.chain().focus().unsetFontFamily().run();
                return;
              }

              editor.chain().focus().setFontFamily(nextFont).run();
            }}
            className="rounded-md border border-ink-200 bg-white px-2 py-1 text-sm text-ink-700 outline-none transition-colors focus:border-primary-500"
          >
            {fontOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-0.5 rounded-lg bg-white p-1 shadow-sm">
          <button
            className={`tiptap-button ${editorState.isBold ? "tiptap-is-active" : ""}`}
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold"
          >
            {Icons.Editor.Bold}
          </button>
          <button
            className={`tiptap-button ${editorState.isItalic ? "tiptap-is-active" : ""}`}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic"
          >
            {Icons.Editor.Italic}
          </button>
          <button
            className={`tiptap-button ${editorState.isUnderline ? "tiptap-is-active" : ""}`}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Underline"
          >
            {Icons.Editor.Underline}
          </button>
        </div>

        <button
          type="button"
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium shadow-sm transition-colors ${
            editorState.isLink
              ? "border-primary-300 bg-primary-50 text-primary-600"
              : "border-ink-200 bg-white text-ink-700 hover:border-primary-300 hover:text-primary-600"
          }`}
          onClick={toggleLinkEditor}
        >
          {Icons.Editor.Link}
          <span>Link</span>
        </button>

        {!workspaceMode && (
          <>
            <button
              type="button"
              className="flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 shadow-sm transition-colors hover:border-primary-300 hover:text-primary-600"
              onClick={() => setAddImage(true)}
            >
              {Icons.Editor.AddImage}
              <span>Image</span>
            </button>

            <button
              type="button"
              className="flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 shadow-sm transition-colors hover:border-primary-300 hover:text-primary-600"
              onClick={() => setAddYoutube(true)}
            >
              <PiYoutubeLogo className="h-4 w-4" />
              <span>YouTube</span>
            </button>
          </>
        )}

        {!workspaceMode && <div className="rounded-lg border border-ink-200 bg-white px-1 shadow-sm">
          <AddVideo editor={editor} />
        </div>}

        <button
          type="button"
          className="shrink-0 rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm font-medium text-ink-700 transition-colors hover:border-primary-300 hover:text-primary-600"
          onClick={() => {
            setShowAdvanced((prev) => !prev);
            setOpenHighlight(false);
          }}
        >
          {showAdvanced ? "Less tools" : "More tools"}
        </button>

        {workspaceMode && (
          <>
            <div className="min-w-2 flex-1" aria-hidden="true" />
            <button
              type="button"
              onClick={onImportFile}
              disabled={isImporting}
              className="shrink-0 rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isImporting ? "Importing…" : "Import file"}
            </button>
          </>
        )}
      </div>

      {openLinkEditor && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary-100 bg-white p-3">
          <input
            type="text"
            value={linkValue}
            onChange={(event) => setLinkValue(event.target.value)}
            placeholder="Paste a website link"
            className="min-w-[240px] flex-1 rounded-lg border border-ink-200 px-3 py-2 text-sm outline-none focus:border-primary-500"
          />
          <button
            type="button"
            className="rounded-lg bg-primary-600 px-3 py-2 text-sm font-semibold text-white hover:bg-primary-700"
            onClick={applyLink}
          >
            Apply
          </button>
          <button
            type="button"
            className="rounded-lg px-3 py-2 text-sm font-medium text-ink-600 hover:bg-ink-100"
            onClick={() => {
              editor.chain().focus().extendMarkRange("link").unsetLink().run();
              setLinkValue("");
            }}
          >
            Remove
          </button>
        </div>
      )}

      {showAdvanced && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-ink-200 bg-white p-2">
          {workspaceMode && (
            <>
              <button type="button" className="flex items-center gap-2 rounded-lg border border-ink-200 px-3 py-2 text-sm text-ink-700 hover:bg-primary-50" onClick={() => setAddImage(true)}>
                {Icons.Editor.AddImage}<span>Image</span>
              </button>
              <button type="button" className="flex items-center gap-2 rounded-lg border border-ink-200 px-3 py-2 text-sm text-ink-700 hover:bg-primary-50" onClick={() => setAddYoutube(true)}>
                <PiYoutubeLogo className="h-4 w-4" /><span>YouTube</span>
              </button>
              <div className="rounded-lg border border-ink-200 px-1"><AddVideo editor={editor} /></div>
              <span className="tiptap-separator" />
            </>
          )}
          <div className="relative">
            <button
              type="button"
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                editorState.isHighlight
                  ? "bg-primary-50 text-primary-600"
                  : "text-ink-700 hover:bg-primary-50 hover:text-primary-600"
              }`}
              onClick={() => setOpenHighlight((prev) => !prev)}
            >
              {Icons.Editor.Highlight}
              <span>Highlight</span>
            </button>
            {openHighlight && (
              <div className="absolute left-0 z-50 mt-2 flex items-center gap-1 rounded-xl border border-ink-200 bg-white p-2 shadow-xl">
                {highlightColors.map((item) => (
                  <button
                    key={item.color}
                    type="button"
                    className="h-7 w-7 rounded-full border-2 transition-transform hover:scale-110"
                    style={{ backgroundColor: item.color, borderColor: item.border }}
                    onClick={() => {
                      editor.chain().focus().toggleHighlight({ color: item.color }).run();
                      setOpenHighlight(false);
                    }}
                    title={item.label}
                  />
                ))}
                <button
                  type="button"
                  className="rounded-lg px-2 py-1 text-xs font-medium text-ink-600 hover:bg-ink-100"
                  onClick={() => {
                    editor.chain().focus().unsetHighlight().run();
                    setOpenHighlight(false);
                  }}
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-0.5 rounded-lg bg-ink-50 p-1">
            <button
              className={`tiptap-button ${editorState.isAlignLeft ? "tiptap-is-active" : ""}`}
              onClick={() => editor.chain().focus().setTextAlign("left").run()}
              title="Align Left"
            >
              {Icons.Editor.AlignLeft}
            </button>
            <button
              className={`tiptap-button ${editorState.isAlignCenter ? "tiptap-is-active" : ""}`}
              onClick={() => editor.chain().focus().setTextAlign("center").run()}
              title="Align Center"
            >
              {Icons.Editor.AlignCenter}
            </button>
            <button
              className={`tiptap-button ${editorState.isAlignRight ? "tiptap-is-active" : ""}`}
              onClick={() => editor.chain().focus().setTextAlign("right").run()}
              title="Align Right"
            >
              {Icons.Editor.AlignRight}
            </button>
            <button
              className={`tiptap-button ${editorState.isAlignJustify ? "tiptap-is-active" : ""}`}
              onClick={() => editor.chain().focus().setTextAlign("justify").run()}
              title="Justify"
            >
              {Icons.Editor.AlignJustify}
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-lg bg-ink-50 p-1">
            <button
              className={`tiptap-button ${editorState.isBlockquote ? "tiptap-is-active" : ""}`}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              title="Quote"
            >
              {Icons.Editor.Blockquote}
            </button>
            <button
              className={`tiptap-button ${editorState.isCodeBlock ? "tiptap-is-active" : ""}`}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
              title="Code Block"
            >
              {Icons.Editor.CodeBlock}
            </button>
            <button
              className={`tiptap-button ${editorState.isCode ? "tiptap-is-active" : ""}`}
              onClick={() => editor.chain().focus().toggleCode().run()}
              title="Inline Code"
            >
              {Icons.Editor.Code}
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-lg bg-ink-50 p-1">
            <button
              className={`tiptap-button ${editorState.isSuperscript ? "tiptap-is-active" : ""}`}
              onClick={() => editor.chain().focus().toggleSuperscript().run()}
              title="Superscript"
            >
              {Icons.Editor.Superscript}
            </button>
            <button
              className={`tiptap-button ${editorState.isSubscript ? "tiptap-is-active" : ""}`}
              onClick={() => editor.chain().focus().toggleSubscript().run()}
              title="Subscript"
            >
              {Icons.Editor.Subscript}
            </button>
          </div>
        </div>
      )}

      {(openHeading || openList || openHighlight) && (
        <div className="fixed inset-0 z-40" onClick={closeMenus}></div>
      )}

      {addImage && <AddImage editor={editor} onClose={setAddImage} />}
      {addYoutube && <AddYoutube editor={editor} onClose={() => setAddYoutube(false)} />}
    </div>
  );
}

export default Menubar;
