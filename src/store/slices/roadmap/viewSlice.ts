import { createSlice } from "@reduxjs/toolkit";

export interface ViewState {
  roadmapId: string | null;
}
const initialState = {
  roadmapId: null,
};

const viewSlice = createSlice({
  name: "view",
  initialState: initialState,
  reducers: {
    setRoadmapId: (state, action) => {
      state.roadmapId = action.payload;
    },
  },
});

export const { setRoadmapId } = viewSlice.actions;
export default viewSlice.reducer;
