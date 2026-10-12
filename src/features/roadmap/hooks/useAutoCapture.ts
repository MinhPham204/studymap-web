import { useEffect, useRef } from 'react';
import { useRoadmapSnapshot } from '../context/RoadmapSnapshotContext';

export function useAutoCapture(intervalMs = 5000) {
  const { capture } = useRoadmapSnapshot();
  const intervalRef = useRef<number | null>(null);
  const isCapturingRef = useRef(false);

  useEffect(() => {
    intervalRef.current = window.setInterval(async () => {
      if (isCapturingRef.current) return;

      isCapturingRef.current = true;
      try {
        console.log('capture');
        await capture();
      } finally {
        isCapturingRef.current = false;
      }
    }, intervalMs);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [intervalMs, capture]);
}
