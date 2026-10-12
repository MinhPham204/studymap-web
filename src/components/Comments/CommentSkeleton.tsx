interface CommentSkeletonProps {
  count?: number;
  compact?: boolean;
}

export default function CommentSkeleton({
  count = 3,
  compact = false,
}: CommentSkeletonProps) {
  const items = Array.from({ length: count }, (_, index) => index);

  return (
    <div className="space-y-3" aria-hidden="true">
      {items.map((item) => (
        <div
          key={item}
          className={`rounded-2xl border border-ink-100 bg-white ${
            compact ? "p-3" : "p-4"
          } shadow-sm`}
        >
          <div className="flex gap-3">
            <div className="h-8 w-8 flex-shrink-0 animate-pulse rounded-full bg-ink-100" />
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-3 w-24 animate-pulse rounded-full bg-ink-100" />
                <div className="h-2.5 w-12 animate-pulse rounded-full bg-ink-100" />
              </div>
              <div className="space-y-2">
                <div className="h-3 animate-pulse rounded-full bg-ink-100" />
                <div className="h-3 w-4/5 animate-pulse rounded-full bg-ink-100" />
              </div>
              <div className="flex items-center gap-3 pt-1">
                <div className="h-6 w-16 animate-pulse rounded-full bg-ink-100" />
                <div className="h-6 w-14 animate-pulse rounded-full bg-ink-100" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
