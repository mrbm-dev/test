import { useState, type FormEvent } from 'react';
import { Store, Lock, User, Settings2, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import type { AuthSession } from '@taraz/shared';
import type { ApiSettings } from '../services/posStorage';
import { loginRequest } from '../services/apiClient';

interface LoginScreenProps {
  apiSettings: ApiSettings;
  onUpdateApiSettings: (settings: ApiSettings) => Promise<void>;
  onLoginSuccess: (session: AuthSession) => void;
}

export function LoginScreen({
  apiSettings,
  onUpdateApiSettings,
  onLoginSuccess
}: LoginScreenProps) {
  const [username, setUsername] = useState('cashier1');
  const [password, setPassword] = useState('1234');
  const [showSettings, setShowSettings] = useState(false);
  const [mode, setMode] = useState<'mock' | 'api'>(apiSettings.mode);
  const [baseUrl, setBaseUrl] = useState(apiSettings.baseUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const nextSettings: ApiSettings = { mode, baseUrl };
      if (mode !== apiSettings.mode || baseUrl !== apiSettings.baseUrl) {
        await onUpdateApiSettings(nextSettings);
      }
      const session = await loginRequest({ username, password }, nextSettings);
      onLoginSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطای غیرمنتظره در ورود');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden">
        <div className="bg-emerald-600 px-6 py-7 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
              <Store className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">صندوق فروشگاهی تراز</h1>
              <p className="text-emerald-100 text-xs mt-0.5">سیستم یکپارچه انبار و فروش خرده‌فروشی</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition cursor-pointer"
            title="تنظیمات اتصال سرور"
          >
            <Settings2 className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {showSettings && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-sm">
              <div className="font-semibold text-slate-700">تنظیمات منبع داده</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('mock')}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition cursor-pointer ${
                    mode === 'mock'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  حالت آزمایشی (Mock)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('api')}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition cursor-pointer ${
                    mode === 'api'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  اتصال به سرور (API)
                </button>
              </div>
              {mode === 'api' && (
                <div>
                  <label className="block text-xs text-slate-500 mb-1">آدرس پایه API</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder="http://localhost:4000/api"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-rose-700 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                نام کاربری صندوقدار
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition text-left"
                  placeholder="cashier1"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">رمز عبور</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition text-left"
                  placeholder="••••"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-semibold shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>در حال ورود و دریافت اطلاعات...</span>
              </>
            ) : (
              <span>ورود به صندوق فروش</span>
            )}
          </button>

          {mode === 'mock' && (
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3.5 text-xs text-emerald-900 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>حالت آزمایشی فعال است</span>
              </div>
              <p className="text-emerald-800/90">
                کاربر آزمایشی: <code className="font-mono font-bold">cashier1</code> یا{' '}
                <code className="font-mono font-bold">manager</code> — رمز:{' '}
                <code className="font-mono font-bold">1234</code>
              </p>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
