import { useCallback, useEffect, useRef, useState } from 'react';
import { userService } from '../../../service/user.service';
import type { UserEmailResponse } from '../../../types/dto/user.dto';

const PAGE_SIZE = 10;
const DEBOUNCE_MS = 300;

interface UseStudentSearchReturn {
  students: UserEmailResponse[];
  isLoading: boolean;
  hasMore: boolean;
  search: string;
  setSearch: (value: string) => void;
  loadMore: () => void;
}

export function useStudentSearch(): UseStudentSearchReturn {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [students, setStudents] = useState<UserEmailResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const pageRef = useRef(0);

  // Debounce the search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch students when debounced search changes (reset to page 0)
  useEffect(() => {
    let cancelled = false;
    pageRef.current = 0;

    const fetchStudents = async () => {
      setIsLoading(true);
      try {
        const response = await userService.getEmailsOfUser(
          debouncedSearch || undefined,
          undefined,
          0,
          PAGE_SIZE,
          'STUDENT',
        );
        if (cancelled) return;
        const page = response.result;
        setStudents(page?.data ?? []);
        setHasMore(page ? page.currentPage < page.totalPages - 1 : false);
      } catch (error) {
        if (cancelled) return;
        console.error('Failed to search students:', error);
        setStudents([]);
        setHasMore(false);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchStudents();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch]);

  // Load more pages
  const loadMore = useCallback(() => {
    if (isLoading || !hasMore) return;

    const nextPage = pageRef.current + 1;
    setIsLoading(true);

    userService
      .getEmailsOfUser(
        debouncedSearch || undefined,
        undefined,
        nextPage,
        PAGE_SIZE,
        'STUDENT',
      )
      .then((response) => {
        const page = response.result;
        if (page) {
          pageRef.current = nextPage;
          setStudents((prev) => [...prev, ...page.data]);
          setHasMore(page.currentPage < page.totalPages - 1);
        }
      })
      .catch((error) => {
        console.error('Failed to load more students:', error);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [isLoading, hasMore, debouncedSearch]);

  return { students, isLoading, hasMore, search, setSearch, loadMore };
}
