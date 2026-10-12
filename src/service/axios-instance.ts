import axios from 'axios';
import { API_BACKEND_CONFIG } from '../constants/api-config';
import keycloak from './keycloak';

const AUTH_REDIRECT_STORAGE_KEY = 'memap:auth:redirect';

const axiosInstance = axios.create({
  baseURL: API_BACKEND_CONFIG.BASE_URL,
  timeout: API_BACKEND_CONFIG.TIMEOUT,
  headers: { 'Content-Type': 'application/json' },
});

let refreshPromise: Promise<boolean> | null = null;
let isRedirecting = false;

axiosInstance.interceptors.request.use(
  async (config) => {
    if (!keycloak.authenticated) {
      return config;
    }

    try {
      if (keycloak.isTokenExpired(30)) {
        if (!refreshPromise) {
          refreshPromise = keycloak
            .updateToken(30)
            .finally(() => {
              refreshPromise = null;
            });
        }
        await refreshPromise;
      }
      config.headers.Authorization = `Bearer ${keycloak.token}`;
    } catch (error) {
      console.error('Token refresh failed', error);
      if (!isRedirecting) {
        isRedirecting = true;
        sessionStorage.setItem(
          AUTH_REDIRECT_STORAGE_KEY,
          window.location.href,
        );
        keycloak.login({
          redirectUri: window.location.href,
        });
      }
      return Promise.reject(error);
    }

    return config;
  },
  (error) => Promise.reject(error),
);

axiosInstance.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Force token refresh (minValidity = -1)
        await keycloak.updateToken(-1);
        originalRequest.headers.Authorization = `Bearer ${keycloak.token}`;
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        console.error('Token refresh on 401 failed', refreshError);
        if (!isRedirecting) {
          isRedirecting = true;
          sessionStorage.setItem(
            AUTH_REDIRECT_STORAGE_KEY,
            window.location.href,
          );
          keycloak.login({ redirectUri: window.location.href });
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export default axiosInstance;
