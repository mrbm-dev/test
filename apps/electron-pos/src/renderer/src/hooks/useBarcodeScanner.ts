import { useEffect, useRef } from 'react';
import { normalizeDigits } from '../utils/cartLogic';

interface UseBarcodeScannerOptions {
  enabled: boolean;
  onScan: (barcode: string) => void;
  /** حداکثر فاصله زمانی بین دو کاراکتر اسکنر سخت‌افزاری (میلی‌ثانیه) */
  maxInterKeyDelayMs?: number;
  /** حداقل طول بارکد معتبر */
  minLength?: number;
}

/**
 * شنونده سراسری برای دستگاه بارکدخوان (USB HID Keyboard-Wedge)
 * دستگاه‌های بارکدخوان کاراکترها را با سرعت بالا تایپ کرده و در انتها Enter می‌زنند.
 * اگر کاربر در حال تایپ معمولی داخل یک input دیگر (مثلاً سرچ) باشد، تایپ او را مختل نمی‌کند.
 */
export function useBarcodeScanner({
  enabled,
  onScan,
  maxInterKeyDelayMs = 60,
  minLength = 4
}: UseBarcodeScannerOptions): void {
  const bufferRef = useRef<string>('');
  const lastKeyTimeRef = useRef<number>(0);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!enabled) {
      bufferRef.current = '';
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isDedicatedBarcodeInput = target?.dataset?.barcodeInput === 'true';
      const isTypingInOtherField =
        !isDedicatedBarcodeInput &&
        (target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.isContentEditable);

      // اگر کاربر در فیلد اختصاصی بارکد است، فرم خود فیلد Enter را مدیریت می‌کند
      if (isDedicatedBarcodeInput) {
        return;
      }

      const now = performance.now();
      const delta = now - lastKeyTimeRef.current;

      if (event.key === 'Enter') {
        const scanned = normalizeDigits(bufferRef.current).trim();
        const looksLikeScanner =
          scanned.length >= minLength && delta <= maxInterKeyDelayMs * 2;
        bufferRef.current = '';
        lastKeyTimeRef.current = 0;

        if (looksLikeScanner && !isTypingInOtherField) {
          event.preventDefault();
          onScanRef.current(scanned);
        }
        return;
      }

      // اگر داخل input دیگری (مثل سرچ بدون بارکد) تایپ معمولی انجام می‌شود، بافر نکن
      if (isTypingInOtherField) {
        bufferRef.current = '';
        return;
      }

      if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
        if (delta > maxInterKeyDelayMs) {
          bufferRef.current = '';
        }
        bufferRef.current += event.key;
        lastKeyTimeRef.current = now;
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [enabled, maxInterKeyDelayMs, minLength]);
}
