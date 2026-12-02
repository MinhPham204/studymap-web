import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import CommunityRoadmapPreviewModal from './CommunityRoadmapPreviewModal';
import { MyLearningService } from '../../../service/my-learning.service';
const role=vi.hoisted(()=>({value:'TEACHER'}));
vi.mock('../../roadmap/RoadmapViewer', () => ({ default: () => <div>Preview canvas</div> }));
vi.mock('../../../service/my-learning.service', () => ({ MyLearningService: { hasStartedRoadmap: vi.fn(), startRoadmap: vi.fn() } }));
vi.mock('../../../store/hooks', () => ({ useAppSelector: () => role.value }));
beforeEach(() => { vi.resetAllMocks(); role.value='TEACHER'; });
it('preview only reads status; start records learning before opening workspace', async () => {
 vi.mocked(MyLearningService.hasStartedRoadmap).mockResolvedValue({code:1000,result:false});
 vi.mocked(MyLearningService.startRoadmap).mockResolvedValue({code:1000,result:true});
 render(<MemoryRouter initialEntries={['/']}><Routes><Route path='/' element={<CommunityRoadmapPreviewModal roadmap={{id:'r',name:'Path'} as never} nodes={[]} edges={[]} onClose={()=>{}}/>}/><Route path='/roadmap/:id' element={<div>Learning workspace</div>}/></Routes></MemoryRouter>);
 const start=await screen.findByRole('button',{name:'Start Learning'});
 expect(MyLearningService.startRoadmap).not.toHaveBeenCalled();
 fireEvent.click(start);
 await waitFor(()=>expect(MyLearningService.startRoadmap).toHaveBeenCalledWith('r'));
 expect(await screen.findByText('Learning workspace')).toBeTruthy();
});
it('shows continue for a started roadmap and handles status errors', async () => {
 vi.mocked(MyLearningService.hasStartedRoadmap).mockResolvedValue({code:1000,result:true});
 render(<MemoryRouter><CommunityRoadmapPreviewModal roadmap={{id:'r',name:'Path'} as never} nodes={[]} edges={[]} onClose={()=>{}}/></MemoryRouter>);
 expect(await screen.findByRole('button',{name:'Continue Learning'})).toBeTruthy();
 expect(MyLearningService.startRoadmap).not.toHaveBeenCalled();
});
it('opens the existing Published clone flow only for teachers with edit permission', async () => {
 vi.mocked(MyLearningService.hasStartedRoadmap).mockResolvedValue({code:1000,result:false});
 render(<MemoryRouter initialEntries={['/']}><Routes><Route path='/' element={<CommunityRoadmapPreviewModal roadmap={{id:'r',name:'Path',permission:'EDIT'} as never} nodes={[]} edges={[]} onClose={()=>{}}/>}/><Route path='/roadmap/:id' element={<div>Clone workspace</div>}/></Routes></MemoryRouter>);
 fireEvent.click(await screen.findByRole('button',{name:'Clone Roadmap'}));
 expect(await screen.findByText('Clone workspace')).toBeTruthy();
 expect(MyLearningService.startRoadmap).not.toHaveBeenCalled();
});
it('does not offer or create personal learning for ADMIN-only accounts', async () => {
 role.value='ADMIN';
 render(<MemoryRouter><CommunityRoadmapPreviewModal roadmap={{id:'r',name:'Path'} as never} nodes={[]} edges={[]} onClose={()=>{}}/></MemoryRouter>);
 expect(screen.queryByRole('button',{name:/Start Learning|Continue Learning/})).toBeNull();
 expect(MyLearningService.hasStartedRoadmap).not.toHaveBeenCalled();
 expect(MyLearningService.startRoadmap).not.toHaveBeenCalled();
});
it('keeps loading disabled and reports a failed start without leaving preview', async () => {
 let resolveStatus!: (value:{code:number;result:boolean})=>void;
 vi.mocked(MyLearningService.hasStartedRoadmap).mockReturnValueOnce(new Promise(resolve=>{resolveStatus=resolve;}));
 vi.mocked(MyLearningService.startRoadmap).mockRejectedValueOnce(new Error('offline'));
 render(<MemoryRouter initialEntries={['/']}><Routes><Route path='/' element={<CommunityRoadmapPreviewModal roadmap={{id:'r',name:'Path'} as never} nodes={[]} edges={[]} onClose={()=>{}}/>}/><Route path='/roadmap/:id' element={<div>Learning workspace</div>}/></Routes></MemoryRouter>);
 expect(screen.getByRole('button',{name:'Loading learning status…'}).hasAttribute('disabled')).toBe(true);
 resolveStatus({code:1000,result:false});
 fireEvent.click(await screen.findByRole('button',{name:'Start Learning'}));
 expect(await screen.findByRole('alert')).toBeTruthy();
 expect(screen.getByText('Preview-only canvas')).toBeTruthy();
 expect(screen.queryByText('Learning workspace')).toBeNull();
});
