import { contextBridge, ipcRenderer } from 'electron';
import type { AuthSession, Invoice, ProductSyncPayload } from '@taraz/shared';
import type { ApiSettings, LocalPosStore } from '../main/storage';

export interface PosBridge {
  getState: () => Promise<LocalPosStore>;
  saveSession: (session: AuthSession | null) => Promise<LocalPosStore>;
  saveProductsCache: (payload: ProductSyncPayload) => Promise<LocalPosStore>;
  saveInvoice: (invoice: Invoice) => Promise<LocalPosStore>;
  updateApiSettings: (settings: ApiSettings) => Promise<LocalPosStore>;
  markInvoiceSynced: (invoiceId: string) => Promise<LocalPosStore>;
  printReceipt: () => Promise<{ ok: boolean }>;
}

const posBridge: PosBridge = {
  getState: () => ipcRenderer.invoke('pos:get-state'),
  saveSession: (session) => ipcRenderer.invoke('pos:save-session', session),
  saveProductsCache: (payload) => ipcRenderer.invoke('pos:save-products-cache', payload),
  saveInvoice: (invoice) => ipcRenderer.invoke('pos:save-invoice', invoice),
  updateApiSettings: (settings) => ipcRenderer.invoke('pos:update-api-settings', settings),
  markInvoiceSynced: (invoiceId) => ipcRenderer.invoke('pos:mark-invoice-synced', invoiceId),
  printReceipt: () => ipcRenderer.invoke('pos:print-receipt')
};

contextBridge.exposeInMainWorld('posApi', posBridge);
