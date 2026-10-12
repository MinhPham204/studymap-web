import { useState, useCallback, useEffect, useRef } from 'react';
import type {
  Assignment,
  AssignmentListItem,
  AssignmentFormData,
  AssignmentQueryParams,
} from '../../../types/dto/assignment';
import AssignmentService from '../../../service/assignment.service';

interface UseAssignmentsOptions {
  roadmapId: string;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

export function useAssignments({
  roadmapId,
  onSuccess,
  onError,
}: UseAssignmentsOptions) {
  const [assignments, setAssignments] = useState<AssignmentListItem[]>([]);
  const [currentAssignment, setCurrentAssignment] = useState<Assignment | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  }, [onSuccess, onError]);

  // Fetch all assignments
  const fetchAssignments = useCallback(
    async (params?: AssignmentQueryParams) => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await AssignmentService.getAssignmentsByRoadmap(
          roadmapId,
          params,
        );

        const fetchedAssignments = AssignmentService.mapAssignments(
          response.result?.data ?? [],
        );

        const filteredAssignments = params?.visibility
          ? fetchedAssignments.filter(
              (assignment) => assignment.visibility === params.visibility,
            )
          : fetchedAssignments;

        setAssignments(filteredAssignments);
        return filteredAssignments;
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error('Failed to fetch assignments');
        setError(error);
        onErrorRef.current?.(error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [roadmapId],
  );

  // Create new assignment
  const createAssignment = useCallback(
    async (data: AssignmentFormData) => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await AssignmentService.createAssignment(
          roadmapId,
          data,
        );

        const createdAssignment = response.result ?? response.data;
        const newAssignment = createdAssignment
          ? AssignmentService.mapAssignment(createdAssignment)
          : {
              id: Date.now().toString(),
              roadmapId,
              ...data,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              createdBy: 'currentUser',
              teacherId: 'currentUser',
              fileUrl: null,
              submissionCount: 0,
              totalStudents: 0,
            };

        setAssignments((prev) => [newAssignment, ...prev]);
        onSuccessRef.current?.();
        return newAssignment;
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error('Failed to create assignment');
        setError(error);
        onErrorRef.current?.(error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [roadmapId],
  );

  // Update existing assignment
  const updateAssignment = useCallback(
    async (id: string, data: Partial<AssignmentFormData>) => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await AssignmentService.updateAssignment(id, data);

        const updatedAssignment = response.result ?? response.data;

        setAssignments((prev) =>
          prev.map((assignment) =>
            assignment.id === id
              ? updatedAssignment
                ? AssignmentService.mapAssignment(updatedAssignment)
                : {
                    ...assignment,
                    ...data,
                    updatedAt: new Date().toISOString(),
                  }
              : assignment,
          ),
        );

        setCurrentAssignment((prev) =>
          prev?.id === id
            ? updatedAssignment
              ? AssignmentService.mapAssignment(updatedAssignment)
              : { ...prev, ...data, updatedAt: new Date().toISOString() }
            : prev,
        );

        onSuccessRef.current?.();
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error('Failed to update assignment');
        setError(error);
        onErrorRef.current?.(error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  // Delete assignment
  const deleteAssignment = useCallback(async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await AssignmentService.deleteAssignment(id);

      setAssignments((prev) => prev.filter((a) => a.id !== id));
      setCurrentAssignment((prev) => (prev?.id === id ? null : prev));
      onSuccessRef.current?.();
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error('Failed to delete assignment');
      setError(error);
      onErrorRef.current?.(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Toggle visibility
  const toggleVisibility = useCallback(
    async (id: string) => {
      const assignment = assignments.find((a) => a.id === id);
      if (!assignment) return;

      const newVisibility =
        assignment.visibility === 'visible' ? 'hidden' : 'visible';
      return updateAssignment(id, { visibility: newVisibility });
    },
    [assignments, updateAssignment],
  );

  // Get single assignment
  const getAssignment = useCallback(
    async (id: string) => {
      setIsLoading(true);
      setError(null);
      try {
        // In a real app, this would be an API call
        // const response = await assignmentApi.getAssignment(id);

        // Mock: Find from local state
        const assignment = assignments.find((a) => a.id === id);
        if (assignment) {
          setCurrentAssignment(assignment);
          return assignment;
        }
        throw new Error('Assignment not found');
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error('Failed to get assignment');
        setError(error);
        onErrorRef.current?.(error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [assignments],
  );

  return {
    assignments,
    currentAssignment,
    isLoading,
    error,
    fetchAssignments,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    toggleVisibility,
    getAssignment,
  };
}

export default useAssignments;
