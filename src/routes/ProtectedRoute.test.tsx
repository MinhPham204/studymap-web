import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
const session=vi.hoisted(()=>({roles:[] as string[]}));
vi.mock('../lib/keycloak-provider',()=>({useKeycloak:()=>({initialized:true,keycloak:{authenticated:true,tokenParsed:{realm_access:{roles:session.roles}}}})}));
beforeEach(()=>{vi.stubGlobal('sessionStorage',{removeItem:vi.fn(),setItem:vi.fn()});});afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it.each([['STUDENT'],['TEACHER'],['TEACHER','STUDENT']])('My Learning route policy for %j',(...roles)=>{session.roles=roles;render(<MemoryRouter initialEntries={['/my-learning']}><Routes><Route path='/my-learning' element={<ProtectedRoute requiredRoles={['STUDENT']} forbiddenRoles={['TEACHER']}><p>My Learning content</p></ProtectedRoute>}/><Route path='/forbidden' element={<p>Forbidden</p>}/></Routes></MemoryRouter>);expect(screen.getByText(roles.includes('TEACHER')?'Forbidden':'My Learning content')).toBeTruthy();});
