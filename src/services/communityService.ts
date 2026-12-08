import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CommunityPost,
  FieldStory,
  NewsArticle,
  NewsCategory,
  PostComment,
  SupportTicket,
  TicketCategory,
  TicketReply,
  VideoItem,
  VideoPlatform,
  VideoTopic,
} from '../types';

export const ADMIN_EMAIL = 'a.dehghan3469@gmail.com';

export function isAdminUser(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === ADMIN_EMAIL);
}

function clampStr(val: string | undefined | null, max: number, fallback = ''): string {
  return String(val ?? fallback).trim().slice(0, max);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function sanitizeImageUrl(url?: string): string {
  const clean = clampStr(url, 300, '');
  if (
    clean === '' ||
    /^\/uploads\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(clean) ||
    /^https:\/\/.*$/.test(clean)
  ) {
    return clean;
  }
  return '';
}

// ==========================================
// 1. STORIES (24-HOUR EXPIRY) & POSTS FEED
// ==========================================

export async function loadActiveStories(): Promise<FieldStory[]> {
  const path = 'stories';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const now = Date.now();
    const list: FieldStory[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      const expiresAt = toIsoString(data.expiresAt);
      if (new Date(expiresAt).getTime() <= now) continue;
      list.push({
        id: d.id,
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'کاربر ماهورجان'),
        caption: String(data.caption || ''),
        imageUrl: String(data.imageUrl || ''),
        createdAt: toIsoString(data.createdAt),
        expiresAt,
      });
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createFieldStory(
  uid: string,
  authorName: string,
  imageUrl: string,
  caption: string
): Promise<FieldStory> {
  const path = 'stories';
  try {
    const safeImg = sanitizeImageUrl(imageUrl);
    if (!safeImg) {
      throw new Error('لطفاً یک تصویر معتبر برای استوری انتخاب کنید.');
    }
    const expiresDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const payload = {
      authorId: uid,
      authorName: clampStr(authorName, 100, 'کاربر ماهورجان'),
      caption: clampStr(caption, 300, ''),
      imageUrl: safeImg,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(expiresDate),
    };
    const docRef = await addDoc(collection(db, path), payload);
    return {
      id: docRef.id,
      authorId: payload.authorId,
      authorName: payload.authorName,
      caption: payload.caption,
      imageUrl: payload.imageUrl,
      createdAt: new Date().toISOString(),
      expiresAt: expiresDate.toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFieldStory(storyId: string): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCommunityPosts(): Promise<CommunityPost[]> {
  const path = 'posts';
  try {
    const snap = await getDocs(query(collection(db, path), limit(60)));
    const list: CommunityPost[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'کاربر ماهورجان'),
        caption: String(data.caption || ''),
        region: String(data.region || ''),
        imageUrl: String(data.imageUrl || ''),
        likeIds: Array.isArray(data.likeIds) ? (data.likeIds as string[]) : [],
        createdAt: toIsoString(data.createdAt),
      };
    });
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCommunityPost(
  uid: string,
  authorName: string,
  caption: string,
  region: string,
  imageUrl: string
): Promise<CommunityPost> {
  const path = 'posts';
  try {
    const payload = {
      authorId: uid,
      authorName: clampStr(authorName, 100, 'کاربر ماهورجان'),
      caption: clampStr(caption, 1500),
      region: clampStr(region, 120, ''),
      imageUrl: sanitizeImageUrl(imageUrl),
      likeIds: [] as string[],
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, path), payload);
    return {
      id: docRef.id,
      ...payload,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function togglePostLike(
  postId: string,
  uid: string,
  currentlyLiked: boolean
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      likeIds: currentlyLiked ? arrayRemove(uid) : arrayUnion(uid),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadPostComments(postId: string): Promise<PostComment[]> {
  const path = `posts/${postId}/comments`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const list: PostComment[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        postId: String(data.postId || postId),
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'کاربر ماهورجان'),
        text: String(data.text || ''),
        createdAt: toIsoString(data.createdAt),
      };
    });
    return list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addPostComment(
  postId: string,
  uid: string,
  authorName: string,
  text: string
): Promise<PostComment> {
  const path = `posts/${postId}/comments`;
  try {
    const payload = {
      postId,
      authorId: uid,
      authorName: clampStr(authorName, 100, 'کاربر ماهورجان'),
      text: clampStr(text, 500),
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, path), payload);
    return {
      id: docRef.id,
      ...payload,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ==========================================
// 2. NEWS PORTAL (ADMIN WRITES + FIRESTORE)
// ==========================================

export async function loadNewsFromFirestore(): Promise<NewsArticle[]> {
  const path = 'news';
  try {
    const snap = await getDocs(query(collection(db, path), limit(60)));
    const list: NewsArticle[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'تحریریه ماهورجان'),
        title: String(data.title || ''),
        summary: String(data.summary || ''),
        content: String(data.content || ''),
        category: (data.category as NewsCategory) || 'agriculture',
        sourceName: String(data.sourceName || 'ماهورجان'),
        isMinistrySpecial: Boolean(data.isMinistrySpecial),
        imageUrl: String(data.imageUrl || ''),
        publishedAt: String(data.publishedAt || new Date().toISOString().slice(0, 10)),
        createdAt: toIsoString(data.createdAt),
      };
    });
    return list.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createNewsArticle(
  uid: string,
  authorName: string,
  input: {
    title: string;
    summary: string;
    content: string;
    category: NewsCategory;
    sourceName: string;
    isMinistrySpecial: boolean;
    imageUrl?: string;
    publishedAt: string;
  }
): Promise<NewsArticle> {
  const path = 'news';
  try {
    const publishedAt = /^\d{4}-\d{2}-\d{2}$/.test(input.publishedAt)
      ? input.publishedAt
      : new Date().toISOString().slice(0, 10);
    const payload = {
      authorId: uid,
      authorName: clampStr(authorName, 100, 'تحریریه ماهورجان'),
      title: clampStr(input.title, 200),
      summary: clampStr(input.summary, 400),
      content: clampStr(input.content, 5000),
      category: input.category,
      sourceName: clampStr(input.sourceName, 120, 'دفتر فنی ماهورجان'),
      isMinistrySpecial: Boolean(input.isMinistrySpecial || input.category === 'ministry_jihad'),
      imageUrl: sanitizeImageUrl(input.imageUrl),
      publishedAt,
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, path), payload);
    return {
      id: docRef.id,
      ...payload,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteNewsArticle(newsId: string): Promise<void> {
  const path = `news/${newsId}`;
  try {
    await deleteDoc(doc(db, 'news', newsId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// 3. EDUCATIONAL VIDEOS
// ==========================================

export async function loadVideosFromFirestore(): Promise<VideoItem[]> {
  const path = 'videos';
  try {
    const snap = await getDocs(query(collection(db, path), limit(60)));
    const list: VideoItem[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'کاربر ماهورجان'),
        title: String(data.title || ''),
        platform: (data.platform as VideoPlatform) || 'aparat',
        topic: (data.topic as VideoTopic) || 'agronomy',
        videoUrl: String(data.videoUrl || ''),
        description: String(data.description || ''),
        durationText: String(data.durationText || 'آموزشی'),
        createdAt: toIsoString(data.createdAt),
      };
    });
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createVideoItem(
  uid: string,
  authorName: string,
  input: {
    title: string;
    platform: VideoPlatform;
    topic: VideoTopic;
    videoUrl: string;
    description: string;
    durationText: string;
  }
): Promise<VideoItem> {
  const path = 'videos';
  try {
    const cleanUrl = clampStr(input.videoUrl, 500);
    if (!cleanUrl.startsWith('https://')) {
      throw new Error('آدرس ویدیو باید با https:// آغاز شود.');
    }
    const payload = {
      authorId: uid,
      authorName: clampStr(authorName, 100, 'کاربر ماهورجان'),
      title: clampStr(input.title, 160),
      platform: input.platform,
      topic: input.topic,
      videoUrl: cleanUrl,
      description: clampStr(input.description, 600, ''),
      durationText: clampStr(input.durationText, 40, 'ویدئوی آموزشی'),
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, path), payload);
    return {
      id: docRef.id,
      ...payload,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteVideoItem(videoId: string): Promise<void> {
  const path = `videos/${videoId}`;
  try {
    await deleteDoc(doc(db, 'videos', videoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// 4. TECHNICAL OFFICE TICKETS (PRIVATE & PUBLIC)
// ==========================================

export async function loadPublicTickets(): Promise<SupportTicket[]> {
  const path = 'tickets';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('visibility', '==', 'public'), limit(60))
    );
    const list = snap.docs.map((d) => mapTicket(d.id, d.data() as Record<string, unknown>));
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadMyTickets(uid: string): Promise<SupportTicket[]> {
  const path = 'tickets';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('authorId', '==', uid), limit(60))
    );
    const list = snap.docs.map((d) => mapTicket(d.id, d.data() as Record<string, unknown>));
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAllTicketsForAdmin(): Promise<SupportTicket[]> {
  const path = 'tickets';
  try {
    const snap = await getDocs(query(collection(db, path), limit(80)));
    const list = snap.docs.map((d) => mapTicket(d.id, d.data() as Record<string, unknown>));
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function mapTicket(id: string, data: Record<string, unknown>): SupportTicket {
  return {
    id,
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'کاربر ماهورجان'),
    subject: String(data.subject || ''),
    category: (data.category as TicketCategory) || 'other',
    description: String(data.description || ''),
    imageUrl: String(data.imageUrl || ''),
    visibility: data.visibility === 'private' ? 'private' : 'public',
    farmName: String(data.farmName || ''),
    status: data.status === 'answered' ? 'answered' : 'open',
    adminReply: String(data.adminReply || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function createSupportTicket(
  uid: string,
  authorName: string,
  input: {
    subject: string;
    category: TicketCategory;
    description: string;
    imageUrl?: string;
    visibility: 'private' | 'public';
    farmName?: string;
  }
): Promise<SupportTicket> {
  const path = 'tickets';
  try {
    const payload = {
      authorId: uid,
      authorName: clampStr(authorName, 100, 'کاربر ماهورجان'),
      subject: clampStr(input.subject, 140),
      category: input.category,
      description: clampStr(input.description, 1500),
      imageUrl: sanitizeImageUrl(input.imageUrl),
      visibility: input.visibility,
      farmName: clampStr(input.farmName, 120, ''),
      status: 'open' as const,
      adminReply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, path), payload);
    const nowIso = new Date().toISOString();
    return {
      id: docRef.id,
      ...payload,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function replyAsAdminToTicket(
  ticketId: string,
  adminReply: string
): Promise<void> {
  const path = `tickets/${ticketId}`;
  try {
    await updateDoc(doc(db, 'tickets', ticketId), {
      status: 'answered',
      adminReply: clampStr(adminReply, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSupportTicket(ticketId: string): Promise<void> {
  const path = `tickets/${ticketId}`;
  try {
    await deleteDoc(doc(db, 'tickets', ticketId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadTicketReplies(ticketId: string): Promise<TicketReply[]> {
  const path = `tickets/${ticketId}/replies`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const list: TicketReply[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ticketId: String(data.ticketId || ticketId),
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || 'کاربر ماهورجان'),
        text: String(data.text || ''),
        isExpert: Boolean(data.isExpert),
        createdAt: toIsoString(data.createdAt),
      };
    });
    return list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addTicketReply(
  ticketId: string,
  uid: string,
  authorName: string,
  text: string,
  isExpert: boolean
): Promise<TicketReply> {
  const path = `tickets/${ticketId}/replies`;
  try {
    const payload = {
      ticketId,
      authorId: uid,
      authorName: clampStr(authorName, 100, 'کاربر ماهورجان'),
      text: clampStr(text, 600),
      isExpert,
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, path), payload);
    return {
      id: docRef.id,
      ...payload,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
