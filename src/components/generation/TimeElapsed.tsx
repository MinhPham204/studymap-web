import { useEffect, useState } from "react";

interface TimeElapsedProps {
  startTime: string | Date;
  endTime?: string | Date;
}

const formatTime = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  }
  return `${secs}s`;
};

export const TimeElapsed = ({ startTime, endTime }: TimeElapsedProps) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = new Date(startTime).getTime();
    const end = endTime ? new Date(endTime).getTime() : Date.now();

    const seconds = Math.floor((end - start) / 1000);
    setElapsed(seconds);

    if (!endTime) {
      const interval = setInterval(() => {
        const currentSeconds = Math.floor((Date.now() - start) / 1000);
        setElapsed(currentSeconds);
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [startTime, endTime]);

  return <span className="text-gray-600">{formatTime(elapsed)}</span>;
};
