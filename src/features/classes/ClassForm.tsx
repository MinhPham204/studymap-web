import { useState, type FormEvent } from "react";
import type { ClassInput } from "./class.service";

export default function ClassForm({ initial, busy, onSave, onCancel }: {
  initial?: ClassInput; busy: boolean; onSave: (input: ClassInput) => Promise<void>; onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name || "");
  const [description, setDescription] = useState(initial?.description || "");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim() && !busy) void onSave({ name: name.trim(), description: description.trim() });
  }
  return <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
    <label className="block text-sm font-medium">Class name
      <input autoFocus required maxLength={200} value={name} onChange={e => setName(e.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-300 p-3" disabled={busy} />
    </label>
    <label className="block text-sm font-medium">Description
      <textarea maxLength={2000} value={description} onChange={e => setDescription(e.target.value)} rows={3}
        className="mt-1 w-full rounded-lg border border-slate-300 p-3" disabled={busy} />
    </label>
    <div className="flex gap-3">
      <button type="submit" disabled={busy || !name.trim()} className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50">
        {busy ? "Saving..." : "Save class"}
      </button>
      <button type="button" disabled={busy} onClick={onCancel} className="rounded-lg border px-4 py-2">Cancel</button>
    </div>
  </form>;
}
