import axios from 'axios';
import { useState, useCallback, useEffect, useRef } from 'react';
import type {
  AssignmentSubmission,
  SubmissionQueryParams,
} from '../../../types/dto/assignment';
import AssignmentService from '../../../service/assignment.service';
import { storageService } from '../../../service/storage.service';

interface UseSubmissionOptions {
  assignmentId: string;
  allocationId?: string;
  logicalActivityId?: string;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

interface SubmissionPagination {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalElements: number;
}

const DEFAULT_PAGINATION: SubmissionPagination = {
  currentPage: 1,
  totalPages: 1,
  pageSize: 10,
  totalElements: 0,
};

const toError = (err: unknown, fallbackMessage: string): Error => {
  if (axios.isAxiosError<{ message?: string }>(err)) {
    const message = err.response?.data?.message?.trim() || err.message;
    return new Error(message || fallbackMessage);
  }

  return err instanceof Error ? err : new Error(fallbackMessage);
};

export function useSubmission({
  assignmentId,
  allocationId,
  logicalActivityId,
  onSuccess,
  onError,
}: UseSubmissionOptions) {
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [mySubmission, setMySubmission] = useState<AssignmentSubmission | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [pagination, setPagination] =
    useState<SubmissionPagination>(DEFAULT_PAGINATION);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const uploadedEvidenceByFileKey = useRef(new Map<string, string>());

  useEffect(() => {
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
  }, [onSuccess, onError]);

  // Fetch all submissions for an assignment (teacher view)
  const fetchSubmissions = useCallback(
    async (params?: SubmissionQueryParams) => {
      if (!assignmentId) {
        setSubmissions([]);
        setPagination(DEFAULT_PAGINATION);
        return [];
      }

      setIsLoading(true);
      setError(null);

      const page = params?.page ?? 1;
      const size = params?.size ?? params?.pageSize ?? 10;

      try {
        const response = await AssignmentService.getAssignmentSubmissions(
          assignmentId,
          {
            page,
            size,
            allocationId,
            logicalActivityId,
          },
        );

        const submissionPage = response.result;
        const mappedSubmissions = AssignmentService.mapSubmissions(
          submissionPage?.data ?? [],
        );

        setSubmissions(mappedSubmissions);
        setPagination({
          currentPage: submissionPage?.currentPage ?? page,
          totalPages: submissionPage?.totalPages ?? 1,
          pageSize: submissionPage?.pageSize ?? size,
          totalElements:
            submissionPage?.totalElements ?? mappedSubmissions.length,
        });

        return mappedSubmissions;
      } catch (err) {
        const error =
          err instanceof Error ? err : new Error('Failed to fetch submissions');
        setError(error);
        setSubmissions([]);
        setPagination({
          ...DEFAULT_PAGINATION,
          currentPage: page,
          pageSize: size,
        });
        onErrorRef.current?.(error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [assignmentId, allocationId, logicalActivityId],
  );

  // Fetch my submission (student view)
  const fetchMySubmission = useCallback(async () => {
    if (!assignmentId) {
      setMySubmission(null);
      return null;
    }

    setIsLoading(true);
    setError(null);
    try {
      const response = await AssignmentService.getMySubmission(assignmentId, allocationId, logicalActivityId);
      const submission = response.result
        ? AssignmentService.mapSubmission(response.result)
        : null;

      setMySubmission(submission);
      return submission;
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setMySubmission(null);
        return null;
      }

      const error = toError(err, 'Failed to fetch your submission');
      setError(error);
      onErrorRef.current?.(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [allocationId, assignmentId, logicalActivityId]);

  // Submit text content
  const submitText = useCallback(
    async (content: string) => {
      const trimmedContent = content.trim();

      if (!trimmedContent) {
        const error = new Error('Content cannot be empty');
        setError(error);
        onErrorRef.current?.(error);
        throw error;
      }

      setIsSubmitting(true);
      setError(null);
      try {
        const response = await AssignmentService.submitAssignment(
          assignmentId,
          {
            textContent: trimmedContent,
            allocationId,
            logicalActivityId,
          },
        );

        if (!response.result) throw new Error("Submission was not returned by the server.");
        const newSubmission = AssignmentService.mapSubmission(response.result);
        setMySubmission(newSubmission);
        onSuccessRef.current?.();
        return newSubmission;
      } catch (err) {
        const error = toError(err, 'Failed to submit text');
        setError(error);
        onErrorRef.current?.(error);
        throw error;
      } finally {
        setIsSubmitting(false);
      }
    },
    [allocationId, assignmentId, logicalActivityId],
  );

  // Submit one or more files
  const submitFile = useCallback(
    async (files: File[]) => {
      if (!files.length) {
        const error = new Error('Please select at least one file');
        setError(error);
        onErrorRef.current?.(error);
        throw error;
      }

      setIsSubmitting(true);
      setUploadProgress(0);
      setError(null);

      try {
        const uploadedFileIds: string[] = [];

        for (const [index, file] of files.entries()) {
          const fileKey = `${assignmentId}:${allocationId ?? "shared"}:${logicalActivityId ?? "legacy"}:${file.name}:${file.size}:${file.lastModified}:${file.type}`;
          let fileId = uploadedEvidenceByFileKey.current.get(fileKey);
          if (!fileId) {
            const uploadResponse = await storageService.upload(file);
            fileId = uploadResponse.result?.fileId;
            if (!fileId) {
              throw new Error(`${file.name}: Storage upload did not return a file identifier.`);
            }
            uploadedEvidenceByFileKey.current.set(fileKey, fileId);
          }
          uploadedFileIds.push(fileId);
          setUploadProgress(Math.round(((index + 1) / files.length) * 90));
        }

        const response = await AssignmentService.submitAssignment(
          assignmentId,
          {
            fileIds: uploadedFileIds,
            allocationId,
            logicalActivityId,
          },
        );

        if (!response.result) throw new Error("Submission was not returned by the server.");
        const newSubmission = AssignmentService.mapSubmission(response.result);
        uploadedEvidenceByFileKey.current.clear();
        setUploadProgress(100);
        setMySubmission(newSubmission);
        onSuccessRef.current?.();
        return newSubmission;
      } catch (err) {
        const error = toError(err, 'Failed to upload files');
        setError(error);
        onErrorRef.current?.(error);
        throw error;
      } finally {
        setIsSubmitting(false);
        setUploadProgress(0);
      }
    },
    [allocationId, assignmentId, logicalActivityId],
  );

  // Delete my submission
  const deleteMySubmission = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      // In a real app, this would be an API call
      // await submissionApi.deleteMySubmission(assignmentId);

      setMySubmission(null);
      onSuccessRef.current?.();
    } catch (err) {
      const error =
        err instanceof Error ? err : new Error('Failed to delete submission');
      setError(error);
      onErrorRef.current?.(error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    submissions,
    mySubmission,
    isLoading,
    isSubmitting,
    uploadProgress,
    error,
    pagination,
    fetchSubmissions,
    fetchMySubmission,
    submitText,
    submitFile,
    deleteMySubmission,
  };
}

export default useSubmission;
