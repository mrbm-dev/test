import { app } from 'electron';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { AuthSession, Invoice, ProductSyncPayload } from '@taraz/shared';

export interface ApiSettings {
  mode: 'mock' | 'api';
  baseUrl: string;
}

export interface LocalPosStore {
  session: AuthSession | null;
  productsCache: ProductSyncPayload | null;
  invoices: Invoice[];
  apiSettings: ApiSettings;
}

const DEFAULT_STORE: LocalPosStore = {
  session: null,
  productsCache: null,
  invoices: [],
  apiSettings: {
    mode: 'mock',
    baseUrl: 'http://localhost:4000/api'
  }
};

function getStorePath(): string {
  return join(app.getPath('userData'), 'taraz-pos-data.json');
}

export function readStore(): LocalPosStore {
  const filePath = getStorePath();
  if (!existsSync(filePath)) {
    return structuredClone(DEFAULT_STORE);
  }
  try {
    const raw = readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LocalPosStore>;
    return {
      session: parsed.session ?? null,
      productsCache: parsed.productsCache ?? null,
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      apiSettings: {
        mode: parsed.apiSettings?.mode === 'api' ? 'api' : 'mock',
        baseUrl: parsed.apiSettings?.baseUrl || DEFAULT_STORE.apiSettings.baseUrl
      }
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

export function writeStore(updater: (current: LocalPosStore) => LocalPosStore): LocalPosStore {
  const current = readStore();
  const next = updater(current);
  const filePath = getStorePath();
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}
