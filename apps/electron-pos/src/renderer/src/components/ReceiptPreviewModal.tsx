import { Printer, X, CheckCircle2 } from 'lucide-react';
import type { Invoice } from '@taraz/shared';
import { formatToman } from '../utils/cartLogic';

interface ReceiptPreviewModalProps {
  invoice: Invoice | null;
  onClose: () => void;
  onPrint: () => void;
}

export function ReceiptPreviewModal({
  invoice,
  onClose,
  onPrint
}: ReceiptPreviewModalProps) {
  if (!invoice) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-emerald-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="w-5 h-5" />
            <span>فاکتور با موفقیت ثبت شد</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto bg-slate-100">
          <div
            id="printable-receipt"
            className="bg-white rounded-2xl border border-dashed border-slate-300 p-4 text-xs text-slate-800 space-y-3"
          >
            <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
              <div className="font-extrabold text-sm">{invoice.branchName}</div>
              <div>شماره فاکتور: {invoice.invoiceNumber}</div>
              <div>صندوقدار: {invoice.cashierName}</div>
              <div>
                تاریخ: {new Date(invoice.createdAt).toLocaleString('fa-IR')}
              </div>
              {invoice.customerPhone && <div>مشتری: {invoice.customerPhone}</div>}
            </div>

            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1 font-medium">کالا</th>
                  <th className="py-1 font-medium text-center">تعداد</th>
                  <th className="py-1 font-medium text-left">مبلغ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.map((item) => {
                  const gross = item.unitPrice * item.quantity;
                  const net = Math.round(gross * (1 - item.discountPercent / 100));
                  return (
                    <tr key={item.productId}>
                      <td className="py-1.5 pl-2">
                        <div className="font-medium">{item.name}</div>
                        <div className="text-[10px] text-slate-400">
                          فی {item.unitPrice.toLocaleString('fa-IR')}
                          {item.discountPercent > 0 ? ` (${item.discountPercent}٪ تخفیف)` : ''}
                        </div>
                      </td>
                      <td className="py-1.5 text-center whitespace-nowrap">
                        {item.quantity.toLocaleString('fa-IR')} {item.unit}
                      </td>
                      <td className="py-1.5 text-left whitespace-nowrap font-semibold">
                        {net.toLocaleString('fa-IR')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="border-t border-dashed border-slate-300 pt-2.5 space-y-1">
              <div className="flex justify-between">
                <span>جمع کل:</span>
                <span>{formatToman(invoice.subtotal)}</span>
              </div>
              {invoice.totalDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>سود شما از تخفیف:</span>
                  <span>{formatToman(invoice.totalDiscount)}</span>
                </div>
              )}
              {invoice.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span>مالیات ({invoice.taxPercent}٪):</span>
                  <span>{formatToman(invoice.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold pt-1 border-t border-slate-200">
                <span>مبلغ پرداختی:</span>
                <span>{formatToman(invoice.payableTotal)}</span>
              </div>
              <div className="text-[11px] text-slate-500 pt-1">
                روش پرداخت:{' '}
                {invoice.payment.method === 'card'
                  ? 'کارت‌خوان'
                  : invoice.payment.method === 'cash'
                    ? `نقدی (برگشتی: ${formatToman(invoice.payment.changeAmount)})`
                    : 'ترکیبی کارت و نقد'}
              </div>
            </div>

            <div className="text-center text-[11px] text-slate-400 pt-2 border-t border-dashed border-slate-200">
              از خرید شما سپاسگزاریم
            </div>
          </div>
        </div>

        <div className="p-4 bg-white border-t border-slate-200 flex gap-2.5">
          <button
            type="button"
            onClick={onPrint}
            className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>چاپ قبض</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
          >
            مشتری بعدی
          </button>
        </div>
      </div>
    </div>
  );
}
