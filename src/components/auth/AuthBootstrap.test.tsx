import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiResponse } from "../../types/dto/api-response.dto";
import type { UserResponse } from "../../types/dto/user.dto";
import { userService } from "../../service/user.service";
import userReducer, { setUser } from "../../store/slices/auth/userSlice";
import AuthBootstrap from "./AuthBootstrap";

const session = vi.hoisted(() => ({
  initialized: true,
  keycloak: { authenticated: true, tokenParsed: { sub: "teacher-id" } },
}));

vi.mock("../../lib/keycloak-provider", () => ({ useKeycloak: () => session }));
vi.mock("../../service/user.service", () => ({ userService: { getProfile: vi.fn() } }));
vi.mock("../../service/authenticate.service", () => ({ authenticateService: {} }));

const teacher: UserResponse = {
  id: "teacher-profile-id", uid: "teacher-id", username: "teacher-test",
  email: "teacher@example.com", firstName: "Demo", lastName: "Teacher",
  gender: "OTHER", avatar: null, status: "ACTIVE", role: "TEACHER",
  totalFriends: 0, totalFollowers: 0, isFollowed: false, isFriend: false,
  friendRequest: false,
};
const student: UserResponse = {
  ...teacher, id: "student-profile-id", uid: "student-id",
  username: "student-test", role: "STUDENT",
};
const createStore = () => configureStore({
  reducer: { auth: combineReducers({ user: userReducer }) },
});
const deferredProfile = () => {
  let resolve!: (value: ApiResponse<UserResponse>) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<ApiResponse<UserResponse>>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("AuthBootstrap account changes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Node 26 also exposes a native localStorage getter; use explicit browser storage for these tests.
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, String(value)); },
      removeItem: (key: string) => { values.delete(key); },
      clear: () => values.clear(),
      key: (index: number) => [...values.keys()][index] ?? null,
      get length() { return values.size; },
    });
    localStorage.clear();
    session.keycloak.authenticated = true;
    session.keycloak.tokenParsed.sub = "teacher-id";
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("replaces a saved student profile with the current teacher profile", async () => {
    const store = createStore();
    store.dispatch(setUser(student));
    const pending = deferredProfile();
    vi.mocked(userService.getProfile).mockReturnValue(pending.promise);
    render(<Provider store={store}><AuthBootstrap /></Provider>);

    expect(store.getState().auth.user.profile).toBeNull();
    await act(async () => pending.resolve({ code: 1000, result: teacher }));
    await waitFor(() => expect(store.getState().auth.user.profile?.role).toBe("TEACHER"));
    expect(userService.getProfile).toHaveBeenCalledTimes(1);
  });

  it("does not retain the previous role when loading the new account fails", async () => {
    const store = createStore();
    store.dispatch(setUser(student));
    vi.mocked(userService.getProfile).mockRejectedValue(new Error("Profile unavailable"));
    render(<Provider store={store}><AuthBootstrap /></Provider>);
    await waitFor(() => expect(store.getState().auth.user.hydrated).toBe(true));
    expect(store.getState().auth.user.profile).toBeNull();
    expect(localStorage.getItem("profile")).toBeNull();
    expect(userService.getProfile).toHaveBeenCalledTimes(1);
  });

  it("ignores an old account response after switching accounts", async () => {
    const store = createStore();
    const oldRequest = deferredProfile();
    const newRequest = deferredProfile();
    session.keycloak.tokenParsed.sub = "student-id";
    vi.mocked(userService.getProfile)
      .mockReturnValueOnce(oldRequest.promise)
      .mockReturnValueOnce(newRequest.promise);
    const view = render(<Provider store={store}><AuthBootstrap /></Provider>);
    session.keycloak.tokenParsed.sub = "teacher-id";
    view.rerender(<Provider store={store}><AuthBootstrap /></Provider>);
    await act(async () => newRequest.resolve({ code: 1000, result: teacher }));
    await act(async () => oldRequest.resolve({ code: 1000, result: student }));
    expect(store.getState().auth.user.profile?.username).toBe("teacher-test");
    expect(userService.getProfile).toHaveBeenCalledTimes(2);
  });

  it("ignores a pending profile response after logout", async () => {
    const store = createStore();
    const pending = deferredProfile();
    vi.mocked(userService.getProfile).mockReturnValue(pending.promise);
    const view = render(<Provider store={store}><AuthBootstrap /></Provider>);
    session.keycloak.authenticated = false;
    view.rerender(<Provider store={store}><AuthBootstrap /></Provider>);
    await act(async () => pending.resolve({ code: 1000, result: teacher }));
    expect(store.getState().auth.user.profile).toBeNull();
    expect(localStorage.getItem("profile")).toBeNull();
  });
});
