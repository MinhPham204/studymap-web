import { HiOutlineSparkles } from "react-icons/hi2";
import { FaCirclePlus } from "react-icons/fa6";

type RoadmapPageHeaderProps = {
  canCreate: boolean;
  onCreate: () => void;
  onAIGenerate: () => void;
};

export default function RoadmapPageHeader({
  canCreate,
  onCreate,
  onAIGenerate,
}: RoadmapPageHeaderProps) {
  return (
    <header className="flex flex-col gap-6 pb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-primary-600">
          <span className="h-1.5 w-1.5 rounded-full bg-primary-500" aria-hidden="true" />
          Personal learning space
        </p>
        <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight text-[var(--foreground)] sm:text-5xl">
          Learning Roadmaps
        </h1>
        <p className="mt-3 text-base leading-7 text-[var(--foreground-muted)]">
          Explore and build personalized learning roadmaps, track your progress, and master
          skills step by step.
        </p>
      </div>

      {canCreate ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onAIGenerate}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] transition-colors hover:border-primary-500 hover:text-accent-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          >
            <HiOutlineSparkles className="h-4 w-4" />
            AI Generate
          </button>
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          >
            <FaCirclePlus className="h-4 w-4" />
            Create roadmap
          </button>
        </div>
      ) : null}
    </header>
  );
}
