import { createSlice, createAsyncThunk, type PayloadAction } from "@reduxjs/toolkit";
import type {
  GenerationJob,
  GenerationJobResponse,
  JobStatusResponse,
  JobStepDto,
} from "../../../types/dto/generation.dto";
import type { ApiResponse } from "../../../types/dto/api-response.dto";
import { GenerationJobService } from "../../../service/generation.service";

interface GenerationState {
  currentJobId: string | null;
  currentStreamUrl: string | null;
  currentJob: JobStatusResponse | null;
  steps: JobStepDto[];
  jobHistory: GenerationJob[];
  loading: boolean;
  historyLoading: boolean;
  error: string | null;
}

const initialState: GenerationState = {
  currentJobId: null,
  currentStreamUrl: null,
  currentJob: null,
  steps: [],
  jobHistory: [],
  loading: false,
  historyLoading: false,
  error: null,
};

// Async thunks
export const submitGeneration = createAsyncThunk(
  "generation/submitGeneration",
  async (request: {
    topic: string;
    description?: string;
    maxNodes?: number;
    difficulty?: string;
  }) => {
    const response: ApiResponse<GenerationJobResponse> =
      await GenerationJobService.submitGeneration(request);
    return response.result;
  }
);

export const fetchJobStatus = createAsyncThunk(
  "generation/fetchJobStatus",
  async (jobId: string) => {
    const response: ApiResponse<JobStatusResponse> =
      await GenerationJobService.getJobStatus(jobId);
    return response.result;
  }
);

export const fetchJobHistory = createAsyncThunk(
  "generation/fetchJobHistory",
  async (options: { limit?: number; offset?: number; status?: string } = {}) => {
    const response = await GenerationJobService.getUserJobs(options);
    return response.result;
  }
);

const generationSlice = createSlice({
  name: "generation",
  initialState,
  reducers: {
    setCurrentJobId: (state, action: PayloadAction<string | null>) => {
      state.currentJobId = action.payload;
    },
    clearCurrentJob: (state) => {
      state.currentJobId = null;
      state.currentStreamUrl = null;
      state.currentJob = null;
      state.steps = [];
    },
    clearError: (state) => {
      state.error = null;
    },
    setSteps: (state, action: PayloadAction<JobStepDto[]>) => {
      state.steps = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitGeneration.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(submitGeneration.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload) {
          state.currentJobId = action.payload.jobId;
          state.currentStreamUrl = action.payload.streamUrl ?? null;
        }
      })
      .addCase(submitGeneration.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to submit generation";
      });

    builder
      .addCase(fetchJobStatus.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchJobStatus.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload) {
          state.currentJob = action.payload;
          state.steps = action.payload.steps ?? [];
        }
      })
      .addCase(fetchJobStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to fetch job status";
      });

    builder
      .addCase(fetchJobHistory.pending, (state) => {
        state.historyLoading = true;
      })
      .addCase(fetchJobHistory.fulfilled, (state, action) => {
        state.historyLoading = false;
        if (action.payload?.jobs) {
          state.jobHistory = action.payload.jobs;
        }
      })
      .addCase(fetchJobHistory.rejected, (state, action) => {
        state.historyLoading = false;
        state.error = action.error.message || "Failed to fetch job history";
      });
  },
});

export const { setCurrentJobId, clearCurrentJob, clearError, setSteps } = generationSlice.actions;
export default generationSlice.reducer;
