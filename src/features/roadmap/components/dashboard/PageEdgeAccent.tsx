/**
 * Decorative accent on the left edge of the roadmap page: a hairline running the full height of the page
 * with a short sky-blue mark beside the page header. Flat colours only, no effect on layout or focus.
 */
export default function PageEdgeAccent() {
  return (
    <div
      aria-hidden="true"
      data-testid="page-edge-accent"
      className="pointer-events-none absolute inset-y-0 left-0 z-0 w-px bg-[var(--border-strong)]"
    >
      <span className="absolute left-0 top-12 h-36 w-1 rounded-r-full bg-primary-500" />
    </div>
  );
}
