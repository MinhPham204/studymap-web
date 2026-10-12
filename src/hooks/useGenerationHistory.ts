import { useEffect, useState } from "react";
import type { GenerationJob, GenerationJobStatus } from "../types/dto/generation.dto";
import { GenerationJobService } from "../service/generation.service";

interface UseGenerationHistoryOptions {
  limit?: number;
  status?: GenerationJobStatus;
}

export const useGenerationHistory = (options: UseGenerationHistoryOptions = {}) => {
  const [jobs, setJobs] = useState<GenerationJob[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const limit = options.limit || 20;
  const [page, setPage] = useState(0);

  const fetchHistory = async (loadMore = false) => {
    try {
      setLoading(true);
      const currentPage = loadMore ? page + 1 : 0;

      const response = await GenerationJobService.getUserJobs({
        limit,
        page: currentPage,
        status: options.status,
      });

      if (response.result) {
        const newJobs = loadMore ? [...jobs, ...response.result.jobs] : response.result.jobs;
        setJobs(newJobs);
        setTotal(response.result.total);
        setPage(currentPage);
        setHasMore((currentPage + 1) * limit < response.result.total);
        setError(null);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to fetch history";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [options.status]);

  const loadMore = () => {
    if (hasMore && !loading) {
      fetchHistory(true);
    }
  };

  const refresh = () => {
    setPage(0);
    setJobs([]);
    fetchHistory();
  };

  return { jobs, loading, error, total, hasMore, loadMore, refresh };
};
