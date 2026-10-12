import React from "react";

function MenuItem({
  isClicked,
  onClick,
  icon,
  label,
}: {
  isClicked: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <div
      className={`w-full flex flex-row items-center justify-start gap-3
                  px-4 py-3 cursor-pointer rounded-xl mb-1 transition-all duration-200
                  ${
                    isClicked
                      ? "bg-ink-900 text-white"
                      : "text-ink-600 hover:bg-ink-100 hover:text-ink-900"
                  }`}
      onClick={() => onClick()}
    >
      <span className={`text-lg ${isClicked ? "text-white" : "text-ink-500"}`}>
        {icon}
      </span>
      <span className="font-medium text-sm">{label}</span>
    </div>
  );
}

export default MenuItem;
