import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Info,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type {
  AgroWeatherData,
  AiAdvisoryResponse,
  Farm,
  FarmOperation,
  NdviAnalysisResult,
  NewsArticle,
} from '../types';
import { BUILTIN_NEWS_ARTICLES } from '../data/builtinNewsAndVideos';
import { formatJalaliShort } from '../utils/jalali';

interface AiAdvisoryPanelProps {
  farm: Farm | null;
  operations: FarmOperation[];
  weather: AgroWeatherData | null;
  ndviData: NdviAnalysisResult | null;
  recentNews?: NewsArticle[];
}

export const AiAdvisoryPanel: React.FC<AiAdvisoryPanelProps> = ({
  farm,
  operations,
  weather,
  ndviData,
  recentNews,
}) => {
  const [data, setData] = useState<AiAdvisoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateAdvisory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headlines = (recentNews && recentNews.length > 0 ? recentNews : BUILTIN_NEWS_ARTICLES)
        .slice(0, 4)
        .map((n) => n.title);

      const res = await fetch('/api/ai/advisory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          farm,
          operations,
          weather,
          ndvi: ndviData
            ? {
                currentMeanNdvi: ndviData.currentMeanNdvi,
                uniformityScore: ndviData.uniformityScore,
              }
            : null,
          newsHeadlines: headlines,
        }),
      });

      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || 'خطا در دریافت توصیه‌های فنی.');
      }

      const json = (await res.json()) as AiAdvisoryResponse;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در تحلیل توصیه فنی.');
    } finally {
      setLoading(false);
    }
  }, [farm, operations, weather, ndviData, recentNews]);

  useEffect(() => {
    generateAdvisory();
  }, [generateAdvisory]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              توصیه‌های فنی هوشمند مزرعه (داشبورد شخصی)
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            تحلیل یکپارچه بر پایه مشخصات مزرعه، داده‌های لحظه‌ای هواشناسی، شاخص سبزینگی NDVI و اخبار روز جهاد کشاورزی
          </p>
        </div>

        <button
          type="button"
          onClick={generateAdvisory}
          disabled={loading}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'در حال تحلیل...' : 'به‌روزرسانی توصیه‌ها'}</span>
        </button>
      </div>

      {/* Server API Key Configuration Notice (when blank, no key input rendered in UI) */}
      {data?.needsApiKey && (
        <div className="rounded-xl border border-amber-300/70 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex items-start gap-3">
          <Cpu className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
            <div className="font-bold">
              حالت فعلی: موتور قواعد تخصصی زراعی (جای کلید API هوش مصنوعی در تنظیمات سرور خالی است)
            </div>
            <p>
              برای اتصال کامل به مدل زبانی Gemini، کافی است مقدار <code className="font-mono-tabular font-bold">GEMINI_API_KEY</code> را در فایل <code className="font-mono-tabular font-bold">.env</code> یا بخش Secrets سرور وارد کنید. تا پیش از آن، تحلیل‌های هوشمند بر اساس قوانین مهندسی کشاورزی با داده‌های زنده مزرعه تولید می‌شوند.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-4">
          {/* Executive Summary */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-2">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {data.mode === 'gemini' ? 'تولیدشده با هوش مصنوعی Gemini' : 'تحلیل موتور هوشمند کشاورزی'} · {formatJalaliShort(data.generatedAt)}
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
              {data.summary}
            </h2>
            {data.newsConnection && (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
                {data.newsConnection}
              </p>
            )}
          </div>

          {/* Advisories Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.advisories.map((adv, index) => {
              const isHigh = adv.priority === 'high';
              const isMed = adv.priority === 'medium';
              return (
                <div
                  key={`${adv.title}_${index}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {adv.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isHigh
                          ? 'text-rose-600 dark:text-rose-400'
                          : isMed
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-sky-600 dark:text-sky-400'
                      }`}
                    >
                      {isHigh ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : isMed ? (
                        <Info className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isHigh ? 'اولویت بالا' : isMed ? 'اقدام توصیه‌شده' : 'اطلاع‌رسانی'}
                      </span>
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {adv.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {adv.actionText}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
