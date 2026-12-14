import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Plus, Tag, Barcode, PackageOpen } from 'lucide-react';
import type { Product } from '@taraz/shared';
import { formatToman, searchProducts } from '../utils/cartLogic';

interface QuickSearchModalProps {
  isOpen: boolean;
  products: Product[];
  initialOnlyWithoutBarcode?: boolean;
  onClose: () => void;
  onSelectProduct: (product: Product, quantity: number) => void;
}

export function QuickSearchModal({
  isOpen,
  products,
  initialOnlyWithoutBarcode = true,
  onClose,
  onSelectProduct
}: QuickSearchModalProps) {
  const [query, setQuery] = useState('');
  const [onlyWithoutBarcode, setOnlyWithoutBarcode] = useState(initialOnlyWithoutBarcode);
  const [selectedCategory, setSelectedCategory] = useState<string>('همه');
  const [activeIndex, setActiveIndex] = useState(0);
  const [qtyInput, setQtyInput] = useState<string>('1');
  const inputRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.isActive) set.add(p.category);
    }
    return ['همه', ...Array.from(set)];
  }, [products]);

  const results = useMemo(() => {
    return searchProducts(products, query, {
      onlyWithoutBarcode,
      category: selectedCategory
    });
  }, [products, query, onlyWithoutBarcode, selectedCategory]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setQtyInput('1');
      setOnlyWithoutBarcode(initialOnlyWithoutBarcode);
      setSelectedCategory('همه');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen, initialOnlyWithoutBarcode]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, onlyWithoutBarcode, selectedCategory]);

  if (!isOpen) return null;

  const parsedQty = Math.max(0.1, Number(qtyInput) || 1);

  const handleConfirmProduct = (product: Product) => {
    if (product.stock <= 0) return;
    const qtyToAdd = product.unit === 'کیلوگرم' ? parsedQty : Math.max(1, Math.round(parsedQty));
    onSelectProduct(product, qtyToAdd);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(results.length - 1, prev + 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
      return;
    }
    if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      handleConfirmProduct(results[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-start justify-center pt-12 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Header & Search Box */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-slate-800 font-bold">
              <Search className="w-5 h-5 text-emerald-600" />
              <span>جستجوی سریع کالا (محصولات بدون بارکد و فله)</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="نام کالا، کد SKU یا دسته‌بندی را تایپ کنید (مثلاً: نان، سیب، گوجه)..."
                className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-3 py-1.5">
              <span className="text-xs text-slate-500">تعداد / وزن:</span>
              <input
                type="number"
                step="0.25"
                min="0.1"
                dir="ltr"
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value)}
                className="w-16 text-center text-sm font-bold text-slate-800 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setOnlyWithoutBarcode((prev) => !prev)}
              className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer ${
                onlyWithoutBarcode
                  ? 'bg-amber-50 border-amber-400 text-amber-800'
                  : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Barcode className="w-4 h-4" />
              <span>{onlyWithoutBarcode ? 'فقط کالاهای بدون بارکد' : 'همه کالاها'}</span>
            </button>
          </div>

          {/* Categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
          {results.length === 0 ? (
            <div className="py-14 text-center text-slate-400 space-y-2">
              <PackageOpen className="w-10 h-10 mx-auto opacity-60" />
              <p className="text-sm">کالایی با این مشخصات یافت نشد.</p>
            </div>
          ) : (
            results.map((product, index) => {
              const isSelected = index === activeIndex;
              const outOfStock = product.stock <= 0;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => handleConfirmProduct(product)}
                  className={`w-full text-right px-4 py-3 rounded-2xl flex items-center justify-between gap-4 transition cursor-pointer disabled:opacity-50 ${
                    isSelected
                      ? 'bg-emerald-50 ring-1 ring-emerald-400'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        product.barcode === null
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Tag className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate flex items-center gap-2">
                        <span>{product.name}</span>
                        {product.barcode === null && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
                            بدون بارکد
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-3 mt-0.5">
                        <span>{product.category}</span>
                        <span>کد: {product.sku}</span>
                        <span>
                          موجودی: {product.stock.toLocaleString('fa-IR')} {product.unit}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-left">
                      <div className="font-bold text-slate-900 text-sm">
                        {formatToman(product.price)}
                      </div>
                      <div className="text-[11px] text-slate-400">هر {product.unit}</div>
                    </div>
                    <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                      <Plus className="w-4 h-4" />
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
          <span>با کلیدهای ↑ ↓ انتخاب و با Enter به فاکتور اضافه کنید</span>
          <span>ESC برای بستن</span>
        </div>
      </div>
    </div>
  );
}
