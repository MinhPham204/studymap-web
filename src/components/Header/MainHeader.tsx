import { useKeycloak } from "../../lib/keycloak-provider";
import { useState, type ReactNode } from "react";
import { BsPerson } from "react-icons/bs";
import { FaBars } from "react-icons/fa";
import { GiNetworkBars } from "react-icons/gi";
import { IoMdExit } from "react-icons/io";
import { MdOutlineMap } from "react-icons/md";
import { useNavigate } from "react-router-dom";
import { useAppSelector } from "../../store/hooks";
import ActionDropdown from "../ActionDropdown/ActionDropdown";
import Notification from "../Notification/Notification";
import LeftMenu from "./LeftMenu";
import Navbar from "./Navbar";

type MainHeaderProps = {
  variant?: "default" | "compact" | "classes";
  children?: ReactNode;
};

function MainHeader({ variant = "default", children }: MainHeaderProps) {
  const classesHeader = variant === "classes";
  const compact = variant !== "default";
  const [openAccount, setOpenAccount] = useState(false);
  const [openLeftMenu, setOpenLeftMenu] = useState(false);
  const profile = useAppSelector((state) => state.auth.user.profile);
  const [isLogout, setIsLogout] = useState(false);

  const navigate = useNavigate();
  const { keycloak } = useKeycloak();

  const handleLogin = async () => {
    await keycloak.login({
      redirectUri: `${window.location.origin}/dashboard`,
    });
  };
  // ds các action trong dropdown
  const actionAccountItems = [
    {
      icon: <BsPerson className="w-[14px] h-[14px]" />,
      label: "Profile",
      onClick: () => {
        navigate("/account/profile");
      },
    },
    {
      icon: <GiNetworkBars className="w-[14px] h-[14px]" />,
      label: "Activity",
      onClick: () => {
        navigate("/account/activity");
      },
    },
    {
      icon: <MdOutlineMap className="w-[14px] h-[14px]" />,
      label: "Roadmaps",
      onClick: () => {
        navigate("/account/roadmaps");
      },
    },
    {
      icon: <IoMdExit className="w-[14px] h-[14px]" />,
      label: "Log out",
      onClick: async () => {
        localStorage.clear();
        await keycloak.logout({
          redirectUri: window.location.origin,
        });
        setIsLogout(true);
      },
    },
  ];

  return (
    <div className={`relative z-50 flex items-center justify-between ${
      compact
        ? classesHeader ? "gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 sm:px-6" : "gap-3 px-4 py-2.5 sm:px-6 lg:px-6 xl:px-10"
        : "lg:px-30 pt-10 p-4"
    }`}>
      {isLogout && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-[9999]">
          <div className="bg-white rounded-lg p-6 flex items-center gap-3 shadow-lg">
            <div className="w-5 h-5 border-4 border-ink-200 border-t-ink-600 rounded-full animate-spin"></div>
            <span className="text-ink-700 font-medium">Logging out...</span>
          </div>
        </div>
      )}
      {openAccount && (
        <div
          className="absolute w-screen h-screen z-199"
          onClick={() => setOpenAccount(false)}
        ></div>
      )}
      {/* Logo */}
      <div
        className={`flex shrink-0 cursor-pointer items-center ${compact ? "gap-2" : "gap-3"}`}
        onClick={() => {
          navigate("/");
        }}
      >
        <img src="/images/logo-icon.png" className={compact ? "h-auto w-6" : "w-[28px] h-auto"} />
        <span className={`font-bold text-black ${compact ? "text-lg" : "text-xl"}`}>StudyMap</span>
      </div>

      {classesHeader ? children :
      <div className="relative hidden lg:block z-100">
        <Navbar compact={compact} />
      </div>}

      {/* Bell + Avatar trên lg */}
      {profile ? (
        <div className={`relative hidden items-center lg:flex ${compact ? "gap-1.5" : "gap-2"}`}>
          <Notification />

          <img
            className={`cursor-pointer rounded-full ${compact ? "h-8 w-8" : "w-[38px] h-[38px]"}`}
            src={profile?.avatar || "/images/avatar.jpg"}
            alt="avatar"
            onClick={() => setOpenAccount(!openAccount)}
            onError={(e) => { (e.target as HTMLImageElement).src = "/images/avatar.jpg"; }}
          />
          {/* Dropdown */}
          {openAccount && (
            <ActionDropdown isOpen={openAccount} items={actionAccountItems} />
          )}
        </div>
      ) : (
        <div className={`relative hidden items-center lg:flex ${compact ? "gap-1.5" : "gap-2"}`}>
          <button
            className="cursor-pointer rounded-full border border-ink-300 bg-white px-4 py-2 text-sm font-medium text-ink-800 transition-colors duration-200 hover:border-primary-600 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600/20"
            onClick={handleLogin}
          >
            Login
          </button>
        </div>
      )}

      {/* Hamburger menu - chỉ hiện trên md và sm */}
      <div className="lg:hidden flex items-center gap-4">
        {!openLeftMenu ? (
          <FaBars
            className="cursor-pointer h-[18px] w-[18px] text-ink-900 transition-colors hover:text-primary-700"
            onClick={() => setOpenLeftMenu(!openLeftMenu)}
          />
        ) : (
          <LeftMenu onOpen={setOpenLeftMenu} />
        )}
      </div>
    </div>
  );
}

export default MainHeader;
