import { useEffect, useState, type FormEvent } from "react";

import {
  AlertCircle,
  BellRing,
  BookOpen,
  Calendar,
  Clock,
  ExternalLink,
  GitBranch,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Users,
} from "lucide-react";
import { classError, classroomService, type ClassGroup } from "./class.service";
import { allocationService, contentKey, type Allocation, type Source, type Version, type Schedule } from "./allocation.service";
import AllocationScheduleForm, { ScheduleFields } from "./AllocationScheduleForm";
import { scheduleFromForm } from "./allocation.schedule";
import { assignedRoadmapUrl } from "../roadmap/assigned-roadmap";


function AllocationComposer({ classId, groups, busy, onCreated, run, onCancel }: {
  classId: string; groups: ClassGroup[]; busy: boolean; onCreated: (a: Allocation) => void;
  run: (f: () => Promise<void>) => Promise<void>; onCancel: () => void;
}) {
  const [sources, setSources] = useState<Source[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [roadmap, setRoadmap] = useState("");
  const [version, setVersion] = useState("");
  const [keys, setKeys] = useState<string[]>([]);
  const [approved, setApproved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setError(""); setLoading(true);
    allocationService.sources().then(s => { if (active) setSources(s); }).catch(e => { if (active) setError(classError(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => {
    let active = true; setVersion(""); setKeys([]); setApproved(false); setVersions([]);
    if (roadmap) {
      setLoading(true); setError("");
      allocationService.versions(roadmap).then(v => { if (active) setVersions(v); })
        .catch(e => { if (active) setError(classError(e)); }).finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [roadmap, reload]);

  const selected = versions.find(v => v.versionId === version);
  const source = sources.find(s => s.roadmapId === roadmap);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (busy || !selected) return;
    const data = new FormData(e.currentTarget);
    const schedule = scheduleFromForm(e.currentTarget);
    if (schedule.deadline && schedule.deadline < schedule.startsAt) { setError("Hạn học phải từ ngày bắt đầu trở đi."); return; }
    void run(async () => onCreated(await allocationService.create(classId, {
      roadmapId: roadmap, versionId: version, groupId: String(data.get("groupId")) || null,
      contentKeys: keys, completionRequirements: String(data.get("requirements")), schedule,
    })));
  }

  return <form onSubmit={submit} className="space-y-5 rounded-2xl border border-blue-200 bg-linear-to-b from-blue-50/70 via-blue-50/20 to-white p-6 shadow-sm">
    <div className="flex items-center gap-2.5 border-b border-blue-100 pb-3">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
        <Sparkles className="h-4 w-4" />
      </div>
      <div>
        <h3 className="text-base font-semibold text-slate-900">Giao roadmap cho lớp</h3>
        <p className="text-xs text-slate-500">Chọn roadmap, phiên bản xuất bản và thiết lập hạn học cho học sinh.</p>
      </div>
    </div>

    {error && (
      <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
        <span>{error}</span>
        <button type="button" onClick={() => setReload(n => n + 1)} className="inline-flex items-center gap-1 font-semibold underline hover:no-underline">
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Thử tải lại nguồn</span>
        </button>
      </div>
    )}

    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
        Roadmap
        <select
          disabled={busy || loading}
          required
          value={roadmap}
          onChange={e => setRoadmap(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
        >
          <option value="">Chọn roadmap</option>
          {sources.map(s => <option key={s.roadmapId} value={s.roadmapId}>{s.name}</option>)}
        </select>
      </label>

      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
        Phiên bản xuất bản
        <select
          disabled={busy || loading}
          required
          value={version}
          onChange={e => {
            const v = versions.find(v => v.versionId === e.target.value);
            setVersion(e.target.value);
            setKeys(v?.contents.map(contentKey) ?? []);
          }}
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
        >
          <option value="">Chọn phiên bản</option>
          {versions.map(v => (
            <option key={v.versionId} value={v.versionId}>
              {new Date(v.publishedAt).toLocaleString()} · {v.versionId.slice(0, 8)}
            </option>
          ))}
        </select>
      </label>
    </div>

    {source && (
      <div className="space-y-3 rounded-xl border border-blue-200/90 bg-white p-4 shadow-xs">
        <p className="text-xs text-slate-600">
          Xuất bản snapshot mới từ bản đang chỉnh sửa. Chỉ nội dung đã kiểm tra và duyệt mới được đưa vào bản xuất bản.
        </p>
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/50">
          {source.contents.map(c => (
            <li key={contentKey(c)} className="flex items-center justify-between p-2.5 text-xs text-slate-700">
              <span className="font-medium">
                <span className="mr-1.5 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">{c.kind}</span>
                {c.title}
              </span>
              {c.kind === "QUIZ" && (
                <a
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
                  href={`/quizzes/${encodeURIComponent(c.contentId)}/questions`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span>Xem/sửa câu hỏi</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </li>
          ))}
        </ul>

        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 select-none cursor-pointer">
          <input
            type="checkbox"
            disabled={busy}
            checked={approved}
            onChange={e => setApproved(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>Tôi đã kiểm tra và duyệt các nội dung trên</span>
        </label>

        <button
          type="button"
          disabled={busy || !approved || loading}
          onClick={() => void run(async () => {
            const saved = await allocationService.publish(roadmap, source.contents);
            setVersions(v => [saved, ...v]); setVersion(saved.versionId); setKeys(saved.contents.map(contentKey)); setApproved(false);
          })}
          className="rounded-xl border border-blue-300 bg-blue-50/60 px-4 py-2 text-xs font-semibold text-blue-700 shadow-xs transition-all hover:bg-blue-100 active:scale-[0.98] disabled:opacity-50"
        >
          Duyệt và xuất bản snapshot
        </button>
      </div>
    )}

    {selected && (
      <fieldset disabled={busy} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <legend className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-600">Nội dung giao kèm</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {selected.contents.map(c => (
            <label key={contentKey(c)} className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50/60 p-2.5 text-xs text-slate-800 transition-colors hover:bg-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={keys.includes(contentKey(c))}
                onChange={e => setKeys(current => e.target.checked ? [...current, contentKey(c)] : current.filter(k => k !== contentKey(c)))}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="font-medium">{c.title} <span className="text-slate-500">({c.kind})</span></span>
            </label>
          ))}
        </div>
      </fieldset>
    )}

    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
      Đối tượng
      <select
        name="groupId"
        disabled={busy}
        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
      >
        <option value="">Cả lớp</option>
        {groups.map(g => <option key={g.groupId} value={g.groupId}>{g.name}</option>)}
      </select>
    </label>

    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
      Yêu cầu hoàn thành
      <textarea
        name="requirements"
        disabled={busy}
        required
        maxLength={5000}
        rows={3}
        placeholder="Nhập hướng dẫn, yêu cầu hoàn thành bài học dành cho học sinh..."
        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100"
      />
    </label>

    <ScheduleFields busy={busy} />

    <div className="flex flex-wrap items-center gap-3 pt-2">
      <button
        disabled={busy || loading || !selected}
        className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50"
      >
        Giao nội dung
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={onCancel}
        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98]"
      >
        Hủy giao
      </button>
    </div>
  </form>;
}

function VersionSwitcher({ item, busy, onSave, onCancel }: { item: Allocation; busy: boolean; onSave: (v: Version, keys: string[]) => Promise<void>; onCancel: () => void }) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [selected, setSelected] = useState("");
  const [keys, setKeys] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true; setError("");
    allocationService.versions(item.roadmapId).then(v => { if (active) setVersions(v); }).catch(e => { if (active) setError(classError(e)); });
    return () => { active = false; };
  }, [item.roadmapId, reload]);

  const version = versions.find(v => v.versionId === selected);

  return <section className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-xs">
    <div className="flex items-center gap-2 border-b border-amber-200/80 pb-3">
      <GitBranch className="h-4 w-4 text-amber-600" />
      <h4 className="text-sm font-semibold text-slate-900">Chuyển phiên bản lộ trình</h4>
    </div>
    {error && (
      <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
        <span>{error}</span>
        <button onClick={() => setReload(n => n + 1)} className="font-semibold underline">Tải lại phiên bản</button>
      </div>
    )}
    <p className="text-xs text-slate-600">Kết quả cũ được giữ ở phiên bản cũ. Việc chuyển chỉ áp dụng lần giao này.</p>
    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
      Phiên bản mới
      <select
        disabled={busy}
        value={selected}
        onChange={e => { setSelected(e.target.value); setKeys(versions.find(v => v.versionId === e.target.value)?.contents.map(contentKey) ?? []); }}
        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-xs outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
      >
        <option value="">Chọn phiên bản</option>
        {versions.filter(v => v.versionId !== item.versionId).map(v => (
          <option key={v.versionId} value={v.versionId}>
            {new Date(v.publishedAt).toLocaleString()} · {v.versionId.slice(0, 8)}
          </option>
        ))}
      </select>
    </label>

    {version && (
      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5">
        <p className="text-xs font-semibold uppercase text-slate-500">Nội dung trong phiên bản mới:</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {version.contents.map(c => (
            <label key={contentKey(c)} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                disabled={busy}
                checked={keys.includes(contentKey(c))}
                onChange={e => setKeys(current => e.target.checked ? [...current, contentKey(c)] : current.filter(k => k !== contentKey(c)))}
                className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              <span className="font-medium">{c.title}</span>
            </label>
          ))}
        </div>
      </div>
    )}

    <div className="flex flex-wrap items-center gap-3 pt-1">
      <button
        disabled={busy || !version}
        onClick={() => version && void onSave(version, keys)}
        className="rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-amber-700 active:scale-[0.98] disabled:opacity-50"
      >
        Xác nhận chuyển phiên bản
      </button>
      <button
        disabled={busy}
        onClick={onCancel}
        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98]"
      >
        Hủy chuyển
      </button>
    </div>
  </section>;
}

export default function ClassAllocations({ classId, owner }: { classId: string; owner: boolean }) {
  const [items, setItems] = useState<Allocation[]>([]);
  const [groups, setGroups] = useState<ClassGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [composing, setComposing] = useState(false);
  const [edit, setEdit] = useState<{ id: string; mode: "schedule" | "version" } | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true; setLoading(true); setError("");
    Promise.all([allocationService.list(classId), classroomService.groups(classId)])
      .then(([a, g]) => { if (active) { setItems(a); setGroups(g); } })
      .catch(e => { if (active) setError(classError(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, reload]);

  useEffect(() => {
    if (!loading && window.location.hash.startsWith("#allocation-")) document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView?.();
  }, [loading, items]);

  async function run(work: () => Promise<void>) {
    if (busy) return; setBusy(true); setError("");
    try { await work(); } catch (e) { setError(classError(e)); } finally { setBusy(false); }
  }

  function replace(saved: Allocation) { setItems(current => current.map(a => a.allocationId === saved.allocationId ? saved : a)); setEdit(null); }

  return <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs" aria-labelledby="allocations-title">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600 shadow-xs">
          <BookOpen className="h-5 w-5" />
        </div>
        <div>
          <h2 id="allocations-title" className="text-xl font-bold text-slate-900">Nội dung được giao</h2>
          <p className="text-xs text-slate-500">Lộ trình học tập và thời hạn hoàn thành bài tập của học sinh.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          disabled={busy}
          onClick={() => setReload(n => n + 1)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
        >
          <RotateCcw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Tải lại lần giao</span>
        </button>
        {owner && (
          <button
            disabled={busy || loading}
            onClick={() => setComposing(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Giao roadmap</span>
          </button>
        )}
      </div>
    </div>

    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
    {loading && <p role="status" className="py-2 text-sm text-slate-500">Đang tải nội dung được giao…</p>}

    {composing && owner && (
      <AllocationComposer
        classId={classId}
        groups={groups}
        busy={busy}
        run={run}
        onCancel={() => setComposing(false)}
        onCreated={a => { setItems(current => [...current, a]); setComposing(false); }}
      />
    )}

    {!loading && !items.length && !error && (
      <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-10 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 shadow-xs">
          <Layers className="h-6 w-6" />
        </div>
        <p className="mt-3 text-base font-semibold text-slate-800">Chưa có nội dung được giao.</p>
        <p className="mt-1 text-xs text-slate-500">Giao roadmap đầu tiên để bắt đầu học tập và theo dõi tiến độ của lớp.</p>
      </div>
    )}

    <div className="space-y-6">
      {items.map(item => <article
        key={item.allocationId}
        id={`allocation-${item.allocationId}`}
        className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all hover:border-slate-300 hover:shadow-md"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-200/80 bg-linear-to-br from-blue-50 to-indigo-50 text-blue-600 shadow-2xs">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold tracking-tight text-slate-900">{item.name}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-sky-50 px-3 py-0.5 text-xs font-semibold text-sky-700 shadow-2xs">
                  <Users className="h-3.5 w-3.5" />
                  {item.groupId ? groups.find(g => g.groupId === item.groupId)?.name ?? "Nhóm đã xóa" : "Cả lớp"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50 px-3 py-0.5 text-xs font-mono font-medium text-slate-600 shadow-2xs">
                  <GitBranch className="h-3.5 w-3.5 text-slate-400" />
                  Phiên bản {item.versionId.slice(0, 8)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-blue-100/80 bg-linear-to-br from-blue-50/50 via-slate-50/40 to-indigo-50/30 p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 mb-1.5 text-xs font-bold uppercase tracking-wider text-blue-800/80">
            <Sparkles className="h-3.5 w-3.5 text-blue-500" />
            <span>Yêu cầu hoàn thành</span>
          </div>
          <p className="text-sm font-medium leading-relaxed text-slate-700 whitespace-pre-wrap">{item.completionRequirements}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-1.5 shadow-2xs">
            <Calendar className="h-3.5 w-3.5 text-blue-500" />
            <span>Bắt đầu: <strong className="font-semibold text-slate-800">{new Date(item.schedule.startsAt).toLocaleString()}</strong></span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-1.5 shadow-2xs">
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            <span>Hạn: <strong className="font-semibold text-slate-800">{item.schedule.deadline ? new Date(item.schedule.deadline).toLocaleString() : "Không có"}</strong></span>
          </div>
        </div>

        {!item.started && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs font-medium text-amber-900 shadow-2xs">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>Chưa đến ngày bắt đầu.</span>
          </div>
        )}

        {item.overdue && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs font-medium text-rose-900 shadow-2xs">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>Đã qua hạn chung. Bạn vẫn có thể nộp bài; hệ thống ghi nhận nộp muộn theo hạn hiệu lực.</span>
          </div>
        )}

        {owner && (
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              disabled={busy}
              onClick={() => setEdit({ id: item.allocationId, mode: "schedule" })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <span>Sửa lịch học</span>
            </button>
            <button
              disabled={busy}
              onClick={() => setEdit({ id: item.allocationId, mode: "version" })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
            >
              <GitBranch className="h-3.5 w-3.5 text-slate-500" />
              <span>Chuyển phiên bản</span>
            </button>
            <button
              disabled={busy}
              onClick={() => void run(async () => { await allocationService.retry(item); })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
            >
              <BellRing className="h-3.5 w-3.5 text-slate-500" />
              <span>Gửi lại thông báo lần giao</span>
            </button>
          </div>
        )}

        {edit?.id === item.allocationId && edit.mode === "schedule" && (
          <AllocationScheduleForm
            key={`${item.allocationId}-${item.revision}`}
            busy={busy}
            schedule={item.schedule}
            nodes={item.nodes}
            onCancel={() => setEdit(null)}
            onSave={(s: Schedule) => run(async () => replace(await allocationService.schedule(item, s)))}
          />
        )}

        {edit?.id === item.allocationId && edit.mode === "version" && (
          <VersionSwitcher
            item={item}
            busy={busy}
            onCancel={() => setEdit(null)}
            onSave={(v, keys) => run(async () => replace(await allocationService.switchVersion(item, v, keys)))}
          />
        )}

        <a href={assignedRoadmapUrl(item)} className="inline-flex rounded-lg bg-blue-600 px-4 py-2 text-white">
          Mở roadmap
        </a>
        <p className="text-sm text-slate-500">Học tài liệu, xem video và làm bài trong trang roadmap.</p>
      </article>)}
    </div>
  </section>;
}

