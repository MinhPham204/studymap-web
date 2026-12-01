import type { ReactNode } from "react";

type PageHeaderProps = {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
};

/** Phần đầu trang dùng chung, cùng kiểu với header của Roadmap và Community. */
export default function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-6 pb-2 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 max-w-2xl">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-primary-600">
          <span className="h-1.5 w-1.5 rounded-full bg-primary-500" aria-hidden="true" />
          {eyebrow}
        </p>
        <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight text-[var(--foreground)] sm:text-5xl">
          {title}
        </h1>
        <p className="mt-3 text-base leading-7 text-[var(--foreground-muted)]">{description}</p>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
