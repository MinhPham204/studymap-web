export const API_BACKEND_CONFIG = {
  BASE_URL: import.meta.env.VITE_MEMAP_BACKEND_API,
  TIMEOUT: 15 * 1000, // 15 seconds — was 20 minutes, caused infinite spinner on network issues
};

export const SOCKET_URL =
  import.meta.env.VITE_MEMAP_SOCKET_URL || "http://localhost:3000";
