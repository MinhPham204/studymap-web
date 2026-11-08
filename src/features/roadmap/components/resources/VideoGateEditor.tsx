import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { storageService } from '../../../../service/storage.service';
import { videoQuizGateService } from '../../../../service/video-quiz-gate.service';
import type { Resource } from '../../../../types/Node';
import type { RoadmapActivityAttachment } from '../../../../types/dto/roadmap.dto';

type Candidate = { nodeId: string; resource: Resource };
type Props = { roadmapId: string; classId?: string; allocationId?: string;
  attachment: RoadmapActivityAttachment; candidates: Candidate[] };

export default function VideoGateEditor({ roadmapId, classId, allocationId, attachment, candidates }: Props) {
  const [selected, setSelected] = useState<string[]>(attachment.requiredVideoResourceIds ?? []);
  const [support, setSupport] = useState<Record<string, string | null>>({});
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all(candidates.map(async ({ resource }) => {
      if (!resource.resourceId) return null;
      if (!resource.fileId) return [resource.resourceId, 'Nguồn ngoài không đo được thời lượng'] as const;
      try {
        const result = await storageService.getFileInfo(encodeURIComponent(resource.fileId));
        const file = result.result;
        return [resource.resourceId, file?.contentType === 'video/mp4' && (file.videoDurationMillis ?? 0) > 0
          ? null : 'File chưa có duration MP4 hợp lệ'] as const;
      } catch { return [resource.resourceId, 'Không kiểm tra được metadata file'] as const; }
    })).then((values) => {
      if (active) setSupport(Object.fromEntries(values.filter((value) => value !== null) as Array<readonly [string, string | null]>));
    });
    return () => { active = false; };
  }, [candidates]);

  const save = async () => {
    setSaving(true);
    try {
      if (attachment.id && classId && allocationId)
        await videoQuizGateService.configurePlacement(classId, allocationId, attachment.id, selected);
      else await videoQuizGateService.configurePublished(roadmapId, attachment.logicalActivityId, selected);
      toast.success('Đã lưu điều kiện xem video cho Quiz.');
      setExpanded(false);
    } catch { toast.error('Không lưu được điều kiện video. Kiểm tra video và quyền cấu hình.'); }
    finally { setSaving(false); }
  };

  return <div className="mt-3 text-sm">
    <button type="button" onClick={() => setExpanded(!expanded)} className="font-semibold text-primary-700 underline">Điều kiện xem video{selected.length ? ` · ${selected.length} video` : ' · Tắt'}</button>
    {expanded && <div className="mt-2 space-y-2 rounded-lg border p-3">
      <p>Chọn rõ từng video cần xem ít nhất 2/3 trước khi bắt đầu Quiz.</p>
      {candidates.length === 0 && <p>Chưa có video phù hợp trong phạm vi Quiz.</p>}
      {candidates.map(({ nodeId, resource }) => {
        const id = resource.resourceId;
        if (!id) return null;
        const reason = support[id];
        return <label key={`${nodeId}:${id}`} className="flex items-start gap-2"><input type="checkbox" checked={selected.includes(id)} disabled={reason !== null && reason !== undefined}
          onChange={(event) => setSelected((previous) => event.target.checked ? [...previous, id] : previous.filter((value) => value !== id))} />
          <span>{resource.title}{reason && <span className="block text-xs text-amber-700">{reason}</span>}</span></label>;
      })}
      <button type="button" disabled={saving || selected.some((id) => Boolean(support[id]))} onClick={() => void save()} className="rounded-lg bg-primary-700 px-3 py-2 text-white disabled:opacity-50">{saving ? 'Đang lưu…' : 'Lưu điều kiện'}</button>
    </div>}
  </div>;
}
