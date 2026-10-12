import axios from "axios";
import axiosInstance from "./axios-instance";
import type { ApiResponse } from "../types/dto/api-response.dto";
const CONTEXT_PATH = "/profile";

export const authenticateService = {
  login: (username: string, password: string): Promise<ApiResponse<void>> => {
    const url = `${CONTEXT_PATH}/authentication/login`;
    return axiosInstance.post(url, { username, password });
  },
  logout: (): Promise<void> => {
    const url = `${CONTEXT_PATH}/authentication/logout`;
    return axiosInstance.post(url);
  },
  refreshToken: (): Promise<ApiResponse<void>> => {
    const url = `${CONTEXT_PATH}/authentication/refresh-token`;
    return axios
      .create({
        baseURL: axiosInstance.defaults.baseURL,
        timeout: axiosInstance.defaults.timeout,
        headers: { "Content-Type": "application/json" },
        withCredentials: true,
      })
      .post(url);
  },
};
