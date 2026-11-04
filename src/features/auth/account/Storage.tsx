import { useCallback, useEffect, useState } from "react";
import {
  storageService,
  type FileInfoResponse,
  type RoadmapStorageUsageItem,
  type RoadmapStorageUsageSummary,
} from "../../../service/storage.service";
import { PaymentService } from "../../../service/payment.service";
import { RoadmapService } from "../../../service/roadmap.service";
import {
  HiOutlineDatabase,
  HiOutlineFolder,
  HiOutlineDocumentDownload,
  HiOutlineChevronDown,
  HiOutlineChevronRight,
  HiOutlineDocument,
} from "react-icons/hi";
import { MdOutlineMap } from "react-icons/md";
import { FaGem } from "react-icons/fa6";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function fileIcon(contentType: string): string {
  if (contentType.startsWith("image/")) return "🖼️";
  if (contentType === "application/pdf") return "📄";
  if (contentType.startsWith("video/")) return "🎬";
  if (contentType.startsWith("audio/")) return "🎵";
  if (contentType.includes("zip") || contentType.includes("tar")) return "🗜️";
  return "📁";
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PlanLimits {
  maxRoadmaps: number;
  storageGb: number;
}

type RoadmapNameMap = Record<string, string>;
type FilesCache = Record<string, FileInfoResponse[]>;
type LoadingMap = Record<string, boolean>;
type ErrorMap = Record<string, string>;

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function Storage() {
  const [summary, setSummary] = useState<RoadmapStorageUsageSummary | null>(null);
  const [items, setItems] = useState<RoadmapStorageUsageItem[]>([]);
  const [roadmapNames, setRoadmapNames] = useState<RoadmapNameMap>({});
  const [planLimits, setPlanLimits] = useState<PlanLimits | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filesCache, setFilesCache] = useState<FilesCache>({});
  const [filesLoading, setFilesLoading] = useState<LoadingMap>({});
  const [filesError, setFilesError] = useState<ErrorMap>({});

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [summaryRes, itemsRes, roadmapsRes, limitsRes] = await Promise.all([
        storageService.getMyRoadmapStorageSummary(),
        storageService.getMyRoadmapStorageItems(),
        RoadmapService.getMyRoadmap({ size: 200, page: 1 }),
        PaymentService.getPlanLimits().catch(() => null),
      ]);

      setSummary(summaryRes.result ?? null);
      setItems(itemsRes.result ?? []);

      const nameMap: RoadmapNameMap = {};
      for (const rm of roadmapsRes.result?.data ?? []) {
        nameMap[rm.id] = rm.name;
      }
      setRoadmapNames(nameMap);

      const limits = limitsRes?.result ?? limitsRes?.data;
      if (limits) setPlanLimits({ maxRoadmaps: limits.maxRoadmaps, storageGb: limits.storageGb });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load storage statistics.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleExpandRoadmap = useCallback(
    async (roadmapId: string) => {
      if (expandedId === roadmapId) {
        setExpandedId(null);
        return;
      }
      setExpandedId(roadmapId);
      if (filesCache[roadmapId]) return;

      setFilesLoading((prev) => ({ ...prev, [roadmapId]: true }));
      setFilesError((prev) => ({ ...prev, [roadmapId]: "" }));
      try {
        const res = await storageService.getFilesByRoadmap(roadmapId);
        setFilesCache((prev) => ({ ...prev, [roadmapId]: res.result ?? [] }));
      } catch (err) {
        setFilesError((prev) => ({
          ...prev,
          [roadmapId]: err instanceof Error ? err.message : "Failed to load files.",
        }));
      } finally {
        setFilesLoading((prev) => ({ ...prev, [roadmapId]: false }));
      }
    },
    [expandedId, filesCache],
  );

  if (isLoading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;
  if (!summary || (summary.totalFiles === 0 && summary.totalBytes === 0)) {
    return <EmptyState />;
  }

  const perRoadmapLimit = (planLimits?.storageGb ?? 0) * 1024 * 1024 * 1024;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink-900">Roadmap Storage</h2>
        <p className="text-sm text-ink-500 mt-1">
          Storage usage across your roadmaps. Each roadmap has its own quota based on your plan.
        </p>
      </div>

      {/* Plan quota banner */}
      <PlanQuotaBanner perRoadmapLimit={perRoadmapLimit} />

      {/* Summary stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard
          icon={<HiOutlineDatabase className="w-5 h-5 text-primary-600" />}
          label="Total Storage Used"
          value={formatBytes(summary.totalBytes)}
        />
        <SummaryCard
          icon={<HiOutlineFolder className="w-5 h-5 text-emerald-600" />}
          label="Total Files"
          value={String(summary.totalFiles)}
        />
        <SummaryCard
          icon={<MdOutlineMap className="w-5 h-5 text-purple-600" />}
          label="Roadmaps with Files"
          value={String(summary.roadmapCount)}
        />
      </div>

      {/* Per-roadmap breakdown */}
      {items.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-ink-700 mb-3">Per-Roadmap Breakdown</h3>
          <div className="border border-ink-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-ink-50 text-ink-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-3 font-medium">Roadmap</th>
                  <th className="text-right px-4 py-3 font-medium">Files</th>
                  <th className="text-right px-4 py-3 font-medium">Used</th>
                  <th className="text-right px-4 py-3 font-medium">Limit</th>
                  <th className="text-right px-4 py-3 font-medium">Last Upload</th>
                  <th className="text-right px-4 py-3 font-medium w-32">Usage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {items.map((item) => {
                  const limit = item.maxStorage ?? perRoadmapLimit;
                  const pct = limit > 0 ? Math.min((item.totalBytes / limit) * 100, 100) : 0;
                  const barColor =
                    pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-400" : "bg-primary-500";

                  return (
                    <>
                      <tr
                        key={item.roadmapId}
                        className="hover:bg-ink-50 transition-colors cursor-pointer"
                        onClick={() => void handleExpandRoadmap(item.roadmapId)}
                      >
                        <td className="px-4 py-3 text-ink-900 font-medium">
                          <span className="flex items-center gap-1.5">
                            {expandedId === item.roadmapId ? (
                              <HiOutlineChevronDown className="w-4 h-4 text-ink-400 shrink-0" />
                            ) : (
                              <HiOutlineChevronRight className="w-4 h-4 text-ink-400 shrink-0" />
                            )}
                            <span className="truncate max-w-[180px]">
                              {roadmapNames[item.roadmapId] || item.roadmapId}
                            </span>
                          </span>
                        </td>
                        <td className="px-4 py-3 text-ink-600 text-right tabular-nums">
                          {item.fileCount}
                        </td>
                        <td className="px-4 py-3 text-ink-600 text-right tabular-nums">
                          {item.usedStorageFormatted ?? formatBytes(item.totalBytes)}
                        </td>
                        <td className="px-4 py-3 text-ink-500 text-right tabular-nums">
                          {item.maxStorageFormatted ?? (limit > 0 ? formatBytes(limit) : "—")}
                        </td>
                        <td className="px-4 py-3 text-ink-400 text-right">
                          {formatDate(item.lastUploadedAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {limit > 0 ? (
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-20 h-1.5 bg-ink-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${barColor}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-xs text-ink-400 w-10 text-right tabular-nums">
                                {(item.usedPercent ?? pct).toFixed(1)}%
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-ink-300">—</span>
                          )}
                        </td>
                      </tr>

                      {expandedId === item.roadmapId && (
                        <tr key={`${item.roadmapId}-files`}>
                          <td colSpan={6} className="p-0">
                            <RoadmapFilesPanel
                              roadmapId={item.roadmapId}
                              files={filesCache[item.roadmapId]}
                              isLoading={filesLoading[item.roadmapId] ?? false}
                              error={filesError[item.roadmapId] ?? ""}
                            />
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Plan Quota Banner
// ---------------------------------------------------------------------------

function PlanQuotaBanner({ perRoadmapLimit }: { perRoadmapLimit: number }) {
  if (perRoadmapLimit <= 0) return null;

  return (
    <div className="flex items-center gap-4 p-4 bg-primary-50 border border-primary-100 rounded-xl">
      <div className="w-9 h-9 rounded-lg bg-primary-100 flex items-center justify-center shrink-0">
        <FaGem className="w-4 h-4 text-primary-600" />
      </div>
      <div className="flex-1">
        <p className="text-sm font-semibold text-ink-900">
          {formatBytes(perRoadmapLimit)} storage per roadmap
        </p>
        <p className="text-xs text-ink-500 mt-0.5">
          Each roadmap you own has its own independent storage quota based on your current plan.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Roadmap Files Panel (expandable inline)
// ---------------------------------------------------------------------------

function RoadmapFilesPanel({
  files,
  isLoading,
  error,
}: {
  roadmapId: string;
  files: FileInfoResponse[] | undefined;
  isLoading: boolean;
  error: string;
}) {
  if (isLoading) {
    return (
      <div className="px-8 py-4 bg-ink-50 animate-pulse space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-8 bg-ink-200 rounded" />
        ))}
      </div>
    );
  }

  if (error) {
    return <div className="px-8 py-4 bg-red-50 text-sm text-red-600">{error}</div>;
  }

  if (!files || files.length === 0) {
    return (
      <div className="px-8 py-5 bg-ink-50 text-sm text-ink-400 flex items-center gap-2">
        <HiOutlineDocument className="w-4 h-4" />
        No files found for this roadmap.
      </div>
    );
  }

  return (
    <div className="bg-ink-50 border-t border-ink-100">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-ink-400 uppercase tracking-wider border-b border-ink-200">
            <th className="text-left px-8 py-2 font-medium">File</th>
            <th className="text-right px-4 py-2 font-medium">Type</th>
            <th className="text-right px-4 py-2 font-medium">Size</th>
            <th className="text-right px-4 py-2 font-medium">Uploaded</th>
            <th className="px-4 py-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">
          {files.map((file) => (
            <tr key={file.fileId} className="hover:bg-white transition-colors">
              <td className="px-8 py-2.5 text-ink-800 font-medium">
                <span className="flex items-center gap-2">
                  <span>{fileIcon(file.contentType)}</span>
                  <span className="truncate max-w-[220px]" title={file.originalName}>
                    {file.originalName}
                  </span>
                </span>
              </td>
              <td className="px-4 py-2.5 text-ink-400 text-right">
                {file.contentType.split("/")[1] ?? file.contentType}
              </td>
              <td className="px-4 py-2.5 text-ink-500 text-right tabular-nums">
                {formatBytes(file.size)}
              </td>
              <td className="px-4 py-2.5 text-ink-400 text-right">{formatDate(file.createdAt)}</td>
              <td className="px-4 py-2.5 text-right">
                <button
                  className="inline-flex items-center gap-1 text-primary-600 hover:text-primary-700 transition-colors"
                  title="Download"
                  onClick={() => void storageService.downloadFile(file.fileId, file.originalName)}
                >
                  <HiOutlineDocumentDownload className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared sub-components
// ---------------------------------------------------------------------------

function SummaryCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 p-4 bg-ink-50 rounded-xl border border-ink-200">
      <div className="flex items-center justify-center w-10 h-10 bg-white rounded-lg shadow-sm">
        {icon}
      </div>
      <div>
        <p className="text-xs text-ink-500">{label}</p>
        <p className="text-lg font-semibold text-ink-900">{value}</p>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div>
        <div className="h-6 w-48 bg-ink-200 rounded mb-2" />
        <div className="h-4 w-80 bg-ink-100 rounded" />
      </div>
      <div className="h-16 bg-ink-100 rounded-xl" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 bg-ink-100 rounded-xl" />
        ))}
      </div>
      <div>
        <div className="h-4 w-40 bg-ink-200 rounded mb-3" />
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-ink-100 rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 bg-ink-100 rounded-2xl flex items-center justify-center mb-4">
        <HiOutlineDatabase className="w-8 h-8 text-ink-400" />
      </div>
      <h3 className="text-lg font-semibold text-ink-800 mb-1">No Roadmap Storage Usage</h3>
      <p className="text-sm text-ink-500 max-w-sm">
        When you upload files to your roadmaps, storage usage will appear here. Legacy uploads
        before roadmap attribution are not counted.
      </p>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mb-4">
        <HiOutlineDatabase className="w-8 h-8 text-red-400" />
      </div>
      <h3 className="text-lg font-semibold text-ink-800 mb-1">Failed to Load Storage Statistics</h3>
      <p className="text-sm text-ink-500 max-w-sm mb-4">{message}</p>
      <button
        onClick={onRetry}
        className="px-4 py-2 text-sm font-medium text-white bg-ink-900 rounded-lg hover:bg-ink-800 transition-colors"
      >
        Try Again
      </button>
    </div>
  );
}

export default Storage;
