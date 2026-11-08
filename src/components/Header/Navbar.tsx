import { Link, useLocation } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { FaRegCompass } from "react-icons/fa";
import { HiOutlineHome, HiOutlineUsers } from "react-icons/hi2";
import { IoCardOutline, IoInformationCircleOutline, IoLayersOutline } from "react-icons/io5";
import { MdOutlineMap } from "react-icons/md";
import { USER_ROLES } from "../../constants/app-config";
import { useAppSelector } from "../../store/hooks";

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

function Navbar() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const profile = useAppSelector((state) => state.auth.user.profile);
  const isTeacher = profile?.role === USER_ROLES.TEACHER;
  const visibleNavItems = useMemo(
    () => navItems
      .filter((item) => (!item.teacherOnly || isTeacher) && !(isTeacher && item.to === "/my-learning"))
      .map((item) => item.roleAware
        ? { ...item, to: isTeacher ? "/flashcards/teacher" : "/flashcards/student" }
        : item),
    [isTeacher],
  );
  const [activeIndex, setActiveIndex] = useState(-1);
  const [underline, setUnderline] = useState({
    left: 0,
    width: 0,
    visible: false,
  });
  const location = useLocation();

  useEffect(() => {
    const idx = visibleNavItems.findIndex(
      (n) => n.to !== "#" && n.to === location.pathname,
    );
    setActiveIndex(idx);
    // move underline to active
    requestAnimationFrame(() => moveUnderlineTo(idx, true));
  }, [location.pathname, visibleNavItems]);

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
      container.querySelectorAll("a[data-nav-index]"),
    ) as HTMLAnchorElement[];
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
      className="relative flex gap-8 justify-between items-center p-3 pl-5 pr-5 rounded-4xl bg-white shadow-lg"
      onMouseLeave={() => {
        if (activeIndex >= 0) moveUnderlineTo(activeIndex, true);
        else moveUnderlineTo(-1, false);
      }}
    >
      {visibleNavItems.map((item, i) => (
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
            "relative flex items-center gap-2 text-black cursor-pointer transition-opacity " +
            (i === activeIndex ? "opacity-100" : "opacity-90")
          }
        >
          <item.icon className="h-[18px] w-[18px]" />
          <span>{item.label}</span>
        </Link>
      ))}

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

export default Navbar;
