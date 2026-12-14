import { describe, expect, it } from 'vitest';
import type { Product } from '@taraz/shared';
import {
  addProductToCart,
  calculateCartTotals,
  findProductByBarcode,
  normalizeDigits,
  searchProducts,
  updateItemQuantity
} from '../cartLogic';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'p1',
    name: 'شیر کم‌چرب پگاه',
    sku: 'D-101',
    barcode: '6260101000011',
    category: 'لبنیات',
    price: 48000,
    discountPercent: 10,
    stock: 5,
    unit: 'عدد',
    isActive: true,
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'p2',
    name: 'نان سنگک کنجدی',
    sku: 'B-201',
    barcode: null,
    category: 'نان و شیرینی',
    price: 15000,
    discountPercent: 0,
    stock: 20,
    unit: 'عدد',
    isActive: true,
    updatedAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'p3',
    name: 'سیب قرمز دماوند',
    sku: 'F-301',
    barcode: null,
    category: 'میوه و سبزیجات',
    price: 68000,
    discountPercent: 0,
    stock: 10,
    unit: 'کیلوگرم',
    isActive: true,
    updatedAt: '2026-01-01T00:00:00Z'
  }
];

describe('cartLogic', () => {
  it('تبدیل ارقام فارسی و عربی به لاتین', () => {
    expect(normalizeDigits('۶۲۶۰۱۰۱۰۰۰۰۱۱')).toBe('6260101000011');
    expect(normalizeDigits('٠١٢٣')).toBe('0123');
  });

  it('پیدا کردن کالا با بارکد (حتی با ارقام فارسی)', () => {
    expect(findProductByBarcode(SAMPLE_PRODUCTS, '6260101000011')?.id).toBe('p1');
    expect(findProductByBarcode(SAMPLE_PRODUCTS, '۶۲۶۰۱۰۱۰۰۰۰۱۱')?.id).toBe('p1');
    expect(findProductByBarcode(SAMPLE_PRODUCTS, '999999')?.id).toBeUndefined();
  });

  it('افزایش تعداد کالا در اسکن تکراری و جلوگیری از فروش بیش از موجودی', () => {
    const first = addProductToCart([], SAMPLE_PRODUCTS[0], 1);
    expect(first.status).toBe('added');
    expect(first.items).toHaveLength(1);
    expect(first.items[0].quantity).toBe(1);

    const second = addProductToCart(first.items, SAMPLE_PRODUCTS[0], 1);
    expect(second.status).toBe('incremented');
    expect(second.items).toHaveLength(1);
    expect(second.items[0].quantity).toBe(2);

    // تلاش برای افزودن بیش از موجودی (۵ عدد)
    const overflow = addProductToCart(second.items, SAMPLE_PRODUCTS[0], 4);
    expect(overflow.status).toBe('out_of_stock');
    expect(overflow.items[0].quantity).toBe(2);
  });

  it('جستجوی سریع برای کالاهای بدون بارکد', () => {
    const noBarcode = searchProducts(SAMPLE_PRODUCTS, '', { onlyWithoutBarcode: true });
    expect(noBarcode.map((p) => p.id)).toEqual(['p2', 'p3']);

    const sangak = searchProducts(SAMPLE_PRODUCTS, 'سنگک', { onlyWithoutBarcode: true });
    expect(sangak).toHaveLength(1);
    expect(sangak[0].id).toBe('p2');
  });

  it('به‌روزرسانی تعداد و محاسبه جمع کل با تخفیف و مالیات', () => {
    const step1 = addProductToCart([], SAMPLE_PRODUCTS[0], 2); // 2 * 48000 = 96000, discount 10% = 9600
    const step2 = addProductToCart(step1.items, SAMPLE_PRODUCTS[2], 1.5); // 1.5 * 68000 = 102000

    const totals = calculateCartTotals(step2.items, 10);
    expect(totals.subtotal).toBe(198000);
    expect(totals.totalDiscount).toBe(9600);
    // afterDiscount = 188400, tax 10% = 18840
    expect(totals.taxAmount).toBe(18840);
    expect(totals.payableTotal).toBe(207240);

    const removed = updateItemQuantity(step2.items, 'p1', 0);
    expect(removed).toHaveLength(1);
    expect(removed[0].productId).toBe('p3');
  });
});
