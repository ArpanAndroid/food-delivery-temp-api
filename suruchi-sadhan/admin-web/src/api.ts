export const formatPaise = (paise: number = 0): string =>
  `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const ORDER_STATUSES = [
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
  'DELIVERY_FAILED',
] as const;

export interface ApiEnvelope<T> {
  success: boolean;
  statusCode: number;
  data: T;
  correlationId?: string;
  message?: string | string[];
}

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  roles: string[];
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

const STORAGE_KEY = 'ss_admin_session';
const URL_KEY = 'ss_admin_api_url';

export const getDefaultApiUrl = (): string => {
  const saved = localStorage.getItem(URL_KEY);
  if (saved) return saved;
  return (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:3000/api/v1';
};

export const setSavedApiUrl = (url: string): void => {
  localStorage.setItem(URL_KEY, url.replace(/\/+$/, ''));
};

export const loadSession = (): AuthSession | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
};

export const saveSession = (session: AuthSession | null): void => {
  if (!session) localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
};

export class AdminApiClient {
  constructor(private baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  setBaseUrl(url: string) {
    this.baseUrl = url.replace(/\/+$/, '');
    setSavedApiUrl(this.baseUrl);
  }

  async request<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
    const session = loadSession();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (session?.accessToken) {
      headers.Authorization = `Bearer ${session.accessToken}`;
    }

    const res = await fetch(`${this.baseUrl}${path}`, { ...options, headers });
    const body = (await res.json()) as ApiEnvelope<T>;

    // Automatic rotating refresh token flow on 401
    if (res.status === 401 && retry && session?.refreshToken && path !== '/auth/refresh' && path !== '/auth/login') {
      const refreshed = await this.refresh(session.refreshToken);
      if (refreshed) {
        return this.request<T>(path, options, false);
      }
      saveSession(null);
    }

    if (!res.ok || body.success === false) {
      const msg = Array.isArray(body.message) ? body.message.join(', ') : body.message;
      throw new Error(msg || `Request failed (${res.status})`);
    }
    return body.data;
  }

  async login(identifier: string, password: string): Promise<AuthSession> {
    const data = await this.request<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }, false);
    saveSession(data);
    return data;
  }

  async refresh(refreshToken: string): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      const body = (await res.json()) as ApiEnvelope<AuthSession>;
      if (body.data?.accessToken) {
        saveSession(body.data);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async logout(): Promise<void> {
    const session = loadSession();
    if (session?.refreshToken) {
      try {
        await this.request('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: session.refreshToken }),
        }, false);
      } catch {
        // Ignore network error on logout
      }
    }
    saveSession(null);
  }
}
