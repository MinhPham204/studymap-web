import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';

const { getActiveQuizAttempt, startQuizAttempt, toastError } = vi.hoisted(() => ({
  getActiveQuizAttempt: vi.fn(), startQuizAttempt: vi.fn(), toastError: vi.fn(),
}));
vi.mock('../../../service/quiz.service', () => ({ QuizService: {
  getActiveQuizAttempt, startQuizAttempt, getActiveAttemptById: vi.fn(),
  saveQuizAttempt: vi.fn(), submitQuizAttempt: vi.fn(),
} }));
vi.mock('react-toastify', () => ({ toast: { error: toastError } }));

import { QuizAttemptProvider } from './QuizAttemptProvider';
import { useQuizAttempt } from './QuizAttemptContext';

function StateProbe() {
  const state = useQuizAttempt();
  return <div>
    <p>{state.error ?? ''}</p>
    <output>{state.attempt.attemptId ?? 'no-attempt'}</output>
    <button type="button" onClick={() => void state.startNewQuiz()}>Thử lại</button>
  </div>;
}

beforeEach(() => {
  vi.clearAllMocks();
  getActiveQuizAttempt.mockResolvedValue({ result: { mode: 'START' } });
});

it('keeps the Quiz closed and names missing videos when the server rejects start', async () => {
  const gateError = Object.assign(new Error('Conflict'), {
    isAxiosError: true,
    response: { data: { code: 3529, message: 'Video gate not met', result: [
      { resourceId: 'video-1', title: 'Bài giảng mở đầu', maxWatchedMillis: 5999, durationMillis: 9000 },
    ] } },
  });
  startQuizAttempt.mockRejectedValue(gateError);

  render(<MemoryRouter initialEntries={['/quizzes/quiz-1/attempt?allocationId=allocation-1']}>
    <Routes><Route path="/quizzes/:quizId/attempt" element={<QuizAttemptProvider><StateProbe /></QuizAttemptProvider>} /></Routes>
  </MemoryRouter>);

  expect(await screen.findByText(/Bài giảng mở đầu/)).toBeTruthy();
  expect(screen.getByText('no-attempt')).toBeTruthy();
  expect(startQuizAttempt).toHaveBeenCalledWith('quiz-1', 'allocation-1', undefined);
  expect(toastError).toHaveBeenCalledWith(expect.stringContaining('Bài giảng mở đầu'));
});

it('starts the Quiz only after the server returns an attempt ID', async () => {
  startQuizAttempt.mockResolvedValue({ result: { attemptId: 'attempt-1', questions: [], answers: {} } });

  render(<MemoryRouter initialEntries={['/quizzes/quiz-1/attempt']}>
    <Routes><Route path="/quizzes/:quizId/attempt" element={<QuizAttemptProvider><StateProbe /></QuizAttemptProvider>} /></Routes>
  </MemoryRouter>);

  expect(await screen.findByText('attempt-1')).toBeTruthy();
});
