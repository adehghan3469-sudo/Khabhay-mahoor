import React, { useState } from 'react';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from 'firebase/auth';
import { Sprout, Sun, Moon, ShieldCheck, Layers, CloudSun, LogIn } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

interface AuthGateProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ theme, onToggleTheme }) => {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setError('پنجره ورود گوگل بسته شد.');
      } else if (msg.includes('popup-blocked')) {
        setError('مرورگر پنجره ورود را مسدود کرد.');
      } else {
        setError('ورود با گوگل در این شبکه ممکن نیست. از ایمیل و رمز استفاده کنید.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        if (password.length < 6) {
          setError('رمز باید حداقل ۶ کاراکتر باشد.');
          setLoading(false);
          return;
        }
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code.includes('email-already-in-use')) setError('این ایمیل قبلاً ثبت شده. وارد شوید.');
      else if (code.includes('invalid-email')) setError('ایمیل معتبر نیست.');
      else if (code.includes('user-not-found') || code.includes('wrong-password') || code.includes('invalid-credential'))
        setError('ایمیل یا رمز اشتباه است.');
      else if (code.includes('weak-password')) setError('رمز خیلی ضعیف است.');
      else setError('خطا در ورود. اتصال اینترنت را بررسی کنید.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="h-16 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <Sprout className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <span className="text-lg font-bold tracking-tight">ماهورجان</span>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700"
          aria-label="تغییر تم"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-2xl font-bold">ورود به سامانه ماهورجان</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              با ایمیل وارد شوید یا حساب جدید بسازید
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`flex-1 py-2 text-sm rounded-lg font-medium ${
                  mode === 'login'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                }`}
              >
                ورود
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`flex-1 py-2 text-sm rounded-lg font-medium ${
                  mode === 'register'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                }`}
              >
                ثبت‌نام
              </button>
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              <div>
                <label className="text-xs text-slate-500 mb-1 block">ایمیل</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  placeholder="name@example.com"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 mb-1 block">رمز عبور</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  placeholder="حداقل ۶ کاراکتر"
                  dir="ltr"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {loading ? 'لطفاً صبر کنید...' : mode === 'login' ? 'ورود' : 'ساخت حساب'}
              </button>
            </form>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-700" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-2 bg-white dark:bg-slate-900 text-slate-400">یا</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-3 px-4 text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>ورود با گوگل (ممکن است در ایران کار نکند)</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-xs text-slate-500">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
              <Layers className="w-4 h-4 mx-auto mb-1 text-emerald-600" />
              ترسیم مزرعه
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
              <CloudSun className="w-4 h-4 mx-auto mb-1 text-sky-600" />
              هواشناسی
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
              <ShieldCheck className="w-4 h-4 mx-auto mb-1 text-amber-600" />
              پایش NDVI
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
