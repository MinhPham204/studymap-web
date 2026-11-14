import { roadmapPanelId, roadmapTabId, type RoadmapTabId } from "./roadmap-tab-ids";

export type RoadmapTab = {
  id: RoadmapTabId;
  label: string;
  /** Total from the API pagination metadata; omitted when it is not known. */
  count?: number | null;
};

export type { RoadmapTabId };

type RoadmapTabsProps = {
  tabs: RoadmapTab[];
  active: RoadmapTabId;
  onChange: (tab: RoadmapTabId) => void;
};

export default function RoadmapTabs({ tabs, active, onChange }: RoadmapTabsProps) {
  const move = (index: number, delta: number) => {
    const next = tabs[(index + delta + tabs.length) % tabs.length];
    onChange(next.id);
    document.getElementById(roadmapTabId(next.id))?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Roadmap lists"
      className="scrollbar-hide flex gap-6 overflow-x-auto overflow-y-hidden border-b border-[var(--border)]"
    >
      {tabs.map((tab, index) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            id={roadmapTabId(tab.id)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={roadmapPanelId(tab.id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                event.preventDefault();
                move(index, 1);
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                move(index, -1);
              }
            }}
            className={`-mb-px shrink-0 border-b-2 px-0.5 pb-3 pt-1 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 ${
              selected
                ? "border-primary-500 text-accent-500"
                : "border-transparent text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {tab.label}
            {typeof tab.count === "number" ? (
              <span className="ml-1.5 font-normal text-[var(--foreground-subtle)]">
                ({tab.count})
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
