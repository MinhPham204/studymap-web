import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Resource } from '../../../../types/Node';
import type { StudyEvidence, StudyTarget } from '../../../../service/resource-study.service';
import { getResourceHref } from '../nodes/resource-link';
import ResourceStudyReader from './ResourceStudyReader';
import TrackedVideoPlayer from './TrackedVideoPlayer';
import { READING_TRACKING_ENABLED, VIDEO_TRACKING_ENABLED } from './temporary-reading-mode';

type Props = { resource: Resource; target?: StudyTarget; label: string; className?: string; onEvidenceChange?: (evidence: StudyEvidence) => void };

export default function ResourceStudyLink({ resource, target, label, className, onEvidenceChange }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);
  const href = getResourceHref(resource);
  const kind = resource.kind?.toUpperCase();
  const manualPdf = !READING_TRACKING_ENABLED && kind === 'PDF' && Boolean(resource.fileId);
  const trackedVideo = kind === 'VIDEO' && VIDEO_TRACKING_ENABLED;
  if (!href) return <span className={className}>{label}</span>;
  if (!READING_TRACKING_ENABLED && !manualPdf && !trackedVideo)
    return <a href={href} target="_blank" rel="noreferrer" className={className}>{label}</a>;
  if (!target || !resource.resourceId) return <a href={href} target="_blank" rel="noreferrer" className={className}>{label}</a>;
  return <>
    <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
    {open && createPortal(<div data-resource-study-viewer="true" className="fixed inset-0 z-[999] flex items-center justify-center bg-black/50 p-4" role="presentation">
      {trackedVideo
        ? <TrackedVideoPlayer target={target} resource={resource} onClose={() => setOpen(false)} onEvidenceChange={onEvidenceChange} />
        : <ResourceStudyReader target={target} resource={resource} onClose={() => setOpen(false)} onEvidenceChange={onEvidenceChange} trackingEnabled={READING_TRACKING_ENABLED} />}
    </div>, document.body)}
  </>;
}
