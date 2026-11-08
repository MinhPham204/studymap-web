import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { Resource } from '../../../../types/Node';
import type { StudyTarget } from '../../../../service/resource-study.service';
import { getResourceHref } from '../nodes/resource-link';
import ResourceStudyReader from './ResourceStudyReader';
import TrackedVideoPlayer from './TrackedVideoPlayer';

type Props = { resource: Resource; target?: StudyTarget; label: string; className?: string };

export default function ResourceStudyLink({ resource, target, label, className }: Props) {
  const [open, setOpen] = useState(false);
  const href = getResourceHref(resource);
  if (!href) return <span className={className}>{label}</span>;
  if (!target || !resource.resourceId) return <a href={href} target="_blank" rel="noreferrer" className={className}>{label}</a>;
  return <>
    <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
    {open && createPortal(<div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/50 p-4" role="presentation">
      {resource.kind?.toUpperCase() === 'VIDEO'
        ? <TrackedVideoPlayer target={target} resource={resource} onClose={() => setOpen(false)} />
        : <ResourceStudyReader target={target} resource={resource} onClose={() => setOpen(false)} />}
    </div>, document.body)}
  </>;
}
