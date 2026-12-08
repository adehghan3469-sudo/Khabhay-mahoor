import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Headphones,
  ImagePlus,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Farm,
  SupportTicket,
  TicketCategory,
  TicketReply,
  UserProfile,
} from '../types';
import { TECHNICAL_OFFICE_CONTACTS } from '../config/contactChannels';
import {
  addTicketReply,
  createSupportTicket,
  deleteSupportTicket,
  isAdminUser,
  loadAllTicketsForAdmin,
  loadMyTickets,
  loadPublicTickets,
  loadTicketReplies,
  replyAsAdminToTicket,
} from '../services/communityService';
import { compressAndUploadImage } from '../utils/imageUpload';
import { formatJalaliShort, toPersianDigits } from '../utils/jalali';

interface SupportOfficePanelProps {
  currentUser: UserProfile;
  farms: Farm[];
}

const TICKET_CATEGORIES: Array<{ id: TicketCategory; label: string }> = [
  { id: 'pest', label: 'آفات و حشرات مزرعه' },
  { id: 'weed', label: 'علف‌های هرز' },
  { id: 'disease', label: 'بیماری قارچی / باکتریایی' },
  { id: 'soil_nutrition', label: 'تغذیه و کمبود عناصر' },
  { id: 'irrigation', label: 'مشکلات آبیاری و خاک' },
  { id: 'machinery', label: 'ادوات و کالیبراسیون سمپاش' },
  { id: 'other', label: 'سایر پرسش‌های فنی' },
];

function getTicketCategoryLabel(cat: TicketCategory): string {
  return TICKET_CATEGORIES.find((c) => c.id === cat)?.label || 'پرسش فنی';
}

export const SupportOfficePanel: React.FC<SupportOfficePanelProps> = ({
  currentUser,
  farms,
}) => {
  const isAdmin = isAdminUser(currentUser.identifier);
  const [scopeTab, setScopeTab] = useState<'public' | 'mine' | 'admin'>('public');

  const [publicTickets, setPublicTickets] = useState<SupportTicket[]>([]);
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);
  const [adminTickets, setAdminTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Ticket Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('pest');
  const [farmName, setFarmName] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'public'>('private');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Selected Ticket Detail / Replies
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [replies, setReplies] = useState<TicketReply[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [adminReplyInput, setAdminReplyInput] = useState('');

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const [pubList, mineList] = await Promise.all([
        loadPublicTickets(),
        loadMyTickets(currentUser.id),
      ]);
      setPublicTickets(pubList);
      setMyTickets(mineList);
      if (isAdmin) {
        const allList = await loadAllTicketsForAdmin();
        setAdminTickets(allList);
      }
    } finally {
      setLoading(false);
    }
  }, [currentUser.id, isAdmin]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const openTicketDetail = async (ticket: SupportTicket) => {
    setActiveTicket(ticket);
    setAdminReplyInput(ticket.adminReply || '');
    setLoadingReplies(true);
    try {
      const list = await loadTicketReplies(ticket.id);
      setReplies(list);
    } finally {
      setLoadingReplies(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingImg(true);
    try {
      const url = await compressAndUploadImage(file);
      setImageUrl(url);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در آپلود تصویر.');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (subject.trim().length < 2) {
      setFormError('موضوع درخواست باید حداقل ۲ کاراکتر باشد.');
      return;
    }
    if (description.trim().length < 5) {
      setFormError('شرح مشکل یا علائم مشاهده‌شده باید حداقل ۵ کاراکتر باشد.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createSupportTicket(currentUser.id, currentUser.name, {
        subject,
        category,
        description,
        imageUrl,
        visibility,
        farmName,
      });
      setMyTickets((prev) => [created, ...prev]);
      if (created.visibility === 'public') {
        setPublicTickets((prev) => [created, ...prev]);
        setScopeTab('public');
      } else {
        setScopeTab('mine');
      }
      if (isAdmin) setAdminTickets((prev) => [created, ...prev]);
      setFormOpen(false);
      setSubject('');
      setDescription('');
      setImageUrl('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'ثبت درخواست با خطا مواجه شد.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const created = await addTicketReply(
        activeTicket.id,
        currentUser.id,
        currentUser.name,
        replyText,
        isAdmin
      );
      setReplies((prev) => [...prev, created]);
      setReplyText('');
    } finally {
      setSendingReply(false);
    }
  };

  const handleSaveAdminOfficialReply = async () => {
    if (!activeTicket || !isAdmin || !adminReplyInput.trim()) return;
    await replyAsAdminToTicket(activeTicket.id, adminReplyInput);
    const updated: SupportTicket = {
      ...activeTicket,
      status: 'answered',
      adminReply: adminReplyInput.trim(),
      updatedAt: new Date().toISOString(),
    };
    setActiveTicket(updated);
    setPublicTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setMyTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setAdminTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteTicket = async (id: string) => {
    await deleteSupportTicket(id);
    setPublicTickets((prev) => prev.filter((t) => t.id !== id));
    setMyTickets((prev) => prev.filter((t) => t.id !== id));
    setAdminTickets((prev) => prev.filter((t) => t.id !== id));
    setActiveTicket(null);
  };

  const visibleTickets =
    scopeTab === 'public' ? publicTickets : scopeTab === 'mine' ? myTickets : adminTickets;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Headphones className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              ارتباط با دفتر فنی مهندسی ماهورجان و گزارش مشکل
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            ارسال تصویر آفات، علف‌هرز و بیماری‌های گیاهی به‌صورت خصوصی (فقط مدیر) یا عمومی (تعامل همه کاربران)
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setFarmName(farms[0]?.name || '');
            setFormOpen(true);
          }}
          className="min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>ارسال درخواست / مشکل جدید</span>
        </button>
      </div>

      {/* Contact Channels Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Mail className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>راه‌های ارتباط مستقیم با دفتر فنی ماهورجان</span>
          </h2>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            شناسه‌ها به‌زودی تکمیل می‌شوند
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {TECHNICAL_OFFICE_CONTACTS.map((ch) => (
            <div
              key={ch.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1"
            >
              <div className="text-xs font-bold text-slate-900 dark:text-white">{ch.label}</div>
              {ch.href ? (
                <a
                  href={ch.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono-tabular text-emerald-700 dark:text-emerald-400 hover:underline block truncate"
                >
                  {ch.handleOrAddress}
                </a>
              ) : (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {ch.handleOrAddress}
                </div>
              )}
              <div className="text-[11px] text-slate-400 dark:text-slate-500 line-clamp-1">
                {ch.placeholderNote}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Tabs: Public Community vs My Requests vs Admin */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setScopeTab('public')}
          className={`min-h-[42px] px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            scopeTab === 'public'
              ? 'bg-emerald-700 text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>پرسش‌ها و مسائل عمومی ({toPersianDigits(publicTickets.length)})</span>
        </button>

        <button
          type="button"
          onClick={() => setScopeTab('mine')}
          className={`min-h-[42px] px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            scopeTab === 'mine'
              ? 'bg-emerald-700 text-white'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>درخواست‌های من ({toPersianDigits(myTickets.length)})</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setScopeTab('admin')}
            className={`min-h-[42px] px-4 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              scopeTab === 'admin'
                ? 'bg-emerald-700 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>کارتابل مدیر ({toPersianDigits(adminTickets.length)})</span>
          </button>
        )}
      </div>

      {/* Ticket List */}
      {loading ? (
        <div className="text-xs text-slate-500">در حال دریافت درخواست‌ها...</div>
      ) : visibleTickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <MessageSquare className="w-8 h-8 mx-auto text-slate-400" />
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            موردی در این بخش ثبت نشده است
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            می‌توانید عکس آفت، علف هرز یا پرسش فنی خود را برای دفتر فنی ارسال کنید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleTickets.map((t) => (
            <article
              key={t.id}
              onClick={() => openTicketDetail(t)}
              className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-600 transition-colors flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {getTicketCategoryLabel(t.category)}
                  </span>
                  <span>·</span>
                  <span>{t.visibility === 'private' ? 'خصوصی (مدیر)' : 'عمومی'}</span>
                </div>
                <span
                  className={`font-semibold ${
                    t.status === 'answered'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {t.status === 'answered' ? 'پاسخ داده‌شده' : 'در انتظار بررسی'}
                </span>
              </div>

              <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                {t.subject}
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {t.description}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span>
                  {t.authorName}
                  {t.farmName ? ` · ${t.farmName}` : ''}
                </span>
                <span>{formatJalaliShort(t.createdAt)}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Detail & Discussion Modal */}
      {activeTicket && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveTicket(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="space-y-1">
                <div className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1.5 tabular-nums">
                  <span>{getTicketCategoryLabel(activeTicket.category)}</span>
                  <span>·</span>
                  <span>
                    {activeTicket.visibility === 'private'
                      ? 'ارسال خصوصی برای مدیر'
                      : 'ارسال عمومی (مدیر + کاربران)'}
                  </span>
                  <span>·</span>
                  <span>{formatJalaliShort(activeTicket.createdAt)}</span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  {activeTicket.subject}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveTicket(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeTicket.imageUrl && (
              <div className="rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 max-h-72 flex items-center justify-center">
                <img
                  src={activeTicket.imageUrl}
                  alt={activeTicket.subject}
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {activeTicket.description}
            </p>

            {/* Official Technical Office Reply */}
            {activeTicket.adminReply && (
              <div className="rounded-xl border border-emerald-600/40 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-1.5">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>پاسخ رسمی کارشناس دفتر فنی ماهورجان</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {activeTicket.adminReply}
                </p>
              </div>
            )}

            {/* Admin Official Reply Box */}
            {isAdmin && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-2">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  ثبت پاسخ رسمی کارشناس / مدیر
                </div>
                <textarea
                  rows={3}
                  value={adminReplyInput}
                  onChange={(e) => setAdminReplyInput(e.target.value)}
                  maxLength={1000}
                  placeholder="توصیه فنی یا نسخه پیشنهادی دفتر فنی را بنویسید..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  onClick={handleSaveAdminOfficialReply}
                  className="min-h-[40px] px-4 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                >
                  ثبت پاسخ رسمی
                </button>
              </div>
            )}

            {/* Interactive Replies Thread */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                گفتگو و همفکری ({toPersianDigits(replies.length)})
              </div>

              {loadingReplies ? (
                <div className="text-xs text-slate-400">در حال بارگذاری...</div>
              ) : replies.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  هنوز پاسخی در این بخش ثبت نشده است.
                </div>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {replies.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {r.authorName}
                          {r.isExpert ? ' · کارشناس ماهورجان' : ''}
                        </span>
                        <span className="tabular-nums">{formatJalaliShort(r.createdAt)}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {r.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddReply} className="flex gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  maxLength={600}
                  placeholder="نظر یا تجربه خود را بنویسید..."
                  className="flex-1 min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  type="submit"
                  disabled={sendingReply}
                  className="min-h-[44px] px-4 rounded-lg bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>ارسال</span>
                </button>
              </form>
            </div>

            {(activeTicket.authorId === currentUser.id || isAdmin) && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleDeleteTicket(activeTicket.id)}
                  className="min-h-[40px] px-3 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف درخواست</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Ticket Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                ارسال درخواست یا گزارش مشکل مزرعه
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 rounded-lg text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitTicket} className="space-y-3.5">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              {/* Visibility Option */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  نحوه ارسال درخواست
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibility('private')}
                    className={`min-h-[48px] px-3 py-2 rounded-lg border text-right text-xs transition-colors ${
                      visibility === 'private'
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      <span>فقط برای مدیر (خصوصی)</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVisibility('public')}
                    className={`min-h-[48px] px-3 py-2 rounded-lg border text-right text-xs transition-colors ${
                      visibility === 'public'
                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5" />
                      <span>مدیر + همه کاربران (عمومی)</span>
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    موضوع مشکل
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TicketCategory)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    {TICKET_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    مزرعه مرتبط (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={farmName}
                    onChange={(e) => setFarmName(e.target.value)}
                    maxLength={120}
                    placeholder="نام مزرعه"
                    className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  عنوان درخواست
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                  maxLength={140}
                  placeholder="مثلاً: زردی نوک برگ‌های گندم یا آفت پسیل پسته"
                  className="w-full min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  آپلود عکس علف هرز، آفت یا برگ بیمار (اختیاری)
                </label>
                {imageUrl ? (
                  <div className="relative rounded-xl overflow-hidden h-40 bg-slate-100 dark:bg-slate-800">
                    <img src={imageUrl} alt="تصویر مشکل" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="absolute top-2 left-2 px-2.5 py-1.5 rounded-lg bg-slate-900/80 text-white text-xs"
                    >
                      حذف عکس
                    </button>
                  </div>
                ) : (
                  <label className="min-h-[52px] px-4 py-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-600 cursor-pointer flex items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <ImagePlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>{uploadingImg ? 'در حال آپلود...' : 'انتخاب عکس آفت یا عارضه گیاهی'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload}
                      disabled={uploadingImg}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  شرح کامل مشکل و سوابق سمپاشی
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  maxLength={1500}
                  placeholder="علائم مشاهده‌شده، تاریخ آخرین آبیاری یا سمپاشی و سطح درگیر را بنویسید..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingImg}
                className="w-full min-h-[44px] rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 text-sm font-bold disabled:opacity-60"
              >
                {submitting ? 'در حال ارسال...' : 'ثبت و ارسال درخواست'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
