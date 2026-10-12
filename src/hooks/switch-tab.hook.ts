import { useEffect, useRef } from "react";

type OnReturnCallback = () => void;

export function useSwitchTabDetect(onReturn: OnReturnCallback): void {
  const hiddenAtRef = useRef<number | null>(null);

  useEffect(() => {
    const handleVisibilityChange = (): void => {
      if (document.visibilityState === "hidden") {
        // Record the time when user leaves the tab
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === "visible") {
        // User returned to the tab
        if (hiddenAtRef.current) {
          const elapsed = Date.now() - hiddenAtRef.current;

          if (elapsed >= 5000) {
            onReturn();
          }

          hiddenAtRef.current = null;
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [onReturn]);
}
