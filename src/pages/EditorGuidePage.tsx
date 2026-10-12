import DOMPurify from "dompurify";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  HiOutlineSquares2X2,
  HiCursorArrowRays,
  HiOutlineArrowsPointingOut,
  HiOutlineClipboard,
  HiOutlinePaintBrush,
  HiOutlineCommandLine,
  HiOutlineArrowUpTray,
  HiOutlineEye,
} from "react-icons/hi2";
import { FiChevronDown, FiChevronRight } from "react-icons/fi";

/* ─────────────────────────────────────────────
   Video placeholder — swap src when you record
   Videos go in: /public/videos/guide/
   ───────────────────────────────────────────── */
function VideoPlaceholder({ src, title }: { src: string; title: string }) {
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-ink-200 bg-ink-50 shadow-sm">
      {src ? (
        <video
          src={src}
          controls
          className="w-full rounded-xl"
          title={title}
        />
      ) : (
        <div className="flex h-52 flex-col items-center justify-center gap-3 text-ink-400">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ink-200">
            <svg viewBox="0 0 24 24" className="h-7 w-7 fill-ink-400">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
          <p className="text-sm font-medium">Video coming soon</p>
          <p className="text-xs text-ink-400">
            Place your recording at{" "}
            <code className="rounded bg-ink-200 px-1 py-0.5 text-[11px]">
              {src || "public/videos/guide/<filename>.mp4"}
            </code>
          </p>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Collapsible section card
   ───────────────────────────────────────────── */
type Section = {
  id: string;
  icon: React.ReactNode;
  color: string;         // Tailwind bg + text pair, e.g. "bg-primary-100 text-primary-600"
  title: string;
  subtitle: string;
  videoSrc: string;      // empty string = placeholder shown
  steps: string[];
  tips?: string[];
};

function GuideSection({ section }: { section: Section }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-sm transition-shadow duration-200 ${
        open ? "shadow-md" : "hover:shadow-md"
      }`}
    >
      {/* Header row */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-4 px-6 py-5 text-left"
      >
        <div
          className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${section.color}`}
        >
          {section.icon}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-ink-900">{section.title}</p>
          <p className="mt-0.5 text-sm text-ink-500 truncate">{section.subtitle}</p>
        </div>
        {open ? (
          <FiChevronDown className="h-5 w-5 flex-shrink-0 text-ink-400" />
        ) : (
          <FiChevronRight className="h-5 w-5 flex-shrink-0 text-ink-400" />
        )}
      </button>

      {/* Expanded body */}
      {open && (
        <div className="border-t border-ink-100 px-6 pb-6 pt-4">
          <VideoPlaceholder src={section.videoSrc} title={section.title} />

          <h4 className="mt-5 text-xs font-semibold uppercase tracking-widest text-ink-400">
            Steps
          </h4>
          <ol className="mt-2 space-y-2">
            {section.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-ink-700">
                <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-ink-100 text-[11px] font-bold text-ink-500">
                  {i + 1}
                </span>
                <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(step) }} />
              </li>
            ))}
          </ol>

          {section.tips && section.tips.length > 0 && (
            <>
              <h4 className="mt-5 text-xs font-semibold uppercase tracking-widest text-ink-400">
                Tips
              </h4>
              <ul className="mt-2 space-y-1.5">
                {section.tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-ink-600">
                    <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-amber-400" />
                    <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(tip) }} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Keyboard shortcut table
   ───────────────────────────────────────────── */
function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-ink-300 bg-ink-50 px-1.5 py-0.5 text-[11px] font-semibold text-ink-700 shadow-sm">
      {children}
    </kbd>
  );
}

const shortcuts = [
  { keys: ["Ctrl", "A"], desc: "Select all nodes" },
  { keys: ["Ctrl", "C"], desc: "Copy selected nodes" },
  { keys: ["Ctrl", "V"], desc: "Paste copied nodes" },
  { keys: ["Ctrl", "Z"], desc: "Undo last change" },
  { keys: ["Delete"], desc: "Remove selected nodes or edges" },
  { keys: ["Esc"], desc: "Deselect everything" },
  { keys: ["Ctrl", "+ click"], desc: "Add / remove node from selection" },
  { keys: ["Space", "+ drag"], desc: "Pan the canvas" },
];

/* ─────────────────────────────────────────────
   Section data
   (set videoSrc to real path once recorded)
   ───────────────────────────────────────────── */
const sections: Section[] = [
  {
    id: "add-nodes",
    icon: <HiOutlineSquares2X2 className="h-5 w-5" />,
    color: "bg-primary-100 text-primary-600",
    title: "Adding Nodes",
    subtitle: "Drag nodes from the toolbar onto the canvas",
    videoSrc: "/videos/guide/guid_new_node.mp4", // → /videos/guide/02-connect-nodes.mp4
    steps: [
      "Open a roadmap in the <strong>Editor</strong>.",
      "Find the bottom toolbar — it contains node types: <em>Topic</em>, <em>Label</em>, <em>Group</em>, <em>Paragraph</em>, <em>Resource</em>.",
      "Click and drag a node type onto the canvas. Release to place it.",
      "Double-click the node to edit its label inline.",
    ],
    tips: [
      "Use <strong>Topic</strong> nodes for main concepts and <strong>Label</strong> nodes for section headings.",
      "Hold <strong>Ctrl+Z</strong> to undo a misplaced node.",
    ],
  },
  {
    id: "connect-nodes",
    icon: <HiCursorArrowRays className="h-5 w-5" />,
    color: "bg-emerald-100 text-emerald-600",
    title: "Connecting Nodes (Edges)",
    subtitle: "Draw arrows between nodes to show relationships",
    videoSrc: "/videos/guide/guid_connect_node.mp4", // → /videos/guide/02-connect-nodes.mp4
    steps: [
      "Hover over a node — small circular <strong>handles</strong> appear on each side.",
      "Click and drag from one handle to another handle on a different node.",
      "Release over the target handle to create an edge.",
      "Click the edge to select it and see styling options in the right panel.",
      "Hover the edge and click the <strong>red × button</strong> to delete it.",
    ],
    tips: [
      "Each node has <em>top/bottom/left/right</em> handles for precise routing.",
      "You can also delete a selected edge with the <strong>Delete</strong> key.",
    ],
  },
  {
    id: "multiselect",
    icon: <HiOutlineArrowsPointingOut className="h-5 w-5" />,
    color: "bg-violet-100 text-violet-600",
    title: "Multi-Select & Move",
    subtitle: "Select, move, and arrange multiple nodes at once",
    videoSrc: "", // → /videos/guide/03-multiselect.mp4
    steps: [
      "Drag on an <strong>empty area</strong> of the canvas to draw a selection rectangle.",
      "Hold <strong>Ctrl</strong> and click individual nodes to add or remove them from the selection.",
      "Drag any selected node to move the whole group.",
      "Press <strong>Ctrl+C</strong> then <strong>Ctrl+V</strong> to duplicate the selection (pasted 30 px offset).",
      "Press <strong>Esc</strong> to deselect all.",
    ],
    tips: [
      "The blue selection count pill (bottom-right) shows how many nodes are selected.",
      "Smart alignment guides (red lines) appear while dragging — use them to line up nodes perfectly.",
    ],
  },
  {
    id: "copy-paste",
    icon: <HiOutlineClipboard className="h-5 w-5" />,
    color: "bg-amber-100 text-amber-600",
    title: "Copy, Paste & Undo",
    subtitle: "Duplicate content and revert mistakes",
    videoSrc: "", // → /videos/guide/04-copy-paste.mp4
    steps: [
      "Select one or more nodes (<strong>Ctrl+A</strong> selects all).",
      "Press <strong>Ctrl+C</strong> to copy.",
      "Press <strong>Ctrl+V</strong> to paste — copies appear slightly offset.",
      "Press <strong>Ctrl+Z</strong> to undo any change (node moves, deletions, connections, etc.).",
    ],
    tips: [
      "Undo works for <em>node moves, additions, deletions, and edge changes</em>.",
      "Paste keeps the same style and content as the originals.",
    ],
  },
  {
    id: "style-edges",
    icon: <HiOutlinePaintBrush className="h-5 w-5" />,
    color: "bg-pink-100 text-pink-600",
    title: "Styling Nodes & Edges",
    subtitle: "Customize colors, fonts, path types, and arrow styles",
    videoSrc: "", // → /videos/guide/05-styling.mp4
    steps: [
      "Click a <strong>node</strong> to select it — the right panel shows <em>Node Properties</em>.",
      "Adjust background color, text color, font, border radius, and size.",
      "Click an <strong>edge</strong> to select it — the right panel shows <em>Edge Properties</em>.",
      "Change edge <em>color</em>, <em>width</em>, <em>path type</em> (Bezier / Straight / Step / Smooth), and <em>arrow style</em>.",
      "Use <strong>Preset Styles</strong> to apply a consistent look in one click.",
    ],
    tips: [
      "The <em>Roadmap</em> preset gives clean straight black connectors.",
      "Edge color and arrow color update together when you pick a new color.",
    ],
  },
  {
    id: "shortcuts",
    icon: <HiOutlineCommandLine className="h-5 w-5" />,
    color: "bg-ink-100 text-ink-600",
    title: "Keyboard Shortcuts",
    subtitle: "Work faster with these keyboard shortcuts",
    videoSrc: "",
    steps: [],   // rendered via the shortcut table below
    tips: [],
  },
  {
    id: "import-export",
    icon: <HiOutlineArrowUpTray className="h-5 w-5" />,
    color: "bg-accent-100 text-accent-600",
    title: "Import & Export",
    subtitle: "Save your roadmap as JSON or load an existing one",
    videoSrc: "", // → /videos/guide/06-import-export.mp4
    steps: [
      "Click <strong>Export JSON</strong> in the editor header to download the current roadmap as a <code>.json</code> file.",
      "Click <strong>Import JSON</strong> to upload a previously exported file — this <em>replaces</em> the current canvas.",
      "Confirm the overwrite prompt if the canvas already has content.",
      "The import sets nodes, edges, name, and description from the file.",
    ],
    tips: [
      "Export before importing to keep a backup of the current state.",
      "The JSON format is the same for all roadmaps — use it to copy content between roadmaps.",
    ],
  },
  {
    id: "live-view",
    icon: <HiOutlineEye className="h-5 w-5" />,
    color: "bg-primary-100 text-primary-600",
    title: "Live View",
    subtitle: "Preview the published read-only roadmap",
    videoSrc: "", // → /videos/guide/07-live-view.mp4
    steps: [
      "Click <strong>Live View</strong> in the editor header.",
      "A modal appears — wait 3 seconds while recent edits sync to the server.",
      "The progress bar fills to 100 % when ready.",
      "Click <strong>Open Live View</strong> to navigate to the public read-only view.",
    ],
    tips: [
      "Live View is the page your students or collaborators will see.",
      "You can return to editing at any time from the dashboard.",
    ],
  },
];

/* ─────────────────────────────────────────────
   Page
   ───────────────────────────────────────────── */
export default function EditorGuidePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      {/* Hero */}
      <div className="mb-10 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-600">
          Editor Guide
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink-900">
          How to use the Roadmap Editor
        </h1>
        <p className="mt-3 text-base text-ink-500">
          Step-by-step instructions for building, connecting, and styling your
          roadmaps. Expand any section to follow along with the video.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link
            to="/dashboard"
            className="rounded-lg bg-ink-900 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-ink-700 transition-colors"
          >
            Open Editor
          </Link>
          <a
            href="#shortcuts"
            className="rounded-lg border border-ink-200 bg-white px-5 py-2.5 text-sm font-medium text-ink-700 shadow-sm hover:bg-ink-50 transition-colors"
          >
            View Shortcuts
          </a>
        </div>
      </div>

      {/* Sections */}
      <div className="space-y-4">
        {sections.map((section) =>
          section.id === "shortcuts" ? (
            /* Shortcut section has a custom body */
            <div
              key={section.id}
              id="shortcuts"
              className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-sm"
            >
              <div className="flex items-center gap-4 px-6 py-5">
                <div
                  className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${section.color}`}
                >
                  {section.icon}
                </div>
                <div>
                  <p className="font-semibold text-ink-900">{section.title}</p>
                  <p className="mt-0.5 text-sm text-ink-500">{section.subtitle}</p>
                </div>
              </div>
              <div className="border-t border-ink-100 px-6 pb-6 pt-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-semibold uppercase tracking-widest text-ink-400">
                      <th className="pb-2 pr-8">Keys</th>
                      <th className="pb-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {shortcuts.map((s, i) => (
                      <tr key={i} className="py-2">
                        <td className="py-2.5 pr-8">
                          <span className="flex flex-wrap gap-1">
                            {s.keys.map((k, ki) => (
                              <Kbd key={ki}>{k}</Kbd>
                            ))}
                          </span>
                        </td>
                        <td className="py-2.5 text-ink-700">{s.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <GuideSection key={section.id} section={section} />
          ),
        )}
      </div>

      {/* Footer note */}
      <div className="mt-10 rounded-2xl border border-dashed border-ink-300 bg-ink-50 px-6 py-5 text-center">
        <p className="text-sm text-ink-500">
          Videos go in{" "}
          <code className="rounded bg-ink-200 px-1.5 py-0.5 text-xs font-medium">
            public/videos/guide/
          </code>
          . Name them{" "}
          <code className="rounded bg-ink-200 px-1.5 py-0.5 text-xs font-medium">
            01-add-nodes.mp4
          </code>
          ,{" "}
          <code className="rounded bg-ink-200 px-1.5 py-0.5 text-xs font-medium">
            02-connect-nodes.mp4
          </code>
          , … and update the <code className="rounded bg-ink-200 px-1.5 py-0.5 text-xs font-medium">videoSrc</code> field
          in <code className="rounded bg-ink-200 px-1.5 py-0.5 text-xs font-medium">EditorGuidePage.tsx</code>.
        </p>
      </div>
    </div>
  );
}
