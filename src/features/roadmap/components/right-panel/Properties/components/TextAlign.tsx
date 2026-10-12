import { useEffect, useRef, useState, type JSX } from "react";
import {
  CiTextAlignCenter,
  CiTextAlignJustify,
  CiTextAlignLeft,
  CiTextAlignRight,
} from "react-icons/ci";

const textAligns: {
  name: string;
  value: "left" | "center" | "right" | "justify";
  icon: JSX.Element;
}[] = [
  { name: "Left", value: "left", icon: <CiTextAlignLeft /> },
  { name: "Center", value: "center", icon: <CiTextAlignCenter /> },
  { name: "Right", value: "right", icon: <CiTextAlignRight /> },
  { name: "Justify", value: "justify", icon: <CiTextAlignJustify /> },
];

function TextAlign({
  textAlign,
  onChange,
}: {
  textAlign: "left" | "center" | "right" | "justify";
  onChange?: (align: "left" | "center" | "right" | "justify") => void;
}) {
  const [align, setAlign] = useState<"left" | "center" | "right" | "justify">(
    textAlign,
  );
  const isInitialMount = useRef(true);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    setAlign(textAlign);
  }, [textAlign]);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    onChangeRef.current?.(align);
  }, [align]);

  return (
    <div className="flex flex-row items-center gap-2 justify-between">
      <div className="font-thin text-sm text-ink-600 text-[14px]">
        TEXT ALIGN
      </div>
      <div className="flex flex-row gap-2 mt-1">
        {textAligns.map((ts) => (
          <div
            key={ts.name}
            onClick={() => setAlign(ts.value)}
            className={`size-7 rounded-sm cursor-pointer
                flex flex-row items-center justify-center
                box-border ${
                  align === ts.value
                    ? "border-black border bg-ink-100"
                    : "bg-ink-200"
                }`}
          >
            {ts.icon}
          </div>
        ))}
      </div>
    </div>
  );
}

export default TextAlign;
