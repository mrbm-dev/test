export type ProductUnit = 'عدد' | 'کیلوگرم' | 'بسته' | 'لیتر';

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  category: string;
  /** قیمت فروش به تومان */
  price: number;
  /** درصد تخفیف پیش‌فرض کالا (۰ تا ۱۰۰) */
  discountPercent?: number;
  /** موجودی فعلی انبار */
  stock: number;
  unit: ProductUnit;
  isActive: boolean;
  updatedAt: string;
}

export interface User {
  id: string;
  username: string;
  fullName: string;
  role: 'cashier' | 'manager' | 'admin';
  branchId: string;
  branchName: string;
  registerName: string;
}

export interface AuthSession {
  token: string;
  user: User;
  loggedInAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  barcode: string | null;
  unit: ProductUnit;
  unitPrice: number;
  discountPercent: number;
  quantity: number;
  maxStock: number;
}

export type PaymentMethod = 'card' | 'cash' | 'mixed';

export interface InvoicePayment {
  method: PaymentMethod;
  cardAmount: number;
  cashAmount: number;
  receivedCash: number;
  changeAmount: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  cashierId: string;
  cashierName: string;
  branchName: string;
  items: CartItem[];
  subtotal: number;
  totalDiscount: number;
  taxPercent: number;
  taxAmount: number;
  payableTotal: number;
  payment: InvoicePayment;
  customerPhone?: string;
  createdAt: string;
  syncedToServer: boolean;
}

export interface ProductSyncPayload {
  products: Product[];
  syncedAt: string;
  source: 'api' | 'mock' | 'cache';
}
