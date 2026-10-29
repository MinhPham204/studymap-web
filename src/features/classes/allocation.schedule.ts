import type { Schedule } from "./allocation.service";

export function scheduleFromForm(form: HTMLFormElement): Schedule {
  const data = new FormData(form);
  const startsAt = new Date(String(data.get("startsAt"))).toISOString();
  const deadline = data.get("deadline") ? new Date(String(data.get("deadline"))).toISOString() : null;
  const nodeDeadlines: Record<string, string> = {};
  for (const [key, value] of data.entries()) if (key.startsWith("node:") && value)
    nodeDeadlines[key.slice(5)] = new Date(String(value)).toISOString();
  return { startsAt, deadline, nodeDeadlines };
}
