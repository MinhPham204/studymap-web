import { useState } from "react";
import { createPortal } from "react-dom";
import { reportErrorMessage } from "../community-ui";
import type { CommunityReportPayload, CommunityReportReason } from "../../../types/dto/community";

const REASONS: [CommunityReportReason, string][] = [
    ["SPAM", "Spam"], ["HARASSMENT", "Harassment"], ["INAPPROPRIATE", "Inappropriate content"],
    ["ACADEMIC_DISHONESTY", "Academic dishonesty"], ["MISINFORMATION", "Misinformation"], ["OTHER", "Other"],
];
export default function ReportDialog({ target, onSubmit, onClose }: {
    target: "post" | "reply";
    onSubmit: (payload: CommunityReportPayload) => Promise<void>;
    onClose: () => void;
}) {
    const [reason, setReason] = useState<CommunityReportReason | "">("");
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [done, setDone] = useState(false);
    const noteRequired = reason === "OTHER";
    const valid = !!reason && (!noteRequired || !!note.trim());
    const submit = async () => {
        if (!valid || busy) return;
        setBusy(true); setError("");
        try {
            await onSubmit({ reason: reason as CommunityReportReason, ...(note.trim() ? { note: note.trim() } : {}) });
            setDone(true);
        } catch (e) { setError(reportErrorMessage(e)); } finally { setBusy(false); }
    };
    return createPortal(<div className="community-modal-overlay"><div role="dialog" aria-modal="true" aria-labelledby="community-report-heading" className="community-report-dialog community-discussions">
        <h2 id="community-report-heading">Report this {target}</h2>
        {done ? <><p role="status">Thanks. Your report was sent to the moderators.</p><div className="community-form-actions"><button type="button" onClick={onClose}>Close</button></div></> :
            <form onSubmit={e => { e.preventDefault(); void submit(); }}>
                <fieldset disabled={busy}><legend>Reason</legend>
                    {REASONS.map(([value, label]) => <label key={value}><input type="radio" name="community-report-reason" value={value} checked={reason === value} onChange={() => setReason(value)} /> {label}</label>)}
                </fieldset>
                <label>Note{noteRequired ? " (required)" : " (optional)"}<textarea maxLength={500} value={note} disabled={busy} onChange={e => setNote(e.target.value)} /></label>
                {error && <p role="alert">{error}</p>}
                <div className="community-form-actions"><button type="button" disabled={busy} onClick={onClose}>Cancel</button><button className="community-primary" disabled={!valid || busy}>{busy ? "Sending..." : "Send report"}</button></div>
            </form>}
    </div></div>, document.body);
}
