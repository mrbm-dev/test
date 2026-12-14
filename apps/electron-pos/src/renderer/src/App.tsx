import { useEffect, useState } from 'react';
import type { AuthSession, Invoice, ProductSyncPayload } from '@taraz/shared';
import { posStorage, type ApiSettings, type PosStoreState } from './services/posStorage';
import { LoginScreen } from './components/LoginScreen';
import { PosWorkspace } from './components/PosWorkspace';

export function App() {
  const [storeState, setStoreState] = useState<PosStoreState | null>(null);

  useEffect(() => {
    void posStorage.getState().then(setStoreState);
  }, []);

  if (!storeState) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-900 text-white text-sm">
        در حال بارگذاری صندوق فروشگاهی تراز...
      </div>
    );
  }

  const handleUpdateApiSettings = async (settings: ApiSettings) => {
    const next = await posStorage.updateApiSettings(settings);
    setStoreState(next);
  };

  const handleLoginSuccess = async (session: AuthSession) => {
    const next = await posStorage.saveSession(session);
    setStoreState(next);
  };

  const handleLogout = async () => {
    const next = await posStorage.saveSession(null);
    setStoreState(next);
  };

  const handleProductsSynced = async (payload: ProductSyncPayload) => {
    const next = await posStorage.saveProductsCache(payload);
    setStoreState(next);
  };

  const handleInvoiceCreated = async (invoice: Invoice) => {
    const next = await posStorage.saveInvoice(invoice);
    setStoreState(next);
  };

  if (!storeState.session) {
    return (
      <LoginScreen
        apiSettings={storeState.apiSettings}
        onUpdateApiSettings={handleUpdateApiSettings}
        onLoginSuccess={(session) => void handleLoginSuccess(session)}
      />
    );
  }

  return (
    <PosWorkspace
      session={storeState.session}
      apiSettings={storeState.apiSettings}
      initialProductsCache={storeState.productsCache}
      invoices={storeState.invoices}
      onProductsSynced={handleProductsSynced}
      onInvoiceCreated={handleInvoiceCreated}
      onPrintReceipt={() => posStorage.printReceipt()}
      onLogout={handleLogout}
    />
  );
}

export default App;
