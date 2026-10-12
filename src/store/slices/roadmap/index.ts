import { combineReducers } from "@reduxjs/toolkit";
import editorReducer from "./editorSlice";
import viewReducer from "./viewSlice";

const roadmapReducer = combineReducers({
  editor: editorReducer,
  view: viewReducer,
});

export default roadmapReducer;
export type RoadmapState = ReturnType<typeof roadmapReducer>;
