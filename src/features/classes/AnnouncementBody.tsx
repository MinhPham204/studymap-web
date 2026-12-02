import type { ReactNode } from "react";

function safeLink(value: string): boolean {
  try {
    const url = new URL(value);
    return /^https?:\/\//.test(value) && !/\s/.test(value) && !Array.from(value).some(c => c.charCodeAt(0) <= 32 || c.charCodeAt(0) === 127) && !url.username && !url.password;
  } catch { return false; }
}

// Small supported grammar, rendered only as React nodes. Raw HTML is always text.
function inline(text: string, depth = 0): ReactNode {
  if (depth > 4) return text;
  const pattern = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\([^\s)]+\))/g;
  const nodes: ReactNode[] = [];
  let start = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    nodes.push(text.slice(start, index));
    const token = match[0];
    if (token.startsWith("`")) nodes.push(<code key={index} className="rounded bg-primary-50 px-1.5 text-primary-800 dark:bg-primary-950 dark:text-primary-100">{token.slice(1, -1)}</code>);
    else if (token.startsWith("**")) nodes.push(<strong key={index}>{inline(token.slice(2, -2), depth + 1)}</strong>);
    else if (token.startsWith("*")) nodes.push(<em key={index}>{inline(token.slice(1, -1), depth + 1)}</em>);
    else {
      const split = token.indexOf("]("); const label = token.slice(1, split); const url = token.slice(split + 2, -1);
      nodes.push(safeLink(url) ? <a key={index} href={url} target="_blank" rel="noopener noreferrer" className="text-[var(--foreground-muted)] underline">{label}</a> : token);
    }
    start = index + token.length;
  }
  nodes.push(text.slice(start));
  return nodes;
}

export default function AnnouncementBody({ body, format }: { body: string; format?: string }) {
  if (format !== "MARKDOWN") return <p className="whitespace-pre-wrap break-words leading-7">{body}</p>;
  const blocks: ReactNode[] = []; let bullets: ReactNode[] = [];
  const flush = () => { if (bullets.length) { blocks.push(<ul key={`list-${blocks.length}`} className="list-disc space-y-1 pl-6">{bullets}</ul>); bullets = []; } };
  body.split("\n").forEach((line, i) => {
    if (/^- /.test(line)) bullets.push(<li key={i}>{inline(line.slice(2))}</li>);
    else { flush(); blocks.push(<p key={`p-${i}`} className="min-h-4">{inline(line)}</p>); }
  });
  flush();
  return <div className="space-y-2 break-words leading-7">{blocks}</div>;
}
