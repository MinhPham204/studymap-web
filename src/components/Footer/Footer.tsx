import { Link } from "react-router-dom";
import { USER_ROLES } from "../../constants/app-config";
import { useKeycloak } from "../../lib/keycloak-provider";
import { useAppSelector } from "../../store/hooks";

type FooterLink = { to: string; label: string };

const linkClass =
  "rounded text-sm text-ink-300 transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300";

function FooterColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-white">{title}</h3>
      <ul className="mt-4 flex flex-col gap-3">
        {links.map((link) => (
          <li key={link.to}>
            <Link to={link.to} className={linkClass}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Footer() {
  const profile = useAppSelector((state) => state.auth.user.profile);
  const isTeacher = profile?.role === USER_ROLES.TEACHER;
  const { keycloak } = useKeycloak();

  const handleLogin = () => {
    void keycloak.login({ redirectUri: `${window.location.origin}/dashboard` });
  };

  const exploreLinks: FooterLink[] = [
    { to: "/", label: "Home" },
    { to: "/community", label: "Community" },
    { to: "/about", label: "About us" },
  ];

  const learningLinks: FooterLink[] = isTeacher
    ? [
        { to: "/dashboard", label: "My roadmaps" },
        { to: "/classes", label: "Classes" },
        { to: "/content-library", label: "Content library" },
        { to: "/guide", label: "Teacher guide" },
        { to: "/billing", label: "Plans" },
      ]
    : [
        { to: "/dashboard", label: "My roadmaps" },
        { to: "/classes", label: "Classes" },
        { to: "/my-learning", label: "My Learning" },
        { to: "/flashcards/student", label: "Flashcards" },
      ];

  const accountLinks: FooterLink[] = [
    { to: "/account/profile", label: "Profile" },
    { to: "/account/activity", label: "Activity" },
    { to: "/account/roadmaps", label: "Saved roadmaps" },
  ];

  return (
    <footer className="bg-accent-950 text-ink-300">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:px-8 lg:py-16">
        <div className="max-w-sm sm:col-span-2 md:col-span-3 lg:col-span-1">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300"
          >
            <img src="/images/logo-icon.png" alt="" className="h-8 w-8" />
            <span className="text-lg font-bold text-white">StudyMap</span>
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-ink-300">
            Roadmaps, knowledge checks and class progress in one workspace, for teachers who plan and students who learn.
          </p>
          {!profile && (
            <button
              type="button"
              onClick={handleLogin}
              className="mt-6 inline-flex h-10 items-center rounded-full bg-white px-5 text-sm font-semibold text-accent-900 transition-colors duration-200 hover:bg-accent-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300 focus-visible:ring-offset-2 focus-visible:ring-offset-accent-950"
            >
              Log in
            </button>
          )}
        </div>

        <FooterColumn title="Explore" links={exploreLinks} />
        <FooterColumn title={isTeacher ? "Teaching" : "Learning"} links={learningLinks} />
        {profile ? <FooterColumn title="Account" links={accountLinks} /> : <div aria-hidden="true" className="hidden lg:block" />}
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-ink-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>&copy; 2026 StudyMap</p>
          <p>Built for teachers and students.</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
