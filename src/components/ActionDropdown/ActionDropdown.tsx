import React from "react";
import { Link } from "react-router-dom";

interface ActionItem {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  to?: string;
  state?: unknown;
}

interface ActionDropdownProps {
  isOpen: boolean;
  items: ActionItem[];
}

const ActionDropdown: React.FC<ActionDropdownProps> = ({ isOpen, items }) => {
  if (!isOpen) return null;

  return (
    <div
      className="absolute right-0 top-full z-[200] mt-2 flex w-[200px] flex-col gap-1 rounded-xl border border-ink-200 bg-white p-1.5 shadow-lg ring-1 ring-black/5"
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item, index) => {
        const normalizedLabel = item.label.toLowerCase();
        const isDangerAction =
          normalizedLabel.includes("delete") ||
          normalizedLabel.includes("remove") ||
          normalizedLabel.includes("logout");

        const classes = `flex w-full items-center justify-start gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
          isDangerAction
            ? "text-red-600 hover:bg-red-50 hover:text-red-700"
            : "text-ink-700 hover:bg-ink-100 hover:text-ink-900"
        }`;

        const handleClick = (e: React.MouseEvent) => {
          e.stopPropagation();
          item.onClick?.();
        };

        if (item.to) {
          return (
            <Link
              key={index}
              to={item.to}
              state={item.state}
              onClick={handleClick}
              className={classes}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        }

        return (
          <button
            key={index}
            type="button"
            onClick={handleClick}
            className={classes}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
};

export default ActionDropdown;
