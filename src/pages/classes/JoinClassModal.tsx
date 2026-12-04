import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import ClassModalTransition from "../../features/classes/ClassModalTransition";
import { X } from "lucide-react";
import JoinClassPage from "./JoinClassPage";

export default function JoinClassModal({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return <Dialog open fullWidth maxWidth="sm" onClose={() => { if (!busy) onClose(); }}
    aria-labelledby="join-class-title" aria-describedby="join-class-description"
    slots={{ transition: ClassModalTransition }}
    slotProps={{ paper: { sx: { position: "relative", borderRadius: 4, margin: 2,
      width: "calc(100% - 32px)", backgroundColor: "var(--surface)", color: "var(--foreground)",
      border: "1px solid var(--border)", padding: { xs: 3, sm: 4 } } } }}>
    <button type="button" aria-label="Close join class" disabled={busy} onClick={onClose}
      className="absolute top-4 right-4 rounded-lg p-2 text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50">
      <X size={20} aria-hidden="true" />
    </button>
    <JoinClassPage embedded onBusyChange={setBusy} />
  </Dialog>;
}
