import { useKeycloak } from "../../../lib/keycloak-provider";
import { useEffect, useState } from "react";
import { BsPerson } from "react-icons/bs";
import { HiOutlineDatabase } from "react-icons/hi";
import { HiOutlineSparkles } from "react-icons/hi2";
import { IoMdExit } from "react-icons/io";
import { MdOutlineCreditCard } from "react-icons/md";
import { useNavigate, useParams } from "react-router-dom";
import { LoadingState } from "../../../components/Spinner/Spinner";
import { USER_ROLES } from "../../../constants/app-config";
import { useAppSelector } from "../../../store/hooks";
import ChangePasswordModal from "./components/ChangePasswordModal";
import Activity from './Activity';
import AIGenerations from "./AIGenerations";
import ConfirmDialog from "./components/ConfirmDialog";
import MenuItem from "./components/MenuItem";
import Profile from "./Profile";
import Roadmaps from "./Roadmaps";
import Storage from "./Storage";
import Subscription from "./Subscription";

const AccountSections = {
  PROFILE: "profile",
  SECURITY: "security",
  ROADMAPS: "roadmaps",
  ACTIVITY: "activity",
  STORAGE: "storage",
  SUBSCRIPTION: "subscription",
  AI_GENERATIONS: "ai-generations",
  LOGOUT: "log-out",
} as const;

type AccountSections = (typeof AccountSections)[keyof typeof AccountSections];

interface AccountProps {
  sectionOverride?: AccountSections;
}

// config menu items
const menuItems = [
  {
    key: AccountSections.PROFILE,
    label: "Profile",
    icon: <BsPerson />,
  },
  // {
  //   key: AccountSections.ACTIVITY,
  //   label: "Activity",
  //   icon: <GiNetworkBars />,
  // },
  // {
  //   key: AccountSections.ROADMAPS,
  //   label: "Roadmaps",
  //   icon: <MdOutlineMap />,
  // },
  { key: AccountSections.SECURITY, label: "Security", icon: <BsPerson /> },
  {
    key: AccountSections.STORAGE,
    label: "Storage",
    icon: <HiOutlineDatabase />,
    teacherOnly: true,
  },
  {
    key: AccountSections.SUBSCRIPTION,
    label: "Subscription",
    icon: <MdOutlineCreditCard />,
    teacherOnly: true,
  },
  {
    key: AccountSections.AI_GENERATIONS,
    label: "AI Generations",
    icon: <HiOutlineSparkles />,
    teacherOnly: true,
  },
  {
    key: AccountSections.LOGOUT,
    label: "Log out",
    icon: <IoMdExit />,
  },
];

const teacherOnlySections: AccountSections[] = [
  AccountSections.STORAGE,
  AccountSections.SUBSCRIPTION,
  AccountSections.AI_GENERATIONS,
];

function Account({ sectionOverride }: AccountProps) {
  const navigate = useNavigate();
  const [isLogout, setIsLogout] = useState(false);
  const { keycloak } = useKeycloak();
  const profile = useAppSelector((state) => state.auth.user.profile);
  const hydrated = useAppSelector((state) => state.auth.user.hydrated);
  const isTeacher = profile?.role === USER_ROLES.TEACHER;

  const { section } = useParams<{ section: AccountSections }>();
  const activeSection = sectionOverride || section;

  const [content, setContent] = useState<AccountSections>(
    activeSection || AccountSections.PROFILE,
  );
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = async () => {
    localStorage.clear();
    await keycloak.logout({
      redirectUri: window.location.origin,
    });
    setIsLogout(true);
  };

  const handleChangeContent = (section: AccountSections) => {
    if (section === AccountSections.LOGOUT) {
      setShowLogoutConfirm(true);
      return;
    }
    setContent(section);
    navigate(`/account/${section}`);
  };

  // Khi URL param thay đổi, đồng bộ content
  useEffect(() => {
    if (!hydrated) return;

    if (
      activeSection &&
      Object.values(AccountSections).includes(activeSection)
    ) {
      if (!isTeacher && teacherOnlySections.includes(activeSection)) {
        navigate("/forbidden", { replace: true });
        return;
      }

      setContent(activeSection);
    }
  }, [activeSection, hydrated, isTeacher, navigate]);

  const visibleMenuItems = menuItems.filter(
    (item) => !item.teacherOnly || isTeacher,
  );

  if (!hydrated || !profile) {
    const message = hydrated
      ? "Your profile is temporarily unavailable."
      : "Syncing your profile and permissions.";
    return (
      <LoadingState
        label="Loading account..."
        description={message}
      />
    );
  }

  return (
    <div className="min-h-screen bg-ink-50 text-ink-900"><div className="mx-auto max-w-7xl px-4 pt-10 md:px-8"><h1 className="font-display text-4xl sm:text-5xl">Account Settings</h1><p className="mt-2 text-sm text-ink-600">Manage your profile and password.</p></div>
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 md:flex-row md:px-8">
        {/* Sidebar */}
        <div className="flex min-w-[240px] flex-col items-start bg-white rounded-2xl shadow-sm border border-ink-200/50 p-4 h-fit md:sticky md:top-5">
          <div className="w-full mb-4 pb-4 border-b border-ink-100">
            <h2 className="text-lg font-bold text-ink-800">
              Account Settings
            </h2>
            <p className="text-xs text-ink-500 mt-1">Manage your profile</p>
          </div>
          {visibleMenuItems.map((item) => (
            <MenuItem
              key={item.key}
              isClicked={content === item.key}
              onClick={() => handleChangeContent(item.key)}
              icon={item.icon}
              label={item.label}
            />
          ))}
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <div className={content === AccountSections.PROFILE ? "" : "rounded-xl border border-ink-200/60 bg-white p-5 shadow-sm sm:p-6"}>
            {content === AccountSections.PROFILE && <Profile />}
            {content === AccountSections.SECURITY && (
              <section>
                <h2 className="text-xl font-semibold">Security</h2>
                <div className="mt-6 rounded-xl border border-ink-200 p-5">
                  <h2 className="text-lg font-semibold">Password</h2>
                  <p className="mt-1 text-sm text-ink-600">Change the password you use to sign in to StudyMap.</p>
                  <button className="mt-4 rounded-lg bg-sky-700 px-4 py-2 text-white" onClick={() => setPasswordOpen(true)}>Change password</button>
                </div>
                <ChangePasswordModal isOpen={passwordOpen} onClose={() => setPasswordOpen(false)} />
              </section>
            )}
            {content === AccountSections.ROADMAPS && <Roadmaps />}
            {content === AccountSections.STORAGE && <Storage />}
            {content === AccountSections.ACTIVITY && <Activity />}
            {content === AccountSections.SUBSCRIPTION && <Subscription />}
            {content === AccountSections.AI_GENERATIONS && <AIGenerations />}
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showLogoutConfirm}
        title="Confirm Logout"
        message="Are you sure you want to log out?"
        onConfirm={handleLogout}
        onCancel={() => setShowLogoutConfirm(false)}
        confirmText="OK"
        cancelText="Cancel"
        isLoading={isLogout}
      />
    </div>
  );
}

export default Account;
