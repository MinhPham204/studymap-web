import { useEffect, useMemo, useRef, useState } from "react";
import type { RoadmapCategory } from "../../../../types/dto/roadmap.dto";

type Props = {
  categories: RoadmapCategory[];
  value: string;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (id: string) => void;
};

export default function RoadmapCategoryPicker({ categories, value, disabled, invalid, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = categories.find((category) => category.id === value);
  const groups = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    const grouped = new Map<string, RoadmapCategory[]>();
    categories.filter((category) => `${category.name} ${category.groupName ?? ""}`.toLocaleLowerCase().includes(term))
      .forEach((category) => {
        const name = category.groupName || "Chưa phân nhóm";
        grouped.set(name, [...(grouped.get(name) ?? []), category]);
      });
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b, "vi"));
  }, [categories, search]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("pointerdown", onPointerDown); document.removeEventListener("keydown", onKeyDown); };
  }, [open]);

  return <div className="roadmap-category-picker" ref={rootRef}>
    <button type="button" id="roadmap-category-trigger" className={`roadmap-category-picker__trigger ${invalid ? "is-invalid" : ""}`} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={() => setOpen((current) => !current)}>
      <span><small>Category</small><strong>{selected?.name ?? "Choose a category"}</strong>{selected?.groupName && <em>{selected.groupName}</em>}</span>
      <span className="roadmap-category-picker__chevron" aria-hidden="true">⌄</span>
    </button>
    {open && <div className="roadmap-category-picker__popover" role="dialog" aria-label="Choose roadmap category">
      <label className="roadmap-category-picker__search"><span aria-hidden="true">⌕</span><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search categories" aria-label="Search categories" /></label>
      {groups.length === 0 ? <p className="roadmap-category-picker__empty">{categories.length ? "No categories match your search." : "No categories are available."}</p> : <div className="roadmap-category-picker__groups">
        {groups.map(([group, items]) => <details key={group} open={Boolean(search) || items.some((item) => item.id === value)}>
          <summary><span className="roadmap-category-picker__group-name">{group}</span><span className="roadmap-category-picker__group-meta"><small>{items.length}</small><span className="roadmap-category-picker__chevron" aria-hidden="true">⌄</span></span></summary>
          <div className="roadmap-category-picker__options">{items.map((item) => <button type="button" key={item.id} className={item.id === value ? "is-selected" : ""} onClick={() => { onChange(item.id); setOpen(false); setSearch(""); }}><span>{item.name}</span>{item.id === value && <span aria-label="Selected">✓</span>}</button>)}</div>
        </details>)}
      </div>}
    </div>}
  </div>;
}
