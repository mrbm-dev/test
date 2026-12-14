import { X, Receipt, Cloud, CloudOff } from 'lucide-react';
import type { Invoice } from '@taraz/shared';
import { formatToman } from '../utils/cartLogic';

interface InvoiceHistoryModalProps {
  isOpen: boolean;
  invoices: Invoice[];
  onClose: () => void;
  onSelectInvoice: (invoice: Invoice) => void;
}

export function InvoiceHistoryModal({
  isOpen,
  invoices,
  onClose,
  onSelectInvoice
}: InvoiceHistoryModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Receipt className="w-5 h-5 text-emerald-600" />
            <span>تاریخچه فاکتورهای ثبت‌شده ({invoices.length.toLocaleString('fa-IR')})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
          {invoices.length === 0 ? (
            <div className="py-14 text-center text-slate-400 text-sm">
              هنوز فاکتوری در این صندوق ثبت نشده است.
            </div>
          ) : (
            invoices.map((inv) => (
              <button
                key={inv.id}
                type="button"
                onClick={() => onSelectInvoice(inv)}
                className="w-full text-right px-4 py-3 rounded-2xl hover:bg-slate-50 flex items-center justify-between gap-4 transition cursor-pointer"
              >
                <div>
                  <div className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <span>فاکتور {inv.invoiceNumber}</span>
                    {inv.syncedToServer ? (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                        <Cloud className="w-3.5 h-3.5" />
                        همگام‌سازی‌شده
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">
                        <CloudOff className="w-3.5 h-3.5" />
                        در صف ارسال
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {new Date(inv.createdAt).toLocaleString('fa-IR')} —{' '}
                    {inv.items.length.toLocaleString('fa-IR')} ردیف کالا
                  </div>
                </div>
                <div className="font-extrabold text-emerald-700 text-sm">
                  {formatToman(inv.payableTotal)}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
