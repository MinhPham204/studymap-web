import {cleanup,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
import {QuizAttemptProvider} from './QuizAttemptProvider';
import {QuizService} from '../../../service/quiz.service';
vi.mock('../../../service/quiz.service',()=>({QuizService:{getActiveQuizAttempt:vi.fn(),getActiveAttemptById:vi.fn(),startQuizAttempt:vi.fn()}}));
vi.mock('../utils/error-handler',()=>({getErrorMessage:()=> 'Failed',handleApiErrorWithResult:vi.fn()}));
beforeEach(()=>{vi.clearAllMocks();vi.mocked(QuizService.getActiveQuizAttempt).mockReturnValue(new Promise(()=>{}));vi.mocked(QuizService.getActiveAttemptById).mockReturnValue(new Promise(()=>{}));});afterEach(cleanup);
function mount(path:string){render(<MemoryRouter initialEntries={[path]}><Routes><Route path='/quizzes/:quizId/attempt' element={<QuizAttemptProvider><p>Quiz provider mounted</p></QuizAttemptProvider>}/></Routes></MemoryRouter>);}
it('renders quiz from node and forwards allocation from URL',async()=>{mount('/quizzes/q1/attempt?allocationId=allocation-1');expect(screen.getByText('Quiz provider mounted')).toBeTruthy();await waitFor(()=>expect(QuizService.getActiveQuizAttempt).toHaveBeenCalledWith('q1','allocation-1',undefined,undefined));});
it('self-study has no allocation',async()=>{mount('/quizzes/q1/attempt');await waitFor(()=>expect(QuizService.getActiveQuizAttempt).toHaveBeenCalledWith('q1',undefined,undefined,undefined));});
it('resumes the exact attempt requested in URL',async()=>{mount('/quizzes/q1/attempt?allocationId=allocation-1&attemptId=attempt-1');await waitFor(()=>expect(QuizService.getActiveAttemptById).toHaveBeenCalledWith('attempt-1'));expect(QuizService.startQuizAttempt).not.toHaveBeenCalled();});
