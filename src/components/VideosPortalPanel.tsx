import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  Film,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { UserProfile, VideoItem, VideoPlatform, VideoTopic } from '../types';
import {
  BUILTIN_VIDEOS,
  getVideoPlatformLabel,
  getVideoTopicLabel,
  resolveEmbedUrl,
  VIDEO_PLATFORMS,
  VIDEO_TOPICS,
} from '../data/builtinNewsAndVideos';
import {
  createVideoItem,
  deleteVideoItem,
  isAdminUser,
  loadVideosFromFirestore,
} from '../services/communityService';
import { toPersianDigits } from '../utils/jalali';

interface VideosPortalPanelProps {
  currentUser: UserProfile;
}

export const VideosPortalPanel: React.FC<VideosPortalPanelProps> = ({ currentUser }) => {
  const [firestoreVideos, setFirestoreVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState<VideoTopic | 'all'>('all');
  const [selectedPlatform, setSelectedPlatform] = useState<VideoPlatform | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [playingVideo, setPlayingVideo] = useState<VideoItem | null>(null);

  // Add video modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<VideoPlatform>('aparat');
  const [topic, setTopic] = useState<VideoTopic>('agronomy');
  const [videoUrl, setVideoUrl] = useState('');
  const [durationText, setDurationText] = useState('۱۰ دقیقه · فارسی');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isAdmin = isAdminUser(currentUser.identifier);

  const fetchVideos = useCallback(async () => {
    setLoading(true);
    try {
      const list = await loadVideosFromFirestore();
      setFirestoreVideos(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVideos();
  }, [fetchVideos]);

  const allVideos = useMemo(
    () => [...firestoreVideos, ...BUILTIN_VIDEOS],
    [firestoreVideos]
  );

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allVideos.filter((v) => {
      if (selectedTopic !== 'all' && v.topic !== selectedTopic) return false;
      if (selectedPlatform !== 'all' && v.platform !== selectedPlatform) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        getVideoTopicLabel(v.topic).includes(q) ||
        getVideoPlatformLabel(v.platform).includes(q)
      );
    });
  }, [allVideos, selectedTopic, selectedPlatform, searchQuery]);

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 2) {
      setFormError('عنوان ویدیو را وارد کنید.');
      return;
    }
    if (!videoUrl.trim().startsWith('https://')) {
      setFormError('لینک ویدیو باید با https:// شروع شود (مثلاً لینک آپارات، نماشا یا فرادرس).');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createVideoItem(currentUser.id, currentUser.name, {
        title,
        platform,
        topic,
        videoUrl,
        description,
        durationText,
      });
      setFirestoreVideos((prev) => [created, ...prev]);
      setAddModalOpen(false);
      setTitle('');
      setVideoUrl('');
      setDescription('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در افزودن ویدیو.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteVideoItem(id);
    setFirestoreVideos((prev) => prev.filter((v) => v.id !== id));
    setPlayingVideo(null);
  };

  const activeEmbedUrl = playingVideo
    ? resolveEmbedUrl(playingVideo.videoUrl, playingVideo.platform)
    : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Film className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              آموزش و ویدیوهای تخصصی کشاورزی
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            مجموعه ویدیوهای فارسی و زیرنویس فارسی از آپارات، نماشا، فرادرس، روبیکا و سایر پلتفرم‌های آموزشی با پخش مستقیم (Embed)
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setAddModalOpen(true);
          }}
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>افزودن ویدیوی آموزشی</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو در موضوع، عنوان یا پلتفرم..."
              className="w-full min-h-[44px] pr-10 pl-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>

          <select
            value={selectedPlatform}
            onChange={(e) => setSelectedPlatform(e.target.value as VideoPlatform | 'all')}
            className="min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold shrink-0"
          >
            <option value="all">همه پلتفرم‌ها</option>
            {VIDEO_PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedTopic('all')}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
              selectedTopic === 'all'
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            همه موضوعات ({toPersianDigits(allVideos.length)})
          </button>
          {VIDEO_TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTopic(t.id)}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                selectedTopic === t.id
                  ? 'bg-emerald-700 text-white font-semibold'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Videos Grid */}
      {loading && firestoreVideos.length === 0 && filteredVideos.length === 0 ? (
        <div className="text-xs text-slate-500">در حال بارگذاری ویدیوها...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredVideos.map((vid) => {
            const hasEmbed = Boolean(resolveEmbedUrl(vid.videoUrl, vid.platform));
            return (
              <article
                key={vid.id}
                onClick={() => setPlayingVideo(vid)}
                className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-emerald-600 transition-colors flex flex-col"
              >
                <div className="h-40 bg-slate-900 relative flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-emerald-600/90 text-white flex items-center justify-center">
                    <Play className="w-5 h-5 fill-current mr-0.5" />
                  </div>
                  <div className="absolute bottom-2.5 right-3 text-[11px] text-slate-200 font-medium">
                    {getVideoPlatformLabel(vid.platform)} · {vid.durationText}
                  </div>
                  <div className="absolute top-2.5 left-3 text-[11px] text-slate-300">
                    {hasEmbed ? 'پخش درون‌برنامه‌ای' : 'لینک دوره'}
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {getVideoTopicLabel(vid.topic)}
                  </div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                    {vid.title}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed flex-1">
                    {vid.description}
                  </p>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    مشاهده آموزش ←
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Video Player Modal */}
      {playingVideo && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPlayingVideo(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                  {getVideoPlatformLabel(playingVideo.platform)} · {getVideoTopicLabel(playingVideo.topic)} · {playingVideo.durationText}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  {playingVideo.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeEmbedUrl ? (
              <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-slate-800">
                <iframe
                  src={activeEmbedUrl}
                  title={playingVideo.title}
                  className="w-full h-full"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-6 text-center space-y-3">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  این پلتفرم ({getVideoPlatformLabel(playingVideo.platform)}) امکان پخش مستقیم درون قاب را محدود کرده است؛ از طریق لینک زیر می‌توانید ویدیو/دوره را مستقیماً مشاهده کنید:
                </p>
                <a
                  href={playingVideo.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] px-4 py-2 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>مشاهده در {getVideoPlatformLabel(playingVideo.platform)}</span>
                </a>
              </div>
            )}

            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {playingVideo.description}
            </p>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              <a
                href={playingVideo.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>باز کردن صفحه اصلی منبع</span>
              </a>

              {!playingVideo.isBuiltin &&
                (playingVideo.authorId === currentUser.id || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => handleDelete(playingVideo.id)}
                    className="min-h-[40px] px-3 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف ویدیو</span>
                  </button>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Add Video Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                افزودن ویدیوی آموزشی فارسی
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-2 rounded-lg text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddVideo} className="space-y-3.5">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  عنوان آموزش
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={160}
                  placeholder="مثلاً: آموزش هرس سبز درختان پسته"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    پلتفرم
                  </label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as VideoPlatform)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {VIDEO_PLATFORMS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    دسته‌بندی موضوعی
                  </label>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value as VideoTopic)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {VIDEO_TOPICS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  لینک ویدیو (آپارات، نماشا، فرادرس، روبیکا...)
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  required
                  maxLength={500}
                  placeholder="https://www.aparat.com/v/..."
                  className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono-tabular"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  مدت / زبان
                </label>
                <input
                  type="text"
                  value={durationText}
                  onChange={(e) => setDurationText(e.target.value)}
                  maxLength={40}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  توضیحات کوتاه
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={600}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-bold disabled:opacity-60"
              >
                {submitting ? 'در حال ثبت...' : 'افزودن به کتابخانه ویدیو'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
