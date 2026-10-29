import { useState, type FormEvent } from "react";
import { Calendar, Info } from "lucide-react";
import type { Schedule } from "./allocation.service";
import { scheduleFromForm } from "./allocation.schedule";

const local = (instant: string | null) => {
  if (!instant) return "";
  const d = new Date(instant);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function ScheduleFields({ initial, nodes = [], busy }: {
  initial?: Schedule; nodes?: { nodeId: string; label: string }[]; busy: boolean;
}) {
  return <fieldset disabled={busy} className="space-y-4">
    <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs text-slate-600">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
      <span>Ngày giờ theo múi giờ trình duyệt. Được nộp sau hạn và ghi nhận nộp muộn.</span>
    </div>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
        Ngày bắt đầu
        <input
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
          type="datetime-local"
          name="startsAt"
          required
          defaultValue={local(initial?.startsAt ?? new Date().toISOString())}
        />
      </label>

      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
        Hạn chung
        <input
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
          type="datetime-local"
          name="deadline"
          defaultValue={local(initial?.deadline ?? null)}
        />
      </label>
    </div>

    <div className="space-y-2.5 pt-1">
      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span>Xóa hạn node để dùng hạn chung; xóa cả hai để bỏ hạn.</span>
      </p>

      {nodes.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {nodes.map(n => (
            <label key={n.nodeId} className="block rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs">
              <span className="mb-1.5 block font-semibold text-slate-800">Hạn: {n.label}</span>
              <input
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
                aria-label={`Hạn: ${n.label}`}
                type="datetime-local"
                name={`node:${n.nodeId}`}
                defaultValue={local(initial?.nodeDeadlines[n.nodeId] ?? null)}
              />
            </label>
          ))}
        </div>
      )}
    </div>
  </fieldset>;
}

export default function AllocationScheduleForm({ schedule, nodes, busy, onSave, onCancel }: {
  schedule: Schedule; nodes: { nodeId: string; label: string }[]; busy: boolean;
  onSave: (s: Schedule) => Promise<void>; onCancel: () => void;
}) {
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const s = scheduleFromForm(e.currentTarget);
    if ((s.deadline && s.deadline < s.startsAt) || Object.values(s.nodeDeadlines).some(d => d < s.startsAt)) {
      setError("Hạn học phải từ ngày bắt đầu trở đi."); return;
    }
    setError(""); void onSave(s);
  }
  return <form onSubmit={submit} className="space-y-4 rounded-2xl border border-blue-200 bg-blue-50/40 p-5 shadow-xs">
    <div className="flex items-center gap-2 border-b border-blue-100 pb-3">
      <Calendar className="h-4 w-4 text-blue-600" />
      <h4 className="text-sm font-semibold text-slate-900">Chỉnh sửa lịch học</h4>
    </div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <ScheduleFields initial={schedule} nodes={nodes} busy={busy} />
    <div className="flex flex-wrap items-center gap-3 pt-2">
      <button disabled={busy} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50">
        Lưu lịch học
      </button>
      <button type="button" disabled={busy} onClick={onCancel} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98]">
        Hủy sửa lịch
      </button>
    </div>
  </form>;
}

