import { useCallback, useState } from 'react';
import { toast } from 'react-toastify';
import { QuizService } from '../../../service/quiz.service';

interface BulkQuizActionsReturn {
  selectedIds: Set<string>;
  isBulkMode: boolean;
  isProcessing: boolean;
  toggleBulkMode: () => void;
  toggleSelect: (quizId: string) => void;
  selectAll: (quizIds: string[]) => void;
  clearSelection: () => void;
  bulkDelete: () => Promise<void>;
  bulkSetVisibility: (visible: boolean) => Promise<void>;
}

export function useBulkQuizActions(
  onRefresh: () => void,
): BulkQuizActionsReturn {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const toggleBulkMode = useCallback(() => {
    setIsBulkMode((prev) => {
      if (prev) setSelectedIds(new Set());
      return !prev;
    });
  }, []);

  const toggleSelect = useCallback((quizId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(quizId)) {
        next.delete(quizId);
      } else {
        next.add(quizId);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback((quizIds: string[]) => {
    setSelectedIds(new Set(quizIds));
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const bulkDelete = useCallback(async () => {
    if (selectedIds.size === 0) return;
    setIsProcessing(true);

    const ids = Array.from(selectedIds);
    const results = await Promise.allSettled(
      ids.map((id) => QuizService.deleteQuiz(id)),
    );

    const succeeded = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.filter((r) => r.status === 'rejected').length;

    if (failed === 0) {
      toast.success(
        `Successfully deleted ${succeeded} quiz${succeeded > 1 ? 'zes' : ''}.`,
      );
    } else if (succeeded === 0) {
      toast.error(
        `Failed to delete all ${failed} quiz${failed > 1 ? 'zes' : ''}. Please try again.`,
      );
    } else {
      toast.warning(
        `Deleted ${succeeded} quiz${succeeded > 1 ? 'zes' : ''}, but ${failed} failed. Please retry the remaining items.`,
      );
    }

    setSelectedIds(new Set());
    setIsProcessing(false);
    onRefresh();
  }, [selectedIds, onRefresh]);

  const bulkSetVisibility = useCallback(
    async (visible: boolean) => {
      if (selectedIds.size === 0) return;
      setIsProcessing(true);

      const ids = Array.from(selectedIds);
      const results = await Promise.allSettled(
        ids.map((id) => QuizService.toggleVisibility(id, visible)),
      );

      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failed = results.filter((r) => r.status === 'rejected').length;
      const action = visible ? 'shown' : 'hidden';

      if (failed === 0) {
        toast.success(
          `Successfully ${action} ${succeeded} quiz${succeeded > 1 ? 'zes' : ''}.`,
        );
      } else if (succeeded === 0) {
        toast.error(
          `Failed to update all ${failed} quiz${failed > 1 ? 'zes' : ''}. Please try again.`,
        );
      } else {
        toast.warning(
          `${succeeded} quiz${succeeded > 1 ? 'zes' : ''} ${action}, but ${failed} failed. Please retry the remaining items.`,
        );
      }

      setSelectedIds(new Set());
      setIsProcessing(false);
      onRefresh();
    },
    [selectedIds, onRefresh],
  );

  return {
    selectedIds,
    isBulkMode,
    isProcessing,
    toggleBulkMode,
    toggleSelect,
    selectAll,
    clearSelection,
    bulkDelete,
    bulkSetVisibility,
  };
}
