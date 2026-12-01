import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  FileText,
  KeyRound,
  LogOut,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { exportArtisanGuideToDocx } from '../utils/artisanGuideDocx';
import {
  buildArtisanRegisterWhatsappMsg,
  buildCourseConfirmWhatsappMsg,
  buildCourseProposalWhatsappMsg,
  buildWhatsappLink,
} from '../utils/whatsappNotify';
import { ArtisanGuideModal, ArtisanGuideSection } from './ArtisanGuideSection';
import { formatFrontAuthError } from '../lib/firebase';
import {
  artisanConfirmCourseProposal,
  changeOwnArtisanPin,
  DEFAULT_STUDIO_OPEN_SCHEDULE,
  fetchArtisanDepositsByArtisan,
  fetchCoursesByArtisan,
  fetchInstructorSessionsByArtisan,
  fetchPublicMediaAssets,
  fetchStudioOpenSchedule,
  loginArtisanWithPhonePin,
  logoutArtisanSession,
  registerArtisanWithPhonePin,
  submitCourseByArtisan,
  updateOwnArtisanProfile,
} from '../services/firestoreService';
import {
  Artisan,
  ArtisanApprovalStatus,
  ArtisanDepositRecord,
  Course,
  CourseApprovalStatus,
  InstructorAttendanceStatus,
  InstructorSessionRecord,
  MediaAsset,
  StudioOpenSchedule,
  StudioTimeSlot,
} from '../types/atelier';
import {
  buildScheduleText,
  calculateTimeRangeDisplay,
  findContainingStudioSlot,
  formatDateWithWeekday,
  isTimeRangeValidForDateSlots,
  isTimeRangeWithinSlot,
  minutesToTimeString,
  timeStringToMinutes,
} from '../utils/scheduleUtils';
import { resolveCourseSessionCost } from '../utils/costUtils';
import { resolveCourseImages } from '../utils/courseImages';
import { CalendarMultiDatePicker } from './CalendarMultiDatePicker';
import { CleanNumberInput, OptionOrCustomField } from './FormControls';
import { CourseMultiMediaPicker } from './CourseMultiMediaPicker';
import { MediaImage } from './MediaImage';
import { MediaPickerButton } from './MediaPickerButton';

interface ArtisanPortalProps {
  activeArtisan: Artisan | null;
  brandName?: string;
  adminNotifyWhatsapp?: string;
  onArtisanLogin: (artisan: Artisan) => void;
  onArtisanLogout: () => void;
  onExitToStorefront: () => void;
  onCatalogRefresh: () => Promise<void>;
}

const COURSE_CATEGORY_OPTIONS = [
  '陶藝拉坯',
  '木工車枳',
  '侘寂茶道',
  '金工鍛造',
  '天然染織',
  '綜合工藝',
];
const COURSE_LEVEL_OPTIONS = ['初學入門', '基礎體驗', '進階實作', '全齡親子', '職人專修'];
const COURSE_LOCATION_OPTIONS = ['將軍澳工坊本館', '線上同步直播課程', '企業／機構外展包場'];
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

const COURSE_APPROVAL_META: Record<
  CourseApprovalStatus,
  { label: string; badgeClass: string; desc: string }
> = {
  pending_admin: {
    label: '待管理員審批',
    badgeClass: 'bg-[#f6f3f2] text-[#b0704c] border border-[#e0d8d3]',
    desc: '已提交給管理員審核，如有調整將會退回或送請您最後確認。',
  },
  pending_artisan_confirm: {
    label: '待您最後確認',
    badgeClass: 'bg-[#e8ded8] text-[#70472d] border border-[#8c5e43]',
    desc: '管理員已批核或修訂內容，請核對時間、日子、課堂成本與內容並按確認。',
  },
  artisan_confirmed: {
    label: '已確認・待管理員上架',
    badgeClass: 'bg-[#e8ded8]/70 text-[#70472d] border border-[#8c5e43]/40',
    desc: '您已完成最後確認，待管理員設定對外學費後即安排正式上架。',
  },
  approved: {
    label: '已批核正式上架',
    badgeClass: 'bg-[#8c5e43] text-white',
    desc: '課程已完成雙方確認並由管理員批核上架。',
  },
  rejected: {
    label: '未通過／已拒絕',
    badgeClass: 'bg-[#ffdad6] text-[#93000a]',
    desc: '可檢視管理員退件說明，修改後重新送交審批。',
  },
};

const ARTISAN_APPROVAL_META: Record<
  ArtisanApprovalStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: '個人簡介待管理員審核公開',
    badgeClass: 'bg-[#f6f3f2] text-[#b0704c] border border-[#e0d8d3]',
  },
  approved: {
    label: '已核准公開於前台「職人介紹」',
    badgeClass: 'bg-[#e8ded8] text-[#70472d] border border-[#8c5e43]/40',
  },
  rejected: {
    label: '簡介未通過公開審核（可修改重送）',
    badgeClass: 'bg-[#ffdad6] text-[#93000a]',
  },
};

const ATTENDANCE_LABELS: Record<InstructorAttendanceStatus, string> = {
  present: '出席授課',
  leave: '導師請假',
  substitute: '安排代課',
  cancelled: '該堂停課',
};

export const ArtisanPortal: React.FC<ArtisanPortalProps> = ({
  activeArtisan,
  brandName,
  adminNotifyWhatsapp,
  onArtisanLogin,
  onArtisanLogout,
  onExitToStorefront,
  onCatalogRefresh,
}) => {
  // Auth UI state
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [downloadingGuide, setDownloadingGuide] = useState(false);
  const [pendingWhatsappPrompt, setPendingWhatsappPrompt] = useState<{
    title: string;
    subtitle: string;
    message: string;
  } | null>(null);
  const [copiedWaPrompt, setCopiedWaPrompt] = useState(false);
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [regName, setRegName] = useState('');
  const [regSpecialty, setRegSpecialty] = useState('赤陶手拉坯・礦物釉藥');
  const [regYears, setRegYears] = useState<number>(3);
  const [regDefaultPay, setRegDefaultPay] = useState<number>(1000);
  const [regQuote, setRegQuote] = useState('');
  const [regBio, setRegBio] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Portal workspace state
  const [tab, setTab] = useState<'courses' | 'accounting' | 'profile' | 'guide'>('courses');
  const [loadingData, setLoadingData] = useState(false);
  const [myCourses, setMyCourses] = useState<Course[]>([]);
  const [mySessions, setMySessions] = useState<InstructorSessionRecord[]>([]);
  const [myDeposits, setMyDeposits] = useState<ArtisanDepositRecord[]>([]);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [studioOpenSchedule, setStudioOpenSchedule] = useState<StudioOpenSchedule>(
    DEFAULT_STUDIO_OPEN_SCHEDULE
  );

  // Course filters & modals
  const [statusFilter, setStatusFilter] = useState<'all' | CourseApprovalStatus>('all');
  const [editingCourse, setEditingCourse] = useState<Partial<Course> | null>(null);
  const [savingCourse, setSavingCourse] = useState(false);
  const [courseModalError, setCourseModalError] = useState('');

  // Final Confirmation Modal
  const [confirmingCourse, setConfirmingCourse] = useState<Course | null>(null);
  const [confirmNote, setConfirmNote] = useState('');
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);

  // Accounting filter
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  // Profile & PIN forms
  const [profileForm, setProfileForm] = useState({
    name: '',
    specialty: '',
    yearsExperience: 0,
    defaultSessionPay: 0,
    quote: '',
    bio: '',
    avatarUrl: '',
    imageVisible: true,
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinSaving, setPinSaving] = useState(false);
  const [pinMsg, setPinMsg] = useState('');
  const [pinError, setPinError] = useState('');

  const loadArtisanWorkspace = async (artisan: Artisan) => {
    setLoadingData(true);
    try {
      const [crs, sess, deps, assets, openSched] = await Promise.all([
        fetchCoursesByArtisan(artisan.id),
        fetchInstructorSessionsByArtisan(artisan.id),
        fetchArtisanDepositsByArtisan(artisan.id),
        fetchPublicMediaAssets(),
        fetchStudioOpenSchedule(),
      ]);
      setMyCourses(crs);
      setMySessions(sess);
      setMyDeposits(deps);
      setMediaAssets(assets);
      setStudioOpenSchedule(openSched);
    } catch (err) {
      console.error('Failed to load artisan workspace:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (activeArtisan) {
      setProfileForm({
        name: activeArtisan.name || '',
        specialty: activeArtisan.specialty || '',
        yearsExperience: activeArtisan.yearsExperience ?? 0,
        defaultSessionPay: activeArtisan.defaultSessionPay ?? 0,
        quote: activeArtisan.quote || '',
        bio: activeArtisan.bio || '',
        avatarUrl: activeArtisan.avatarUrl || '',
        imageVisible: activeArtisan.imageVisible ?? true,
      });
      void loadArtisanWorkspace(activeArtisan);
    } else {
      setMyCourses([]);
      setMySessions([]);
      setMyDeposits([]);
    }
  }, [activeArtisan?.id]);

  // Accounting metrics (must remain unconditional before early returns)
  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    mySessions.forEach((s) => s.monthKey && set.add(s.monthKey));
    myDeposits.forEach((d) => d.monthKey && set.add(d.monthKey));
    return Array.from(set).sort().reverse();
  }, [mySessions, myDeposits]);

  const filteredSessions = useMemo(
    () =>
      mySessions.filter((s) => (selectedMonth === 'all' ? true : s.monthKey === selectedMonth)),
    [mySessions, selectedMonth]
  );

  const filteredDeposits = useMemo(
    () =>
      myDeposits.filter((d) => (selectedMonth === 'all' ? true : d.monthKey === selectedMonth)),
    [myDeposits, selectedMonth]
  );

  const totalSessionPayPaid = filteredSessions
    .filter((s) => s.attendanceStatus !== 'cancelled' && s.payStatus === 'paid')
    .reduce((sum, s) => sum + (s.payAmount || 0), 0);

  const totalSessionPayUnpaid = filteredSessions
    .filter((s) => s.attendanceStatus !== 'cancelled' && s.payStatus === 'unpaid')
    .reduce((sum, s) => sum + (s.payAmount || 0), 0);

  // Overall deposit held balance (all confirmed transactions)
  const confirmedDepositsAll = myDeposits.filter((d) => d.status === 'confirmed');
  const totalDepositInAll = confirmedDepositsAll
    .filter((d) => d.direction === 'deposit_in')
    .reduce((sum, d) => sum + (d.amount || 0), 0);
  const totalDepositRefundAll = confirmedDepositsAll
    .filter((d) => d.direction === 'deposit_refund')
    .reduce((sum, d) => sum + (d.amount || 0), 0);
  const heldDepositBalance = totalDepositInAll - totalDepositRefundAll;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const isNewRegistration = authTab === 'register';
      const artisan = isNewRegistration
        ? await registerArtisanWithPhonePin({
            name: regName,
            phone,
            pin,
            specialty: regSpecialty,
            yearsExperience: regYears,
            defaultSessionPay: regDefaultPay,
            quote: regQuote,
            bio: regBio,
          })
        : await loginArtisanWithPhonePin(phone, pin);
      if (isNewRegistration) {
        setCopiedWaPrompt(false);
        setPendingWhatsappPrompt({
          title: '職人登記完成！立即一鍵 WhatsApp 通知管理員',
          subtitle: '點擊下方按鈕即可自動帶入您的註冊資料發送 WhatsApp 通知工坊管理員審核。',
          message: buildArtisanRegisterWhatsappMsg(brandName, artisan),
        });
      }
      onArtisanLogin(artisan);
      setPin('');
    } catch (err) {
      setAuthError(formatFrontAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutArtisanSession();
    onArtisanLogout();
  };

  const openNewCourseModal = (presetDate?: string) => {
    if (!activeArtisan) return;
    const firstActiveSlot = studioOpenSchedule.timeSlots.find((s) => s.isActive);
    const initStart = firstActiveSlot?.startTime || '14:00';
    const initEnd = firstActiveSlot?.endTime || '17:00';
    const defaultTime = calculateTimeRangeDisplay(initStart, initEnd);
    const basePay = activeArtisan.defaultSessionPay ?? 1000;
    const initDates = presetDate ? [presetDate] : [];
    setCourseModalError('');
    setEditingCourse({
      title: '',
      category: '陶藝拉坯',
      level: '初學入門',
      startTime: initStart,
      endTime: initEnd,
      duration: defaultTime.fullDisplay,
      totalSessions: 1,
      sessionDates: initDates,
      maxSeats: 6,
      instructorFee: basePay,
      materialCost: 0,
      instructorPayPerSession: basePay,
      sessionPayOverrides: {},
      scheduleText: buildScheduleText({
        sessionDates: initDates,
        totalSessions: 1,
        startTime: initStart,
        endTime: initEnd,
      }),
      location: '將軍澳工坊本館',
      summary: '',
      description: '',
      materialsIncluded: COURSE_MATERIALS_OPTIONS[0],
      imageUrl: '',
      imageUrls: [],
      imageVisible: true,
      reviewNote: '',
    });
  };

  const handleSaveCourseProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeArtisan || !editingCourse) return;
    setCourseModalError('');
    if (!editingCourse.title?.trim()) {
      setCourseModalError('請填寫課程名稱');
      return;
    }

    const sTime = editingCourse.startTime || '14:00';
    const eTime = editingCourse.endTime || '17:00';
    const timeRangeCheck = calculateTimeRangeDisplay(sTime, eTime);
    if (!timeRangeCheck.isValid) {
      setCourseModalError('請確認下課結束時間必須晚於開始上課時間。');
      return;
    }

    const openDateKeys = Object.keys(studioOpenSchedule.openDates);
    const activeSlots = studioOpenSchedule.timeSlots.filter((s) => s.isActive);
    const selectedDates = (editingCourse.sessionDates || []).filter(Boolean);

    if (studioOpenSchedule.restrictArtisanToOpenDates && openDateKeys.length > 0) {
      if (selectedDates.length === 0) {
        setCourseModalError('請於管理員已開放的月曆中選取至少 1 個上課日子。');
        return;
      }
      const unopenDates = selectedDates.filter((d) => !studioOpenSchedule.openDates[d]);
      if (unopenDates.length > 0) {
        setCourseModalError(
          `以下所選日子尚未由管理員開放申請：${unopenDates.map(formatDateWithWeekday).join('、')}，請更換為開放日子。`
        );
        return;
      }
      if (activeSlots.length > 0) {
        const incompatibleDates = selectedDates.filter((d) => {
          const entry = studioOpenSchedule.openDates[d];
          if (!entry) return true;
          const dateSlots =
            !entry.slotIds || entry.slotIds.length === 0
              ? activeSlots
              : activeSlots.filter((s) => entry.slotIds.includes(s.id));
          return !isTimeRangeValidForDateSlots(sTime, eTime, dateSlots);
        });
        if (incompatibleDates.length > 0) {
          const sampleEntry = studioOpenSchedule.openDates[incompatibleDates[0]];
          const sampleSlots =
            sampleEntry && sampleEntry.slotIds && sampleEntry.slotIds.length > 0
              ? activeSlots.filter((s) => sampleEntry.slotIds.includes(s.id))
              : activeSlots;
          const allowedText =
            sampleSlots.map((s) => `${s.label}(${s.startTime}-${s.endTime})`).join('、') ||
            '未指定時段';
          setCourseModalError(
            `${incompatibleDates.map(formatDateWithWeekday).join('、')} 開放範圍為：${allowedText}。實際上課時間（${sTime}-${eTime}）必須落於該日開放時段之內，請調整上課時間或更換日期。`
          );
          return;
        }
      }
    }

    setSavingCourse(true);
    try {
      const calc = calculateTimeRangeDisplay(sTime, eTime);
      const computedDuration = calc.isValid
        ? calc.fullDisplay
        : editingCourse.duration || '14:00-17:00 (3 小時)';
      const computedSchedule =
        editingCourse.scheduleText?.trim() ||
        buildScheduleText({
          sessionDates: editingCourse.sessionDates,
          totalSessions: editingCourse.totalSessions,
          startTime: sTime,
          endTime: eTime,
        });

      const isRevision = Boolean(editingCourse.id);
      const savedCourseDraft: Partial<Course> = {
        ...editingCourse,
        duration: computedDuration,
        scheduleText: computedSchedule,
        reviewNote:
          editingCourse.reviewNote?.trim() ||
          (isRevision
            ? '職人已更新開班內容並退回管理員審批'
            : '職人已提交新開班申請，待管理員審批'),
      };
      await submitCourseByArtisan(activeArtisan, savedCourseDraft);
      setCopiedWaPrompt(false);
      setPendingWhatsappPrompt({
        title: isRevision
          ? '課程方案已更新送審！立即一鍵 WhatsApp 通知管理員'
          : '開班申請已送出！立即一鍵 WhatsApp 通知管理員',
        subtitle: '點擊下方按鈕即會預填課程名稱、申請日子與時段，一鍵發送 WhatsApp 給管理員審批。',
        message: buildCourseProposalWhatsappMsg(
          brandName,
          activeArtisan,
          savedCourseDraft,
          isRevision
        ),
      });
      setEditingCourse(null);
      await loadArtisanWorkspace(activeArtisan);
      await onCatalogRefresh();
    } catch (err) {
      setCourseModalError(formatFrontAuthError(err));
    } finally {
      setSavingCourse(false);
    }
  };

  const handleFinalConfirmProposal = async () => {
    if (!activeArtisan || !confirmingCourse) return;
    setConfirmSubmitting(true);
    try {
      const confirmedTarget = confirmingCourse;
      await artisanConfirmCourseProposal(
        confirmedTarget.id,
        confirmNote.trim() ||
          '職人已完成最後確認（上課時間、日子、每堂課堂成本價格及課程內容無誤），交由管理員安排正式上架。'
      );
      setCopiedWaPrompt(false);
      setPendingWhatsappPrompt({
        title: '已完成最後確認！立即一鍵 WhatsApp 通知管理員上架',
        subtitle: '管理員收到通知後即可設定對外學費並安排正式公開上架。',
        message: buildCourseConfirmWhatsappMsg(brandName, activeArtisan, confirmedTarget),
      });
      setConfirmingCourse(null);
      setConfirmNote('');
      await loadArtisanWorkspace(activeArtisan);
      await onCatalogRefresh();
    } catch (err) {
      alert(formatFrontAuthError(err));
    } finally {
      setConfirmSubmitting(false);
    }
  };

  const handleExportArtisanCsv = () => {
    if (!activeArtisan) return;
    const labelMonth = selectedMonth === 'all' ? '全部月份' : selectedMonth;
    const rows: string[][] = [
      [
        '項目類別',
        '月份',
        '日期 / 時段',
        '課程名稱',
        '狀態 / 出入方向',
        '導師薪酬 (HK$)',
        '原材料成本 (HK$)',
        '總金額 (HK$)',
        '發放 / 交收方式',
        '參考 / 收據編號',
        '備註',
      ],
    ];

    filteredSessions.forEach((s) => {
      const effectiveTotal = s.attendanceStatus === 'cancelled' ? 0 : s.payAmount;
      const fee =
        s.attendanceStatus === 'cancelled'
          ? 0
          : s.instructorFee ?? effectiveTotal;
      const mat = s.attendanceStatus === 'cancelled' ? 0 : s.materialCost ?? 0;
      rows.push([
        '課堂成本／支薪',
        s.monthKey,
        `${s.sessionDate} ${s.startTime}-${s.endTime}`,
        s.courseTitle,
        `${ATTENDANCE_LABELS[s.attendanceStatus]} / ${s.payStatus === 'paid' ? '已發放' : '待發放'}`,
        String(fee),
        String(mat),
        String(effectiveTotal),
        s.payoutMethod || (s.payStatus === 'paid' ? '工坊結算' : '-'),
        s.payoutRef || '-',
        s.note || '',
      ]);
    });

    filteredDeposits.forEach((d) => {
      rows.push([
        d.direction === 'deposit_in' ? '交付按金 (+)' : '退回按金 (-)',
        d.monthKey,
        d.transactionDate,
        d.courseTitle || '職人按金帳戶',
        d.status === 'confirmed' ? '已確認' : '已取消',
        '0',
        '0',
        `${d.direction === 'deposit_refund' ? '-' : ''}${d.amount}`,
        d.method,
        d.referenceNo || '-',
        `${d.note || ''}${d.recordedBy ? `（經手：${d.recordedBy}）` : ''}`,
      ]);
    });

    const csvContent =
      '\uFEFF' +
      rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `職人支薪與按金明細_${activeArtisan.name}_${labelMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!activeArtisan) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 md:px-12 py-12 md:py-16">
        <div className="max-w-xl mx-auto bg-white border border-[#e0d8d3] rounded-lg p-8 shadow-warm space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onExitToStorefront}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#73594c] hover:text-[#70472d] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              返回前台網站
            </button>
            <span className="text-xs text-[#73594c]">免彈窗安全登入</span>
          </div>

          <div className="space-y-2 text-center">
            <h1 className="text-2xl md:text-3xl font-serif text-[#1b1c1c]">職人導師專區</h1>
            <p className="text-sm text-[#51443d]">
              統一採用「手提電話號碼＋6 位數數字 PIN 碼」登入或登記。登記後即可即時進入專區填寫開班申請、確認課堂安排及查閱支薪與按金明細。
            </p>
          </div>

          <div className="flex gap-2 p-1 bg-[#f6f3f2] rounded-lg border border-[#e0d8d3]">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setAuthError('');
              }}
              className={`flex-1 h-10 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                authTab === 'login' ? 'bg-white text-[#1b1c1c] shadow-sm' : 'text-[#51443d]'
              }`}
            >
              職人登入
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setAuthError('');
              }}
              className={`flex-1 h-10 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                authTab === 'register' ? 'bg-white text-[#1b1c1c] shadow-sm' : 'text-[#51443d]'
              }`}
            >
              新職人登記註冊
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authTab === 'register' && (
              <div className="space-y-4 bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4">
                <p className="text-xs text-[#70472d] leading-relaxed">
                  登記後可立即申請開班；您的公開職人簡介與課程內容均須經工坊管理員批核並由您最後確認後，才會於前台公開展示。
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#51443d]">職人姓名／稱呼 *</span>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="例如：陳清和"
                      className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#51443d]">工藝資歷年數</span>
                    <input
                      type="number"
                      min={0}
                      value={regYears}
                      onChange={(e) => setRegYears(Number(e.target.value))}
                      className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
                    />
                  </label>
                </div>

                <OptionOrCustomField
                  label="工藝專長領域"
                  value={regSpecialty}
                  onChange={setRegSpecialty}
                  options={ARTISAN_SPECIALTY_OPTIONS}
                  placeholder="輸入您的自訂專長領域..."
                />

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#51443d]">
                    預設每堂課堂成本價格（含導師薪酬及原材料成本，HK$）
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={regDefaultPay}
                    onChange={(e) => setRegDefaultPay(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#51443d]">職人代表引言（選填）</span>
                  <input
                    type="text"
                    value={regQuote}
                    onChange={(e) => setRegQuote(e.target.value)}
                    placeholder="例如：雙手與泥土對話，是最誠實的日常修行。"
                    className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#51443d]">個人創作背景與簡介</span>
                  <textarea
                    rows={3}
                    value={regBio}
                    onChange={(e) => setRegBio(e.target.value)}
                    placeholder="簡介您的創作歷程、擅長技法與授課風格（管理員審核通過後會顯示於「職人介紹」）..."
                    className="w-full p-3 rounded-lg bg-white border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43]"
                  />
                </label>
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#51443d]">手提電話號碼 *</span>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="例如：9123 4567"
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
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="輸入 6 位數字"
                className="w-full h-12 px-4 rounded-lg border border-[#e0d8d3] text-sm focus:outline-none focus:border-[#8c5e43] tracking-[0.25em] tabular-nums"
              />
            </label>

            {authError && (
              <div className="p-3 rounded-lg bg-[#ffdad6]/60 border border-[#ba1a1a]/30 text-xs text-[#93000a] leading-relaxed">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full h-12 rounded-lg bg-[#8c5e43] text-white text-sm font-medium hover:bg-[#73594c] transition-colors cursor-pointer disabled:opacity-50"
            >
              {authLoading
                ? '安全驗證中...'
                : authTab === 'login'
                ? '登入職人專區'
                : '完成登記並進入職人專區'}
            </button>

            {authTab === 'login' && (
              <p className="text-xs text-[#73594c] text-center leading-relaxed">
                如您已是駐店職人但尚未設定登入 PIN 碼，請聯絡工坊管理員於後台為您的手機號碼設定初始 6 位數 PIN 碼。
              </p>
            )}
          </form>

          <div className="pt-4 border-t border-[#e0d8d3] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#fcf9f8] rounded-lg p-3.5">
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-[#1b1c1c]">第一次使用導師系統？</p>
              <p className="text-[11px] text-[#73594c]">
                可先瀏覽從「職人登記」到「申請課堂」的完整圖文步驟或下載 Word 教學檔。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowGuideModal(true)}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[#e0d8d3] bg-white text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                查看圖文教學
              </button>
              <button
                type="button"
                disabled={downloadingGuide}
                onClick={async () => {
                  setDownloadingGuide(true);
                  try {
                    await exportArtisanGuideToDocx({ brandName });
                  } finally {
                    setDownloadingGuide(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                {downloadingGuide ? '產生中...' : '下載 Word (.docx)'}
              </button>
            </div>
          </div>
        </div>

        <ArtisanGuideModal
          open={showGuideModal}
          onClose={() => setShowGuideModal(false)}
          brandName={brandName}
        />
      </div>
    );
  }

  const artisanApproval = activeArtisan.approvalStatus || 'approved';
  const artisanMeta = ARTISAN_APPROVAL_META[artisanApproval];

  const getCourseApproval = (c: Course): CourseApprovalStatus =>
    (c.approvalStatus as CourseApprovalStatus) || (c.isVisible ? 'approved' : 'pending_admin');

  const countByStatus = {
    all: myCourses.length,
    pending_artisan_confirm: myCourses.filter(
      (c) => getCourseApproval(c) === 'pending_artisan_confirm'
    ).length,
    pending_admin: myCourses.filter((c) => getCourseApproval(c) === 'pending_admin').length,
    artisan_confirmed: myCourses.filter((c) => getCourseApproval(c) === 'artisan_confirmed').length,
    approved: myCourses.filter((c) => getCourseApproval(c) === 'approved').length,
    rejected: myCourses.filter((c) => getCourseApproval(c) === 'rejected').length,
  };

  const filteredCourses =
    statusFilter === 'all'
      ? myCourses
      : myCourses.filter((c) => getCourseApproval(c) === statusFilter);

  return (
    <div className="max-w-[1280px] mx-auto px-5 md:px-12 py-10 md:py-14 space-y-8">
      {/* Top Artisan Header */}
      <div className="bg-white border border-[#e0d8d3] rounded-lg p-6 md:p-8 shadow-warm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {activeArtisan.avatarUrl && (
              <div className="w-16 h-16 rounded-lg overflow-hidden border border-[#e0d8d3] bg-[#fcf9f8] shrink-0">
                <MediaImage
                  src={activeArtisan.avatarUrl}
                  alt={activeArtisan.name}
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#73594c]">職人工作台</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${artisanMeta.badgeClass}`}
                >
                  {artisanMeta.label}
                </span>
              </div>
              <h1 className="text-2xl md:text-3xl font-serif text-[#1b1c1c]">
                {activeArtisan.name}
              </h1>
              <p className="text-xs text-[#51443d] tabular-nums">
                電話：{activeArtisan.phone || '—'} · 專長：{activeArtisan.specialty || '未填寫'} ·
                參考基準課堂成本：HK$ {(activeArtisan.defaultSessionPay ?? 0).toLocaleString()} / 堂（各課程可獨立設定不同薪酬）
              </p>
              {activeArtisan.reviewNote && artisanApproval !== 'approved' && (
                <p className="text-xs text-[#70472d] bg-[#f6f3f2] px-3 py-1.5 rounded border border-[#e0d8d3] inline-block">
                  管理員審核備註：{activeArtisan.reviewNote}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {artisanApproval === 'pending' && !pendingWhatsappPrompt && (() => {
              const waHref = buildWhatsappLink(
                adminNotifyWhatsapp,
                buildArtisanRegisterWhatsappMsg(brandName, activeArtisan)
              );
              return waHref ? (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#8c5e43]/40 bg-[#f6f3f2] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/60 whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#8c5e43]" />
                  WhatsApp 通知審核資格
                </a>
              ) : null;
            })()}
            <button
              type="button"
              onClick={() => openNewCourseModal()}
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              新增開班申請
            </button>
            <button
              type="button"
              onClick={() => void loadArtisanWorkspace(activeArtisan)}
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#e0d8d3] text-xs font-medium text-[#73594c] hover:bg-[#e8ded8]/50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              同步最新進度
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg border border-[#e0d8d3] text-xs font-medium text-[#51443d] hover:bg-[#f6f3f2] cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              登出
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#e0d8d3]">
          <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3.5">
            <p className="text-[11px] text-[#73594c]">待您最後確認方案</p>
            <p className="text-xl font-serif text-[#70472d] tabular-nums mt-0.5">
              {countByStatus.pending_artisan_confirm} 門
            </p>
          </div>
          <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3.5">
            <p className="text-[11px] text-[#73594c]">待管理員審批 / 上架</p>
            <p className="text-xl font-serif text-[#1b1c1c] tabular-nums mt-0.5">
              {countByStatus.pending_admin + countByStatus.artisan_confirmed} 門
            </p>
          </div>
          <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3.5">
            <p className="text-[11px] text-[#73594c]">已核准正式開班</p>
            <p className="text-xl font-serif text-[#70472d] tabular-nums mt-0.5">
              {countByStatus.approved} 門
            </p>
          </div>
          <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3.5">
            <p className="text-[11px] text-[#73594c]">目前工坊在押按金結餘</p>
            <p className="text-xl font-serif text-[#70472d] tabular-nums mt-0.5">
              HK$ {heldDepositBalance.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* One-Click WhatsApp Notification Banner after Registration / Course Submission / Final Confirmation */}
      {pendingWhatsappPrompt && (() => {
        const waHref = buildWhatsappLink(adminNotifyWhatsapp, pendingWhatsappPrompt.message);
        return (
          <div className="bg-white border border-[#8c5e43]/40 rounded-lg p-5 shadow-warm space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#f6f3f2] text-[#8c5e43] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm md:text-base font-medium text-[#1b1c1c]">
                    {pendingWhatsappPrompt.title}
                  </h2>
                  <p className="text-xs text-[#51443d]">
                    {pendingWhatsappPrompt.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingWhatsappPrompt(null)}
                className="p-1 rounded hover:bg-[#f6f3f2] text-[#73594c] cursor-pointer shrink-0"
                aria-label="關閉通知提示"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {waHref ? (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  一鍵 WhatsApp 通知管理員
                </a>
              ) : (
                <span className="text-xs text-[#70472d] bg-[#fcf9f8] border border-[#e0d8d3] px-3 py-2 rounded-lg">
                  管理員尚未於後台設定通知專用 WhatsApp 號碼，請先複製下方通知內容發送給工坊管理員。
                </span>
              )}

              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(pendingWhatsappPrompt.message);
                    setCopiedWaPrompt(true);
                  } catch {
                    setCopiedWaPrompt(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg border border-[#e0d8d3] bg-[#fcf9f8] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedWaPrompt ? '已複製通知內容' : '複製通知內容'}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Prominent Alert for Pending Artisan Final Confirmations */}
      {countByStatus.pending_artisan_confirm > 0 && (
        <div className="bg-[#e8ded8]/60 border border-[#8c5e43] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#70472d] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-[#1b1c1c]">
                您有 {countByStatus.pending_artisan_confirm} 個課程方案正等待您作最後確認！
              </p>
              <p className="text-xs text-[#51443d]">
                請核對管理員已批核／調整之上課時間、上課日子、每堂課堂成本價格及課程內容，確認無誤後將交回管理員安排正式上架。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setTab('courses');
              setStatusFilter('pending_artisan_confirm');
            }}
            className="px-4 h-9 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer whitespace-nowrap shrink-0"
          >
            立即檢視確認
          </button>
        </div>
      )}

      {/* Main Portal Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('courses')}
          className={`inline-flex items-center gap-2 px-5 h-10 rounded-full text-xs font-medium transition-colors cursor-pointer ${
            tab === 'courses'
              ? 'bg-[#8c5e43] text-white'
              : 'bg-white border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/50'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          開班申請與課程審核 ({myCourses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('accounting')}
          className={`inline-flex items-center gap-2 px-5 h-10 rounded-full text-xs font-medium transition-colors cursor-pointer ${
            tab === 'accounting'
              ? 'bg-[#8c5e43] text-white'
              : 'bg-white border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/50'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          會計・支薪・按金出入記錄
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`inline-flex items-center gap-2 px-5 h-10 rounded-full text-xs font-medium transition-colors cursor-pointer ${
            tab === 'profile'
              ? 'bg-[#8c5e43] text-white'
              : 'bg-white border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/50'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          個人簡介與 PIN 碼設定
        </button>
        <button
          type="button"
          onClick={() => setTab('guide')}
          className={`inline-flex items-center gap-2 px-5 h-10 rounded-full text-xs font-medium transition-colors cursor-pointer ${
            tab === 'guide'
              ? 'bg-[#8c5e43] text-white'
              : 'bg-white border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/50'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          操作教學手冊 (Word)
        </button>
      </div>

      {loadingData ? (
        <div className="bg-white border border-[#e0d8d3] rounded-lg p-12 text-center text-sm text-[#51443d]">
          正在從雲端資料庫同步您的課程、課酬與按金記錄...
        </div>
      ) : tab === 'courses' ? (
        <div className="space-y-5">
          {/* Studio Open Schedule Preview Card for Artisans */}
          {(() => {
            const todayStr = new Date().toISOString().slice(0, 10);
            const activeSlots = studioOpenSchedule.timeSlots.filter((s) => s.isActive);
            const upcomingOpenDates = Object.keys(studioOpenSchedule.openDates)
              .filter((d) => d >= todayStr)
              .sort();
            return (
              <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 shadow-warm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#8c5e43]" />
                      <h2 className="text-base font-serif text-[#1b1c1c]">
                        工坊開放申請日子與開課時段一覽
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#e8ded8] text-[#70472d] tabular-nums">
                        近期開放 {upcomingOpenDates.length} 天
                      </span>
                    </div>
                    <p className="text-xs text-[#51443d]">
                      {upcomingOpenDates.length > 0
                        ? '點擊下方任一開放日子即可直接帶入開班申請表單，或查看工坊目前開放時段。'
                        : '管理員尚未設定指定開放日期，您仍可先填寫課程開班申請送交管理員排期審批。'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewCourseModal(upcomingOpenDates[0])}
                    className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    依開放時段申請開班
                  </button>
                </div>

                {activeSlots.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#73594c] font-medium">工坊開放時段（可於時段內自訂實際授課時數）：</span>
                    {activeSlots.map((slot) => (
                      <span
                        key={slot.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-[#70472d] tabular-nums"
                      >
                        <Clock className="w-3 h-3 text-[#8c5e43]" />
                        <strong>{slot.label}</strong>
                        <span>
                          {slot.startTime}-{slot.endTime}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                {upcomingOpenDates.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs text-[#73594c] font-medium mr-1">近期開放日：</span>
                    {upcomingOpenDates.slice(0, 10).map((iso) => (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => openNewCourseModal(iso)}
                        className="px-2.5 h-7 rounded-lg bg-[#fcf9f8] border border-[#8c5e43]/40 text-[11px] font-medium text-[#70472d] hover:bg-[#e8ded8] cursor-pointer tabular-nums"
                      >
                        {formatDateWithWeekday(iso)}
                      </button>
                    ))}
                    {upcomingOpenDates.length > 10 && (
                      <span className="text-[11px] text-[#73594c] px-2 tabular-nums">
                        ...另有 {upcomingOpenDates.length - 10} 天（可於申請月曆中查閱）
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Course Approval Filter Chips */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { k: 'all', l: `全部課程 (${countByStatus.all})` },
                {
                  k: 'pending_artisan_confirm',
                  l: `待我最後確認 (${countByStatus.pending_artisan_confirm})`,
                },
                { k: 'pending_admin', l: `待管理員審批 (${countByStatus.pending_admin})` },
                {
                  k: 'artisan_confirmed',
                  l: `我已確認待上架 (${countByStatus.artisan_confirmed})`,
                },
                { k: 'approved', l: `已批核上架 (${countByStatus.approved})` },
                { k: 'rejected', l: `已拒絕 (${countByStatus.rejected})` },
              ] as Array<{ k: 'all' | CourseApprovalStatus; l: string }>
            ).map((chip) => (
              <button
                key={chip.k}
                type="button"
                onClick={() => setStatusFilter(chip.k)}
                className={`px-4 h-9 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === chip.k
                    ? 'bg-[#8c5e43] text-white'
                    : 'bg-white border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/50'
                }`}
              >
                {chip.l}
              </button>
            ))}
          </div>

          {filteredCourses.length === 0 ? (
            <div className="bg-white border border-[#e0d8d3] rounded-lg p-12 text-center space-y-4">
              <p className="text-sm text-[#51443d]">
                目前此篩選狀態下尚無課程紀錄。點擊上方「新增開班申請」即可提交新的體驗課程方案。
              </p>
              <button
                type="button"
                onClick={() => openNewCourseModal()}
                className="inline-flex items-center gap-1.5 px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                提交開班申請
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredCourses.map((course) => {
                const approval = getCourseApproval(course);
                const meta = COURSE_APPROVAL_META[approval];
                const sortedDates = [...(course.sessionDates || [])].filter(Boolean).sort();
                return (
                  <div
                    key={course.id}
                    className={`bg-white rounded-lg p-6 shadow-warm space-y-4 border ${
                      approval === 'pending_artisan_confirm'
                        ? 'border-[#8c5e43] ring-1 ring-[#8c5e43]/25'
                        : 'border-[#e0d8d3]'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-[#e0d8d3] pb-4">
                      <div className="flex gap-4 min-w-0">
                        {course.imageUrl && (
                          <div className="w-24 h-20 rounded-lg overflow-hidden border border-[#e0d8d3] bg-[#fcf9f8] shrink-0">
                            <MediaImage
                              src={course.imageUrl}
                              alt={course.title}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        )}
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-3 py-0.5 rounded-full text-[11px] font-medium ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                            <span className="text-xs text-[#73594c]">
                              {course.category} · {course.level}
                            </span>
                            <span className="text-xs text-[#51443d]">
                              · {course.isVisible ? '前台架上公開中' : '尚未上架'}
                            </span>
                            {resolveCourseImages(course).length > 1 && (
                              <span className="text-xs text-[#73594c] tabular-nums">
                                · {resolveCourseImages(course).length} 張相片
                              </span>
                            )}
                          </div>
                          <h3 className="text-xl font-serif text-[#1b1c1c]">{course.title}</h3>
                          <p className="text-xs text-[#73594c]">{meta.desc}</p>
                        </div>
                      </div>

                      <div className="text-left md:text-right shrink-0 space-y-1">
                        {(() => {
                          const cost = resolveCourseSessionCost(course);
                          const overrideCount = Object.keys(course.sessionPayOverrides || {}).length;
                          return (
                            <>
                              <p className="text-[11px] text-[#73594c]">
                                每堂課堂成本價格（含導師薪酬及原材料）
                              </p>
                              <p className="text-xl font-serif text-[#70472d] tabular-nums">
                                HK$ {cost.total.toLocaleString()} / 堂
                              </p>
                              {cost.hasSplit && (
                                <p className="text-[11px] text-[#51443d] tabular-nums">
                                  導師薪酬 HK$ {cost.instructorFee.toLocaleString()} + 原材料 HK${' '}
                                  {cost.materialCost.toLocaleString()}
                                </p>
                              )}
                              {overrideCount > 0 && (
                                <p className="text-[11px] text-[#70472d] tabular-nums">
                                  另有 {overrideCount} 堂依日期獨立定價
                                </p>
                              )}
                              <p className="text-[11px] text-[#73594c]">
                                對外上課學費由工坊管理員統一制定
                              </p>
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#51443d]">
                      <div className="space-y-1">
                        <p className="text-[#73594c] flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#8c5e43]" />
                          上課時段與堂數
                        </p>
                        <p className="text-[#1b1c1c] tabular-nums">
                          {course.duration} · 共 {course.totalSessions || sortedDates.length || 1} 堂
                        </p>
                        <p className="tabular-nums">招生名額上限：{course.maxSeats} 人</p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-[#73594c] flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#8c5e43]" />
                          開課日子與地點
                        </p>
                        <p className="text-[#1b1c1c] tabular-nums">
                          {sortedDates.length > 0
                            ? sortedDates.map(formatDateWithWeekday).join('、')
                            : course.scheduleText || '未指定日期'}
                        </p>
                        <p className="flex items-center gap-1 text-[#73594c]">
                          <MapPin className="w-3 h-3" />
                          {course.location}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <p className="text-[#73594c]">最新審批／確認備註</p>
                        <p className="text-[#1b1c1c] whitespace-pre-line">
                          {course.reviewNote || '暫無備註'}
                        </p>
                        {course.artisanConfirmedAt && (
                          <p className="text-[11px] text-[#70472d] tabular-nums">
                            最後確認時間：{course.artisanConfirmedAt.replace('T', ' ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#e0d8d3] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#73594c]">
                        最後編輯方：{course.lastEditedByRole === 'admin' ? '工坊管理員' : '職人本人'}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {(approval === 'pending_admin' || approval === 'artisan_confirmed') && (() => {
                          const cardMsg =
                            approval === 'artisan_confirmed'
                              ? buildCourseConfirmWhatsappMsg(brandName, activeArtisan, course)
                              : buildCourseProposalWhatsappMsg(
                                  brandName,
                                  activeArtisan,
                                  course,
                                  false
                                );
                          const cardWaHref = buildWhatsappLink(adminNotifyWhatsapp, cardMsg);
                          return cardWaHref ? (
                            <a
                              href={cardWaHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg border border-[#8c5e43]/40 bg-[#f6f3f2] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/60 whitespace-nowrap shrink-0"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-[#8c5e43]" />
                              WhatsApp 通知管理員
                            </a>
                          ) : null;
                        })()}

                        {approval === 'pending_artisan_confirm' && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmingCourse(course);
                              setConfirmNote('');
                            }}
                            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            最後確認並交回管理員安排上架
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setCourseModalError('');
                            setEditingCourse({ ...course, reviewNote: '' });
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg border border-[#e0d8d3] text-xs font-medium text-[#73594c] hover:bg-[#e8ded8]/50 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {approval === 'pending_artisan_confirm'
                            ? '提出修改並退回審批'
                            : '編輯並重新送交審批'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === 'accounting' ? (
        <div className="space-y-6">
          {/* Accounting Filter & Export */}
          <div className="bg-white border border-[#e0d8d3] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs text-[#51443d]">
              <span className="font-medium">查詢月份：</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="h-9 px-3 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs text-[#1b1c1c] tabular-nums"
              >
                <option value="all">全部月份記錄</option>
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {m} 月份
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleExportArtisanCsv}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg border border-[#e0d8d3] bg-[#fcf9f8] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              匯出個人支薪與按金明細 (CSV)
            </button>
          </div>

          {/* 5 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 shadow-warm space-y-1">
              <p className="text-xs text-[#73594c]">已發放課堂成本／支薪</p>
              <p className="text-2xl font-serif text-[#70472d] tabular-nums">
                HK$ {totalSessionPayPaid.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#51443d]">
                含導師薪酬及原材料成本
              </p>
            </div>
            <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 shadow-warm space-y-1">
              <p className="text-xs text-[#73594c]">待工坊發放金額</p>
              <p className="text-2xl font-serif text-[#b0704c] tabular-nums">
                HK$ {totalSessionPayUnpaid.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#51443d]">依出席堂次計算</p>
            </div>
            <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 shadow-warm space-y-1">
              <p className="text-xs text-[#73594c]">累計交付按金</p>
              <p className="text-2xl font-serif text-[#1b1c1c] tabular-nums">
                HK$ {totalDepositInAll.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#51443d]">已確認收妥筆數</p>
            </div>
            <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 shadow-warm space-y-1">
              <p className="text-xs text-[#73594c]">累計已退回按金</p>
              <p className="text-2xl font-serif text-[#51443d] tabular-nums">
                HK$ {totalDepositRefundAll.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#51443d]">公司退還紀錄</p>
            </div>
            <div className="bg-[#f6f3f2] border border-[#8c5e43]/40 rounded-lg p-5 shadow-warm space-y-1">
              <p className="text-xs text-[#73594c]">目前在押按金結餘</p>
              <p className="text-2xl font-serif text-[#70472d] tabular-nums">
                HK$ {heldDepositBalance.toLocaleString()}
              </p>
              <p className="text-[11px] text-[#51443d]">交付減去已退回淨額</p>
            </div>
          </div>

          {/* Payout / Class Cost Ledger */}
          <div className="bg-white border border-[#e0d8d3] rounded-lg overflow-hidden shadow-warm">
            <div className="px-6 py-4 border-b border-[#e0d8d3] flex items-center justify-between">
              <h2 className="text-base font-serif text-[#1b1c1c]">
                課堂成本與公司支薪明細（共 {filteredSessions.length} 筆）
              </h2>
              <span className="text-xs text-[#73594c]">與公司後台會計結算即時雙向同步</span>
            </div>
            {filteredSessions.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#51443d]">
                目前篩選月份尚無已登錄的課堂支薪記錄。
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f6f3f2] text-xs text-[#51443d] border-b border-[#e0d8d3]">
                    <tr>
                      <th className="px-5 py-3 font-medium">上課日期與時段</th>
                      <th className="px-4 py-3 font-medium">課程名稱</th>
                      <th className="px-4 py-3 font-medium">出勤狀態</th>
                      <th className="px-4 py-3 font-medium tabular-nums">課堂成本／支薪 (HK$)</th>
                      <th className="px-4 py-3 font-medium">發放狀態與日期</th>
                      <th className="px-5 py-3 font-medium">轉帳方式／參考編號</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0d8d3]">
                    {filteredSessions.map((rec) => (
                      <tr key={rec.id} className="hover:bg-[#fcf9f8]">
                        <td className="px-5 py-3.5 tabular-nums">
                          <p className="font-medium text-[#1b1c1c]">
                            {formatDateWithWeekday(rec.sessionDate)}
                          </p>
                          <p className="text-xs text-[#73594c]">
                            {rec.durationText || `${rec.startTime}-${rec.endTime}`}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#1b1c1c]">{rec.courseTitle}</p>
                          {rec.note && (
                            <p className="text-[11px] text-[#73594c]">{rec.note}</p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <span className="text-[#51443d]">
                            {ATTENDANCE_LABELS[rec.attendanceStatus]}
                          </span>
                          {rec.substituteName && (
                            <p className="text-[#b0704c]">代課：{rec.substituteName}</p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          <p className="font-serif text-[#70472d]">
                            HK${' '}
                            {(rec.attendanceStatus === 'cancelled'
                              ? 0
                              : rec.payAmount
                            ).toLocaleString()}
                          </p>
                          {(rec.instructorFee !== undefined || rec.materialCost !== undefined) &&
                            rec.attendanceStatus !== 'cancelled' && (
                              <p className="text-[11px] text-[#73594c]">
                                導師 HK$ {(rec.instructorFee ?? rec.payAmount).toLocaleString()} + 材料 HK${' '}
                                {(rec.materialCost ?? 0).toLocaleString()}
                              </p>
                            )}
                        </td>
                        <td className="px-4 py-3.5 text-xs tabular-nums">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                              rec.payStatus === 'paid'
                                ? 'bg-[#e8ded8] text-[#70472d]'
                                : 'bg-[#f6f3f2] text-[#b0704c] border border-[#e0d8d3]'
                            }`}
                          >
                            {rec.payStatus === 'paid' ? '已發放' : '待發放'}
                          </span>
                          {rec.paidAt && (
                            <p className="text-[11px] text-[#73594c] mt-1">{rec.paidAt}</p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#51443d] tabular-nums">
                          <p>{rec.payoutMethod || '—'}</p>
                          {rec.payoutRef && (
                            <p className="text-[11px] text-[#73594c]">單號：{rec.payoutRef}</p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Deposit In / Refund Ledger */}
          <div className="bg-white border border-[#e0d8d3] rounded-lg overflow-hidden shadow-warm">
            <div className="px-6 py-4 border-b border-[#e0d8d3] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#8c5e43]" />
                <h2 className="text-base font-serif text-[#1b1c1c]">
                  導師按金交付與退回出入記錄（共 {filteredDeposits.length} 筆）
                </h2>
              </div>
              <span className="text-xs text-[#73594c]">
                交付及退回按金均由公司後台入帳並即時同步顯示
              </span>
            </div>
            {filteredDeposits.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#51443d]">
                目前篩選期間尚無按金交付或退回記錄。
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f6f3f2] text-xs text-[#51443d] border-b border-[#e0d8d3]">
                    <tr>
                      <th className="px-5 py-3 font-medium">交易日期</th>
                      <th className="px-4 py-3 font-medium">出入類別</th>
                      <th className="px-4 py-3 font-medium">關聯課程／說明</th>
                      <th className="px-4 py-3 font-medium tabular-nums">金額 (HK$)</th>
                      <th className="px-4 py-3 font-medium">方式與單號</th>
                      <th className="px-5 py-3 font-medium">經手與狀態</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0d8d3]">
                    {filteredDeposits.map((dep) => (
                      <tr key={dep.id} className="hover:bg-[#fcf9f8]">
                        <td className="px-5 py-3.5 text-xs tabular-nums text-[#1b1c1c]">
                          {formatDateWithWeekday(dep.transactionDate)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                              dep.direction === 'deposit_in'
                                ? 'bg-[#e8ded8] text-[#70472d]'
                                : 'bg-[#f6f3f2] text-[#b0704c] border border-[#e0d8d3]'
                            }`}
                          >
                            {dep.direction === 'deposit_in' ? '導師交付按金' : '公司退回按金'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-medium text-[#1b1c1c]">
                            {dep.courseTitle || '職人常設合作按金'}
                          </p>
                          {dep.note && <p className="text-[#73594c]">{dep.note}</p>}
                        </td>
                        <td
                          className={`px-4 py-3.5 font-serif tabular-nums ${
                            dep.direction === 'deposit_in' ? 'text-[#70472d]' : 'text-[#ba1a1a]'
                          }`}
                        >
                          {dep.direction === 'deposit_in' ? '+' : '-'} HK${' '}
                          {dep.amount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#51443d] tabular-nums">
                          <p>{dep.method}</p>
                          {dep.referenceNo && (
                            <p className="text-[11px] text-[#73594c]">單號：{dep.referenceNo}</p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[#51443d]">
                          <p>{dep.status === 'confirmed' ? '已確認入帳' : '已取消／作廢'}</p>
                          {dep.recordedBy && (
                            <p className="text-[11px] text-[#73594c]">經手：{dep.recordedBy}</p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : tab === 'guide' ? (
        <ArtisanGuideSection brandName={brandName} />
      ) : (
        /* Profile & PIN Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setProfileSaving(true);
              setProfileMsg('');
              try {
                const updated = await updateOwnArtisanProfile(activeArtisan, profileForm);
                onArtisanLogin(updated);
                setProfileMsg('個人簡介已儲存，現正等待管理員批核後公開於前台「職人介紹」頁。');
                await onCatalogRefresh();
              } catch (err) {
                setProfileMsg(formatFrontAuthError(err));
              } finally {
                setProfileSaving(false);
              }
            }}
            className="lg:col-span-7 bg-white border border-[#e0d8d3] rounded-lg p-7 shadow-warm space-y-4"
          >
            <h2 className="text-xl font-serif text-[#1b1c1c]">編輯個人職人簡介</h2>
            <p className="text-xs text-[#73594c] bg-[#f6f3f2] border border-[#e0d8d3] rounded-lg p-3">
              注意：為確保品牌展示一致，每次更新個人簡介後將會先轉為「待管理員審核」，由管理員批核後即時顯示於前台。
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#51443d]">職人姓名 *</span>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#51443d]">工藝資歷年數</span>
                <input
                  type="number"
                  min={0}
                  value={profileForm.yearsExperience}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, yearsExperience: Number(e.target.value) })
                  }
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tabular-nums"
                />
              </label>
            </div>

            <OptionOrCustomField
              label="專長領域"
              value={profileForm.specialty}
              onChange={(val) => setProfileForm({ ...profileForm, specialty: val })}
              options={ARTISAN_SPECIALTY_OPTIONS}
              placeholder="輸入自訂專長領域..."
            />

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#51443d]">
                參考基準課堂成本價格（各課程與不同堂次可再獨立設定不同薪酬，HK$）
              </span>
              <CleanNumberInput
                min={0}
                value={profileForm.defaultSessionPay}
                onChange={(val) => setProfileForm({ ...profileForm, defaultSessionPay: val })}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#51443d]">職人代表引言</span>
              <textarea
                rows={2}
                value={profileForm.quote}
                onChange={(e) => setProfileForm({ ...profileForm, quote: e.target.value })}
                className="w-full p-3 rounded-lg border border-[#e0d8d3] text-sm"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#51443d]">詳細創作背景與教學簡介</span>
              <textarea
                rows={4}
                value={profileForm.bio}
                onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                className="w-full p-3 rounded-lg border border-[#e0d8d3] text-sm"
              />
            </label>

            <MediaPickerButton
              label="職人頭像照片"
              value={profileForm.avatarUrl}
              onChange={(url) => setProfileForm({ ...profileForm, avatarUrl: url })}
              category="artisan"
              mediaAssets={mediaAssets}
              onUploaded={(asset) => setMediaAssets((prev) => [asset, ...prev])}
            />

            {profileMsg && <p className="text-xs text-[#70472d]">{profileMsg}</p>}

            <button
              type="submit"
              disabled={profileSaving}
              className="px-6 h-11 rounded-lg bg-[#8c5e43] text-white text-sm font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-50"
            >
              {profileSaving ? '儲存送審中...' : '儲存個人簡介並送交管理員審核'}
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPinError('');
              setPinMsg('');
              if (newPin !== confirmNewPin) {
                setPinError('兩次輸入的新 PIN 碼不一致');
                return;
              }
              setPinSaving(true);
              try {
                await changeOwnArtisanPin({
                  artisanId: activeArtisan.id,
                  phone: activeArtisan.phone || '',
                  currentPin,
                  newPin,
                });
                setCurrentPin('');
                setNewPin('');
                setConfirmNewPin('');
                setPinMsg('您的 6 位數登入 PIN 碼已更新成功，下次登入請使用新 PIN 碼。');
              } catch (err) {
                setPinError(formatFrontAuthError(err));
              } finally {
                setPinSaving(false);
              }
            }}
            className="lg:col-span-5 bg-white border border-[#e0d8d3] rounded-lg p-7 shadow-warm space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#8c5e43]" />
              <h2 className="text-xl font-serif text-[#1b1c1c]">更換 6 位數登入 PIN 碼</h2>
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#51443d]">手提電話號碼（登入帳號）</span>
              <input
                type="text"
                disabled
                value={activeArtisan.phone || ''}
                className="w-full h-11 px-3.5 rounded-lg bg-[#f6f3f2] border border-[#e0d8d3] text-sm text-[#51443d] tabular-nums"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#51443d]">目前的 6 位數 PIN 碼 *</span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tracking-[0.25em] tabular-nums"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#51443d]">新設 6 位數 PIN 碼 *</span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tracking-[0.25em] tabular-nums"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#51443d]">確認新 6 位數 PIN 碼 *</span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={confirmNewPin}
                onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tracking-[0.25em] tabular-nums"
              />
            </label>
            {pinError && <p className="text-xs text-[#ba1a1a]">{pinError}</p>}
            {pinMsg && <p className="text-xs text-[#70472d]">{pinMsg}</p>}
            <button
              type="submit"
              disabled={pinSaving}
              className="w-full h-11 rounded-lg bg-[#8c5e43] text-white text-sm font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-50"
            >
              {pinSaving ? '更新中...' : '確認修改 PIN 碼'}
            </button>
          </form>
        </div>
      )}

      {/* Create / Revise Course Proposal Modal */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 bg-[#1b1c1c]/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCourseProposal}
            className="bg-white border border-[#e0d8d3] rounded-lg max-w-2xl w-full max-h-[90vh] flex flex-col shadow-warm"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#e0d8d3]">
              <h3 className="text-lg font-serif text-[#1b1c1c]">
                {editingCourse.id ? '修改課程方案並送交管理員審批' : '填寫新開班課程申請'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="cursor-pointer"
              >
                <X className="w-5 h-5 text-[#51443d]" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="bg-[#f6f3f2] border border-[#e0d8d3] rounded-lg p-3.5 text-xs text-[#51443d] leading-relaxed">
                <strong>流程說明：</strong>
                送出後狀態將轉為「待管理員審批」；對外實際上課學費由工坊管理員制定，您無需填寫對外學費，僅需填妥每堂課堂成本價格（含導師薪酬及原材料成本）、時間日子與課程內容。
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="block text-xs font-medium text-[#51443d]">課程名稱 *</span>
                  <input
                    type="text"
                    required
                    value={editingCourse.title || ''}
                    onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                    placeholder="例如：赤陶手拉坯：日常溫潤飯碗與小鉢"
                    className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm"
                  />
                </label>

                <OptionOrCustomField
                  label="工藝分類 *"
                  value={editingCourse.category || '陶藝拉坯'}
                  onChange={(val) => setEditingCourse({ ...editingCourse, category: val })}
                  options={COURSE_CATEGORY_OPTIONS}
                  placeholder="輸入自訂工藝分類..."
                />

                <OptionOrCustomField
                  label="適合難度程度"
                  value={editingCourse.level || '初學入門'}
                  onChange={(val) => setEditingCourse({ ...editingCourse, level: val })}
                  options={COURSE_LEVEL_OPTIONS}
                  placeholder="輸入自訂難度..."
                />

                <label className="block space-y-1.5">
                  <span className="block text-xs font-medium text-[#51443d]">
                    最大招生名額（人） *
                  </span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editingCourse.maxSeats ?? 6}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, maxSeats: Number(e.target.value) })
                    }
                    className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm tabular-nums"
                  />
                </label>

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
                        每堂導師薪酬 (HK$) *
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

                <div className="sm:col-span-2">
                  <OptionOrCustomField
                    label="建議上課地點"
                    value={editingCourse.location || '將軍澳工坊本館'}
                    onChange={(val) => setEditingCourse({ ...editingCourse, location: val })}
                    options={COURSE_LOCATION_OPTIONS}
                    placeholder="輸入自訂上課地點..."
                  />
                </div>
              </div>

              {/* Step 1 & Step 2: Admin-Opened Calendar Dates + Clear Time Slot Picker */}
              {(() => {
                const activeSlots = studioOpenSchedule.timeSlots.filter((s) => s.isActive);
                const openDateKeys = Object.keys(studioOpenSchedule.openDates).sort();
                const hasOpenDates = openDateKeys.length > 0;
                const selectedDates = editingCourse.sessionDates || [];
                const matchedSlot = findContainingStudioSlot(
                  editingCourse.startTime,
                  editingCourse.endTime,
                  activeSlots
                );
                const todayStr = new Date().toISOString().slice(0, 10);
                const upcomingOpenDates = openDateKeys.filter((d) => d >= todayStr);

                const isSlotOpenForSelectedDates = (slot: StudioTimeSlot) => {
                  if (selectedDates.length === 0) return true;
                  return selectedDates.every((d) => {
                    const entry = studioOpenSchedule.openDates[d];
                    if (!entry) return !studioOpenSchedule.restrictArtisanToOpenDates;
                    if (!entry.slotIds || entry.slotIds.length === 0) return true;
                    return entry.slotIds.includes(slot.id);
                  });
                };

                const hasTimeOutOfOpenRange =
                  studioOpenSchedule.restrictArtisanToOpenDates &&
                  activeSlots.length > 0 &&
                  selectedDates.length > 0 &&
                  selectedDates.some((d) => {
                    const entry = studioOpenSchedule.openDates[d];
                    if (!entry) return true;
                    const dateSlots =
                      !entry.slotIds || entry.slotIds.length === 0
                        ? activeSlots
                        : activeSlots.filter((s) => entry.slotIds.includes(s.id));
                    return !isTimeRangeValidForDateSlots(
                      editingCourse.startTime,
                      editingCourse.endTime,
                      dateSlots
                    );
                  });

                return (
                  <div className="space-y-4">
                    {/* Open Dates Picker (Calendar) */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#70472d]">
                          1. 選擇上課日子（{hasOpenDates ? '月曆已標示工坊管理員開放申請之日期' : '請於月曆點選開課日期'}） *
                        </span>
                        {hasOpenDates && (
                          <span className="text-[11px] text-[#73594c] tabular-nums">
                            {studioOpenSchedule.restrictArtisanToOpenDates
                              ? `限選管理員已開放日期（共 ${openDateKeys.length} 日）`
                              : `已顯示管理員推薦開放日（共 ${openDateKeys.length} 日）`}
                          </span>
                        )}
                      </div>

                      {upcomingOpenDates.length > 0 && (
                        <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg px-3.5 py-2.5 space-y-1.5">
                          <span className="block text-[11px] font-medium text-[#73594c]">
                            近期可申請開放日快速點選：
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {upcomingOpenDates.slice(0, 12).map((iso) => {
                              const alreadyPicked = selectedDates.includes(iso);
                              return (
                                <button
                                  key={iso}
                                  type="button"
                                  onClick={() => {
                                    let nextDates: string[];
                                    const maxTarget = editingCourse.totalSessions ?? 1;
                                    if (alreadyPicked) {
                                      nextDates = selectedDates.filter((d) => d !== iso);
                                    } else if (selectedDates.length >= maxTarget) {
                                      nextDates = [...selectedDates, iso].sort();
                                    } else {
                                      nextDates = [...selectedDates, iso].sort();
                                    }
                                    const nextTotal = Math.max(
                                      editingCourse.totalSessions ?? 1,
                                      nextDates.length
                                    );
                                    const nextSchedule = buildScheduleText({
                                      sessionDates: nextDates,
                                      totalSessions: nextTotal,
                                      startTime: editingCourse.startTime,
                                      endTime: editingCourse.endTime,
                                      fallbackText: editingCourse.scheduleText,
                                    });
                                    setEditingCourse({
                                      ...editingCourse,
                                      totalSessions: nextTotal,
                                      sessionDates: nextDates,
                                      scheduleText: nextSchedule,
                                    });
                                  }}
                                  className={`px-2.5 h-7 rounded-lg text-[11px] font-medium tabular-nums cursor-pointer border transition-colors ${
                                    alreadyPicked
                                      ? 'bg-[#8c5e43] text-white border-[#8c5e43]'
                                      : 'bg-white border-[#e0d8d3] text-[#70472d] hover:bg-[#e8ded8]/60'
                                  }`}
                                >
                                  {formatDateWithWeekday(iso)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <CalendarMultiDatePicker
                        totalSessions={editingCourse.totalSessions ?? 1}
                        selectedDates={selectedDates}
                        openDatesMap={studioOpenSchedule.openDates}
                        timeSlots={studioOpenSchedule.timeSlots}
                        restrictToOpenDates={studioOpenSchedule.restrictArtisanToOpenDates}
                        selectedSlotId={matchedSlot?.id}
                        selectedStartTime={editingCourse.startTime}
                        selectedEndTime={editingCourse.endTime}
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
                            totalSessions:
                              editingCourse.totalSessions ?? Math.max(1, nextDates.length),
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
                    </div>

                    {/* Clear Selectable Studio Open Time Slots + Custom Sub-Range Actual Hours */}
                    <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="text-xs font-medium text-[#70472d]">
                            2. 選擇開放時段並設定實際上課時間與時數 *
                          </p>
                          <p className="text-[11px] text-[#73594c]">
                            先點選開放時段卡以帶入允許範圍，再於下方調整實際上課／下課時間（無須佔滿整個開放時段）。
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#70472d] tabular-nums">
                          實際授課：
                          {calculateTimeRangeDisplay(
                            editingCourse.startTime || '14:00',
                            editingCourse.endTime || '17:00'
                          ).fullDisplay || editingCourse.duration}
                        </span>
                      </div>

                      {activeSlots.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {activeSlots.map((slot) => {
                            const isExactSlot =
                              slot.startTime === (editingCourse.startTime || '') &&
                              slot.endTime === (editingCourse.endTime || '');
                            const isWithinSlot =
                              !isExactSlot &&
                              isTimeRangeWithinSlot(
                                editingCourse.startTime,
                                editingCourse.endTime,
                                slot
                              );
                            const isSelectedSlot = matchedSlot?.id === slot.id || isExactSlot;
                            const compatible = isSlotOpenForSelectedDates(slot);
                            const calc = calculateTimeRangeDisplay(slot.startTime, slot.endTime);
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                onClick={() => {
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
                                className={`text-left rounded-lg border p-3 space-y-1 transition-all cursor-pointer ${
                                  isSelectedSlot
                                    ? 'bg-[#8c5e43] text-white border-[#70472d] shadow-sm'
                                    : compatible
                                    ? 'bg-white border-[#8c5e43]/50 text-[#1b1c1c] hover:bg-[#e8ded8]/50'
                                    : 'bg-[#f6f3f2] border-dashed border-[#e0d8d3] text-[#73594c]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-medium">{slot.label}</span>
                                  {isExactSlot ? (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/20 text-white whitespace-nowrap">
                                      完整時段
                                    </span>
                                  ) : isWithinSlot && isSelectedSlot ? (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/20 text-white whitespace-nowrap">
                                      於此時段內授課
                                    </span>
                                  ) : !compatible ? (
                                    <span className="text-[10px] text-[#ba1a1a] whitespace-nowrap">
                                      部分已選日未開放
                                    </span>
                                  ) : null}
                                </div>
                                <p
                                  className={`text-xs tabular-nums ${
                                    isSelectedSlot ? 'text-white/95' : 'text-[#70472d]'
                                  }`}
                                >
                                  {calc.isValid
                                    ? calc.fullDisplay
                                    : `${slot.startTime}-${slot.endTime}`}
                                </p>
                                {slot.note && (
                                  <p
                                    className={`text-[11px] truncate ${
                                      isSelectedSlot ? 'text-white/80' : 'text-[#73594c]'
                                    }`}
                                  >
                                    {slot.note}
                                  </p>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Always allow customizing actual class start/end hours (within open slot when restricted) */}
                      <div className="pt-3 border-t border-[#e0d8d3] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#51443d]">
                            自訂實際開課時間與時數（只需落於上述開放時段範圍內）
                          </span>
                          {matchedSlot && (
                            <span className="text-[11px] text-[#70472d] tabular-nums">
                              目前開放區間上限：{matchedSlot.label} {matchedSlot.startTime}-{matchedSlot.endTime}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-[#73594c]">快選課堂時數：</span>
                          {[
                            { mins: 90, label: '1.5 小時' },
                            { mins: 120, label: '2 小時' },
                            { mins: 150, label: '2.5 小時' },
                            { mins: 180, label: '3 小時' },
                            { mins: 240, label: '4 小時' },
                          ].map((preset) => {
                            const currentStartM =
                              timeStringToMinutes(editingCourse.startTime) ??
                              timeStringToMinutes(matchedSlot?.startTime) ??
                              14 * 60;
                            const currentEndM = timeStringToMinutes(editingCourse.endTime);
                            const isActiveDur =
                              currentEndM !== null && currentEndM - currentStartM === preset.mins;

                            return (
                              <button
                                key={preset.mins}
                                type="button"
                                onClick={() => {
                                  const slotStartM = matchedSlot
                                    ? timeStringToMinutes(matchedSlot.startTime)
                                    : null;
                                  const slotEndM = matchedSlot
                                    ? timeStringToMinutes(matchedSlot.endTime)
                                    : null;

                                  let startM =
                                    timeStringToMinutes(editingCourse.startTime) ??
                                    slotStartM ??
                                    14 * 60;

                                  if (slotStartM !== null && slotEndM !== null) {
                                    if (startM < slotStartM || startM >= slotEndM) {
                                      startM = slotStartM;
                                    }
                                    if (startM + preset.mins > slotEndM) {
                                      startM = Math.max(slotStartM, slotEndM - preset.mins);
                                    }
                                  }

                                  const endM =
                                    slotEndM !== null
                                      ? Math.min(slotEndM, startM + preset.mins)
                                      : Math.min(23 * 60 + 55, startM + preset.mins);
                                  const nextStart = minutesToTimeString(startM);
                                  const nextEnd = minutesToTimeString(endM);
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
                                className={`px-2.5 h-7 rounded-lg border text-[11px] font-medium tabular-nums cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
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
                            <span className="block text-xs text-[#51443d]">開始上課時間 *</span>
                            <input
                              type="time"
                              value={editingCourse.startTime || '14:00'}
                              onChange={(e) => {
                                const nextStart = e.target.value;
                                const nextEnd = editingCourse.endTime || '17:00';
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
                              className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#e0d8d3] text-sm tabular-nums"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="block text-xs text-[#51443d]">下課結束時間 *</span>
                            <input
                              type="time"
                              value={editingCourse.endTime || '17:00'}
                              onChange={(e) => {
                                const nextStart = editingCourse.startTime || '14:00';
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
                              className="w-full h-11 px-3.5 rounded-lg bg-white border border-[#e0d8d3] text-sm tabular-nums"
                            />
                          </label>
                        </div>

                        {hasTimeOutOfOpenRange && (
                          <p className="text-xs text-[#ba1a1a]">
                            提示：目前設定的上課時間（{editingCourse.startTime}-{editingCourse.endTime}）超出部分已選日期的開放時段範圍，請調整起訖時間或更換日期。
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">課程簡述（列表簡介）</span>
                <textarea
                  rows={2}
                  value={editingCourse.summary || ''}
                  onChange={(e) => setEditingCourse({ ...editingCourse, summary: e.target.value })}
                  placeholder="輸入 1–2 句課程亮點..."
                  className="w-full p-3 rounded-lg border border-[#e0d8d3] text-sm"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">詳細課程內容與教學大綱</span>
                <textarea
                  rows={4}
                  value={editingCourse.description || ''}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, description: e.target.value })
                  }
                  placeholder="說明每堂節奏、教學步驟與作品領取安排..."
                  className="w-full p-3 rounded-lg border border-[#e0d8d3] text-sm"
                />
              </label>

              <OptionOrCustomField
                label="包含材料與工具說明"
                value={editingCourse.materialsIncluded || ''}
                onChange={(val) => setEditingCourse({ ...editingCourse, materialsIncluded: val })}
                options={COURSE_MATERIALS_OPTIONS}
                multilineCustom
                rows={2}
                placeholder="輸入課程所需材料與工具說明..."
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
                onUploaded={(asset) => setMediaAssets((prev) => [asset, ...prev])}
              />

              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">
                  給管理員的審批說明／修改備註（選填）
                </span>
                <input
                  type="text"
                  value={editingCourse.reviewNote || ''}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, reviewNote: e.target.value })
                  }
                  placeholder="例如：新增兩天週末場次並微調材料成本..."
                  className="w-full h-11 px-3.5 rounded-lg border border-[#e0d8d3] text-sm"
                />
              </label>

              {courseModalError && <p className="text-xs text-[#ba1a1a]">{courseModalError}</p>}
            </div>

            <div className="px-6 py-4 border-t border-[#e0d8d3] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="px-4 h-10 rounded-lg border border-[#e0d8d3] text-xs cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={savingCourse}
                className="px-6 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-50"
              >
                {savingCourse ? '送交審批中...' : '送交管理員審批'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Artisan Final Confirmation Review Modal */}
      {confirmingCourse && (
        <div className="fixed inset-0 z-50 bg-[#1b1c1c]/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e0d8d3] rounded-lg max-w-lg w-full max-h-[90vh] flex flex-col shadow-warm">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#e0d8d3]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#8c5e43]" />
                <h3 className="text-lg font-serif text-[#1b1c1c]">職人最後確認核對單</h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmingCourse(null)}
                className="cursor-pointer"
              >
                <X className="w-5 h-5 text-[#51443d]" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <p className="text-xs text-[#51443d] leading-relaxed">
                請最後核對以下由管理員審批／調整之項目；確認無誤後將交回管理員安排正式公開上架（對外上課學費由管理員制定及發佈）。
              </p>

              <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-[#73594c]">課程名稱：</span>
                  <span className="font-medium text-[#1b1c1c] text-right">
                    {confirmingCourse.title}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#73594c]">開課時間：</span>
                  <span className="font-medium text-[#1b1c1c] tabular-nums text-right">
                    {confirmingCourse.duration}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#73594c]">上課日子（共 {confirmingCourse.totalSessions || 1} 堂）：</span>
                  <span className="font-medium text-[#1b1c1c] tabular-nums text-right">
                    {confirmingCourse.sessionDates && confirmingCourse.sessionDates.length > 0
                      ? confirmingCourse.sessionDates.map(formatDateWithWeekday).join('、')
                      : confirmingCourse.scheduleText}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#73594c]">上課地點與名額：</span>
                  <span className="font-medium text-[#1b1c1c] tabular-nums text-right">
                    {confirmingCourse.location} · 上限 {confirmingCourse.maxSeats} 人
                  </span>
                </div>
                <div className="pt-2 border-t border-[#e0d8d3] space-y-1.5">
                  {(() => {
                    const cost = resolveCourseSessionCost(confirmingCourse);
                    const overrideEntries = Object.entries(
                      confirmingCourse.sessionPayOverrides || {}
                    ).sort(([a], [b]) => a.localeCompare(b));
                    return (
                      <>
                        <div className="flex justify-between gap-3">
                          <span className="text-[#70472d] font-medium">
                            每堂課堂成本價格（含導師薪酬及原材料成本）：
                          </span>
                          <span className="text-base font-serif text-[#70472d] tabular-nums">
                            HK$ {cost.total.toLocaleString()}
                          </span>
                        </div>
                        {cost.hasSplit && (
                          <div className="flex justify-between gap-3 text-[11px] text-[#51443d] tabular-nums">
                            <span>成本明細拆項：</span>
                            <span>
                              導師薪酬 HK$ {cost.instructorFee.toLocaleString()} + 原材料成本 HK${' '}
                              {cost.materialCost.toLocaleString()}
                            </span>
                          </div>
                        )}
                        {overrideEntries.length > 0 && (
                          <div className="pt-1 space-y-1">
                            <span className="text-[11px] text-[#73594c]">個別堂次獨立定價：</span>
                            <div className="flex flex-wrap gap-1.5">
                              {overrideEntries.map(([d, amt]) => (
                                <span
                                  key={d}
                                  className="px-2 py-0.5 rounded bg-white border border-[#e0d8d3] text-[11px] text-[#70472d] tabular-nums"
                                >
                                  {formatDateWithWeekday(d)}：HK$ {amt.toLocaleString()}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              {confirmingCourse.description && (
                <div className="bg-white border border-[#e0d8d3] rounded-lg p-3.5 space-y-1 text-xs">
                  <p className="font-medium text-[#73594c]">課程內容與包含材料：</p>
                  <p className="text-[#1b1c1c] whitespace-pre-line">
                    {confirmingCourse.description}
                  </p>
                  <p className="text-[#51443d] pt-1">
                    材料：{confirmingCourse.materialsIncluded}
                  </p>
                </div>
              )}

              {confirmingCourse.reviewNote && (
                <div className="bg-[#e8ded8]/40 border border-[#8c5e43]/30 rounded-lg p-3 text-xs text-[#70472d]">
                  <strong>管理員批核／修改備註：</strong>
                  {confirmingCourse.reviewNote}
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#51443d]">
                  職人確認備註（選填）
                </span>
                <input
                  type="text"
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  placeholder="例如：時間、日子、課堂成本與內容全部確認無誤，可安排上架。"
                  className="w-full h-10 px-3.5 rounded-lg border border-[#e0d8d3] text-xs"
                />
              </label>
            </div>

            <div className="px-6 py-4 border-t border-[#e0d8d3] flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = confirmingCourse;
                  setConfirmingCourse(null);
                  setEditingCourse({ ...target, reviewNote: '' });
                }}
                className="px-4 h-10 rounded-lg border border-[#e0d8d3] text-xs font-medium text-[#73594c] cursor-pointer"
              >
                需調整內容並退回審批
              </button>
              <button
                type="button"
                disabled={confirmSubmitting}
                onClick={() => void handleFinalConfirmProposal()}
                className="inline-flex items-center gap-1.5 px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {confirmSubmitting ? '送出確認中...' : '確認無誤，交回管理員安排上架'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
