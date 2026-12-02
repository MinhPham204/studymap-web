import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { evidence, open, position, close, mapReadingManifest, visibleFractions } = vi.hoisted(() => ({
  evidence: vi.fn(), open: vi.fn(), position: vi.fn(), close: vi.fn(),
  mapReadingManifest: vi.fn(), visibleFractions: vi.fn(),
}));
vi.mock('../../../../../service/resource-study.service', () => ({ resourceStudyService: {
  evidence, open, position, close,
} }));
vi.mock('./node-content-reading', () => ({
  mapReadingManifest, visibleFractions,
  textFingerprint: vi.fn((value: string) => Promise.resolve(
    value.startsWith('__node_content__\nCONTENT\n') ? 'backend-revision' : 'sanitized-hash',
  )),
}));
import NodeContentStudy from './NodeContentStudy';

beforeEach(() => { vi.clearAllMocks(); });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
});

it('measures only intersecting reading units for a 1,155-segment manifest', async () => {
  const count = 1_155;
  const contentManifest = Array.from({ length: count }, (_, blockIndex) => ({
    blockIndex, type: 'paragraph', textFingerprint: `fingerprint-${blockIndex}`, requiredMillis: 3_000,
  }));
  const contentBlockMillis: Record<string, number> = {};
  evidence.mockResolvedValue({ result: {
    contentRevision: 'backend-revision', completedAt: null, contentManifest,
    contentBlockMillis, contentTotalWeightMillis: count * 3_000, readerTracked: true,
  } });
  open.mockResolvedValue({ result: { sessionId: 'mock-session', completedAt: null } });
  position.mockResolvedValue({ result: {} });
  close.mockResolvedValue({ result: {} });
  visibleFractions.mockReturnValue([1]);

  let observerCallback: IntersectionObserverCallback | undefined;
  const observedTargets: Element[] = [];
  class MockIntersectionObserver {
    observe = vi.fn((target: Element) => { observedTargets.push(target); });
    disconnect = vi.fn();
    constructor(callback: IntersectionObserverCallback) {
      observerCallback = callback;
    }
    unobserve = vi.fn();
    takeRecords = vi.fn(() => []);
  }
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  let now = 10_000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 500 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 300 });

  const scheduledIntervals: Array<{ callback: TimerHandler; delay: number }> = [];
  const realSetInterval = window.setInterval.bind(window);
  vi.spyOn(window, 'setInterval').mockImplementation(((callback: TimerHandler, delay?: number) => {
    scheduledIntervals.push({ callback, delay: Number(delay ?? 0) });
    return realSetInterval(callback, delay);
  }) as typeof window.setInterval);

  mapReadingManifest.mockImplementation(async (_root: HTMLElement, manifest: typeof contentManifest) =>
    manifest.map((block) => {
      const observe = document.createElement('p');
      return { block, observe, getRects: () => [], ready: () => true };
    }));

  const html = Array.from({ length: count }, (_, index) => `<p>Block ${index}</p>`).join('');
  const { container } = render(<NodeContentStudy roadmapId="roadmap" nodeId="node"
    sourceHtml={html} learningScope="SELF:roadmap" sanitizedHtml={html} />);

  await waitFor(() => expect(observedTargets).toHaveLength(count));
  expect(mapReadingManifest).toHaveBeenCalledTimes(1);
  expect(container.querySelectorAll('p')).toHaveLength(count);
  fireEvent.click(screen.getByRole('button', { name: 'Show reading outline' }));
  const outline = screen.getByRole('navigation', { name: 'Reading outline' });
  expect(outline.querySelectorAll('section')).toHaveLength(20);
  fireEvent.click(screen.getByRole('button', { name: 'Section 1' }));
  expect([...outline.querySelectorAll('button')].filter((button) => /^paragraph\b/i.test(button.textContent ?? ''))).toHaveLength(20);
  fireEvent.click(screen.getByRole('button', { name: 'Section 2' }));
  expect(screen.getByRole('button', { name: /paragraph 21/ })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'First unread' }));
  expect(position).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();

  const target = observedTargets[0];
  observerCallback!([{ target, isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  now += 250;
  const sampler = scheduledIntervals.find((interval) => interval.delay === 250)?.callback;
  expect(sampler).toBeTypeOf('function');
  (sampler as () => void)();
  expect(visibleFractions).toHaveBeenCalledTimes(1);
  expect(open).not.toHaveBeenCalled();

  contentBlockMillis['0'] = 3_000;
  now += 250;
  (sampler as () => void)();
  const secondTarget = observedTargets[1];
  observerCallback!([{ target: secondTarget, isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  hasFocus.mockReturnValue(false);
  now += 250;
  (sampler as () => void)();
  expect(visibleFractions).toHaveBeenCalledTimes(1);
});

it('blocks session eligibility when the frontend source is not the Published revision', async () => {
  evidence.mockResolvedValue({ result: {
    contentRevision: 'published-revision', completedAt: null,
    contentManifest: [{ blockIndex: 0, type: 'paragraph', textFingerprint: 'block-hash', requiredMillis: 3_000 }],
    contentBlockMillis: {}, contentTotalWeightMillis: 3_000, readerTracked: true,
  } });
  const { findAllByText } = render(<NodeContentStudy roadmapId="roadmap" nodeId="node"
    sourceHtml="<p>Draft text</p>" learningScope="SELF:roadmap" sanitizedHtml="<p>Draft text</p>" />);
  expect(await findAllByText('Reading progress could not sync. Your content is still available.')).toHaveLength(2);
  expect(mapReadingManifest).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
});

it('keeps a skipped middle segment unread and navigates to it without creating evidence', async () => {
  const contentManifest = [0, 1, 2].map((blockIndex) => ({
    blockIndex, type: 'paragraph', textFingerprint: `hash-${blockIndex}`, requiredMillis: 3_000,
  }));
  evidence.mockResolvedValue({ result: {
    contentRevision: 'backend-revision', completedAt: null, contentManifest,
    contentBlockMillis: { '0': 3_000, '2': 3_000 }, contentTotalWeightMillis: 9_000, readerTracked: true,
  } });
  mapReadingManifest.mockImplementation(async (_root: HTMLElement, manifest: typeof contentManifest) => manifest.map((block) => ({
    block, observe: document.createElement('p'), label: `Block ${block.blockIndex + 1}`,
    getRects: () => [new DOMRect(0, 240, 300, 30)], ready: () => true,
  })));
  class MockIntersectionObserver {
    constructor(_callback: IntersectionObserverCallback) {}
    observe = vi.fn();
    disconnect = vi.fn();
    unobserve = vi.fn();
    takeRecords = vi.fn(() => []);
  }
  vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

  const { container } = render(<NodeContentStudy roadmapId="roadmap" nodeId="node" sourceHtml="<p>One</p><p>Two</p><p>Three</p>"
    learningScope="SELF:roadmap" sanitizedHtml="<p>One</p><p>Two</p><p>Three</p>" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Show reading outline' }));
  fireEvent.click(screen.getByRole('button', { name: 'Section 1' }));
  expect(screen.getByRole('button', { name: /Block 1.*Completed/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Block 2.*Unread/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /Block 3.*Completed/ })).toBeTruthy();
  const reader = container.querySelector('.tiptap-content') as HTMLElement;
  fireEvent.click(screen.getByRole('button', { name: 'First unread' }));
  expect(reader.scrollTop).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: /Block 2.*Unread/ })).toBeTruthy();
  expect(position).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
});
