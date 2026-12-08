import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ImagePlus,
  Link2,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  Search,
  Share2,
  Tag,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { AdCategory, ClassifiedAd, UserProfile } from '../types';
import {
  AD_CATEGORIES,
  AD_LIMITS,
  createClassifiedAd,
  deleteClassifiedAd,
  getAdCategoryLabel,
  loadAdByShortCode,
  loadClassifiedAds,
  seedSampleAdsForUser,
  updateClassifiedAd,
  updateClassifiedAdStatus,
} from '../services/adsService';
import { compressAndUploadImage } from '../utils/imageUpload';
import { formatJalaliShort, toPersianDigits } from '../utils/jalali';

interface ClassifiedAdsPanelProps {
  currentUser: UserProfile;
  initialShortCode?: string | null;
  onClearShortCode?: () => void;
}

export const ClassifiedAdsPanel: React.FC<ClassifiedAdsPanelProps> = ({
  currentUser,
  initialShortCode,
  onClearShortCode,
}) => {
  const [ads, setAds] = useState<ClassifiedAd[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<AdCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyActive, setOnlyActive] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);

  const [selectedAd, setSelectedAd] = useState<ClassifiedAd | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<ClassifiedAd | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AdCategory>('seeds');
  const [priceText, setPriceText] = useState('');
  const [region, setRegion] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete 2-step confirmation inside detail modal
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const fetchAds = useCallback(async () => {
    setLoading(true);
    try {
      const list = await loadClassifiedAds();
      setAds(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAds();
  }, [fetchAds]);

  // Deep link handler for /?ad=SHORTCODE
  useEffect(() => {
    if (!initialShortCode) return;
    const matchInList = ads.find(
      (a) => a.shortCode.toLowerCase() === initialShortCode.toLowerCase()
    );
    if (matchInList) {
      setSelectedAd(matchInList);
      return;
    }
    if (!loading) {
      loadAdByShortCode(initialShortCode).then((found) => {
        if (found) setSelectedAd(found);
      });
    }
  }, [initialShortCode, ads, loading]);

  const buildShortLink = (shortCode: string): string => {
    if (typeof window === 'undefined') return `/?ad=${shortCode}`;
    return `${window.location.origin}/?ad=${shortCode}`;
  };

  const handleShareOrCopy = async (ad: ClassifiedAd, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const url = buildShortLink(ad.shortCode);

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: ad.title,
          text: `${ad.title} · ${ad.priceText} (${ad.region}) در بازار ماهورجان`,
          url,
        });
        setCopiedId(ad.id);
        setTimeout(() => setCopiedId((prev) => (prev === ad.id ? null : prev)), 2200);
        return;
      }
    } catch {
      // User dismissed native share sheet or browser rejected; fall back to clipboard
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(ad.id);
      setTimeout(() => setCopiedId((prev) => (prev === ad.id ? null : prev)), 2200);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = url;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedId(ad.id);
      setTimeout(() => setCopiedId((prev) => (prev === ad.id ? null : prev)), 2200);
    }
  };

  const openCreateModal = () => {
    setEditingAd(null);
    setTitle('');
    setCategory('seeds');
    setPriceText('');
    setRegion('');
    setContactInfo('');
    setDescription('');
    setImageUrl('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (ad: ClassifiedAd) => {
    setEditingAd(ad);
    setTitle(ad.title);
    setCategory(ad.category);
    setPriceText(ad.priceText);
    setRegion(ad.region);
    setContactInfo(ad.contactInfo);
    setDescription(ad.description);
    setImageUrl(ad.imageUrl);
    setFormError(null);
    setSelectedAd(null);
    setFormOpen(true);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingImage(true);
    try {
      const url = await compressAndUploadImage(file);
      setImageUrl(url);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در آپلود تصویر.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanTitle = title.trim();
    const cleanPrice = priceText.trim() || 'توافقی';
    const cleanRegion = region.trim();
    const cleanContact = contactInfo.trim();
    const cleanDesc = description.trim();

    if (cleanTitle.length < AD_LIMITS.TITLE_MIN) {
      setFormError('عنوان آگهی باید حداقل ۲ کاراکتر باشد.');
      return;
    }
    if (cleanRegion.length < AD_LIMITS.REGION_MIN) {
      setFormError('لطفاً نام شهر یا منطقه آگهی را وارد کنید.');
      return;
    }
    if (cleanContact.length < AD_LIMITS.CONTACT_MIN) {
      setFormError('لطفاً شماره تماس یا راه ارتباطی معتبر (حداقل ۳ کاراکتر) وارد کنید.');
      return;
    }
    if (cleanDesc.length < AD_LIMITS.DESC_MIN) {
      setFormError('توضیحات آگهی باید حداقل ۵ کاراکتر باشد.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingAd) {
        await updateClassifiedAd(editingAd.id, {
          title: cleanTitle,
          category,
          priceText: cleanPrice,
          region: cleanRegion,
          contactInfo: cleanContact,
          description: cleanDesc,
          imageUrl,
          status: editingAd.status,
        });
        setAds((prev) =>
          prev.map((a) =>
            a.id === editingAd.id
              ? {
                  ...a,
                  title: cleanTitle,
                  category,
                  priceText: cleanPrice,
                  region: cleanRegion,
                  contactInfo: cleanContact,
                  description: cleanDesc,
                  imageUrl,
                  updatedAt: new Date().toISOString(),
                }
              : a
          )
        );
      } else {
        const created = await createClassifiedAd(currentUser.id, currentUser.name, {
          title: cleanTitle,
          category,
          priceText: cleanPrice,
          region: cleanRegion,
          contactInfo: cleanContact,
          description: cleanDesc,
          imageUrl,
        });
        setAds((prev) => [created, ...prev]);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ثبت آگهی با خطا مواجه شد.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSold = async (ad: ClassifiedAd) => {
    setActionBusy(true);
    const nextStatus = ad.status === 'active' ? 'sold' : 'active';
    try {
      await updateClassifiedAdStatus(ad.id, nextStatus);
      setAds((prev) => prev.map((a) => (a.id === ad.id ? { ...a, status: nextStatus } : a)));
      setSelectedAd((prev) => (prev && prev.id === ad.id ? { ...prev, status: nextStatus } : prev));
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteAd = async (adId: string) => {
    setActionBusy(true);
    try {
      await deleteClassifiedAd(adId);
      setAds((prev) => prev.filter((a) => a.id !== adId));
      setSelectedAd(null);
      setConfirmDeleteId(null);
    } finally {
      setActionBusy(false);
    }
  };

  const handleSeedSamples = async () => {
    if (seeding) return;
    setSeeding(true);
    try {
      const created = await seedSampleAdsForUser(currentUser.id, currentUser.name);
      setAds((prev) => [...created, ...prev]);
    } finally {
      setSeeding(false);
    }
  };

  const filteredAds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ads.filter((ad) => {
      if (selectedCategory !== 'all' && ad.category !== selectedCategory) return false;
      if (onlyActive && ad.status !== 'active') return false;
      if (onlyMine && ad.ownerId !== currentUser.id) return false;
      if (!q) return true;
      return (
        ad.title.toLowerCase().includes(q) ||
        ad.description.toLowerCase().includes(q) ||
        ad.region.toLowerCase().includes(q) ||
        ad.ownerName.toLowerCase().includes(q) ||
        ad.shortCode.toLowerCase().includes(q) ||
        getAdCategoryLabel(ad.category).includes(q)
      );
    });
  }, [ads, selectedCategory, onlyActive, onlyMine, searchQuery, currentUser.id]);

  const closeDetailModal = () => {
    setSelectedAd(null);
    setConfirmDeleteId(null);
    if (initialShortCode && onClearShortCode) {
      onClearShortCode();
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              بازار و اشتراک آگهی‌های ماهورجان
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            ثبت و اشتراک‌گذاری آگهی با لینک کوتاه اختصاصی برای نهاده‌ها، محصولات دامی و باغی، ادوات، زمین، نیروی کار و کالاهای روزمره
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>ثبت آگهی جدید</span>
        </button>
      </div>

      {/* Search + Quick Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در عنوان آگهی، شهر، نام فروشنده یا کد کوتاه..."
              className="w-full min-h-[44px] pr-10 pl-9 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="پاک کردن جستجو"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOnlyActive((v) => !v)}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                onlyActive
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              فقط موجود
            </button>
            <button
              type="button"
              onClick={() => setOnlyMine((v) => !v)}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                onlyMine
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              آگهی‌های من
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            همه دسته‌ها ({toPersianDigits(ads.length)})
          </button>
          {AD_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-emerald-700 text-white font-semibold'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1 tabular-nums">
        <span>نمایش {toPersianDigits(filteredAds.length)} آگهی</span>
        {selectedCategory !== 'all' && (
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
          >
            نمایش همه دسته‌بندی‌ها
          </button>
        )}
      </div>

      {/* Ads Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="h-36 rounded-lg bg-slate-100 dark:bg-slate-800" />
              <div className="h-4 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-3 w-full rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : filteredAds.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
          <Tag className="w-8 h-8 mx-auto text-slate-400" />
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {ads.length === 0 ? 'هنوز آگهی‌ای در بازار ماهورجان ثبت نشده است' : 'آگهی‌ای با این فیلتر پیدا نشد'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              {ads.length === 0
                ? 'اولین آگهی کشاورزی، محصول مزرعه یا نیازمندی خود را ثبت کنید یا آگهی‌های نمونه را بارگذاری نمایید.'
                : 'عبارت جستجو یا دسته‌بندی انتخاب‌شده را تغییر دهید.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>ثبت آگهی جدید</span>
            </button>
            {ads.length === 0 && (
              <button
                type="button"
                onClick={handleSeedSamples}
                disabled={seeding}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
              >
                {seeding ? 'در حال ثبت آگهی‌های نمونه...' : 'بارگذاری ۳ آگهی نمونه'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAds.map((ad) => {
            const isCopied = copiedId === ad.id;
            return (
              <article
                key={ad.id}
                onClick={() => setSelectedAd(ad)}
                className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col hover:border-emerald-600 dark:hover:border-emerald-500 transition-colors"
              >
                {/* Ad Image or Clean Placeholder */}
                <div className="h-44 bg-slate-100 dark:bg-slate-800/80 relative overflow-hidden flex items-center justify-center">
                  {ad.imageUrl ? (
                    <img
                      src={ad.imageUrl}
                      alt={ad.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-400 dark:text-slate-500">
                      <Tag className="w-8 h-8" />
                      <span className="text-xs font-medium">{getAdCategoryLabel(ad.category)}</span>
                    </div>
                  )}

                  {ad.status === 'sold' && (
                    <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded bg-slate-900/85 text-white text-[11px] font-bold">
                      واگذار شد
                    </div>
                  )}
                </div>

                {/* Body */}
                <div className="p-4 flex-1 flex flex-col gap-2.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap tabular-nums">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {getAdCategoryLabel(ad.category)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ad.region}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatJalaliShort(ad.createdAt)}</span>
                  </div>

                  <h2 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                    {ad.title}
                  </h2>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed flex-1">
                    {ad.description}
                  </p>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums truncate">
                      {ad.priceText}
                    </span>
                    <span className="text-[11px] font-mono-tabular text-slate-400 dark:text-slate-500 shrink-0">
                      ?ad={ad.shortCode}
                    </span>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-1 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAd(ad);
                      }}
                      className="min-h-[42px] px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold transition-colors"
                    >
                      جزئیات و تماس
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleShareOrCopy(ad, e)}
                      className={`min-h-[42px] px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        isCopied
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>لینک کپی شد</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          <span>اشتراک لینک</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selectedAd && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={closeDetailModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {getAdCategoryLabel(selectedAd.category)}
                </span>
                <span>·</span>
                <span>کد {selectedAd.shortCode}</span>
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                aria-label="بستن"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {selectedAd.imageUrl && (
                <div className="rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 max-h-72 flex items-center justify-center">
                  <img
                    src={selectedAd.imageUrl}
                    alt={selectedAd.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                    {selectedAd.title}
                  </h2>
                  {selectedAd.status === 'sold' && (
                    <span className="px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold shrink-0">
                      واگذار شد
                    </span>
                  )}
                </div>

                <div className="text-base font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {selectedAd.priceText}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>منطقه: {selectedAd.region}</span>
                </div>
                <div className="flex items-center gap-2">
                  <UserIcon className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>آگهی‌دهنده: {selectedAd.ownerName}</span>
                </div>
                <div className="flex items-center gap-2 sm:col-span-2 tabular-nums">
                  <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="font-semibold text-slate-900 dark:text-white">
                    راه ارتباطی: {selectedAd.contactInfo}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  توضیحات آگهی
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {selectedAd.description}
                </p>
              </div>

              {/* Short Share Link Box */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Link2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>لینک کوتاه اختصاصی آگهی</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={buildShortLink(selectedAd.shortCode)}
                    className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono-tabular text-slate-700 dark:text-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => handleShareOrCopy(selectedAd)}
                    className="min-h-[40px] px-3.5 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold flex items-center gap-1.5 shrink-0"
                  >
                    {copiedId === selectedAd.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>کپی / اشتراک</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Owner Controls */}
              {selectedAd.ownerId === currentUser.id && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(selectedAd)}
                      disabled={actionBusy}
                      className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>ویرایش</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSold(selectedAd)}
                      disabled={actionBusy}
                      className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {selectedAd.status === 'active'
                        ? 'علامت‌گذاری: واگذار شد'
                        : 'بازگردانی به حالت فعال'}
                    </button>
                  </div>

                  {confirmDeleteId === selectedAd.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteAd(selectedAd.id)}
                        disabled={actionBusy}
                        className="min-h-[40px] px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                      >
                        تأیید حذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        انصراف
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedAd.id)}
                      className="min-h-[40px] px-3 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف آگهی</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
          >
            <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {editingAd ? 'ویرایش آگهی' : 'ثبت آگهی جدید در ماهورجان'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="بستن فرم"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  دسته‌بندی آگهی
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AdCategory)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                >
                  {AD_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  عنوان آگهی
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={AD_LIMITS.TITLE_MAX}
                  required
                  placeholder="مثلاً: فروش کود هیومیک اسید اسپانیایی یا تخم‌مرغ محلی"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    قیمت / شرایط
                  </label>
                  <input
                    type="text"
                    value={priceText}
                    onChange={(e) => setPriceText(e.target.value)}
                    maxLength={AD_LIMITS.PRICE_MAX}
                    placeholder="مثلاً: ۱۲ میلیون تومان / توافقی"
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    شهر / منطقه
                  </label>
                  <input
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    maxLength={AD_LIMITS.REGION_MAX}
                    required
                    placeholder="مثلاً: قزوین، تاکستان"
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  شماره تماس یا شناسه پیام‌رسان
                </label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  maxLength={AD_LIMITS.CONTACT_MAX}
                  required
                  placeholder="مثلاً: ۰۹۱۲۳۴۵۶۷۸۹ (تماس یا ایتا)"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  تصویر آگهی (اختیاری)
                </label>
                {imageUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 h-40 bg-slate-100 dark:bg-slate-800">
                    <img src={imageUrl} alt="پیش‌نمایش" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="absolute top-2 left-2 min-h-[36px] px-2.5 rounded-lg bg-slate-900/80 text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>حذف عکس</span>
                    </button>
                  </div>
                ) : (
                  <label className="min-h-[52px] px-4 py-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-600 cursor-pointer flex items-center justify-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                    <ImagePlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>{uploadingImage ? 'در حال فشرده‌سازی و آپلود...' : 'انتخاب عکس محصول یا کالا'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageFileChange}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  توضیحات آگهی
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={AD_LIMITS.DESC_MAX}
                  required
                  placeholder="جزئیات کیفیت، مقدار، شرایط تحویل یا معاوضه را بنویسید..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[44px] px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingImage}
                  className="min-h-[44px] px-5 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-bold disabled:opacity-60"
                >
                  {submitting
                    ? 'در حال ذخیره...'
                    : editingAd
                      ? 'ذخیره تغییرات'
                      : 'انتشار آگهی و ساخت لینک کوتاه'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
