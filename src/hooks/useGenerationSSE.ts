import { useEffect, useRef, useState } from "react";
import keycloak from "../service/keycloak";
import { API_BACKEND_CONFIG } from "../constants/api-config";
import { GenerationJobService } from "../service/generation.service";
import type { JobStatusResponse, GenerationJobStatus } from "../types/dto/generation.dto";

export type SSEStep = "catchup" | "research" | "structure" | "layout" | "content" | "complete" | "failed" | null;
export type SSEStatus = "CONNECTING" | "PROCESSING" | "COMPLETED" | "FAILED" | "POLLING";

interface SSEState {
  step: SSEStep;
  pct: number;
  status: SSEStatus;
  data: JobStatusResponse["data"] | null;
  error: string | null;
  loading: boolean;
}

const initialState: SSEState = {
  step: null,
  pct: 0,
  status: "CONNECTING",
  data: null,
  error: null,
  loading: true,
};

export function useGenerationSSE(jobId: string | null) {
  const [state, setState] = useState<SSEState>(initialState);
  const eventSourceRef = useRef<EventSource | null>(null);
  const pollingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstEventReceivedRef = useRef(false);
  const pollingActiveRef = useRef(false);
  const pollingRequestInFlightRef = useRef(false);

  const stopPolling = () => {
    if (pollingRef.current) {
      clearTimeout(pollingRef.current);
      pollingRef.current = null;
    }
    pollingActiveRef.current = false;
    pollingRequestInFlightRef.current = false;
  };

  const closeEventSource = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
  };

  const startPollingFallback = (id: string) => {
    setState((prev) => ({ ...prev, status: "POLLING", loading: false }));
    pollingActiveRef.current = true;

    const poll = async () => {
      if (!pollingActiveRef.current) {
        return;
      }

      if (pollingRequestInFlightRef.current) {
        if (pollingActiveRef.current) {
          pollingRef.current = setTimeout(poll, 5000);
        }
        return;
      }

      pollingRequestInFlightRef.current = true;
      try {
        const response = await GenerationJobService.getJobStatus(id);
        if (!pollingActiveRef.current) {
          return;
        }
        const job = response.result;
        if (!job) {
          if (pollingActiveRef.current) {
            pollingRef.current = setTimeout(poll, 5000);
          }
          return;
        }

        if (job.status === "COMPLETED" || job.status === GenerationJobStatus.COMPLETED) {
          setState({
            step: "complete",
            pct: 100,
            status: "COMPLETED",
            data: job.data ?? null,
            error: null,
            loading: false,
          });
          stopPolling();
        } else if (job.status === "FAILED" || job.status === GenerationJobStatus.FAILED) {
          setState({
            step: "failed",
            pct: job.progress,
            status: "FAILED",
            data: null,
            error: job.errorMessage ?? "Generation failed",
            loading: false,
          });
          stopPolling();
        } else {
          setState((prev) => ({ ...prev, pct: job.progress, loading: false }));
          if (pollingActiveRef.current) {
            pollingRef.current = setTimeout(poll, 5000);
          }
        }
      } catch {
        // keep polling on transient errors
        if (pollingActiveRef.current) {
          pollingRef.current = setTimeout(poll, 5000);
        }
      } finally {
        pollingRequestInFlightRef.current = false;
      }
    };

    pollingRef.current = setTimeout(poll, 5000);
  };

  const openEventSource = (id: string) => {
    const token = keycloak.token;
    if (!token) return;

    const url = `${API_BACKEND_CONFIG.BASE_URL}/ai/jobs/${id}/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);
    eventSourceRef.current = es;
    firstEventReceivedRef.current = false;

    es.onmessage = (event) => {
      firstEventReceivedRef.current = true;
      try {
        const parsed = JSON.parse(event.data) as {
          step: string;
          pct?: number;
          error?: string;
          data?: JobStatusResponse["data"];
        };

        if (parsed.step === "complete") {
          closeEventSource();
          // SSE terminal event doesn't carry job data — fetch it from the API
          GenerationJobService.getJobStatus(id)
            .then((res) => {
              setState({
                step: "complete",
                pct: 100,
                status: "COMPLETED",
                data: res.result?.data ?? null,
                error: null,
                loading: false,
              });
            })
            .catch(() => {
              setState({
                step: "complete",
                pct: 100,
                status: "COMPLETED",
                data: parsed.data ?? null,
                error: null,
                loading: false,
              });
            });
        } else if (parsed.step === "failed") {
          setState({
            step: "failed",
            pct: 0,
            status: "FAILED",
            data: null,
            error: parsed.error ?? "Generation failed",
            loading: false,
          });
          closeEventSource();
        } else {
          setState((prev) => ({
            ...prev,
            step: parsed.step as SSEStep,
            pct: parsed.pct ?? prev.pct,
            status: "PROCESSING",
            loading: false,
          }));
        }
      } catch {
        // ignore malformed messages
      }
    };

    es.onerror = () => {
      if (!firstEventReceivedRef.current) {
        // SSE failed before any event — fall back to polling
        closeEventSource();
        startPollingFallback(id);
      } else {
        // Connection dropped mid-stream; close and let terminal state stand
        closeEventSource();
      }
    };
  };

  useEffect(() => {
    if (!jobId) {
      setState(initialState);
      return;
    }

    setState(initialState);
    firstEventReceivedRef.current = false;
    openEventSource(jobId);

    return () => {
      closeEventSource();
      stopPolling();
      pollingRequestInFlightRef.current = false;
    };
  }, [jobId]);

  const reconnect = (id: string) => {
    closeEventSource();
    stopPolling();
    setState(initialState);
    firstEventReceivedRef.current = false;
    openEventSource(id);
  };

  return { ...state, reconnect };
}
