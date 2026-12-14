import type { AuthSession, Invoice, Product, ProductSyncPayload, User } from '@taraz/shared';
import { MOCK_PRODUCTS } from '../data/mockProducts';
import type { ApiSettings } from './posStorage';

export interface LoginCredentials {
  username: string;
  password: string;
}

const DEMO_USERS: Record<string, { password: string; user: User }> = {
  cashier1: {
    password: '1234',
    user: {
      id: 'u-1',
      username: 'cashier1',
      fullName: 'سارا محمدی',
      role: 'cashier',
      branchId: 'br-1',
      branchName: 'شعبه مرکزی — هایپرمارکت تراز',
      registerName: 'صندوق شماره ۱'
    }
  },
  manager: {
    password: '1234',
    user: {
      id: 'u-2',
      username: 'manager',
      fullName: 'علی رضایی',
      role: 'manager',
      branchId: 'br-1',
      branchName: 'شعبه مرکزی — هایپرمارکت تراز',
      registerName: 'صندوق مدیریت'
    }
  }
};

function cleanBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export async function loginRequest(
  credentials: LoginCredentials,
  settings: ApiSettings
): Promise<AuthSession> {
  const username = credentials.username.trim();
  const password = credentials.password.trim();

  if (!username || !password) {
    throw new Error('لطفاً نام کاربری و رمز عبور را وارد کنید.');
  }

  if (settings.mode === 'mock') {
    await new Promise((r) => setTimeout(r, 250));
    const found = DEMO_USERS[username.toLowerCase()];
    if (!found || found.password !== password) {
      throw new Error('نام کاربری یا رمز عبور اشتباه است. (حالت آزمایشی: cashier1 / 1234)');
    }
    return {
      token: `mock-jwt-${found.user.id}-${Date.now()}`,
      user: found.user,
      loggedInAt: new Date().toISOString()
    };
  }

  const response = await fetch(`${cleanBaseUrl(settings.baseUrl)}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });

  if (!response.ok) {
    const message =
      response.status === 401
        ? 'نام کاربری یا رمز عبور نامعتبر است.'
        : `خطا در ارتباط با سرور (${response.status})`;
    throw new Error(message);
  }

  const data = (await response.json()) as { token: string; user: User };
  return {
    token: data.token,
    user: data.user,
    loggedInAt: new Date().toISOString()
  };
}

export async function fetchProductsRequest(
  token: string,
  settings: ApiSettings
): Promise<ProductSyncPayload> {
  if (settings.mode === 'mock') {
    await new Promise((r) => setTimeout(r, 200));
    return {
      products: MOCK_PRODUCTS,
      syncedAt: new Date().toISOString(),
      source: 'mock'
    };
  }

  const response = await fetch(`${cleanBaseUrl(settings.baseUrl)}/products`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.ok) {
    throw new Error(`دریافت لیست کالاها از سرور ناموفق بود (${response.status})`);
  }

  const data = (await response.json()) as Product[] | { products: Product[] };
  const products = Array.isArray(data) ? data : data.products;
  return {
    products,
    syncedAt: new Date().toISOString(),
    source: 'api'
  };
}

export async function submitInvoiceRequest(
  invoice: Invoice,
  token: string,
  settings: ApiSettings
): Promise<{ synced: boolean }> {
  if (settings.mode === 'mock') {
    return { synced: true };
  }

  try {
    const response = await fetch(`${cleanBaseUrl(settings.baseUrl)}/invoices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(invoice)
    });
    return { synced: response.ok };
  } catch {
    return { synced: false };
  }
}
