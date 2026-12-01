import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { BsPerson } from "react-icons/bs";
import { HiOutlineHome, HiXMark } from "react-icons/hi2";
import { USER_ROLES } from "../../constants/app-config";
import { useAppSelector } from "../../store/hooks";
import { isNavigationItemActive } from "./navigation";
import { getMainNavItems } from "./nav-items";

type LeftMenuProps = {
  onOpen?: (open: boolean) => void;
  /** Rendered at the bottom of the sheet (login button or account shortcut). */
  footer?: ReactNode;
};

/** Full-screen navigation sheet for viewports below `lg`. */
function LeftMenu({ onOpen, footer }: LeftMenuProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const profile = useAppSelector((state) => state.auth.user.profile);
  const isTeacher = profile?.role === USER_ROLES.TEACHER;
  const close = () => onOpen?.(false);

  const items = [
    { to: "/", label: "Home", icon: HiOutlineHome },
    ...getMainNavItems(isTeacher),
    ...(profile ? [{ to: "/account/profile", label: "Profile", icon: BsPerson }] : []),
  ];

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpen?.(false);
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [onOpen]);

  return (
    <div className="fixed inset-0 z-[300] lg:hidden">
      <div aria-hidden="true" className="absolute inset-0 bg-ink-950/40" onClick={close} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-[var(--surface)] shadow-2xl"
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-4">
          <span className="text-base font-bold text-[var(--foreground)]">Menu</span>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close menu"
            onClick={close}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--foreground)] transition-colors duration-200 hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <HiXMark aria-hidden="true" className="h-6 w-6" />
          </button>
        </div>

        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="flex flex-col gap-1">
            {items.map((item) => {
              const active = isNavigationItemActive(item.to, location.pathname);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    onClick={close}
                    className={`flex items-center gap-3 rounded-xl px-3 py-3 text-base font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                      active
                        ? "bg-primary-50 text-primary-700"
                        : "text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    <item.icon aria-hidden="true" className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {footer && <div className="border-t border-[var(--border)] p-4">{footer}</div>}
      </div>
    </div>
  );
}

export default LeftMenu;
