import type { CartItem, Product } from '@taraz/shared';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/**
 * تبدیل ارقام فارسی و عربی به لاتین برای پردازش یکپارچه بارکد و جستجو
 */
export function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String(ARABIC_DIGITS.indexOf(ch)));
}

export function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function findProductByBarcode(products: Product[], rawBarcode: string): Product | undefined {
  const normalized = normalizeDigits(rawBarcode).trim();
  if (!normalized) return undefined;
  return products.find((p) => p.isActive && p.barcode !== null && p.barcode === normalized);
}

export interface ProductSearchOptions {
  onlyWithoutBarcode?: boolean;
  category?: string;
}

export function searchProducts(
  products: Product[],
  rawQuery: string,
  options: ProductSearchOptions = {}
): Product[] {
  const query = normalizeDigits(rawQuery).trim().toLowerCase();

  return products.filter((product) => {
    if (!product.isActive) return false;
    if (options.onlyWithoutBarcode && product.barcode !== null) return false;
    if (options.category && options.category !== 'همه' && product.category !== options.category) {
      return false;
    }
    if (!query) return true;

    const searchable = normalizeDigits(
      `${product.name} ${product.sku} ${product.category} ${product.barcode ?? ''}`
    ).toLowerCase();

    return query.split(/\s+/).every((token) => searchable.includes(token));
  });
}

export type AddCartResult =
  | { status: 'added'; items: CartItem[]; item: CartItem }
  | { status: 'incremented'; items: CartItem[]; item: CartItem }
  | { status: 'out_of_stock'; items: CartItem[] };

/**
 * افزودن محصول به سبد خرید:
 * اگر محصول قبلاً در سبد باشد، به تعداد آن اضافه می‌کند (اسکن تکراری بارکد).
 */
export function addProductToCart(
  items: CartItem[],
  product: Product,
  deltaQty = 1
): AddCartResult {
  const safeDelta = roundQuantity(deltaQty);
  if (safeDelta <= 0) {
    return { status: 'out_of_stock', items };
  }

  const existingIndex = items.findIndex((item) => item.productId === product.id);
  if (existingIndex >= 0) {
    const current = items[existingIndex];
    const nextQty = roundQuantity(current.quantity + safeDelta);
    if (nextQty > product.stock) {
      return { status: 'out_of_stock', items };
    }
    const updatedItem: CartItem = {
      ...current,
      quantity: nextQty,
      unitPrice: product.price,
      discountPercent: product.discountPercent ?? 0,
      maxStock: product.stock
    };
    const nextItems = items.map((item, idx) => (idx === existingIndex ? updatedItem : item));
    return { status: 'incremented', items: nextItems, item: updatedItem };
  }

  if (safeDelta > product.stock) {
    return { status: 'out_of_stock', items };
  }

  const newItem: CartItem = {
    productId: product.id,
    name: product.name,
    sku: product.sku,
    barcode: product.barcode,
    unit: product.unit,
    unitPrice: product.price,
    discountPercent: product.discountPercent ?? 0,
    quantity: safeDelta,
    maxStock: product.stock
  };

  return { status: 'added', items: [newItem, ...items], item: newItem };
}

export function updateItemQuantity(
  items: CartItem[],
  productId: string,
  rawQuantity: number
): CartItem[] {
  const nextQty = roundQuantity(rawQuantity);
  if (Number.isNaN(nextQty) || nextQty <= 0) {
    return items.filter((item) => item.productId !== productId);
  }

  return items.map((item) => {
    if (item.productId !== productId) return item;
    const clamped = Math.min(nextQty, item.maxStock);
    return { ...item, quantity: roundQuantity(clamped) };
  });
}

export interface CartTotals {
  subtotal: number;
  totalDiscount: number;
  taxAmount: number;
  payableTotal: number;
  lineCount: number;
  totalUnits: number;
}

export function calculateCartTotals(items: CartItem[], taxPercent = 0): CartTotals {
  let subtotal = 0;
  let totalDiscount = 0;
  let totalUnits = 0;

  for (const item of items) {
    const lineGross = Math.round(item.unitPrice * item.quantity);
    const lineDiscount = Math.round((lineGross * item.discountPercent) / 100);
    subtotal += lineGross;
    totalDiscount += lineDiscount;
    totalUnits = roundQuantity(totalUnits + item.quantity);
  }

  const afterDiscount = Math.max(0, subtotal - totalDiscount);
  const taxAmount = Math.round((afterDiscount * taxPercent) / 100);
  const payableTotal = afterDiscount + taxAmount;

  return {
    subtotal,
    totalDiscount,
    taxAmount,
    payableTotal,
    lineCount: items.length,
    totalUnits
  };
}

export function formatToman(amount: number): string {
  return `${Math.round(amount).toLocaleString('fa-IR')} تومان`;
}
