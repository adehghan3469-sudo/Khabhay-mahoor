import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Gamepad2,
  Grid,
  HelpCircle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Type as TypeIcon,
} from 'lucide-react';
import { LITERARY_BOOKS, type LiteraryBook, type StoryExcerpt } from '../data/literaryBooks';
import { toPersianDigits } from '../utils/jalali';

type SectionMode = 'books' | 'games';
type ActiveGame = 'quiz' | 'farm_sim' | 'memory' | 'word';

// ==========================================
// GAME 1: AGRI TECHNICAL QUIZ DATA
// ==========================================
const QUIZ_QUESTIONS = [
  {
    q: 'بهترین سرعت باد برای انجام سمپاشی بدون بادبردگی در مزرعه چقدر است؟',
    options: ['۳ تا ۱۰ کیلومتر بر ساعت', '۲۰ تا ۳۰ کیلومتر بر ساعت', 'بالای ۳۵ کیلومتر بر ساعت', 'فرقی ندارد'],
    correct: 0,
    explain: 'در بادهای بین ۳ تا ۱۰ کیلومتر بر ساعت، قطرات سم بدون جابه‌جایی ناخواسته روی سطح برگ می‌نشینند.',
  },
  {
    q: 'شاخص سبزینگی ماهواره‌ای NDVI چه چیزی را در مزرعه می‌سنجد؟',
    options: ['سختی سنگ بستر', 'تراکم و شادابی پوشش گیاهی و کلروفیل', 'میزان بارش برف', 'سرعت تراکتور'],
    correct: 1,
    explain: 'NDVI از نسبت بازتاب مادون‌قرمز نزدیک (B8) و قرمز (B4) برای سنجش سلامت و تراکم برگ‌ها استفاده می‌کند.',
  },
  {
    q: 'کدام عنصر غذایی پس از تنش سرمازدگی یا شوری به تعادل اسمزی و مقاومت گیاه کمک فوری می‌کند؟',
    options: ['پتاسیم + آمینواسید', 'اوره با دوز بالا', 'کلرور سدیم', 'گوگرد گرانوله خام'],
    correct: 0,
    explain: 'پتاسیم و ترکیبات ضدتنش (آمینواسید / جلبک دریایی) روزنه‌ها و فشار اسمزی سلول گیاهی را تنظیم می‌کنند.',
  },
  {
    q: 'کمبود کدام عنصر ابتدا به صورت زردی بین رگبرگ‌ها روی برگ‌های «جوان» ظاهر می‌شود؟',
    options: ['ازت (نیتروژن)', 'آهن (Fe)', 'پتاسیم (K)', 'منیزیم (Mg)'],
    correct: 1,
    explain: 'آهن عنصری غیرمتحرک در گیاه است، بنابراین علائم کمبود آن نخست در سرشاخه‌ها و برگ‌های جوان دیده می‌شود.',
  },
  {
    q: 'بهترین زمان برای مبارزه شیمیایی یا مکانیکی با علف‌های هرز مزارع غلات چه مرحله‌ای است؟',
    options: ['مرحله ۲ تا ۴ برگی علف هرز', 'پس از خوشه‌دهی کامل', 'هنگام برداشت با کمباین', 'زمان بارندگی شدید'],
    correct: 0,
    explain: 'علف‌های هرز در مراحل اولیه ۲ تا ۴ برگی حساسیت بالاتری دارند و هنوز رقیب اصلی محصول نشده‌اند.',
  },
  {
    q: 'تبخیر و تعرق مرجع (ET0) در هواشناسی کشاورزی چه کاربردی دارد؟',
    options: ['تعیین رنگ برگ', 'محاسبه دقیق نیاز آبی مزرعه و زمان آبیاری', 'سنجش دانه بندی خاک', 'تعیین قیمت بذر'],
    correct: 1,
    explain: 'ضریب گیاهی (Kc) × ET0 میزان آب مصرف‌شده توسط گیاه و زمان دقیق آبیاری را مشخص می‌کند.',
  },
];

// ==========================================
// GAME 3: MEMORY CARDS DATA
// ==========================================
const MEMORY_ITEMS = [
  { key: 'wheat', label: 'گندم' },
  { key: 'pistachio', label: 'پسته' },
  { key: 'tractor', label: 'تراکتور' },
  { key: 'drip', label: 'آبیاری' },
  { key: 'bee', label: 'زنبور عسل' },
  { key: 'soil', label: 'خاک حاصلخیز' },
  { key: 'sun', label: 'آفتاب' },
  { key: 'seed', label: 'بذر گواهی‌شده' },
];

// ==========================================
// GAME 4: PERSIAN AGRI WORD GUESS DATA
// ==========================================
const WORD_PUZZLES = [
  { word: 'خوشه', hint: 'قسمت دانه‌دار بالای ساقه گندم و جو (۴ حرفی)' },
  { word: 'قنات', hint: 'سازه سنتی و هوشمند انتقال آب زیرزمینی در ایران (۴ حرفی)' },
  { word: 'کلزا', hint: 'دانه روغنی با گل‌های زرد که در تناوب گندم کشت می‌شود (۴ حرفی)' },
  { word: 'نهال', hint: 'درخت جوان آماده کاشت در باغ (۴ حرفی)' },
  { word: 'آفتاب', hint: 'منبع اصلی انرژی برای فتوسنتز گیاهان (۵ حرفی)' },
  { word: 'بذرکار', hint: 'ادوات کشاورزی برای کاشت دقیق و ردیفی دانه (۶ حرفی)' },
];

function pickRandomBookAndExcerpt(): { bookId: string; excerptId: string } {
  const randomBook = LITERARY_BOOKS[Math.floor(Math.random() * LITERARY_BOOKS.length)];
  const randomExcerpt =
    randomBook.excerpts[Math.floor(Math.random() * randomBook.excerpts.length)];
  return { bookId: randomBook.id, excerptId: randomExcerpt.id };
}

export const GamesAndBooksPanel: React.FC = () => {
  const [section, setSection] = useState<SectionMode>('books');

  // --- Literary Books State (Random selection on mount) ---
  const [initialSelection] = useState(() => pickRandomBookAndExcerpt());
  const [selectedBookId, setSelectedBookId] = useState<string>(initialSelection.bookId);
  const [selectedExcerptId, setSelectedExcerptId] = useState<string>(initialSelection.excerptId);
  const [pageIndex, setPageIndex] = useState<0 | 1>(0);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('mahourjan_books_read');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const activeBook: LiteraryBook = useMemo(
    () => LITERARY_BOOKS.find((b) => b.id === selectedBookId) || LITERARY_BOOKS[0],
    [selectedBookId]
  );

  const activeExcerpt: StoryExcerpt = useMemo(
    () =>
      activeBook.excerpts.find((e) => e.id === selectedExcerptId) || activeBook.excerpts[0],
    [activeBook, selectedExcerptId]
  );

  const handleSelectBook = (book: LiteraryBook) => {
    setSelectedBookId(book.id);
    setSelectedExcerptId(book.excerpts[0].id);
    setPageIndex(0);
  };

  const handleRandomStory = () => {
    const pick = pickRandomBookAndExcerpt();
    setSelectedBookId(pick.bookId);
    setSelectedExcerptId(pick.excerptId);
    setPageIndex(0);
  };

  const markCurrentExcerptRead = (excerptId: string) => {
    if (readIds.includes(excerptId)) return;
    const next = [...readIds, excerptId];
    setReadIds(next);
    window.localStorage.setItem('mahourjan_books_read', JSON.stringify(next));
  };

  // --- Games State ---
  const [activeGame, setActiveGame] = useState<ActiveGame>('quiz');

  // Game 1: Quiz State
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [quizFinished, setQuizFinished] = useState(false);

  const handleQuizAnswer = (optIdx: number) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(optIdx);
    if (optIdx === QUIZ_QUESTIONS[quizIdx].correct) {
      setQuizScore((s) => s + 1);
    }
  };

  const handleNextQuiz = () => {
    if (quizIdx + 1 >= QUIZ_QUESTIONS.length) {
      setQuizFinished(true);
    } else {
      setQuizIdx((i) => i + 1);
      setSelectedAnswer(null);
    }
  };

  const resetQuiz = () => {
    setQuizIdx(0);
    setQuizScore(0);
    setSelectedAnswer(null);
    setQuizFinished(false);
  };

  // Game 2: 4-Season Farm Simulator State
  const [season, setSeason] = useState(1); // 1..4
  const [waterBudget, setWaterBudget] = useState(100);
  const [soilHealth, setSoilHealth] = useState(75);
  const [cropYield, setCropYield] = useState(0);
  const [simLog, setSimLog] = useState<string>('آماده کشت پاییزه! برای فصل ۱ تصمیم بگیرید:');
  const [simBest, setSimBest] = useState<number>(() =>
    Number(window.localStorage.getItem('mahourjan_sim_best') || 0)
  );

  const handleSimAction = (action: 'irrigate' | 'fertilize' | 'biostimulant' | 'conserve') => {
    if (season > 4) return;
    let deltaWater = 0;
    let deltaSoil = 0;
    let deltaYield = 0;
    let msg = '';

    if (action === 'irrigate') {
      deltaWater = -28;
      deltaSoil = +5;
      deltaYield = waterBudget >= 28 ? 22 : 8;
      msg = `در فصل ${toPersianDigits(season)} آبیاری منظم انجام شد و تنش رطوبتی کاهش یافت.`;
    } else if (action === 'fertilize') {
      deltaWater = -12;
      deltaSoil = -5;
      deltaYield = 24;
      msg = `در فصل ${toPersianDigits(season)} تغذیه متعادل NPK اعمال شد؛ عملکرد خوشه‌بندی رشد کرد.`;
    } else if (action === 'biostimulant') {
      deltaWater = -8;
      deltaSoil = +12;
      deltaYield = 20;
      msg = `در فصل ${toPersianDigits(season)} محلول‌پاشی ضدتنش و اسید هیومیک انجام شد؛ سلامت خاک تقویت گردید.`;
    } else {
      deltaWater = +15;
      deltaSoil = +8;
      deltaYield = 12;
      msg = `در فصل ${toPersianDigits(season)} با ذخیره آب و حفظ بقایای گیاهی، رطوبت ذخیره شد.`;
    }

    const nextWater = Math.max(0, Math.min(100, waterBudget + deltaWater));
    const nextSoil = Math.max(20, Math.min(100, soilHealth + deltaSoil));
    const nextYield = cropYield + deltaYield + (nextSoil > 80 ? 5 : 0);

    setWaterBudget(nextWater);
    setSoilHealth(nextSoil);
    setCropYield(nextYield);
    setSimLog(msg);

    if (season === 4) {
      if (nextYield > simBest) {
        setSimBest(nextYield);
        window.localStorage.setItem('mahourjan_sim_best', String(nextYield));
      }
    }
    setSeason((s) => s + 1);
  };

  const resetSim = () => {
    setSeason(1);
    setWaterBudget(100);
    setSoilHealth(75);
    setCropYield(0);
    setSimLog('فصل جدید آغاز شد؛ استراتژی آبیاری و تغذیه خود را انتخاب کنید.');
  };

  // Game 3: Memory Match State
  const createShuffledDeck = () => {
    const doubled = [...MEMORY_ITEMS, ...MEMORY_ITEMS].map((item, idx) => ({
      uid: `${item.key}_${idx}`,
      key: item.key,
      label: item.label,
    }));
    for (let i = doubled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
    }
    return doubled;
  };

  const [deck, setDeck] = useState(createShuffledDeck);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedKeys, setMatchedKeys] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);

  const handleFlipCard = (idx: number) => {
    if (flippedIndices.length === 2) return;
    if (flippedIndices.includes(idx) || matchedKeys.includes(deck[idx].key)) return;

    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [first, second] = nextFlipped;
      if (deck[first].key === deck[second].key) {
        setMatchedKeys((prev) => [...prev, deck[first].key]);
        setFlippedIndices([]);
      } else {
        setTimeout(() => {
          setFlippedIndices([]);
        }, 700);
      }
    }
  };

  const resetMemory = () => {
    setDeck(createShuffledDeck());
    setFlippedIndices([]);
    setMatchedKeys([]);
    setMoves(0);
  };

  // Game 4: Word Guess State
  const [wordIdx, setWordIdx] = useState(0);
  const [wordGuessInput, setWordGuessInput] = useState('');
  const [wordAttempts, setWordAttempts] = useState<string[]>([]);
  const [wordStatus, setWordStatus] = useState<'playing' | 'won' | 'lost'>('playing');

  const currentWordPuzzle = WORD_PUZZLES[wordIdx];

  const handleGuessWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (wordStatus !== 'playing') return;
    const guess = wordGuessInput.trim();
    if (!guess) return;
    const nextAttempts = [...wordAttempts, guess];
    setWordAttempts(nextAttempts);
    setWordGuessInput('');

    if (guess === currentWordPuzzle.word) {
      setWordStatus('won');
    } else if (nextAttempts.length >= 5) {
      setWordStatus('lost');
    }
  };

  const nextWordPuzzle = () => {
    setWordIdx((i) => (i + 1) % WORD_PUZZLES.length);
    setWordAttempts([]);
    setWordGuessInput('');
    setWordStatus('playing');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              کتابخانه ۶ اثر ماندگار و بازی‌های کشاورزی ماهورجان
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            هر بار در کنار مزرعه‌داری، ۱ تا ۲ صفحه از ۶ کتاب مرجع (شاهنامه، گلستان، بوستان، کلیله و دمنه، قلعه حیوانات، شازده کوچولو) بخوانید یا ۴ بازی آموزشی را تجربه کنید
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSection('books')}
            className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              section === 'books'
                ? 'bg-emerald-700 text-white'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>۶ کتاب و حکایت</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('games')}
            className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              section === 'games'
                ? 'bg-emerald-700 text-white'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            <span>۴ بازی سرگرم‌کننده</span>
          </button>
        </div>
      </div>

      {/* SECTION A: 6 LITERARY BOOKS */}
      {section === 'books' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Books Selector Sidebar */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-bold text-slate-600 dark:text-slate-300">
                فهرست ۶ کتاب مرجع ({toPersianDigits(readIds.length)} بخش خوانده‌شده)
              </h2>
              <button
                type="button"
                onClick={handleRandomStory}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 hover:underline"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>داستان تصادفی</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {LITERARY_BOOKS.map((book) => {
                const selected = book.id === activeBook.id;
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => handleSelectBook(book)}
                    className={`text-right rounded-xl border p-3.5 transition-colors ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {book.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {book.author} · {book.eraOrGenre}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2-Page Reader */}
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {activeBook.title} · {activeBook.author}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeBook.description}
                </p>
              </div>

              {/* Font Size Control */}
              <div className="flex items-center gap-1 border border-slate-200 dark:border-slate-700 rounded-lg p-1">
                <TypeIcon className="w-3.5 h-3.5 text-slate-400 mx-1" />
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setFontSize(sz)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold ${
                      fontSize === sz
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sz === 'sm' ? 'کوچک' : sz === 'md' ? 'متوسط' : 'درشت'}
                  </button>
                ))}
              </div>
            </div>

            {/* Excerpt Switcher Tabs inside Selected Book */}
            <div className="flex flex-wrap gap-2">
              {activeBook.excerpts.map((ex, idx) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setSelectedExcerptId(ex.id);
                    setPageIndex(0);
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    ex.id === activeExcerpt.id
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  بخش {toPersianDigits(idx + 1)}: {ex.title}
                </button>
              ))}
            </div>

            {/* Reading Page Area */}
            <div className="rounded-xl bg-amber-50/40 dark:bg-slate-950/60 border border-amber-200/60 dark:border-slate-800 p-5 sm:p-6 space-y-4 min-h-[260px] flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {activeExcerpt.title}
                  </span>
                  <span>صفحه {toPersianDigits(pageIndex + 1)} از ۲</span>
                </div>

                <p
                  className={`text-slate-800 dark:text-slate-200 leading-loose whitespace-pre-line ${
                    fontSize === 'sm' ? 'text-sm' : fontSize === 'md' ? 'text-base' : 'text-lg'
                  }`}
                >
                  {activeExcerpt.pages[pageIndex]}
                </p>
              </div>

              {pageIndex === 1 && (
                <div className="rounded-lg border border-emerald-600/30 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>پیام حکایت برای کشاورز:</strong> {activeExcerpt.farmerLesson}
                  </span>
                </div>
              )}
            </div>

            {/* Page Navigation */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setPageIndex(0)}
                disabled={pageIndex === 0}
                className="min-h-[44px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
                <span>صفحه قبل</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPageIndex(1);
                  markCurrentExcerptRead(activeExcerpt.id);
                }}
                disabled={pageIndex === 1}
                className="min-h-[44px] px-4 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
              >
                <span>ورق زدن به صفحه ۲</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION B: 4 EDUCATIONAL AGRI GAMES */}
      {section === 'games' && (
        <div className="space-y-4">
          {/* Game Switcher */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { id: 'quiz' as const, title: '۱. مسابقه مهندسی مزرعه', icon: HelpCircle },
              { id: 'farm_sim' as const, title: '۲. شبیه‌ساز ۴ فصل آبیاری', icon: Droplets },
              { id: 'memory' as const, title: '۳. بازی حافظه کشاورزی', icon: Grid },
              { id: 'word' as const, title: '۴. جدول واژه زراعی', icon: Award },
            ].map((g) => {
              const Icon = g.icon;
              const active = activeGame === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveGame(g.id)}
                  className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-right text-xs font-bold flex items-center gap-2 transition-colors ${
                    active
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{g.title}</span>
                </button>
              );
            })}
          </div>

          {/* GAME 1: QUIZ */}
          {activeGame === 'quiz' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 max-w-2xl">
              {quizFinished ? (
                <div className="text-center space-y-4 py-4">
                  <Award className="w-10 h-10 mx-auto text-emerald-600" />
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    پایان مسابقه! امتیاز شما: {toPersianDigits(quizScore)} از {toPersianDigits(QUIZ_QUESTIONS.length)}
                  </h2>
                  <button
                    type="button"
                    onClick={resetQuiz}
                    className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>شروع دوباره</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      پرسش {toPersianDigits(quizIdx + 1)} از {toPersianDigits(QUIZ_QUESTIONS.length)}
                    </span>
                    <span>امتیاز فعلی: {toPersianDigits(quizScore)}</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                    {QUIZ_QUESTIONS[quizIdx].q}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {QUIZ_QUESTIONS[quizIdx].options.map((opt, idx) => {
                      const isCorrect = idx === QUIZ_QUESTIONS[quizIdx].correct;
                      const isSelected = selectedAnswer === idx;
                      let cls =
                        'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200';
                      if (selectedAnswer !== null) {
                        if (isCorrect) {
                          cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold';
                        } else if (isSelected) {
                          cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300';
                        }
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleQuizAnswer(idx)}
                          className={`min-h-[48px] px-4 py-2 rounded-lg border text-right text-xs transition-colors ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {selectedAnswer !== null && (
                    <div className="space-y-3 pt-2">
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {QUIZ_QUESTIONS[quizIdx].explain}
                      </div>
                      <button
                        type="button"
                        onClick={handleNextQuiz}
                        className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-xs font-bold"
                      >
                        {quizIdx + 1 >= QUIZ_QUESTIONS.length ? 'مشاهده نتیجه' : 'پرسش بعدی'}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* GAME 2: 4-SEASON FARM SIMULATOR */}
          {activeGame === 'farm_sim' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 max-w-2xl">
              <div className="grid grid-cols-3 gap-3 text-center tabular-nums">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="text-[11px] text-slate-500">ذخیره آب</div>
                  <div className="text-base font-extrabold text-sky-600 dark:text-sky-400">
                    {toPersianDigits(waterBudget)}٪
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="text-[11px] text-slate-500">سلامت خاک</div>
                  <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                    {toPersianDigits(soilHealth)}٪
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <div className="text-[11px] text-slate-500">عملکرد برداشت</div>
                  <div className="text-base font-extrabold text-amber-600 dark:text-amber-400">
                    {toPersianDigits(cropYield)} امتیاز
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {simLog} (بهترین رکورد شما: {toPersianDigits(simBest)} امتیاز)
              </div>

              {season <= 4 ? (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    انتخاب اقدام فصل {toPersianDigits(season)} از ۴:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleSimAction('irrigate')}
                      className="min-h-[48px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-emerald-600 text-right text-xs font-semibold"
                    >
                      آبیاری تیپ به‌موقع (-۲۸ آب · +۲۲ عملکرد)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimAction('fertilize')}
                      className="min-h-[48px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-emerald-600 text-right text-xs font-semibold"
                    >
                      کوددهی متعادل NPK (-۱۲ آب · +۲۴ عملکرد)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimAction('biostimulant')}
                      className="min-h-[48px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-emerald-600 text-right text-xs font-semibold"
                    >
                      اسید هیومیک و جلبک (+۱۲ خاک · +۲۰ عملکرد)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimAction('conserve')}
                      className="min-h-[48px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-emerald-600 text-right text-xs font-semibold"
                    >
                      حفظ رطوبت و مالچ (+۱۵ آب · +۱۲ عملکرد)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-3 py-2">
                  <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                    برداشت سال زراعی با امتیاز {toPersianDigits(cropYield)} به پایان رسید!
                  </div>
                  <button
                    type="button"
                    onClick={resetSim}
                    className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>شروع سال زراعی جدید</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* GAME 3: MEMORY MATCH */}
          {activeGame === 'memory' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 max-w-xl">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  تعداد حرکت: {toPersianDigits(moves)} · جفت‌های پیداشده: {toPersianDigits(matchedKeys.length)} از {toPersianDigits(MEMORY_ITEMS.length)}
                </span>
                <button
                  type="button"
                  onClick={resetMemory}
                  className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>چیدمان جدید</span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {deck.map((card, idx) => {
                  const revealed =
                    flippedIndices.includes(idx) || matchedKeys.includes(card.key);
                  const matched = matchedKeys.includes(card.key);
                  return (
                    <button
                      key={card.uid}
                      type="button"
                      onClick={() => handleFlipCard(idx)}
                      className={`h-20 rounded-xl border text-xs font-bold transition-colors flex items-center justify-center p-2 text-center ${
                        matched
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : revealed
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/30 text-slate-900 dark:text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {revealed ? card.label : '؟'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* GAME 4: PERSIAN AGRI WORD GUESS */}
          {activeGame === 'word' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 max-w-lg">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                راهنما: {currentWordPuzzle.hint}
              </div>

              <div className="space-y-1.5">
                {wordAttempts.map((att, idx) => (
                  <div
                    key={`${att}_${idx}`}
                    className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-between ${
                      att === currentWordPuzzle.word
                        ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>{att}</span>
                    <span>
                      {att === currentWordPuzzle.word ? 'درست!' : 'تلاش مجدد'}
                    </span>
                  </div>
                ))}
              </div>

              {wordStatus === 'playing' ? (
                <form onSubmit={handleGuessWord} className="flex gap-2">
                  <input
                    type="text"
                    value={wordGuessInput}
                    onChange={(e) => setWordGuessInput(e.target.value)}
                    placeholder="واژه را بنویسید..."
                    className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-lg bg-emerald-700 text-white text-xs font-bold"
                  >
                    بررسی ({toPersianDigits(5 - wordAttempts.length)})
                  </button>
                </form>
              ) : (
                <div className="space-y-3">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {wordStatus === 'won'
                      ? `آفرین! واژه «${currentWordPuzzle.word}» درست حدس زده شد.`
                      : `پاسخ صحیح: «${currentWordPuzzle.word}»`}
                  </div>
                  <button
                    type="button"
                    onClick={nextWordPuzzle}
                    className="min-h-[44px] px-4 rounded-lg bg-emerald-700 text-white text-xs font-bold"
                  >
                    واژه بعدی
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
