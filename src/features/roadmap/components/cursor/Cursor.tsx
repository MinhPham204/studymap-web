import { formatUserName, getColorByUserId } from "../../utils/cursor-editor";

type CursorProps = {
  userId: string;
  userName: string;
  cursorPosition: {
    x: number;
    y: number;
  };
};

export const Cursor = ({ userId, userName, cursorPosition }: CursorProps) => {
  const color = getColorByUserId(userId);
  const { displayName, textWidth } = formatUserName(userName);

  return (
    <svg
      data-socket-id={userId}
      width={textWidth + 60}
      height={24}
      style={{
        position: "absolute",
        top: cursorPosition.y,
        left: cursorPosition.x,
        pointerEvents: "none",
        zIndex: 999,
      }}
    >
      <g>
        {/* Pointer icon */}
        <path
          d="M7.92098 2.29951C6.93571 1.5331 5.5 2.23523 5.5 3.48349V20.4923C5.5 21.9145 7.2945 22.5382 8.17661 21.4226L12.3676 16.1224C12.6806 15.7267 13.1574 15.4958 13.6619 15.4958H20.5143C21.9425 15.4958 22.5626 13.6887 21.4353 12.8119L7.92098 2.29951Z"
          fill={color}
        />

        {/* Name background */}
        <rect
          x={30}
          y={0}
          rx={7}
          ry={7}
          width={textWidth + 10}
          height={20}
          fill={color}
        />

        {/* Name text */}
        <text x={37} y={14} fill="white" fontSize={12}>
          {displayName}
        </text>
      </g>
    </svg>
  );
};
