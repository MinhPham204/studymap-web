import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const { open, position, reachedEnd, complete, close } = vi.hoisted(() => ({
  open: vi.fn(), position: vi.fn(), reachedEnd: vi.fn(), complete: vi.fn(), close: vi.fn(),
}));
vi.mock('../../../../../service/resource-study.service', () => ({ resourceStudyService: {
  open, position, reachedEnd, complete, close,
} }));
import NodeContentStudy from './NodeContentStudy';

it('requires reached-end evidence and an explicit completion click for in-app content', async () => {
  vi.clearAllMocks();
  const base = { sessionId: 'session', reachedEndAt: null, completedAt: null, lastReadPosition: null };
  open.mockResolvedValue({ result: base });
  position.mockResolvedValue({ result: base });
  reachedEnd.mockResolvedValue({ result: { ...base, reachedEndAt: '2026-11-07T00:01:00Z' } });
  complete.mockResolvedValue({ result: { ...base, completedAt: '2026-11-07T00:02:00Z' } });
  close.mockResolvedValue({ result: base });

  render(<NodeContentStudy roadmapId="roadmap" nodeId="node" sanitizedHtml="<p>Lesson</p>" />);
  const mark = screen.getByRole('button', { name: 'Đánh dấu hoàn thành' });
  expect(mark).toHaveProperty('disabled', true);
  await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole('button', { name: 'Lưu vị trí đọc' }));
  await waitFor(() => expect(reachedEnd).toHaveBeenCalledTimes(1));
  expect(complete).not.toHaveBeenCalled();
  await waitFor(() => expect(mark).toHaveProperty('disabled', false));
  fireEvent.click(mark);
  await waitFor(() => expect(screen.getByText('Đã hoàn thành bài đọc')).toBeTruthy());
});
