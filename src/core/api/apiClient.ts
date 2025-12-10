import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from 'axios';
import { GlobalErrorHandler } from '../error/GlobalErrorHandler';

// Default config for the GCS API
const DEFAULT_CONFIG: AxiosRequestConfig = {
  baseURL: (import.meta as any).env.VITE_API_BASE_URL || '/api/v1',
  timeout: 15000, // Longer timeout for unreliable field networks
  headers: {
    'Content-Type': 'application/json',
    'X-Client-Platform': 'OpenHarmony-RK3588',
  },
};

class ApiClient {
  private instance: AxiosInstance;

  constructor() {
    this.instance = axios.create(DEFAULT_CONFIG);
    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request Interceptor
    this.instance.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('auth_token');
        if (token && config.headers) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response Interceptor
    this.instance.interceptors.response.use(
      (response) => response.data,
      (error: AxiosError) => {
        const handledError = this.handleError(error);
        // Report critical API failures to system log
        GlobalErrorHandler.report(handledError.message, 'WARNING', 'API_FAIL');
        return Promise.reject(handledError);
      }
    );
  }

  private handleError(error: AxiosError): Error {
    let message = 'An unknown network error occurred';

    if (error.response) {
      // Server responded with non-2xx status
      switch (error.response.status) {
        case 401: message = 'Authentication expired. Please re-login.'; break;
        case 403: message = 'Access denied to this flight sector.'; break;
        case 404: message = 'Resource not found.'; break;
        case 500: message = 'Cloud server internal error.'; break;
        default: message = `Server error: ${error.response.status}`;
      }
    } else if (error.request) {
      // Request made but no response (Network down)
      message = 'Network unreachable. Check StarFlash/WiFi link.';
    } else {
      message = error.message;
    }

    return new Error(message);
  }

  // Typed generic methods
  public get<T>(url: string, params?: any): Promise<T> {
    return this.instance.get(url, { params });
  }

  public post<T>(url: string, data?: any): Promise<T> {
    return this.instance.post(url, data);
  }

  public put<T>(url: string, data?: any): Promise<T> {
    return this.instance.put(url, data);
  }

  public delete<T>(url: string): Promise<T> {
    return this.instance.delete(url);
  }
}

export const api = new ApiClient();
