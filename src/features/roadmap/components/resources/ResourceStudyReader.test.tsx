import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { open, position, reachedEnd, complete, close, evidence, confirmComplete, getBlobFromUrl, downloadFile, pdfPageCount, getPdfPage } = vi.hoisted(() => ({
  open: vi.fn(), position: vi.fn(), reachedEnd: vi.fn(), complete: vi.fn(), close: vi.fn(), evidence: vi.fn(), confirmComplete: vi.fn(),
  getBlobFromUrl: vi.fn(), downloadFile: vi.fn(), pdfPageCount: { value: 1 }, getPdfPage: vi.fn(),
}));
vi.mock('../../../../service/resource-study.service', () => ({ resourceStudyService: { open, position, reachedEnd, complete, close, evidence, confirmComplete } }));
vi.mock('../../../../service/storage.service', () => ({ storageService: {
  getBlobFromUrl, downloadFile, getAccessUrl: (id: string) => `/storage/file/${id}/access`,
  getDownloadUrl: (id: string) => `/storage/file/${id}/download`,
} }));
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({ promise: Promise.resolve({ numPages: pdfPageCount.value, getPage: getPdfPage.mockImplementation(async () => ({
    getViewport: () => ({ width: 300, height: 400 }), render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
  })) }) }),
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
    pdfPageCount.value = 1;
    getPdfPage.mockImplementation(async () => ({
      getViewport: () => ({ width: 300, height: 400 }), render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
    }));
    open.mockResolvedValue({ result: base });
    evidence.mockResolvedValue({ result: base });
    confirmComplete.mockResolvedValue({ result: { ...base, completedAt: '2026-11-07T00:02:00Z' } });
    position.mockResolvedValue({ result: base });
    reachedEnd.mockResolvedValue({ result: { ...base, reachedEndAt: '2026-11-07T00:01:00Z' } });
    complete.mockResolvedValue({ result: { ...base, completedAt: '2026-11-07T00:02:00Z', completionEvidenceType: 'SELF_CONFIRMED' } });
    close.mockResolvedValue({ result: base });
    getBlobFromUrl.mockResolvedValue({ arrayBuffer: async () => new ArrayBuffer(3) });
    downloadFile.mockResolvedValue(undefined);
    vi.stubGlobal('crypto', { randomUUID: () => '0dc8c52e-4541-48ea-a832-7b06a9287437' });
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({})) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  it('confirms a PDF without scrolling and restores completion from evidence', async () => {
    render(<ResourceStudyReader target={target} resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Lesson' }} onClose={vi.fn()} trackingEnabled={false} />);
    const button = await screen.findByRole('button', { name: 'Complete' });
    expect(button).toHaveProperty('disabled', false);
    fireEvent.click(button);
    await waitFor(() => expect(confirmComplete).toHaveBeenCalledWith({ ...target, allocationId: undefined }));
    expect(await screen.findByRole('button', { name: 'Completed' })).toHaveProperty('disabled', true);
    expect(open).not.toHaveBeenCalled();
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

  it('opens PDF at page one and relies on backend progress without manual completion or end calls', async () => {
    render(<ResourceStudyReader target={target} resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Lesson' }} onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByText('Page 1/1')).toBeTruthy());
    expect(screen.getByText('Learning progress: 0%')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mark as completed' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save position' })).toBeNull();
    expect(complete).not.toHaveBeenCalled();
    expect(reachedEnd).not.toHaveBeenCalled();
  });

  it('shows backend-confirmed completed status for a legacy-completed PDF', async () => {
    const onEvidenceChange = vi.fn();
    open.mockResolvedValue({ result: { ...base, completedAt: '2026-11-07T00:02:00Z', validPdfPages: 1, pdfPages: { '1': { viewedZones: 1023, qualifiedMillis: 5000 } } } });
    render(<ResourceStudyReader target={target} resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Lesson' }} onClose={vi.fn()} onEvidenceChange={onEvidenceChange} />);
    await waitFor(() => expect(screen.getByText('Completed', { selector: 'p[role="status"]' })).toBeTruthy());
    await waitFor(() => expect(onEvidenceChange).toHaveBeenCalledWith(expect.objectContaining({ completedAt: '2026-11-07T00:02:00Z' })));
    expect(complete).not.toHaveBeenCalled();
    expect(reachedEnd).not.toHaveBeenCalled();
  });

  it('shows the ten-region rail and navigates to a skipped page without creating activity', async () => {
    pdfPageCount.value = 3;
    open.mockResolvedValue({ result: { ...base, validPdfPages: 2, pdfPages: {
      '1': { viewedZones: 1023, qualifiedMillis: 5000 },
      '2': { viewedZones: 255, qualifiedMillis: 5000 },
      '3': { viewedZones: 1023, qualifiedMillis: 5000 },
    } } });
    render(<ResourceStudyReader target={target} resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Lesson' }} onClose={vi.fn()} />);
    await screen.findByText('Page 1/3');
    expect(screen.getByLabelText('Page 1 reading regions').children).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'First unread' }));
    await waitFor(() => expect(screen.getByText('Page 2/3')).toBeTruthy());
    expect(screen.getByText(/1 more regions needed/)).toBeTruthy();
    expect(position).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
  });

  it('keeps a long PDF continuous while rendering only a bounded window around the current page', async () => {
    pdfPageCount.value = 132;
    render(<ResourceStudyReader target={target} resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Long lesson' }} onClose={vi.fn()} />);
    const viewport = await screen.findByText('Page 1/132').then((label) => label.parentElement?.previousElementSibling as HTMLElement);
    await waitFor(() => expect(getPdfPage).toHaveBeenCalledTimes(2));
    expect(viewport.querySelectorAll('canvas')).toHaveLength(2);
    expect(viewport.querySelectorAll('[data-pdf-page]')).toHaveLength(132);
    const pageBounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.dataset.pdfPage) {
        const number = Number(this.dataset.pdfPage), top = (number - 5) * 800;
        return { x: 0, y: top, top, bottom: top + 1000, left: 0, right: 900, width: 900, height: 1000, toJSON: () => ({}) } as DOMRect;
      }
      if (this === viewport) return { x: 0, y: 0, top: 0, bottom: 600, left: 0, right: 900, width: 900, height: 600, toJSON: () => ({}) } as DOMRect;
      return { x: 0, y: 0, top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, toJSON: () => ({}) } as DOMRect;
    });
    fireEvent.scroll(viewport);
    await waitFor(() => expect(screen.getByText('Page 4/132')).toBeTruthy());
    await waitFor(() => expect(viewport.querySelectorAll('canvas').length).toBeLessThanOrEqual(5));
    pageBounds.mockRestore();
  });

  it('keeps the page outline bounded for a 2,000-page PDF', async () => {
    pdfPageCount.value = 2_000;
    const observed: Element[] = [];
    let pageObserverCallback: IntersectionObserverCallback | undefined;
    class MockIntersectionObserver {
      constructor(callback: IntersectionObserverCallback) { pageObserverCallback = callback; }
      observe = vi.fn((element: Element) => observed.push(element));
      disconnect = vi.fn();
      unobserve = vi.fn();
      takeRecords = vi.fn(() => []);
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
    render(<ResourceStudyReader target={target} resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Long lesson' }} onClose={vi.fn()} />);
    await screen.findByText('Page 1/2000');
    await waitFor(() => expect(observed).toHaveLength(2_000));
    const outline = screen.getByRole('complementary', { name: 'PDF page outline' });
    expect(outline.querySelectorAll('button[aria-current],button')).toHaveLength(43);
    expect(screen.getByLabelText('Page 1 reading regions').children).toHaveLength(10);
    expect(getPdfPage).toHaveBeenCalledTimes(2);
    pageObserverCallback?.([
      { target: observed[0], isIntersecting: true }, { target: observed[1], isIntersecting: true },
    ] as IntersectionObserverEntry[], {} as IntersectionObserver);
    const visitedPageRows: HTMLElement[] = [];
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.dataset.pdfPage) visitedPageRows.push(this);
      if (this.dataset.pdfPage) return { x: 0, y: 0, top: 0, bottom: 800, left: 0, right: 900, width: 900, height: 800, toJSON: () => ({}) } as DOMRect;
      return { x: 0, y: 0, top: 0, bottom: 600, left: 0, right: 900, width: 900, height: 600, toJSON: () => ({}) } as DOMRect;
    });
    const viewport = document.querySelector('[data-pdf-page="1"]')?.parentElement?.parentElement;
    if (viewport) fireEvent.scroll(viewport);
    expect(visitedPageRows.length).toBeLessThanOrEqual(2);
    rectSpy.mockRestore();
  });

  it('does not enable completion when a self-study PDF session cannot be opened', async () => {
    open.mockRejectedValue(new Error('forbidden'));
    render(<ResourceStudyReader target={target}
      resource={{ resourceId: 'resource', fileId: 'file', kind: 'PDF', title: 'Lesson' }} onClose={vi.fn()} />);

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mark as completed' })).toBeNull();
    expect(complete).not.toHaveBeenCalled();
  });
});
