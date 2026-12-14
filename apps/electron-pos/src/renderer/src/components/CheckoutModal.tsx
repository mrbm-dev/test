import { useEffect, useState } from 'react';
import { CreditCard, Banknote, Split, Check, X, Phone } from 'lucide-react';
import type { InvoicePayment, PaymentMethod } from '@taraz/shared';
import { formatToman, normalizeDigits } from '../utils/cartLogic';

interface CheckoutModalProps {
  isOpen: boolean;
  payableTotal: number;
  onClose: () => void;
  onConfirm: (payment: InvoicePayment, customerPhone?: string) => void;
}

export function CheckoutModal({
  isOpen,
  payableTotal,
  onClose,
  onConfirm
}: CheckoutModalProps) {
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [receivedCashInput, setReceivedCashInput] = useState('');
  const [mixedCardInput, setMixedCardInput] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMethod('card');
      setReceivedCashInput(String(payableTotal));
      setMixedCardInput(String(Math.floor(payableTotal / 2)));
      setCustomerPhone('');
    }
  }, [isOpen, payableTotal]);

  if (!isOpen) return null;

  const receivedCash = Math.max(0, Number(normalizeDigits(receivedCashInput)) || 0);
  const mixedCard = Math.min(
    payableTotal,
    Math.max(0, Number(normalizeDigits(mixedCardInput)) || 0)
  );
  const mixedCashNeeded = Math.max(0, payableTotal - mixedCard);

  const changeAmount =
    method === 'cash'
      ? Math.max(0, receivedCash - payableTotal)
      : method === 'mixed'
        ? Math.max(0, receivedCash - mixedCashNeeded)
        : 0;

  const canConfirm =
    method === 'card' ||
    (method === 'cash' && receivedCash >= payableTotal) ||
    (method === 'mixed' && receivedCash >= mixedCashNeeded);

  const handleConfirm = () => {
    if (!canConfirm) return;
    const payment: InvoicePayment =
      method === 'card'
        ? {
            method: 'card',
            cardAmount: payableTotal,
            cashAmount: 0,
            receivedCash: 0,
            changeAmount: 0
          }
        : method === 'cash'
          ? {
              method: 'cash',
              cardAmount: 0,
              cashAmount: payableTotal,
              receivedCash,
              changeAmount
            }
          : {
              method: 'mixed',
              cardAmount: mixedCard,
              cashAmount: mixedCashNeeded,
              receivedCash,
              changeAmount
            };

    onConfirm(payment, customerPhone.trim() || undefined);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h2 className="font-bold text-lg">تسویه حساب و صدور فاکتور</h2>
            <p className="text-xs text-slate-300 mt-0.5">روش پرداخت مشتری را مشخص کنید</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Payable Banner */}
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center justify-between">
            <span className="text-sm font-medium text-emerald-900">مبلغ قابل پرداخت:</span>
            <span className="text-2xl font-extrabold text-emerald-700">
              {formatToman(payableTotal)}
            </span>
          </div>

          {/* Payment Method Tabs */}
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setMethod('card')}
              className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition cursor-pointer ${
                method === 'card'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <CreditCard className="w-5 h-5" />
              <span>کارت‌خوان (POS)</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod('cash')}
              className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition cursor-pointer ${
                method === 'cash'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Banknote className="w-5 h-5" />
              <span>پرداخت نقدی</span>
            </button>
            <button
              type="button"
              onClick={() => setMethod('mixed')}
              className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition cursor-pointer ${
                method === 'mixed'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Split className="w-5 h-5" />
              <span>ترکیبی (کارت + نقد)</span>
            </button>
          </div>

          {method === 'mixed' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600">
                مبلغ کشیده شده روی کارت‌خوان (تومان)
              </label>
              <input
                type="number"
                dir="ltr"
                value={mixedCardInput}
                onChange={(e) => setMixedCardInput(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-bold text-left focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <div className="text-xs text-slate-500">
                باقیمانده نقدی: <strong className="text-slate-800">{formatToman(mixedCashNeeded)}</strong>
              </div>
            </div>
          )}

          {(method === 'cash' || method === 'mixed') && (
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-600">
                مبلغ نقدی دریافت‌شده از مشتری (تومان)
              </label>
              <input
                type="number"
                dir="ltr"
                value={receivedCashInput}
                onChange={(e) => setReceivedCashInput(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-bold text-left focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <div className="flex flex-wrap gap-1.5">
                {[50000, 100000, 200000, 500000, 1000000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setReceivedCashInput(String(preset))}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    {preset.toLocaleString('fa-IR')}
                  </button>
                ))}
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 flex items-center justify-between text-sm">
                <span className="text-slate-600">باقی‌مانده برگشتی به مشتری:</span>
                <span className="font-bold text-emerald-700">{formatToman(changeAmount)}</span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              شماره موبایل مشتری (اختیاری — برای باشگاه مشتریان)
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                dir="ltr"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="09123456789"
                className="w-full pr-10 pl-4 py-2 rounded-xl border border-slate-300 text-sm text-left focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-50 cursor-pointer transition"
          >
            <Check className="w-5 h-5" />
            <span>ثبت نهایی فاکتور</span>
          </button>
        </div>
      </div>
    </div>
  );
}
