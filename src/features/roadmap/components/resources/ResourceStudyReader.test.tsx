import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { open, position, reachedEnd, complete, close, getBlobFromUrl, downloadFile } = vi.hoisted(() => ({
  open: vi.fn(), position: vi.fn(), reachedEnd: vi.fn(), complete: vi.fn(), close: vi.fn(),
  getBlobFromUrl: vi.fn(), downloadFile: vi.fn(),
}));
vi.mock('../../../../service/resource-study.service', () => ({ resourceStudyService: { open, position, reachedEnd, complete, close } }));
vi.mock('../../../../service/storage.service', () => ({ storageService: {
  getBlobFromUrl, downloadFile, getAccessUrl: (id: string) => `/storage/file/${id}/access`,
  getDownloadUrl: (id: string) => `/storage/file/${id}/download`,
} }));
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => ({
    getViewport: () => ({ width: 300, height: 400 }), render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
  }) }) }),
}));

import ResourceStudyReader from './ResourceStudyReader';

const target = { roadmapId: 'roadmap', nodeId: 'node', resourceId: 'resource' };
const base = { contentRevision: 'revision', openedAt: '2026-11-07T00:00:00Z', completedAt: null,
  reachedEndAt: null, lastReadPosition: null, completionEvidenceType: null, activeStudyMillis: 0,
  lastActiveAt: null, readerTracked: true, sessionId: 'session', coveredMillis: 0, durationMillis: 0,
  trackingSupported: false, resumePositionMillis: 0 };

describe('ResourceStudyReader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    open.mockResolvedValue({ result: base });
    position.mockResolvedValue({ result: base });
    reachedEnd.mockResolvedValue({ result: { ...base, reachedEndAt: '2026-11-07T00:01:00Z' } });
    complete.mockResolvedValue({ result: { ...base, completedAt: '2026-11-07T00:02:00Z', completionEvidenceType: 'SELF_CONFIRMED' } });
    close.mockResolvedValue({ result: base });
    getBlobFromUrl.mockResolvedValue({ arrayBuffer: async () => new ArrayBuffer(3) });
    downloadFile.mockResolvedValue(undefined);
    vi.stubGlobal('crypto', { randomUUID: () => '0dc8c52e-4541-48ea-a832-7b06a9287437' });
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({})) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  it('only opens a DOCX study session when the learner downloads it, then labels self confirmation', async () => {
    render(<ResourceStudyReader target={target} resource={{ resourceId: 'resource', fileId: 'file', kind: 'DOCX', title: 'Worksheet' }} onClose={vi.fn()} />);
    expect(open).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Đánh dấu hoàn thành' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Tải tài liệu' }));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    expect(open).toHaveBeenCalledWith({ ...target, allocationId: undefined });
    await waitFor(() => expect(downloadFile).toHaveBeenCalledWith('file', 'Worksheet'));
    fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu hoàn thành' }));
    await waitFor(() => expect(screen.getByText(/Tự xác nhận/)).toBeTruthy());
  });

  it('does not complete a short PDF until end is recorded and learner presses the button', async () => {
    complete.mockResolvedValue({ result: { ...base, completedAt: '2026-11-07T00:02:00Z', completionEvidenceType: 'READER_VERIFIED' } });
    render(<ResourceStudyReader target={target} resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Lesson' }} onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByText('Trang 1/1')).toBeTruthy());
    const mark = screen.getByRole('button', { name: 'Đánh dấu hoàn thành' });
    expect(mark).toHaveProperty('disabled', true);
    expect(complete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Lưu vị trí' }));
    await waitFor(() => expect(reachedEnd).toHaveBeenCalledTimes(1));
    expect(complete).not.toHaveBeenCalled();
    await waitFor(() => expect(mark).toHaveProperty('disabled', false));
    fireEvent.click(mark);
    await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
  });

  it('restores the last PDF reading offset in a new study session', async () => {
    open.mockResolvedValue({ result: { ...base, lastReadPosition: '1:1:0.5' } });
    const scrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
    const clientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true,
      get() { return this.className?.toString().includes('overflow-y-auto') ? 1000 : 0; } });
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true,
      get() { return this.className?.toString().includes('overflow-y-auto') ? 500 : 0; } });
    render(<ResourceStudyReader target={{ ...target, allocationId: 'allocation-a' }}
      resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Lesson' }} onClose={vi.fn()} />);
    await screen.findByText('Trang 1/1');
    const viewport = document.querySelector('[role="dialog"] .overflow-y-auto') as HTMLDivElement;
    await waitFor(() => expect(open).toHaveBeenCalledWith({ ...target, allocationId: 'allocation-a' }));
    await waitFor(() => expect(viewport.scrollTop).toBe(250));

    fireEvent.click(screen.getByRole('button', { name: 'Lưu vị trí' }));
    await waitFor(() => expect(position).toHaveBeenCalledWith(expect.anything(), 'session', expect.objectContaining({
      page: 1, totalPages: 1, offset: 0.5,
    })));
    if (scrollHeight) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', scrollHeight);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
    if (clientHeight) Object.defineProperty(HTMLElement.prototype, 'clientHeight', clientHeight);
    else Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
  });

  it('does not enable completion when a self-study PDF session cannot be opened', async () => {
    open.mockRejectedValue(new Error('forbidden'));
    render(<ResourceStudyReader target={target}
      resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Lesson' }} onClose={vi.fn()} />);

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Đánh dấu hoàn thành' })).toHaveProperty('disabled', true);
    expect(complete).not.toHaveBeenCalled();
  });
});
