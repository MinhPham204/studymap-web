import { createContext, useContext } from "react";

interface UndoRedoContextType {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  takeSnapshot: () => void;
}

export const UndoRedoContext = createContext<UndoRedoContextType | null>(null);

export function useUndoRedoContext() {
  const context = useContext(UndoRedoContext);
  if (!context) {
    throw new Error("useUndoRedoContext must be used within UndoRedoProvider");
  }
  return context;
}
