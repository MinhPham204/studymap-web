import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, Clock, ExternalLink, RotateCcw } from "lucide-react";
import { classError } from "./class.service";
import { learningAlertService, type LearningAlert } from "./learning-alert.service";

export default function ClassLearningAlerts({ classId }: { classId: string }) {
  const { hash } = useLocation();
  const target = hash.startsWith("#learning-alert-") ? hash.substring(1) : "";
  const [expanded, setExpanded] = useState(false);
  const [items, setItems] = useState<LearningAlert[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [reload, setReload] = useState(0);
  const open = expanded || !!target;

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true); setError(""); setItems([]);
    learningAlertService.list(classId).then(data => { if (active) setItems(data); })
      .catch(e => { if (active) setError(classError(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [classId, open, reload, target]);

  useEffect(() => { if (target && !loading) document.getElementById(target)?.scrollIntoView?.({ block: "center" }); }, [target, loading, items]);

  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all duration-200 hover:border-slate-300" aria-label="Cảnh báo học tập">
    <button
      type="button"
      aria-expanded={open}
      onClick={() => setExpanded(!expanded)}
      className="flex w-full items-center justify-between p-5 text-left transition-colors hover:bg-slate-50/80"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50 text-amber-600 shadow-xs">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <span className="font-semibold text-slate-900">Cảnh báo học tập</span>
          <span className="ml-2.5 inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            Hằng ngày 08:00
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 text-slate-400">
        <span className="text-xs text-slate-500">{open ? "Thu gọn" : "Xem chi tiết"}</span>
        <ChevronDown className={`h-5 w-5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </div>
    </button>

    {open && <div className="space-y-4 border-t border-slate-100 bg-slate-50/40 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-slate-400" />
          <span>Thông báo lúc 08:00 (UTC+7). Chỉ hiển thị cảnh báo còn hiệu lực.</span>
        </div>
        <button
          onClick={() => setReload(x => x + 1)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          <RotateCcw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Tải lại cảnh báo</span>
        </button>
      </div>

      {loading && <p role="status" className="py-2 text-sm text-slate-500">Đang tải cảnh báo…</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">{error}</p>}

      {!loading && !error && target && !items.some(a => `learning-alert-${a.id}` === target) && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          Cảnh báo này không còn hiệu lực hoặc bạn không còn quyền xem.
        </div>
      )}

      {!loading && !error && !items.length && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50/50 p-5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>Không có cảnh báo đang hiệu lực.</span>
        </div>
      )}

      <div className="space-y-3">
        {items.map(a => <article
          key={a.id}
          id={`learning-alert-${a.id}`}
          className="space-y-2.5 rounded-xl border border-amber-200/90 bg-white p-4 shadow-xs transition-all hover:border-amber-300"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              {a.type === "INACTIVE" ? "Ngừng hoạt động 7 ngày" : a.type === "OVERDUE" ? "Bài học quá hạn" : "Bài học đến hạn trong 24 giờ"}
            </h3>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 border border-amber-200/60">
              {a.type === "INACTIVE" ? "Inactive" : a.type === "OVERDUE" ? "Overdue" : "Due soon"}
            </span>
          </div>

          {a.type === "INACTIVE" ? (
            <p className="text-sm text-slate-600">Học sinh: <strong className="text-slate-800">{a.studentName || a.studentId}</strong>. Mốc hoạt động: {new Date(a.basis).toLocaleString("vi-VN")}.</p>
          ) : (
            <>
              <p className="text-sm text-slate-700">
                <span className="font-medium text-slate-900">{a.nodeLabel || a.nodeId}</span> — Hạn: {new Date(a.basis).toLocaleString("vi-VN")}
              </p>
              <p className="text-xs text-slate-600">Hoạt động bắt buộc còn thiếu: {a.missing.join(", ")}</p>
              {a.allocationId && (
                <div className="pt-1">
                  <a
                    href={`#allocation-${encodeURIComponent(a.allocationId)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100"
                  >
                    Mở nội dung học
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </>
          )}
        </article>)}
      </div>
    </div>}
  </section>;
}

