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
  return <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-200 bg-white p-5 text-ink-900">
    <label className="block text-sm font-semibold">Class name
      <input autoFocus required maxLength={200} value={name} onChange={e => setName(e.target.value)}
        className="mt-1 w-full rounded-xl border border-ink-300 p-3 font-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:bg-ink-50" disabled={busy} />
    </label>
    <label className="block text-sm font-semibold">Description
      <textarea maxLength={2000} value={description} onChange={e => setDescription(e.target.value)} rows={3}
        className="mt-1 w-full rounded-xl border border-ink-300 p-3 font-normal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:bg-ink-50" disabled={busy} />
    </label>
    <div className="flex gap-3">
      <button type="submit" disabled={busy || !name.trim()} className="rounded-xl bg-primary-700 px-4 py-2 text-white hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? "Saving..." : "Save class"}
      </button>
      <button type="button" disabled={busy} onClick={onCancel} className="rounded-xl border border-ink-300 px-4 py-2 hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-50">Cancel</button>
    </div>
  </form>;
}
