import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { evidence, open, videoPulse, close, getBlobFromUrl } = vi.hoisted(() => ({
  evidence: vi.fn(), open: vi.fn(), videoPulse: vi.fn(), close: vi.fn(), getBlobFromUrl: vi.fn(),
}));
vi.mock('../../../../service/resource-study.service', () => ({ resourceStudyService: { evidence, open, videoPulse, close } }));
vi.mock('../../../../service/storage.service', () => ({ storageService: {
  getBlobFromUrl, getAccessUrl: (id: string) => `/storage/file/${id}/access`,
} }));

import TrackedVideoPlayer from './TrackedVideoPlayer';

const base = { contentRevision: 'revision', openedAt: null, completedAt: null, reachedEndAt: null,
  lastReadPosition: null, completionEvidenceType: null, activeStudyMillis: 0, lastActiveAt: null,
  readerTracked: false, sessionId: 'session', coveredMillis: 0, durationMillis: 30000,
  trackingSupported: true, resumePositionMillis: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  evidence.mockResolvedValue({ result: base });
  open.mockResolvedValue({ result: base });
  videoPulse.mockResolvedValue({ result: { ...base, coveredMillis: 5000 } });
  close.mockResolvedValue({ result: base });
  getBlobFromUrl.mockResolvedValue(new Blob(['video']));
  URL.createObjectURL = vi.fn(() => 'blob:test-video');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it('sends only actually played segments across a seek', async () => {
  render(<TrackedVideoPlayer target={{ roadmapId: 'r', nodeId: 'n', resourceId: 'v' }}
    resource={{ resourceId: 'v', fileId: 'file', kind: 'VIDEO', title: 'Lesson' }} onClose={vi.fn()} />);
  await waitFor(() => expect(document.querySelector('video')).toBeTruthy());
  const player = document.querySelector('video')!;
  player.currentTime = 0;
  fireEvent.play(player);
  player.currentTime = 5;
  fireEvent.timeUpdate(player);
  fireEvent.pause(player);
  await waitFor(() => expect(videoPulse).toHaveBeenCalledTimes(1));
  player.currentTime = 20;
  fireEvent.seeking(player);
  fireEvent.seeked(player);
  fireEvent.play(player);
  player.currentTime = 25;
  fireEvent.timeUpdate(player);
  fireEvent.pause(player);
  await waitFor(() => expect(videoPulse).toHaveBeenCalledTimes(2));
  expect(videoPulse.mock.calls.map((call) => [call[2].startMillis, call[2].endMillis]))
    .toEqual([[0, 5000], [20000, 25000]]);
  expect(screen.getByText(/Đã xem hợp lệ/)).toBeTruthy();
});

it('flushes a visible playback segment after a five second heartbeat and retries with the same event ID', async () => {
  videoPulse.mockRejectedValueOnce(new Error('timeout')).mockResolvedValue({ result: { ...base, coveredMillis: 5000 } });
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  render(<TrackedVideoPlayer target={{ roadmapId: 'r', nodeId: 'n', resourceId: 'v' }}
    resource={{ resourceId: 'v', fileId: 'file', kind: 'VIDEO', title: 'Lesson' }} onClose={vi.fn()} />);
  await waitFor(() => expect(document.querySelector('video')).toBeTruthy());
  const player = document.querySelector('video')!;
  Object.defineProperty(player, 'paused', { configurable: true, value: false });
  player.currentTime = 0; fireEvent.play(player);
  player.currentTime = 5; fireEvent.timeUpdate(player);
  await act(async () => { vi.advanceTimersByTime(5000); });
  await waitFor(() => expect(videoPulse).toHaveBeenCalledTimes(2));
  expect(videoPulse.mock.calls[0][3]).toBe(videoPulse.mock.calls[1][3]);
  expect(videoPulse.mock.calls[0][2]).toMatchObject({ sequence: 1, startMillis: 0, endMillis: 5000 });
});

it('restores the last persisted video position on reload', async () => {
  const resumed = { ...base, resumePositionMillis: 7000 };
  evidence.mockResolvedValue({ result: resumed });
  open.mockResolvedValue({ result: resumed });
  render(<TrackedVideoPlayer target={{ roadmapId: 'r', nodeId: 'n', resourceId: 'v' }}
    resource={{ resourceId: 'v', fileId: 'file', kind: 'VIDEO', title: 'Lesson' }} onClose={vi.fn()} />);
  await waitFor(() => expect(document.querySelector('video')).toBeTruthy());
  const player = document.querySelector('video')!;
  Object.defineProperty(player, 'duration', { configurable: true, value: 30 });
  fireEvent.loadedMetadata(player);
  expect(player.currentTime).toBe(7);
});

it('explains unsupported video tracking without showing a fabricated percentage', async () => {
  evidence.mockResolvedValue({ result: { ...base, trackingSupported: false, durationMillis: 0 } });
  render(<TrackedVideoPlayer target={{ roadmapId: 'r', nodeId: 'n', resourceId: 'external' }}
    resource={{ resourceId: 'external', url: 'https://video.example/watch', kind: 'VIDEO', title: 'External lesson' }}
    onClose={vi.fn()} />);

  expect((await screen.findByRole('alert')).textContent).toContain('không hỗ trợ ghi nhận thời lượng');
  expect(screen.getByRole('link', { name: 'Mở video ngoài' }).getAttribute('href')).toBe('https://video.example/watch');
  expect(screen.queryByText(/Đã xem hợp lệ/)).toBeNull();
  expect(open).not.toHaveBeenCalled();
  expect(document.querySelector('video')).toBeNull();
});

it('flushes the last visible segment and pauses playback when the tab becomes hidden', async () => {
  render(<TrackedVideoPlayer target={{ roadmapId: 'r', nodeId: 'n', resourceId: 'v' }}
    resource={{ resourceId: 'v', fileId: 'file', kind: 'VIDEO', title: 'Lesson' }} onClose={vi.fn()} />);
  await waitFor(() => expect(document.querySelector('video')).toBeTruthy());
  const player = document.querySelector('video')!;
  player.currentTime = 0;
  fireEvent.play(player);
  player.currentTime = 5000 / 1000;
  fireEvent.timeUpdate(player);
  const pause = vi.spyOn(player, 'pause').mockImplementation(() => {});
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  fireEvent(document, new Event('visibilitychange'));

  await waitFor(() => expect(videoPulse).toHaveBeenCalledTimes(1));
  expect(videoPulse.mock.calls[0][2]).toMatchObject({ startMillis: 0, endMillis: 5000, playing: true });
  expect(pause).toHaveBeenCalledTimes(1);
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});
