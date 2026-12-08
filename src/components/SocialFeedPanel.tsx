import React, { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Clock,
  Heart,
  ImagePlus,
  MapPin,
  MessageCircle,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { CommunityPost, FieldStory, PostComment, UserProfile } from '../types';
import {
  addPostComment,
  createCommunityPost,
  createFieldStory,
  deleteCommunityPost,
  deleteFieldStory,
  isAdminUser,
  loadActiveStories,
  loadCommunityPosts,
  loadPostComments,
  togglePostLike,
} from '../services/communityService';
import { compressAndUploadImage } from '../utils/imageUpload';
import { formatJalaliShort, toPersianDigits } from '../utils/jalali';

interface SocialFeedPanelProps {
  currentUser: UserProfile;
}

export const SocialFeedPanel: React.FC<SocialFeedPanelProps> = ({ currentUser }) => {
  const [stories, setStories] = useState<FieldStory[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);

  // Active Story Viewer Modal
  const [viewingStory, setViewingStory] = useState<FieldStory | null>(null);

  // Story Create Modal
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [storyImageUrl, setStoryImageUrl] = useState('');
  const [storyCaption, setStoryCaption] = useState('');
  const [uploadingStoryImg, setUploadingStoryImg] = useState(false);
  const [submittingStory, setSubmittingStory] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);

  // Post Create Form (Inline collapsible / modal)
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [postCaption, setPostCaption] = useState('');
  const [postRegion, setPostRegion] = useState('');
  const [postImageUrl, setPostImageUrl] = useState('');
  const [uploadingPostImg, setUploadingPostImg] = useState(false);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);

  // Comments Drawer / Expanded per post
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, PostComment[]>>({});
  const [loadingCommentsId, setLoadingCommentsId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});
  const [sendingCommentId, setSendingCommentId] = useState<string | null>(null);

  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);

  const isAdmin = isAdminUser(currentUser.identifier);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sList, pList] = await Promise.all([loadActiveStories(), loadCommunityPosts()]);
      setStories(sList);
      setPosts(pList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleStoryImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStoryError(null);
    setUploadingStoryImg(true);
    try {
      const url = await compressAndUploadImage(file);
      setStoryImageUrl(url);
    } catch (err) {
      setStoryError(err instanceof Error ? err.message : 'خطا در آپلود تصویر استوری.');
    } finally {
      setUploadingStoryImg(false);
      e.target.value = '';
    }
  };

  const handleCreateStory = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoryError(null);
    if (!storyImageUrl) {
      setStoryError('برای انتشار استوری ۲۴ ساعته، انتخاب عکس الزامی است.');
      return;
    }
    setSubmittingStory(true);
    try {
      const created = await createFieldStory(
        currentUser.id,
        currentUser.name,
        storyImageUrl,
        storyCaption
      );
      setStories((prev) => [created, ...prev]);
      setStoryModalOpen(false);
      setStoryImageUrl('');
      setStoryCaption('');
    } catch (err) {
      setStoryError(err instanceof Error ? err.message : 'ثبت استوری ناموفق بود.');
    } finally {
      setSubmittingStory(false);
    }
  };

  const handleDeleteStory = async (storyId: string) => {
    await deleteFieldStory(storyId);
    setStories((prev) => prev.filter((s) => s.id !== storyId));
    setViewingStory(null);
  };

  const handlePostImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPostError(null);
    setUploadingPostImg(true);
    try {
      const url = await compressAndUploadImage(file);
      setPostImageUrl(url);
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'خطا در آپلود تصویر پست.');
    } finally {
      setUploadingPostImg(false);
      e.target.value = '';
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostError(null);
    if (postCaption.trim().length < 2) {
      setPostError('متن یا توضیح پست باید حداقل ۲ کاراکتر باشد.');
      return;
    }
    setSubmittingPost(true);
    try {
      const created = await createCommunityPost(
        currentUser.id,
        currentUser.name,
        postCaption,
        postRegion,
        postImageUrl
      );
      setPosts((prev) => [created, ...prev]);
      setPostModalOpen(false);
      setPostCaption('');
      setPostRegion('');
      setPostImageUrl('');
    } catch (err) {
      setPostError(err instanceof Error ? err.message : 'انتشار پست ناموفق بود.');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleToggleLike = async (post: CommunityPost) => {
    const liked = post.likeIds.includes(currentUser.id);
    // Optimistic update
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== post.id) return p;
        return {
          ...p,
          likeIds: liked
            ? p.likeIds.filter((id) => id !== currentUser.id)
            : [...p.likeIds, currentUser.id],
        };
      })
    );
    await togglePostLike(post.id, currentUser.id, liked);
  };

  const handleToggleComments = async (postId: string) => {
    if (expandedPostId === postId) {
      setExpandedPostId(null);
      return;
    }
    setExpandedPostId(postId);
    if (!commentsByPost[postId]) {
      setLoadingCommentsId(postId);
      try {
        const list = await loadPostComments(postId);
        setCommentsByPost((prev) => ({ ...prev, [postId]: list }));
      } finally {
        setLoadingCommentsId(null);
      }
    }
  };

  const handleAddComment = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = (commentDraft[postId] || '').trim();
    if (!text) return;
    setSendingCommentId(postId);
    try {
      const created = await addPostComment(postId, currentUser.id, currentUser.name, text);
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), created],
      }));
      setCommentDraft((prev) => ({ ...prev, [postId]: '' }));
    } finally {
      setSendingCommentId(null);
    }
  };

  const handleDeletePost = async (postId: string) => {
    await deleteCommunityPost(postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setConfirmDeletePostId(null);
  };

  const remainingHours = (expiresAt: string): number => {
    const diff = new Date(expiresAt).getTime() - Date.now();
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60)));
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto w-full">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              داستان‌ها و شبکه مزرعه‌داران ماهورجان
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            اشتراک تجربه کشت، تصاویر مزرعه و طبیعت، و استوری‌های ۲۴ ساعته از حال‌وهوای روز مزرعه
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setPostError(null);
            setPostModalOpen(true);
          }}
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>انتشار پست جدید</span>
        </button>
      </div>

      {/* 24-Hour Stories Strip */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>استوری‌های ۲۴ ساعته مزارع ({toPersianDigits(stories.length)})</span>
          </h2>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            حذف خودکار پس از ۲۴ ساعت
          </span>
        </div>

        <div className="flex items-start gap-3.5 overflow-x-auto pb-1">
          {/* Add Story Tile */}
          <button
            type="button"
            onClick={() => {
              setStoryError(null);
              setStoryModalOpen(true);
            }}
            className="flex flex-col items-center gap-1.5 shrink-0 w-20 group"
          >
            <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-emerald-600/70 dark:border-emerald-500/70 bg-emerald-50/50 dark:bg-emerald-950/30 flex items-center justify-center text-emerald-700 dark:text-emerald-400 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-950/60 transition-colors">
              <Plus className="w-6 h-6" />
            </div>
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate w-full text-center">
              استوری جدید
            </span>
          </button>

          {stories.map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => setViewingStory(story)}
              className="flex flex-col items-center gap-1.5 shrink-0 w-20 group"
            >
              <div className="w-16 h-16 rounded-2xl p-0.5 border-2 border-emerald-600 dark:border-emerald-400 overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img
                  src={story.imageUrl}
                  alt={story.authorName}
                  className="w-full h-full object-cover rounded-[13px] group-hover:scale-105 transition-transform"
                />
              </div>
              <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate w-full text-center">
                {story.authorName}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Main Feed */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="h-4 w-40 rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-40 rounded-lg bg-slate-100 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <Camera className="w-8 h-8 mx-auto text-slate-400" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            هنوز پستی در فید مزرعه‌داران ثبت نشده است
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            اولین تصویر یا گزارش کوتاه از مزرعه، سمپاشی، آبیاری یا طبیعت منطقه خود را به اشتراک بگذارید.
          </p>
          <button
            type="button"
            onClick={() => setPostModalOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>ثبت اولین پست</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const isLiked = post.likeIds.includes(currentUser.id);
            const isOwner = post.authorId === currentUser.id || isAdmin;
            const comments = commentsByPost[post.id] || [];
            const commentsExpanded = expandedPostId === post.id;

            return (
              <article
                key={post.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                {/* Author Header */}
                <div className="px-4 py-3.5 flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {post.authorName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 tabular-nums">
                      <span>{formatJalaliShort(post.createdAt)}</span>
                      {post.region && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="w-3 h-3" />
                            {post.region}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {isOwner && (
                    <div>
                      {confirmDeletePostId === post.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            className="min-h-[36px] px-2.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                          >
                            حذف شود
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePostId(null)}
                            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                          >
                            لغو
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePostId(post.id)}
                          aria-label="حذف پست"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Image */}
                {post.imageUrl && (
                  <div className="bg-slate-100 dark:bg-slate-950 max-h-[460px] flex items-center justify-center overflow-hidden">
                    <img
                      src={post.imageUrl}
                      alt={post.caption.slice(0, 50)}
                      className="w-full max-h-[460px] object-cover"
                      loading="lazy"
                    />
                  </div>
                )}

                {/* Caption & Actions */}
                <div className="p-4 space-y-3">
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {post.caption}
                  </p>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(post)}
                      className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 tabular-nums transition-colors ${
                        isLiked
                          ? 'border-rose-500/50 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                      <span>{toPersianDigits(post.likeIds.length)} پسند</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleComments(post.id)}
                      className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                        commentsExpanded
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>
                        {commentsExpanded ? 'بستن دیدگاه‌ها' : 'دیدگاه‌ها و گفتگو'}
                      </span>
                    </button>
                  </div>

                  {/* Comments Section */}
                  {commentsExpanded && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      {loadingCommentsId === post.id ? (
                        <div className="text-xs text-slate-400">در حال دریافت دیدگاه‌ها...</div>
                      ) : comments.length === 0 ? (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          هنوز دیدگاهی ثبت نشده است؛ اولین نظر را بنویسید.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {comments.map((c) => (
                            <div
                              key={c.id}
                              className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                  {c.authorName}
                                </span>
                                <span className="tabular-nums">{formatJalaliShort(c.createdAt)}</span>
                              </div>
                              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                {c.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      <form onSubmit={(e) => handleAddComment(post.id, e)} className="flex gap-2">
                        <input
                          type="text"
                          value={commentDraft[post.id] || ''}
                          onChange={(e) =>
                            setCommentDraft((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          maxLength={500}
                          placeholder="دیدگاه یا پرسش خود را بنویسید..."
                          className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                        />
                        <button
                          type="submit"
                          disabled={sendingCommentId === post.id}
                          className="min-h-[44px] px-4 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-xs font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>ارسال</span>
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Story Viewer Modal */}
      {viewingStory && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setViewingStory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl"
          >
            <div className="px-4 py-3 flex items-center justify-between text-white border-b border-slate-800">
              <div>
                <div className="text-sm font-bold">{viewingStory.authorName}</div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  اعتبار باقی‌مانده: {toPersianDigits(remainingHours(viewingStory.expiresAt))} ساعت
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(viewingStory.authorId === currentUser.id || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteStory(viewingStory.id)}
                    className="p-2 rounded-lg text-rose-400 hover:bg-slate-800"
                    title="حذف استوری"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingStory(null)}
                  className="p-2 rounded-lg text-slate-300 hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="bg-black max-h-[65vh] flex items-center justify-center">
              <img
                src={viewingStory.imageUrl}
                alt={viewingStory.caption || viewingStory.authorName}
                className="w-full max-h-[65vh] object-contain"
              />
            </div>

            {viewingStory.caption && (
              <div className="p-4 text-sm text-slate-100 leading-relaxed bg-slate-900">
                {viewingStory.caption}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Story Modal */}
      {storyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setStoryModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                ثبت استوری ۲۴ ساعته
              </h2>
              <button
                type="button"
                onClick={() => setStoryModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStory} className="space-y-4">
              {storyError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
                  {storyError}
                </div>
              )}

              {storyImageUrl ? (
                <div className="relative rounded-xl overflow-hidden h-52 bg-slate-100 dark:bg-slate-800">
                  <img src={storyImageUrl} alt="استوری" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setStoryImageUrl('')}
                    className="absolute top-2 left-2 px-2.5 py-1.5 rounded-lg bg-slate-900/80 text-white text-xs"
                  >
                    تغییر عکس
                  </button>
                </div>
              ) : (
                <label className="min-h-[120px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-600 cursor-pointer flex flex-col items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <ImagePlus className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
                  <span>
                    {uploadingStoryImg ? 'در حال آپلود...' : 'انتخاب عکس مزرعه یا فعالیت امروز'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleStoryImageChange}
                    disabled={uploadingStoryImg}
                    className="hidden"
                  />
                </label>
              )}

              <input
                type="text"
                value={storyCaption}
                onChange={(e) => setStoryCaption(e.target.value)}
                maxLength={300}
                placeholder="شرح کوتاه روی استوری (اختیاری)..."
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />

              <button
                type="submit"
                disabled={submittingStory || uploadingStoryImg}
                className="w-full min-h-[44px] rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-bold disabled:opacity-60"
              >
                {submittingStory ? 'در حال انتشار...' : 'انتشار استوری ۲۴ ساعته'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create Post Modal */}
      {postModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPostModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                انتشار پست جدید در فید مزرعه‌داران
              </h2>
              <button
                type="button"
                onClick={() => setPostModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4">
              {postError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
                  {postError}
                </div>
              )}

              <textarea
                rows={4}
                value={postCaption}
                onChange={(e) => setPostCaption(e.target.value)}
                maxLength={1500}
                required
                placeholder="تجربه کشت، نتیجه کوددهی، وضعیت محصول یا تصویر زیبای طبیعت مزرعه را بنویسید..."
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />

              <input
                type="text"
                value={postRegion}
                onChange={(e) => setPostRegion(e.target.value)}
                maxLength={120}
                placeholder="منطقه / شهر (اختیاری، مثلاً: دشت مغان)"
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />

              {postImageUrl ? (
                <div className="relative rounded-xl overflow-hidden h-44 bg-slate-100 dark:bg-slate-800">
                  <img src={postImageUrl} alt="پیش‌نمایش پست" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setPostImageUrl('')}
                    className="absolute top-2 left-2 px-2.5 py-1.5 rounded-lg bg-slate-900/80 text-white text-xs"
                  >
                    حذف عکس
                  </button>
                </div>
              ) : (
                <label className="min-h-[52px] px-4 py-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-600 cursor-pointer flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <ImagePlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>{uploadingPostImg ? 'در حال آپلود...' : 'افزودن عکس مزرعه یا طبیعت (اختیاری)'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handlePostImageChange}
                    disabled={uploadingPostImg}
                    className="hidden"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={submittingPost || uploadingPostImg}
                className="w-full min-h-[44px] rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-bold disabled:opacity-60"
              >
                {submittingPost ? 'در حال انتشار...' : 'انتشار پست'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
