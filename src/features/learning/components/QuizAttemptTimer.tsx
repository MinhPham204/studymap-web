import React, { useState, useEffect, useRef, useCallback } from "react";

interface QuizAttemptTimerProps {
  initialTime: number;
  onTimeUp: () => void;
  isPaused?: boolean;
}

const QuizAttemptTimer: React.FC<QuizAttemptTimerProps> = ({
  initialTime,
  onTimeUp,
  isPaused = false,
}) => {
  const [timeRemaining, setTimeRemaining] = useState(initialTime);

  // Keep onTimeUp stable via ref to avoid restarting the interval when parent re-renders
  const onTimeUpRef = useRef(onTimeUp);
  useEffect(() => {
    onTimeUpRef.current = onTimeUp;
  }, [onTimeUp]);

  // Reset when initialTime changes
  useEffect(() => {
    setTimeRemaining(initialTime);
  }, [initialTime]);

  // Format time remaining as MM:SS
  const formatTime = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }, []);

  // Get timer warning class based on time remaining
  const getTimerClass = useCallback((): string => {
    if (timeRemaining <= 10) return "text-red-600 font-bold";
    if (timeRemaining <= 60) return "text-orange-500";
    return "text-ink-700";
  }, [timeRemaining]);

  // Single interval — never torn down on each tick, only when isPaused changes
  useEffect(() => {
    if (isPaused) return;

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onTimeUpRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPaused]);

  return (
    <div className={`text-2xl font-mono ${getTimerClass()}`}>
      {formatTime(timeRemaining)}
    </div>
  );
};

export default QuizAttemptTimer;
