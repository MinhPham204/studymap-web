import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { HiOutlineHome, HiOutlineUsers } from "react-icons/hi2";
import { IoInformationCircleOutline, IoLayersOutline } from "react-icons/io5";
import { MdOutlineMap } from "react-icons/md";
import { BsPerson } from "react-icons/bs";
import { USER_ROLES } from "../../constants/app-config";
import { useAppSelector } from "../../store/hooks";
import { isNavigationItemActive } from "./navigation";

type LeftMenuProps = {
  onOpen?: (open: boolean) => void;
};

function LeftMenu({ onOpen }: LeftMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const role = useAppSelector((state) => state.auth.user.profile?.role);
  const handleLinkClick = () => onOpen?.(false);

  useEffect(() => {
    function handleClickOutSide(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onOpen?.(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutSide);
    return () => {
      document.removeEventListener("mousedown", handleClickOutSide);
    };
  }, [onOpen]);

  const menuItems = [
    { to: "/", label: "Home", icon: HiOutlineHome },
    { to: "/dashboard", label: "Roadmap", icon: MdOutlineMap },
    { to: "/classes", label: "Classes", icon: HiOutlineUsers },
    { to: "/community", label: "Community", icon: HiOutlineUsers },
    {
      to: role === USER_ROLES.TEACHER ? "/flashcards/teacher" : "/flashcards/student",
      label: "Flashcards",
      icon: IoLayersOutline,
    },
    ...(role === USER_ROLES.TEACHER ? [{ to: "/content-library", label: "Content library", icon: IoLayersOutline }] : []),
    { to: "/account/profile", label: "Profile", icon: BsPerson },
    { to: "/about", label: "About", icon: IoInformationCircleOutline },
  ];

  return (
    <div
      ref={ref}
      className="fixed right-0 top-4  bg-primary-500 flex flex-col gap-2 p-3 rounded-lg shadow-lg"
    >
      {menuItems.map((item) => (
        <Link
          key={item.label}
          to={item.to}
          aria-current={isNavigationItemActive(item.to, location.pathname) ? "page" : undefined}
          className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-white transition-colors hover:bg-white/15 ${isNavigationItemActive(item.to, location.pathname) ? "bg-white/15 font-semibold" : ""}`}
          onClick={handleLinkClick}
        >
          <item.icon className="h-[18px] w-[18px]" />
          <span>{item.label}</span>
        </Link>
      ))}
    </div>
  );
}

export default LeftMenu;
