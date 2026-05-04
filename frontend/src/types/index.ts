export type Permission  = 'DINING_ROOM' | 'KITCHEN' | 'MANAGEMENT';
export type OrderStatus = 'PENDING' | 'IN_PREPARATION' | 'READY' | 'DELIVERED';
export type Category    = 'STARTER' | 'MAIN_COURSE' | 'DESSERT' | 'DRINK' | 'OTHER';

export interface User {
  id: string;
  name: string;
  email: string;
  permissions: Permission[];
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  permissions: Permission[];
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  category: Category;
  price: number;
  available: boolean;
  imageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  quantity: number;
  notes?: string;
  product: Product;
  productId: string;
}

export interface Order {
  id: string;
  tableNumber: number;
  status: OrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  createdBy: { id: string; name: string };
}
