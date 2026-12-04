import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { evidence, open, videoPulse, close, issueMediaCookie, getDirectAccessUrl } = vi.hoisted(() => ({
  evidence: vi.fn(), open: vi.fn(), videoPulse: vi.fn(), close: vi.fn(), issueMediaCookie: vi.fn(),
  getDirectAccessUrl: vi.fn((id: string) => `https://api.test/storage/file/${id}/access`),
}));
vi.mock('../../../../service/resource-study.service', () => ({ resourceStudyService: { evidence, open, videoPulse, close } }));
vi.mock('../../../../service/storage.service', () => ({ storageService: { issueMediaCookie, getDirectAccessUrl } }));

import TrackedVideoPlayer from './TrackedVideoPlayer';

const base = { contentRevision: 'revision', openedAt: null, completedAt: null, reachedEndAt: null,
  lastReadPosition: null, completionEvidenceType: null, activeStudyMillis: 0, lastActiveAt: null,
  readerTracked: false, sessionId: 'session', coveredMillis: 0, maxWatchedMillis: 0,
  durationMillis: 30000, trackingSupported: true, resumePositionMillis: 0,
  pdfPageCount: null, validPdfPages: 0, pdfPages: {} };

async function mountPlayer() {
  render(<TrackedVideoPlayer target={{ roadmapId: 'r', nodeId: 'n', resourceId: 'v' }}
    resource={{ resourceId: 'v', fileId: 'file', kind: 'VIDEO', title: 'Lesson' }} onClose={vi.fn()} />);
  await waitFor(() => expect(document.querySelector('video')).toBeTruthy());
  return document.querySelector('video')!;
}

beforeEach(() => {
  vi.clearAllMocks();
  evidence.mockResolvedValue({ result: base });
  open.mockResolvedValue({ result: { ...base, sessionId: 'session' } });
  videoPulse.mockResolvedValue({ result: { ...base, maxWatchedMillis: 5000, coveredMillis: 5000 } });
  close.mockResolvedValue({ result: base });
  issueMediaCookie.mockResolvedValue(undefined);
});

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it('uses the native Storage URL after receiving a media cookie and does not create a Blob', async () => {
  const player = await mountPlayer();
  expect(issueMediaCookie).toHaveBeenCalledWith('file');
  expect(getDirectAccessUrl).toHaveBeenCalledWith('file');
  expect(player.getAttribute('src')).toBe('https://api.test/storage/file/file/access');
  expect(player.getAttribute('crossorigin')).toBe('use-credentials');
});

it('keeps portrait video inside the viewport-sized dialog without cropping it', async () => {
  const player = await mountPlayer();
  const dialog = screen.getByRole('dialog', { name: 'Watch Lesson' });
  expect(dialog.className).toContain('max-h-[calc(100dvh-2rem)]');
  expect(player.parentElement?.className).toContain('overflow-hidden');
  expect(player.className).toContain('max-h-[calc(100dvh-11rem)]');
  expect(player.className).toContain('object-contain');
});

it('sends a sequential frontier pulse and clamps a seek beyond watched progress', async () => {
  const now = vi.fn().mockReturnValue(0);
  vi.spyOn(Date, 'now').mockImplementation(now);
  videoPulse.mockImplementation(async (_target, _session, pulse) => ({
    result: { ...base, maxWatchedMillis: pulse.endMillis, coveredMillis: pulse.endMillis },
  }));
  const player = await mountPlayer();
  player.currentTime = 0;
  fireEvent.play(player);
  now.mockReturnValue(3000);
  player.currentTime = 3;
  fireEvent.timeUpdate(player);
  fireEvent.pause(player);
  await waitFor(() => expect(videoPulse).toHaveBeenCalledTimes(1));
  expect(videoPulse.mock.calls[0][2]).toMatchObject({ sequence: 1, startMillis: 0, endMillis: 3000 });

  player.currentTime = 20;
  fireEvent.seeking(player);
  fireEvent.seeked(player);
  expect(player.currentTime).toBe(3);
  expect(videoPulse).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/80% is required/)).toBeTruthy();
});

it('heartbeats every ten seconds and retries an unacknowledged pulse with the same ID and sequence', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
  videoPulse.mockRejectedValueOnce(new Error('timeout')).mockResolvedValue({
    result: { ...base, maxWatchedMillis: 5000, coveredMillis: 5000 },
  });
  render(<TrackedVideoPlayer target={{ roadmapId: 'r', nodeId: 'n', resourceId: 'v' }}
    resource={{ resourceId: 'v', fileId: 'file', kind: 'VIDEO', title: 'Lesson' }} onClose={vi.fn()} />);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
  const player = document.querySelector('video')!;
  expect(player).toBeTruthy();
  Object.defineProperty(player, 'paused', { configurable: true, value: false });
  player.currentTime = 0;
  fireEvent.play(player);
  player.currentTime = 5;
  fireEvent.timeUpdate(player);
  await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
  expect(videoPulse).toHaveBeenCalledTimes(2);
  expect(videoPulse.mock.calls[0][3]).toBe(videoPulse.mock.calls[1][3]);
  expect(videoPulse.mock.calls[0][2]).toMatchObject({ sequence: 1, startMillis: 0, endMillis: 5000 });
});

it('pauses after thirty seconds without a tracking acknowledgement', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
  videoPulse.mockRejectedValue(new Error('offline'));
  render(<TrackedVideoPlayer target={{ roadmapId: 'r', nodeId: 'n', resourceId: 'v' }}
    resource={{ resourceId: 'v', fileId: 'file', kind: 'VIDEO', title: 'Lesson' }} onClose={vi.fn()} />);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
  const player = document.querySelector('video')!;
  Object.defineProperty(player, 'paused', { configurable: true, value: false });
  const pause = vi.spyOn(player, 'pause').mockImplementation(() => {});
  fireEvent.play(player);
  player.currentTime = 5;
  fireEvent.timeUpdate(player);
  await act(async () => { await vi.advanceTimersByTimeAsync(40_000); });
  expect(videoPulse).toHaveBeenCalled();
  expect(pause).toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toContain('reconnect');
});

it('resumes from the backend frontier', async () => {
  const resumed = { ...base, maxWatchedMillis: 7000, resumePositionMillis: 7000 };
  evidence.mockResolvedValue({ result: resumed });
  open.mockResolvedValue({ result: { ...resumed, sessionId: 'session' } });
  const player = await mountPlayer();
  Object.defineProperty(player, 'duration', { configurable: true, value: 30 });
  fireEvent.loadedMetadata(player);
  expect(player.currentTime).toBe(7);
});

it('explains unsupported video tracking without showing a fabricated percentage', async () => {
  evidence.mockResolvedValue({ result: { ...base, trackingSupported: false, durationMillis: 0 } });
  render(<TrackedVideoPlayer target={{ roadmapId: 'r', nodeId: 'n', resourceId: 'external' }}
    resource={{ resourceId: 'external', url: 'https://video.example/watch', kind: 'VIDEO', title: 'External lesson' }}
    onClose={vi.fn()} />);
  expect((await screen.findByRole('alert')).textContent).toContain('cannot be tracked');
  expect(open).not.toHaveBeenCalled();
  expect(document.querySelector('video')).toBeNull();
});

it('flushes the visible segment and pauses when the tab becomes hidden', async () => {
  const now = vi.fn().mockReturnValue(0);
  vi.spyOn(Date, 'now').mockImplementation(now);
  const player = await mountPlayer();
  player.currentTime = 0;
  fireEvent.play(player);
  now.mockReturnValue(5000);
  player.currentTime = 5;
  fireEvent.timeUpdate(player);
  const pause = vi.spyOn(player, 'pause').mockImplementation(() => {});
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  fireEvent(document, new Event('visibilitychange'));
  await waitFor(() => expect(videoPulse).toHaveBeenCalledTimes(1));
  expect(videoPulse.mock.calls[0][2]).toMatchObject({ startMillis: 0, endMillis: 5000, visible: true });
  expect(pause).toHaveBeenCalledTimes(1);
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});

it('does not pause when the window blurs while the document remains visible', async () => {
  const player = await mountPlayer();
  const pause = vi.spyOn(player, 'pause').mockImplementation(() => {});
  fireEvent(window, new Event('blur'));
  expect(pause).not.toHaveBeenCalled();
});
