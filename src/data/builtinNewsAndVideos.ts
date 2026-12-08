import type { NewsArticle, NewsCategory, VideoItem, VideoPlatform, VideoTopic } from '../types';
import { daysAgoIso } from '../utils/jalali';

export const NEWS_CATEGORIES: Array<{ id: NewsCategory; label: string }> = [
  { id: 'ministry_jihad', label: 'وزارت جهاد کشاورزی و کمیسیون‌ها' },
  { id: 'agriculture', label: 'کشاورزی و دامپروری' },
  { id: 'economy', label: 'اقتصادی و بازار نهاده' },
  { id: 'politics', label: 'سیاسی و تقنینی' },
  { id: 'social', label: 'اجتماعی و روستایی' },
  { id: 'culture', label: 'فرهنگی' },
  { id: 'art', label: 'هنر و صنایع دستی' },
];

export function getNewsCategoryLabel(cat: NewsCategory): string {
  return NEWS_CATEGORIES.find((c) => c.id === cat)?.label || 'کشاورزی';
}

export const BUILTIN_NEWS_ARTICLES: NewsArticle[] = [
  {
    id: 'builtin_jihad_1',
    authorId: 'system_editorial',
    authorName: 'تحریریه ماهورجان',
    title: 'ابلاغ دستورالعمل جدید سهمیه کودهای پایه و ریزمغذی در کشت پاییزه و بهاره',
    summary:
      'معاونت زراعت وزارت جهاد کشاورزی جزئیات سهمیه کودهای فسفاته، پتاسه و اوره یارانه‌ای برای کشاورزان دارای پرونده ثبت‌شده در سامانه پهنه‌بندی را اعلام کرد.',
    content:
      'بر اساس ابلاغیه جدید وزارت جهاد کشاورزی و هماهنگی با شرکت خدمات حمایتی کشاورزی، حواله‌های الکترونیکی کود پایه برای بهره‌بردارانی که سطح زیر کشت و تاریخ کاشت خود را در سامانه‌های پهنه‌بندی ثبت کرده‌اند صادر می‌شود.\n\nکارشناسان توصیه می‌کنند پیش از دریافت سهمیه دوم کودهای سرک، آزمون خاک مزرعه یا گزارش پایش سبزینگی (NDVI) به‌روزرسانی شود تا توزیع کود در مزرعه با بیشترین راندمان مصرف انجام گیرد.',
    category: 'ministry_jihad',
    sourceName: 'پایگاه اطلاع‌رسانی وزارت جهاد کشاورزی',
    isMinistrySpecial: true,
    imageUrl: '',
    publishedAt: daysAgoIso(1),
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_jihad_2',
    authorId: 'system_editorial',
    authorName: 'تحریریه ماهورجان',
    title: 'مصوبه کمیسیون کشاورزی مجلس درباره تسهیلات سامانه آبیاری نوین و نوسازی ادوات',
    summary:
      'کمیسیون کشاورزی، آب، منابع طبیعی و محیط زیست مجلس بر تسریع پرداخت کمک‌های بلاعوض آبیاری قطره‌ای و نوار تیپ برای اراضی خرد و یکپارچه تأکید کرد.',
    content:
      'در نشست مشترک کمیسیون کشاورزی مجلس با مدیران آب و خاک وزارت جهاد کشاورزی، اولویت تخصیص اعتبارات به مزارع دشت‌های بحرانی و باغات پسته، گردو و محصولات استراتژیک بررسی شد.\n\nبر پایه این مصوبه، کشاورزانی که نقشه دقیق محدوده (پلیگون UTM/GPS) قطعه خود را ارائه دهند، سریع‌تر در صف بررسی پرونده قرار می‌گیرند.',
    category: 'ministry_jihad',
    sourceName: 'کمیسیون کشاورزی، آب و منابع طبیعی',
    isMinistrySpecial: true,
    imageUrl: '',
    publishedAt: daysAgoIso(2),
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_agri_1',
    authorId: 'system_editorial',
    authorName: 'تحریریه ماهورجان',
    title: 'تغییرات توده هوای پاییزی و توصیه به باغداران برای کنترل آفات و مدیریت آب',
    summary:
      'با نوسانات دمایی پیش‌رو در مناطق مرکزی و غربی کشور، زمان‌بندی دقیق سمپاشی و حفظ رطوبت خاک اهمیت دوچندان یافته است.',
    content:
      'کارشناسان حفظ نباتات تاکید دارند عملیات سمپاشی تنها در ساعات با سرعت باد زیر ۱۰ کیلومتر بر ساعت و رطوبت نسبی بین ۴۰ تا ۷۵ درصد انجام شود تا بادبردگی و تبخیر قطرات سم به حداقل برسد.',
    category: 'agriculture',
    sourceName: 'بخش فنی ماهورجان',
    isMinistrySpecial: false,
    imageUrl: '',
    publishedAt: daysAgoIso(3),
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_econ_1',
    authorId: 'system_editorial',
    authorName: 'تحریریه ماهورجان',
    title: 'تحلیل بازار بذرهای گواهی‌شده و نرخ خرید تضمینی محصولات اساسی',
    summary:
      'نگاهی به روند قیمت‌گذاری بذرهای اصلاح‌شده غلات، کلزا و حبوبات و اثر آن بر کاهش هزینه تولید در هکتار.',
    content:
      'استفاده از بذر بوجاری‌شده و ضدعفونی‌شده استاندارد می‌تواند تا ۱۸ درصد عملکرد محصول در هکتار را افزایش دهد و هزینه‌های سمپاشی قارچ‌کش اولیه را کاهش دهد.',
    category: 'economy',
    sourceName: 'گزارش اقتصادی بازار کشاورزی',
    isMinistrySpecial: false,
    imageUrl: '',
    publishedAt: daysAgoIso(4),
    createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_social_1',
    authorId: 'system_editorial',
    authorName: 'تحریریه ماهورجان',
    title: 'نقش تعاونی‌های تولید روستایی در کاهش هزینه‌های مکانیزاسیون و فروش مستقیم محصول',
    summary:
      'هم‌افزایی کشاورزان در استفاده مشترک از کمباین، بذرکار و فروش مستقیم محصولات بومی و لبنی درآمد خانوار روستایی را پایدارتر می‌کند.',
    content:
      'تعاونی‌های محلی با اشتراک‌گذاری ماشین‌آلات و ایجاد بازارچه‌های مستقیم عرضه تخم‌مرغ بومی، لبنیات و محصولات باغی توانسته‌اند واسطه‌های غیرضروری را حذف کنند.',
    category: 'social',
    sourceName: 'میز اجتماعی ماهورجان',
    isMinistrySpecial: false,
    imageUrl: '',
    publishedAt: daysAgoIso(5),
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_pol_1',
    authorId: 'system_editorial',
    authorName: 'تحریریه ماهورجان',
    title: 'اولویت امنیت غذایی و دیپلماسی صادرات محصولات باغی در برنامه سال جاری',
    summary:
      'بررسی مشوق‌های گمرکی و تسهیل صدور گواهی قرنطینه گیاهی برای صادرات پسته، زعفران، کیوی و محصولات گلخانه‌ای.',
    content:
      'رعایت استانداردهای باقی‌مانده سموم و ثبت دقیق تاریخچه سمپاشی مزارع (ردیابی محصول) مهم‌ترین شرط ورود بدون مانع به بازارهای صادراتی همسایه اعلام شده است.',
    category: 'politics',
    sourceName: 'سرویس خبر ماهورجان',
    isMinistrySpecial: false,
    imageUrl: '',
    publishedAt: daysAgoIso(6),
    createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_culture_1',
    authorId: 'system_editorial',
    authorName: 'تحریریه ماهورجان',
    title: 'آیین‌های شکرگزاری برداشت، قنات‌داری و دانش بومی آب در روستاهای ایران',
    summary:
      'مروری بر میراث فرهنگی کشاورزی ایران از تقسیم عادلانه آب قنات (طاس‌شمار) تا فرهنگ همکاری و همیاری در کاشت و برداشت.',
    content:
      'دانش بومی مدیریت آب و خاک در فرهنگ ایرانی همواره بر صرفه‌جویی، احترام به زمین و همراهی همسایگان در فصل برداشت استوار بوده است.',
    category: 'culture',
    sourceName: 'صفحه فرهنگ و ادبیات',
    isMinistrySpecial: false,
    imageUrl: '',
    publishedAt: daysAgoIso(7),
    createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_art_1',
    authorId: 'system_editorial',
    authorName: 'تحریریه ماهورجان',
    title: 'جلوه طبیعت، باغ و روستا در نگارگری و صنایع دستی هنرمندان روستایی',
    summary:
      'معرفی آثار هنرمندان بومی در سفالگری، گلیم‌بافی و عکاسی مستند از زندگی کشاورزی و فصول کاشت و برداشت.',
    content:
      'بازتاب رنگ‌های پاییزی باغ‌ها، گندم‌زارهای طلایی و معماری خشتی روستاها همواره الهام‌بخش هنر اصیل ایرانی بوده است.',
    category: 'art',
    sourceName: 'بخش هنر ماهورجان',
    isMinistrySpecial: false,
    imageUrl: '',
    publishedAt: daysAgoIso(8),
    createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
    isBuiltin: true,
  },
];

export const VIDEO_PLATFORMS: Array<{ id: VideoPlatform; label: string }> = [
  { id: 'aparat', label: 'آپارات' },
  { id: 'namasha', label: 'نماشا' },
  { id: 'faradars', label: 'فرادرس' },
  { id: 'rubika', label: 'روبیکا' },
  { id: 'youtube', label: 'یوتیوب (زیرنویس فارسی)' },
  { id: 'other', label: 'سایر منابع فارسی' },
];

export const VIDEO_TOPICS: Array<{ id: VideoTopic; label: string }> = [
  { id: 'agronomy', label: 'زراعت و کشت غلات' },
  { id: 'horticulture', label: 'باغبانی و هرس' },
  { id: 'irrigation', label: 'آبیاری نوین و خاک' },
  { id: 'pests', label: 'آفات، علف‌هرز و سمپاشی' },
  { id: 'nutrition', label: 'تغذیه و کوددهی علمی' },
  { id: 'machinery', label: 'ماشین‌آلات و کشاورزی دقیق' },
];

export function getVideoTopicLabel(topic: VideoTopic): string {
  return VIDEO_TOPICS.find((t) => t.id === topic)?.label || 'آموزش کشاورزی';
}

export function getVideoPlatformLabel(platform: VideoPlatform): string {
  return VIDEO_PLATFORMS.find((p) => p.id === platform)?.label || 'آپارات';
}

/**
 * Converts Aparat / Namasha / YouTube page URLs to clean iframe embed URLs where supported.
 */
export function resolveEmbedUrl(rawUrl: string, platform: VideoPlatform): string | null {
  const url = rawUrl.trim();
  if (!url.startsWith('https://')) return null;

  // Aparat: https://www.aparat.com/v/CODE or /video/video/embed/videohash/CODE/vt/frame
  if (platform === 'aparat' || url.includes('aparat.com')) {
    if (url.includes('/video/video/embed/')) return url;
    const match = url.match(/aparat\.com\/v\/([a-zA-Z0-9_-]+)/);
    if (match?.[1]) {
      return `https://www.aparat.com/video/video/embed/videohash/${match[1]}/vt/frame`;
    }
  }

  // Namasha: https://www.namasha.com/v/CODE -> https://www.namasha.com/embed/CODE
  if (platform === 'namasha' || url.includes('namasha.com')) {
    if (url.includes('/embed/')) return url;
    const match = url.match(/namasha\.com\/v\/([a-zA-Z0-9_-]+)/);
    if (match?.[1]) {
      return `https://www.namasha.com/embed/${match[1]}`;
    }
  }

  // YouTube
  if (platform === 'youtube' || url.includes('youtube.com') || url.includes('youtu.be')) {
    if (url.includes('/embed/')) return url;
    const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
    const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
    const vid = watchMatch?.[1] || shortMatch?.[1];
    if (vid) {
      return `https://www.youtube-nocookie.com/embed/${vid}`;
    }
  }

  if (url.includes('/embed')) return url;
  return null;
}

export const BUILTIN_VIDEOS: VideoItem[] = [
  {
    id: 'builtin_vid_1',
    authorId: 'system_edu',
    authorName: 'آکادمی ماهورجان',
    title: 'اصول علمی سمپاشی، کالیبراسیون سمپاش و زمان مناسب عملیات در مزرعه',
    platform: 'aparat',
    topic: 'pests',
    videoUrl: 'https://www.aparat.com/v/d12730b',
    description:
      'آموزش گام‌به‌گام تنظیم نازل‌ها، محاسبه دبی محلول در هکتار و رعایت شرایط باد و رطوبت برای جلوگیری از بادبردگی و گیاه‌سوزی.',
    durationText: '۱۲ دقیقه · فارسی',
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_vid_2',
    authorId: 'system_edu',
    authorName: 'آکادمی ماهورجان',
    title: 'مدیریت آبیاری قطره‌ای و تغذیه متعادل درختان مثمر (کودآبیاری)',
    platform: 'faradars',
    topic: 'irrigation',
    videoUrl: 'https://faradars.org/courses/fvagr101-drip-irrigation-system-design',
    description:
      'آشنایی با طراحی سیستم آبیاری قطره‌ای، شستشوی اسیدی لوله‌ها، جلوگیری از گرفتگی قطره‌چکان و زمان‌بندی تزریق کودهای محلول.',
    durationText: 'دوره آموزشی · فرادرس',
    createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_vid_3',
    authorId: 'system_edu',
    authorName: 'آکادمی ماهورجان',
    title: 'آموزش کاشت اصولی گندم، انتخاب رقم و مدیریت پنجه‌زنی پاییزه',
    platform: 'namasha',
    topic: 'agronomy',
    videoUrl: 'https://www.namasha.com/v/yQ2xK8vN',
    description:
      'نکات کلیدی آماده سازی بستر بذر، عمق کاشت، مصرف کود استارتر فسفاته و افزایش مقاومت به سرمازدگی زمستانه.',
    durationText: '۱۵ دقیقه · نماشا',
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_vid_4',
    authorId: 'system_edu',
    authorName: 'آکادمی ماهورجان',
    title: 'تفسیر شاخص سبزینگی (NDVI) و تشخیص تنش آبی و غذایی با تصاویر ماهواره‌ای',
    platform: 'aparat',
    topic: 'machinery',
    videoUrl: 'https://www.aparat.com/v/k94201a',
    description:
      'چگونه از نقشه‌های ماهواره‌ای برای شناسایی نقاط ضعیف مزرعه، بررسی اثر کوددهی و بهینه‌سازی هزینه‌های نهاده استفاده کنیم؟',
    durationText: '۱۰ دقیقه · فارسی',
    createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_vid_5',
    authorId: 'system_edu',
    authorName: 'آکادمی ماهورجان',
    title: 'هرس باردهی و جوان‌سازی باغات پسته و درختان هسته‌دار',
    platform: 'rubika',
    topic: 'horticulture',
    videoUrl: 'https://rubika.ir',
    description:
      'اصول هرس زمستانه، ضدعفونی ادوات برش، حذف شاخه‌های خشک و آفت‌زده و تنظیم نورگیری تاج درخت.',
    durationText: '۱۸ دقیقه · روبیکا',
    createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
    isBuiltin: true,
  },
  {
    id: 'builtin_vid_6',
    authorId: 'system_edu',
    authorName: 'آکادمی ماهورجان',
    title: 'علائم کمبود عناصر غذایی (ازت، فسفر، پتاسیم، روی و آهن) روی برگ گیاه',
    platform: 'faradars',
    topic: 'nutrition',
    videoUrl: 'https://faradars.org/explore?q=کشاورزی',
    description:
      'راهنمای تصویری تشخیص تفاوت کمبود عناصر متحرک و غیرمتحرک از روی برگ‌های پیر و جوان پیش از محلول‌پاشی.',
    durationText: 'آموزش جامع · فرادرس',
    createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
    isBuiltin: true,
  },
];
