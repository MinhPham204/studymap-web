import { Link } from "react-router-dom";

const navigationGroups = [
  {
    title: "Explore",
    links: [
      { to: "/", label: "Home" },
      { to: "/dashboard", label: "Roadmaps" },
      { to: "/community", label: "Community" },
    ],
  },
  {
    title: "Platform",
    links: [
      { to: "/about", label: "About Us" },
      { to: "/guide", label: "Teacher Guide" },
      { to: "/billing", label: "Plans" },
      { to: "/account/profile", label: "My Account" },
    ],
  },
];

function Footer() {
  return (
    <footer className="border-t border-ink-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 md:grid-cols-[1.4fr_1fr_1fr] lg:px-12">
        <div className="max-w-xl">
          <Link to="/" className="inline-flex items-center gap-3">
            <img
              src="/images/logo-icon.png"
              alt="StudyMap logo"
              className="w-10 h-10"
            />
            <span className="text-xl font-bold text-ink-900">StudyMap</span>
          </Link>
          <p className="mt-4 text-sm leading-7 text-ink-500">
            Build structured learning paths, run quizzes, review progress, and
            keep learners moving from roadmap to real completion.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/dashboard"
              className="rounded-xl bg-ink-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-ink-800"
            >
              Open My Roadmaps
            </Link>
            <Link
              to="/community"
              className="rounded-xl border border-ink-200 px-4 py-2 text-sm font-medium text-ink-700 transition-colors hover:bg-ink-50"
            >
              Explore Community
            </Link>
          </div>
        </div>

        {navigationGroups.map((group) => (
          <div key={group.title}>
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-ink-900">
              {group.title}
            </h3>
            <div className="mt-4 flex flex-col gap-3">
              {group.links.map((link) => (
                <Link
                  key={link.label}
                  to={link.to}
                  className="text-sm text-ink-500 transition-colors hover:text-primary-600"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-ink-200">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-5 text-sm text-ink-500 md:flex-row md:items-center md:justify-between lg:px-12">
          <div className="flex flex-wrap items-center gap-4">
            <p>&copy; 2026 StudyMap</p>
            <Link to="/about" className="transition-colors hover:text-primary-600">
              About
            </Link>
            <Link
              to="/community"
              className="transition-colors hover:text-primary-600"
            >
              Community
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/dashboard"
              className="transition-colors hover:text-primary-600"
            >
              My Roadmaps
            </Link>
            <Link
              to="/guide"
              className="transition-colors hover:text-primary-600"
            >
              Teacher Guide
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
