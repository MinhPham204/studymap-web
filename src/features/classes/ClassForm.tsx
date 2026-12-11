import { useState, type FormEvent } from "react";
import type { ClassInput } from "./class.service";
import { CLASS_COLORS, classColorAvatar, classInitials } from "./class-presentation";
import { CLASS_BANNERS, classBanner } from "./class-banners";

export default function ClassForm({ initial, busy, onSave, onCancel }: {
  initial?: ClassInput; busy: boolean; onSave: (input: ClassInput) => Promise<void>; onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [classColor, setClassColor] = useState(initial?.classColor || CLASS_COLORS[0].id);
  const [bannerId, setBannerId] = useState(initial?.bannerId || CLASS_BANNERS[0].id);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim() && !busy) void onSave({ name: name.trim(), description: description.trim(), ...(!initial ? { classColor, bannerId } : {}) });
  }
  return <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-200 bg-white p-5 text-ink-900">
    <label className="block text-sm font-semibold">Class name
      <input autoFocus required maxLength={200} value={name} onChange={e => setName(e.target.value)}
        className="mt-1 w-full rounded-xl border border-ink-300 p-3 font-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:bg-ink-50" disabled={busy} />
    </label>
    <label className="block text-sm font-semibold">Description
      <textarea maxLength={2000} value={description} onChange={e => setDescription(e.target.value)} rows={3}
        className="mt-1 w-full rounded-xl border border-ink-300 p-3 font-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:bg-ink-50" disabled={busy} />
    </label>
    {!initial && <fieldset disabled={busy} className="space-y-3">
      <legend className="text-sm font-semibold text-[var(--foreground)]">Class template</legend>
      <p className="text-sm text-[var(--foreground-muted)]">Choose a subject illustration for your class.</p>
      <div className="relative overflow-hidden rounded-xl bg-[var(--surface-muted)]">
        <img src={classBanner("", bannerId).src} alt="" className="aspect-3/1 w-full object-cover" />
        <span className="absolute left-4 top-4 max-w-1/2 wrap-anywhere rounded-lg bg-white/85 px-3 py-2 text-lg font-bold text-ink-950 shadow-sm">
          {name.trim() || "Your class name"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label="Class template">
        {CLASS_BANNERS.map(banner => <label key={banner.id} className="cursor-pointer">
          <input type="radio" name="class-banner" value={banner.id} checked={bannerId === banner.id}
            onChange={() => setBannerId(banner.id)} className="peer sr-only" />
          <span className="block overflow-hidden rounded-xl border-2 border-[var(--border)] bg-[var(--surface)] peer-checked:border-[var(--accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent)] peer-disabled:opacity-50">
            <img src={banner.src} alt="" loading="lazy" className="aspect-3/1 w-full object-cover" />
            <span className="block px-2 py-2 text-xs font-semibold text-[var(--foreground)]">{banner.label}{bannerId === banner.id ? " ✓" : ""}</span>
          </span>
        </label>)}
      </div>
      <p className="text-sm font-semibold text-[var(--foreground)]">Class color</p>
      <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3">
        <span aria-hidden="true" className={`grid size-12 shrink-0 place-items-center rounded-xl font-bold ${classColorAvatar(classColor)}`}>{classInitials(name || "Your class")}</span>
        <span className="min-w-0 wrap-anywhere font-semibold text-[var(--foreground)]">{name.trim() || "Your class name"}</span>
      </div>
      <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Class color">
        {CLASS_COLORS.map(color => <label key={color.id} className="cursor-pointer">
          <input type="radio" name="class-color" value={color.id} checked={classColor === color.id}
            onChange={() => setClassColor(color.id)} className="peer sr-only" />
          <span className={`grid size-10 place-items-center rounded-full ${color.swatch} ring-offset-2 peer-checked:ring-2 peer-checked:ring-[var(--accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-[var(--accent)] peer-disabled:opacity-50`}>
            <span className="sr-only">{color.label}</span>
            {classColor === color.id && <span aria-hidden="true" className="text-lg font-bold text-white">✓</span>}
          </span>
        </label>)}
      </div>
    </fieldset>}
    <div className="flex gap-3">
      <button type="submit" disabled={busy || !name.trim()} className="rounded-xl bg-primary-700 px-4 py-2 text-white hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? "Saving..." : "Save class"}
      </button>
      <button type="button" disabled={busy} onClick={onCancel} className="rounded-xl border border-ink-300 px-4 py-2 hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50">Cancel</button>
    </div>
  </form>;
}
