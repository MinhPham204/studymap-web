import type { IconType } from "react-icons";
import { FaRegCompass } from "react-icons/fa";
import { HiOutlineUserGroup, HiOutlineUsers } from "react-icons/hi2";
import {
  IoCardOutline,
  IoFolderOpenOutline,
  IoInformationCircleOutline,
  IoLayersOutline,
  IoSchoolOutline,
} from "react-icons/io5";
import { MdOutlineMap } from "react-icons/md";

export type MainNavItem = {
  to: string;
  label: string;
  icon: IconType;
  /** Shown in the overflow ("More") menu instead of the main bar on desktop. */
  secondary?: boolean;
};

/**
 * Navigation for the default (marketing / Layout) header.
 * The logo links to "/", so Home is not repeated here.
 */
export function getMainNavItems(isTeacher: boolean): MainNavItem[] {
  return [
    { to: "/dashboard", label: "Roadmap", icon: MdOutlineMap },
    { to: "/classes", label: "Classes", icon: HiOutlineUsers },
    { to: "/community", label: "Community", icon: HiOutlineUserGroup },
    ...(isTeacher
      ? [
          { to: "/content-library", label: "Content library", icon: IoFolderOpenOutline },
          { to: "/billing", label: "Plan", icon: IoCardOutline },
          { to: "/guide", label: "Guide", icon: FaRegCompass, secondary: true },
        ]
      : [
          { to: "/my-learning", label: "My Learning", icon: IoSchoolOutline },
          { to: "/flashcards/student", label: "Flashcards", icon: IoLayersOutline },
        ]),
    { to: "/about", label: "About", icon: IoInformationCircleOutline, secondary: isTeacher },
  ];
}
