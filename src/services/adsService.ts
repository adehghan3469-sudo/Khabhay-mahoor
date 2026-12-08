import {
  addDoc,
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
import type { AdCategory, ClassifiedAd } from '../types';

export const AD_LIMITS = {
  OWNER_NAME_MAX: 100,
  SHORT_CODE_MIN: 4,
  SHORT_CODE_MAX: 12,
  TITLE_MIN: 2,
  TITLE_MAX: 140,
  DESC_MIN: 5,
  DESC_MAX: 1500,
  PRICE_MIN: 1,
  PRICE_MAX: 80,
  REGION_MIN: 1,
  REGION_MAX: 120,
  CONTACT_MIN: 3,
  CONTACT_MAX: 120,
  IMAGE_URL_MAX: 300,
};

export const AD_CATEGORIES: Array<{ id: AdCategory; label: string }> = [
  { id: 'seeds', label: 'بذر و نهال' },
  { id: 'fertilizer', label: 'کود و سم' },
  { id: 'machinery', label: 'ماشین‌آلات و ادوات' },
  { id: 'land', label: 'زمین و باغ' },
  { id: 'livestock', label: 'محصولات دامی' },
  { id: 'eggs', label: 'تخم‌مرغ و طیور' },
  { id: 'dairy', label: 'لبنیات محلی' },
  { id: 'farm_tools', label: 'لوازم ریز مزرعه' },
  { id: 'labor', label: 'نیروی کار' },
  { id: 'clothing', label: 'لباس و پوشاک' },
  { id: 'home_appliances', label: 'لوازم خانگی' },
  { id: 'digital', label: 'لوازم دیجیتال' },
  { id: 'other', label: 'سایر آگهی‌ها' },
];

export function getAdCategoryLabel(category: AdCategory): string {
  return AD_CATEGORIES.find((c) => c.id === category)?.label || 'سایر آگهی‌ها';
}

function clampStr(val: string | undefined | null, max: number, fallback = ''): string {
  const s = String(val ?? fallback).trim();
  return s.slice(0, max);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function generateShortCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'MH';
  for (let i = 0; i < 5; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function mapDocToAd(id: string, data: Record<string, unknown>): ClassifiedAd {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'کاربر ماهورجان'),
    shortCode: String(data.shortCode || id.slice(0, 6)),
    title: String(data.title || ''),
    category: (data.category as AdCategory) || 'other',
    description: String(data.description || ''),
    priceText: String(data.priceText || 'توافقی'),
    region: String(data.region || ''),
    contactInfo: String(data.contactInfo || ''),
    imageUrl: String(data.imageUrl || ''),
    status: data.status === 'sold' ? 'sold' : 'active',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function loadClassifiedAds(): Promise<ClassifiedAd[]> {
  const path = 'ads';
  try {
    const q = query(collection(db, path), limit(80));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapDocToAd(d.id, d.data() as Record<string, unknown>));
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadAdByShortCode(shortCode: string): Promise<ClassifiedAd | null> {
  const cleanCode = shortCode.replace(/[^a-zA-Z0-9]/g, '').slice(0, AD_LIMITS.SHORT_CODE_MAX);
  if (cleanCode.length < AD_LIMITS.SHORT_CODE_MIN) return null;

  const path = 'ads';
  try {
    const q = query(collection(db, path), where('shortCode', '==', cleanCode), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapDocToAd(d.id, d.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateAdInput {
  title: string;
  category: AdCategory;
  description: string;
  priceText: string;
  region: string;
  contactInfo: string;
  imageUrl?: string;
}

export async function createClassifiedAd(
  uid: string,
  ownerName: string,
  input: CreateAdInput
): Promise<ClassifiedAd> {
  const path = 'ads';
  try {
    const shortCode = generateShortCode();
    const safeImage = clampStr(input.imageUrl, AD_LIMITS.IMAGE_URL_MAX, '');
    const validImage =
      safeImage === '' ||
      /^\/uploads\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(safeImage) ||
      /^https:\/\/.*$/.test(safeImage)
        ? safeImage
        : '';

    const docPayload = {
      ownerId: uid,
      ownerName: clampStr(ownerName, AD_LIMITS.OWNER_NAME_MAX, 'کاربر ماهورجان'),
      shortCode,
      title: clampStr(input.title, AD_LIMITS.TITLE_MAX),
      category: input.category,
      description: clampStr(input.description, AD_LIMITS.DESC_MAX),
      priceText: clampStr(input.priceText, AD_LIMITS.PRICE_MAX, 'توافقی'),
      region: clampStr(input.region, AD_LIMITS.REGION_MAX, 'ایران'),
      contactInfo: clampStr(input.contactInfo, AD_LIMITS.CONTACT_MAX),
      imageUrl: validImage,
      status: 'active' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const docRef = await addDoc(collection(db, path), docPayload);
    const nowIso = new Date().toISOString();
    return {
      id: docRef.id,
      ownerId: docPayload.ownerId,
      ownerName: docPayload.ownerName,
      shortCode: docPayload.shortCode,
      title: docPayload.title,
      category: docPayload.category,
      description: docPayload.description,
      priceText: docPayload.priceText,
      region: docPayload.region,
      contactInfo: docPayload.contactInfo,
      imageUrl: docPayload.imageUrl,
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateClassifiedAd(
  adId: string,
  input: CreateAdInput & { status: 'active' | 'sold' }
): Promise<void> {
  const path = `ads/${adId}`;
  try {
    const safeImage = clampStr(input.imageUrl, AD_LIMITS.IMAGE_URL_MAX, '');
    const validImage =
      safeImage === '' ||
      /^\/uploads\/[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(safeImage) ||
      /^https:\/\/.*$/.test(safeImage)
        ? safeImage
        : '';

    await updateDoc(doc(db, 'ads', adId), {
      title: clampStr(input.title, AD_LIMITS.TITLE_MAX),
      category: input.category,
      description: clampStr(input.description, AD_LIMITS.DESC_MAX),
      priceText: clampStr(input.priceText, AD_LIMITS.PRICE_MAX, 'توافقی'),
      region: clampStr(input.region, AD_LIMITS.REGION_MAX, 'ایران'),
      contactInfo: clampStr(input.contactInfo, AD_LIMITS.CONTACT_MAX),
      imageUrl: validImage,
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateClassifiedAdStatus(
  adId: string,
  status: 'active' | 'sold'
): Promise<void> {
  const path = `ads/${adId}`;
  try {
    await updateDoc(doc(db, 'ads', adId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClassifiedAd(adId: string): Promise<void> {
  const path = `ads/${adId}`;
  try {
    await deleteDoc(doc(db, 'ads', adId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleAdsForUser(
  uid: string,
  ownerName: string
): Promise<ClassifiedAd[]> {
  const samples: CreateAdInput[] = [
    {
      title: 'فروش بذر گندم آبی گواهی‌شده رقم میهن (بوجاری و ضدعفونی)',
      category: 'seeds',
      description:
        'عرضه مستقیم ۵ تن بذر مادری و گواهی‌شده گندم رقم میهن با قوه نامیه بالای ۹۵ درصد، مناسب مناطق معتدل و سردسیر. بسته‌بندی در کیسه‌های ۵۰ کیلویی.',
      priceText: 'کیلویی ۳۸,۰۰۰ تومان',
      region: 'دشت قزوین، آبیک',
      contactInfo: '۰۹۱۲۰۰۰۰۱۰۱ (تماس و ایتا)',
      imageUrl: '',
    },
    {
      title: 'تراکتور رومانی مدل ۸۴ کاملاً سالم و آماده به کار',
      category: 'machinery',
      description:
        'موتور و گیربکس به شرط مکانیک، لاستیک‌های عقب ۸۰ درصد، پمپ هیدرولیک تازه سرویس شده. معاوضه با ادوات دنباله‌بند کشاورزی نیز بررسی می‌شود.',
      priceText: '۶۸۰ میلیون تومان',
      region: 'کرمانشاه، اسلام‌آباد غرب',
      contactInfo: '۰۹۱۸۰۰۰۰۲۰۲',
      imageUrl: '',
    },
    {
      title: 'تخم‌مرغ بومی و کره محلی گاوی تولید روز مزرعه',
      category: 'eggs',
      description:
        'تولید روزانه مزرعه ارگانیک بدون آنتی‌بیوتیک، تغذیه با یونجه و دانه طبیعی. امکان ارسال منظم هفتگی به فروشگاه‌ها و خانواده‌ها.',
      priceText: 'شانه‌ای ۲۱۰,۰۰۰ تومان',
      region: 'مازندران، آمل',
      contactInfo: '۰۹۱۱۰۰۰۰۳۰۳ (واتساپ)',
      imageUrl: '',
    },
  ];

  const created: ClassifiedAd[] = [];
  for (const s of samples) {
    const ad = await createClassifiedAd(uid, ownerName, s);
    created.push(ad);
  }
  return created;
}
