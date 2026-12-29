export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_pickup'
  | 'picked_up'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface DashboardStats {
  totalUsers: number;
  totalRestaurants: number;
  totalMenuItems: number;
  totalDeliveryPartners: number;
  totalOrders: number;
  totalRevenue: number;
  ordersByStatus: Array<{ _id: OrderStatus; count: number }>;
}

export interface AdminUserRecord {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'restaurant_owner' | 'admin';
  isActive: boolean;
  createdAt: string;
}

export interface AdminRestaurantPayload {
  name: string;
  description?: string;
  cuisine?: string[];
  address: {
    street: string;
    city: string;
    state?: string;
    postalCode?: string;
    coordinates?: { lat: number; lng: number };
  };
  phone: string;
  email?: string;
  deliveryTimeEstimateMins?: number;
  imageUrl?: string;
}

export interface AdminMenuItemPayload {
  restaurantId: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  discountPrice?: number;
  isVeg?: boolean;
  isAvailable?: boolean;
  preparationTimeMins?: number;
  imageUrl?: string;
  tags?: string[];
}
