export interface MobileRequestOptions extends RequestInit {
  requiresAuth?: boolean;
}

export class MobileApiClient {
  private baseUrl: string;
  private token: string | null = null;
  private onUnauthorized?: () => void;

  constructor(baseUrl: string = 'http://localhost:5000', onUnauthorized?: () => void) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.onUnauthorized = onUnauthorized;
  }

  setToken(token: string | null): void {
    this.token = token;
  }

  getToken(): string | null {
    return this.token;
  }

  isAuthenticated(): boolean {
    return Boolean(this.token);
  }

  logout(): void {
    this.token = null;
  }

  async request<T>(path: string, options: MobileRequestOptions = {}): Promise<T> {
    const { requiresAuth = true, headers: customHeaders, ...fetchOptions } = options;

    if (requiresAuth && !this.token) {
      throw new Error('Authentication required: please login first to obtain a JWT token.');
    }

    const isMultipart = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;

    const headers: Record<string, string> = {
      ...(isMultipart ? {} : { 'Content-Type': 'application/json' }),
      ...(customHeaders as Record<string, string> | undefined),
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...fetchOptions,
      headers,
    });

    const data = (await response.json()) as T & { message?: string };

    if (response.status === 401) {
      this.token = null;
      this.onUnauthorized?.();
    }

    if (!response.ok) {
      throw new Error(data.message || `API request failed with status ${response.status}`);
    }

    return data;
  }
}
