import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import Navbar from './Navbar';
const user=vi.hoisted(()=>({role:'STUDENT'}));
vi.mock('../../store/hooks',()=>({useAppSelector:()=>user}));
afterEach(cleanup);
it.each(['STUDENT','TEACHER'])('Navbar My Learning visibility for %s',role=>{user.role=role;render(<MemoryRouter><Navbar/></MemoryRouter>);expect(!!screen.queryByRole('link',{name:'My Learning'})).toBe(role==='STUDENT');expect(screen.getByRole('link',{name:'Community'})).toBeTruthy();expect(screen.getByRole('link',{name:'Roadmap'})).toBeTruthy();});

it.each([['TEACHER',['Roadmap','Classes','Community','Content library','Plan'],true],['STUDENT',['Roadmap','Classes','Community','My Learning','Flashcards','About'],false]] as const)('main navbar tabs for %s',(role,labels,hasMore)=>{user.role=role;render(<MemoryRouter><Navbar/></MemoryRouter>);expect(screen.getAllByRole('link').map(l=>l.textContent)).toEqual(labels);expect(!!screen.queryByRole('button',{name:'More'})).toBe(hasMore);});
