import { configureStore } from "@reduxjs/toolkit";
import roadmapReducer from "./slices/roadmap";
import authReducer from "./slices/auth";
import userRoadmapReducer from "./slices/roadmap/userRoadmapSlice.slice";
import generationReducer from "./slices/generation";

export const rootStore = configureStore({
  reducer: {
    roadmap: roadmapReducer,
    auth: authReducer,
    userRoadmap: userRoadmapReducer,
    generation: generationReducer,
  },
});

// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof rootStore.getState>;
// Inferred type: {posts: PostsState, comments: CommentsState, users: UsersState}
export type AppDispatch = typeof rootStore.dispatch;
