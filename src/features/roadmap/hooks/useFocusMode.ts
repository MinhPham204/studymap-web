import { useCallback, useEffect, useRef, useState } from "react";

type FocusExitReason = "manual" | "escape";

export type PomodoroPhase = "idle" | "work" | "break";

export type PomodoroConfig = {
  workDuration: number;
  breakDuration: number;
};

export type FocusSessionSummary = {
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  targetWorkDuration: number;
  targetBreakDuration: number;
  exitReason: FocusExitReason;
  isPomodoro: boolean;
  completedWorkSessions: number;
  completedBreakSessions: number;
};

export function useFocusMode() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [focusElapsed, setFocusElapsed] = useState(0);
  const [finalFocusTime, setFinalFocusTime] = useState<number | null>(null);
  const [lastSessionSummary, setLastSessionSummary] =
    useState<FocusSessionSummary | null>(null);

  const [isPomodoroMode, setIsPomodoroMode] = useState(false);
  const [pomodoroConfig, setPomodoroConfig] = useState<PomodoroConfig>({
    workDuration: 25 * 60,  // 25 minutes default
    breakDuration: 5 * 60,  // 5 minutes default
  });
  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>("idle");
  const [countdownTime, setCountdownTime] = useState(0);
  const [completedWorkSessions, setCompletedWorkSessions] = useState(0);
  const [completedBreakSessions, setCompletedBreakSessions] = useState(0);
  const [showPomodoroPrompt, setShowPomodoroPrompt] = useState(false);

  const startTimeRef = useRef<number | null>(null);
  const startedAtRef = useRef<string | null>(null);
  const pausedElapsedRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pomodoroStartTimeRef = useRef<number | null>(null);
  const phaseStartTimeRef = useRef<number | null>(null);
  const workStartTimeRef = useRef<number | null>(null);

  const isPomodoroModeRef = useRef(false);
  const pomodoroPhaseRef = useRef<PomodoroPhase>("idle");
  const pomodoroConfigRef = useRef(pomodoroConfig);
  const completedWorkRef = useRef(0);
  const completedBreakRef = useRef(0);

  useEffect(() => {
    isPomodoroModeRef.current = isPomodoroMode;
  }, [isPomodoroMode]);

  useEffect(() => {
    pomodoroPhaseRef.current = pomodoroPhase;
  }, [pomodoroPhase]);

  useEffect(() => {
    pomodoroConfigRef.current = pomodoroConfig;
  }, [pomodoroConfig]);

  useEffect(() => {
    completedWorkRef.current = completedWorkSessions;
  }, [completedWorkSessions]);

  useEffect(() => {
    completedBreakRef.current = completedBreakSessions;
  }, [completedBreakSessions]);

  const clearFocusInterval = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startInterval = () => {
    clearFocusInterval();
    intervalRef.current = setInterval(() => {
      if (startTimeRef.current) {
        if (isPomodoroModeRef.current) {
          const currentPhase = pomodoroPhaseRef.current;
          if (currentPhase === "work" || currentPhase === "break") {
            const elapsedInPhase = Math.floor(
              (Date.now() - (phaseStartTimeRef.current || Date.now())) / 1000,
            );
            const config = pomodoroConfigRef.current;
            const duration =
              currentPhase === "work"
                ? config.workDuration
                : config.breakDuration;
            const remaining = Math.max(0, duration - elapsedInPhase);
            setCountdownTime(remaining);

            if (remaining === 0) {
              handlePhaseComplete(currentPhase);
            }
          }
        }

        setFocusElapsed(
          pausedElapsedRef.current +
            Math.floor((Date.now() - startTimeRef.current) / 1000),
        );
      }
    }, 1000);
  };

  const handlePhaseComplete = useCallback((phase: PomodoroPhase) => {
    clearFocusInterval();
    
    if (startTimeRef.current) {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      pausedElapsedRef.current += elapsed;
    }
    
    startTimeRef.current = null;

    if (phase === "work") {
      setCompletedWorkSessions((prev) => prev + 1);
      setPomodoroPhase("idle");
      pomodoroPhaseRef.current = "idle";
      setShowPomodoroPrompt(true);
    } else if (phase === "break") {
      setCompletedBreakSessions((prev) => prev + 1);
      setPomodoroPhase("work");
      pomodoroPhaseRef.current = "work";
      phaseStartTimeRef.current = Date.now();
      setCountdownTime(pomodoroConfigRef.current.workDuration);
      startTimeRef.current = Date.now();
      startInterval();
    }
  }, [clearFocusInterval, startInterval]);

  const finishFocus = (reason: FocusExitReason) => {
    if (!startedAtRef.current) {
      clearFocusInterval();
      setIsFullscreen(false);
      setPomodoroPhase("idle");
      setIsPomodoroMode(false);
      return;
    }

      const durationSeconds = Math.max(
        0,
        pausedElapsedRef.current +
          (startTimeRef.current
            ? Math.floor((Date.now() - startTimeRef.current) / 1000)
            : 0),
      );

    const config = pomodoroConfigRef.current;
    const summary: FocusSessionSummary = {
      startedAt: startedAtRef.current || new Date().toISOString(),
      endedAt: new Date().toISOString(),
      durationSeconds,
      targetWorkDuration: config.workDuration,
      targetBreakDuration: config.breakDuration,
      exitReason: reason,
      isPomodoro: isPomodoroModeRef.current,
      completedWorkSessions: completedWorkRef.current,
      completedBreakSessions: completedBreakRef.current,
    };

    setFocusElapsed(durationSeconds);
    setFinalFocusTime(durationSeconds);
    setLastSessionSummary(summary);

    clearFocusInterval(); 
    pausedElapsedRef.current = 0;
    startTimeRef.current = null;
    startedAtRef.current = null;
    pomodoroStartTimeRef.current = null;
    workStartTimeRef.current = null;
    phaseStartTimeRef.current = null;
    setIsFullscreen(false);
    setPomodoroPhase("idle");
    pomodoroPhaseRef.current = "idle";
    setIsPomodoroMode(false);
    isPomodoroModeRef.current = false;
    setShowPomodoroPrompt(false);
    setCompletedWorkSessions(0);
    setCompletedBreakSessions(0);
  };

  const startFocus = () => {
    clearFocusInterval();
    pausedElapsedRef.current = 0;
    setIsFullscreen(true);
    setFocusElapsed(0);
    setFinalFocusTime(null);

    const now = Date.now();
    startTimeRef.current = now;
    startedAtRef.current = new Date(now).toISOString();
    pomodoroStartTimeRef.current = now;
    startInterval();
  };

  const setPomodoroConfigFn = (config: PomodoroConfig) => {
    setPomodoroConfig(config);
    pomodoroConfigRef.current = config;
    setIsPomodoroMode(true);
    isPomodoroModeRef.current = true;
    setPomodoroPhase("work");
    pomodoroPhaseRef.current = "work";
    setCountdownTime(config.workDuration);
    workStartTimeRef.current = Date.now();
    phaseStartTimeRef.current = Date.now();
  };

  const startPomodoro = () => {
    setIsPomodoroMode(true);
    isPomodoroModeRef.current = true;
    setPomodoroPhase("work");
    pomodoroPhaseRef.current = "work";
    setCountdownTime(pomodoroConfig.workDuration);
    workStartTimeRef.current = Date.now();
    phaseStartTimeRef.current = Date.now();
    startFocus();
  };

  const startBreak = () => {
    setPomodoroPhase("break");
    pomodoroPhaseRef.current = "break";
    setCountdownTime(pomodoroConfig.breakDuration);
    phaseStartTimeRef.current = Date.now();
    setShowPomodoroPrompt(false);

    if (!startTimeRef.current) {
      const now = Date.now();
      startTimeRef.current = now;
      startedAtRef.current = new Date(now).toISOString();
    }
    startInterval();
  };

  const continuePomodoro = () => {
    setShowPomodoroPrompt(false);
    startBreak();
  };

  const stopPomodoro = () => {
    finishFocus("manual");
  };

  const pauseFocus = () => {
    if (startTimeRef.current) {
      const pausedElapsed =
        pausedElapsedRef.current +
        Math.floor((Date.now() - startTimeRef.current) / 1000);
      pausedElapsedRef.current = pausedElapsed;
      setFocusElapsed(pausedElapsed);
      setFinalFocusTime(pausedElapsed);
      startTimeRef.current = null;
      clearFocusInterval();
      return;
    }

    setFinalFocusTime(focusElapsed);
  };

  const resumeFocus = () => {
    if (!isFullscreen || startTimeRef.current) {
      return;
    }

    setFinalFocusTime(null);
    startTimeRef.current = Date.now();
    startInterval();
  };

  const stopFocus = () => {
    finishFocus("manual");
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        finishFocus("escape");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen, finishFocus]);

  useEffect(() => {
    return () => clearFocusInterval();
  }, [clearFocusInterval]);

  return {
    isFullscreen,
    focusElapsed,
    finalFocusTime,
    lastSessionSummary,
    pauseFocus,
    resumeFocus,
    startFocus,
    stopFocus,
    isPomodoroMode,
    pomodoroConfig,
    pomodoroPhase,
    countdownTime,
    completedWorkSessions,
    completedBreakSessions,
    showPomodoroPrompt,
    setPomodoroConfig: setPomodoroConfigFn,
    startPomodoro,
    startBreak,
    continuePomodoro,
    stopPomodoro,
  };
}
