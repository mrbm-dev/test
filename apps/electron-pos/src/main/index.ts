import { app, BrowserWindow, ipcMain } from 'electron';
import { join } from 'node:path';
import type { AuthSession, Invoice, ProductSyncPayload } from '@taraz/shared';
import { readStore, writeStore, type ApiSettings } from './storage';

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 1080,
    minHeight: 700,
    title: 'تراز — صندوق فروشگاهی (POS)',
    autoHideMenuBar: true,
    backgroundColor: '#f8fafc',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      devTools: !app.isPackaged
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('pos:get-state', () => readStore());

  ipcMain.handle('pos:save-session', (_event, session: AuthSession | null) => {
    return writeStore((state) => ({ ...state, session }));
  });

  ipcMain.handle('pos:save-products-cache', (_event, productsCache: ProductSyncPayload) => {
    return writeStore((state) => ({ ...state, productsCache }));
  });

  ipcMain.handle('pos:save-invoice', (_event, invoice: Invoice) => {
    return writeStore((state) => ({
      ...state,
      invoices: [invoice, ...state.invoices].slice(0, 500)
    }));
  });

  ipcMain.handle('pos:update-api-settings', (_event, apiSettings: ApiSettings) => {
    return writeStore((state) => ({ ...state, apiSettings }));
  });

  ipcMain.handle('pos:mark-invoice-synced', (_event, invoiceId: string) => {
    return writeStore((state) => ({
      ...state,
      invoices: state.invoices.map((inv) =>
        inv.id === invoiceId ? { ...inv, syncedToServer: true } : inv
      )
    }));
  });

  ipcMain.handle('pos:print-receipt', async () => {
    if (!mainWindow) return { ok: false };
    mainWindow.webContents.print({ silent: false, printBackground: true });
    return { ok: true };
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
