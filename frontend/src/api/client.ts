import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse, AuthResponseData } from '../types';

const apiBaseUrl: string =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  'http://localhost:3000/api';

export const TOKEN_REFRESHED_EVENT = 'pinnate:token-refreshed';
export const SESSION_EXPIRED_EVENT = 'pinnate:session-expired';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const client = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let inFlightRefresh: Promise<AuthResponseData | null> | null = null;

function isAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/register') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout')
  );
}

function clearStoredSession(): void {
  localStorage.removeItem('notes_auth_token');
  localStorage.removeItem('notes_user_data');
}

async function requestTokenRefresh(): Promise<AuthResponseData | null> {
  if (!inFlightRefresh) {
    inFlightRefresh = axios
      .post<ApiResponse<AuthResponseData>>(
        `${apiBaseUrl}/auth/refresh`,
        {},
        { withCredentials: true, headers: { 'Content-Type': 'application/json' } }
      )
      .then((res) => {
        const refreshed = res.data?.data;
        if (!refreshed?.token || !refreshed?.user) {
          return null;
        }
        localStorage.setItem('notes_auth_token', refreshed.token);
        localStorage.setItem('notes_user_data', JSON.stringify(refreshed.user));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(TOKEN_REFRESHED_EVENT, { detail: refreshed }));
        }
        return refreshed;
      })
      .catch(() => null)
      .finally(() => {
        inFlightRefresh = null;
      });
  }
  return inFlightRefresh;
}

client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('notes_auth_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint(originalRequest.url)
    ) {
      originalRequest._retry = true;
      const refreshed = await requestTokenRefresh();
      if (refreshed?.token) {
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${refreshed.token}`;
        }
        return client(originalRequest);
      }

      clearStoredSession();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
        const isPublicOrAuthRoute =
          window.location.pathname === '/' ||
          window.location.pathname.startsWith('/login') ||
          window.location.pathname.startsWith('/signup') ||
          window.location.pathname.startsWith('/register') ||
          window.location.pathname.startsWith('/scratchpad');
        if (!isPublicOrAuthRoute) {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default client;
