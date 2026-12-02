import { memberTone } from "./class-people-style";
import { useState } from "react";
export default function ClassMemberAvatar({ name, src, small = false }: { name: string; src?: string | null; small?: boolean }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? Array.from(words[0])[0] + Array.from(words[words.length - 1])[0] : Array.from(words[0] || "?").slice(0, 2).join("")).toLocaleUpperCase();
  if (src && src !== failedSrc) return <img src={src} alt="" aria-hidden="true" width={small ? 20 : 40} height={small ? 20 : 40}
    loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)}
    className={`shrink-0 rounded-full object-cover ${small ? "size-5" : "size-10"}`}/>;
  return <span aria-hidden="true" className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${small ? "size-5 text-[10px]" : "size-10 text-sm"} ${memberTone(name)}`}>{initials}</span>;
}
