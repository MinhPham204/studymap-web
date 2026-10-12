import { useEffect, useState, useRef } from "react";
import type { JobStatusResponse } from "../types/dto/generation.dto";
import { GenerationJobService } from "../service/generation.service";

interface UseGenerationPollingOptions {
  maxAttempts?: number;
  minInterval?: number;
  maxInterval?: number;
  backoffFactor?: number;
}

export const useGenerationPolling = (
  jobId: string | null,
  options: UseGenerationPollingOptions = {}
) => {
  const maxAttempts = options.maxAttempts || 180; // 30 min at 10s avg
  const minInterval = options.minInterval || 1000; // 1s
  const maxInterval = options.maxInterval || 5000; // 5s
  const backoffFactor = options.backoffFactor || 1.2;

  const [job, setJob] = useState<JobStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attemptsRef = useRef(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentIntervalRef = useRef(minInterval);

  const fetchJobStatus = async () => {
    if (!jobId) return;

    try {
      setLoading(true);
      const response = await GenerationJobService.getJobStatus(jobId);

      if (response.result) {
        setJob(response.result);
        setError(null);

        if (
          response.result.status === "COMPLETED" ||
          response.result.status === "FAILED"
        ) {
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
          }
          return;
        }
      }

      attemptsRef.current++;
      if (attemptsRef.current >= maxAttempts) {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
        setError("Generation timeout: exceeded maximum polling duration");
        return;
      }

      currentIntervalRef.current = Math.min(
        currentIntervalRef.current * backoffFactor,
        maxInterval
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);

      attemptsRef.current++;
      if (attemptsRef.current >= maxAttempts) {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
        return;
      }

      currentIntervalRef.current = Math.min(
        currentIntervalRef.current * backoffFactor,
        maxInterval
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!jobId) {
      return;
    }

    attemptsRef.current = 0;
    currentIntervalRef.current = minInterval;

    // Initial fetch
    fetchJobStatus();

    // Setup polling
    const poll = async () => {
      await fetchJobStatus();

      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }

      if (job && (job.status === "COMPLETED" || job.status === "FAILED")) {
        return;
      }

      intervalRef.current = setTimeout(poll, currentIntervalRef.current);
    };

    intervalRef.current = setTimeout(poll, currentIntervalRef.current);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [jobId]);

  const refetch = () => {
    attemptsRef.current = 0;
    currentIntervalRef.current = minInterval;
    fetchJobStatus();
  };

  return { job, loading, error, refetch };
};
