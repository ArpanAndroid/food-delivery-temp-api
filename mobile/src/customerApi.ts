import { MobileApiClient } from './httpClient';
import { Address, MenuItem, MobileUser, Order, OrderStatus, Restaurant } from './types';

export class CustomerMobileApi {
  constructor(private readonly client: MobileApiClient) {}

  async register(payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    addresses?: Address[];
  }): Promise<{ token: string; user: MobileUser }> {
    const res = await this.client.request<{ token: string; user: MobileUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      requiresAuth: false,
    });
    this.client.setToken(res.token);
    return res;
  }

  async login(email: string, password: string): Promise<{ token: string; user: MobileUser }> {
    const res = await this.client.request<{ token: string; user: MobileUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      requiresAuth: false,
    });
    this.client.setToken(res.token);
    return res;
  }

  logout(): void {
    this.client.logout();
  }

  getProfile(): Promise<{ user: MobileUser }> {
    return this.client.request('/api/auth/me');
  }

  addAddress(address: Address): Promise<{ addresses: Address[] }> {
    return this.client.request('/api/auth/addresses', {
      method: 'POST',
      body: JSON.stringify(address),
    });
  }

  listRestaurants(query?: {
    search?: string;
    cuisine?: string;
    isOpen?: boolean;
  }): Promise<{ count: number; restaurants: Restaurant[] }> {
    const params = new URLSearchParams();
    if (query?.search) params.set('search', query.search);
    if (query?.cuisine) params.set('cuisine', query.cuisine);
    if (query?.isOpen !== undefined) params.set('isOpen', String(query.isOpen));
    const qs = params.toString();
    return this.client.request(`/api/restaurants${qs ? `?${qs}` : ''}`);
  }

  getRestaurantWithMenu(restaurantId: string): Promise<{ restaurant: Restaurant; menuItems: MenuItem[] }> {
    return this.client.request(`/api/restaurants/${restaurantId}`);
  }

  getMenuByRestaurant(restaurantId: string): Promise<{ count: number; items: MenuItem[] }> {
    return this.client.request(`/api/menu/restaurant/${restaurantId}`);
  }

  placeOrder(payload: {
    restaurantId: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    deliveryAddress: Address;
    paymentMethod?: 'cash_on_delivery' | 'card' | 'upi' | 'wallet';
    deliveryFee?: number;
  }): Promise<{ message: string; order: Order }> {
    return this.client.request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getOrderHistory(status?: OrderStatus): Promise<{ count: number; orders: Order[] }> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.client.request(`/api/orders/history${qs}`);
  }

  trackOrder(orderIdOrNumber: string): Promise<{
    orderNumber: string;
    status: OrderStatus;
    estimatedDeliveryTime?: string;
    deliveredAt?: string;
    order: Order;
  }> {
    return this.client.request(`/api/orders/track/${encodeURIComponent(orderIdOrNumber)}`);
  }
}
