import { useCallback, useEffect, useState } from 'react';
import type { Edge, Node } from '@xyflow/react';
import type { UndoManager } from 'yjs';

interface UseUndoRedoOptions {
  maxHistorySize?: number;
  undoManager?: UndoManager | null;
}

interface UseUndoRedoReturn {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  takeSnapshot: () => void;
}

export function useUndoRedo(
  _nodes: Node[],
  _edges: Edge[],
  _setNodes: (nodes: Node[]) => void,
  _setEdges: (edges: Edge[]) => void,
  options: UseUndoRedoOptions = {},
): UseUndoRedoReturn {
  const { undoManager = null } = options;

  const [, forceUpdate] = useState(0);

  useEffect(() => {
    if (!undoManager) return;

    const syncState = () => {
      forceUpdate((n) => n + 1);
    };

    undoManager.on('stack-item-added', syncState);
    undoManager.on('stack-item-popped', syncState);

    return () => {
      undoManager.off('stack-item-added', syncState);
      undoManager.off('stack-item-popped', syncState);
    };
  }, [undoManager]);

  // takeSnapshot is a no-op: all undo/redo state lives in Yjs (undoManager).
  // The old local-history fallback captured stale nodes/edges from the parent
  // component, which are never updated after the initial REST load, so offline
  // undo would silently revert the entire canvas to the initial load state.
  const takeSnapshot = useCallback(() => {}, []);

  const undo = useCallback(() => {
    if (!undoManager) return;
    undoManager.undo();
    forceUpdate((n) => n + 1);
  }, [undoManager]);

  const redo = useCallback(() => {
    if (!undoManager) return;
    undoManager.redo();
    forceUpdate((n) => n + 1);
  }, [undoManager]);

  return {
    undo,
    redo,
    canUndo: undoManager ? undoManager.undoStack.length > 0 : false,
    canRedo: undoManager ? undoManager.redoStack.length > 0 : false,
    takeSnapshot,
  };
}
