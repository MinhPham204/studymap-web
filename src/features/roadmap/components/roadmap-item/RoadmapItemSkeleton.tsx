function RoadmapItemSkeleton({
  variant = "owned",
}: {
  variant?: "owned" | "shared";
}) {
  const accent =
    variant === "owned"
      ? "from-primary-100 via-white to-primary-50"
      : "from-sky-100 via-white to-cyan-50";

  const badge =
    variant === "owned" ? "bg-primary-100/80" : "bg-sky-100/80";

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-ink-200 bg-white p-6 shadow-md">
      <div
        className={`absolute inset-0 bg-gradient-to-br ${accent} opacity-80`}
      />
      <div className="absolute inset-y-0 -left-1/3 w-1/3 animate-[shimmer_1.8s_linear_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />

      <div className="relative animate-pulse">
        <div className="mb-3 flex items-center justify-between">
          <div className={`h-7 w-28 rounded-full ${badge}`} />
          <div className="flex items-center gap-3">
            <div className="h-5 w-14 rounded-full bg-white/80" />
            {variant === "shared" ? (
              <div className="h-5 w-12 rounded-full bg-sky-100/90" />
            ) : null}
          </div>
        </div>

        <div className="mb-3 space-y-2">
          <div className="h-6 w-4/5 rounded-lg bg-white/90" />
          <div className="h-6 w-3/5 rounded-lg bg-white/75" />
        </div>

        <div className="mb-5 space-y-2">
          <div className="h-4 w-full rounded bg-ink-100" />
          <div className="h-4 w-11/12 rounded bg-ink-100" />
        </div>

        <div className="flex items-center justify-between border-t border-ink-200/80 pt-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-ink-200" />
            <div className="space-y-2">
              <div className="h-4 w-24 rounded bg-ink-200" />
              <div className="h-3 w-16 rounded bg-ink-100" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="ml-auto h-3 w-20 rounded bg-ink-100" />
            <div className="ml-auto h-3 w-14 rounded bg-ink-100" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default RoadmapItemSkeleton;
