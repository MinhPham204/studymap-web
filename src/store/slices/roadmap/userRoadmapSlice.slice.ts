import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { RoadmapResponse } from "../../../types/dto/roadmap.dto";
import { RoadmapService } from "../../../service/roadmap.service";
import type {
  ApiResponse,
  PageResponse,
} from "../../../types/dto/api-response.dto";

const initialState: RoadmapResponse[] = [];

export const getUserRoadmap = createAsyncThunk(
  "roadmap/getUserRoadmap",
  async () => {
    try {
      const res: ApiResponse<PageResponse<RoadmapResponse[]>> =
        await RoadmapService.getMyRoadmap({ size: 10, page: 1 });
      // console.log(res?.result?.data)
      if (res.result)
        return Array.isArray(res?.result?.data) ? res.result.data : [];
    } catch (error) {
      console.error("Error fetching my roadmap:", error);
    }
  },
);

const userRoadmapSlice = createSlice({
  name: "userRoadmap",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getUserRoadmap.fulfilled, (_state, action) => {
      if (action.payload) {
        return action.payload;
      }
    });
  },
});

export default userRoadmapSlice.reducer;
