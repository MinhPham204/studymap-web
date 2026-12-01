import { Link, useLocation } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { FaRegCompass } from "react-icons/fa";
import { HiChevronDown, HiEllipsisHorizontal, HiOutlineHome, HiOutlineUsers } from "react-icons/hi2";
import { IoCardOutline, IoInformationCircleOutline, IoLayersOutline } from "react-icons/io5";
import { MdOutlineMap } from "react-icons/md";
import { USER_ROLES } from "../../constants/app-config";
import { useAppSelector } from "../../store/hooks";
import { isNavigationItemActive } from "./navigation";
import { getMainNavItems } from "./nav-items";

const navItems = [
  { to: "/", label: "Home", icon: HiOutlineHome },
  { to: "/dashboard", label: "Roadmap", icon: MdOutlineMap },
  { to: "/classes", label: "Classes", icon: HiOutlineUsers },
  { to: "/community", label: "Community", icon: HiOutlineUsers },
  { to: "/my-learning", label: "My Learning", icon: IoLayersOutline },
  { to: "/flashcards", label: "Flashcards", icon: IoLayersOutline, roleAware: true },
  { to: "/content-library", label: "Content library", icon: IoLayersOutline, teacherOnly: true },
  { to: "/billing", label: "Plan", icon: IoCardOutline, teacherOnly: true },
  { to: "/guide", label: "Guide", icon: FaRegCompass, teacherOnly: true },
  { to: "/about", label: "About", icon: IoInformationCircleOutline },
];
const compactPrimaryRoutes = new Set(["/", "/dashboard", "/classes", "/community"]);

type NavbarProps = { compact?: boolean };

/** Pill navbar used by the compact header (editor, published preview). */
function CompactNavbar({ compact = true }: NavbarProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const profile = useAppSelector((state) => state.auth.user.profile);
  const isTeacher = profile?.role === USER_ROLES.TEACHER;
  const visibleNavItems = useMemo(
    () => navItems
      .filter((item) => (!item.teacherOnly || isTeacher)
        && !(isTeacher && (item.to === "/my-learning" || item.to === "/flashcards")))
      .map((item) => item.roleAware
        ? { ...item, to: isTeacher ? "/flashcards/teacher" : "/flashcards/student" }
        : item),
    [isTeacher],
  );
  const [activeIndex, setActiveIndex] = useState(-1);
  const [moreOpen, setMoreOpen] = useState(false);
  const [underline, setUnderline] = useState({
    left: 0,
    width: 0,
    visible: false,
  });
  const location = useLocation();
  const primaryNavItems = useMemo(
    () => compact
      ? visibleNavItems.filter((item) => compactPrimaryRoutes.has(item.to) || item.to.startsWith("/flashcards/"))
      : visibleNavItems,
    [compact, visibleNavItems],
  );
  const moreNavItems = useMemo(
    () => compact ? visibleNavItems.filter((item) => !primaryNavItems.includes(item)) : [],
    [compact, primaryNavItems, visibleNavItems],
  );
  const moreIsActive = moreNavItems.some((item) => isNavigationItemActive(item.to, location.pathname));
  const displayedItemCount = primaryNavItems.length + (moreNavItems.length ? 1 : 0);

  useEffect(() => {
    const directIndex = primaryNavItems.findIndex((item) =>
      isNavigationItemActive(item.to, location.pathname),
    );
    const idx = directIndex >= 0 ? directIndex : moreIsActive ? displayedItemCount - 1 : -1;
    setActiveIndex(idx);
    setMoreOpen(false);
    // move underline to active
    requestAnimationFrame(() => moveUnderlineTo(idx, true));
  }, [location.pathname, visibleNavItems, primaryNavItems, moreIsActive, displayedItemCount]);

  // Recompute position on window resize
  useEffect(() => {
    const onResize = () => {
      moveUnderlineTo(activeIndex, true);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activeIndex]);

  const moveUnderlineTo = (i: number, show = false): void => {
    const container = containerRef.current;
    if (!container) return;

    const links = Array.from(
      container.querySelectorAll("[data-nav-index]"),
    ) as HTMLElement[];
    if (i >= 0 && i < links.length) {
      const el = links[i];
      const elRect = el.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const left = elRect.left - containerRect.left;
      const width = elRect.width;
      setUnderline({ left, width, visible: show || true });
    } else {
      // hide underline
      setUnderline((s) => ({ ...s, visible: false }));
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex items-center rounded-4xl bg-white shadow-lg ${compact ? "gap-3 px-3 py-2 xl:gap-4 xl:px-4" : "gap-8 justify-between p-3 pl-5 pr-5"}`}
      onMouseLeave={() => {
        if (activeIndex >= 0) moveUnderlineTo(activeIndex, true);
        else moveUnderlineTo(-1, false);
      }}
    >
      {primaryNavItems.map((item, i) => (
        <Link
          key={item.label}
          to={item.to}
          data-nav-index={i}
          onMouseEnter={() => moveUnderlineTo(i, true)}
          onClick={() => {
            setActiveIndex(i);
            moveUnderlineTo(i, true);
          }}
          className={
            `relative flex shrink-0 cursor-pointer items-center text-black transition-opacity ${compact ? "gap-1.5 text-sm" : "gap-2"} ` +
            (i === activeIndex ? "opacity-100" : "opacity-90")
          }
        >
          <item.icon className={compact ? "h-4 w-4" : "h-[18px] w-[18px]"} />
          <span>{item.label}</span>
        </Link>
      ))}

      {moreNavItems.length > 0 && (
        <div
          className="relative shrink-0"
          data-nav-index={primaryNavItems.length}
          onMouseEnter={() => moveUnderlineTo(primaryNavItems.length, true)}
          onMouseLeave={() => setMoreOpen(false)}
        >
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-haspopup="true"
            onClick={() => setMoreOpen((open) => !open)}
            className={`flex items-center gap-1.5 text-black transition-opacity ${compact ? "text-sm" : ""} ${activeIndex === primaryNavItems.length ? "opacity-100" : "opacity-90"}`}
          >
            <HiEllipsisHorizontal className={compact ? "h-5 w-5" : "h-[18px] w-[18px]"} />
            <span>More</span>
          </button>
          {moreOpen && (
            <div className="absolute right-0 top-full z-[110] mt-3 min-w-48 overflow-hidden rounded-xl border border-ink-200 bg-white py-1 shadow-xl">
              {moreNavItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMoreOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2 text-sm text-ink-800 transition-colors hover:bg-ink-50 ${isNavigationItemActive(item.to, location.pathname) ? "bg-primary-50 font-semibold text-primary-700" : ""}`}
                >
                  <item.icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      <div
        style={{
          left: underline.left,
          width: underline.width,
          opacity: underline.visible ? 1 : 0,
        }}
        className="pointer-events-none  absolute -bottom-0.25 h-[2px] bg-[#157EFF] rounded transition-all duration-300"
      />
    </div>
  );
}

/** Flat navbar for the default header: primary links plus a "More" menu. */
function MainNavLinks() {
  const profile = useAppSelector((state) => state.auth.user.profile);
  const isTeacher = profile?.role === USER_ROLES.TEACHER;
  const location = useLocation();
  const items = useMemo(() => getMainNavItems(isTeacher), [isTeacher]);
  const primary = items.filter((item) => !item.secondary);
  const secondary = items.filter((item) => item.secondary);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const moreIsActive = secondary.some((item) => isNavigationItemActive(item.to, location.pathname));

  useEffect(() => setMoreOpen(false), [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) setMoreOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

  const linkClass = (active: boolean) =>
    `inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
      active
        ? "bg-primary-50 text-primary-700"
        : "text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
    }`;

  return (
    <nav aria-label="Main" className="flex items-center gap-1">
      {primary.map((item) => {
        const active = isNavigationItemActive(item.to, location.pathname);
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? "page" : undefined}
            className={linkClass(active)}
          >
            {item.label}
          </Link>
        );
      })}

      {secondary.length > 0 && (
        <div ref={moreRef} className="relative">
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-haspopup="true"
            onClick={() => setMoreOpen((open) => !open)}
            className={`${linkClass(moreIsActive)} gap-1`}
          >
            More
            <HiChevronDown
              aria-hidden="true"
              className={`h-4 w-4 transition-transform duration-200 ${moreOpen ? "rotate-180" : ""}`}
            />
          </button>
          {moreOpen && (
            <div className="absolute right-0 top-full z-[110] mt-2 min-w-52 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-1.5 shadow-xl">
              {secondary.map((item) => {
                const active = isNavigationItemActive(item.to, location.pathname);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMoreOpen(false)}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                      active
                        ? "bg-primary-50 font-semibold text-primary-700"
                        : "text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    <item.icon aria-hidden="true" className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}

function Navbar({ compact = false }: NavbarProps) {
  return compact ? <CompactNavbar compact /> : <MainNavLinks />;
}

export default Navbar;
