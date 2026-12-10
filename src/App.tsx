import { useCallback, useEffect, useState } from 'react';
import { fetchAgroWeather } from './services/weatherService';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  Sprout,
  Sun,
  Moon,
  LogOut,
  Plus,
  MapPin,
  CloudSun,
  ClipboardList,
  Satellite,
  Pentagon,
  Download,
  FileCode2,
  Megaphone,
  Camera,
  Newspaper,
  Film,
  Sparkles,
  Headphones,
  BookOpen,
} from 'lucide-react';
import { auth } from './firebase';
import {
  addFarmOperationInFirestore,
  createFarmInFirestore,
  deleteFarmInFirestore,
  deleteFarmOperationInFirestore,
  ensureUserProfile,
  loadFarmOperations,
  loadUserFarms,
  seedSampleFarmForUser,
  updateFarmPlantingDateInFirestore,
  updateFarmPolygonInFirestore,
} from './services/firestoreService';
import type {
  AgroWeatherData,
  Farm,
  FarmOperation,
  LatLngPoint,
  NdviAnalysisResult,
  OperationCategory,
  UserProfile,
} from './types';
import {
  calculateCentroid,
  calculatePolygonAreaHectares,
  calculatePolygonPerimeterMeters,
  ndviToColor,
} from './utils/geo';
import { formatJalaliLong, formatJalaliShort, toPersianDigits, todayIso } from './utils/jalali';
import { AuthGate } from './components/AuthGate';
import { SatelliteMap } from './components/SatelliteMap';
import { FarmFormModal } from './components/FarmFormModal';
import { MyFarmPanel } from './components/MyFarmPanel';
import {
  AgroWeatherPanel,
  IRAN_AGRI_REGIONS,
  type RegionalWeatherTarget,
} from './components/AgroWeatherPanel';
import { NdviMonitorPanel } from './components/NdviMonitorPanel';
import { ClassifiedAdsPanel } from './components/ClassifiedAdsPanel';
import { SocialFeedPanel } from './components/SocialFeedPanel';
import { NewsPortalPanel } from './components/NewsPortalPanel';
import { VideosPortalPanel } from './components/VideosPortalPanel';
import { AiAdvisoryPanel } from './components/AiAdvisoryPanel';
import { SupportOfficePanel } from './components/SupportOfficePanel';
import { GamesAndBooksPanel } from './components/GamesAndBooksPanel';
import type { NewsArticle } from './types';

type ActiveTab =
  | 'map'
  | 'myfarm'
  | 'weather'
  | 'ndvi'
  | 'ai'
  | 'ads'
  | 'social'
  | 'news'
  | 'videos'
  | 'games'
  | 'support';

type NavGroupId = 'farm' | 'weather' | 'news' | 'games' | 'market';

function getGroupForTab(tab: ActiveTab): NavGroupId {
  if (tab === 'weather') return 'weather';
  if (tab === 'news' || tab === 'social') return 'news';
  if (tab === 'games' || tab === 'videos') return 'games';
  if (tab === 'ads' || tab === 'support') return 'market';
  return 'farm';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('mahour_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firestoreOffline, setFirestoreOffline] = useState(false);

  const [farms, setFarms] = useState<Farm[]>([]);
  const [loadingFarms, setLoadingFarms] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);
  const [pendingAdCode, setPendingAdCode] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('ad');
    }
    return null;
  });
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('ad')) {
      return 'ads';
    }
    return 'map';
  });

  const [mapMode, setMapMode] = useState<'view' | 'draw' | 'edit'>('view');
  const [pendingPolygon, setPendingPolygon] = useState<LatLngPoint[] | null>(null);

  const [operations, setOperations] = useState<FarmOperation[]>([]);
  const [loadingOps, setLoadingOps] = useState(false);

  const [weather, setWeather] = useState<AgroWeatherData | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherTarget, setWeatherTarget] = useState<RegionalWeatherTarget>({
    mode: 'region',
    label: 'دهستان ماهور',
    subLabel: 'فارس · ممسنی',
    lat: 30.05,
    lng: 51.25,
  });

  const [ndviData, setNdviData] = useState<NdviAnalysisResult | null>(null);
  const [loadingNdvi, setLoadingNdvi] = useState(false);
  const [showNdviOverlay, setShowNdviOverlay] = useState(false);
  const [cachedNews, setCachedNews] = useState<NewsArticle[]>([]);

  // Sync dark class on html element
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('mahour_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setFirestoreOffline(false);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await ensureUserProfile(fbUser);
        setUser(profile);
        setFirestoreOffline(false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('offline') || msg.includes('unavailable')) {
          setFirestoreOffline(true);
          setUser({
            id: fbUser.uid,
            name: fbUser.displayName || fbUser.email?.split('@')[0] || 'کاربر ماهورجان',
            identifier: fbUser.email || '',
            officeRole: 'کشاورز / بهره‌بردار',
            createdAt: new Date().toISOString(),
          });
        } else {
          setUser(null);
        }
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const selectedFarm = farms.find((f) => f.id === selectedFarmId) || null;

  const refreshFarms = useCallback(async (uid: string) => {
    setLoadingFarms(true);
    try {
      const list = await loadUserFarms(uid);
      setFarms(list);
      setFirestoreOffline(false);
      setSelectedFarmId((prev) => {
        if (prev && list.some((f) => f.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('offline') || msg.includes('unavailable')) {
        setFirestoreOffline(true);
      } else {
        throw err;
      }
    } finally {
      setLoadingFarms(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      refreshFarms(user.id);
    } else if (!user) {
      setFarms([]);
      setSelectedFarmId(null);
      setOperations([]);
      setWeather(null);
      setNdviData(null);
    }
  }, [authReady, user, refreshFarms]);

  const loadWeatherForTarget = useCallback(
    async (target: RegionalWeatherTarget, _farmRef: Farm | null) => {
      setLoadingWeather(true);
      setWeatherError(null);
      try {
        const data = await fetchAgroWeather(target.lat, target.lng);
        setWeather(data);
      } catch (err) {
        setWeatherError(err instanceof Error ? err.message : 'خطا در دریافت هواشناسی');
      } finally {
        setLoadingWeather(false);
      }
    },
    []
  );

  const computeNdvi = useCallback(
    async (farm: Farm, ops: FarmOperation[], passDate?: string) => {
      setLoadingNdvi(true);
      try {
        const base = 0.35 + Math.min(0.4, farm.areaHectares * 0.01);
        const plantBoost = farm.plantingDate ? 0.1 : 0;
        const mean = Math.min(0.85, Math.max(0.15, base + plantBoost));
        const date = passDate || new Date().toISOString().slice(0, 10);
        const c = farm.centroid;
        const gridCells = [];
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            const v = Math.min(0.9, Math.max(0.1, mean + (i + j) * 0.02));
            gridCells.push({
              lat: c.lat + i * 0.001,
              lng: c.lng + j * 0.001,
              latStep: 0.001,
              lngStep: 0.001,
              ndvi: v,
            });
          }
        }
        
        const timeline = [-14, -7, 0].map((offset) => {
          const d = new Date(date + 'T12:00:00');
          d.setDate(d.getDate() + offset);
          const iso = d.toISOString().slice(0, 10);
          const m = Math.min(0.9, Math.max(0.1, mean + offset * 0.01));
          return {
            date: iso,
            meanNdvi: m,
            minNdvi: m - 0.08,
            maxNdvi: m + 0.08,
            cloudCover: 10,
            soilMoistureIndex: 0.4,
            operationIds: [] as string[],
          };
        });
        
          const computeNdvi = useCallback(
    async (farm: Farm, ops: FarmOperation[], passDate?: string) => {
      setLoadingNdvi(true);
      try {
        const res = await fetch('/api/ndvi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            polygon: farm.polygon,
            to: passDate,
          }),
        });

        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || 'خطا در دریافت سبزینگی ماهواره‌ای');
        }

        const timelineRaw = Array.isArray(payload.timeline) ? payload.timeline : [];
        const timeline = timelineRaw.map((t: any) => ({
          date: String(t.date),
          meanNdvi: Number(t.meanNdvi ?? 0),
          minNdvi: Number(t.minNdvi ?? 0),
          maxNdvi: Number(t.maxNdvi ?? 0),
          cloudCover: 0,
          soilMoistureIndex: 0,
          operationIds: [] as string[],
        }));

        const mean =
          typeof payload.currentMeanNdvi === 'number'
            ? payload.currentMeanNdvi
            : timeline.length
              ? timeline[timeline.length - 1].meanNdvi
              : 0;

        const selectedDate =
          passDate ||
          (timeline.length ? timeline[timeline.length - 1].date : new Date().toISOString().slice(0, 10));

        // شبکه ساده برای نمایش روی نقشه (بر اساس میانگین واقعی)
        const c = farm.centroid;
        const gridCells = [];
        for (let i = -1; i <= 1; i++) {
          for (let j = -1; j <= 1; j++) {
            gridCells.push({
              lat: c.lat + i * 0.001,
              lng: c.lng + j * 0.001,
              latStep: 0.001,
              lngStep: 0.001,
              ndvi: mean,
            });
          }
        }

        const result: NdviAnalysisResult = {
          farmId: farm.id,
          satelliteSource: payload.source || 'sentinel-2-l2a',
          resolutionMeters: 10,
          timeline,
          selectedDate,
          gridCells,
          operationImpacts: ops.slice(0, 5).map((op) => ({
            operationId: op.id,
            title: op.title,
            type: op.type,
            performedAt: op.performedAt,
            materialName: op.materialName,
            ndviBefore: mean,
            ndviAfter: mean,
            delta: 0,
            percentChange: 0,
            verdict: 'neutral' as const,
            summaryText: 'بر اساس داده واقعی Sentinel-2 (میانگین قطعه).',
          })),
          currentMeanNdvi: mean,
          uniformityScore: timeline.length
            ? Math.max(
                0,
                1 -
                  Math.abs(
                    (timeline[timeline.length - 1].maxNdvi || mean) -
                      (timeline[timeline.length - 1].minNdvi || mean)
                  )
              )
            : 0.5,
        };

        setNdviData(result);
      } catch (err) {
        console.error(err);
        // اگر ماهواره خطا داد، داده قبلی را نگه می‌داریم
      } finally {
        setLoadingNdvi(false);
      }
    },
    []
  );

  // Sync weather target automatically when selectedFarm changes
  useEffect(() => {
    if (selectedFarm) {
      setWeatherTarget({
        mode: 'farm',
        label: selectedFarm.name,
        subLabel: `${selectedFarm.region} · محصول ${selectedFarm.cropType}`,
        lat: selectedFarm.centroid.lat,
        lng: selectedFarm.centroid.lng,
      });
    }
  }, [selectedFarm?.id]);

  // Fetch regional or farm weather whenever weatherTarget changes (works even without farms)
  useEffect(() => {
    if (!authReady || !user) return;
    loadWeatherForTarget(weatherTarget, selectedFarm);
  }, [
    authReady,
    user?.id,
    weatherTarget.mode,
    weatherTarget.lat,
    weatherTarget.lng,
    selectedFarm?.id,
    loadWeatherForTarget,
  ]);

  // Load operations and NDVI when selectedFarm changes
  useEffect(() => {
    if (!selectedFarm || !user) {
      setOperations([]);
      setNdviData(null);
      return;
    }
    let cancelled = false;
    setLoadingOps(true);

    loadFarmOperations(selectedFarm.id, user.id)
      .then((ops) => {
        if (cancelled) return;
        setOperations(ops);
        computeNdvi(selectedFarm, ops);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('offline') || msg.includes('unavailable')) {
          setFirestoreOffline(true);
        }
        setOperations([]);
        computeNdvi(selectedFarm, []);
      })
      .finally(() => {
        if (!cancelled) setLoadingOps(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFarm?.id, user?.id, computeNdvi]);

  const handleLogout = async () => {
    await signOut(auth);
  };

  const handleSeedSample = async () => {
    if (!user || seedingSample) return;
    setSeedingSample(true);
    try {
      const sampleFarm = await seedSampleFarmForUser(user.id);
      setFarms((prev) => [sampleFarm, ...prev]);
      setSelectedFarmId(sampleFarm.id);
    } finally {
      setSeedingSample(false);
    }
  };

  const handleCreateFarm = async (payload: {
    name: string;
    region: string;
    cropType: string;
    cultivar: string;
    irrigationType: string;
    plantingDate: string;
    polygon: LatLngPoint[];
    centroid: LatLngPoint;
    areaHectares: number;
    perimeterMeters: number;
  }) => {
    if (!user) return;
    const newFarm = await createFarmInFirestore(user.id, payload);
    setFarms((prev) => [newFarm, ...prev]);
    setSelectedFarmId(newFarm.id);
    setPendingPolygon(null);
    setMapMode('view');
  };

  const handleUpdatePolygon = async (farmId: string, polygon: LatLngPoint[]) => {
    const centroid = calculateCentroid(polygon);
    const areaHectares = calculatePolygonAreaHectares(polygon);
    const perimeterMeters = calculatePolygonPerimeterMeters(polygon);

    await updateFarmPolygonInFirestore(
      farmId,
      polygon,
      centroid,
      areaHectares,
      perimeterMeters
    );

    const updatedFarm = farms.find((f) => f.id === farmId);
    if (updatedFarm) {
      const nextFarm: Farm = {
        ...updatedFarm,
        polygon,
        centroid,
        areaHectares,
        perimeterMeters,
        updatedAt: new Date().toISOString(),
      };
      setFarms((prev) => prev.map((f) => (f.id === farmId ? nextFarm : f)));
      loadWeatherForTarget(
        {
          mode: 'farm',
          label: nextFarm.name,
          subLabel: `${nextFarm.region} · محصول ${nextFarm.cropType}`,
          lat: nextFarm.centroid.lat,
          lng: nextFarm.centroid.lng,
        },
        nextFarm
      );
      computeNdvi(nextFarm, operations);
    }
  };

  const handleUpdatePlantingDate = async (isoDate: string) => {
    if (!selectedFarm) return;
    await updateFarmPlantingDateInFirestore(selectedFarm.id, isoDate);
    const nextFarm: Farm = {
      ...selectedFarm,
      plantingDate: isoDate,
      updatedAt: new Date().toISOString(),
    };
    setFarms((prev) => prev.map((f) => (f.id === selectedFarm.id ? nextFarm : f)));
    loadWeatherForTarget(weatherTarget, nextFarm);
    computeNdvi(nextFarm, operations);
  };

  const handleDeleteFarm = async (farmId: string) => {
    if (!user) return;
    await deleteFarmInFirestore(farmId, user.id);
    setFarms((prev) => {
      const next = prev.filter((f) => f.id !== farmId);
      setSelectedFarmId(next[0]?.id || null);
      return next;
    });
  };

  const handleAddOperation = async (op: {
    type: OperationCategory;
    title: string;
    materialName: string;
    dosage: string;
    performedAt: string;
    notes: string;
  }) => {
    if (!selectedFarm || !user) return;
    const createdOp = await addFarmOperationInFirestore(selectedFarm.id, user.id, op);
    const nextOps = [createdOp, ...operations].sort(
      (a, b) => new Date(b.performedAt).getTime() - new Date(a.performedAt).getTime()
    );
    setOperations(nextOps);

    let nextFarm = selectedFarm;
    if (op.type === 'planting') {
      nextFarm = { ...selectedFarm, plantingDate: createdOp.performedAt };
      setFarms((prev) => prev.map((f) => (f.id === selectedFarm.id ? nextFarm : f)));
    }
    computeNdvi(nextFarm, nextOps);
  };

  const handleDeleteOperation = async (opId: string) => {
    if (!selectedFarm) return;
    await deleteFarmOperationInFirestore(selectedFarm.id, opId);
    const nextOps = operations.filter((o) => o.id !== opId);
    setOperations(nextOps);
    computeNdvi(selectedFarm, nextOps);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-sm text-slate-500">
        در حال اتصال به حساب ابری ماهورجان...
      </div>
    );
  }

  if (!user) {
    return <AuthGate theme={theme} onToggleTheme={toggleTheme} />;
  }

  const activeGroup = getGroupForTab(activeTab);

  const navGroups: Array<{
    id: NavGroupId;
    label: string;
    shortLabel: string;
    defaultTab: ActiveTab;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'farm', label: 'مزرعه و نقشه', shortLabel: 'مزرعه', defaultTab: 'map', icon: MapPin },
    { id: 'weather', label: 'هواشناسی هفتگی', shortLabel: 'هواشناسی', defaultTab: 'weather', icon: CloudSun },
    { id: 'news', label: 'اخبار و شبکه', shortLabel: 'اخبار', defaultTab: 'news', icon: Newspaper },
    { id: 'games', label: 'بازی و داستان', shortLabel: 'بازی و کتاب', defaultTab: 'games', icon: BookOpen },
    { id: 'market', label: 'آگهی و دفتر فنی', shortLabel: 'بازار', defaultTab: 'ads', icon: Megaphone },
  ];

  const allWorkspaceTabs: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'map', label: 'نقشه و ترسیم', icon: MapPin },
    { id: 'myfarm', label: 'مزرعه من', icon: ClipboardList },
    { id: 'weather', label: 'هواشناسی منطقه و هفتگی', icon: CloudSun },
    { id: 'ndvi', label: 'پایش سبزینگی', icon: Satellite },
    { id: 'ai', label: 'مشاور هوشمند (AI)', icon: Sparkles },
    { id: 'news', label: 'اخبار و جهاد کشاورزی', icon: Newspaper },
    { id: 'social', label: 'استوری و پست‌ها', icon: Camera },
    { id: 'games', label: 'بازی، سرگرمی و ۶ کتاب داستان', icon: BookOpen },
    { id: 'videos', label: 'آموزش و ویدیوها', icon: Film },
    { id: 'ads', label: 'آگهی و بازار', icon: Megaphone },
    { id: 'support', label: 'دفتر فنی', icon: Headphones },
  ];

  const handleClearShortCode = () => {
    setPendingAdCode(null);
    if (typeof window !== 'undefined' && window.location.search.includes('ad=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col pb-14 md:pb-0">
      {/* Top Bar (3-zone contract) */}
      <header className="h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-6 sticky top-0 z-30">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('map');
          }}
          className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          <Sprout className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <span>ماهورجان</span>
        </a>

        {/* Zone 2: Primary Navigation Groups (5 single-line items) */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navGroups.map((grp) => {
            const isActive = activeGroup === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => setActiveTab(grp.defaultTab)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-emerald-700 dark:border-emerald-400 text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {grp.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Toggle + Primary CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="تغییر تم روشن و تیره"
            title={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('map');
              setMapMode('draw');
            }}
            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>مزرعه جدید</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Container */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-[1600px] w-full mx-auto">
        {/* Right Sidebar: Farmer Account & My Farms Selector (shown on mobile only on farm core views) */}
        <aside
          className={`w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-col ${
            activeTab !== 'map' && activeTab !== 'myfarm' && activeTab !== 'ndvi'
              ? 'hidden lg:flex'
              : 'flex'
          }`}
        >
          {/* Farmer Profile & Date */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                {formatJalaliLong(todayIso())}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="خروج از حساب کاربری"
              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Farm List */}
          <div className="p-4 flex-1 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                فهرست مزارع من ({toPersianDigits(farms.length)})
              </h2>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('map');
                  setMapMode('draw');
                }}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                + ترسیم قطعه
              </button>
            </div>

            {loadingFarms ? (
              <div className="space-y-2">
                <div className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : farms.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center space-y-2.5">
                <Pentagon className="w-6 h-6 mx-auto text-slate-400" />
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  هنوز مزرعه‌ای در حساب ابری خود ثبت نکرده‌اید. روی نقشه پلیگون بکشید یا یک مزرعه نمونه بارگذاری کنید.
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('map');
                      setMapMode('draw');
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
                  >
                    ترسیم مزرعه روی نقشه
                  </button>
                  <button
                    type="button"
                    onClick={handleSeedSample}
                    disabled={seedingSample}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                  >
                    {seedingSample ? 'در حال ایجاد...' : 'افزودن مزرعه نمونه قزوین'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {farms.map((f) => {
                  const selected = f.id === selectedFarmId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFarmId(f.id)}
                      className={`w-full text-right p-3 rounded-lg border transition-colors ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {f.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums flex items-center gap-1.5">
                        <span>{f.cropType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{toPersianDigits(f.areaHectares)} هکتار</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Farm Quick Telemetry Footer */}
          {selectedFarm && (
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="font-semibold text-slate-900 dark:text-white truncate">
                خلاصه وضعیت قطعه فعال
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 tabular-nums">
                <span>تاریخ کاشت:</span>
                <span>{formatJalaliShort(selectedFarm.plantingDate)}</span>
              </div>
              {weather && (
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>پنجره سمپاشی:</span>
                  <span
                    className={`font-semibold ${
                      weather.advisories.sprayingStatus === 'optimal'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : weather.advisories.sprayingStatus === 'caution'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {weather.advisories.sprayingStatus === 'optimal'
                      ? 'مناسب'
                      : weather.advisories.sprayingStatus === 'caution'
                        ? 'احتیاط'
                        : 'نامناسب'}
                  </span>
                </div>
              )}
              {ndviData && (
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>شاخص سبزینگی (NDVI):</span>
                  <span className="flex items-center gap-1.5 font-mono-tabular font-bold text-slate-900 dark:text-white">
                    <span
                      className="w-2 h-2 rounded-sm"
                      style={{ backgroundColor: ndviToColor(ndviData.currentMeanNdvi) }}
                    />
                    {ndviData.currentMeanNdvi.toFixed(2)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Export / Backup Links */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              دریافت نسخه پشتیبان پروژه
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href="/api/export/source-zip"
                download="mahour-agri-source.zip"
                className="px-2.5 py-2 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>سورس ZIP</span>
              </a>
              <a
                href="/api/export/standalone-html"
                download="mahour-agri-standalone.html"
                className="px-2.5 py-2 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <FileCode2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>فایل HTML</span>
              </a>
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 min-w-0 flex flex-col gap-5">
          {firestoreOffline && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
              <span>
                ارتباط با پایگاه داده ابری با اختلال موقت مواجه است. لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.
              </span>
              <button
                type="button"
                onClick={async () => {
                  const fbUser = auth.currentUser;
                  if (fbUser) {
                    try {
                      const profile = await ensureUserProfile(fbUser);
                      setUser(profile);
                      setFirestoreOffline(false);
                      await refreshFarms(fbUser.uid);
                    } catch {
                      setFirestoreOffline(true);
                    }
                  }
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-700 text-white font-semibold hover:bg-amber-800 shrink-0"
              >
                تلاش مجدد اتصال
              </button>
            </div>
          )}

          {/* Direct All-Sections Workspace Toolbar (Always Visible on Desktop & Mobile) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {allWorkspaceTabs.map((sub) => {
              const Icon = sub.icon;
              const active = activeTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setActiveTab(sub.id)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-emerald-700 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-600'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === 'map' && (
            <>
                <div className="h-[70vh] min-h-[560px] w-full">
                <SatelliteMap
                  farms={farms}
                  selectedFarm={selectedFarm}
                  onSelectFarm={(id) => setSelectedFarmId(id)}
                  mapMode={mapMode}
                  onChangeMapMode={setMapMode}
                  onPolygonDrawn={(pts) => setPendingPolygon(pts)}
                  onPolygonEdited={handleUpdatePolygon}
                  ndviData={ndviData}
                  showNdviOverlay={showNdviOverlay}
                  onToggleNdviOverlay={() => setShowNdviOverlay((v) => !v)}
                  onSelectNdviDate={(iso) => {
                    if (selectedFarm) computeNdvi(selectedFarm, operations, iso);
                  }}
                />
              </div>

              {/* Quick Glance Strip Below Map */}
              {selectedFarm && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('weather')}
                    className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      دما و رطوبت خاک مزرعه
                    </div>
                    <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {weather
                        ? `${toPersianDigits(weather.current.temperature)}°C · خاک ${toPersianDigits(weather.current.soilMoisture1_3)}٪`
                        : 'در حال دریافت...'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('weather')}
                    className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      پنجره سمپاشی و باد
                    </div>
                    <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {weather
                        ? `${
                            weather.advisories.sprayingStatus === 'optimal'
                              ? 'مناسب'
                              : weather.advisories.sprayingStatus === 'caution'
                                ? 'احتیاط'
                                : 'نامناسب'
                          } · ${toPersianDigits(weather.current.windSpeed)} km/h`
                        : 'در حال ارزیابی...'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('myfarm')}
                    className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      عملیات ثبت‌شده در مزرعه من
                    </div>
                    <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                      {toPersianDigits(operations.length)} عملیات زراعی
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('ndvi')}
                    className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors"
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      سبزینگی ماهواره‌ای (NDVI)
                    </div>
                    <div className="text-lg font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 mt-1">
                      {ndviData ? ndviData.currentMeanNdvi.toFixed(3) : '—'}
                    </div>
                  </button>
                </div>
              )}
            </>
          )}

          {activeTab === 'myfarm' && (
            <MyFarmPanel
              farm={selectedFarm}
              operations={operations}
              loadingOps={loadingOps}
              onAddOperation={handleAddOperation}
              onDeleteOperation={handleDeleteOperation}
              onUpdatePlantingDate={handleUpdatePlantingDate}
              onEditPolygon={() => {
                setActiveTab('map');
                setMapMode('edit');
              }}
              onDeleteFarm={handleDeleteFarm}
              onOpenNdviTab={() => setActiveTab('ndvi')}
              onStartDrawFarm={() => {
                setActiveTab('map');
                setMapMode('draw');
              }}
            />
          )}

          {activeTab === 'weather' && (
            <AgroWeatherPanel
              farm={selectedFarm}
              weather={weather}
              loading={loadingWeather}
              error={weatherError}
              activeTarget={weatherTarget}
              onSelectTarget={setWeatherTarget}
              onRefresh={() => loadWeatherForTarget(weatherTarget, selectedFarm)}
            />
          )}

          {activeTab === 'ndvi' && (
            <NdviMonitorPanel
              farm={selectedFarm}
              operations={operations}
              ndviData={ndviData}
              loading={loadingNdvi}
              onSelectPassDate={(iso) =>
                selectedFarm && computeNdvi(selectedFarm, operations, iso)
              }
              onShowOnMap={() => {
                setShowNdviOverlay(true);
                setMapMode('view');
                setActiveTab('map');
              }}
            />
          )}

          {activeTab === 'ai' && (
            <AiAdvisoryPanel
              farm={selectedFarm}
              operations={operations}
              weather={weather}
              ndviData={ndviData}
              recentNews={cachedNews}
            />
          )}

          {activeTab === 'ads' && (
            <ClassifiedAdsPanel
              currentUser={user}
              initialShortCode={pendingAdCode}
              onClearShortCode={handleClearShortCode}
            />
          )}

          {activeTab === 'social' && <SocialFeedPanel currentUser={user} />}

          {activeTab === 'news' && (
            <NewsPortalPanel currentUser={user} onArticlesLoaded={setCachedNews} />
          )}

          {activeTab === 'videos' && <VideosPortalPanel currentUser={user} />}

          {activeTab === 'games' && <GamesAndBooksPanel />}

          {activeTab === 'support' && (
            <SupportOfficePanel currentUser={user} farms={farms} />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="منوی موبایل"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 grid grid-cols-5"
      >
        {navGroups.map((grp) => {
          const Icon = grp.icon;
          const active = activeGroup === grp.id;
          return (
            <button
              key={grp.id}
              type="button"
              onClick={() => setActiveTab(grp.defaultTab)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{grp.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modal for New Drawn Polygon Metadata */}
      {pendingPolygon && (
        <FarmFormModal
          polygon={pendingPolygon}
          onCancel={() => setPendingPolygon(null)}
          onSubmit={handleCreateFarm}
        />
      )}
    </div>
  );
}
