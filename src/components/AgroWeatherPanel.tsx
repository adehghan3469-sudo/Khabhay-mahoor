import React, { useState } from 'react';
import {
  Wind,
  Droplets,
  Thermometer,
  Sun,
  Cloud,
  CloudSun,
  CloudRain,
  CloudLightning,
  Snowflake,
  CloudFog,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  RefreshCw,
  MapPin,
  Search,
} from 'lucide-react';
import type { AgroWeatherData, Farm } from '../types';
import {
  formatJalaliShort,
  formatJalaliWeekday,
  toPersianDigits,
} from '../utils/jalali';

export interface WeatherRegionPreset {
  id: string;
  name: string;
  province: string;
  lat: number;
  lng: number;
}

export const IRAN_AGRI_REGIONS: WeatherRegionPreset[] = [
  { id: 'qazvin', name: 'دشت قزوین', province: 'قزوین', lat: 36.2688, lng: 50.0041 },
  { id: 'rafsanjan', name: 'رفسنجان', province: 'کرمان', lat: 30.4067, lng: 55.9939 },
  { id: 'mashhad', name: 'مشهد', province: 'خراسان رضوی', lat: 36.2605, lng: 59.6168 },
  { id: 'shiraz', name: 'شیراز و مرودشت', province: 'فارس', lat: 29.5918, lng: 52.5837 },
  { id: 'ahvaz', name: 'اهواز و خوزستان', province: 'خوزستان', lat: 31.3183, lng: 48.6706 },
  { id: 'isfahan', name: 'اصفهان', province: 'اصفهان', lat: 32.6546, lng: 51.668 },
  { id: 'tabriz', name: 'تبریز', province: 'آذربایجان شرقی', lat: 38.0962, lng: 46.2738 },
  { id: 'urmia', name: 'ارومیه', province: 'آذربایجان غربی', lat: 37.5527, lng: 45.0761 },
  { id: 'gorgan', name: 'گرگان و دشت گرگان', province: 'گلستان', lat: 36.8427, lng: 54.4439 },
  { id: 'sari', name: 'ساری و مازندران', province: 'مازندران', lat: 36.5633, lng: 53.0601 },
  { id: 'kermanshah', name: 'کرمانشاه', province: 'کرمانشاه', lat: 34.3142, lng: 47.065 },
  { id: 'yazd', name: 'یزد', province: 'یزد', lat: 31.8974, lng: 54.3569 },
];

export interface RegionalWeatherTarget {
  mode: 'farm' | 'region';
  label: string;
  subLabel: string;
  lat: number;
  lng: number;
}

interface AgroWeatherPanelProps {
  farm: Farm | null;
  weather: AgroWeatherData | null;
  loading: boolean;
  error: string | null;
  activeTarget: RegionalWeatherTarget;
  onSelectTarget: (target: RegionalWeatherTarget) => void;
  onRefresh: () => void;
}

function sprayStatusDisplay(status: 'optimal' | 'caution' | 'unsafe') {
  if (status === 'optimal') {
    return {
      label: 'مناسب سمپاشی',
      textColor: 'text-emerald-700 dark:text-emerald-400',
      surface: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900',
      icon: CheckCircle2,
    };
  }
  if (status === 'caution') {
    return {
      label: 'احتیاط در سمپاشی',
      textColor: 'text-amber-700 dark:text-amber-400',
      surface: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900',
      icon: AlertTriangle,
    };
  }
  return {
    label: 'نامناسب برای سمپاشی',
    textColor: 'text-rose-700 dark:text-rose-400',
    surface: 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900',
    icon: ShieldAlert,
  };
}

function decodeWeatherCode(code: number): {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
} {
  if (code === 0) {
    return { label: 'صاف و آفتابی', icon: Sun, iconColor: 'text-amber-500' };
  }
  if (code === 1 || code === 2) {
    return { label: 'کمی تا نیمه‌ابری', icon: CloudSun, iconColor: 'text-amber-500' };
  }
  if (code === 3) {
    return { label: 'ابری کامل', icon: Cloud, iconColor: 'text-slate-500 dark:text-slate-400' };
  }
  if (code === 45 || code === 48) {
    return { label: 'مه‌آلود', icon: CloudFog, iconColor: 'text-slate-400' };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: 'بارندگی', icon: CloudRain, iconColor: 'text-sky-600 dark:text-sky-400' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: 'بارش برف', icon: Snowflake, iconColor: 'text-sky-400' };
  }
  if (code >= 95) {
    return { label: 'رگبار و رعدوبرق', icon: CloudLightning, iconColor: 'text-amber-600' };
  }
  return { label: 'متغیر', icon: CloudSun, iconColor: 'text-slate-500' };
}

function windDirectionLabel(deg: number): string {
  const dirs = ['شمال', 'شمال‌شرق', 'شرق', 'جنوب‌شرق', 'جنوب', 'جنوب‌غرب', 'غرب', 'شمال‌غرب'];
  const idx = Math.round(((deg % 360) / 45)) % 8;
  return dirs[idx];
}

export const AgroWeatherPanel: React.FC<AgroWeatherPanelProps> = ({
  farm,
  weather,
  loading,
  error,
  activeTarget,
  onSelectTarget,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<
    Array<{ id: string; name: string; region: string; lat: number; lng: number }>
  >([]);

  const handleSearchCity = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchError('نام شهر یا منطقه را حداقل با ۲ حرف وارد کنید.');
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/weather/search?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as {
        results?: Array<{ id: string; name: string; region: string; lat: number; lng: number }>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'جستجوی منطقه انجام نشد.');
      }
      if (!data.results || data.results.length === 0) {
        setSearchResults([]);
        setSearchError('نتیجه‌ای با این نام یافت نشد. می‌توانید از فهرست مناطق زیر انتخاب کنید.');
      } else {
        setSearchResults(data.results);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'خطا در جستجوی منطقه.');
    } finally {
      setSearching(false);
    }
  };

  const renderLocationSelector = () => (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            هواشناسی کل منطقه، مزرعه و پیش‌بینی هفتگی
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            وضعیت لحظه‌ای، ساعات طلایی سمپاشی و پیش‌بینی ۷ روزه برای مزرعه شما یا هر شهر و منطقه کشاورزی ایران
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>بروزرسانی ایستگاه اقلیمی</span>
        </button>
      </div>

      {/* Farm vs Regional Search Bar */}
      <div className="flex flex-col md:flex-row gap-2.5">
        {farm && (
          <button
            type="button"
            onClick={() =>
              onSelectTarget({
                mode: 'farm',
                label: farm.name,
                subLabel: `${farm.region} · محصول ${farm.cropType}`,
                lat: farm.centroid.lat,
                lng: farm.centroid.lng,
              })
            }
            className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              activeTarget.mode === 'farm'
                ? 'bg-emerald-700 text-white'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-600'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>مزرعه فعال: {farm.name}</span>
          </button>
        )}

        <form onSubmit={handleSearchCity} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نام شهر یا منطقه (مثلاً همدان، دزفول، نیشابور، جیرفت)..."
              className="w-full min-h-[42px] pr-9 pl-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="min-h-[42px] px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {searching ? 'در حال جستجو...' : 'جستجوی منطقه'}
          </button>
        </form>
      </div>

      {searchError && (
        <p className="text-xs text-amber-700 dark:text-amber-400">{searchError}</p>
      )}

      {searchResults.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            نتایج جستجو:
          </span>
          {searchResults.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTarget({
                  mode: 'region',
                  label: item.name,
                  subLabel: item.region || 'ایستگاه منطقه‌ای',
                  lat: item.lat,
                  lng: item.lng,
                });
                setSearchResults([]);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
            >
              {item.name} {item.region ? `(${item.region})` : ''}
            </button>
          ))}
        </div>
      )}

      {/* Quick Regional Presets across Iran */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 ml-1">
          مناطق منتخب:
        </span>
        {IRAN_AGRI_REGIONS.map((reg) => {
          const isSelected =
            activeTarget.mode === 'region' &&
            Math.abs(activeTarget.lat - reg.lat) < 0.01 &&
            Math.abs(activeTarget.lng - reg.lng) < 0.01;
          return (
            <button
              key={reg.id}
              type="button"
              onClick={() =>
                onSelectTarget({
                  mode: 'region',
                  label: reg.name,
                  subLabel: `استان ${reg.province}`,
                  lat: reg.lat,
                  lng: reg.lng,
                })
              }
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isSelected
                  ? 'bg-emerald-700 text-white'
                  : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-600'
              }`}
            >
              {reg.name}
            </button>
          );
        })}
      </div>
    </div>
  );

  if (loading && !weather) {
    return (
      <div className="space-y-4">
        {renderLocationSelector()}
        <div className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !weather) {
    return (
      <div className="space-y-4">
        {renderLocationSelector()}
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 p-6 flex items-center justify-between gap-4">
          <p className="text-sm text-rose-700 dark:text-rose-300">
            {error || 'دریافت داده‌های هواشناسی کشاورزی انجام نشد.'}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      </div>
    );
  }

  const sprayInfo = sprayStatusDisplay(weather.advisories.sprayingStatus);
  const SprayIcon = sprayInfo.icon;
  const currentCond = decodeWeatherCode(weather.current.weatherCode);
  const CurrentCondIcon = currentCond.icon;

  return (
    <div className="space-y-5">
      {renderLocationSelector()}

      {/* Active Station Summary Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-center shrink-0">
            <CurrentCondIcon className={`w-6 h-6 ${currentCond.iconColor}`} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-extrabold text-slate-900 dark:text-white">
                {activeTarget.label}
              </span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {currentCond.label}
              </span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums flex flex-wrap items-center gap-1.5">
              <span>{activeTarget.subLabel}</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="font-mono-tabular">
                {weather.location.lat.toFixed(3)}, {weather.location.lng.toFixed(3)}
              </span>
              {typeof weather.location.elevation === 'number' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>ارتفاع {toPersianDigits(Math.round(weather.location.elevation))} متر</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>جهت باد: {windDirectionLabel(weather.current.windDirection)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-5 tabular-nums">
          <div className="text-left">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">دمای فعلی</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {toPersianDigits(weather.current.temperature)}°C
            </div>
          </div>
          <div className="text-left">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">رطوبت نسبی</div>
            <div className="text-2xl font-extrabold text-sky-700 dark:text-sky-400">
              {toPersianDigits(weather.current.humidity)}٪
            </div>
          </div>
        </div>
      </div>

      {/* 7-Day Jalali Regional & Agro Weekly Forecast Table (Prominent) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              پیش‌بینی هواشناسی هفتگی منطقه · {activeTarget.label} (تقویم شمسی)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              پایش دمای کمینه و بیشینه، وضعیت آسمان، احتمال بارندگی، باد، تبخیر و تعرق و دمای خاک طی ۷ روز آینده
            </p>
          </div>
          <CloudRain className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-semibold">روز و تاریخ شمسی</th>
                <th className="py-3 px-4 font-semibold">وضعیت جوی</th>
                <th className="py-3 px-4 font-semibold">دما (کمینه / بیشینه)</th>
                <th className="py-3 px-4 font-semibold">بارش و احتمال</th>
                <th className="py-3 px-4 font-semibold">حداکثر باد</th>
                <th className="py-3 px-4 font-semibold">ET0</th>
                <th className="py-3 px-4 font-semibold">GDD روزانه</th>
                <th className="py-3 px-4 font-semibold">دمای خاک ۶ سانت</th>
                <th className="py-3 px-4 font-semibold">وضعیت سمپاشی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {weather.daily.map((day, index) => {
                const st = sprayStatusDisplay(day.sprayStatus);
                const cond = decodeWeatherCode(day.weatherCode);
                const DayIcon = cond.icon;
                return (
                  <tr
                    key={day.date}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-900 dark:text-white tabular-nums">
                      {index === 0 ? 'امروز' : formatJalaliWeekday(day.date)} · {formatJalaliShort(day.date)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                        <DayIcon className={`w-4 h-4 ${cond.iconColor}`} />
                        <span>{cond.label}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                      <span className="text-sky-700 dark:text-sky-400">{toPersianDigits(day.tempMin)}°</span>
                      {' / '}
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">{toPersianDigits(day.tempMax)}°</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                      {toPersianDigits(day.precipSum)} mm · {toPersianDigits(day.precipProbMax)}٪
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                      {toPersianDigits(day.windSpeedMax)} km/h
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                      {toPersianDigits(day.et0)} mm
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                      +{toPersianDigits(day.gdd)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-slate-700 dark:text-slate-300">
                      {toPersianDigits(day.soilTemp6cm)}°C
                    </td>
                    <td className={`py-3 px-4 whitespace-nowrap font-semibold ${st.textColor}`}>
                      {st.label}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Spraying Window & Agro-Risk Advisory Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`lg:col-span-2 rounded-xl border p-4 ${sprayInfo.surface}`}>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className={`flex items-center gap-2 text-sm font-bold ${sprayInfo.textColor}`}>
                <SprayIcon className="w-4 h-4 shrink-0" />
                <span>پنجره سمپاشی اکنون: {sprayInfo.label}</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {weather.advisories.sprayingReason}
              </p>
            </div>
            <div className="text-left text-xs tabular-nums text-slate-700 dark:text-slate-300 shrink-0 space-y-0.5">
              <div>باد: {toPersianDigits(weather.current.windSpeed)} km/h</div>
              <div>تندباد: {toPersianDigits(weather.current.windGusts)} km/h</div>
              <div>رطوبت: {toPersianDigits(weather.current.humidity)}٪</div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            هشدارهای تنش اقلیمی ۷۲ ساعت آینده
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">خطر سرمازدگی (&le; ۲°C):</span>
              <span
                className={`font-semibold ${
                  weather.advisories.frostRisk
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {weather.advisories.frostRisk ? 'هشدار فعال' : 'ایمن'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">تنش گرمایی (&ge; ۳۵°C):</span>
              <span
                className={`font-semibold ${
                  weather.advisories.heatStressRisk
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {weather.advisories.heatStressRisk ? 'احتمال تنش' : 'نرمال'}
              </span>
            </div>
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">کسری آب ۳ روزه (ET0 - بارش):</span>
              <span className="font-semibold text-sky-700 dark:text-sky-400">
                {toPersianDigits(weather.advisories.irrigationNeedMm)} میلی‌متر
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Key Agro-Meteorology Telemetry Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>دمای هوا و نقطه شبنم</span>
            <Thermometer className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toPersianDigits(weather.current.temperature)}°C
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            نقطه شبنم: {toPersianDigits(weather.current.dewPoint)}°C
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>تبخیر و تعرق مرجع (ET0)</span>
            <Droplets className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toPersianDigits(weather.current.et0Today)}{' '}
            <span className="text-xs font-normal text-slate-400">mm/day</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            رطوبت نسبی هوا: {toPersianDigits(weather.current.humidity)}٪
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>درجه-روز رشد تجمعی (GDD)</span>
            <Sun className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toPersianDigits(weather.advisories.cumulativeGdd)}{' '}
            <span className="text-xs font-normal text-slate-400">GDD</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {farm ? `از کاشت (${formatJalaliShort(farm.plantingDate)})` : `دمای پایه ${toPersianDigits(weather.advisories.baseTempC)}°C`}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>تابش خورشیدی و باد</span>
            <Wind className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {toPersianDigits(weather.current.solarRadiation)}{' '}
            <span className="text-xs font-normal text-slate-400">W/m²</span>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            سرعت باد: {toPersianDigits(weather.current.windSpeed)} km/h
          </div>
        </div>
      </div>

      {/* Soil Temperature & Moisture Profile Across Depths */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            پروفیل دمای خاک در عمق ریشه
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">سطح خاک (۰ سانتی‌متر)</span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {toPersianDigits(weather.current.soilTemp0cm)} °C
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">عمق بستر بذر (۶ سانتی‌متر)</span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {toPersianDigits(weather.current.soilTemp6cm)} °C
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">عمق توسعه ریشه (۱۸ سانتی‌متر)</span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {toPersianDigits(weather.current.soilTemp18cm)} °C
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            رطوبت حجمی خاک (پایش نیاز آبیاری)
          </h3>
          <div className="space-y-3 pt-1">
            {[
              { label: 'لایه سطحی (۰ تا ۱ سانتی‌متر)', val: weather.current.soilMoisture0_1 },
              { label: 'لایه بستر بذر (۱ تا ۳ سانتی‌متر)', val: weather.current.soilMoisture1_3 },
              { label: 'منطقه ریشه فعال (۳ تا ۹ سانتی‌متر)', val: weather.current.soilMoisture3_9 },
            ].map((layer) => (
              <div key={layer.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">{layer.label}</span>
                  <span className="font-mono-tabular font-semibold text-sky-700 dark:text-sky-400">
                    {toPersianDigits(layer.val)}٪
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-600 dark:bg-sky-500 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(4, layer.val * 2))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 24-Hour Spraying Windows Timeline */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            ساعات طلایی سمپاشی و محلول‌پاشی (۲۴ ساعت آینده)
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ارزیابی بر اساس باد، تندباد، رطوبت و بارش
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2">
          {weather.hourlySpraying.map((slot) => {
            const st = sprayStatusDisplay(slot.status);
            return (
              <div
                key={slot.time}
                className={`rounded-lg border p-2 text-center space-y-1 ${st.surface}`}
              >
                <div className="text-xs font-mono-tabular font-bold text-slate-900 dark:text-white">
                  {toPersianDigits(slot.hourLabel)}
                </div>
                <div className={`text-[11px] font-semibold ${st.textColor}`}>
                  {slot.status === 'optimal' ? 'مناسب' : slot.status === 'caution' ? 'احتیاط' : 'نامناسب'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                  {toPersianDigits(slot.windSpeed)} km/h
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {toPersianDigits(slot.temp)}°
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
