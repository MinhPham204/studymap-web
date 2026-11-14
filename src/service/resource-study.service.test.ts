import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('./axios-instance', () => ({ default: { get, post } }));

import { resourceStudyService } from './resource-study.service';

describe('resourceStudyService routing', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); get.mockResolvedValue({ result: null }); post.mockResolvedValue({ result: null }); });

  it('keeps allocation scope and resource identity on evidence and session APIs', async () => {
    const target = { roadmapId: 'roadmap', nodeId: 'node', resourceId: 'video', allocationId: 'class A' };
    await resourceStudyService.evidence(target);
    await resourceStudyService.videoPulse(target, 'session', {
      sequence: 1, startMillis: 0, endMillis: 5000, playing: true, visible: true, focused: true, seeking: false,
    });
    expect(get).toHaveBeenCalledWith('/roadmap/api/roadmaps/roadmap/nodes/node/resources/video/study/evidence?allocationId=class%20A');
    expect(post).toHaveBeenCalledWith('/roadmap/api/roadmaps/roadmap/nodes/node/resources/video/study/sessions/session/video-pulse?allocationId=class%20A', expect.objectContaining({ startMillis: 0, endMillis: 5000 }));
  });

  it('uses a separate self-study URL without allocationId', async () => {
    await resourceStudyService.evidence({ roadmapId: 'r', nodeId: 'n', resourceId: 'pdf' });
    expect(get).toHaveBeenCalledWith('/roadmap/api/roadmaps/r/nodes/n/resources/pdf/study/evidence');
  });

  it('requests allocation scoped node activity for a teacher consumer', async () => {
    await resourceStudyService.allocationNodeActivity('class A', 'allocation/1', 'node 1');
    expect(get).toHaveBeenCalledWith('/roadmap/api/classes/class%20A/allocations/allocation%2F1/study-activity?nodeId=node%201');
  });
});
