import { useState, type ReactNode } from "react";

interface ButtonProps {
  text?: string;
  onClick?: () => void;
  icon?: ReactNode;
  iconPosition?: "left" | "right";
  backgroundColor?: string;
  textColor?: string;
  rounded?: number;
  border?: boolean;
  borderColor?: string;
  paddingTop?: number;
  paddingBottom?: number;
  hoverColor?: string;
  justify?: "center" | "between" | "start";
}

function Button({
  text,
  onClick = () => {},
  icon,
  iconPosition = "left",
  backgroundColor = "#FFFFFF",
  textColor = "#000000",
  rounded = 8,
  border = false,
  borderColor = "#000000",
  paddingTop = 3,
  paddingBottom = 3,
  hoverColor,
  justify = "center",
}: ButtonProps) {
  const [isHover, setIsHover] = useState(false);
  return (
    <div
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
      onClick={onClick}
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: justify,
        gap: "8px",
        borderRadius: `${rounded}px`,
        paddingLeft: "16px",
        paddingRight: "16px",
        paddingTop: paddingTop,
        paddingBottom: paddingBottom,
        cursor: "pointer",
        backgroundColor: isHover && hoverColor ? hoverColor : backgroundColor,
        border: border ? `1px solid ${borderColor}` : "none",
      }}
    >
      {icon && iconPosition === "left" && (
        <span style={{ color: textColor, width: "14px", height: "14px" }}>
          {icon}
        </span>
      )}
      <span style={{ color: textColor }}>{text}</span>
      {icon && iconPosition === "right" && (
        <span style={{ color: textColor, width: "14px", height: "14px" }}>
          {icon}
        </span>
      )}
    </div>
  );
}

export default Button;
