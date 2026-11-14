import { RxTrackNext, RxTrackPrevious } from "react-icons/rx";

type RoadmapPaginationProps = {
  label: string;
  page: number;
  totalPages: number;
  totalElements: number | null;
  disabled?: boolean;
  onPage: (page: number) => void;
};

const pageButton =
  "flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm font-semibold text-[var(--foreground-muted)] transition-colors hover:border-primary-500 hover:text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600";

export default function RoadmapPagination({
  label,
  page,
  totalPages,
  totalElements,
  disabled = false,
  onPage,
}: RoadmapPaginationProps) {
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).slice(
    Math.max(0, page - 3),
    Math.min(totalPages, page + 2),
  );

  return (
    <nav
      aria-label={`${label} pagination`}
      className="mt-8 flex flex-wrap items-center justify-between gap-4 text-sm text-[var(--foreground-muted)]"
    >
      <p>
        Page <span className="font-semibold text-[var(--foreground)]">{page}</span> of{" "}
        <span className="font-semibold text-[var(--foreground)]">{totalPages}</span>
        {totalElements !== null ? ` — ${totalElements} roadmaps in total` : ""}
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Previous page"
          className={pageButton}
          disabled={page === 1 || disabled}
          onClick={() => onPage(Math.max(1, page - 1))}
        >
          <RxTrackPrevious className="h-4 w-4" />
        </button>
        {pages.map((value) => (
          <button
            key={value}
            type="button"
            aria-current={value === page ? "page" : undefined}
            disabled={disabled}
            onClick={() => onPage(value)}
            className={
              value === page
                ? `${pageButton} !border-primary-500 !bg-primary-500 !text-white`
                : pageButton
            }
          >
            {value}
          </button>
        ))}
        <button
          type="button"
          aria-label="Next page"
          className={pageButton}
          disabled={page === totalPages || disabled}
          onClick={() => onPage(Math.min(totalPages, page + 1))}
        >
          <RxTrackNext className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
