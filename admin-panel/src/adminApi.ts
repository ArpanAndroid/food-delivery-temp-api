import {
  AdminMenuItemPayload,
  AdminRestaurantPayload,
  AdminUserRecord,
  DashboardStats,
  OrderStatus,
} from './types';

export class AdminPanelApi {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string = 'http://localhost:5000') {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  setToken(token: string | null): void {
    this.token = token;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const isMultipart = typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers: Record<string, string> = {
      ...(isMultipart ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers as Record<string, string> | undefined),
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers,
    });

    const data = (await response.json()) as T & { message?: string };
    if (!response.ok) {
      throw new Error(data.message || `Admin API failed with status ${response.status}`);
    }

    return data;
  }

  // Auth
  async login(email: string, password: string): Promise<{ token: string; user: AdminUserRecord }> {
    const res = await this.request<{ token: string; user: AdminUserRecord }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(res.token);
    return res;
  }

  // Dashboard
  getDashboardStats(): Promise<{ stats: DashboardStats }> {
    return this.request('/api/admin/stats');
  }

  // Users
  listUsers(role?: 'customer' | 'restaurant_owner' | 'admin'): Promise<{
    count: number;
    users: AdminUserRecord[];
  }> {
    const qs = role ? `?role=${encodeURIComponent(role)}` : '';
    return this.request(`/api/admin/users${qs}`);
  }

  toggleUserActive(userId: string, isActive?: boolean): Promise<{ message: string; user: AdminUserRecord }> {
    return this.request(`/api/admin/users/${userId}/toggle-active`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  }

  // Restaurants & Menus
  createRestaurant(payload: AdminRestaurantPayload): Promise<{ message: string; restaurant: unknown }> {
    return this.request('/api/restaurants', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  updateRestaurant(
    restaurantId: string,
    payload: Partial<AdminRestaurantPayload> & { isOpen?: boolean }
  ): Promise<{ message: string; restaurant: unknown }> {
    return this.request(`/api/restaurants/${restaurantId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  createMenuItem(payload: AdminMenuItemPayload): Promise<{ message: string; item: unknown }> {
    return this.request('/api/menu', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  updateMenuItem(
    menuItemId: string,
    payload: Partial<AdminMenuItemPayload>
  ): Promise<{ message: string; item: unknown }> {
    return this.request(`/api/menu/${menuItemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  deleteMenuItem(menuItemId: string): Promise<{ message: string }> {
    return this.request(`/api/menu/${menuItemId}`, {
      method: 'DELETE',
    });
  }

  // Delivery Partners
  listDeliveryPartners(isAvailable?: boolean): Promise<{ count: number; partners: unknown[] }> {
    const qs = isAvailable !== undefined ? `?isAvailable=${isAvailable}` : '';
    return this.request(`/api/admin/delivery-partners${qs}`);
  }

  // Orders
  listAllOrders(filter?: { status?: OrderStatus; restaurantId?: string }): Promise<{
    count: number;
    orders: unknown[];
  }> {
    const params = new URLSearchParams();
    if (filter?.status) params.set('status', filter.status);
    if (filter?.restaurantId) params.set('restaurantId', filter.restaurantId);
    const qs = params.toString();
    return this.request(`/api/admin/orders${qs ? `?${qs}` : ''}`);
  }

  updateOrderStatus(orderId: string, status: OrderStatus, note?: string): Promise<{ message: string; order: unknown }> {
    return this.request(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    });
  }

  assignDeliveryPartner(
    orderId: string,
    deliveryPartnerId?: string
  ): Promise<{ message: string; order: unknown }> {
    return this.request(`/api/admin/orders/${orderId}/assign-delivery`, {
      method: 'PATCH',
      body: JSON.stringify({ deliveryPartnerId }),
    });
  }

  // Images (Multipart Upload + List View)
  uploadImage(
    file: Blob,
    options?: { category?: 'menu_item' | 'restaurant' | 'profile' | 'delivery_proof' | 'general'; relatedId?: string }
  ): Promise<{ message: string; image: unknown }> {
    const formData = new FormData();
    formData.append('image', file);
    if (options?.category) formData.append('category', options.category);
    if (options?.relatedId) formData.append('relatedId', options.relatedId);

    return this.request('/api/images/upload', {
      method: 'POST',
      body: formData,
    });
  }

  listImages(query?: { category?: string; relatedId?: string; page?: number; limit?: number }): Promise<{
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    images: unknown[];
  }> {
    const params = new URLSearchParams();
    if (query?.category) params.set('category', query.category);
    if (query?.relatedId) params.set('relatedId', query.relatedId);
    if (query?.page !== undefined) params.set('page', String(query.page));
    if (query?.limit !== undefined) params.set('limit', String(query.limit));
    const qs = params.toString();
    return this.request(`/api/images${qs ? `?${qs}` : ''}`);
  }
}
