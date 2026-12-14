import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Barcode,
  CheckCircle2,
  History,
  LogOut,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
  Volume2,
  VolumeX,
  AlertTriangle,
  Sparkles,
  FilePlus2,
  CreditCard
} from 'lucide-react';
import type {
  AuthSession,
  CartItem,
  Invoice,
  InvoicePayment,
  Product,
  ProductSyncPayload
} from '@taraz/shared';
import type { ApiSettings } from '../services/posStorage';
import { fetchProductsRequest, submitInvoiceRequest } from '../services/apiClient';
import {
  addProductToCart,
  calculateCartTotals,
  findProductByBarcode,
  formatToman,
  normalizeDigits,
  updateItemQuantity
} from '../utils/cartLogic';
import { playScanBeep } from '../utils/sound';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { QuickSearchModal } from './QuickSearchModal';
import { CheckoutModal } from './CheckoutModal';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';
import { InvoiceHistoryModal } from './InvoiceHistoryModal';

interface PosWorkspaceProps {
  session: AuthSession;
  apiSettings: ApiSettings;
  initialProductsCache: ProductSyncPayload | null;
  invoices: Invoice[];
  onProductsSynced: (payload: ProductSyncPayload) => Promise<void>;
  onInvoiceCreated: (invoice: Invoice) => Promise<void>;
  onPrintReceipt: () => Promise<void>;
  onLogout: () => Promise<void>;
}

interface DraftBasket {
  id: string;
  label: string;
  items: CartItem[];
}

interface ToastMessage {
  id: number;
  type: 'success' | 'warning' | 'error';
  text: string;
}

function createDraftBasket(index: number): DraftBasket {
  return {
    id: `draft-${Date.now()}-${index}`,
    label: `فاکتور ${index.toLocaleString('fa-IR')}`,
    items: []
  };
}

export function PosWorkspace({
  session,
  apiSettings,
  initialProductsCache,
  invoices,
  onProductsSynced,
  onInvoiceCreated,
  onPrintReceipt,
  onLogout
}: PosWorkspaceProps) {
  const [products, setProducts] = useState<Product[]>(initialProductsCache?.products ?? []);
  const [syncedAt, setSyncedAt] = useState<string | null>(initialProductsCache?.syncedAt ?? null);
  const [syncSource, setSyncSource] = useState<'api' | 'mock' | 'cache'>(
    initialProductsCache?.source ?? 'cache'
  );
  const [syncing, setSyncing] = useState(false);

  const [baskets, setBaskets] = useState<DraftBasket[]>(() => [createDraftBasket(1)]);
  const [activeBasketId, setActiveBasketId] = useState<string>(() => baskets[0].id);

  const [barcodeInput, setBarcodeInput] = useState('');
  const [highlightedProductId, setHighlightedProductId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [taxPercent, setTaxPercent] = useState<0 | 10>(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);

  const barcodeInputRef = useRef<HTMLInputElement>(null);

  const activeBasket = useMemo(
    () => baskets.find((b) => b.id === activeBasketId) ?? baskets[0],
    [baskets, activeBasketId]
  );

  const totals = useMemo(
    () => calculateCartTotals(activeBasket.items, taxPercent),
    [activeBasket.items, taxPercent]
  );

  const noBarcodeQuickItems = useMemo(
    () => products.filter((p) => p.isActive && p.barcode === null).slice(0, 6),
    [products]
  );

  const sampleBarcodedProducts = useMemo(
    () => products.filter((p) => p.isActive && p.barcode !== null).slice(0, 4),
    [products]
  );

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const syncProducts = useCallback(async () => {
    setSyncing(true);
    try {
      const payload = await fetchProductsRequest(session.token, apiSettings);
      setProducts(payload.products);
      setSyncedAt(payload.syncedAt);
      setSyncSource(payload.source);
      await onProductsSynced(payload);
      showToast(
        'success',
        `${payload.products.length.toLocaleString('fa-IR')} کالا با موفقیت همگام‌سازی شد.`
      );
    } catch (err) {
      if (initialProductsCache?.products.length) {
        setSyncSource('cache');
        showToast('warning', 'اتصال به سرور برقرار نشد؛ از لیست ذخیره محلی استفاده می‌شود.');
      } else {
        showToast(
          'error',
          err instanceof Error ? err.message : 'خطا در دریافت کالاها از سرور'
        );
      }
    } finally {
      setSyncing(false);
    }
  }, [session.token, apiSettings, onProductsSynced, initialProductsCache, showToast]);

  // دریافت خودکار محصولات بلافاصله بعد از لاگین
  useEffect(() => {
    void syncProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flashProductRow = useCallback((productId: string) => {
    setHighlightedProductId(null);
    requestAnimationFrame(() => setHighlightedProductId(productId));
  }, []);

  const addProduct = useCallback(
    (product: Product, quantity = 1) => {
      const res = addProductToCart(activeBasket.items, product, quantity);

      if (res.status === 'out_of_stock') {
        playScanBeep('error', muted);
        showToast('error', `موجودی کالای «${product.name}» کافی نیست!`);
        return;
      }

      setBaskets((prev) =>
        prev.map((basket) =>
          basket.id === activeBasket.id ? { ...basket, items: res.items } : basket
        )
      );

      playScanBeep('success', muted);
      flashProductRow(product.id);

      if (res.status === 'incremented') {
        showToast(
          'success',
          `تعداد «${product.name}» به ${res.item.quantity.toLocaleString('fa-IR')} ${product.unit} افزایش یافت.`
        );
      } else {
        showToast('success', `«${product.name}» به فاکتور اضافه شد.`);
      }
    },
    [activeBasket.id, activeBasket.items, flashProductRow, muted, showToast]
  );

  const handleBarcodeLookup = useCallback(
    (rawBarcode: string) => {
      const code = normalizeDigits(rawBarcode).trim();
      if (!code) return;

      const found = findProductByBarcode(products, code);
      if (!found) {
        playScanBeep('error', muted);
        showToast('error', `کالایی با بارکد «${code}» در دیتابیس یافت نشد!`);
        return;
      }

      addProduct(found, 1);
    },
    [products, addProduct, muted, showToast]
  );

  // شنونده سراسری بارکدخوان سخت‌افزاری (حتی اگر فوکوس روی باکس بارکد نباشد)
  useBarcodeScanner({
    enabled: !quickSearchOpen && !checkoutOpen && !historyOpen && !receiptInvoice,
    onScan: handleBarcodeLookup
  });

  // میانبرهای کیبورد صندوقدار (F2, F3, F4, F9)
  useEffect(() => {
    const handleShortcuts = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        barcodeInputRef.current?.focus();
        barcodeInputRef.current?.select();
      } else if (e.key === 'F3') {
        e.preventDefault();
        setQuickSearchOpen(true);
      } else if (e.key === 'F4') {
        e.preventDefault();
        const nextNum = baskets.length + 1;
        const created = createDraftBasket(nextNum);
        setBaskets((prev) => [...prev, created]);
        setActiveBasketId(created.id);
      } else if (e.key === 'F9') {
        e.preventDefault();
        if (activeBasket.items.length > 0 && !quickSearchOpen && !historyOpen && !receiptInvoice) {
          setCheckoutOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleShortcuts);
    return () => window.removeEventListener('keydown', handleShortcuts);
  }, [activeBasket.items.length, baskets.length, quickSearchOpen, historyOpen, receiptInvoice]);

  const handleBarcodeFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    handleBarcodeLookup(barcodeInput);
    setBarcodeInput('');
    barcodeInputRef.current?.focus();
  };

  const handleUpdateQty = (productId: string, nextQty: number) => {
    setBaskets((prev) =>
      prev.map((basket) =>
        basket.id === activeBasket.id
          ? { ...basket, items: updateItemQuantity(basket.items, productId, nextQty) }
          : basket
      )
    );
  };

  const handleClearBasket = () => {
    setBaskets((prev) =>
      prev.map((b) => (b.id === activeBasket.id ? { ...b, items: [] } : b))
    );
    barcodeInputRef.current?.focus();
  };

  const handleCloseBasketTab = (basketId: string) => {
    if (baskets.length === 1) {
      handleClearBasket();
      return;
    }
    const remaining = baskets.filter((b) => b.id !== basketId);
    setBaskets(remaining);
    if (activeBasketId === basketId) {
      setActiveBasketId(remaining[0].id);
    }
  };

  const handleCompleteCheckout = async (payment: InvoicePayment, customerPhone?: string) => {
    const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
    const newInvoice: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber,
      cashierId: session.user.id,
      cashierName: session.user.fullName,
      branchName: session.user.branchName,
      items: activeBasket.items,
      subtotal: totals.subtotal,
      totalDiscount: totals.totalDiscount,
      taxPercent,
      taxAmount: totals.taxAmount,
      payableTotal: totals.payableTotal,
      payment,
      customerPhone,
      createdAt: new Date().toISOString(),
      syncedToServer: false
    };

    const syncRes = await submitInvoiceRequest(newInvoice, session.token, apiSettings);
    const finalized: Invoice = { ...newInvoice, syncedToServer: syncRes.synced };

    // کسر موجودی محلی برای جلوگیری از فروش بیش از موجودی در ادامه شیفت
    setProducts((prev) =>
      prev.map((prod) => {
        const sold = activeBasket.items.find((item) => item.productId === prod.id);
        return sold ? { ...prod, stock: Math.max(0, prod.stock - sold.quantity) } : prod;
      })
    );

    await onInvoiceCreated(finalized);
    setCheckoutOpen(false);
    setReceiptInvoice(finalized);

    // پاکسازی سبد فعلی پس از صدور فاکتور
    handleClearBasket();
  };

  return (
    <div className="h-screen flex flex-col bg-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center font-extrabold text-slate-950">
            ت
          </div>
          <div>
            <div className="font-bold text-sm leading-tight">{session.user.branchName}</div>
            <div className="text-[11px] text-slate-300">
              {session.user.registerName} — صندوقدار: {session.user.fullName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                syncSource === 'cache' ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            <span>
              {products.length.toLocaleString('fa-IR')} کالا
              {syncSource === 'mock'
                ? ' (دیتای آزمایشی)'
                : syncSource === 'api'
                  ? ' (متصل به سرور)'
                  : ' (حافظه محلی)'}
            </span>
            {syncedAt && (
              <span className="text-slate-400">
                • {new Date(syncedAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => void syncProducts()}
            disabled={syncing}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            title="دریافت مجدد کالاها از دیتابیس"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">بروزرسانی کالاها</span>
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">فاکتورها ({invoices.length.toLocaleString('fa-IR')})</span>
          </button>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title={muted ? 'فعال کردن صدای اسکن' : 'قطع صدای اسکن'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => void onLogout()}
            className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:flex-row gap-3 p-3 min-h-0">
        {/* Right / Main Area: Scanner + Cart */}
        <div className="flex-1 flex flex-col gap-3 min-w-0 min-h-0">
          {/* Scanner & Quick Search Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-3 shrink-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <form onSubmit={handleBarcodeFormSubmit} className="flex-1 min-w-[260px] flex gap-2">
                <div className="relative flex-1">
                  <Barcode className="w-5 h-5 text-emerald-600 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={barcodeInputRef}
                    data-barcode-input="true"
                    type="text"
                    dir="ltr"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="بارکد را اسکن کنید یا وارد نمایید (F2)..."
                    autoFocus
                    className="w-full pr-11 pl-4 py-2.5 rounded-xl border-2 border-emerald-500/70 bg-emerald-50/30 text-slate-900 font-mono text-sm focus:outline-none focus:border-emerald-600 focus:bg-white transition text-left"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition cursor-pointer shrink-0"
                >
                  افزودن
                </button>
              </form>

              <button
                type="button"
                onClick={() => setQuickSearchOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-xs transition cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" />
                <span>جستجوی سریع کالاهای بدون بارکد (F3)</span>
              </button>
            </div>

            {/* Quick-Add No-Barcode Strip + Sample Barcode Tester */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 ml-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  دسترسی سریع بدون بارکد:
                </span>
                {noBarcodeQuickItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addProduct(item, 1)}
                    className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200/80 text-amber-900 text-xs font-medium transition cursor-pointer"
                  >
                    + {item.name}
                  </button>
                ))}
              </div>

              {apiSettings.mode === 'mock' && sampleBarcodedProducts.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] text-slate-400">تست اسکن بارکد:</span>
                  {sampleBarcodedProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => p.barcode && handleBarcodeLookup(p.barcode)}
                      className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 font-mono text-[11px] transition cursor-pointer"
                      title={`شبیه‌سازی اسکن ${p.name}`}
                    >
                      {p.barcode}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Basket Tabs (Multiple Customers / Parked Invoices) */}
          <div className="flex items-center gap-2 overflow-x-auto shrink-0">
            {baskets.map((basket) => {
              const isActive = basket.id === activeBasket.id;
              return (
                <div
                  key={basket.id}
                  onClick={() => setActiveBasketId(basket.id)}
                  className={`group flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                    isActive
                      ? 'bg-white border-emerald-500 text-emerald-700 shadow-xs'
                      : 'bg-slate-200/70 border-transparent text-slate-600 hover:bg-white/70'
                  }`}
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>{basket.label}</span>
                  {basket.items.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                      {basket.items.length.toLocaleString('fa-IR')}
                    </span>
                  )}
                  {baskets.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCloseBasketTab(basket.id);
                      }}
                      className="text-slate-400 hover:text-rose-600 mr-1"
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => {
                const created = createDraftBasket(baskets.length + 1);
                setBaskets((prev) => [...prev, created]);
                setActiveBasketId(created.id);
              }}
              className="px-3 py-2 rounded-xl bg-white/80 hover:bg-white border border-dashed border-slate-300 text-slate-600 text-xs font-medium flex items-center gap-1 cursor-pointer transition"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>فاکتور جدید (F4)</span>
            </button>
          </div>

          {/* Cart Table */}
          <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col min-h-0">
            {activeBasket.items.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
                  <Barcode className="w-8 h-8 text-slate-400" />
                </div>
                <p className="font-semibold text-slate-600">سبد خرید این مشتری خالی است</p>
                <p className="text-xs mt-1 max-w-md">
                  بارکد کالا را با دستگاه بارکدخوان اسکن کنید (اسکن تکراری تعداد را افزایش می‌دهد) یا
                  برای کالاهای بدون بارکد کلید <kbd className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-mono">F3</kbd> را بزنید.
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-right border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 sticky top-0 z-10">
                    <tr>
                      <th className="py-3 px-4 font-semibold w-10">#</th>
                      <th className="py-3 px-4 font-semibold">نام کالا</th>
                      <th className="py-3 px-4 font-semibold">قیمت واحد</th>
                      <th className="py-3 px-4 font-semibold text-center">تعداد / وزن</th>
                      <th className="py-3 px-4 font-semibold">جمع ردیف</th>
                      <th className="py-3 px-4 font-semibold w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {activeBasket.items.map((item, idx) => {
                      const gross = item.unitPrice * item.quantity;
                      const net = Math.round(gross * (1 - item.discountPercent / 100));
                      const step = item.unit === 'کیلوگرم' ? 0.5 : 1;
                      const isFlashing = highlightedProductId === item.productId;

                      return (
                        <tr
                          key={item.productId}
                          className={`hover:bg-slate-50/80 transition ${
                            isFlashing ? 'animate-scan-flash' : ''
                          }`}
                        >
                          <td className="py-3 px-4 text-slate-400 font-mono text-xs">
                            {(idx + 1).toLocaleString('fa-IR')}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{item.name}</div>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                              {item.barcode ? (
                                <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                                  {item.barcode}
                                </span>
                              ) : (
                                <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">
                                  بدون بارکد
                                </span>
                              )}
                              {item.discountPercent > 0 && (
                                <span className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-medium">
                                  {item.discountPercent.toLocaleString('fa-IR')}٪ تخفیف
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                            {formatToman(item.unitPrice)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateQty(item.productId, item.quantity - step)
                                }
                                className="w-7 h-7 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                step={step}
                                min={0}
                                max={item.maxStock}
                                dir="ltr"
                                value={item.quantity}
                                onChange={(e) =>
                                  handleUpdateQty(item.productId, Number(e.target.value))
                                }
                                className="w-16 text-center py-1 rounded-lg border border-slate-300 font-bold text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateQty(item.productId, item.quantity + step)
                                }
                                className="w-7 h-7 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-xs text-slate-400 mr-1">{item.unit}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-bold text-slate-900">
                            {formatToman(net)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(item.productId, 0)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                              title="حذف از فاکتور"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Left Sidebar: Invoice Summary & Checkout */}
        <aside className="w-full lg:w-88 bg-white rounded-2xl border border-slate-200 shadow-xs p-4 flex flex-col justify-between gap-4 shrink-0">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-bold text-slate-800">خلاصه فاکتور</h2>
              <span className="text-xs text-slate-500">
                {totals.lineCount.toLocaleString('fa-IR')} قلم •{' '}
                {totals.totalUnits.toLocaleString('fa-IR')} واحد
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>جمع کل کالاها</span>
                <span>{formatToman(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>تخفیف کالاها</span>
                <span>- {formatToman(totals.totalDiscount)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={taxPercent === 10}
                    onChange={(e) => setTaxPercent(e.target.checked ? 10 : 0)}
                    className="rounded accent-emerald-600"
                  />
                  <span>مالیات بر ارزش افزوده (۱۰٪)</span>
                </label>
                <span>{formatToman(totals.taxAmount)}</span>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-1">
              <div className="text-xs text-slate-400">مبلغ قابل پرداخت</div>
              <div className="text-2xl font-extrabold tracking-tight text-emerald-400">
                {formatToman(totals.payableTotal)}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={activeBasket.items.length === 0}
              onClick={() => setCheckoutOpen(true)}
              className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition disabled:opacity-45 cursor-pointer"
            >
              <CreditCard className="w-5 h-5" />
              <span>تسویه حساب و صدور قبض (F9)</span>
            </button>

            <button
              type="button"
              disabled={activeBasket.items.length === 0}
              onClick={handleClearBasket}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-600 text-xs font-semibold transition disabled:opacity-45 cursor-pointer"
            >
              خالی کردن سبد فعلی
            </button>

            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-1.5 text-[11px] text-slate-400">
              <span>F2: فوکوس بارکد</span>
              <span>F3: سرچ بدون بارکد</span>
              <span>F4: فاکتور جدید</span>
              <span>F9: تسویه حساب</span>
            </div>
          </div>
        </aside>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-40 px-4 py-3 rounded-2xl shadow-xl border text-sm font-medium flex items-center gap-2.5 transition ${
            toast.type === 'success'
              ? 'bg-emerald-900 text-white border-emerald-700'
              : toast.type === 'warning'
                ? 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-rose-600 text-white border-rose-500'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Modals */}
      <QuickSearchModal
        isOpen={quickSearchOpen}
        products={products}
        initialOnlyWithoutBarcode={true}
        onClose={() => {
          setQuickSearchOpen(false);
          setTimeout(() => barcodeInputRef.current?.focus(), 20);
        }}
        onSelectProduct={(product, qty) => addProduct(product, qty)}
      />

      <CheckoutModal
        isOpen={checkoutOpen}
        payableTotal={totals.payableTotal}
        onClose={() => setCheckoutOpen(false)}
        onConfirm={(payment, phone) => void handleCompleteCheckout(payment, phone)}
      />

      <ReceiptPreviewModal
        invoice={receiptInvoice}
        onClose={() => {
          setReceiptInvoice(null);
          setTimeout(() => barcodeInputRef.current?.focus(), 20);
        }}
        onPrint={() => void onPrintReceipt()}
      />

      <InvoiceHistoryModal
        isOpen={historyOpen}
        invoices={invoices}
        onClose={() => setHistoryOpen(false)}
        onSelectInvoice={(inv) => {
          setHistoryOpen(false);
          setReceiptInvoice(inv);
        }}
      />
    </div>
  );
}
