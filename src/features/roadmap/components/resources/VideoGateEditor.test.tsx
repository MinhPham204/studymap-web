import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { getFileInfo, configurePublished, configurePlacement } = vi.hoisted(() => ({
  getFileInfo: vi.fn(), configurePublished: vi.fn(), configurePlacement: vi.fn(),
}));
vi.mock('../../../../service/storage.service', () => ({ storageService: { getFileInfo } }));
vi.mock('../../../../service/video-quiz-gate.service', () => ({ videoQuizGateService: {
  configurePublished, configurePlacement,
} }));
import VideoGateEditor from './VideoGateEditor';

beforeEach(() => {
  vi.clearAllMocks();
  getFileInfo.mockImplementation((fileId: string) => Promise.resolve({ result: fileId === 'file'
    ? { contentType: 'video/mp4', videoDurationMillis: 9000 }
    : { contentType: 'video/webm', videoDurationMillis: 9000 } }));
  configurePublished.mockResolvedValue({ result: ['mp4'] });
  configurePlacement.mockResolvedValue({ result: ['mp4'] });
});

it('allows only a measurable MP4 file and explains unsupported sources and formats', async () => {
  render(<VideoGateEditor roadmapId="roadmap" attachment={{ logicalActivityId: 'logical', scope: 'NODE',
    nodeId: 'node', assetType: 'QUIZ', assetId: 'quiz', position: 0 }} candidates={[
    { nodeId: 'node', resource: { resourceId: 'mp4', fileId: 'file', kind: 'VIDEO', title: 'Trackable' } },
    { nodeId: 'node', resource: { resourceId: 'external', url: 'https://example.invalid', kind: 'VIDEO', title: 'External' } },
    { nodeId: 'node', resource: { resourceId: 'webm', fileId: 'webm-file', kind: 'VIDEO', title: 'Unsupported format' } },
  ]} />);
  fireEvent.click(screen.getByRole('button', { name: /Điều kiện xem video/ }));
  await waitFor(() => expect(screen.getByText('Nguồn ngoài không đo được thời lượng')).toBeTruthy());
  expect(screen.getByText('File chưa có duration MP4 hợp lệ')).toBeTruthy();
  const boxes = screen.getAllByRole('checkbox');
  expect(boxes[1]).toHaveProperty('disabled', true);
  expect(boxes[2]).toHaveProperty('disabled', true);
  fireEvent.click(boxes[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Lưu điều kiện' }));
  await waitFor(() => expect(configurePublished).toHaveBeenCalledWith('roadmap', 'logical', ['mp4']));
});
