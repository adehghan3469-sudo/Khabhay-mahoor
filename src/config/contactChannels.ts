export interface ContactChannelConfig {
  id: 'email' | 'eitaa' | 'whatsapp' | 'rubika' | 'telegram';
  label: string;
  handleOrAddress: string;
  href: string;
  placeholderNote: string;
}

/**
 * راه‌های ارتباطی دفتر فنی ماهورجان
 * مقادیر زیر بعداً به‌صورت دستی توسط مدیر سامانه تکمیل می‌شوند.
 */
export const TECHNICAL_OFFICE_CONTACTS: ContactChannelConfig[] = [
  {
    id: 'email',
    label: 'ایمیل دفتر فنی',
    handleOrAddress: 'در حال تکمیل (به‌زودی)',
    href: '',
    placeholderNote: 'آدرس ایمیل رسمی پس از ثبت نهایی فعال می‌شود',
  },
  {
    id: 'eitaa',
    label: 'پیام‌رسان ایتا',
    handleOrAddress: 'آیدی ایتا (به‌زودی)',
    href: '',
    placeholderNote: 'شناسه رسمی دفتر فنی در ایتا',
  },
  {
    id: 'whatsapp',
    label: 'واتساپ مشاوره',
    handleOrAddress: 'شماره واتساپ (به‌زودی)',
    href: '',
    placeholderNote: 'پاسخ‌گویی سریع تصاویر آفات و بیماری‌ها',
  },
  {
    id: 'rubika',
    label: 'روبیکا ماهورجان',
    handleOrAddress: 'آیدی روبیکا (به‌زودی)',
    href: '',
    placeholderNote: 'کانال و ارتباط مستقیم روبیکا',
  },
  {
    id: 'telegram',
    label: 'تلگرام کارشناسان',
    handleOrAddress: 'آیدی تلگرام (به‌زودی)',
    href: '',
    placeholderNote: 'پشتیبانی تخصصی تلگرام',
  },
];
