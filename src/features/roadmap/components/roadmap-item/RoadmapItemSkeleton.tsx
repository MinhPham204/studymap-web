function RoadmapItemSkeleton({
  variant = "owned",
}: {
  variant?: "owned" | "shared";
}) {
  return (
    <div
      data-variant={variant}
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
    >
      <div className="aspect-video animate-pulse border-b border-[var(--border)] bg-[var(--surface-muted)]" />
      <div className="flex animate-pulse flex-col gap-3 p-5">
        <div className="h-3 w-20 rounded bg-[var(--surface-muted)]" />
        <div className="h-5 w-4/5 rounded bg-[var(--surface-muted)]" />
        <div className="h-3 w-full rounded bg-[var(--surface-muted)]" />
        <div className="h-3 w-2/3 rounded bg-[var(--surface-muted)]" />
        <div className="mt-3 flex items-center gap-2">
          <div className="h-5 w-5 rounded-full bg-[var(--surface-muted)]" />
          <div className="h-3 w-24 rounded bg-[var(--surface-muted)]" />
        </div>
      </div>
    </div>
  );
}

export default RoadmapItemSkeleton;
