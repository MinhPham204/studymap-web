import { IoCheckmark } from "react-icons/io5";
import { MdDragIndicator } from "react-icons/md";
import type { Item, ItemGroup } from "./EditorToolbar";
import { useState } from "react";

interface ToolProps {
  group: ItemGroup;
  itemChooses: Map<string, Item>;
  expand: string | null | undefined;
  setExpand: (expand: string | null | undefined) => void;
  handleChooseItem: (groupName: string, item: Item) => void;
  handleDragStart: (event: React.DragEvent, nodeType: string) => void;
}
function Tool({
  group,
  itemChooses,
  expand,
  setExpand,
  handleChooseItem,
  handleDragStart,
}: ToolProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const currentItem = itemChooses.get(group.name);

  return (
    <div
      key={group.name}
      className="relative w-[52px] flex flex-row gap-0 items-end justify-center"
    >
      {/* Dropdown Menu */}
      {expand === group.name && (
        <div
          className="group absolute z-110 bottom-16 left-1/2 -translate-x-1/2 rounded-xl shadow-2xl
                  border border-ink-700 p-2 flex flex-col justify-start bg-ink-900 min-w-[180px]
                  animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <div className="px-3 py-1.5 border-b border-ink-700 mb-1">
            <p className="text-[10px] text-ink-400 uppercase tracking-wider">Select type</p>
          </div>
          {group.items.map((item) => (
            <div
              key={item.type}
              draggable
              onDragStart={(e) => {
                handleDragStart(e, item.type);
                handleChooseItem(group.name, item);
                setExpand(null);
              }}
              className={`text-white grid grid-cols-[16px_28px_1fr] items-center gap-2
                          px-3 py-2.5 cursor-grab rounded-lg transition-all duration-150 hover:bg-primary-500 ${
                            currentItem?.type === item.type ? "bg-primary-600" : ""
                          }`}
              onClick={() => {
                handleChooseItem(group.name, item);
                setExpand(null);
              }}
            >
              <div className="col-start-1 w-4 h-4 flex items-center justify-center">
                {currentItem?.label === item.label && (
                  <IoCheckmark className="w-4 h-4 text-white" />
                )}
              </div>
              <div className="col-start-2 text-lg">{item.img}</div>
              <div className="text-sm text-nowrap col-start-3 font-medium">
                {item.label}
              </div>
            </div>
          ))}
          <div className="px-3 py-2 border-t border-ink-700 mt-1">
            <p className="text-[10px] text-ink-500 flex items-center gap-1">
              <MdDragIndicator className="w-3 h-3" />
              Drag to canvas or click to select
            </p>
          </div>
        </div>
      )}

      {/* Tooltip */}
      {showTooltip && !expand && !isDragging && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 px-2.5 py-1.5 bg-ink-900 text-white text-xs rounded-lg whitespace-nowrap z-50 animate-in fade-in duration-150">
          <p className="font-medium">{currentItem?.label}</p>
          <p className="text-[10px] text-ink-400">Drag to add • Click for more</p>
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-ink-900 rotate-45"></div>
        </div>
      )}

      {/* Tool Button */}
      <div
        onDragStart={(e) => {
          const type = currentItem?.type;
          if (type !== "all") {
            setIsDragging(true);
            handleDragStart(e, type || "default");
          }
        }}
        onDragEnd={() => setIsDragging(false)}
        onClick={() => setExpand(expand === group.name ? null : group.name)}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        draggable={currentItem?.type !== "all"}
        className={`p-2.5 flex flex-row items-center gap-1 text-center rounded-xl transition-all duration-200 
          ${currentItem?.type !== "all" ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}
          ${isDragging ? "scale-110 shadow-lg bg-primary-100 text-primary-600" : ""}
          ${expand === group.name 
            ? 'bg-primary-100 text-primary-600 shadow-md' 
            : 'hover:bg-ink-100 text-ink-600 hover:text-ink-800 hover:shadow-sm'
          }`}
      >
        <div className={`text-xl transition-transform duration-200 ${isDragging ? "scale-110" : ""}`}>
          {currentItem?.img}
        </div>
        {group.items.length > 1 && (
          <span className="text-[10px] font-semibold bg-ink-200 text-ink-600 px-1.5 py-0.5 rounded-full">
            {group.items.length}
          </span>
        )}
      </div>
    </div>
  );
}

export default Tool;
