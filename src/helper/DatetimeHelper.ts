export function formatDate(dateString: string): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const options: any = {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  };
  return new Date(dateString).toLocaleDateString("en-US", options);
}
