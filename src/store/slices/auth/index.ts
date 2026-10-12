import { combineReducers } from "@reduxjs/toolkit";
import userReducer from "./userSlice";

const authReducer = combineReducers({
  user: userReducer,
});

export default authReducer;
export type AuthState = ReturnType<typeof authReducer>;
