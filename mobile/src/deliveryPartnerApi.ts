import { MobileApiClient } from './httpClient';
import { DeliveryPartnerProfile, Order } from './types';

export class DeliveryPartnerMobileApi {
  constructor(private readonly client: MobileApiClient) {}

  async register(payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    vehicleType?: 'bike' | 'scooter' | 'bicycle' | 'car';
    vehicleNumber: string;
  }): Promise<{ token: string; partner: DeliveryPartnerProfile }> {
    const res = await this.client.request<{ token: string; partner: DeliveryPartnerProfile }>(
      '/api/delivery-auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
        requiresAuth: false,
      }
    );
    this.client.setToken(res.token);
    return res;
  }

  async login(
    email: string,
    password: string
  ): Promise<{ token: string; partner: DeliveryPartnerProfile }> {
    const res = await this.client.request<{ token: string; partner: DeliveryPartnerProfile }>(
      '/api/delivery-auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        requiresAuth: false,
      }
    );
    this.client.setToken(res.token);
    return res;
  }

  logout(): void {
    this.client.logout();
  }

  getProfile(): Promise<{ partner: DeliveryPartnerProfile }> {
    return this.client.request('/api/delivery-auth/me');
  }

  updateAvailabilityAndLocation(payload: {
    isAvailable?: boolean;
    lat?: number;
    lng?: number;
  }): Promise<{ message: string; partner: DeliveryPartnerProfile }> {
    return this.client.request('/api/delivery-auth/status', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  getAssignedOrders(status?: string): Promise<{ count: number; orders: Order[] }> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.client.request(`/api/orders/delivery/my-orders${qs}`);
  }

  updateDeliveryStatus(
    orderId: string,
    payload: {
      status: 'picked_up' | 'out_for_delivery' | 'delivered';
      note?: string;
      lat?: number;
      lng?: number;
    }
  ): Promise<{ message: string; order: Order }> {
    return this.client.request(`/api/orders/${orderId}/delivery-status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }
}
