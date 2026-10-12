import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
} from '@reduxjs/toolkit';
import type {
  RegisterRequest,
  UserResponse,
} from '../../../types/dto/user.dto';
import { toast } from 'react-toastify';
import { StorageKeys } from '../../../constants/storage-key';
import { authenticateService } from '../../../service/authenticate.service';
import { userService } from '../../../service/user.service';

interface UserState {
  profile: UserResponse | null;
  loading: boolean;
  loggingOut: boolean;
  hydrated: boolean;
  profileRequestId: string | null;
}

const initialState: UserState = {
  profile: null,
  loading: false,
  loggingOut: false,
  hydrated: false,
  profileRequestId: null,
};

export const login = createAsyncThunk(
  'user/login',
  async (
    params: { username: string; password: string },
    { rejectWithValue },
  ) => {
    try {
      const response = await authenticateService.login(
        params.username,
        params.password,
      );

      return response.result;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.log('Login failed:', error);
      return rejectWithValue({
        code: error?.response.data?.code,
        message: error?.response.data?.message,
      });
    }
  },
);

export const register = createAsyncThunk(
  'user/register',
  async (params: RegisterRequest, { rejectWithValue }) => {
    try {
      const response = await userService.register(params);

      return response.result;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.log('Register failed: ', error);
      return rejectWithValue({
        code: error?.response.data?.code,
        message: error?.response.data?.message,
      });
    }
  },
);

export const getprofile = createAsyncThunk(
  'user/getprofile',
  async (params: { silent?: boolean } | undefined, { rejectWithValue }) => {
    try {
      const response = await userService.getProfile();
      return response.result;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.log('Get profile failed:', error);
      return rejectWithValue({
        code: error?.response.data?.code,
        message: error?.response.data?.message,
        silent: params?.silent ?? false,
      });
    }
  },
);
export const logout = createAsyncThunk(
  'user/logout',
  async (_, { rejectWithValue }) => {
    try {
      await authenticateService.logout(); // gọi API logout
      return true;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      console.log('Logout failed:', error);
      return rejectWithValue({
        code: error?.response?.data?.code,
        message: error?.response?.data?.message,
      });
    }
  },
);
const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<UserResponse>) {
      state.profile = action.payload;
      state.hydrated = true;
      localStorage.setItem(StorageKeys.PROFILE, JSON.stringify(action.payload));
    },
    clearUser(state) {
      state.profile = null;
      state.hydrated = false;
      state.loading = false;
      state.profileRequestId = null;
      localStorage.removeItem(StorageKeys.PROFILE);
    },
    setAvatar(state, action: PayloadAction<string>) {
      const profileString = localStorage.getItem(StorageKeys.PROFILE);
      if (profileString) {
        const profile = JSON.parse(profileString);

        profile.avatar = action.payload;
        localStorage.setItem(StorageKeys.PROFILE, JSON.stringify(profile));
      }
      if (state.profile) {
        state.profile.avatar = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.loading = true;
      })
      .addCase(login.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        const errorPayload = action.payload as
          | { code?: string; message?: string }
          | undefined;
        toast.error(
          errorPayload?.message || 'Sign in failed. Please try again.',
        );
      })
      .addCase(register.pending, (state) => {
        state.loading = true;
      })
      .addCase(register.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        const errorPayload = action.payload as
          | { code?: string; message?: string }
          | undefined;
        toast.error(
          errorPayload?.message || 'Registration failed. Please try again.',
        );
      })
      .addCase(getprofile.pending, (state, action) => {
        state.loading = true;
        state.profile = null;
        state.hydrated = false;
        state.profileRequestId = action.meta.requestId;
        localStorage.removeItem(StorageKeys.PROFILE);
      })
      .addCase(getprofile.fulfilled, (state, action) => {
        if (state.profileRequestId !== action.meta.requestId) return;
        state.profileRequestId = null;
        if (action.payload) {
          state.profile = action.payload;
          state.hydrated = true;
          console.log('Get profile success:', action.payload);
          localStorage.setItem(
            StorageKeys.PROFILE,
            JSON.stringify(action.payload),
          );
        }
        state.loading = false;
      })
      .addCase(getprofile.rejected, (state, action) => {
        if (state.profileRequestId !== action.meta.requestId) return;
        state.profileRequestId = null;
        state.loading = false;
        state.profile = null;
        localStorage.removeItem(StorageKeys.PROFILE);
        state.hydrated = true;
        const errorPayload = action.payload as
          | { code?: string; message?: string; silent?: boolean }
          | undefined;
        if (!errorPayload?.silent) {
          toast.error(
            errorPayload?.message || 'Failed to load profile information.',
          );
        }
      })
      .addCase(logout.pending, (state) => {
        state.loggingOut = true;
      })
      .addCase(logout.fulfilled, (state) => {
        state.loggingOut = false;
        state.profile = null;
        state.hydrated = false;
        state.loading = false;
        state.profileRequestId = null;
        localStorage.removeItem(StorageKeys.PROFILE);
      })
      .addCase(logout.rejected, (state, action) => {
        state.loggingOut = false;
        const errorPayload = action.payload as
          | { code?: string; message?: string }
          | undefined;
        toast.error(
          errorPayload?.message || 'Sign out failed. Please try again.',
        );
      });
  },
});

export const { setUser, clearUser, setAvatar } = userSlice.actions;
export default userSlice.reducer;
