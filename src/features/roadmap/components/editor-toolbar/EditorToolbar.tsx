import React, { useState, type JSX } from "react";
import { HiOutlineViewGridAdd } from "react-icons/hi";
import { LuRedo2, LuUndo2 } from "react-icons/lu";
import { nodeRegistry } from "../../../../constants/roadmap-config";
import { useUndoRedoContext } from "../../context/UndoRedoContext";
import Tool from "./Tool";

export interface Item {
  type: string;
  label: string;
  img: JSX.Element | string | null | JSX.Element;
}
export interface ItemGroup {
  name: string;
  items: Item[];
}

const itemGroups: ItemGroup[] = Object.values(nodeRegistry).reduce(
  (acc: ItemGroup[], item) => {
    let group = acc.find((g) => g.name === item.group);

    if (!group) {
      group = { name: item.group, items: [] };
      acc.push(group);
    }

    group.items.push(item);

    return acc;
  },
  [],
);

itemGroups.push({
  name: "all",
  items: Object.values(nodeRegistry),
});

const itemChoosesInit: Map<string, Item> = new Map(
  itemGroups.map((group) => [group.name, group.items[0]]),
);
itemChoosesInit.set("all", {
  type: "all",
  label: "all",
  img: <HiOutlineViewGridAdd />,
});

function EditorToolbar() {
  const [itemChooses, setItemChooses] =
    useState<Map<string, Item>>(itemChoosesInit);
  const [expand, setExpand] = useState<string | null>();
  const { undo, redo, canUndo, canRedo } = useUndoRedoContext();

  const handleChooseItem = (groupName: string, item: Item) => {
    setItemChooses((prev) => {
      const newMap = new Map(prev);
      newMap.set(groupName, item);
      return newMap;
    });
  };

  const onDragStart = (event: React.DragEvent, nodeType: string) => {
    // Gán dữ liệu vào đối tượng drag
    event.dataTransfer.setData("application/reactflow", nodeType);
    event.dataTransfer.effectAllowed = "move";
  };

  return (
    <div>
      {expand && (
        <div
          className="absolute top-0 left-0 z-[99] w-full h-full"
          onClick={() => setExpand(null)}
        ></div>
      )}
      <div
        className="absolute rounded-2xl px-4 py-3 bottom-6 z-[100] left-1/2 -translate-x-1/2 
                  bg-white/95 backdrop-blur-sm flex flex-row items-stretch justify-center gap-2 
                  shadow-2xl border border-ink-200/50"
      >
        {/* Undo/Redo Buttons */}
        <div className="flex items-center gap-1">
          <button
            onClick={undo}
            disabled={!canUndo}
            className={`
              p-2.5 rounded-xl transition-all duration-200
              ${
                canUndo
                  ? "hover:bg-ink-100 text-ink-700 hover:text-primary-600 active:scale-95"
                  : "text-ink-300 cursor-not-allowed"
              }
            `}
            title="Undo (Ctrl+Z)"
          >
            <LuUndo2 className="w-5 h-5" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            className={`
              p-2.5 rounded-xl transition-all duration-200
              ${
                canRedo
                  ? "hover:bg-ink-100 text-ink-700 hover:text-primary-600 active:scale-95"
                  : "text-ink-300 cursor-not-allowed"
              }
            `}
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
          >
            <LuRedo2 className="w-5 h-5" />
          </button>
        </div>

        {/* Separator */}
        <div className="mx-1 w-[2px] h-8 self-center bg-ink-300 rounded-full"></div>

        {itemGroups.map((group) => (
          <div key={group.name} className="flex items-center">
            {group.name === "all" && (
              <div className="mx-2 w-[2px] h-8 bg-ink-300 rounded-full"></div>
            )}
            <Tool
              group={group}
              itemChooses={itemChooses}
              expand={expand}
              setExpand={setExpand}
              handleChooseItem={handleChooseItem}
              handleDragStart={onDragStart}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default EditorToolbar;
