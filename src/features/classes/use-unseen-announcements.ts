import { useEffect, useRef, useState } from "react";
import { classroomService } from "./class.service";

export function useUnseenAnnouncements(key: string | null, classId: string, viewing: boolean) {
  const [badge, setBadge] = useState({ key: "", count: 0 });
  const seenByClass = useRef(new Map<string, number>());

  useEffect(() => {
    if (!key) return;
    let active = true;
    let loading = false;

    async function refresh(storageKey: string) {
      if (loading || document.visibilityState === "hidden") return;
      loading = true;
      try {
        const items = await classroomService.announcements(classId);
        if (!active) return;
        let seen = seenByClass.current.get(storageKey) ?? 0;
        try {
          seen = Math.max(seen, Number(window.localStorage.getItem(storageKey)) || 0);
        } catch {
          // Keep the current session working when browser storage is unavailable.
        }
        let latest = seen;
        let count = 0;
        for (const item of items) {
          const createdAt = Date.parse(item.createdAt);
          if (createdAt > seen) count++;
          if (createdAt > latest) latest = createdAt;
        }
        if (viewing && latest > seen) {
          seenByClass.current.set(storageKey, latest);
          try {
            window.localStorage.setItem(storageKey, String(latest));
          } catch {
            // The in-memory value still applies for this session.
          }
        }
        setBadge({ key: storageKey, count: viewing ? 0 : count });
      } catch {
        // Keep the last successful count when the request fails.
      } finally {
        loading = false;
      }
    }

    const update = () => void refresh(key);
    update();
    if (viewing) return () => { active = false; };

    const timer = window.setInterval(update, 30_000);
    window.addEventListener("focus", update);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [key, classId, viewing]);

  return !viewing && badge.key === key ? badge.count : 0;
}
