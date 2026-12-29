export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'preparing'
  | 'ready_for_pickup'
  | 'picked_up'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface Address {
  _id?: string;
  label?: string;
  street: string;
  city: string;
  state?: string;
  postalCode?: string;
  coordinates?: { lat: number; lng: number };
  isDefault?: boolean;
}

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'restaurant_owner' | 'admin';
  addresses: Address[];
}

export interface Restaurant {
  _id: string;
  name: string;
  description: string;
  cuisine: string[];
  address: Address;
  phone: string;
  rating: number;
  deliveryTimeEstimateMins: number;
  isOpen: boolean;
  imageUrl?: string;
}

export interface MenuItem {
  _id: string;
  restaurantId: string;
  name: string;
  description: string;
  category: string;
  price: number;
  discountPrice?: number;
  isVeg: boolean;
  isAvailable: boolean;
  preparationTimeMins: number;
  imageUrl?: string;
  tags: string[];
}

export interface TrackingEvent {
  status: OrderStatus;
  note: string;
  updatedBy: string;
  location?: { lat: number; lng: number };
  timestamp: string;
}

export interface Order {
  _id: string;
  orderNumber: string;
  status: OrderStatus;
  items: Array<{
    menuItemId: string;
    name: string;
    price: number;
    quantity: number;
    subtotal: number;
  }>;
  itemsSubtotal: number;
  deliveryFee: number;
  totalAmount: number;
  deliveryAddress: Address;
  paymentMethod: 'cash_on_delivery' | 'card' | 'upi' | 'wallet';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  trackingHistory: TrackingEvent[];
  estimatedDeliveryTime?: string;
  deliveredAt?: string;
  createdAt: string;
}

export interface DeliveryPartnerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  vehicleType: 'bike' | 'scooter' | 'bicycle' | 'car';
  vehicleNumber: string;
  isAvailable: boolean;
  activeOrderId?: string | null;
}

export type ImageCategory = 'menu_item' | 'restaurant' | 'profile' | 'delivery_proof' | 'general';

export interface UploadedImage {
  _id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  fullUrl: string;
  category: ImageCategory;
  uploadedBy: string;
  uploadedByType: 'user' | 'delivery_partner';
  relatedId?: string;
  createdAt: string;
}

export interface ImageListResponse {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  images: UploadedImage[];
}
