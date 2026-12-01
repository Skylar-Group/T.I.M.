import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Layers,
  LogOut,
  MessageCircle,
  Plus,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import {
  auth,
  formatAdminAuthError,
  signInOwnerForOneTimePasscodeSync,
  SUPER_ADMIN_EMAIL,
} from '../lib/firebase';
import {
  adminSetArtisanPin,
  adminUpsertMember,
  adminVerifyEnrollmentPayment,
  AtelierBackupPayload,
  buildAtelierBackupJson,
  changeOwnAdminPin,
  checkAdminPasscodeSyncStatus,
  deleteAdminUser,
  deleteArtisan,
  deleteContactSubmission,
  deleteCourse,
  deleteEnrollment,
  deleteGalleryWork,
  deleteMediaAsset,
  deleteMember,
  DEFAULT_STUDIO_OPEN_SCHEDULE,
  duplicateCourse,
  fetchAllAdminUsers,
  fetchAllArtisanDeposits,
  fetchAllContactSubmissions,
  fetchAllEnrollments,
  fetchAllMediaAssetsForAdmin,
  fetchAllMembers,
  fetchArtisans,
  fetchCmsRevisions,
  fetchCourses,
  fetchGalleryWorks,
  fetchInstructorSessions,
  fetchStudioOpenSchedule,
  formatDateTime,
  loginAdminWithPhonePin,
  logoutAdminSession,
  restoreAtelierBackupJson,
  saveAdminNotifyWhatsapp,
  saveAdminUser,
  saveArtisan,
  saveCourse,
  saveGalleryWork,
  saveInstructorSession,
  seedDatabaseIfEmpty,
  syncAllAdminPasscodes,
  updateContactSubmission,
  uploadMediaAsset,
} from '../services/firestoreService';
import {
  AdminPermissions,
  AdminUser,
  Artisan,
  ArtisanApprovalStatus,
  ArtisanDepositRecord,
  CmsRevision,
  ContactSubmission,
  Course,
  CourseApprovalStatus,
  CourseStatus,
  Enrollment,
  FieldVisibilityMap,
  GalleryWork,
  InstructorSessionRecord,
  isFieldVisible,
  MediaAsset,
  Member,
  PaymentStatus,
  SiteContent,
  StudioOpenSchedule,
} from '../types/atelier';
import { resolveCourseSessionCost } from '../utils/costUtils';
import {
  buildScheduleText,
  calculateTimeRangeDisplay,
  formatDateWithWeekday,
  isTimeRangeWithinSlot,
  minutesToTimeString,
  timeStringToMinutes,
} from '../utils/scheduleUtils';
import { buildWhatsappLink, normalizeWhatsappDigits } from '../utils/whatsappNotify';
import { AdminAccounting } from './AdminAccounting';
import { AdminAnalytics } from './AdminAnalytics';
import { AdminCmsEditor } from './AdminCmsEditor';
import { AdminCourseApprovalCalendar } from './AdminCourseApprovalCalendar';
import { AdminOpenScheduleManager } from './AdminOpenScheduleManager';
import { ArtisanGuideModal } from './ArtisanGuideSection';
import { exportArtisanGuideToDocx } from '../utils/artisanGuideDocx';
import { CalendarMultiDatePicker } from './CalendarMultiDatePicker';
import {
  CleanNumberInput,
  FieldLabelHeader,
  NumberFieldWithVisibility,
  OptionOrCustomField,
  TextAreaFieldWithVisibility,
  TextFieldWithVisibility,
} from './FormControls';
import { resolveCourseImages } from '../utils/courseImages';
import { CourseMultiMediaPicker } from './CourseMultiMediaPicker';
import { MediaImage } from './MediaImage';
import { MediaPickerButton } from './MediaPickerButton';

const COURSE_CATEGORY_OPTIONS = ['陶藝拉坯', '木工車枳', '侘寂茶道', '金工鍛造', '天然染織', '綜合工藝'];
const COURSE_LEVEL_OPTIONS = ['初學入門', '基礎體驗', '進階實作', '全齡親子', '職人專修'];
const COURSE_LOCATION_OPTIONS = ['將軍澳工坊本館', '線上同步直播課程', '企業／機構外展包場'];
const COURSE_SCHEDULE_OPTIONS = [
  '預約制私人／包班時段',
  '每週六小班實作（詳見開課日期）',
  '每週日小班實作（詳見開課日期）',
  '平日夜間療癒班（詳見開課日期）',
];
const COURSE_MATERIALS_OPTIONS = [
  '含天然陶土、礦物釉藥、窯燒費、工作圍裙與茶點',
  '含嚴選實木料、手工工具使用、蜂蠟護木油與茶點',
  '含全套體驗材料、工具借用與專屬茶點',
];
const ARTISAN_SPECIALTY_OPTIONS = [
  '赤陶手拉坯・礦物釉藥',
  '實木車枳・傳統木作',
  '侘寂茶道・器皿美學',
  '手工金工・鍛造工藝',
];
const GALLERY_YEAR_OPTIONS = ['2026', '2025', '2024', '2023'];
const ADMIN_ROLE_OPTIONS = ['工坊總監（全模組）', '課程與 CMS 編輯員', '財務對帳專員', '客服與會員專員'];

const COURSE_STATUS_LABELS: Record<CourseStatus, string> = {
  recruiting: '招生中',
  ongoing: '開課中',
  completed: '已完結',
};

const COURSE_APPROVAL_LABELS: Record<CourseApprovalStatus, string> = {
  pending_admin: '待管理員審批',
  pending_artisan_confirm: '待職人最後確認',
  artisan_confirmed: '職人已確認・待上架',
  approved: '已批核上架',
  rejected: '已拒絕',
};

const ARTISAN_APPROVAL_LABELS: Record<ArtisanApprovalStatus, string> = {
  pending: '待審核職人',
  approved: '已核准公開',
  rejected: '已拒絕',
};

type AdminTab =
  | 'analytics'
  | 'cms'
  | 'media'
  | 'courses'
  | 'artisans'
  | 'payments'
  | 'accounting'
  | 'members'
  | 'forms'
  | 'admins';

interface AdminConsoleProps {
  siteContent: SiteContent;
  onSiteContentChange: (content: SiteContent) => void;
  onCatalogRefresh: () => Promise<void>;
  onExitToStorefront: () => void;
}

const DEFAULT_PERMS: AdminPermissions = {
  cms: true,
  media: true,
  courses: true,
  artisans: true,
  members: false,
  payments: false,
  accounting: false,
  forms: true,
  analytics: false,
  admins: false,
};

const PERMISSION_LABELS: { key: keyof AdminPermissions; label: string }[] = [
  { key: 'analytics', label: '數據分析儀表板' },
  { key: 'cms', label: '全站 CMS 編輯與版本控制' },
  { key: 'media', label: '資料庫圖片媒體庫' },
  { key: 'courses', label: '課程與作品藝廊管理' },
  { key: 'artisans', label: '導師資料管理' },
  { key: 'payments', label: '報名與繳費核對通知' },
  { key: 'accounting', label: '會計結算與導師課酬記錄' },
  { key: 'members', label: '會員資料管理' },
  { key: 'forms', label: '表單資料管理' },
  { key: 'admins', label: '多管理員與權限設定' },
];

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  siteContent,
  onSiteContentChange,
  onCatalogRefresh,
  onExitToStorefront,
}) => {
  const [activeAdmin, setActiveAdmin] = useState<AdminUser | null>(null);
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginNotice, setLoginNotice] = useState('');
  const [needsLegacySync, setNeedsLegacySync] = useState(false);
  const [syncingLegacy, setSyncingLegacy] = useState(false);

  useEffect(() => {
    if (activeAdmin) return;
    let cancelled = false;
    void checkAdminPasscodeSyncStatus().then((synced) => {
      if (!cancelled) {
        setNeedsLegacySync(!synced);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeAdmin]);

  const [tab, setTab] = useState<AdminTab>('analytics');
  const [loadingAll, setLoadingAll] = useState(false);

  // Admin datasets
  const [revisions, setRevisions] = useState<CmsRevision[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [artisans, setArtisans] = useState<Artisan[]>([]);
  const [galleryWorks, setGalleryWorks] = useState<GalleryWork[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [submissions, setSubmissions] = useState<ContactSubmission[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [instructorSessions, setInstructorSessions] = useState<InstructorSessionRecord[]>([]);
  const [artisanDeposits, setArtisanDeposits] = useState<ArtisanDepositRecord[]>([]);
  const [studioOpenSchedule, setStudioOpenSchedule] = useState<StudioOpenSchedule>(
    DEFAULT_STUDIO_OPEN_SCHEDULE
  );

  // Sub-modals & forms
  const [catalogSubTab, setCatalogSubTab] = useState<
    'courses' | 'approval_calendar' | 'schedule' | 'gallery'
  >('courses');
  const [editingCourse, setEditingCourse] = useState<Partial<Course> | null>(null);
  const [requireArtisanConfirmAfterEdit, setRequireArtisanConfirmAfterEdit] = useState(true);
  const [editingArtisan, setEditingArtisan] = useState<Partial<Artisan> | null>(null);
  const [artisanNewPin, setArtisanNewPin] = useState('');
  const [artisanPinError, setArtisanPinError] = useState('');
  const [editingGallery, setEditingGallery] = useState<Partial<GalleryWork> | null>(null);

  // Course & Artisan Filters + Backup
  const [courseApprovalFilter, setCourseApprovalFilter] = useState<'all' | CourseApprovalStatus>('all');
  const [courseStatusFilter, setCourseStatusFilter] = useState<string>('all');
  const [courseArtisanFilter, setCourseArtisanFilter] = useState<string>('all');
  const [courseLevelFilter, setCourseLevelFilter] = useState<string>('all');
  const [courseSearch, setCourseSearch] = useState<string>('');
  const [artisanApprovalFilter, setArtisanApprovalFilter] = useState<'all' | ArtisanApprovalStatus>('all');
  const [artisanSearch, setArtisanSearch] = useState<string>('');
  const [selectedArtisanId, setSelectedArtisanId] = useState<string>('');
  const [artisanLedgerMonth, setArtisanLedgerMonth] = useState<string>('all');
  const [togglingSessionId, setTogglingSessionId] = useState<string>('');
  const [confirmDeleteArtisanId, setConfirmDeleteArtisanId] = useState<string>('');
  const [accountingArtisanFilter, setAccountingArtisanFilter] = useState<string>('all');
  const backupFileRef = useRef<HTMLInputElement>(null);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [backupNotice, setBackupNotice] = useState('');
  const [showArtisanGuideModal, setShowArtisanGuideModal] = useState(false);
  const [exportingArtisanGuide, setExportingArtisanGuide] = useState(false);
  const [adminWhatsappDraft, setAdminWhatsappDraft] = useState(
    siteContent.contactSection.adminNotifyWhatsapp || ''
  );
  const [savingWhatsapp, setSavingWhatsapp] = useState(false);
  const [whatsappSaveMsg, setWhatsappSaveMsg] = useState('');

  useEffect(() => {
    setAdminWhatsappDraft(siteContent.contactSection.adminNotifyWhatsapp || '');
  }, [siteContent.contactSection.adminNotifyWhatsapp]);

  const handleSaveAdminWhatsapp = async () => {
    if (!activeAdmin) return;
    setSavingWhatsapp(true);
    setWhatsappSaveMsg('');
    try {
      const updated = await saveAdminNotifyWhatsapp(siteContent, adminWhatsappDraft, activeAdmin.name);
      onSiteContentChange(updated);
      setWhatsappSaveMsg(
        adminWhatsappDraft.trim()
          ? '已儲存管理員通知 WhatsApp 號碼，職人註冊或提交開班申請即可一鍵發送通知。'
          : '已清除管理員通知 WhatsApp 號碼。'
      );
    } catch (err) {
      setWhatsappSaveMsg(err instanceof Error ? err.message : '儲存失敗，請稍後再試');
    } finally {
      setSavingWhatsapp(false);
    }
  };

  const [editingMember, setEditingMember] = useState<{
    id?: string;
    ownerUid?: string;
    phone: string;
    name: string;
    email: string;
    newPin: string;
    existingPinHash?: string;
    notes: string;
    status: 'active' | 'suspended';
    createdAt?: unknown;
  } | null>(null);

  const [verifyingEnrollment, setVerifyingEnrollment] = useState<Enrollment | null>(null);
  const [verifyNote, setVerifyNote] = useState('');
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [refundReason, setRefundReason] = useState<string>('');

  const [editingAdmin, setEditingAdmin] = useState<{
    id?: string;
    phone: string;
    name: string;
    roleTitle: string;
    boundEmail: string;
    newPin: string;
    existingPinHash?: string;
    isSuperAdmin: boolean;
    isActive: boolean;
    permissions: AdminPermissions;
    createdAt?: unknown;
  } | null>(null);

  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [memberSearch, setMemberSearch] = useState('');
  const mediaFileRef = useRef<HTMLInputElement>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [showOwnPinModal, setShowOwnPinModal] = useState(false);
  const [ownCurrentPin, setOwnCurrentPin] = useState('');
  const [ownNewPin, setOwnNewPin] = useState('');
  const [ownConfirmPin, setOwnConfirmPin] = useState('');
  const [ownPinSaving, setOwnPinSaving] = useState(false);
  const [ownPinError, setOwnPinError] = useState('');
  const [ownPinSuccess, setOwnPinSuccess] = useState('');

  const hasPermission = (key: keyof AdminPermissions) => {
    if (!activeAdmin) return false;
    if (activeAdmin.isSuperAdmin) return true;
    if (key === 'accounting') {
      return Boolean(activeAdmin.permissions?.accounting ?? activeAdmin.permissions?.payments);
    }
    if (key === 'artisans') {
      return Boolean(activeAdmin.permissions?.artisans ?? activeAdmin.permissions?.courses);
    }
    return Boolean(activeAdmin.permissions?.[key]);
  };

  const loadAllAdminData = async () => {
    setLoadingAll(true);
    try {
      const [revs, media, crs, arts, gal, mems, enrs, subs, admins, sessions, deps, openSched] =
        await Promise.all([
          fetchCmsRevisions(),
          fetchAllMediaAssetsForAdmin(),
          fetchCourses(),
          fetchArtisans(),
          fetchGalleryWorks(),
          fetchAllMembers(),
          fetchAllEnrollments(),
          fetchAllContactSubmissions(),
          fetchAllAdminUsers(),
          fetchInstructorSessions(),
          fetchAllArtisanDeposits(),
          fetchStudioOpenSchedule(),
        ]);
      setRevisions(revs);
      setMediaAssets(media);
      setCourses(crs);
      setArtisans(arts);
      setGalleryWorks(gal);
      setMembers(mems);
      setEnrollments(enrs);
      setSubmissions(subs);
      setAdminUsers(admins);
      setInstructorSessions(sessions);
      setArtisanDeposits(deps);
      setStudioOpenSchedule(openSched);
    } catch (err) {
      console.error('Failed to load admin datasets:', err);
    } finally {
      setLoadingAll(false);
    }
  };

  useEffect(() => {
    if (activeAdmin) {
      void loadAllAdminData();
      // Select first permitted tab automatically
      const order: AdminTab[] = [
        'analytics',
        'cms',
        'payments',
        'accounting',
        'courses',
        'artisans',
        'members',
        'forms',
        'media',
        'admins',
      ];
      const firstAllowed = order.find(
        (t) => hasPermission(t)
      );
      if (firstAllowed) setTab(firstAllowed);
    }
  }, [activeAdmin?.id]);

  const handleAdminLogout = async () => {
    await logoutAdminSession();
    setActiveAdmin(null);
  };

  const handleOneTimeLegacySync = async () => {
    setLoginError('');
    setLoginNotice('');
    setSyncingLegacy(true);
    try {
      const ownerUser = await signInOwnerForOneTimePasscodeSync();
      if (ownerUser.email?.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) {
        await signOut(auth);
        setLoginError(
          `首次啟用同步需使用工坊總監信箱（${SUPER_ADMIN_EMAIL}）授權；同步完成後，全員日後皆只需用電話與 6 位數 PIN 登入。`
        );
        return;
      }
      await seedDatabaseIfEmpty();
      await syncAllAdminPasscodes();
      await signOut(auth);
      setNeedsLegacySync(false);

      if (loginPhone.trim() && /^\d{6}$/.test(loginPin.trim())) {
        const admin = await loginAdminWithPhonePin(loginPhone, loginPin);
        setActiveAdmin(admin);
        setLoginPin('');
      } else {
        setLoginNotice(
          '現有管理員資料已成功同步！從現在起全員皆只需輸入「手提電話號碼＋6 位數 PIN 碼」即可直接免彈窗登入。'
        );
      }
    } catch (err) {
      setLoginError(formatAdminAuthError(err));
    } finally {
      setSyncingLegacy(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginNotice('');
    setLoginLoading(true);
    try {
      const admin = await loginAdminWithPhonePin(loginPhone, loginPin);
      setActiveAdmin(admin);
      setLoginPin('');
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err || '');
      if (raw.includes('NEED_LEGACY_PASSCODE_SYNC')) {
        setNeedsLegacySync(true);
      }
      setLoginError(formatAdminAuthError(err));
    } finally {
      setLoginLoading(false);
    }
  };

  const openOwnPinModal = () => {
    setOwnCurrentPin('');
    setOwnNewPin('');
    setOwnConfirmPin('');
    setOwnPinError('');
    setOwnPinSuccess('');
    setShowOwnPinModal(true);
  };

  const handleOwnPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAdmin) return;
    setOwnPinError('');
    setOwnPinSuccess('');

    if (!/^\d{6}$/.test(ownCurrentPin)) {
      setOwnPinError('請輸入目前的 6 位數數字 PIN 碼');
      return;
    }
    if (!/^\d{6}$/.test(ownNewPin)) {
      setOwnPinError('新 PIN 碼必須為 6 位數純數字');
      return;
    }
    if (ownNewPin !== ownConfirmPin) {
      setOwnPinError('兩次輸入的新 PIN 碼不一致，請重新確認');
      return;
    }

    setOwnPinSaving(true);
    try {
      const updatedHash = await changeOwnAdminPin({
        adminId: activeAdmin.id,
        currentPin: ownCurrentPin,
        newPin: ownNewPin,
      });
      setActiveAdmin((prev) => (prev ? { ...prev, pinHash: updatedHash } : prev));
      setAdminUsers((prev) =>
        prev.map((a) => (a.id === activeAdmin.id ? { ...a, pinHash: updatedHash } : a))
      );
      setOwnCurrentPin('');
      setOwnNewPin('');
      setOwnConfirmPin('');
      setOwnPinSuccess('您的 6 位數 PIN 碼已更新成功，下次登入請使用新 PIN 碼。');
    } catch (err) {
      setOwnPinError(formatAdminAuthError(err));
    } finally {
      setOwnPinSaving(false);
    }
  };

  const handleDirectMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia(true);
    try {
      const asset = await uploadMediaAsset(file, 'cms', true);
      setMediaAssets((prev) => [asset, ...prev]);
    } catch (err) {
      alert(err instanceof Error ? err.message : '圖片上傳失敗');
    } finally {
      setUploadingMedia(false);
      if (mediaFileRef.current) mediaFileRef.current.value = '';
    }
  };

  if (!activeAdmin) {
    return (
      <div className="min-h-screen bg-[#fcf9f8] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white border border-[#e0d8d3] rounded-lg p-8 shadow-warm space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onExitToStorefront}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#73594c] hover:text-[#70472d] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              返回前台網站
            </button>
            <span className="text-xs text-[#73594c]">管理員安全工作台（免彈窗）</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-serif text-[#1b1c1c]">工坊後台管理系統登入</h1>
            <p className="text-sm text-[#51443d]">
              所有管理員與員工皆只需輸入手提電話號碼與 6 位數 PIN 碼即可直接登入，無需電郵或密碼。
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#51443d]">管理員手提電話號碼 *</span>
                <input
                  type="tel"
                  required
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  placeholder="請輸入登記手提電話"
                  className="w-full h-12 px-4 rounded-lg border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43] tabular-nums"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#51443d]">6 位數數字 PIN 碼 *</span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="輸入 6 位數字"
                  className="w-full h-12 px-4 rounded-lg border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43] tracking-[0.25em] tabular-nums"
                />
              </label>
            </div>

            {loginNotice && (
              <div className="p-3 rounded-lg bg-[#e8ded8]/60 border border-[#8c5e43]/40 text-xs text-[#70472d] leading-relaxed">
                {loginNotice}
              </div>
            )}

            {loginError && (
              <div className="p-3 rounded-lg bg-[#ffdad6]/60 border border-[#ba1a1a]/30 text-xs text-[#93000a] leading-relaxed">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading || syncingLegacy}
              className="w-full h-12 rounded-lg bg-[#8c5e43] text-white text-sm font-medium hover:bg-[#73594c] transition-colors cursor-pointer disabled:opacity-50"
            >
              {loginLoading ? '驗證登入中...' : '登入後台管理系統'}
            </button>
          </form>

          {needsLegacySync && (
            <div className="bg-[#f6f3f2] border border-[#8c5e43]/40 rounded-lg p-4 space-y-3">
              <p className="text-xs font-medium text-[#70472d]">
                首次啟用「純電話＋PIN 碼」免彈窗登入
              </p>
              <p className="text-xs text-[#51443d] leading-relaxed">
                偵測到現有管理員資料尚未建立快速登入索引，請由總監點擊下方按鈕完成一次性資料同步，完成後所有人皆只需電話＋PIN 碼即可直接登入。
              </p>
              <button
                type="button"
                disabled={syncingLegacy || loginLoading}
                onClick={() => void handleOneTimeLegacySync()}
                className="w-full h-10 rounded-lg bg-white border border-[#8c5e43] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 transition-colors cursor-pointer disabled:opacity-50"
              >
                {syncingLegacy
                  ? '正在同步現有管理員資料...'
                  : '一鍵同步現有管理員資料（只需執行一次）'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const navButtons: { key: AdminTab; label: string; icon: React.ReactNode }[] = [
    { key: 'analytics', label: '數據分析儀表板', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'cms', label: '全站畫面 CMS', icon: <Layers className="w-4 h-4" /> },
    { key: 'media', label: '圖片媒體庫', icon: <ImageIcon className="w-4 h-4" /> },
    { key: 'courses', label: '課程與作品藝廊', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'artisans', label: '導師資料管理', icon: <UserCheck className="w-4 h-4" /> },
    { key: 'payments', label: '報名與繳費核對', icon: <CreditCard className="w-4 h-4" /> },
    { key: 'accounting', label: '會計結算與導師課酬', icon: <Calculator className="w-4 h-4" /> },
    { key: 'members', label: '會員資料管理', icon: <Users className="w-4 h-4" /> },
    { key: 'forms', label: '聯絡與預約表單', icon: <FileText className="w-4 h-4" /> },
    { key: 'admins', label: '管理員與權限設定', icon: <Shield className="w-4 h-4" /> },
  ];

  const allowedNavButtons = navButtons.filter((b) => hasPermission(b.key));

  const getCourseApprovalStatus = (c: Partial<Course>): CourseApprovalStatus =>
    (c.approvalStatus as CourseApprovalStatus) || (c.isVisible ? 'approved' : 'pending_admin');

  const getArtisanApprovalStatus = (a: Partial<Artisan>): ArtisanApprovalStatus =>
    (a.approvalStatus as ArtisanApprovalStatus) || 'approved';

  const pendingArtisansCount = artisans.filter((a) => getArtisanApprovalStatus(a) === 'pending').length;
  const pendingCoursesCount = courses.filter((c) => getCourseApprovalStatus(c) === 'pending_admin').length;
  const artisanConfirmedCount = courses.filter((c) => getCourseApprovalStatus(c) === 'artisan_confirmed').length;
  const pendingCoursesTotalCount = pendingCoursesCount + artisanConfirmedCount;
  const totalPendingReviewCount =
    (hasPermission('artisans') ? pendingArtisansCount : 0) +
    (hasPermission('courses') ? pendingCoursesTotalCount : 0);

  const filteredCoursesForAdmin = courses.filter((c) => {
    const status = c.courseStatus || 'recruiting';
    const approval = getCourseApprovalStatus(c);
    if (courseApprovalFilter !== 'all' && approval !== courseApprovalFilter) return false;
    if (courseStatusFilter !== 'all' && status !== courseStatusFilter) return false;
    if (courseArtisanFilter !== 'all' && c.artisanName !== courseArtisanFilter) return false;
    if (courseLevelFilter !== 'all' && c.level !== courseLevelFilter) return false;
    if (courseSearch.trim()) {
      const q = courseSearch.trim().toLowerCase();
      if (
        !c.title.toLowerCase().includes(q) &&
        !c.category.toLowerCase().includes(q) &&
        !c.artisanName.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const filteredArtisansForAdmin = artisans.filter((a) => {
    const approval = getArtisanApprovalStatus(a);
    if (artisanApprovalFilter !== 'all' && approval !== artisanApprovalFilter) return false;
    if (artisanSearch.trim()) {
      const q = artisanSearch.trim().toLowerCase();
      if (
        !a.name.toLowerCase().includes(q) &&
        !(a.phone || '').toLowerCase().includes(q) &&
        !(a.specialty || '').toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const handleExportJsonBackup = () => {
    const payload = buildAtelierBackupJson({
      artisans,
      courses,
      instructorSessions,
      artisanDeposits,
      studioOpenSchedule,
    });
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `工坊雲端資料庫備份_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupNotice('已匯出完整 JSON 備份檔案（含職人、課程審批、支薪、按金與開放開課月曆設定）。');
  };

  const handleExportCatalogCsv = () => {
    const rows: string[][] = [
      [
        '類型',
        'ID',
        '名稱/標題',
        '授課職人',
        '審批狀態',
        '上架狀態',
        '對外學費(HK$)',
        '導師薪酬(HK$)',
        '原材料成本(HK$)',
        '每堂課堂總成本(HK$)',
        '名額',
        '時段',
        '備註',
      ],
    ];
    courses.forEach((c) => {
      const cost = resolveCourseSessionCost(c);
      rows.push([
        '課程',
        c.id,
        c.title,
        c.artisanName,
        COURSE_APPROVAL_LABELS[getCourseApprovalStatus(c)],
        c.isVisible ? '公開上架' : '隱藏/未上架',
        String(c.price),
        String(cost.instructorFee),
        String(cost.materialCost),
        String(cost.total),
        String(c.maxSeats),
        c.duration,
        c.reviewNote || '',
      ]);
    });
    artisans.forEach((a) => {
      rows.push([
        '職人',
        a.id,
        a.name,
        a.specialty,
        ARTISAN_APPROVAL_LABELS[getArtisanApprovalStatus(a)],
        a.isVisible ? '公開顯示' : '隱藏',
        '-',
        String(a.defaultSessionPay ?? 0),
        '0',
        String(a.defaultSessionPay ?? 0),
        '-',
        `資歷${a.yearsExperience}年`,
        a.reviewNote || '',
      ]);
    });
    const csvContent =
      '\uFEFF' +
      rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `課程與職人清單匯出_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoringBackup(true);
    setBackupNotice('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AtelierBackupPayload;
      const res = await restoreAtelierBackupJson(parsed);
      await loadAllAdminData();
      await onCatalogRefresh();
      setBackupNotice(
        `備份還原完成：職人 ${res.artisansCount} 筆、課程 ${res.coursesCount} 筆、支薪課堂 ${res.sessionsCount} 筆、按金記錄 ${res.depositsCount} 筆${
          res.scheduleRestored ? '，並已還原開放月曆與時段設定' : ''
        }。`
      );
    } catch (err) {
      setBackupNotice(`還原失敗：${err instanceof Error ? err.message : '備份檔案格式不正確'}`);
    } finally {
      setRestoringBackup(false);
      if (backupFileRef.current) backupFileRef.current.value = '';
    }
  };

  const filteredEnrollments =
    paymentFilter === 'all'
      ? enrollments
      : enrollments.filter((e) => e.paymentStatus === paymentFilter);

  const filteredMembers = members.filter(
    (m) =>
      !memberSearch.trim() ||
      m.name.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.phone.includes(memberSearch)
  );

  return (
    <div className="min-h-screen bg-[#fcf9f8] flex flex-col lg:flex-row">
      {/* Left Sidebar */}
      <aside className="lg:w-68 bg-[#f6f3f2] border-b lg:border-b-0 lg:border-r border-[#e0d8d3] p-5 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onExitToStorefront}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#73594c] hover:text-[#70472d] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              返回前台網站預覽
            </button>
            <h1 className="text-lg font-serif text-[#1b1c1c] pt-2">工坊管理後台</h1>
            <p className="text-xs text-[#51443d]">
              {activeAdmin.name} · {activeAdmin.roleTitle}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={openOwnPinModal}
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e0d8d3] bg-white text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                修改我的 PIN 碼
              </button>
              <button
                type="button"
                onClick={() => void handleAdminLogout()}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e0d8d3] bg-white text-xs font-medium text-[#51443d] hover:bg-[#e8ded8]/50 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                登出
              </button>
            </div>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {allowedNavButtons.map((btn) => {
              const badgeCount =
                btn.key === 'artisans'
                  ? pendingArtisansCount
                  : btn.key === 'courses'
                    ? pendingCoursesTotalCount
                    : 0;
              return (
                <button
                  key={btn.key}
                  type="button"
                  onClick={() => setTab(btn.key)}
                  className={`flex items-center gap-2.5 px-3.5 h-10 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === btn.key
                      ? 'bg-[#8c5e43] text-white'
                      : 'text-[#51443d] hover:bg-[#e8ded8]/60'
                  }`}
                >
                  {btn.icon}
                  <span>{btn.label}</span>
                  {badgeCount > 0 && (
                    <span
                      className={`ml-auto px-1.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums leading-none ${
                        tab === btn.key
                          ? 'bg-white/25 text-white'
                          : 'bg-[#b35c44] text-white'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 mt-6 border-t border-[#e0d8d3] space-y-2 hidden lg:block">
          <button
            type="button"
            onClick={() => void loadAllAdminData()}
            className="w-full h-9 rounded-lg border border-[#e0d8d3] bg-white text-xs font-medium text-[#73594c] hover:bg-[#e8ded8]/40 cursor-pointer"
          >
            {loadingAll ? '同步資料中...' : '重新同步資料庫'}
          </button>
          <button
            type="button"
            onClick={() => void handleAdminLogout()}
            className="w-full inline-flex items-center justify-center gap-1.5 h-9 rounded-lg text-xs font-medium text-[#51443d] hover:bg-[#e8ded8]/50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            切換管理員 / 登出
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-5 md:p-10 max-w-6xl w-full mx-auto space-y-8">
        {totalPendingReviewCount > 0 && (
          <div className="bg-[#fcf5f2] border border-[#d8b4a0] rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#b35c44]/10 text-[#b35c44] flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="text-xs text-[#3b2e26]">
                <span className="font-semibold text-[#8c3f2b]">待審核即時通知：</span>
                目前共有 <span className="font-semibold tabular-nums">{totalPendingReviewCount}</span> 項待處理申請，點擊右側按鈕可立即前往審批。
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasPermission('artisans') && pendingArtisansCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('artisans');
                    setArtisanApprovalFilter('pending');
                  }}
                  className="px-3 h-8 rounded-lg bg-white border border-[#d8b4a0] text-xs font-medium text-[#8c3f2b] hover:bg-[#f7ebe6] cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                >
                  待審核新導師 ({pendingArtisansCount})
                </button>
              )}
              {hasPermission('courses') && pendingCoursesCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('courses');
                    setCatalogSubTab('courses');
                    setCourseApprovalFilter('pending_admin');
                  }}
                  className="px-3 h-8 rounded-lg bg-white border border-[#d8b4a0] text-xs font-medium text-[#8c3f2b] hover:bg-[#f7ebe6] cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                >
                  待批開班申請 ({pendingCoursesCount})
                </button>
              )}
              {hasPermission('courses') && artisanConfirmedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('courses');
                    setCatalogSubTab('courses');
                    setCourseApprovalFilter('artisan_confirmed');
                  }}
                  className="px-3 h-8 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
                >
                  職人已確認待上架 ({artisanConfirmedCount})
                </button>
              )}
              {hasPermission('artisans') && !siteContent.contactSection.adminNotifyWhatsapp?.trim() && (
                <button
                  type="button"
                  onClick={() => setTab('artisans')}
                  className="px-3 h-8 rounded-lg border border-dashed border-[#8c5e43]/50 text-xs font-medium text-[#70472d] hover:bg-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  設定通知 WhatsApp
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'analytics' && hasPermission('analytics') && (
          <AdminAnalytics
            courses={courses}
            members={members}
            enrollments={enrollments}
            submissions={submissions}
          />
        )}

        {tab === 'cms' && hasPermission('cms') && (
          <AdminCmsEditor
            siteContent={siteContent}
            revisions={revisions}
            mediaAssets={mediaAssets}
            activeAdmin={activeAdmin}
            onMediaUploaded={(asset) => setMediaAssets((prev) => [asset, ...prev])}
            onSiteContentPublished={onSiteContentChange}
            onRevisionsRefresh={async () => setRevisions(await fetchCmsRevisions())}
          />
        )}

        {tab === 'media' && hasPermission('media') && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-serif text-[#1b1c1c]">資料庫圖片媒體庫</h2>
                <p className="text-sm text-[#51443d]">
                  從電腦上傳的圖片將永久儲存於雲端資料庫中，可於任何前台區塊或課程重複取用。
                </p>
              </div>
              <div>
                <input
                  ref={mediaFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleDirectMediaUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingMedia}
                  onClick={() => mediaFileRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 h-11 rounded-lg bg-[#8c5e43] text-white text-sm font-medium hover:bg-[#73594c] cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  {uploadingMedia ? '上傳壓縮入庫中...' : '上傳電腦圖片至資料庫'}
                </button>
              </div>
            </div>

            {mediaAssets.length === 0 ? (
              <div className="bg-white border border-[#e0d8d3] rounded-lg p-12 text-center text-sm text-[#51443d]">
                資料庫尚無上傳圖片，點擊右上角即可從電腦選取圖片永久保存。
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {mediaAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="bg-white border border-[#e0d8d3] rounded-lg overflow-hidden shadow-warm flex flex-col justify-between"
                  >
                    <div className="aspect-[4/3] bg-[#fcf9f8] flex items-center justify-center">
                      <img
                        src={asset.dataUrl}
                        alt={asset.title}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="p-4 space-y-2">
                      <p className="text-sm font-medium text-[#1b1c1c] truncate">{asset.title}</p>
                      <div className="flex items-center justify-between text-xs text-[#73594c]">
                        <span>{asset.category}</span>
                        <span className="tabular-nums">{Math.round(asset.sizeBytes / 1024)} KB</span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteMediaAsset(asset.id);
                          setMediaAssets((prev) => prev.filter((m) => m.id !== asset.id));
                        }}
                        className="w-full h-8 rounded-lg border border-[#e0d8d3] text-xs text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer"
                      >
                        從資料庫刪除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'courses' && hasPermission('courses') && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-serif text-[#1b1c1c]">課程與作品藝廊管理</h2>
                <p className="text-sm text-[#51443d]">
                  整合職人開班申請雙向審核、課堂成本／對外學費分權設定、作品藝廊管理與 JSON/CSV 完整雲端備份還原。
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={backupFileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleImportJsonBackup(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => setCatalogSubTab('approval_calendar')}
                  className={`inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border text-xs font-medium cursor-pointer ${
                    catalogSubTab === 'approval_calendar'
                      ? 'border-[#8c5e43] bg-[#e8ded8] text-[#70472d]'
                      : 'border-[#e0d8d3] bg-white text-[#70472d] hover:bg-[#e8ded8]/50'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  每月課表及審批總覽
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogSubTab('schedule')}
                  className={`inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border text-xs font-medium cursor-pointer ${
                    catalogSubTab === 'schedule'
                      ? 'border-[#8c5e43] bg-[#e8ded8] text-[#70472d]'
                      : 'border-[#e0d8d3] bg-white text-[#70472d] hover:bg-[#e8ded8]/50'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  開放月曆與時段設置
                </button>
                {hasPermission('artisans') && (
                  <button
                    type="button"
                    onClick={() => setTab('artisans')}
                    className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#e0d8d3] bg-white text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    前往導師資料管理
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleExportJsonBackup}
                  className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#e0d8d3] bg-white text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  匯出完整備份 (JSON)
                </button>
                <button
                  type="button"
                  onClick={handleExportCatalogCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#e0d8d3] bg-white text-xs font-medium text-[#51443d] hover:bg-[#e8ded8]/50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  匯出 CSV
                </button>
                <button
                  type="button"
                  disabled={restoringBackup}
                  onClick={() => backupFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#e0d8d3] bg-[#fcf9f8] text-xs font-medium text-[#73594c] hover:bg-[#e8ded8]/50 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {restoringBackup ? '還原中...' : '還原 JSON 備份'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (catalogSubTab !== 'gallery') {
                      setCatalogSubTab('courses');
                      const defaultArt = artisans[0];
                      const firstActiveSlot = studioOpenSchedule.timeSlots.find((s) => s.isActive);
                      const initStart = firstActiveSlot?.startTime || '14:00';
                      const initEnd = firstActiveSlot?.endTime || '17:00';
                      const defaultTime = calculateTimeRangeDisplay(initStart, initEnd);
                      const basePay = defaultArt?.defaultSessionPay ?? 1000;
                      setRequireArtisanConfirmAfterEdit(true);
                      setEditingCourse({
                        title: '',
                        category: '陶藝拉坯',
                        level: '初學入門',
                        startTime: initStart,
                        endTime: initEnd,
                        duration: defaultTime.fullDisplay,
                        totalSessions: 1,
                        sessionDates: [],
                        courseStatus: 'recruiting',
                        instructorFee: basePay,
                        materialCost: 0,
                        instructorPayPerSession: basePay,
                        sessionPayOverrides: {},
                        price: 680,
                        maxSeats: 6,
                        enrolledCount: 0,
                        scheduleText: buildScheduleText({
                          sessionDates: [],
                          totalSessions: 1,
                          startTime: initStart,
                          endTime: initEnd,
                        }),
                        location: '將軍澳工坊本館',
                        summary: '',
                        description: '',
                        materialsIncluded: '',
                        imageUrl: '',
                        imageUrls: [],
                        imageVisible: true,
                        artisanId: defaultArt?.id || '',
                        artisanName: defaultArt?.name || '',
                        isVisible: true,
                        approvalStatus: 'approved',
                        reviewNote: '',
                        lastEditedByRole: 'admin',
                        order: courses.length + 1,
                      });
                    } else {
                      setEditingGallery({
                        title: '',
                        category: '陶藝拉坯',
                        artisanName: artisans[0]?.name || '',
                        year: '2026',
                        story: '',
                        imageUrl: '',
                        imageVisible: true,
                        isVisible: true,
                        order: galleryWorks.length + 1,
                      });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  新增{catalogSubTab === 'gallery' ? '藝廊作品' : '體驗課程'}
                </button>
              </div>
            </div>

            {backupNotice && (
              <div className="bg-[#e8ded8]/60 border border-[#8c5e43]/40 rounded-lg px-4 py-2.5 text-xs text-[#70472d]">
                {backupNotice}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {[
                {
                  k: 'courses',
                  l: `體驗課程 (${courses.length})${
                    courses.filter(
                      (x) =>
                        getCourseApprovalStatus(x) === 'pending_admin' ||
                        getCourseApprovalStatus(x) === 'artisan_confirmed'
                    ).length > 0
                      ? ` · ${
                          courses.filter(
                            (x) =>
                              getCourseApprovalStatus(x) === 'pending_admin' ||
                              getCourseApprovalStatus(x) === 'artisan_confirmed'
                          ).length
                        } 待處理`
                      : ''
                  }`,
                },
                {
                  k: 'approval_calendar',
                  l: `每月課表及審批總覽 (${
                    courses.filter((x) => getCourseApprovalStatus(x) === 'pending_admin').length
                  } 待批 / ${
                    courses.filter((x) => getCourseApprovalStatus(x) === 'approved').length
                  } 已批)`,
                },
                {
                  k: 'schedule',
                  l: `開放開課月曆及時段 (${Object.keys(studioOpenSchedule.openDates).length} 日開放)`,
                },
                { k: 'gallery', l: `作品藝廊 (${galleryWorks.length})` },
              ].map((s) => (
                <button
                  key={s.k}
                  type="button"
                  onClick={() => setCatalogSubTab(s.k as typeof catalogSubTab)}
                  className={`px-4 h-9 rounded-full text-xs font-medium cursor-pointer ${
                    catalogSubTab === s.k
                      ? 'bg-[#8c5e43] text-white'
                      : 'bg-white border border-[#e0d8d3] text-[#73594c]'
                  }`}
                >
                  {s.l}
                </button>
              ))}
            </div>

            {catalogSubTab === 'approval_calendar' && (
              <AdminCourseApprovalCalendar
                courses={courses}
                studioOpenSchedule={studioOpenSchedule}
                onReviewCourse={(course, requireConfirm) => {
                  setRequireArtisanConfirmAfterEdit(requireConfirm);
                  setEditingCourse(course);
                }}
                onQuickTransitionStatus={async (course, nextStatus, reviewNote, isVisible) => {
                  await saveCourse({
                    ...course,
                    approvalStatus: nextStatus,
                    isVisible,
                    lastEditedByRole: 'admin',
                    reviewNote,
                  });
                  setCourses(await fetchCourses());
                  await onCatalogRefresh();
                }}
              />
            )}

            {catalogSubTab === 'schedule' && (
              <AdminOpenScheduleManager
                schedule={studioOpenSchedule}
                adminName={activeAdmin.name}
                courses={courses}
                onSaved={(updated) => setStudioOpenSchedule(updated)}
              />
            )}

            {catalogSubTab === 'courses' && (
              <div className="space-y-5">
                {/* Multi-Dimension Course Filters + Approval Workflow Chips */}
                <div className="bg-white border border-[#e0d8d3] rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[#e0d8d3]">
                    <span className="text-xs font-medium text-[#51443d] mr-1">審批進度：</span>
                    {(
                      [
                        { k: 'all', l: `全部 (${courses.length})` },
                        {
                          k: 'pending_admin',
                          l: `待批核課程 (${courses.filter((x) => getCourseApprovalStatus(x) === 'pending_admin').length})`,
                        },
                        {
                          k: 'pending_artisan_confirm',
                          l: `待職人最後確認 (${courses.filter((x) => getCourseApprovalStatus(x) === 'pending_artisan_confirm').length})`,
                        },
                        {
                          k: 'artisan_confirmed',
                          l: `職人已確認待上架 (${courses.filter((x) => getCourseApprovalStatus(x) === 'artisan_confirmed').length})`,
                        },
                        {
                          k: 'approved',
                          l: `已批核上架 (${courses.filter((x) => getCourseApprovalStatus(x) === 'approved').length})`,
                        },
                        {
                          k: 'rejected',
                          l: `已拒絕 (${courses.filter((x) => getCourseApprovalStatus(x) === 'rejected').length})`,
                        },
                      ] as Array<{ k: 'all' | CourseApprovalStatus; l: string }>
                    ).map((ap) => (
                      <button
                        key={ap.k}
                        type="button"
                        onClick={() => setCourseApprovalFilter(ap.k)}
                        className={`px-3.5 h-8 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          courseApprovalFilter === ap.k
                            ? 'bg-[#8c5e43] text-white'
                            : 'bg-[#fcf9f8] border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/60'
                        }`}
                      >
                        {ap.l}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#51443d] mr-1">開課狀態：</span>
                    {[
                      { k: 'all', l: `全部 (${courses.length})` },
                      {
                        k: 'recruiting',
                        l: `招生中 (${courses.filter((x) => (x.courseStatus || 'recruiting') === 'recruiting').length})`,
                      },
                      {
                        k: 'ongoing',
                        l: `開課中 (${courses.filter((x) => x.courseStatus === 'ongoing').length})`,
                      },
                      {
                        k: 'completed',
                        l: `已完結 (${courses.filter((x) => x.courseStatus === 'completed').length})`,
                      },
                    ].map((st) => (
                      <button
                        key={st.k}
                        type="button"
                        onClick={() => setCourseStatusFilter(st.k)}
                        className={`px-3.5 h-8 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          courseStatusFilter === st.k
                            ? 'bg-[#8c5e43] text-white'
                            : 'bg-[#fcf9f8] border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/60'
                        }`}
                      >
                        {st.l}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-medium text-[#51443d]">篩選授課職人姓名</span>
                      <select
                        value={courseArtisanFilter}
                        onChange={(e) => setCourseArtisanFilter(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs text-[#1b1c1c]"
                      >
                        <option value="all">全部授課職人</option>
                        {Array.from(
                          new Set([...artisans.map((a) => a.name), ...courses.map((c) => c.artisanName)].filter(Boolean))
                        ).map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="block text-[11px] font-medium text-[#51443d]">篩選適合難度</span>
                      <select
                        value={courseLevelFilter}
                        onChange={(e) => setCourseLevelFilter(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs text-[#1b1c1c]"
                      >
                        <option value="all">全部難度程度</option>
                        {Array.from(
                          new Set([...COURSE_LEVEL_OPTIONS, ...courses.map((c) => c.level)].filter(Boolean))
                        ).map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="block text-[11px] font-medium text-[#51443d]">關鍵字搜尋課程</span>
                      <input
                        type="text"
                        value={courseSearch}
                        onChange={(e) => setCourseSearch(e.target.value)}
                        placeholder="搜尋課程名稱、分類或職人..."
                        className="w-full h-9 px-3 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs text-[#1b1c1c]"
                      />
                    </label>
                  </div>
                </div>

                {filteredCoursesForAdmin.length === 0 ? (
                  <div className="bg-white border border-[#e0d8d3] rounded-lg p-10 text-center text-sm text-[#51443d]">
                    無符合目前篩選條件的體驗課程，可調整審批進度、開課狀態、授課職人或難度條件。
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {filteredCoursesForAdmin.map((c) => {
                      const statusKey = (c.courseStatus || 'recruiting') as CourseStatus;
                      const approvalKey = getCourseApprovalStatus(c);
                      const dateCount = c.sessionDates?.length || c.totalSessions || 1;
                      return (
                        <div
                          key={c.id}
                          className={`bg-white rounded-lg p-5 flex flex-col justify-between gap-3 border ${
                            approvalKey === 'artisan_confirmed'
                              ? 'border-[#8c5e43] ring-1 ring-[#8c5e43]/25'
                              : approvalKey === 'pending_admin'
                              ? 'border-[#b0704c]'
                              : 'border-[#e0d8d3]'
                          }`}
                        >
                          <div className="flex gap-4 justify-between">
                            <div className="flex gap-4 min-w-0">
                              <div className="w-24 h-24 rounded-lg overflow-hidden border border-[#e0d8d3] shrink-0 bg-[#fcf9f8] flex items-center justify-center">
                                <MediaImage src={c.imageUrl} alt={c.title} className="w-full h-full object-contain" />
                              </div>
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                      approvalKey === 'approved'
                                        ? 'bg-[#8c5e43] text-white'
                                        : approvalKey === 'artisan_confirmed'
                                        ? 'bg-[#e8ded8] text-[#70472d]'
                                        : approvalKey === 'rejected'
                                        ? 'bg-[#ffdad6] text-[#93000a]'
                                        : 'bg-[#f6f3f2] text-[#b0704c] border border-[#e0d8d3]'
                                    }`}
                                  >
                                    {COURSE_APPROVAL_LABELS[approvalKey]}
                                  </span>
                                  <span className="text-[#73594c]">
                                    {COURSE_STATUS_LABELS[statusKey]}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#51443d]">
                                    {c.isVisible ? '前台顯示中' : '未上架'}
                                  </span>
                                  {resolveCourseImages(c).length > 1 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-[#73594c] tabular-nums">
                                        {resolveCourseImages(c).length} 張相片
                                      </span>
                                    </>
                                  )}
                                </div>
                                <h3 className="text-base font-serif text-[#1b1c1c] truncate">{c.title}</h3>
                                {(() => {
                                  const cost = resolveCourseSessionCost(c);
                                  const overrideCount = Object.keys(c.sessionPayOverrides || {}).length;
                                  return (
                                    <>
                                      <p className="text-xs text-[#51443d] tabular-nums">
                                        對外學費 HK$ {c.price.toLocaleString()} · 每堂成本 HK${' '}
                                        {cost.total.toLocaleString()}
                                        {cost.hasSplit
                                          ? `（導師 HK$ ${cost.instructorFee.toLocaleString()} + 材料 HK$ ${cost.materialCost.toLocaleString()}）`
                                          : ''}
                                        {' · '}名額 {c.maxSeats} 人
                                      </p>
                                      {overrideCount > 0 && (
                                        <p className="text-[11px] text-[#70472d] tabular-nums">
                                          含 {overrideCount} 堂依日期獨立定價
                                        </p>
                                      )}
                                    </>
                                  );
                                })()}
                                <p className="text-xs text-[#73594c] truncate tabular-nums">
                                  導師：{c.artisanName || '未指派'} · 共 {dateCount} 堂 · {c.duration}
                                </p>
                                {c.reviewNote && (
                                  <p className="text-[11px] text-[#70472d] truncate">
                                    審批備註：{c.reviewNote}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setRequireArtisanConfirmAfterEdit(true);
                                  setEditingCourse(c);
                                }}
                                className="px-3 h-7 rounded-lg border border-[#e0d8d3] text-xs font-medium text-[#73594c] hover:bg-[#e8ded8]/50 cursor-pointer"
                              >
                                {approvalKey === 'pending_admin' || approvalKey === 'artisan_confirmed'
                                  ? '審核 / 編輯'
                                  : '編輯'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await duplicateCourse(c, courses.length);
                                  setCourses(await fetchCourses());
                                  await onCatalogRefresh();
                                }}
                                className="inline-flex items-center justify-center gap-1 px-3 h-7 rounded-lg border border-[#e0d8d3] text-xs text-[#70472d] hover:bg-[#fcf9f8] cursor-pointer"
                                title="複製此課程建立新複本"
                              >
                                <Copy className="w-3 h-3" />
                                複製
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await saveCourse({
                                    ...c,
                                    isVisible: !c.isVisible,
                                    approvalStatus: !c.isVisible ? 'approved' : c.approvalStatus,
                                  });
                                  setCourses(await fetchCourses());
                                  await onCatalogRefresh();
                                }}
                                className="px-3 h-7 rounded-lg border border-[#e0d8d3] text-xs text-[#51443d] hover:bg-[#f6f3f2] cursor-pointer"
                              >
                                {c.isVisible ? '下架隱藏' : '顯示'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteCourse(c.id);
                                  setCourses(await fetchCourses());
                                  await onCatalogRefresh();
                                }}
                                className="px-3 h-7 rounded-lg text-xs text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer"
                              >
                                刪除
                              </button>
                            </div>
                          </div>

                          {/* Quick Workflow Actions Bar */}
                          {(approvalKey === 'pending_admin' || approvalKey === 'artisan_confirmed') && (
                            <div className="pt-2.5 border-t border-[#e0d8d3] flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="text-[#70472d]">
                                {approvalKey === 'artisan_confirmed'
                                  ? '職人已確認時間、日子與成本，請設定對外學費並正式上架：'
                                  : '職人新申請／修改待審核：'}
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {approvalKey === 'pending_admin' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await saveCourse({
                                          ...c,
                                          approvalStatus: 'pending_artisan_confirm',
                                          isVisible: false,
                                          lastEditedByRole: 'admin',
                                          reviewNote:
                                            c.reviewNote || '管理員已批核方案，請職人最後確認時間、日子、課堂成本及內容。',
                                        });
                                        setCourses(await fetchCourses());
                                        await onCatalogRefresh();
                                      }}
                                      className="px-3 h-7 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
                                    >
                                      批核並送交職人最後確認
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await saveCourse({
                                          ...c,
                                          approvalStatus: 'rejected',
                                          isVisible: false,
                                          lastEditedByRole: 'admin',
                                          reviewNote: c.reviewNote || '管理員暫未批核此申請，請修正後重新提交。',
                                        });
                                        setCourses(await fetchCourses());
                                        await onCatalogRefresh();
                                      }}
                                      className="px-3 h-7 rounded-lg border border-[#ba1a1a]/40 text-xs text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer"
                                    >
                                      拒絕申請
                                    </button>
                                  </>
                                )}
                                {approvalKey === 'artisan_confirmed' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRequireArtisanConfirmAfterEdit(false);
                                      setEditingCourse(c);
                                    }}
                                    className="px-3 h-7 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
                                  >
                                    立即設價並正式上架公開
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {catalogSubTab === 'gallery' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {galleryWorks.map((g) => (
                  <div
                    key={g.id}
                    className="bg-white border border-[#e0d8d3] rounded-lg p-5 flex gap-4 justify-between"
                  >
                    <div className="flex gap-4 min-w-0">
                      <div className="w-24 h-20 rounded-lg overflow-hidden border border-[#e0d8d3] shrink-0 bg-[#fcf9f8] flex items-center justify-center">
                        <MediaImage src={g.imageUrl} alt={g.title} className="w-full h-full object-contain" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs text-[#73594c]">
                          {g.category} · {g.year} · {g.isVisible ? '顯示中' : '已隱藏'}
                        </p>
                        <h3 className="text-base font-serif text-[#1b1c1c] truncate">{g.title}</h3>
                        <p className="text-xs text-[#51443d]">{g.artisanName}</p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingGallery(g)}
                        className="px-3 h-8 rounded-lg border border-[#e0d8d3] text-xs text-[#73594c] cursor-pointer"
                      >
                        編輯
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteGalleryWork(g.id);
                          setGalleryWorks(await fetchGalleryWorks());
                          await onCatalogRefresh();
                        }}
                        className="px-3 h-8 rounded-lg text-xs text-[#ba1a1a] cursor-pointer"
                      >
                        刪除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'payments' && hasPermission('payments') && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-serif text-[#1b1c1c]">課程報名管理與繳費核對同步通知</h2>
              <p className="text-sm text-[#51443d]">
                審核學員銀行轉帳後五碼或匯款憑證截圖，確認收款後系統將自動發送站內通知給該會員。
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { k: 'all', l: `全部 (${enrollments.length})` },
                { k: 'awaiting_verification', l: '待核對匯款' },
                { k: 'pending_payment', l: '待學員匯款' },
                { k: 'paid', l: '已確認繳費' },
                { k: 'needs_revision', l: '需補件' },
                { k: 'refunded', l: '已退款' },
              ].map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setPaymentFilter(f.k)}
                  className={`px-4 h-9 rounded-full text-xs font-medium cursor-pointer ${
                    paymentFilter === f.k
                      ? 'bg-[#8c5e43] text-white'
                      : 'bg-white border border-[#e0d8d3] text-[#73594c]'
                  }`}
                >
                  {f.l}
                </button>
              ))}
            </div>

            {filteredEnrollments.length === 0 ? (
              <div className="bg-white border border-[#e0d8d3] rounded-lg p-12 text-center text-sm text-[#51443d]">
                目前無符合篩選條件的報名紀錄。
              </div>
            ) : (
              <div className="space-y-4">
                {filteredEnrollments.map((enr) => (
                  <div
                    key={enr.id}
                    className="bg-white border border-[#e0d8d3] rounded-lg p-6 space-y-4 shadow-warm"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#e0d8d3] pb-3">
                      <div>
                        <p className="text-xs text-[#73594c] tabular-nums">
                          {enr.enrollmentCode} · {formatDateTime(enr.createdAt)}
                        </p>
                        <h3 className="text-lg font-serif text-[#1b1c1c]">{enr.courseTitle}</h3>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-base font-serif text-[#70472d] tabular-nums">
                          HK$ {enr.totalAmount.toLocaleString()}
                        </span>
                        <span
                          className={`px-3.5 h-7 inline-flex items-center rounded-full text-xs font-medium ${
                            enr.paymentStatus === 'paid'
                              ? 'bg-[#e8ded8] text-[#70472d]'
                              : enr.paymentStatus === 'needs_revision' || enr.paymentStatus === 'refunded'
                              ? 'bg-[#ffdad6] text-[#93000a]'
                              : 'bg-[#f6f3f2] text-[#b0704c] border border-[#e0d8d3]'
                          }`}
                        >
                          {enr.paymentStatus === 'paid'
                            ? '已確認收款'
                            : enr.paymentStatus === 'awaiting_verification'
                            ? '待核對收款'
                            : enr.paymentStatus === 'pending_payment'
                            ? '尚未提交匯款'
                            : enr.paymentStatus === 'needs_revision'
                            ? '退回補件'
                            : enr.paymentStatus === 'refunded'
                            ? `已退款 HK$ ${(enr.refundAmount ?? enr.totalAmount).toLocaleString()}`
                            : '已取消'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-[#51443d]">
                      <div>
                        <p className="text-xs text-[#73594c]">報名學員</p>
                        <p className="font-medium text-[#1b1c1c]">{enr.memberName}</p>
                        <p className="text-xs tabular-nums">{enr.memberPhone}</p>
                      </div>
                      <div>
                        <p className="text-xs text-[#73594c]">繳費方式與憑證</p>
                        <p>
                          {enr.paymentMethod === 'online_card' ? '線上模擬即時付款' : '銀行轉帳'}
                          {enr.cardLastFour ? `（末四碼 ${enr.cardLastFour}）` : ''}
                          {enr.transferLastFive ? `（後五碼 ${enr.transferLastFive}）` : ''}
                        </p>
                        {enr.studentNote && (
                          <p className="text-xs whitespace-pre-line">學員備註：{enr.studentNote}</p>
                        )}
                        {enr.paymentStatus === 'refunded' && enr.refundReason && (
                          <p className="text-xs text-[#ba1a1a] whitespace-pre-line">
                            退款說明：{enr.refundReason}
                          </p>
                        )}
                      </div>
                      <div>
                        {enr.receiptMediaId && (
                          <div className="w-32 h-24 rounded border border-[#e0d8d3] overflow-hidden bg-[#fcf9f8] flex items-center justify-center">
                            <MediaImage
                              src={`media://${enr.receiptMediaId}`}
                              alt="匯款憑證"
                              className="w-full h-full object-contain"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#e0d8d3]">
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyingEnrollment(enr);
                          setVerifyNote(enr.adminNote || '');
                          setRefundAmount(enr.refundAmount ?? enr.totalAmount);
                          setRefundReason(enr.refundReason || '');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        審核繳費狀態／辦理退款
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteEnrollment(enr.id);
                          setEnrollments(await fetchAllEnrollments());
                        }}
                        className="px-3 h-9 rounded-lg text-xs text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer"
                      >
                        刪除紀錄
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'accounting' && hasPermission('accounting') && (
          <AdminAccounting
            courses={courses}
            artisans={artisans}
            enrollments={enrollments}
            instructorSessions={instructorSessions}
            artisanDeposits={artisanDeposits}
            adminName={activeAdmin.name}
            initialArtisanFilter={accountingArtisanFilter}
            onSessionsRefresh={async () => setInstructorSessions(await fetchInstructorSessions())}
            onDepositsRefresh={async () => setArtisanDeposits(await fetchAllArtisanDeposits())}
          />
        )}

        {tab === 'artisans' && hasPermission('artisans') && (() => {
          const activeArtisan =
            filteredArtisansForAdmin.find((a) => a.id === selectedArtisanId) ||
            filteredArtisansForAdmin[0] ||
            null;

          const activeLinkedCourses = activeArtisan
            ? courses.filter(
                (c) => c.artisanId === activeArtisan.id || c.artisanName === activeArtisan.name
              )
            : [];
          const activeAllSessions = activeArtisan
            ? instructorSessions.filter(
                (s) => s.artisanId === activeArtisan.id || s.artisanName === activeArtisan.name
              )
            : [];
          const activeAllDeposits = activeArtisan
            ? artisanDeposits.filter(
                (d) => d.artisanId === activeArtisan.id || d.artisanName === activeArtisan.name
              )
            : [];

          const ledgerMonthOptions = Array.from(
            new Set([
              ...activeAllSessions.map((s) => s.monthKey),
              ...activeAllDeposits.map((d) => d.monthKey),
            ].filter(Boolean))
          ).sort((a, b) => b.localeCompare(a));

          const ledgerSessions =
            artisanLedgerMonth === 'all'
              ? activeAllSessions
              : activeAllSessions.filter((s) => s.monthKey === artisanLedgerMonth);
          const ledgerDeposits =
            artisanLedgerMonth === 'all'
              ? activeAllDeposits
              : activeAllDeposits.filter((d) => d.monthKey === artisanLedgerMonth);

          const billableSessions = ledgerSessions.filter((s) => s.attendanceStatus !== 'cancelled');
          const ledgerTotalShouldPay = billableSessions.reduce((sum, s) => sum + (s.payAmount || 0), 0);
          const ledgerInstructorFeeSum = billableSessions.reduce(
            (sum, s) => sum + (s.instructorFee ?? s.payAmount ?? 0),
            0
          );
          const ledgerMaterialCostSum = billableSessions.reduce(
            (sum, s) => sum + (s.materialCost ?? 0),
            0
          );
          const ledgerPaidSum = billableSessions
            .filter((s) => s.payStatus === 'paid')
            .reduce((sum, s) => sum + (s.payAmount || 0), 0);
          const ledgerUnpaidSum = ledgerTotalShouldPay - ledgerPaidSum;

          const confirmedLedgerDeposits = ledgerDeposits.filter((d) => d.status === 'confirmed');
          const heldDepositNet =
            confirmedLedgerDeposits
              .filter((d) => d.direction === 'deposit_in')
              .reduce((sum, d) => sum + (d.amount || 0), 0) -
            confirmedLedgerDeposits
              .filter((d) => d.direction === 'deposit_refund')
              .reduce((sum, d) => sum + (d.amount || 0), 0);

          const ATTENDANCE_LABELS: Record<InstructorSessionRecord['attendanceStatus'], string> = {
            present: '正常授課',
            leave: '導師請假',
            substitute: '安排代課',
            cancelled: '課堂取消',
          };

          return (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-serif text-[#1b1c1c]">導師資料管理</h2>
                  <p className="text-sm text-[#51443d]">
                    獨立管理駐店及合作導師檔案與資格審批，並於右側一目了然檢視該導師授課的所有課堂薪酬明細及會計結算資訊。
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowArtisanGuideModal(true)}
                    className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg border border-[#e0d8d3] bg-white text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-4 h-4" />
                    導師操作手冊
                  </button>
                  <button
                    type="button"
                    disabled={exportingArtisanGuide}
                    onClick={async () => {
                      setExportingArtisanGuide(true);
                      try {
                        await exportArtisanGuideToDocx({ brandName: siteContent.brandName });
                      } finally {
                        setExportingArtisanGuide(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg border border-[#8c5e43]/40 bg-[#fcf9f8] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/60 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    {exportingArtisanGuide ? '產生中...' : '下載導師教學 Word (.docx)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setArtisanNewPin('');
                      setArtisanPinError('');
                      setEditingArtisan({
                        name: '',
                        specialty: '',
                        yearsExperience: 5,
                        phone: '',
                        defaultSessionPay: 1000,
                        depositRequiredAmount: 2000,
                        depositStatus: 'unpaid',
                        approvalStatus: 'approved',
                        reviewNote: '',
                        quote: '',
                        bio: '',
                        avatarUrl: '',
                        imageVisible: true,
                        isVisible: true,
                        order: artisans.length + 1,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    新增駐店導師
                  </button>
                </div>
              </div>

              {/* Admin WhatsApp Notification Config */}
              {(() => {
                const normalizedDigits = normalizeWhatsappDigits(adminWhatsappDraft);
                const testWaHref = buildWhatsappLink(
                  adminWhatsappDraft,
                  `【${siteContent.brandName || '存心・傳意 工坊'}｜通知測試】管理員 WhatsApp 一鍵通知設定成功！`
                );
                const isSaved =
                  (adminWhatsappDraft || '').trim() ===
                  (siteContent.contactSection.adminNotifyWhatsapp || '').trim();
                return (
                  <div className="bg-white border border-[#e0d8d3] rounded-xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-[#2e6f40]" />
                        <h3 className="text-sm font-semibold text-[#1b1c1c]">
                          Admin 接收通知 WhatsApp 設定
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${
                            siteContent.contactSection.adminNotifyWhatsapp?.trim()
                              ? 'bg-[#eef6f0] text-[#2e6f40] border border-[#b7dcc0]'
                              : 'bg-[#fcf5f2] text-[#8c3f2b] border border-[#e8c8bc]'
                          }`}
                        >
                          {siteContent.contactSection.adminNotifyWhatsapp?.trim()
                            ? '已啟用一鍵通知'
                            : '尚未設定號碼'}
                        </span>
                      </div>
                      {normalizedDigits && (
                        <span className="text-xs text-[#73594c] tabular-nums">
                          WhatsApp 連結格式：wa.me/{normalizedDigits}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#51443d]">
                      當導師提交「新職人登記」、「開班申請」或「最後確認課程」時，導師專區會自動顯示「一鍵 WhatsApp 通知管理員」按鈕。輸入香港 8 位數字會自動加上 852 區號（僅供後台通知用途，不會公開顯示）。
                    </p>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <input
                        type="tel"
                        value={adminWhatsappDraft}
                        onChange={(e) => {
                          setAdminWhatsappDraft(e.target.value);
                          if (whatsappSaveMsg) setWhatsappSaveMsg('');
                        }}
                        placeholder="例如：9123 4567 或 85291234567"
                        className="flex-1 max-w-sm h-10 px-3 rounded-lg border border-[#e0d8d3] bg-[#fcf9f8] text-sm text-[#1b1c1c] tabular-nums focus:outline-none focus:border-[#8c5e43]"
                      />
                      <button
                        type="button"
                        disabled={savingWhatsapp || (isSaved && Boolean(whatsappSaveMsg))}
                        onClick={() => void handleSaveAdminWhatsapp()}
                        className="px-4 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        {savingWhatsapp ? '儲存中...' : '儲存通知號碼'}
                      </button>
                      {testWaHref && (
                        <a
                          href={testWaHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-lg border border-[#2e6f40]/40 bg-[#eef6f0] text-xs font-medium text-[#2e6f40] hover:bg-[#dff0e3] whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          測試發送 WhatsApp
                        </a>
                      )}
                    </div>
                    {whatsappSaveMsg && (
                      <p className="text-xs text-[#2e6f40] font-medium">{whatsappSaveMsg}</p>
                    )}
                  </div>
                );
              })()}

              {/* Search & Approval Filter Bar */}
              <div className="bg-white border border-[#e0d8d3] rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[#51443d] mr-1">導師審核狀態：</span>
                  {(
                    [
                      { k: 'all', l: `全部 (${artisans.length})` },
                      {
                        k: 'pending',
                        l: `待審核導師 (${artisans.filter((x) => getArtisanApprovalStatus(x) === 'pending').length})`,
                      },
                      {
                        k: 'approved',
                        l: `已核准公開 (${artisans.filter((x) => getArtisanApprovalStatus(x) === 'approved').length})`,
                      },
                      {
                        k: 'rejected',
                        l: `已拒絕 (${artisans.filter((x) => getArtisanApprovalStatus(x) === 'rejected').length})`,
                      },
                    ] as Array<{ k: 'all' | ArtisanApprovalStatus; l: string }>
                  ).map((st) => (
                    <button
                      key={st.k}
                      type="button"
                      onClick={() => setArtisanApprovalFilter(st.k)}
                      className={`px-3.5 h-8 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        artisanApprovalFilter === st.k
                          ? 'bg-[#8c5e43] text-white'
                          : 'bg-[#fcf9f8] border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/60'
                      }`}
                    >
                      {st.l}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={artisanSearch}
                  onChange={(e) => setArtisanSearch(e.target.value)}
                  placeholder="搜尋導師姓名、電話或工藝專長..."
                  className="w-full md:w-72 h-9 px-3.5 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs text-[#1b1c1c] focus:outline-none focus:border-[#8c5e43]"
                />
              </div>

              {filteredArtisansForAdmin.length === 0 ? (
                <div className="bg-white border border-[#e0d8d3] rounded-lg p-12 text-center text-sm text-[#51443d]">
                  尚無符合條件的導師資料，可調整上方狀態篩選或新增導師。
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Roster */}
                  <div className="lg:col-span-4 space-y-2.5">
                    {filteredArtisansForAdmin.map((a) => {
                      const isSelected = activeArtisan?.id === a.id;
                      const artApproval = getArtisanApprovalStatus(a);
                      const linkedCount = courses.filter(
                        (c) => c.artisanId === a.id || c.artisanName === a.name
                      ).length;
                      const artSessions = instructorSessions.filter(
                        (s) =>
                          s.attendanceStatus !== 'cancelled' &&
                          (s.artisanId === a.id || s.artisanName === a.name)
                      );
                      const unpaidHKD = artSessions
                        .filter((s) => s.payStatus !== 'paid')
                        .reduce((sum, s) => sum + (s.payAmount || 0), 0);
                      const artDeps = artisanDeposits.filter(
                        (d) =>
                          d.status === 'confirmed' &&
                          (d.artisanId === a.id || d.artisanName === a.name)
                      );
                      const heldDep =
                        artDeps
                          .filter((d) => d.direction === 'deposit_in')
                          .reduce((sum, d) => sum + (d.amount || 0), 0) -
                        artDeps
                          .filter((d) => d.direction === 'deposit_refund')
                          .reduce((sum, d) => sum + (d.amount || 0), 0);

                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setSelectedArtisanId(a.id);
                            setArtisanLedgerMonth('all');
                            setConfirmDeleteArtisanId('');
                          }}
                          className={`w-full text-left rounded-lg p-4 transition-colors cursor-pointer border ${
                            isSelected
                              ? 'bg-[#fcf9f8] border-[#8c5e43] ring-1 ring-[#8c5e43]/25 shadow-warm'
                              : 'bg-white border-[#e0d8d3] hover:bg-[#fcf9f8]'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-12 h-12 rounded-lg overflow-hidden border border-[#e0d8d3] bg-[#fcf9f8] shrink-0 flex items-center justify-center">
                              <MediaImage
                                src={a.avatarUrl}
                                alt={a.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-serif text-base text-[#1b1c1c] truncate">
                                  {a.name}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                                    artApproval === 'approved'
                                      ? 'bg-[#e8ded8] text-[#70472d]'
                                      : artApproval === 'rejected'
                                      ? 'bg-[#ffdad6] text-[#93000a]'
                                      : 'bg-[#f6f3f2] text-[#b0704c] border border-[#e0d8d3]'
                                  }`}
                                >
                                  {ARTISAN_APPROVAL_LABELS[artApproval]}
                                </span>
                              </div>
                              <p className="text-xs text-[#51443d] truncate">
                                {a.specialty || '工藝導師'}
                                {a.phone ? ` · ${a.phone}` : ''}
                              </p>
                              <p className="text-[11px] text-[#70472d] tabular-nums">
                                課堂 {linkedCount} 門 · 待結算 HK$ {unpaidHKD.toLocaleString()} · 按金 HK${' '}
                                {heldDep.toLocaleString()}
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Detail Workspace */}
                  {activeArtisan && (
                    <div className="lg:col-span-8 space-y-6">
                      {/* 1. Artisan Profile & Account Card */}
                      <div className="bg-white border border-[#e0d8d3] rounded-lg p-6 shadow-warm space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#e0d8d3] pb-5">
                          <div className="flex gap-4 min-w-0">
                            <div className="w-20 h-20 rounded-lg overflow-hidden border border-[#e0d8d3] shrink-0 bg-[#fcf9f8] flex items-center justify-center">
                              <MediaImage
                                src={activeArtisan.avatarUrl}
                                alt={activeArtisan.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                    getArtisanApprovalStatus(activeArtisan) === 'approved'
                                      ? 'bg-[#e8ded8] text-[#70472d]'
                                      : getArtisanApprovalStatus(activeArtisan) === 'rejected'
                                      ? 'bg-[#ffdad6] text-[#93000a]'
                                      : 'bg-[#f6f3f2] text-[#b0704c] border border-[#e0d8d3]'
                                  }`}
                                >
                                  {ARTISAN_APPROVAL_LABELS[getArtisanApprovalStatus(activeArtisan)]}
                                </span>
                                <span className="text-[#73594c]">
                                  {activeArtisan.isVisible ? '前台公開顯示中' : '前台已隱藏'} · 資歷{' '}
                                  {activeArtisan.yearsExperience} 年
                                </span>
                                <span className="text-[#70472d]">
                                  · {activeArtisan.hasPasscode ? '已開通 6 位數 PIN 登入' : '尚未設定登入 PIN'}
                                </span>
                              </div>
                              <h3 className="text-2xl font-serif text-[#1b1c1c]">
                                {activeArtisan.name}
                              </h3>
                              <p className="text-xs text-[#51443d]">
                                專長：{activeArtisan.specialty || '—'} · 電話（帳號）：
                                <span className="tabular-nums">{activeArtisan.phone || '未填寫'}</span>
                              </p>
                              <p className="text-xs text-[#70472d] tabular-nums">
                                參考預設課堂基準：HK$ {(activeArtisan.defaultSessionPay ?? 0).toLocaleString()} / 堂
                                <span className="text-[#73594c]">
                                  （各門課程仍可獨立設定不同導師薪酬與原材料成本）
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setArtisanNewPin('');
                                setArtisanPinError('');
                                setEditingArtisan(activeArtisan);
                              }}
                              className="px-3.5 h-8 rounded-lg border border-[#e0d8d3] text-xs font-medium text-[#73594c] hover:bg-[#e8ded8]/50 cursor-pointer"
                            >
                              編輯資料 / 重設 PIN
                            </button>
                            {getArtisanApprovalStatus(activeArtisan) !== 'approved' ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await saveArtisan({
                                    ...activeArtisan,
                                    approvalStatus: 'approved',
                                    isVisible: true,
                                    reviewNote: '管理員已核准公開職人簡介',
                                  });
                                  setArtisans(await fetchArtisans());
                                  await onCatalogRefresh();
                                }}
                                className="px-3.5 h-8 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
                              >
                                核准公開
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  await saveArtisan({
                                    ...activeArtisan,
                                    isVisible: !activeArtisan.isVisible,
                                  });
                                  setArtisans(await fetchArtisans());
                                  await onCatalogRefresh();
                                }}
                                className="px-3.5 h-8 rounded-lg border border-[#e0d8d3] text-xs text-[#51443d] hover:bg-[#f6f3f2] cursor-pointer"
                              >
                                {activeArtisan.isVisible ? '隱藏前台簡介' : '於前台顯示'}
                              </button>
                            )}
                            {confirmDeleteArtisanId === activeArtisan.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteArtisan(activeArtisan.id);
                                  setConfirmDeleteArtisanId('');
                                  setSelectedArtisanId('');
                                  setArtisans(await fetchArtisans());
                                  await onCatalogRefresh();
                                }}
                                className="px-3.5 h-8 rounded-lg bg-[#ba1a1a] text-white text-xs font-medium cursor-pointer"
                              >
                                確認刪除導師
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteArtisanId(activeArtisan.id)}
                                className="px-3.5 h-8 rounded-lg text-xs text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer"
                              >
                                刪除導師
                              </button>
                            )}
                          </div>
                        </div>

                        {(activeArtisan.quote || activeArtisan.bio || activeArtisan.reviewNote) && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-[#51443d]">
                            {(activeArtisan.quote || activeArtisan.bio) && (
                              <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3.5 space-y-1">
                                <p className="font-medium text-[#73594c]">導師簡介與引言</p>
                                {activeArtisan.quote && (
                                  <p className="italic text-[#70472d]">「{activeArtisan.quote}」</p>
                                )}
                                {activeArtisan.bio && (
                                  <p className="leading-relaxed whitespace-pre-line">{activeArtisan.bio}</p>
                                )}
                              </div>
                            )}
                            {activeArtisan.reviewNote && (
                              <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3.5 space-y-1">
                                <p className="font-medium text-[#73594c]">管理員審核備註</p>
                                <p className="leading-relaxed whitespace-pre-line">
                                  {activeArtisan.reviewNote}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* 2. Courses Taught by Selected Artisan + Per-Course Pay Breakdown */}
                      <div className="bg-white border border-[#e0d8d3] rounded-lg p-6 shadow-warm space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e0d8d3] pb-3">
                          <div>
                            <h4 className="text-lg font-serif text-[#1b1c1c]">
                              該導師的課堂與個別薪酬設定（共 {activeLinkedCourses.length} 門）
                            </h4>
                            <p className="text-xs text-[#51443d]">
                              同一位導師教授不同課程或指定上課日期可設定不同導師薪酬與原材料成本，點擊「調整此課薪酬」即可直接修改。
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const defaultTime = calculateTimeRangeDisplay('14:00', '17:00');
                              const basePay = activeArtisan.defaultSessionPay ?? 1000;
                              setRequireArtisanConfirmAfterEdit(true);
                              setEditingCourse({
                                title: '',
                                category: '陶藝拉坯',
                                level: '初學入門',
                                startTime: '14:00',
                                endTime: '17:00',
                                duration: defaultTime.fullDisplay,
                                totalSessions: 1,
                                sessionDates: [],
                                courseStatus: 'recruiting',
                                instructorFee: basePay,
                                materialCost: 0,
                                instructorPayPerSession: basePay,
                                sessionPayOverrides: {},
                                price: 680,
                                maxSeats: 6,
                                enrolledCount: 0,
                                scheduleText: buildScheduleText({
                                  sessionDates: [],
                                  totalSessions: 1,
                                  startTime: '14:00',
                                  endTime: '17:00',
                                }),
                                location: '將軍澳工坊本館',
                                summary: '',
                                description: '',
                                materialsIncluded: '',
                                imageUrl: '',
                                imageUrls: [],
                                imageVisible: true,
                                artisanId: activeArtisan.id,
                                artisanName: activeArtisan.name,
                                isVisible: true,
                                approvalStatus: 'approved',
                                reviewNote: '',
                                lastEditedByRole: 'admin',
                                order: courses.length + 1,
                              });
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg border border-[#8c5e43] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            為此導師新增課程
                          </button>
                        </div>

                        {activeLinkedCourses.length === 0 ? (
                          <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-8 text-center text-xs text-[#51443d]">
                            此導師目前尚未關聯任何體驗課程，可點擊右上方按鈕直接為其建立新課程。
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {activeLinkedCourses.map((c) => {
                              const cost = resolveCourseSessionCost(c);
                              const approval = getCourseApprovalStatus(c);
                              const statusKey = (c.courseStatus || 'recruiting') as CourseStatus;
                              const sortedDates = [...(c.sessionDates || [])].filter(Boolean).sort();
                              const overrideEntries = Object.entries(c.sessionPayOverrides || {}).sort(
                                ([a], [b]) => a.localeCompare(b)
                              );

                              return (
                                <div
                                  key={c.id}
                                  className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 space-y-2.5"
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                    <div className="space-y-1 min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                        <span
                                          className={`px-2 py-0.5 rounded-full font-medium ${
                                            approval === 'approved'
                                              ? 'bg-[#8c5e43] text-white'
                                              : approval === 'rejected'
                                              ? 'bg-[#ffdad6] text-[#93000a]'
                                              : 'bg-white border border-[#e0d8d3] text-[#70472d]'
                                          }`}
                                        >
                                          {COURSE_APPROVAL_LABELS[approval]}
                                        </span>
                                        <span className="text-[#73594c]">
                                          {COURSE_STATUS_LABELS[statusKey]} ·{' '}
                                          {c.isVisible ? '前台架上' : '未上架'}
                                        </span>
                                        <span className="text-[#51443d] tabular-nums">
                                          · 學員 {c.enrolledCount ?? 0} / {c.maxSeats} 人 · 對外學費 HK${' '}
                                          {c.price.toLocaleString()}
                                        </span>
                                      </div>
                                      <h5 className="text-base font-serif text-[#1b1c1c]">{c.title}</h5>
                                      <p className="text-xs text-[#51443d] tabular-nums">
                                        時段：{c.duration} · 共 {c.totalSessions || sortedDates.length || 1} 堂
                                        {sortedDates.length > 0
                                          ? `（${sortedDates.map(formatDateWithWeekday).join('、')}）`
                                          : ''}
                                      </p>
                                    </div>

                                    <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                                      <div className="text-left sm:text-right">
                                        <p className="text-sm font-serif text-[#70472d] tabular-nums">
                                          每堂課堂成本 HK$ {cost.total.toLocaleString()}
                                        </p>
                                        <p className="text-[11px] text-[#51443d] tabular-nums">
                                          導師薪酬 HK$ {cost.instructorFee.toLocaleString()} ＋ 原材料 HK${' '}
                                          {cost.materialCost.toLocaleString()}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRequireArtisanConfirmAfterEdit(true);
                                          setEditingCourse(c);
                                        }}
                                        className="px-3 h-8 rounded-lg bg-white border border-[#e0d8d3] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/60 cursor-pointer"
                                      >
                                        調整此課薪酬／編輯課程
                                      </button>
                                    </div>
                                  </div>

                                  {overrideEntries.length > 0 && (
                                    <div className="pt-2 border-t border-[#e0d8d3] flex flex-wrap items-center gap-1.5 text-[11px]">
                                      <span className="text-[#73594c]">指定日期獨立調薪：</span>
                                      {overrideEntries.map(([dStr, amt]) => (
                                        <span
                                          key={dStr}
                                          className="px-2 py-0.5 rounded bg-white border border-[#8c5e43]/40 text-[#70472d] tabular-nums"
                                        >
                                          {formatDateWithWeekday(dStr)}: HK$ {Number(amt).toLocaleString()}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* 3. Selected Artisan Accounting Settlement Workspace */}
                      <div className="bg-white border border-[#e0d8d3] rounded-lg p-6 shadow-warm space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e0d8d3] pb-3">
                          <div className="flex items-center gap-2">
                            <Wallet className="w-5 h-5 text-[#8c5e43]" />
                            <div>
                              <h4 className="text-lg font-serif text-[#1b1c1c]">
                                {activeArtisan.name} — 會計結算資訊
                              </h4>
                              <p className="text-xs text-[#51443d]">
                                彙總該導師的逐堂應支課酬、已發放／待結算金額與按金交付退回出入記錄。
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={artisanLedgerMonth}
                              onChange={(e) => setArtisanLedgerMonth(e.target.value)}
                              className="h-9 px-3 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs text-[#1b1c1c] tabular-nums"
                            >
                              <option value="all">全部月份累計</option>
                              {ledgerMonthOptions.map((m) => (
                                <option key={m} value={m}>
                                  {m} 月份
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setAccountingArtisanFilter(activeArtisan.name);
                                setTab('accounting');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                              前往總會計帳新增／管理記錄
                            </button>
                          </div>
                        </div>

                        {/* 4 Settlement KPI Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                          <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 space-y-1">
                            <p className="text-[11px] text-[#73594c]">應支課堂成本總額</p>
                            <p className="text-xl font-serif text-[#1b1c1c] tabular-nums">
                              HK$ {ledgerTotalShouldPay.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-[#51443d] tabular-nums">
                              導師 HK$ {ledgerInstructorFeeSum.toLocaleString()} ＋ 材料 HK${' '}
                              {ledgerMaterialCostSum.toLocaleString()}
                            </p>
                          </div>
                          <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 space-y-1">
                            <p className="text-[11px] text-[#73594c]">已發放支薪</p>
                            <p className="text-xl font-serif text-[#70472d] tabular-nums">
                              HK$ {ledgerPaidSum.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-[#51443d] tabular-nums">
                              已結清 {billableSessions.filter((s) => s.payStatus === 'paid').length} 堂
                            </p>
                          </div>
                          <div className="bg-[#fcf9f8] border border-[#8c5e43]/40 rounded-lg p-4 space-y-1">
                            <p className="text-[11px] text-[#70472d] font-medium">待發放結算餘額</p>
                            <p className="text-xl font-serif text-[#70472d] tabular-nums">
                              HK$ {ledgerUnpaidSum.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-[#51443d] tabular-nums">
                              待發放 {billableSessions.filter((s) => s.payStatus !== 'paid').length} 堂
                            </p>
                          </div>
                          <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 space-y-1">
                            <p className="text-[11px] text-[#73594c]">在押按金淨額</p>
                            <p className="text-xl font-serif text-[#1b1c1c] tabular-nums">
                              HK$ {heldDepositNet.toLocaleString()}
                            </p>
                            <p className="text-[11px] text-[#51443d] tabular-nums">
                              約定按金 HK$ {(activeArtisan.depositRequiredAmount ?? 0).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {/* Session Payout Ledger */}
                        <div className="space-y-2">
                          <h5 className="text-xs font-medium text-[#51443d]">
                            逐堂課酬結算明細（共 {ledgerSessions.length} 筆）
                          </h5>
                          {ledgerSessions.length === 0 ? (
                            <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-6 text-center text-xs text-[#73594c]">
                              此篩選期間尚無課堂支薪記錄，可點擊右上角前往總會計帳從課程日曆一鍵匯入或新增。
                            </div>
                          ) : (
                            <div className="border border-[#e0d8d3] rounded-lg overflow-hidden">
                              <div className="overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                  <thead className="bg-[#f6f3f2] text-[#51443d] border-b border-[#e0d8d3]">
                                    <tr>
                                      <th className="px-4 py-2.5 font-medium">日期與時段</th>
                                      <th className="px-3 py-2.5 font-medium">授課課程</th>
                                      <th className="px-3 py-2.5 font-medium">出勤</th>
                                      <th className="px-3 py-2.5 font-medium">薪酬與材料拆帳</th>
                                      <th className="px-4 py-2.5 font-medium text-right">支薪狀態／操作</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#e0d8d3]">
                                    {ledgerSessions.map((s) => {
                                      const isCancelled = s.attendanceStatus === 'cancelled';
                                      const totalAmt = isCancelled ? 0 : s.payAmount || 0;
                                      const feeAmt = isCancelled
                                        ? 0
                                        : s.instructorFee ?? totalAmt;
                                      const matAmt = isCancelled ? 0 : s.materialCost ?? 0;
                                      return (
                                        <tr key={s.id} className="hover:bg-[#fcf9f8]">
                                          <td className="px-4 py-2.5 tabular-nums text-[#1b1c1c]">
                                            <div>{formatDateWithWeekday(s.sessionDate)}</div>
                                            <div className="text-[11px] text-[#73594c]">
                                              {s.startTime}-{s.endTime}
                                            </div>
                                          </td>
                                          <td className="px-3 py-2.5 text-[#1b1c1c]">
                                            <div className="font-medium">{s.courseTitle}</div>
                                            {s.note && (
                                              <div className="text-[11px] text-[#73594c]">{s.note}</div>
                                            )}
                                          </td>
                                          <td className="px-3 py-2.5 text-[#51443d]">
                                            {ATTENDANCE_LABELS[s.attendanceStatus]}
                                            {s.substituteName ? `（${s.substituteName}）` : ''}
                                          </td>
                                          <td className="px-3 py-2.5 tabular-nums">
                                            <div className="font-medium text-[#70472d]">
                                              HK$ {totalAmt.toLocaleString()}
                                            </div>
                                            {!isCancelled && (
                                              <div className="text-[11px] text-[#73594c]">
                                                導師 HK$ {feeAmt.toLocaleString()} + 材料 HK${' '}
                                                {matAmt.toLocaleString()}
                                              </div>
                                            )}
                                          </td>
                                          <td className="px-4 py-2.5 text-right">
                                            {isCancelled ? (
                                              <span className="text-[#73594c]">已取消不計薪</span>
                                            ) : (
                                              <div className="inline-flex items-center gap-2">
                                                <span
                                                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                                    s.payStatus === 'paid'
                                                      ? 'bg-[#e8ded8] text-[#70472d]'
                                                      : 'bg-[#fcf9f8] border border-[#e0d8d3] text-[#b0704c]'
                                                  }`}
                                                >
                                                  {s.payStatus === 'paid'
                                                    ? `已發放${s.paidAt ? ` (${s.paidAt})` : ''}`
                                                    : '待發放'}
                                                </span>
                                                <button
                                                  type="button"
                                                  disabled={togglingSessionId === s.id}
                                                  onClick={async () => {
                                                    setTogglingSessionId(s.id);
                                                    try {
                                                      const nextPayStatus =
                                                        s.payStatus === 'paid' ? 'unpaid' : 'paid';
                                                      await saveInstructorSession({
                                                        ...s,
                                                        payStatus: nextPayStatus,
                                                        paidAt:
                                                          nextPayStatus === 'paid'
                                                            ? new Date().toISOString().slice(0, 10)
                                                            : '',
                                                      });
                                                      setInstructorSessions(
                                                        await fetchInstructorSessions()
                                                      );
                                                    } finally {
                                                      setTogglingSessionId('');
                                                    }
                                                  }}
                                                  className="px-2.5 h-7 rounded border border-[#e0d8d3] bg-white text-[11px] text-[#73594c] hover:bg-[#e8ded8]/50 cursor-pointer disabled:opacity-50"
                                                >
                                                  {togglingSessionId === s.id
                                                    ? '更新中...'
                                                    : s.payStatus === 'paid'
                                                    ? '改為待發放'
                                                    : '標記已發放'}
                                                </button>
                                              </div>
                                            )}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Deposit In / Refund Ledger */}
                        <div className="space-y-2">
                          <h5 className="text-xs font-medium text-[#51443d]">
                            按金交付與退回出入記錄（共 {ledgerDeposits.length} 筆）
                          </h5>
                          {ledgerDeposits.length === 0 ? (
                            <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-5 text-center text-xs text-[#73594c]">
                              尚無此導師的按金出入記錄。
                            </div>
                          ) : (
                            <div className="border border-[#e0d8d3] rounded-lg overflow-hidden">
                              <div className="overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                  <thead className="bg-[#f6f3f2] text-[#51443d] border-b border-[#e0d8d3]">
                                    <tr>
                                      <th className="px-4 py-2.5 font-medium">日期</th>
                                      <th className="px-3 py-2.5 font-medium">出入方向</th>
                                      <th className="px-3 py-2.5 font-medium">關聯課程／帳戶</th>
                                      <th className="px-3 py-2.5 font-medium">方式與單號</th>
                                      <th className="px-4 py-2.5 font-medium text-right">金額 (HK$)</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#e0d8d3]">
                                    {ledgerDeposits.map((d) => (
                                      <tr key={d.id} className="hover:bg-[#fcf9f8]">
                                        <td className="px-4 py-2.5 tabular-nums text-[#51443d]">
                                          {formatDateWithWeekday(d.transactionDate)}
                                        </td>
                                        <td className="px-3 py-2.5">
                                          <span
                                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                              d.direction === 'deposit_in'
                                                ? 'bg-[#e8ded8] text-[#70472d]'
                                                : 'bg-[#fcf9f8] border border-[#e0d8d3] text-[#51443d]'
                                            }`}
                                          >
                                            {d.direction === 'deposit_in' ? '導師交付按金' : '公司退回按金'}
                                          </span>
                                        </td>
                                        <td className="px-3 py-2.5 text-[#1b1c1c]">
                                          {d.courseTitle || '職人按金帳戶'}
                                          {d.note && (
                                            <span className="block text-[11px] text-[#73594c]">{d.note}</span>
                                          )}
                                        </td>
                                        <td className="px-3 py-2.5 text-[#51443d]">
                                          {d.method}
                                          {d.referenceNo ? ` · ${d.referenceNo}` : ''}
                                          {d.status === 'cancelled' ? '（已作廢）' : ''}
                                        </td>
                                        <td
                                          className={`px-4 py-2.5 text-right font-medium tabular-nums ${
                                            d.status === 'cancelled'
                                              ? 'line-through text-[#73594c]'
                                              : d.direction === 'deposit_in'
                                              ? 'text-[#70472d]'
                                              : 'text-[#ba1a1a]'
                                          }`}
                                        >
                                          {d.direction === 'deposit_in' ? '+' : '-'}HK${' '}
                                          {(d.amount || 0).toLocaleString()}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {tab === 'members' && hasPermission('members') && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-serif text-[#1b1c1c]">會員資料管理</h2>
                <p className="text-sm text-[#51443d]">
                  新增、修改、停權或刪除學員會員資料，並可協助學員重設 6 位數登入 PIN 碼。
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditingMember({
                    phone: '',
                    name: '',
                    email: '',
                    newPin: '',
                    notes: '',
                    status: 'active',
                  })
                }
                className="inline-flex items-center gap-1.5 px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                新增會員
              </button>
            </div>

            <label className="block space-y-1.5 max-w-md">
              <span className="block text-xs font-medium text-[#51443d]">搜尋學員會員</span>
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="輸入會員姓名或手提電話號碼..."
                className="w-full h-11 px-4 rounded-lg bg-white border border-[#e0d8d3] text-sm"
              />
            </label>

            <div className="bg-white border border-[#e0d8d3] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f6f3f2] text-xs text-[#51443d] border-b border-[#e0d8d3]">
                    <tr>
                      <th className="px-5 py-3 font-medium">姓名</th>
                      <th className="px-4 py-3 font-medium">手提電話</th>
                      <th className="px-4 py-3 font-medium">Email</th>
                      <th className="px-4 py-3 font-medium">狀態</th>
                      <th className="px-5 py-3 font-medium text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0d8d3]">
                    {filteredMembers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-10 text-center text-sm text-[#51443d]">
                          尚無符合條件的會員資料
                        </td>
                      </tr>
                    ) : (
                      filteredMembers.map((m) => (
                        <tr key={m.id} className="hover:bg-[#fcf9f8]">
                          <td className="px-5 py-3.5 font-medium text-[#1b1c1c]">{m.name}</td>
                          <td className="px-4 py-3.5 tabular-nums text-[#51443d]">{m.phone}</td>
                          <td className="px-4 py-3.5 text-[#51443d]">{m.email || '—'}</td>
                          <td className="px-4 py-3.5 text-xs">
                            <span
                              className={
                                m.status === 'active' ? 'text-[#70472d]' : 'text-[#ba1a1a]'
                              }
                            >
                              {m.status === 'active' ? '正常使用' : '已停權'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingMember({
                                  id: m.id,
                                  ownerUid: m.ownerUid,
                                  phone: m.phone,
                                  name: m.name,
                                  email: m.email,
                                  newPin: '',
                                  existingPinHash: m.pinHash,
                                  notes: m.notes,
                                  status: m.status,
                                  createdAt: m.createdAt,
                                })
                              }
                              className="px-3 h-8 rounded-lg border border-[#e0d8d3] text-xs text-[#73594c] cursor-pointer"
                            >
                              修改 / 重設 PIN
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteMember(m.id);
                                setMembers(await fetchAllMembers());
                              }}
                              className="px-3 h-8 rounded-lg text-xs text-[#ba1a1a] cursor-pointer"
                            >
                              刪除
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'forms' && hasPermission('forms') && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-serif text-[#1b1c1c]">前台聯絡與預約表單資料匣</h2>
              <p className="text-sm text-[#51443d]">
                檢視所有訪客透過前台表單提交的預約與包場諮詢，並更新處理進度。
              </p>
            </div>

            {submissions.length === 0 ? (
              <div className="bg-white border border-[#e0d8d3] rounded-lg p-12 text-center text-sm text-[#51443d]">
                目前尚未收到任何聯絡預約表單資料。
              </div>
            ) : (
              <div className="space-y-4">
                {submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="bg-white border border-[#e0d8d3] rounded-lg p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e0d8d3] pb-3">
                      <div>
                        <p className="text-xs text-[#73594c] tabular-nums">
                          {sub.inquiryType} · {formatDateTime(sub.createdAt)}
                        </p>
                        <h3 className="text-lg font-serif text-[#1b1c1c]">
                          {sub.name}（{sub.phone}）
                        </h3>
                        {sub.email && <p className="text-xs text-[#51443d]">{sub.email}</p>}
                      </div>

                      <div className="flex items-end gap-2">
                        <label className="block space-y-1">
                          <span className="block text-[11px] font-medium text-[#51443d]">處理狀態</span>
                          <select
                            value={sub.status}
                            onChange={async (e) => {
                              await updateContactSubmission(
                                sub,
                                e.target.value as ContactSubmission['status'],
                                sub.adminReplyNote
                              );
                              setSubmissions(await fetchAllContactSubmissions());
                            }}
                            className="h-9 px-3 rounded-lg border border-[#e0d8d3] text-xs bg-[#fcf9f8]"
                          >
                            <option value="new">新進表單</option>
                            <option value="in_progress">聯繫處理中</option>
                            <option value="resolved">已結案</option>
                          </select>
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteContactSubmission(sub.id);
                            setSubmissions(await fetchAllContactSubmissions());
                          }}
                          className="p-2 rounded-lg text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer"
                          aria-label="刪除表單紀錄"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-[#1b1c1c] whitespace-pre-line">{sub.message}</p>

                    <label className="block space-y-1">
                      <span className="block text-xs font-medium text-[#51443d]">
                        內部跟進處理備註（離開輸入框自動儲存）
                      </span>
                      <textarea
                        rows={2}
                        defaultValue={sub.adminReplyNote}
                        onBlur={async (e) => {
                          if (e.target.value !== sub.adminReplyNote) {
                            await updateContactSubmission(sub, sub.status, e.target.value);
                            setSubmissions(await fetchAllContactSubmissions());
                          }
                        }}
                        placeholder="輸入跟進聯絡進度或備忘事項..."
                        className="w-full p-3 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs"
                      />
                    </label>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'admins' && hasPermission('admins') && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-serif text-[#1b1c1c]">多管理員帳號與權限矩陣設定</h2>
                <p className="text-sm text-[#51443d]">
                  可新增不同部門的管理員帳號（全員僅需以手機號碼與 6 位數 PIN 即可免彈窗登入），並針對每位管理員勾選可操作的模組權限。
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditingAdmin({
                    phone: '',
                    name: '',
                    roleTitle: '課程與 CMS 編輯員',
                    boundEmail: '',
                    newPin: '',
                    isSuperAdmin: false,
                    isActive: true,
                    permissions: { ...DEFAULT_PERMS },
                  })
                }
                className="inline-flex items-center gap-1.5 px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                新增管理員帳號
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {adminUsers.map((adm) => (
                <div
                  key={adm.id}
                  className="bg-white border border-[#e0d8d3] rounded-lg p-6 space-y-4 shadow-warm"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-[#e0d8d3] pb-3">
                    <div>
                      <p className="text-xs text-[#73594c]">
                        {adm.isSuperAdmin ? '超級管理員（全部權限）' : adm.roleTitle} ·{' '}
                        {adm.isActive ? '啟用中' : '已停用'}
                      </p>
                      <h3 className="text-lg font-serif text-[#1b1c1c]">{adm.name}</h3>
                      <p className="text-xs text-[#51443d] tabular-nums">登入電話：{adm.phone}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingAdmin({
                            id: adm.id,
                            phone: adm.phone,
                            name: adm.name,
                            roleTitle: adm.roleTitle,
                            boundEmail: adm.boundEmail,
                            newPin: '',
                            existingPinHash: adm.pinHash,
                            isSuperAdmin: adm.isSuperAdmin,
                            isActive: adm.isActive,
                            permissions: {
                              ...DEFAULT_PERMS,
                              ...adm.permissions,
                              artisans:
                                adm.permissions?.artisans ?? adm.permissions?.courses ?? false,
                              accounting:
                                adm.permissions?.accounting ?? adm.permissions?.payments ?? false,
                            },
                            createdAt: adm.createdAt,
                          })
                        }
                        className="px-3 h-8 rounded-lg border border-[#e0d8d3] text-xs text-[#73594c] cursor-pointer"
                      >
                        權限設定
                      </button>
                      {!adm.isSuperAdmin && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteAdminUser(adm.id);
                            setAdminUsers(await fetchAllAdminUsers());
                          }}
                          className="px-3 h-8 rounded-lg text-xs text-[#ba1a1a] cursor-pointer"
                        >
                          刪除
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PERMISSION_LABELS.map((p) => {
                      const enabled =
                        adm.isSuperAdmin ||
                        (p.key === 'artisans'
                          ? Boolean(adm.permissions?.artisans ?? adm.permissions?.courses)
                          : p.key === 'accounting'
                          ? Boolean(adm.permissions?.accounting ?? adm.permissions?.payments)
                          : Boolean(adm.permissions[p.key]));
                      return (
                        <span
                          key={p.key}
                          className={`px-2.5 py-1 rounded text-[11px] border ${
                            enabled
                              ? 'bg-[#e8ded8]/60 border-[#8c5e43]/40 text-[#70472d]'
                              : 'bg-[#fcf9f8] border-[#e0d8d3] text-[#51443d]/50 line-through'
                          }`}
                        >
                          {p.label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Course Edit Modal */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-[#1b1c1c]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e0d8d3] rounded-lg max-w-2xl w-full max-h-[90vh] flex flex-col shadow-warm">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#e0d8d3]">
              <h3 className="text-lg font-serif text-[#1b1c1c]">
                {editingCourse.id ? '編輯體驗課程' : '新增體驗課程'}
              </h3>
              <button type="button" onClick={() => setEditingCourse(null)} className="cursor-pointer">
                <X className="w-5 h-5 text-[#51443d]" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <p className="text-xs text-[#73594c] bg-[#f6f3f2] border border-[#e0d8d3] rounded-lg px-3.5 py-2">
                每個下拉式清單各選項末端均有「×」按鈕可刪除不適用選項；每個欄位皆可於右上方控制前台「顯示中 / 已隱藏」。
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextFieldWithVisibility
                  label="課程名稱 *"
                  value={editingCourse.title || ''}
                  onChange={(val) => setEditingCourse({ ...editingCourse, title: val })}
                  placeholder="例如：赤陶手拉坯：日常溫潤飯碗與小鉢"
                  visible={isFieldVisible(editingCourse.fieldVisibility, 'title')}
                  onToggleVisible={(next) =>
                    setEditingCourse({
                      ...editingCourse,
                      fieldVisibility: { ...(editingCourse.fieldVisibility || {}), title: next },
                    })
                  }
                />
                <OptionOrCustomField
                  label="工藝分類 *"
                  value={editingCourse.category || ''}
                  onChange={(val) => setEditingCourse({ ...editingCourse, category: val })}
                  options={COURSE_CATEGORY_OPTIONS}
                  optionStorageKey="course_category"
                  placeholder="輸入自訂工藝分類..."
                  visible={isFieldVisible(editingCourse.fieldVisibility, 'category')}
                  onToggleVisible={(next) =>
                    setEditingCourse({
                      ...editingCourse,
                      fieldVisibility: { ...(editingCourse.fieldVisibility || {}), category: next },
                    })
                  }
                />
                <NumberFieldWithVisibility
                  label="對外實際上課學費（港幣 HK$，僅管理員可制定） *"
                  value={editingCourse.price ?? 0}
                  onChange={(val) => setEditingCourse({ ...editingCourse, price: val })}
                  min={0}
                  placeholder="例如：680"
                  visible={isFieldVisible(editingCourse.fieldVisibility, 'price')}
                  onToggleVisible={(next) =>
                    setEditingCourse({
                      ...editingCourse,
                      fieldVisibility: { ...(editingCourse.fieldVisibility || {}), price: next },
                    })
                  }
                />
                <NumberFieldWithVisibility
                  label="最大招生名額（人） *"
                  value={editingCourse.maxSeats ?? 6}
                  onChange={(val) => setEditingCourse({ ...editingCourse, maxSeats: val })}
                  min={1}
                  placeholder="例如：6"
                  visible={isFieldVisible(editingCourse.fieldVisibility, 'maxSeats')}
                  onToggleVisible={(next) =>
                    setEditingCourse({
                      ...editingCourse,
                      fieldVisibility: { ...(editingCourse.fieldVisibility || {}), maxSeats: next },
                    })
                  }
                />

                {/* Course Recruitment Status */}
                <div className="space-y-1.5">
                  <FieldLabelHeader
                    label="課程狀態（招生中／開課中／已完結）"
                    visible={isFieldVisible(editingCourse.fieldVisibility, 'courseStatus')}
                    onToggleVisible={(next) =>
                      setEditingCourse({
                        ...editingCourse,
                        fieldVisibility: {
                          ...(editingCourse.fieldVisibility || {}),
                          courseStatus: next,
                        },
                      })
                    }
                  />
                  <select
                    value={editingCourse.courseStatus || 'recruiting'}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        courseStatus: e.target.value as CourseStatus,
                      })
                    }
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#e0d8d3] text-sm text-[#1b1c1c] focus:outline-none focus:border-[#8c5e43]"
                  >
                    <option value="recruiting">招生中</option>
                    <option value="ongoing">開課中</option>
                    <option value="completed">已完結</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <OptionOrCustomField
                    label="授課職人姓名"
                    value={editingCourse.artisanName || ''}
                    onChange={(val) => {
                      const matched = artisans.find((a) => a.name === val);
                      setEditingCourse({
                        ...editingCourse,
                        artisanName: val,
                        artisanId: matched?.id || '',
                      });
                    }}
                    options={Array.from(
                      new Set([...artisans.map((a) => a.name), '陳清和', '林沐恩', '葉書嫻'].filter(Boolean))
                    )}
                    optionStorageKey="course_artisan"
                    placeholder="輸入客座或自訂職人姓名..."
                    visible={isFieldVisible(editingCourse.fieldVisibility, 'artisanName')}
                    onToggleVisible={(next) =>
                      setEditingCourse({
                        ...editingCourse,
                        fieldVisibility: { ...(editingCourse.fieldVisibility || {}), artisanName: next },
                      })
                    }
                  />
                  {(() => {
                    const matched = artisans.find(
                      (a) =>
                        (editingCourse.artisanId && a.id === editingCourse.artisanId) ||
                        a.name === editingCourse.artisanName
                    );
                    if (!matched) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          const base = matched.defaultSessionPay ?? 0;
                          const mat = editingCourse.materialCost ?? 0;
                          setEditingCourse({
                            ...editingCourse,
                            instructorFee: base,
                            instructorPayPerSession: base + mat,
                          });
                        }}
                        className="text-[11px] text-[#70472d] underline hover:text-[#8c5e43] cursor-pointer"
                      >
                        套用 {matched.name} 參考基準薪酬（HK$ {(matched.defaultSessionPay ?? 0).toLocaleString()}）
                      </button>
                    );
                  })()}
                </div>

                {/* Per-Course 3-Way Class Cost Split + Per-Date Overrides */}
                <div className="sm:col-span-2 bg-[#fcf9f8] border border-[#8c5e43]/40 rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#70472d]">
                      此課程專屬課堂成本與導師薪酬（不同課堂可設定不同薪酬，HK$）
                    </span>
                    <span className="text-xs font-serif text-[#70472d] tabular-nums">
                      每堂合計：HK$ {resolveCourseSessionCost(editingCourse).total.toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-medium text-[#51443d]">
                        每堂導師薪酬 (HK$)
                      </span>
                      <CleanNumberInput
                        min={0}
                        value={
                          editingCourse.instructorFee ??
                          editingCourse.instructorPayPerSession ??
                          0
                        }
                        onChange={(fee) => {
                          const mat = editingCourse.materialCost ?? 0;
                          setEditingCourse({
                            ...editingCourse,
                            instructorFee: fee,
                            instructorPayPerSession: fee + mat,
                          });
                        }}
                        placeholder="例如：900"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-medium text-[#51443d]">
                        每堂原材料成本 (HK$)
                      </span>
                      <CleanNumberInput
                        min={0}
                        value={editingCourse.materialCost ?? 0}
                        onChange={(mat) => {
                          const fee =
                            editingCourse.instructorFee ??
                            editingCourse.instructorPayPerSession ??
                            0;
                          setEditingCourse({
                            ...editingCourse,
                            instructorFee: fee,
                            materialCost: mat,
                            instructorPayPerSession: fee + mat,
                          });
                        }}
                        placeholder="例如：300"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="block text-[11px] font-medium text-[#70472d]">
                        每堂課堂總成本／支薪 (HK$)
                      </span>
                      <CleanNumberInput
                        min={0}
                        value={editingCourse.instructorPayPerSession ?? 0}
                        onChange={(total) => {
                          const mat = Math.min(editingCourse.materialCost ?? 0, total);
                          setEditingCourse({
                            ...editingCourse,
                            instructorPayPerSession: total,
                            materialCost: mat,
                            instructorFee: Math.max(0, total - mat),
                          });
                        }}
                        placeholder="自動加總或手動調整"
                      />
                    </label>
                  </div>

                  {(editingCourse.sessionDates || []).length > 0 && (
                    <div className="pt-2 border-t border-[#e0d8d3] space-y-2">
                      <p className="text-[11px] font-medium text-[#51443d]">
                        依上課日期獨立設定不同課堂成本／薪酬（選填，留空則套用上方本課程預設金額）：
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[...(editingCourse.sessionDates || [])]
                          .filter(Boolean)
                          .sort()
                          .map((dateStr) => {
                            const hasOverride =
                              editingCourse.sessionPayOverrides &&
                              Object.prototype.hasOwnProperty.call(
                                editingCourse.sessionPayOverrides,
                                dateStr
                              );
                            return (
                              <div
                                key={dateStr}
                                className="flex items-center justify-between gap-2 bg-white border border-[#e0d8d3] rounded px-3 py-1.5"
                              >
                                <span className="text-[11px] text-[#1b1c1c] tabular-nums">
                                  {formatDateWithWeekday(dateStr)}
                                </span>
                                <CleanNumberInput
                                  min={0}
                                  allowEmpty
                                  value={
                                    hasOverride
                                      ? editingCourse.sessionPayOverrides?.[dateStr]
                                      : undefined
                                  }
                                  placeholder={`預設 ${editingCourse.instructorPayPerSession ?? 0}`}
                                  onClear={() => {
                                    const nextOverrides = {
                                      ...(editingCourse.sessionPayOverrides || {}),
                                    };
                                    delete nextOverrides[dateStr];
                                    setEditingCourse({
                                      ...editingCourse,
                                      sessionPayOverrides: nextOverrides,
                                    });
                                  }}
                                  onChange={(val) =>
                                    setEditingCourse({
                                      ...editingCourse,
                                      sessionPayOverrides: {
                                        ...(editingCourse.sessionPayOverrides || {}),
                                        [dateStr]: val,
                                      },
                                    })
                                  }
                                  className="w-28 h-8 px-2 rounded border border-[#e0d8d3] text-xs text-right tabular-nums focus:outline-none focus:border-[#8c5e43]"
                                />
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
                <OptionOrCustomField
                  label="適合難度程度"
                  value={editingCourse.level || ''}
                  onChange={(val) => setEditingCourse({ ...editingCourse, level: val })}
                  options={COURSE_LEVEL_OPTIONS}
                  optionStorageKey="course_level"
                  placeholder="輸入自訂適合難度（如：零基礎親子共學）..."
                  visible={isFieldVisible(editingCourse.fieldVisibility, 'level')}
                  onToggleVisible={(next) =>
                    setEditingCourse({
                      ...editingCourse,
                      fieldVisibility: { ...(editingCourse.fieldVisibility || {}), level: next },
                    })
                  }
                />
                <div className="sm:col-span-2">
                  <OptionOrCustomField
                    label="上課地點"
                    value={editingCourse.location || ''}
                    onChange={(val) => setEditingCourse({ ...editingCourse, location: val })}
                    options={COURSE_LOCATION_OPTIONS}
                    optionStorageKey="course_location"
                    placeholder="輸入自訂上課地點..."
                    visible={isFieldVisible(editingCourse.fieldVisibility, 'location')}
                    onToggleVisible={(next) =>
                      setEditingCourse({
                        ...editingCourse,
                        fieldVisibility: { ...(editingCourse.fieldVisibility || {}), location: next },
                      })
                    }
                  />
                </div>
              </div>

              {/* Class Time Slot (Auto Calculates Duration: e.g. 12:00-13:15 (1 小時 15分鐘)) */}
              <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 space-y-3">
                <FieldLabelHeader
                  label="開課時段（系統自動計算上課至下課時間與總時數） *"
                  visible={isFieldVisible(editingCourse.fieldVisibility, 'duration')}
                  onToggleVisible={(next) =>
                    setEditingCourse({
                      ...editingCourse,
                      fieldVisibility: { ...(editingCourse.fieldVisibility || {}), duration: next },
                    })
                  }
                />
                {studioOpenSchedule.timeSlots.some((s) => s.isActive) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#73594c]">快速套用工坊開放時段：</span>
                    {studioOpenSchedule.timeSlots
                      .filter((s) => s.isActive)
                      .map((slot) => {
                        const isMatched =
                          editingCourse.startTime === slot.startTime &&
                          editingCourse.endTime === slot.endTime;
                        const isWithin =
                          !isMatched &&
                          isTimeRangeWithinSlot(
                            editingCourse.startTime,
                            editingCourse.endTime,
                            slot
                          );
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => {
                              const calc = calculateTimeRangeDisplay(slot.startTime, slot.endTime);
                              const nextSchedule = buildScheduleText({
                                sessionDates: editingCourse.sessionDates,
                                totalSessions: editingCourse.totalSessions,
                                startTime: slot.startTime,
                                endTime: slot.endTime,
                                fallbackText: editingCourse.scheduleText,
                              });
                              setEditingCourse({
                                ...editingCourse,
                                startTime: slot.startTime,
                                endTime: slot.endTime,
                                duration: calc.fullDisplay || editingCourse.duration,
                                scheduleText: nextSchedule,
                              });
                            }}
                            className={`px-2.5 h-7 rounded-full text-[11px] font-medium tabular-nums cursor-pointer border ${
                              isMatched
                                ? 'bg-[#8c5e43] text-white border-[#8c5e43]'
                                : isWithin
                                ? 'bg-[#e8ded8] border-[#8c5e43]/60 text-[#70472d]'
                                : 'bg-white border-[#e0d8d3] text-[#70472d] hover:bg-[#e8ded8]/60'
                            }`}
                          >
                            {slot.label} {slot.startTime}-{slot.endTime}
                            {isWithin ? '（含此課程）' : ''}
                          </button>
                        );
                      })}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#73594c]">快選課堂時數：</span>
                  {[
                    { mins: 90, label: '1.5 小時' },
                    { mins: 120, label: '2 小時' },
                    { mins: 150, label: '2.5 小時' },
                    { mins: 180, label: '3 小時' },
                    { mins: 240, label: '4 小時' },
                  ].map((preset) => {
                    const startM = timeStringToMinutes(editingCourse.startTime || '12:00') ?? 12 * 60;
                    const endM = timeStringToMinutes(editingCourse.endTime || '13:15');
                    const isActiveDur = endM !== null && endM - startM === preset.mins;
                    return (
                      <button
                        key={preset.mins}
                        type="button"
                        onClick={() => {
                          const nextStart = minutesToTimeString(startM);
                          const nextEnd = minutesToTimeString(Math.min(23 * 60 + 55, startM + preset.mins));
                          const calc = calculateTimeRangeDisplay(nextStart, nextEnd);
                          const nextSchedule = buildScheduleText({
                            sessionDates: editingCourse.sessionDates,
                            totalSessions: editingCourse.totalSessions,
                            startTime: nextStart,
                            endTime: nextEnd,
                            fallbackText: editingCourse.scheduleText,
                          });
                          setEditingCourse({
                            ...editingCourse,
                            startTime: nextStart,
                            endTime: nextEnd,
                            duration: calc.fullDisplay || editingCourse.duration,
                            scheduleText: nextSchedule,
                          });
                        }}
                        className={`px-2.5 h-7 rounded-lg text-[11px] font-medium tabular-nums cursor-pointer border ${
                          isActiveDur
                            ? 'bg-[#8c5e43] text-white border-[#8c5e43]'
                            : 'bg-white border-[#e0d8d3] text-[#70472d] hover:bg-[#e8ded8]/60'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="block text-xs text-[#51443d]">開始上課時間</span>
                    <input
                      type="time"
                      value={editingCourse.startTime || '12:00'}
                      onChange={(e) => {
                        const nextStart = e.target.value;
                        const nextEnd = editingCourse.endTime || '13:15';
                        const calc = calculateTimeRangeDisplay(nextStart, nextEnd);
                        const nextSchedule = buildScheduleText({
                          sessionDates: editingCourse.sessionDates,
                          totalSessions: editingCourse.totalSessions,
                          startTime: nextStart,
                          endTime: nextEnd,
                          fallbackText: editingCourse.scheduleText,
                        });
                        setEditingCourse({
                          ...editingCourse,
                          startTime: nextStart,
                          duration: calc.fullDisplay || editingCourse.duration,
                          scheduleText: nextSchedule,
                        });
                      }}
                      className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="block text-xs text-[#51443d]">下課結束時間</span>
                    <input
                      type="time"
                      value={editingCourse.endTime || '13:15'}
                      onChange={(e) => {
                        const nextStart = editingCourse.startTime || '12:00';
                        const nextEnd = e.target.value;
                        const calc = calculateTimeRangeDisplay(nextStart, nextEnd);
                        const nextSchedule = buildScheduleText({
                          sessionDates: editingCourse.sessionDates,
                          totalSessions: editingCourse.totalSessions,
                          startTime: nextStart,
                          endTime: nextEnd,
                          fallbackText: editingCourse.scheduleText,
                        });
                        setEditingCourse({
                          ...editingCourse,
                          endTime: nextEnd,
                          duration: calc.fullDisplay || editingCourse.duration,
                          scheduleText: nextSchedule,
                        });
                      }}
                      className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
                    />
                  </label>
                </div>
                <div className="bg-white border border-[#e0d8d3] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#73594c]">前台頁面將自動顯示開課至下課時間：</span>
                  <strong className="text-[#70472d] font-serif text-sm tabular-nums">
                    {calculateTimeRangeDisplay(
                      editingCourse.startTime || '12:00',
                      editingCourse.endTime || '13:15'
                    ).fullDisplay || editingCourse.duration}
                  </strong>
                </div>
              </div>

              {/* Calendar Multi-Date Picker Linked with 開課時段說明 */}
              <div className="space-y-3">
                <FieldLabelHeader
                  label="開課堂數與上課日子選擇（連動開課時段說明）"
                  visible={isFieldVisible(editingCourse.fieldVisibility, 'scheduleText')}
                  onToggleVisible={(next) =>
                    setEditingCourse({
                      ...editingCourse,
                      fieldVisibility: {
                        ...(editingCourse.fieldVisibility || {}),
                        scheduleText: next,
                      },
                    })
                  }
                />
                <CalendarMultiDatePicker
                  totalSessions={editingCourse.totalSessions ?? 1}
                  selectedDates={editingCourse.sessionDates || []}
                  openDatesMap={studioOpenSchedule.openDates}
                  timeSlots={studioOpenSchedule.timeSlots}
                  restrictToOpenDates={false}
                  onTotalSessionsChange={(nextTotal) => {
                    const nextSchedule = buildScheduleText({
                      sessionDates: editingCourse.sessionDates,
                      totalSessions: nextTotal,
                      startTime: editingCourse.startTime,
                      endTime: editingCourse.endTime,
                      fallbackText: editingCourse.scheduleText,
                    });
                    setEditingCourse({
                      ...editingCourse,
                      totalSessions: nextTotal,
                      scheduleText: nextSchedule,
                    });
                  }}
                  onDatesChange={(nextDates) => {
                    const nextSchedule = buildScheduleText({
                      sessionDates: nextDates,
                      totalSessions: editingCourse.totalSessions ?? Math.max(1, nextDates.length),
                      startTime: editingCourse.startTime,
                      endTime: editingCourse.endTime,
                      fallbackText: editingCourse.scheduleText,
                    });
                    setEditingCourse({
                      ...editingCourse,
                      sessionDates: nextDates,
                      scheduleText: nextSchedule,
                    });
                  }}
                />
                <OptionOrCustomField
                  label="開課時段說明（已與月曆與開課時間自動連繫，亦可補充備註）"
                  value={editingCourse.scheduleText || ''}
                  onChange={(val) => setEditingCourse({ ...editingCourse, scheduleText: val })}
                  options={[
                    buildScheduleText({
                      sessionDates: editingCourse.sessionDates,
                      totalSessions: editingCourse.totalSessions,
                      startTime: editingCourse.startTime,
                      endTime: editingCourse.endTime,
                    }),
                    ...COURSE_SCHEDULE_OPTIONS,
                  ].filter(Boolean)}
                  optionStorageKey="course_schedule"
                  multilineCustom
                  rows={2}
                  placeholder="輸入自訂開課時段說明..."
                />
              </div>

              <TextAreaFieldWithVisibility
                label="課程簡述（顯示於列表卡片）"
                rows={2}
                value={editingCourse.summary || ''}
                onChange={(val) => setEditingCourse({ ...editingCourse, summary: val })}
                placeholder="請輸入 1–2 句課程重點介紹..."
                visible={isFieldVisible(editingCourse.fieldVisibility, 'summary')}
                onToggleVisible={(next) =>
                  setEditingCourse({
                    ...editingCourse,
                    fieldVisibility: { ...(editingCourse.fieldVisibility || {}), summary: next },
                  })
                }
              />
              <TextAreaFieldWithVisibility
                label="詳細課程內容介紹"
                rows={3}
                value={editingCourse.description || ''}
                onChange={(val) => setEditingCourse({ ...editingCourse, description: val })}
                placeholder="請輸入課程教學步驟、體驗內容與作品燒製領取說明..."
                visible={isFieldVisible(editingCourse.fieldVisibility, 'description')}
                onToggleVisible={(next) =>
                  setEditingCourse({
                    ...editingCourse,
                    fieldVisibility: { ...(editingCourse.fieldVisibility || {}), description: next },
                  })
                }
              />
              <OptionOrCustomField
                label="包含材料與工具"
                value={editingCourse.materialsIncluded || ''}
                onChange={(val) => setEditingCourse({ ...editingCourse, materialsIncluded: val })}
                options={COURSE_MATERIALS_OPTIONS}
                optionStorageKey="course_materials"
                multilineCustom
                rows={2}
                placeholder="請輸入自訂包含材料與工具說明..."
                visible={isFieldVisible(editingCourse.fieldVisibility, 'materialsIncluded')}
                onToggleVisible={(next) =>
                  setEditingCourse({
                    ...editingCourse,
                    fieldVisibility: {
                      ...(editingCourse.fieldVisibility || {}),
                      materialsIncluded: next,
                    },
                  })
                }
              />
              <CourseMultiMediaPicker
                values={resolveCourseImages(editingCourse)}
                onChange={(urls) =>
                  setEditingCourse({
                    ...editingCourse,
                    imageUrls: urls,
                    imageUrl: urls[0] || '',
                  })
                }
                mediaAssets={mediaAssets}
                onUploaded={(a) => setMediaAssets((prev) => [a, ...prev])}
              />
              <div className="flex flex-wrap gap-4 pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#51443d] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingCourse.isVisible)}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, isVisible: e.target.checked })
                    }
                  />
                  前台公開顯示此課程
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#51443d] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingCourse.imageVisible)}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, imageVisible: e.target.checked })
                    }
                  />
                  顯示課程圖片
                </label>
              </div>

              {/* Bi-directional Approval & Review Control Box */}
              <div className="bg-[#fcf9f8] border border-[#8c5e43]/40 rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#70472d]">
                    雙向開班審批進度：
                    {COURSE_APPROVAL_LABELS[getCourseApprovalStatus(editingCourse)]}
                  </span>
                  {editingCourse.artisanConfirmedAt && (
                    <span className="text-[11px] text-[#73594c] tabular-nums">
                      職人最後確認於：{editingCourse.artisanConfirmedAt.replace('T', ' ')}
                    </span>
                  )}
                </div>

                <label className="block space-y-1">
                  <span className="block text-xs font-medium text-[#51443d]">
                    管理員審核意見／給職人的確認或退件說明
                  </span>
                  <textarea
                    rows={2}
                    value={editingCourse.reviewNote || ''}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, reviewNote: e.target.value })
                    }
                    placeholder="例如：已調整上課日期與材料費成本，請職人最後確認後再安排正式上架。"
                    className="w-full p-2.5 rounded-lg bg-white border border-[#e0d8d3] text-xs"
                  />
                </label>

                {editingCourse.id && getCourseApprovalStatus(editingCourse) === 'approved' && (
                  <label className="inline-flex items-center gap-2 text-xs text-[#70472d] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requireArtisanConfirmAfterEdit}
                      onChange={(e) => setRequireArtisanConfirmAfterEdit(e.target.checked)}
                    />
                    若有更動時間、日子、課堂成本或內容，點擊下方「送交職人最後確認」後再重新上架
                  </label>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#e0d8d3] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {editingCourse.id && (
                  <button
                    type="button"
                    onClick={async () => {
                      await saveCourse({
                        ...(editingCourse as Course),
                        id: editingCourse.id,
                        approvalStatus: 'rejected',
                        isVisible: false,
                        lastEditedByRole: 'admin',
                        reviewNote:
                          editingCourse.reviewNote?.trim() || '管理員暫未批核此申請，請修正後重新提交。',
                      });
                      setEditingCourse(null);
                      setCourses(await fetchCourses());
                      await onCatalogRefresh();
                    }}
                    className="px-3.5 h-10 rounded-lg border border-[#ba1a1a]/40 text-xs font-medium text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer"
                  >
                    拒絕申請
                  </button>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="px-4 h-10 rounded-lg border border-[#e0d8d3] text-xs cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const sTime = editingCourse.startTime || '12:00';
                    const eTime = editingCourse.endTime || '13:15';
                    const calc = calculateTimeRangeDisplay(sTime, eTime);
                    const computedDuration = calc.isValid
                      ? calc.fullDisplay
                      : editingCourse.duration || '12:00-13:15 (1 小時 15分鐘)';
                    const computedSchedule =
                      editingCourse.scheduleText ||
                      buildScheduleText({
                        sessionDates: editingCourse.sessionDates,
                        totalSessions: editingCourse.totalSessions,
                        startTime: sTime,
                        endTime: eTime,
                      });
                    const curStatus = editingCourse.id
                      ? getCourseApprovalStatus(editingCourse)
                      : 'approved';
                    const nextStatus =
                      editingCourse.id &&
                      curStatus === 'approved' &&
                      requireArtisanConfirmAfterEdit
                        ? 'pending_artisan_confirm'
                        : curStatus;
                    const nextVisible =
                      nextStatus === 'approved' ? Boolean(editingCourse.isVisible) : false;

                    const costResolved = resolveCourseSessionCost(editingCourse);
                    await saveCourse({
                      id: editingCourse.id,
                      title: editingCourse.title || '未命名課程',
                      category: editingCourse.category || '陶藝拉坯',
                      level: editingCourse.level || '初學入門',
                      duration: computedDuration,
                      startTime: sTime,
                      endTime: eTime,
                      totalSessions:
                        editingCourse.totalSessions ??
                        Math.max(1, editingCourse.sessionDates?.length || 1),
                      sessionDates: editingCourse.sessionDates || [],
                      courseStatus: (editingCourse.courseStatus || 'recruiting') as CourseStatus,
                      instructorPayPerSession: Number(
                        editingCourse.instructorPayPerSession ?? costResolved.total
                      ),
                      instructorFee: Number(
                        editingCourse.instructorFee ?? costResolved.instructorFee
                      ),
                      materialCost: Number(
                        editingCourse.materialCost ?? costResolved.materialCost
                      ),
                      sessionPayOverrides: editingCourse.sessionPayOverrides || {},
                      price: editingCourse.price ?? 680,
                      maxSeats: editingCourse.maxSeats ?? 6,
                      enrolledCount: editingCourse.enrolledCount ?? 0,
                      scheduleText: computedSchedule,
                      location: editingCourse.location || '將軍澳工坊本館',
                      summary: editingCourse.summary || '',
                      description: editingCourse.description || '',
                      materialsIncluded: editingCourse.materialsIncluded || '含工坊材料與工具',
                      imageUrl: resolveCourseImages(editingCourse)[0] || '',
                      imageUrls: resolveCourseImages(editingCourse),
                      imageVisible: Boolean(editingCourse.imageVisible),
                      artisanId: editingCourse.artisanId || '',
                      artisanName: editingCourse.artisanName || '',
                      isVisible: nextVisible,
                      order: editingCourse.order ?? 1,
                      fieldVisibility: editingCourse.fieldVisibility || {},
                      approvalStatus: nextStatus,
                      reviewNote: editingCourse.reviewNote || '',
                      lastEditedByRole: 'admin',
                      artisanConfirmedAt: editingCourse.artisanConfirmedAt || '',
                      publishedAt: editingCourse.publishedAt || '',
                      createdAt: editingCourse.createdAt,
                    });
                    setEditingCourse(null);
                    setCourses(await fetchCourses());
                    await onCatalogRefresh();
                  }}
                  className="px-4 h-10 rounded-lg border border-[#8c5e43] bg-white text-[#70472d] text-xs font-medium hover:bg-[#e8ded8]/40 cursor-pointer"
                >
                  僅儲存修改
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const sTime = editingCourse.startTime || '12:00';
                    const eTime = editingCourse.endTime || '13:15';
                    const calc = calculateTimeRangeDisplay(sTime, eTime);
                    const computedDuration = calc.isValid
                      ? calc.fullDisplay
                      : editingCourse.duration || '12:00-13:15 (1 小時 15分鐘)';
                    const computedSchedule =
                      editingCourse.scheduleText ||
                      buildScheduleText({
                        sessionDates: editingCourse.sessionDates,
                        totalSessions: editingCourse.totalSessions,
                        startTime: sTime,
                        endTime: eTime,
                      });
                    const costResolved = resolveCourseSessionCost(editingCourse);

                    await saveCourse({
                      id: editingCourse.id,
                      title: editingCourse.title || '未命名課程',
                      category: editingCourse.category || '陶藝拉坯',
                      level: editingCourse.level || '初學入門',
                      duration: computedDuration,
                      startTime: sTime,
                      endTime: eTime,
                      totalSessions:
                        editingCourse.totalSessions ??
                        Math.max(1, editingCourse.sessionDates?.length || 1),
                      sessionDates: editingCourse.sessionDates || [],
                      courseStatus: (editingCourse.courseStatus || 'recruiting') as CourseStatus,
                      instructorPayPerSession: Number(
                        editingCourse.instructorPayPerSession ?? costResolved.total
                      ),
                      instructorFee: Number(
                        editingCourse.instructorFee ?? costResolved.instructorFee
                      ),
                      materialCost: Number(
                        editingCourse.materialCost ?? costResolved.materialCost
                      ),
                      sessionPayOverrides: editingCourse.sessionPayOverrides || {},
                      price: editingCourse.price ?? 680,
                      maxSeats: editingCourse.maxSeats ?? 6,
                      enrolledCount: editingCourse.enrolledCount ?? 0,
                      scheduleText: computedSchedule,
                      location: editingCourse.location || '將軍澳工坊本館',
                      summary: editingCourse.summary || '',
                      description: editingCourse.description || '',
                      materialsIncluded: editingCourse.materialsIncluded || '含工坊材料與工具',
                      imageUrl: resolveCourseImages(editingCourse)[0] || '',
                      imageUrls: resolveCourseImages(editingCourse),
                      imageVisible: Boolean(editingCourse.imageVisible),
                      artisanId: editingCourse.artisanId || '',
                      artisanName: editingCourse.artisanName || '',
                      isVisible: false,
                      order: editingCourse.order ?? 1,
                      fieldVisibility: editingCourse.fieldVisibility || {},
                      approvalStatus: 'pending_artisan_confirm',
                      reviewNote:
                        editingCourse.reviewNote?.trim() ||
                        '管理員已批核／調整方案，請職人最後確認上課時間、日子、課堂成本及內容。',
                      lastEditedByRole: 'admin',
                      artisanConfirmedAt: '',
                      publishedAt: editingCourse.publishedAt || '',
                      createdAt: editingCourse.createdAt,
                    });
                    setEditingCourse(null);
                    setCourses(await fetchCourses());
                    await onCatalogRefresh();
                  }}
                  className="px-4 h-10 rounded-lg bg-[#e8ded8] text-[#70472d] text-xs font-medium hover:bg-[#e0d8d3] cursor-pointer"
                >
                  批核並送交職人最後確認
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const sTime = editingCourse.startTime || '12:00';
                    const eTime = editingCourse.endTime || '13:15';
                    const calc = calculateTimeRangeDisplay(sTime, eTime);
                    const computedDuration = calc.isValid
                      ? calc.fullDisplay
                      : editingCourse.duration || '12:00-13:15 (1 小時 15分鐘)';
                    const computedSchedule =
                      editingCourse.scheduleText ||
                      buildScheduleText({
                        sessionDates: editingCourse.sessionDates,
                        totalSessions: editingCourse.totalSessions,
                        startTime: sTime,
                        endTime: eTime,
                      });
                    const costResolved = resolveCourseSessionCost(editingCourse);

                    await saveCourse({
                      id: editingCourse.id,
                      title: editingCourse.title || '未命名課程',
                      category: editingCourse.category || '陶藝拉坯',
                      level: editingCourse.level || '初學入門',
                      duration: computedDuration,
                      startTime: sTime,
                      endTime: eTime,
                      totalSessions:
                        editingCourse.totalSessions ??
                        Math.max(1, editingCourse.sessionDates?.length || 1),
                      sessionDates: editingCourse.sessionDates || [],
                      courseStatus: (editingCourse.courseStatus || 'recruiting') as CourseStatus,
                      instructorPayPerSession: Number(
                        editingCourse.instructorPayPerSession ?? costResolved.total
                      ),
                      instructorFee: Number(
                        editingCourse.instructorFee ?? costResolved.instructorFee
                      ),
                      materialCost: Number(
                        editingCourse.materialCost ?? costResolved.materialCost
                      ),
                      sessionPayOverrides: editingCourse.sessionPayOverrides || {},
                      price: editingCourse.price ?? 680,
                      maxSeats: editingCourse.maxSeats ?? 6,
                      enrolledCount: editingCourse.enrolledCount ?? 0,
                      scheduleText: computedSchedule,
                      location: editingCourse.location || '將軍澳工坊本館',
                      summary: editingCourse.summary || '',
                      description: editingCourse.description || '',
                      materialsIncluded: editingCourse.materialsIncluded || '含工坊材料與工具',
                      imageUrl: resolveCourseImages(editingCourse)[0] || '',
                      imageUrls: resolveCourseImages(editingCourse),
                      imageVisible: Boolean(editingCourse.imageVisible),
                      artisanId: editingCourse.artisanId || '',
                      artisanName: editingCourse.artisanName || '',
                      isVisible: true,
                      order: editingCourse.order ?? 1,
                      fieldVisibility: editingCourse.fieldVisibility || {},
                      approvalStatus: 'approved',
                      reviewNote:
                        editingCourse.reviewNote?.trim() || '管理員已完成最終定價並正式上架公開。',
                      lastEditedByRole: 'admin',
                      artisanConfirmedAt: editingCourse.artisanConfirmedAt || '',
                      publishedAt: new Date().toISOString().slice(0, 19),
                      createdAt: editingCourse.createdAt,
                    });
                    setEditingCourse(null);
                    setCourses(await fetchCourses());
                    await onCatalogRefresh();
                  }}
                  className="px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
                >
                  正式上架公開
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Artisan Edit Modal */}
      {editingArtisan && (
        <div className="fixed inset-0 z-50 bg-[#1b1c1c]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e0d8d3] rounded-lg max-w-xl w-full p-6 space-y-4 shadow-warm max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-serif text-[#1b1c1c]">
              {editingArtisan.id ? '編輯職人資料與關聯課程' : '新增駐店職人'}
            </h3>
            <p className="text-xs text-[#73594c] bg-[#f6f3f2] border border-[#e0d8d3] rounded-lg px-3.5 py-2">
              每個欄位皆可於右上方點擊「顯示中 / 已隱藏」獨立控制是否在前台顯示；下方可直接查看此職人對應的授課課程。
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextFieldWithVisibility
                label="職人姓名 *"
                value={editingArtisan.name || ''}
                onChange={(val) => setEditingArtisan({ ...editingArtisan, name: val })}
                placeholder="例如：陳清和"
                visible={isFieldVisible(editingArtisan.fieldVisibility, 'name')}
                onToggleVisible={(next) =>
                  setEditingArtisan({
                    ...editingArtisan,
                    fieldVisibility: { ...(editingArtisan.fieldVisibility || {}), name: next },
                  })
                }
              />
              <NumberFieldWithVisibility
                label="工藝資歷年數（年）"
                value={editingArtisan.yearsExperience ?? 5}
                onChange={(val) => setEditingArtisan({ ...editingArtisan, yearsExperience: val })}
                min={0}
                placeholder="例如：12"
                visible={isFieldVisible(editingArtisan.fieldVisibility, 'yearsExperience')}
                onToggleVisible={(next) =>
                  setEditingArtisan({
                    ...editingArtisan,
                    fieldVisibility: {
                      ...(editingArtisan.fieldVisibility || {}),
                      yearsExperience: next,
                    },
                  })
                }
              />
              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">聯絡電話（亦為職人登入帳號）</span>
                <input
                  type="tel"
                  value={editingArtisan.phone || ''}
                  onChange={(e) => setEditingArtisan({ ...editingArtisan, phone: e.target.value })}
                  placeholder="例如：9123 4567"
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">
                  參考預設每堂課堂成本（僅供參考，各課程可獨立設薪，HK$）
                </span>
                <CleanNumberInput
                  min={0}
                  value={editingArtisan.defaultSessionPay ?? 1000}
                  onChange={(val) =>
                    setEditingArtisan({
                      ...editingArtisan,
                      defaultSessionPay: val,
                    })
                  }
                  placeholder="例如：1200"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">職人資格審核狀態</span>
                <select
                  value={editingArtisan.approvalStatus || 'approved'}
                  onChange={(e) => {
                    const nextApproval = e.target.value as ArtisanApprovalStatus;
                    setEditingArtisan({
                      ...editingArtisan,
                      approvalStatus: nextApproval,
                      isVisible: nextApproval === 'approved' ? true : false,
                    });
                  }}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm bg-white"
                >
                  <option value="pending">待審核職人（不公開）</option>
                  <option value="approved">已核准（可於前台公開）</option>
                  <option value="rejected">已拒絕</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">
                  設定／重設職人登入 PIN 碼（6 位數純數字，選填）
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={artisanNewPin}
                  onChange={(e) => {
                    setArtisanPinError('');
                    setArtisanNewPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                  }}
                  placeholder={editingArtisan.hasPasscode ? '留空則維持原 PIN 碼' : '輸入 6 位數字為職人開通登入'}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tracking-[0.2em] tabular-nums focus:outline-none focus:border-[#8c5e43]"
                />
              </label>
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="block text-xs font-medium text-[#51443d]">
                  前台顯示次序（數字越小越靠前；有招生中課程的導師會依此次序優先排前，未有開班者自動排後並隨機顯示）
                </span>
                <CleanNumberInput
                  min={1}
                  value={editingArtisan.order ?? 1}
                  onChange={(val) =>
                    setEditingArtisan({
                      ...editingArtisan,
                      order: Math.max(1, val || 1),
                    })
                  }
                  placeholder="例如：1"
                />
              </label>
            </div>
            <OptionOrCustomField
              label="專長領域"
              value={editingArtisan.specialty || ''}
              onChange={(val) => setEditingArtisan({ ...editingArtisan, specialty: val })}
              options={ARTISAN_SPECIALTY_OPTIONS}
              optionStorageKey="artisan_specialty"
              placeholder="輸入自訂專長領域..."
              visible={isFieldVisible(editingArtisan.fieldVisibility, 'specialty')}
              onToggleVisible={(next) =>
                setEditingArtisan({
                  ...editingArtisan,
                  fieldVisibility: { ...(editingArtisan.fieldVisibility || {}), specialty: next },
                })
              }
            />
            <TextAreaFieldWithVisibility
              label="職人代表引言"
              rows={2}
              value={editingArtisan.quote || ''}
              onChange={(val) => setEditingArtisan({ ...editingArtisan, quote: val })}
              placeholder="例如：器皿真正的完成，是在每日盛裝食物與茶湯的那一刻。"
              visible={isFieldVisible(editingArtisan.fieldVisibility, 'quote')}
              onToggleVisible={(next) =>
                setEditingArtisan({
                  ...editingArtisan,
                  fieldVisibility: { ...(editingArtisan.fieldVisibility || {}), quote: next },
                })
              }
            />
            <TextAreaFieldWithVisibility
              label="詳細職人簡介"
              rows={3}
              value={editingArtisan.bio || ''}
              onChange={(val) => setEditingArtisan({ ...editingArtisan, bio: val })}
              placeholder="請輸入職人的創作背景、經歷與教學理念..."
              visible={isFieldVisible(editingArtisan.fieldVisibility, 'bio')}
              onToggleVisible={(next) =>
                setEditingArtisan({
                  ...editingArtisan,
                  fieldVisibility: { ...(editingArtisan.fieldVisibility || {}), bio: next },
                })
              }
            />

            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-[#51443d]">管理員審核備註（顯示於職人工作台）</span>
              <input
                type="text"
                value={editingArtisan.reviewNote || ''}
                onChange={(e) => setEditingArtisan({ ...editingArtisan, reviewNote: e.target.value })}
                placeholder="例如：已完成作品集與背景審核，歡迎開始申請開班！"
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-xs"
              />
            </label>

            {/* Linked Courses Preview */}
            {editingArtisan.name && (
              <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3.5 space-y-2">
                <p className="text-xs font-medium text-[#51443d]">
                  目前已與此職人對應關聯的體驗課程：
                </p>
                {courses.filter(
                  (c) =>
                    c.artisanName === editingArtisan.name ||
                    (editingArtisan.id && c.artisanId === editingArtisan.id)
                ).length === 0 ? (
                  <p className="text-xs text-[#73594c]">
                    尚無課程指定「{editingArtisan.name}」為授課職人（可在體驗課程編輯頁指派）。
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs text-[#1b1c1c]">
                    {courses
                      .filter(
                        (c) =>
                          c.artisanName === editingArtisan.name ||
                          (editingArtisan.id && c.artisanId === editingArtisan.id)
                      )
                      .map((c) => {
                        const cost = resolveCourseSessionCost(c, undefined, editingArtisan.defaultSessionPay ?? 0);
                        return (
                          <li key={c.id} className="flex items-center justify-between gap-2">
                            <span>• {c.title}</span>
                            <span className="text-[#73594c] tabular-nums">
                              {c.duration} · 每堂 HK$ {cost.total.toLocaleString()}
                              {cost.hasSplit
                                ? `（導師 ${cost.instructorFee.toLocaleString()} + 材料 ${cost.materialCost.toLocaleString()}）`
                                : ''}
                            </span>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </div>
            )}

            <MediaPickerButton
              label="職人頭像圖片"
              value={editingArtisan.avatarUrl || ''}
              onChange={(url) => setEditingArtisan({ ...editingArtisan, avatarUrl: url })}
              category="artisan"
              mediaAssets={mediaAssets}
              onUploaded={(a) => setMediaAssets((prev) => [a, ...prev])}
            />
            <div className="flex gap-4">
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(editingArtisan.isVisible)}
                  onChange={(e) =>
                    setEditingArtisan({ ...editingArtisan, isVisible: e.target.checked })
                  }
                />
                前台顯示
              </label>
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(editingArtisan.imageVisible)}
                  onChange={(e) =>
                    setEditingArtisan({ ...editingArtisan, imageVisible: e.target.checked })
                  }
                />
                顯示照片
              </label>
            </div>
            {artisanPinError && <p className="text-xs text-[#ba1a1a]">{artisanPinError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingArtisan(null)}
                className="px-4 h-10 rounded-lg border border-[#e0d8d3] text-xs cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  setArtisanPinError('');
                  if (artisanNewPin && !/^\d{6}$/.test(artisanNewPin)) {
                    setArtisanPinError('職人 PIN 碼必須為 6 位數純數字');
                    return;
                  }
                  if (artisanNewPin && !editingArtisan.phone?.trim()) {
                    setArtisanPinError('設定 PIN 碼前請先填寫職人的手提電話號碼');
                    return;
                  }
                  const savedArtisanId = await saveArtisan({
                    id: editingArtisan.id,
                    ownerUid: editingArtisan.ownerUid || '',
                    name: editingArtisan.name || '駐店職人',
                    specialty: editingArtisan.specialty || '',
                    yearsExperience: editingArtisan.yearsExperience ?? 5,
                    phone: editingArtisan.phone || '',
                    defaultSessionPay: Number(editingArtisan.defaultSessionPay ?? 0),
                    depositRequiredAmount: Number(editingArtisan.depositRequiredAmount ?? 0),
                    depositStatus: editingArtisan.depositStatus || 'unpaid',
                    approvalStatus: editingArtisan.approvalStatus || 'approved',
                    reviewNote: editingArtisan.reviewNote || '',
                    hasPasscode: Boolean(editingArtisan.hasPasscode || artisanNewPin),
                    quote: editingArtisan.quote || '',
                    bio: editingArtisan.bio || '',
                    avatarUrl: editingArtisan.avatarUrl || '',
                    imageVisible: Boolean(editingArtisan.imageVisible),
                    isVisible: Boolean(editingArtisan.isVisible),
                    order: editingArtisan.order ?? 1,
                    fieldVisibility: editingArtisan.fieldVisibility || {},
                    createdAt: editingArtisan.createdAt,
                  });
                  if (artisanNewPin && editingArtisan.phone) {
                    await adminSetArtisanPin({
                      artisanId: savedArtisanId,
                      phone: editingArtisan.phone,
                      newPin: artisanNewPin,
                    });
                  }
                  setEditingArtisan(null);
                  setArtisanNewPin('');
                  setArtisans(await fetchArtisans());
                  await onCatalogRefresh();
                }}
                className="px-6 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium cursor-pointer"
              >
                儲存職人資料
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gallery Edit Modal */}
      {editingGallery && (
        <div className="fixed inset-0 z-50 bg-[#1b1c1c]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e0d8d3] rounded-lg max-w-xl w-full p-6 space-y-4 shadow-warm max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-serif text-[#1b1c1c]">
              {editingGallery.id ? '編輯藝廊作品' : '新增藝廊作品'}
            </h3>
            <p className="text-xs text-[#73594c] bg-[#f6f3f2] border border-[#e0d8d3] rounded-lg px-3.5 py-2">
              每個欄位皆可於右上方點擊「顯示中 / 已隱藏」獨立控制是否在前台顯示；選擇「自訂（自行輸入）」即可自由填寫。
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextFieldWithVisibility
                label="作品標題 *"
                value={editingGallery.title || ''}
                onChange={(val) => setEditingGallery({ ...editingGallery, title: val })}
                placeholder="例如：山嵐灰釉茶倉"
                visible={isFieldVisible(editingGallery.fieldVisibility, 'title')}
                onToggleVisible={(next) =>
                  setEditingGallery({
                    ...editingGallery,
                    fieldVisibility: { ...(editingGallery.fieldVisibility || {}), title: next },
                  })
                }
              />
              <OptionOrCustomField
                label="工藝類別"
                value={editingGallery.category || ''}
                onChange={(val) => setEditingGallery({ ...editingGallery, category: val })}
                options={COURSE_CATEGORY_OPTIONS}
                placeholder="輸入自訂工藝類別..."
                visible={isFieldVisible(editingGallery.fieldVisibility, 'category')}
                onToggleVisible={(next) =>
                  setEditingGallery({
                    ...editingGallery,
                    fieldVisibility: { ...(editingGallery.fieldVisibility || {}), category: next },
                  })
                }
              />
              <OptionOrCustomField
                label="創作者名稱"
                value={editingGallery.artisanName || ''}
                onChange={(val) => setEditingGallery({ ...editingGallery, artisanName: val })}
                options={Array.from(
                  new Set([...artisans.map((a) => a.name), '陳清和', '林木生', '蘇若水'].filter(Boolean))
                )}
                placeholder="輸入自訂創作者姓名..."
                visible={isFieldVisible(editingGallery.fieldVisibility, 'artisanName')}
                onToggleVisible={(next) =>
                  setEditingGallery({
                    ...editingGallery,
                    fieldVisibility: {
                      ...(editingGallery.fieldVisibility || {}),
                      artisanName: next,
                    },
                  })
                }
              />
              <OptionOrCustomField
                label="創作年份"
                value={editingGallery.year || ''}
                onChange={(val) => setEditingGallery({ ...editingGallery, year: val })}
                options={GALLERY_YEAR_OPTIONS}
                placeholder="輸入自訂年份（如：2022）..."
                visible={isFieldVisible(editingGallery.fieldVisibility, 'year')}
                onToggleVisible={(next) =>
                  setEditingGallery({
                    ...editingGallery,
                    fieldVisibility: { ...(editingGallery.fieldVisibility || {}), year: next },
                  })
                }
              />
            </div>
            <TextAreaFieldWithVisibility
              label="創作故事說明"
              rows={3}
              value={editingGallery.story || ''}
              onChange={(val) => setEditingGallery({ ...editingGallery, story: val })}
              placeholder="請輸入作品材質、靈感與燒製工藝細節..."
              visible={isFieldVisible(editingGallery.fieldVisibility, 'story')}
              onToggleVisible={(next) =>
                setEditingGallery({
                  ...editingGallery,
                  fieldVisibility: { ...(editingGallery.fieldVisibility || {}), story: next },
                })
              }
            />
            <MediaPickerButton
              label="作品攝影圖片"
              value={editingGallery.imageUrl || ''}
              onChange={(url) => setEditingGallery({ ...editingGallery, imageUrl: url })}
              category="gallery"
              mediaAssets={mediaAssets}
              onUploaded={(a) => setMediaAssets((prev) => [a, ...prev])}
            />
            <div className="flex gap-4">
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(editingGallery.isVisible)}
                  onChange={(e) =>
                    setEditingGallery({ ...editingGallery, isVisible: e.target.checked })
                  }
                />
                前台顯示
              </label>
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(editingGallery.imageVisible)}
                  onChange={(e) =>
                    setEditingGallery({ ...editingGallery, imageVisible: e.target.checked })
                  }
                />
                顯示作品圖
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingGallery(null)}
                className="px-4 h-10 rounded-lg border border-[#e0d8d3] text-xs cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  await saveGalleryWork({
                    id: editingGallery.id,
                    title: editingGallery.title || '未命名作品',
                    category: editingGallery.category || '陶藝拉坯',
                    artisanName: editingGallery.artisanName || '',
                    year: editingGallery.year || '2026',
                    story: editingGallery.story || '',
                    imageUrl: editingGallery.imageUrl || '',
                    imageVisible: Boolean(editingGallery.imageVisible),
                    isVisible: Boolean(editingGallery.isVisible),
                    order: editingGallery.order ?? 1,
                    fieldVisibility: editingGallery.fieldVisibility || {},
                    createdAt: editingGallery.createdAt,
                  });
                  setEditingGallery(null);
                  setGalleryWorks(await fetchGalleryWorks());
                  await onCatalogRefresh();
                }}
                className="px-6 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium cursor-pointer"
              >
                儲存作品
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Verify Enrollment Payment & Refund Modal */}
      {verifyingEnrollment && (
        <div className="fixed inset-0 z-50 bg-[#1b1c1c]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e0d8d3] rounded-lg max-w-md w-full p-6 space-y-4 shadow-warm max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-serif text-[#1b1c1c]">
              確認繳費狀態／辦理退款並通知會員
            </h3>
            <p className="text-xs text-[#51443d]">
              訂單編號：{verifyingEnrollment.enrollmentCode} · 學員：{verifyingEnrollment.memberName}
              <br />
              實付金額：HK$ {verifyingEnrollment.totalAmount.toLocaleString()}（港幣）
            </p>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#51443d]">管理員對帳備註（將同步顯示於會員通知）</span>
              <textarea
                rows={2}
                value={verifyNote}
                onChange={(e) => setVerifyNote(e.target.value)}
                placeholder="例如：已核對銀行入帳款項，期待課程當日見！"
                className="w-full p-3 rounded-lg border border-[#e0d8d3] text-sm"
              />
            </label>

            {/* Optional Refund Section */}
            <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3.5 space-y-2.5">
              <p className="text-xs font-medium text-[#70472d]">如需辦理退款（將記入當月會計退款明細）</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="block text-[11px] font-medium text-[#51443d]">退款金額（港幣 HK$）</span>
                  <input
                    type="number"
                    min={0}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#e0d8d3] text-xs tabular-nums"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="block text-[11px] font-medium text-[#51443d]">退款原因說明</span>
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="例如：學員改期退款"
                    className="w-full h-9 px-3 rounded-lg bg-white border border-[#e0d8d3] text-xs"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await adminVerifyEnrollmentPayment({
                    enrollment: verifyingEnrollment,
                    newStatus: 'refunded',
                    adminNote: verifyNote || refundReason || '已辦理退款',
                    adminName: activeAdmin.name,
                    refundAmount,
                    refundReason,
                  });
                  setVerifyingEnrollment(null);
                  setEnrollments(await fetchAllEnrollments());
                }}
                className="w-full h-9 rounded-lg border border-[#ba1a1a]/40 bg-[#ffdad6]/40 text-[#93000a] text-xs font-medium hover:bg-[#ffdad6]/70 cursor-pointer"
              >
                確認辦理退款（HK$ {refundAmount.toLocaleString()}）並記入會計
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  await adminVerifyEnrollmentPayment({
                    enrollment: verifyingEnrollment,
                    newStatus: 'paid',
                    adminNote: verifyNote,
                    adminName: activeAdmin.name,
                  });
                  setVerifyingEnrollment(null);
                  setEnrollments(await fetchAllEnrollments());
                }}
                className="h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
              >
                確認繳費成功（同步發送確認通知給會員）
              </button>
              <button
                type="button"
                onClick={async () => {
                  await adminVerifyEnrollmentPayment({
                    enrollment: verifyingEnrollment,
                    newStatus: 'needs_revision',
                    adminNote: verifyNote,
                    adminName: activeAdmin.name,
                  });
                  setVerifyingEnrollment(null);
                  setEnrollments(await fetchAllEnrollments());
                }}
                className="h-10 rounded-lg border border-[#e0d8d3] text-[#73594c] text-xs font-medium hover:bg-[#f6f3f2] cursor-pointer"
              >
                退回補件（同步通知會員重新核對）
              </button>
              <button
                type="button"
                onClick={async () => {
                  await adminVerifyEnrollmentPayment({
                    enrollment: verifyingEnrollment,
                    newStatus: 'cancelled',
                    adminNote: verifyNote,
                    adminName: activeAdmin.name,
                  });
                  setVerifyingEnrollment(null);
                  setEnrollments(await fetchAllEnrollments());
                }}
                className="h-10 rounded-lg border border-[#e0d8d3] text-[#ba1a1a] text-xs font-medium hover:bg-[#ffdad6]/30 cursor-pointer"
              >
                標記為已取消
              </button>
              <button
                type="button"
                onClick={() => setVerifyingEnrollment(null)}
                className="h-9 text-xs text-[#51443d] cursor-pointer"
              >
                關閉視窗
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Member Edit / Create Modal */}
      {editingMember && (
        <div className="fixed inset-0 z-50 bg-[#1b1c1c]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e0d8d3] rounded-lg max-w-md w-full p-6 space-y-4 shadow-warm max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-serif text-[#1b1c1c]">
              {editingMember.id ? '修改會員資料' : '新增學員會員'}
            </h3>
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-[#51443d]">學員姓名 *</span>
              <input
                type="text"
                value={editingMember.name}
                onChange={(e) => setEditingMember({ ...editingMember, name: e.target.value })}
                placeholder="請輸入真實姓名"
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-[#51443d]">手提電話號碼 *</span>
              <input
                type="tel"
                value={editingMember.phone}
                onChange={(e) => setEditingMember({ ...editingMember, phone: e.target.value })}
                placeholder="例如：91234567"
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-[#51443d]">聯絡 Email（選填）</span>
              <input
                type="email"
                value={editingMember.email}
                onChange={(e) => setEditingMember({ ...editingMember, email: e.target.value })}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-[#51443d]">
                {editingMember.id ? '重設 6 位數 PIN 碼（不改則留空）' : '設定 6 位數 PIN 碼 *'}
              </span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={editingMember.newPin}
                onChange={(e) =>
                  setEditingMember({
                    ...editingMember,
                    newPin: e.target.value.replace(/\D/g, '').slice(0, 6),
                  })
                }
                placeholder="請輸入 6 位數字"
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-[#51443d]">帳號狀態</span>
              <select
                value={editingMember.status}
                onChange={(e) =>
                  setEditingMember({
                    ...editingMember,
                    status: e.target.value as 'active' | 'suspended',
                  })
                }
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43]"
              >
                <option value="active">帳號正常啟用</option>
                <option value="suspended">帳號已停權</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-[#51443d]">管理員內部備註</span>
              <textarea
                rows={2}
                value={editingMember.notes}
                onChange={(e) => setEditingMember({ ...editingMember, notes: e.target.value })}
                placeholder="輸入會員備忘或偏好紀錄..."
                className="w-full p-3 rounded-lg border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="px-4 h-10 rounded-lg border border-[#e0d8d3] text-xs cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await adminUpsertMember(editingMember);
                    setEditingMember(null);
                    setMembers(await fetchAllMembers());
                  } catch (err) {
                    alert(err instanceof Error ? err.message : '儲存失敗');
                  }
                }}
                className="px-6 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium cursor-pointer"
              >
                儲存會員資料
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin User & RBAC Modal */}
      {editingAdmin && (
        <div className="fixed inset-0 z-50 bg-[#1b1c1c]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e0d8d3] rounded-lg max-w-lg w-full p-6 space-y-4 shadow-warm max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-serif text-[#1b1c1c]">
              {editingAdmin.id ? '編輯管理員與權限' : '新增不同管理員帳號'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">管理員姓名 *</span>
                <input
                  type="text"
                  value={editingAdmin.name}
                  onChange={(e) => setEditingAdmin({ ...editingAdmin, name: e.target.value })}
                  placeholder="例如：林財務"
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43]"
                />
              </label>
              <OptionOrCustomField
                label="部門職稱 *"
                value={editingAdmin.roleTitle}
                onChange={(val) => setEditingAdmin({ ...editingAdmin, roleTitle: val })}
                options={ADMIN_ROLE_OPTIONS}
                placeholder="例如：財務對帳專員"
              />
              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">登入用手機號碼 *</span>
                <input
                  type="tel"
                  value={editingAdmin.phone}
                  onChange={(e) => setEditingAdmin({ ...editingAdmin, phone: e.target.value })}
                  placeholder="例如：91234567"
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">
                  {editingAdmin.id ? '重設 6 位數 PIN（不改留空）' : '設定 6 位數 PIN 碼 *'}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={editingAdmin.newPin}
                  onChange={(e) =>
                    setEditingAdmin({
                      ...editingAdmin,
                      newPin: e.target.value.replace(/\D/g, '').slice(0, 6),
                    })
                  }
                  placeholder="請輸入 6 位數字"
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
                />
              </label>
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="block text-xs font-medium text-[#51443d]">
                  聯絡 Email（選填，員工僅需電話與 6 位數 PIN 即可登入）
                </span>
                <input
                  type="email"
                  value={editingAdmin.boundEmail}
                  onChange={(e) => setEditingAdmin({ ...editingAdmin, boundEmail: e.target.value })}
                  placeholder="admin@example.com"
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43]"
                />
              </label>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#e0d8d3]">
              <p className="text-xs font-medium text-[#51443d]">權限模組配置（勾選開放項目）</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PERMISSION_LABELS.map((p) => (
                  <label
                    key={p.key}
                    className="flex items-center gap-2 p-2.5 rounded-lg border border-[#e0d8d3] bg-[#fcf9f8] text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(editingAdmin.permissions[p.key])}
                      onChange={(e) =>
                        setEditingAdmin({
                          ...editingAdmin,
                          permissions: {
                            ...editingAdmin.permissions,
                            [p.key]: e.target.checked,
                          },
                        })
                      }
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingAdmin.isSuperAdmin}
                  onChange={(e) =>
                    setEditingAdmin({ ...editingAdmin, isSuperAdmin: e.target.checked })
                  }
                />
                設為超級管理員（擁有全部權限）
              </label>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingAdmin.isActive}
                  onChange={(e) =>
                    setEditingAdmin({ ...editingAdmin, isActive: e.target.checked })
                  }
                />
                啟用此管理員帳號
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingAdmin(null)}
                className="px-4 h-10 rounded-lg border border-[#e0d8d3] text-xs cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await saveAdminUser(editingAdmin);
                    setEditingAdmin(null);
                    setAdminUsers(await fetchAllAdminUsers());
                  } catch (err) {
                    alert(err instanceof Error ? err.message : '儲存管理員失敗');
                  }
                }}
                className="px-6 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium cursor-pointer"
              >
                儲存管理員與權限
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Self-service Own 6-digit PIN Change Modal */}
      {showOwnPinModal && activeAdmin && (
        <div className="fixed inset-0 z-50 bg-[#1b1c1c]/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleOwnPinSubmit}
            className="bg-white border border-[#e0d8d3] rounded-lg max-w-md w-full p-6 space-y-4 shadow-warm"
          >
            <div className="flex items-center justify-between border-b border-[#e0d8d3] pb-3">
              <h3 className="text-lg font-serif text-[#1b1c1c]">修改我的 6 位數 PIN 碼</h3>
              <button
                type="button"
                onClick={() => setShowOwnPinModal(false)}
                className="cursor-pointer text-[#51443d] hover:text-[#1b1c1c]"
                aria-label="關閉"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#f6f3f2] border border-[#e0d8d3] rounded-lg px-3.5 py-2.5 text-xs text-[#51443d] space-y-0.5">
              <p className="font-medium text-[#1b1c1c]">
                {activeAdmin.name}（{activeAdmin.roleTitle}）
              </p>
              <p className="tabular-nums">登入電話：{activeAdmin.phone}</p>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#51443d]">目前 6 位數 PIN 碼 *</span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={ownCurrentPin}
                onChange={(e) => setOwnCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="輸入目前使用的 6 位數字"
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tracking-[0.25em] tabular-nums focus:outline-none focus:border-[#8c5e43]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#51443d]">新 6 位數 PIN 碼 *</span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={ownNewPin}
                onChange={(e) => setOwnNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="設定新的 6 位數字"
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tracking-[0.25em] tabular-nums focus:outline-none focus:border-[#8c5e43]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#51443d]">再次確認新 6 位數 PIN 碼 *</span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={ownConfirmPin}
                onChange={(e) => setOwnConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="再次輸入新的 6 位數字"
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tracking-[0.25em] tabular-nums focus:outline-none focus:border-[#8c5e43]"
              />
            </label>

            {ownPinError && (
              <div className="p-3 rounded-lg bg-[#ffdad6]/60 border border-[#ba1a1a]/30 text-xs text-[#93000a] leading-relaxed">
                {ownPinError}
              </div>
            )}

            {ownPinSuccess && (
              <div className="p-3 rounded-lg bg-[#e8ded8]/60 border border-[#8c5e43]/40 text-xs text-[#70472d] leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{ownPinSuccess}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOwnPinModal(false)}
                className="px-4 h-10 rounded-lg border border-[#e0d8d3] text-xs cursor-pointer"
              >
                {ownPinSuccess ? '完成並關閉' : '取消'}
              </button>
              <button
                type="submit"
                disabled={ownPinSaving}
                className="px-6 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-50"
              >
                {ownPinSaving ? '更新儲存中...' : '確認修改 PIN 碼'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ArtisanGuideModal
        open={showArtisanGuideModal}
        onClose={() => setShowArtisanGuideModal(false)}
        brandName={siteContent.brandName}
      />
    </div>
  );
};
