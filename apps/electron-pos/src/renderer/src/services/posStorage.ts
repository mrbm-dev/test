import type { AuthSession, Invoice, ProductSyncPayload } from '@taraz/shared';

export interface ApiSettings {
  mode: 'mock' | 'api';
  baseUrl: string;
}

export interface PosStoreState {
  session: AuthSession | null;
  productsCache: ProductSyncPayload | null;
  invoices: Invoice[];
  apiSettings: ApiSettings;
}

const LOCAL_STORAGE_KEY = 'taraz_pos_fallback_store_v1';

const DEFAULT_STATE: PosStoreState = {
  session: null,
  productsCache: null,
  invoices: [],
  apiSettings: {
    mode: 'mock',
    baseUrl: 'http://localhost:4000/api'
  }
};

function readFallback(): PosStoreState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw) as Partial<PosStoreState>;
    return {
      session: parsed.session ?? null,
      productsCache: parsed.productsCache ?? null,
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      apiSettings: parsed.apiSettings ?? DEFAULT_STATE.apiSettings
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function writeFallback(updater: (prev: PosStoreState) => PosStoreState): PosStoreState {
  const next = updater(readFallback());
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export const posStorage = {
  async getState(): Promise<PosStoreState> {
    if (window.posApi) {
      return window.posApi.getState();
    }
    return readFallback();
  },

  async saveSession(session: AuthSession | null): Promise<PosStoreState> {
    if (window.posApi) {
      return window.posApi.saveSession(session);
    }
    return writeFallback((s) => ({ ...s, session }));
  },

  async saveProductsCache(payload: ProductSyncPayload): Promise<PosStoreState> {
    if (window.posApi) {
      return window.posApi.saveProductsCache(payload);
    }
    return writeFallback((s) => ({ ...s, productsCache: payload }));
  },

  async saveInvoice(invoice: Invoice): Promise<PosStoreState> {
    if (window.posApi) {
      return window.posApi.saveInvoice(invoice);
    }
    return writeFallback((s) => ({
      ...s,
      invoices: [invoice, ...s.invoices].slice(0, 500)
    }));
  },

  async updateApiSettings(apiSettings: ApiSettings): Promise<PosStoreState> {
    if (window.posApi) {
      return window.posApi.updateApiSettings(apiSettings);
    }
    return writeFallback((s) => ({ ...s, apiSettings }));
  },

  async markInvoiceSynced(invoiceId: string): Promise<PosStoreState> {
    if (window.posApi) {
      return window.posApi.markInvoiceSynced(invoiceId);
    }
    return writeFallback((s) => ({
      ...s,
      invoices: s.invoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, syncedToServer: true } : inv
      )
    }));
  },

  async printReceipt(): Promise<void> {
    if (window.posApi) {
      await window.posApi.printReceipt();
      return;
    }
    window.print();
  }
};
