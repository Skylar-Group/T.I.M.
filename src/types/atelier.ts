export type PublicPageKey = 'home' | 'courses' | 'gallery' | 'artisans' | 'contact' | 'member';

export type FieldVisibilityMap = Record<string, boolean>;

export function isFieldVisible(map: FieldVisibilityMap | undefined, key: string): boolean {
  return map?.[key] !== false;
}

export interface NavItem {
  id: string;
  label: string;
  pageKey: PublicPageKey;
  isVisible: boolean;
  order: number;
}

export interface PhilosophyPillar {
  id: string;
  number: string;
  title: string;
  description: string;
  isVisible: boolean;
  fieldVisibility?: FieldVisibilityMap;
}

export interface CustomBlock {
  id: string;
  pageKey: PublicPageKey;
  title: string;
  subtitle: string;
  body: string;
  imageUrl: string;
  imageVisible: boolean;
  ctaLabel: string;
  ctaTarget: PublicPageKey;
  isVisible: boolean;
  order: number;
  fieldVisibility?: FieldVisibilityMap;
}

export interface HeroSlide {
  id: string;
  imageUrl: string;
  caption?: string;
  captionVisible?: boolean;
  isVisible: boolean;
  order: number;
}

export type HeroKickerSize = 'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl';

export const HERO_KICKER_SIZE_CLASS: Record<HeroKickerSize, string> = {
  xs: 'text-xs',
  sm: 'text-sm',
  base: 'text-base',
  lg: 'text-lg',
  xl: 'text-xl',
  '2xl': 'text-xl md:text-2xl',
  '3xl': 'text-2xl md:text-3xl',
};

export const HERO_KICKER_SIZE_OPTIONS: Array<{ value: HeroKickerSize; label: string; px: string }> = [
  { value: 'xs', label: '極小（預設）', px: '12px' },
  { value: 'sm', label: '小型', px: '14px' },
  { value: 'base', label: '標準', px: '16px' },
  { value: 'lg', label: '中大', px: '18px' },
  { value: 'xl', label: '放大', px: '20px' },
  { value: '2xl', label: '特大', px: '24px' },
  { value: '3xl', label: '醒目', px: '30px' },
];

export type HeroSlideLayout = '6-6' | '5-7' | '4-8' | 'full-bottom' | 'full-top';
export type HeroSlideAspectRatio = '16-10' | '16-9' | '3-2' | '4-3' | '21-9' | 'auto-lg';
export type HeroSlideImageFit = 'cover' | 'contain';

export const HERO_SLIDE_LAYOUT_OPTIONS: Array<{
  value: HeroSlideLayout;
  label: string;
  desc: string;
}> = [
  { value: '6-6', label: '經典對半 50 : 50', desc: '文字 6 欄 / 幻燈片 6 欄' },
  { value: '5-7', label: '寬幅視覺 42 : 58（推薦）', desc: '文字 5 欄 / 幻燈片 7 欄' },
  { value: '4-8', label: '大圖焦點 33 : 67', desc: '文字 4 欄 / 幻燈片 8 欄' },
  { value: 'full-bottom', label: '上文下圖 · 全寬大視窗', desc: '幻燈片佔滿 100% 頁面寬度' },
  { value: 'full-top', label: '上圖下文 · 全寬大視窗', desc: '幻燈片置頂佔滿 100% 寬度' },
];

export const HERO_SLIDE_ASPECT_OPTIONS: Array<{
  value: HeroSlideAspectRatio;
  label: string;
}> = [
  { value: '16-10', label: '16 : 10 黃金寬幅（推薦）' },
  { value: '16-9', label: '16 : 9 寬螢幕比例' },
  { value: '3-2', label: '3 : 2 攝影比例' },
  { value: '4-3', label: '4 : 3 加高畫框' },
  { value: '21-9', label: '21 : 9 電影寬景' },
  { value: 'auto-lg', label: '依原圖比例（最高 720px）' },
];

export const HERO_SLIDE_ASPECT_CLASS: Record<HeroSlideAspectRatio, string> = {
  '16-10': 'aspect-[16/10]',
  '16-9': 'aspect-video',
  '3-2': 'aspect-[3/2]',
  '4-3': 'aspect-[4/3]',
  '21-9': 'aspect-[21/9]',
  'auto-lg': '',
};

export interface SiteContent {
  brandName: string;
  brandVisible: boolean;
  brandLogoUrl: string;
  brandLogoVisible: boolean;
  navItems: NavItem[];
  maxNavItems?: number;
  hero: {
    isVisible: boolean;
    kicker: string;
    kickerSize?: HeroKickerSize;
    title: string;
    subtitle: string;
    ctaText: string;
    secondaryCtaText: string;
    imageUrl: string;
    imageVisible: boolean;
    slides?: HeroSlide[];
    slideAutoPlay?: boolean;
    slideIntervalSec?: number;
    slideLayout?: HeroSlideLayout;
    slideAspectRatio?: HeroSlideAspectRatio;
    slideImageFit?: HeroSlideImageFit;
    fieldVisibility?: FieldVisibilityMap;
  };
  philosophy: {
    isVisible: boolean;
    title: string;
    subtitle: string;
    description: string;
    imageUrl: string;
    imageVisible: boolean;
    pillars: PhilosophyPillar[];
    fieldVisibility?: FieldVisibilityMap;
  };
  coursesSection: {
    isVisible: boolean;
    title: string;
    subtitle: string;
    emptyText: string;
    fieldVisibility?: FieldVisibilityMap;
  };
  gallerySection: {
    isVisible: boolean;
    title: string;
    subtitle: string;
    fieldVisibility?: FieldVisibilityMap;
  };
  artisansSection: {
    isVisible: boolean;
    title: string;
    subtitle: string;
    fieldVisibility?: FieldVisibilityMap;
  };
  contactSection: {
    isVisible: boolean;
    title: string;
    subtitle: string;
    address: string;
    phone: string;
    adminNotifyWhatsapp?: string;
    email: string;
    hours: string;
    mapNote: string;
    formTitle: string;
    submitText: string;
    fieldVisibility?: FieldVisibilityMap;
  };
  paymentConfig: {
    bankName: string;
    bankCode: string;
    accountNumber: string;
    accountName: string;
    transferNotice: string;
    fieldVisibility?: FieldVisibilityMap;
  };
  footer: {
    isVisible: boolean;
    tagline: string;
    copyrightText: string;
    addressLine: string;
    browserTabTitle?: string;
    fieldVisibility?: FieldVisibilityMap;
  };
  customBlocks: CustomBlock[];
  updatedBy: string;
  updatedAt?: unknown;
}

export interface CmsRevision {
  id: string;
  revisionTitle: string;
  note: string;
  targetType: 'site_content' | 'full_snapshot';
  snapshot: SiteContent;
  editorName: string;
  editorPhone: string;
  ownerUid: string;
  createdAt?: unknown;
}

export interface MediaAsset {
  id: string;
  title: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes: number;
  category: 'cms' | 'course' | 'gallery' | 'artisan' | 'receipt';
  isPublic: boolean;
  uploadedByUid: string;
  createdAt?: unknown;
}

export type CourseStatus = 'recruiting' | 'ongoing' | 'completed';

export type CourseApprovalStatus =
  | 'pending_admin'
  | 'pending_artisan_confirm'
  | 'artisan_confirmed'
  | 'approved'
  | 'rejected';

export type ArtisanApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface Course {
  id: string;
  title: string;
  category: string;
  level: string;
  duration: string;
  startTime?: string;
  endTime?: string;
  totalSessions?: number;
  sessionDates?: string[];
  courseStatus?: CourseStatus;
  instructorPayPerSession?: number;
  instructorFee?: number;
  materialCost?: number;
  sessionPayOverrides?: Record<string, number>;
  price: number;
  maxSeats: number;
  enrolledCount: number;
  scheduleText: string;
  location: string;
  summary: string;
  description: string;
  materialsIncluded: string;
  imageUrl: string;
  imageUrls?: string[];
  imageVisible: boolean;
  artisanId: string;
  artisanName: string;
  isVisible: boolean;
  order: number;
  fieldVisibility?: FieldVisibilityMap;
  approvalStatus?: CourseApprovalStatus;
  reviewNote?: string;
  lastEditedByRole?: 'artisan' | 'admin';
  artisanConfirmedAt?: string;
  publishedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Artisan {
  id: string;
  ownerUid?: string;
  name: string;
  specialty: string;
  yearsExperience: number;
  phone?: string;
  defaultSessionPay?: number;
  quote: string;
  bio: string;
  avatarUrl: string;
  imageVisible: boolean;
  isVisible: boolean;
  order: number;
  fieldVisibility?: FieldVisibilityMap;
  approvalStatus?: ArtisanApprovalStatus;
  reviewNote?: string;
  hasPasscode?: boolean;
  depositRequiredAmount?: number;
  depositStatus?: 'unpaid' | 'held' | 'partial_refunded' | 'refunded';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GalleryWork {
  id: string;
  title: string;
  category: string;
  artisanName: string;
  year: string;
  story: string;
  imageUrl: string;
  imageVisible: boolean;
  isVisible: boolean;
  order: number;
  fieldVisibility?: FieldVisibilityMap;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Member {
  id: string;
  ownerUid: string;
  phone: string;
  name: string;
  email: string;
  pinHash: string;
  notes: string;
  status: 'active' | 'suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PaymentMethod = 'online_card' | 'bank_transfer';
export type PaymentStatus =
  | 'pending_payment'
  | 'awaiting_verification'
  | 'paid'
  | 'needs_revision'
  | 'cancelled'
  | 'refunded';

export interface Enrollment {
  id: string;
  enrollmentCode: string;
  ownerUid: string;
  memberId: string;
  memberName: string;
  memberPhone: string;
  courseId: string;
  courseTitle: string;
  courseCategory: string;
  sessionDate: string;
  seats: number;
  totalAmount: number;
  refundAmount?: number;
  refundReason?: string;
  refundedAt?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  cardLastFour: string;
  transferLastFive: string;
  receiptMediaId: string;
  studentNote: string;
  adminNote: string;
  verifiedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type InstructorAttendanceStatus = 'present' | 'leave' | 'substitute' | 'cancelled';

export interface InstructorSessionRecord {
  id: string;
  artisanId: string;
  artisanName: string;
  courseId: string;
  courseTitle: string;
  sessionDate: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  startTime: string;
  endTime: string;
  durationText: string;
  attendanceStatus: InstructorAttendanceStatus;
  substituteName: string;
  payAmount: number;
  instructorFee?: number;
  materialCost?: number;
  payStatus: 'unpaid' | 'paid';
  paidAt?: string;
  payoutMethod?: string;
  payoutRef?: string;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ArtisanDepositDirection = 'deposit_in' | 'deposit_refund';

export interface ArtisanDepositRecord {
  id: string;
  artisanId: string;
  artisanName: string;
  courseId?: string;
  courseTitle?: string;
  direction: ArtisanDepositDirection;
  amount: number;
  transactionDate: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  method: string;
  referenceNo: string;
  status: 'confirmed' | 'cancelled';
  note: string;
  recordedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemberNotification {
  id: string;
  ownerUid: string;
  memberId: string;
  enrollmentId: string;
  title: string;
  message: string;
  type: 'payment_verified' | 'payment_rejected' | 'enrollment_created' | 'system';
  isRead: boolean;
  createdAt?: unknown;
  readAt?: unknown;
}

export interface ContactSubmission {
  id: string;
  ownerUid: string;
  name: string;
  phone: string;
  email: string;
  inquiryType: string;
  message: string;
  status: 'new' | 'in_progress' | 'resolved';
  adminReplyNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminPermissions {
  cms: boolean;
  media: boolean;
  courses: boolean;
  artisans?: boolean;
  members: boolean;
  payments: boolean;
  accounting?: boolean;
  forms: boolean;
  analytics: boolean;
  admins: boolean;
}

export interface AdminUser {
  id: string;
  phone: string;
  name: string;
  roleTitle: string;
  boundEmail: string;
  pinHash: string;
  isSuperAdmin: boolean;
  isActive: boolean;
  permissions: AdminPermissions;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudioTimeSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
  note?: string;
}

export interface OpenDateEntry {
  slotIds: string[];
  note?: string;
}

export interface StudioOpenSchedule {
  id: string;
  timeSlots: StudioTimeSlot[];
  openDates: Record<string, OpenDateEntry>;
  restrictArtisanToOpenDates: boolean;
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

