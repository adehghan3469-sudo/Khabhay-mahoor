import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Newspaper,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { NewsArticle, NewsCategory, UserProfile } from '../types';
import { BUILTIN_NEWS_ARTICLES, getNewsCategoryLabel, NEWS_CATEGORIES } from '../data/builtinNewsAndVideos';
import {
  createNewsArticle,
  deleteNewsArticle,
  isAdminUser,
  loadNewsFromFirestore,
} from '../services/communityService';
import { formatJalaliShort, toPersianDigits, todayIso } from '../utils/jalali';

interface NewsPortalPanelProps {
  currentUser: UserProfile;
  onArticlesLoaded?: (articles: NewsArticle[]) => void;
}

export const NewsPortalPanel: React.FC<NewsPortalPanelProps> = ({
  currentUser,
  onArticlesLoaded,
}) => {
  const [firestoreNews, setFirestoreNews] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<NewsCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null);

  // Admin modal
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<NewsCategory>('ministry_jihad');
  const [sourceName, setSourceName] = useState('وزارت جهاد کشاورزی');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [isMinistrySpecial, setIsMinistrySpecial] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isAdmin = isAdminUser(currentUser.identifier);

  const fetchNews = useCallback(async () => {
    setLoading(true);
    try {
      const list = await loadNewsFromFirestore();
      setFirestoreNews(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNews();
  }, [fetchNews]);

  const allArticles = useMemo(() => {
    const merged = [...firestoreNews, ...BUILTIN_NEWS_ARTICLES];
    return merged.sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }, [firestoreNews]);

  useEffect(() => {
    if (onArticlesLoaded) onArticlesLoaded(allArticles);
  }, [allArticles, onArticlesLoaded]);

  const ministrySpecials = useMemo(
    () => allArticles.filter((a) => a.isMinistrySpecial || a.category === 'ministry_jihad'),
    [allArticles]
  );

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allArticles.filter((a) => {
      if (selectedCategory !== 'all' && a.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.sourceName.toLowerCase().includes(q)
      );
    });
  }, [allArticles, selectedCategory, searchQuery]);

  const handlePublishNews = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 2 || summary.trim().length < 5 || content.trim().length < 10) {
      setFormError('لطفاً عنوان، خلاصه و متن کامل خبر را به‌طور استاندارد وارد کنید.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createNewsArticle(currentUser.id, currentUser.name, {
        title,
        summary,
        content,
        category,
        sourceName,
        isMinistrySpecial: isMinistrySpecial || category === 'ministry_jihad',
        publishedAt: todayIso(),
      });
      setFirestoreNews((prev) => [created, ...prev]);
      setAdminModalOpen(false);
      setTitle('');
      setSummary('');
      setContent('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در انتشار خبر.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteNews = async (id: string) => {
    await deleteNewsArticle(id);
    setFirestoreNews((prev) => prev.filter((a) => a.id !== id));
    setActiveArticle(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              پایگاه خبری ماهورجان و جهاد کشاورزی
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            پوشش اخبار تخصصی کشاورزی، بخش ویژه وزارت جهاد کشاورزی و کمیسیون‌ها، اقتصادی، سیاسی، اجتماعی، فرهنگی و هنر
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setAdminModalOpen(true);
            }}
            className="min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>افزودن خبر (مدیریت)</span>
          </button>
        )}
      </div>

      {/* Special Ministry of Agriculture Jihad Section */}
      <section className="rounded-xl border border-emerald-600/30 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              بخش ویژه اخبار وزارت جهاد کشاورزی و کمیسیون‌های تخصصی
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setSelectedCategory('ministry_jihad')}
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
          >
            مشاهده همه ({toPersianDigits(ministrySpecials.length)})
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ministrySpecials.slice(0, 2).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveArticle(item)}
              className="text-right rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors space-y-1.5"
            >
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1.5 tabular-nums">
                <span>{item.sourceName}</span>
                <span aria-hidden="true">·</span>
                <span>{formatJalaliShort(item.publishedAt)}</span>
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                {item.title}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {item.summary}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Filter & Search Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در تیتر، متن یا منبع خبر..."
            className="w-full min-h-[44px] pr-10 pl-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            همه اخبار ({toPersianDigits(allArticles.length)})
          </button>
          {NEWS_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategory(c.id)}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                selectedCategory === c.id
                  ? 'bg-emerald-700 text-white font-semibold'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* News List */}
      {loading && firestoreNews.length === 0 && filteredArticles.length === 0 ? (
        <div className="text-xs text-slate-500">در حال بارگذاری اخبار...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredArticles.map((article) => (
            <article
              key={article.id}
              onClick={() => setActiveArticle(article)}
              className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 hover:border-emerald-600 transition-colors flex flex-col gap-2"
            >
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap tabular-nums">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {getNewsCategoryLabel(article.category)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{article.sourceName}</span>
                <span aria-hidden="true">·</span>
                <span>{formatJalaliShort(article.publishedAt)}</span>
              </div>

              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                {article.title}
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3 flex-1">
                {article.summary}
              </p>

              <div className="pt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                مطالعه مشروح خبر ←
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Article Detail Modal */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveArticle(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="space-y-1">
                <div className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1.5 tabular-nums">
                  <span>{getNewsCategoryLabel(activeArticle.category)}</span>
                  <span>·</span>
                  <span>{activeArticle.sourceName}</span>
                  <span>·</span>
                  <span>{formatJalaliShort(activeArticle.publishedAt)}</span>
                </div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                  {activeArticle.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl">
              {activeArticle.summary}
            </p>

            <div className="text-sm text-slate-700 dark:text-slate-300 leading-loose whitespace-pre-line">
              {activeArticle.content}
            </div>

            {isAdmin && !activeArticle.isBuiltin && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleDeleteNews(activeArticle.id)}
                  className="min-h-[40px] px-3.5 rounded-lg bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف خبر</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin Add News Modal */}
      {adminModalOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAdminModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                انتشار خبر جدید (پنل مدیریت)
              </h2>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="p-2 rounded-lg text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublishNews} className="space-y-3.5">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  دسته‌بندی خبر
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NewsCategory)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {NEWS_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  تیتر خبر
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={200}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  منبع خبر / کمیسیون
                </label>
                <input
                  type="text"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  required
                  maxLength={120}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  خلاصه خبر (لید)
                </label>
                <textarea
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  required
                  maxLength={400}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  متن کامل خبر
                </label>
                <textarea
                  rows={5}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                  maxLength={5000}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={isMinistrySpecial}
                  onChange={(e) => setIsMinistrySpecial(e.target.checked)}
                />
                <span>نمایش در بخش ویژه وزارت جهاد کشاورزی و کمیسیون‌ها</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-bold disabled:opacity-60"
              >
                {submitting ? 'در حال ثبت...' : 'انتشار خبر'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
