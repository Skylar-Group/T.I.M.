import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Course,
  CourseApprovalStatus,
  StudioOpenSchedule,
} from '../types/atelier';
import { formatDateWithWeekday } from '../utils/scheduleUtils';
import {
  getHkLunarLabel,
  getHkPublicHoliday,
  getHkPublicHolidaysForMonth,
} from '../utils/hkCalendar';

interface AdminCourseApprovalCalendarProps {
  courses: Course[];
  studioOpenSchedule: StudioOpenSchedule;
  onReviewCourse: (course: Course, requireConfirmAfterEdit: boolean) => void;
  onQuickTransitionStatus: (
    course: Course,
    nextStatus: CourseApprovalStatus,
    reviewNote: string,
    isVisible: boolean
  ) => Promise<void>;
}

type ApprovalFilter = 'all' | 'pending_group' | CourseApprovalStatus;

const WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六'];

const STATUS_DISPLAY: Record<
  CourseApprovalStatus,
  {
    shortTag: string;
    fullLabel: string;
    cellItemClass: string;
    badgeClass: string;
    sortRank: number;
  }
> = {
  pending_admin: {
    shortTag: '待批',
    fullLabel: '待管理員審批',
    cellItemClass:
      'bg-[#ffdad6]/85 border-[#ba1a1a]/40 text-[#93000a] hover:bg-[#ffdad6]',
    badgeClass: 'bg-[#ffdad6]/80 border-[#ba1a1a]/35 text-[#93000a]',
    sortRank: 1,
  },
  artisan_confirmed: {
    shortTag: '待上架',
    fullLabel: '職人已確認待上架',
    cellItemClass:
      'bg-[#e8ded8] border-[#8c5e43]/60 text-[#70472d] hover:bg-[#dfd1c9]',
    badgeClass: 'bg-[#e8ded8] border-[#8c5e43]/45 text-[#70472d]',
    sortRank: 2,
  },
  pending_artisan_confirm: {
    shortTag: '待確認',
    fullLabel: '待職人最後確認',
    cellItemClass:
      'bg-[#fdf3e7] border-[#b45309]/35 text-[#8a4b08] hover:bg-[#fae8d2]',
    badgeClass: 'bg-[#fdf3e7] border-[#b45309]/35 text-[#8a4b08]',
    sortRank: 3,
  },
  approved: {
    shortTag: '已批核',
    fullLabel: '已批核上架',
    cellItemClass:
      'bg-[#edf5ee] border-[#285e34]/35 text-[#285e34] hover:bg-[#dfeee2]',
    badgeClass: 'bg-[#edf5ee] border-[#285e34]/35 text-[#285e34]',
    sortRank: 4,
  },
  rejected: {
    shortTag: '已拒絕',
    fullLabel: '已拒絕',
    cellItemClass:
      'bg-[#f6f3f2] border-[#e0d8d3] text-[#73594c] opacity-80 hover:bg-[#ebe6e3]',
    badgeClass: 'bg-[#f6f3f2] border-[#e0d8d3] text-[#73594c]',
    sortRank: 5,
  },
};

function resolveApprovalStatus(course: Course): CourseApprovalStatus {
  if (course.approvalStatus) return course.approvalStatus;
  return course.isVisible ? 'approved' : 'pending_admin';
}

export const AdminCourseApprovalCalendar: React.FC<AdminCourseApprovalCalendarProps> = ({
  courses,
  studioOpenSchedule,
  onReviewCourse,
  onQuickTransitionStatus,
}) => {
  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [statusFilter, setStatusFilter] = useState<ApprovalFilter>('all');
  const [artisanFilter, setArtisanFilter] = useState<string>('all');
  const [busyCourseId, setBusyCourseId] = useState<string>('');

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();

  const monthHolidays = useMemo(
    () => getHkPublicHolidaysForMonth(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const artisanNames = useMemo(
    () => Array.from(new Set(courses.map((c) => c.artisanName).filter(Boolean))).sort(),
    [courses]
  );

  // Courses matching artisan filter
  const artisanScopedCourses = useMemo(
    () =>
      artisanFilter === 'all'
        ? courses
        : courses.filter((c) => c.artisanName === artisanFilter),
    [courses, artisanFilter]
  );

  // Monthly statistics across every scheduled date in viewYear-viewMonth
  const monthlyStats = useMemo(() => {
    let totalSessions = 0;
    let pendingAdmin = 0;
    let pendingArtisanConfirm = 0;
    let artisanConfirmed = 0;
    let approved = 0;
    let rejected = 0;

    for (const c of artisanScopedCourses) {
      const status = resolveApprovalStatus(c);
      const datesInMonth = (c.sessionDates || []).filter((d) => d.startsWith(monthPrefix));
      const count = datesInMonth.length;
      if (count === 0) continue;
      totalSessions += count;
      if (status === 'pending_admin') pendingAdmin += count;
      else if (status === 'pending_artisan_confirm') pendingArtisanConfirm += count;
      else if (status === 'artisan_confirmed') artisanConfirmed += count;
      else if (status === 'approved') approved += count;
      else if (status === 'rejected') rejected += count;
    }

    return {
      totalSessions,
      pendingAdmin,
      pendingArtisanConfirm,
      artisanConfirmed,
      approved,
      rejected,
      pendingGroupTotal: pendingAdmin + pendingArtisanConfirm + artisanConfirmed,
    };
  }, [artisanScopedCourses, monthPrefix]);

  // Map YYYY-MM-DD -> filtered & sorted courses
  const coursesByDate = useMemo(() => {
    const map: Record<string, Course[]> = {};
    for (const c of artisanScopedCourses) {
      const status = resolveApprovalStatus(c);
      const matchesFilter =
        statusFilter === 'all'
          ? true
          : statusFilter === 'pending_group'
          ? status === 'pending_admin' ||
            status === 'pending_artisan_confirm' ||
            status === 'artisan_confirmed'
          : status === statusFilter;
      if (!matchesFilter) continue;

      for (const iso of c.sessionDates || []) {
        if (!map[iso]) map[iso] = [];
        map[iso].push(c);
      }
    }

    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => {
        const rankA = STATUS_DISPLAY[resolveApprovalStatus(a)].sortRank;
        const rankB = STATUS_DISPLAY[resolveApprovalStatus(b)].sortRank;
        if (rankA !== rankB) return rankA - rankB;
        const timeA = a.startTime || a.duration || '';
        const timeB = b.startTime || b.duration || '';
        return timeA.localeCompare(timeB);
      });
    }
    return map;
  }, [artisanScopedCourses, statusFilter]);

  // All courses on selectedDate regardless of statusFilter if user clicks a day, or respect filter
  const selectedDayCourses = coursesByDate[selectedDate] || [];

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleQuickAction = async (
    course: Course,
    nextStatus: CourseApprovalStatus,
    note: string,
    isVisible: boolean
  ) => {
    setBusyCourseId(course.id);
    try {
      await onQuickTransitionStatus(course, nextStatus, note, isVisible);
    } finally {
      setBusyCourseId('');
    }
  };

  const selectedDayHoliday = getHkPublicHoliday(selectedDate);
  const selectedDayLunar = getHkLunarLabel(selectedDate);
  const selectedDayOpenEntry = studioOpenSchedule.openDates[selectedDate];

  return (
    <div className="space-y-6">
      {/* Header & Filter Strip */}
      <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 shadow-warm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#e0d8d3] pb-4">
          <div>
            <h3 className="text-xl font-serif text-[#1b1c1c]">每月課堂申請及審批總覽月曆</h3>
            <p className="text-xs text-[#51443d] mt-1">
              於整個月曆直接一覽每日所有導師申請、待管理員批核、待職人確認及已批核上架課堂；點選任一課程可直接審核或設價上架。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-2 text-xs text-[#51443d]">
              <span>導師：</span>
              <select
                value={artisanFilter}
                onChange={(e) => setArtisanFilter(e.target.value)}
                className="h-9 px-3 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs text-[#1b1c1c]"
              >
                <option value="all">全部導師 ({artisanNames.length})</option>
                {artisanNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Monthly Status Summary & Interactive Segmented Filter */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            {
              key: 'all' as ApprovalFilter,
              label: '本月全部排課',
              count: monthlyStats.totalSessions,
              activeCls: 'bg-[#8c5e43] text-white border-[#70472d]',
              idleCls: 'bg-[#fcf9f8] text-[#1b1c1c] border-[#e0d8d3] hover:bg-[#f6f3f2]',
            },
            {
              key: 'pending_admin' as ApprovalFilter,
              label: '待管理員批核',
              count: monthlyStats.pendingAdmin,
              activeCls: 'bg-[#93000a] text-white border-[#93000a]',
              idleCls: 'bg-[#fff5f4] text-[#93000a] border-[#ba1a1a]/30 hover:bg-[#ffdad6]/50',
            },
            {
              key: 'artisan_confirmed' as ApprovalFilter,
              label: '已確認待上架',
              count: monthlyStats.artisanConfirmed,
              activeCls: 'bg-[#70472d] text-white border-[#70472d]',
              idleCls: 'bg-[#f4ebe6] text-[#70472d] border-[#8c5e43]/40 hover:bg-[#e8ded8]',
            },
            {
              key: 'pending_artisan_confirm' as ApprovalFilter,
              label: '待職人最後確認',
              count: monthlyStats.pendingArtisanConfirm,
              activeCls: 'bg-[#8a4b08] text-white border-[#8a4b08]',
              idleCls: 'bg-[#fdf3e7] text-[#8a4b08] border-[#b45309]/35 hover:bg-[#fae8d2]',
            },
            {
              key: 'approved' as ApprovalFilter,
              label: '已批核上架',
              count: monthlyStats.approved,
              activeCls: 'bg-[#285e34] text-white border-[#285e34]',
              idleCls: 'bg-[#edf5ee] text-[#285e34] border-[#285e34]/30 hover:bg-[#dfeee2]',
            },
            {
              key: 'rejected' as ApprovalFilter,
              label: '已拒絕',
              count: monthlyStats.rejected,
              activeCls: 'bg-[#51443d] text-white border-[#51443d]',
              idleCls: 'bg-[#f6f3f2] text-[#73594c] border-[#e0d8d3] hover:bg-[#ebe6e3]',
            },
          ].map((item) => {
            const active = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={`rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  active ? item.activeCls : item.idleCls
                }`}
              >
                <p className="text-[11px] opacity-90 truncate">{item.label}</p>
                <p className="text-lg font-serif font-semibold tabular-nums mt-0.5">
                  {item.count} <span className="text-xs font-sans font-normal">堂</span>
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full-Width Monthly Course Approval Calendar */}
      <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 shadow-warm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goPrevMonth}
              className="w-9 h-9 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] flex items-center justify-center text-[#51443d] hover:bg-[#e8ded8]/50 cursor-pointer"
              aria-label="上個月"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-lg font-serif font-medium text-[#1b1c1c] tabular-nums px-2 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[#8c5e43]" />
              {viewYear} 年 {viewMonth + 1} 月（香港日曆）
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              className="w-9 h-9 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] flex items-center justify-center text-[#51443d] hover:bg-[#e8ded8]/50 cursor-pointer"
              aria-label="下個月"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {(viewYear !== Number(todayIso.slice(0, 4)) ||
              viewMonth !== Number(todayIso.slice(5, 7)) - 1) && (
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                }}
                className="px-2.5 h-8 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs text-[#70472d] hover:bg-[#e8ded8]/40 cursor-pointer"
              >
                回到本月
              </button>
            )}
          </div>

          {/* Color Key Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#51443d]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#ffdad6] border border-[#ba1a1a]/45 inline-block" />
              <span className="text-[#93000a] font-medium">待管理員批核</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#e8ded8] border border-[#8c5e43] inline-block" />
              <span className="text-[#70472d] font-medium">職人已確認待上架</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#fdf3e7] border border-[#b45309]/40 inline-block" />
              <span className="text-[#8a4b08] font-medium">待職人最後確認</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#edf5ee] border border-[#285e34]/40 inline-block" />
              <span className="text-[#285e34] font-medium">已批核上架</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-[#fff5f4] border border-[#ba1a1a]/30 inline-block" />
              <span className="text-[#ba1a1a]">香港公眾假期／星期日</span>
            </span>
          </div>
        </div>

        {/* Month HK Public Holidays Strip */}
        {monthHolidays.length > 0 && (
          <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg px-3.5 py-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-[#93000a] shrink-0">本月香港公眾假期：</span>
            {monthHolidays.map((h) => (
              <button
                key={h.date}
                type="button"
                onClick={() => setSelectedDate(h.date)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#fff5f4] border border-[#ba1a1a]/30 text-[#93000a] hover:bg-[#ffdad6]/60 cursor-pointer tabular-nums text-[11px]"
              >
                <span className="font-medium">{h.date.slice(5).replace('-', '/')}</span>
                <span>{h.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* 7-Column Calendar Grid (horizontally scrollable on small mobile screens) */}
        <p className="md:hidden text-[11px] text-[#73594c]">
          提示：手機畫面可左右滑動檢視完整週曆，點擊任一日期可於下方檢視及批核當日課程。
        </p>
        <div className="overflow-x-auto -mx-1 px-1 pb-1">
          <div className="min-w-[680px] lg:min-w-0 grid grid-cols-7 gap-2 text-center">
            {WEEKDAY_HEADERS.map((w, idx) => (
            <div
              key={w}
              className={`text-xs font-medium py-1.5 rounded ${
                idx === 0
                  ? 'text-[#ba1a1a] bg-[#fff5f4]'
                  : idx === 6
                  ? 'text-[#70472d] bg-[#f6f3f2]'
                  : 'text-[#73594c] bg-[#fcf9f8]'
              }`}
            >
              {idx === 0 ? '日（公眾假期）' : w}
            </div>
          ))}
          {Array.from({ length: firstDayOffset }).map((_, idx) => (
            <div key={`empty-${idx}`} className="min-h-[140px]" />
          ))}
          {Array.from({ length: daysInMonth }, (_, idx) => {
            const day = idx + 1;
            const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
              day
            ).padStart(2, '0')}`;
            const dayCourses = coursesByDate[iso] || [];
            const isSelected = selectedDate === iso;
            const isToday = iso === todayIso;
            const isSunday = new Date(viewYear, viewMonth, day).getDay() === 0;
            const hkHoliday = getHkPublicHoliday(iso);
            const isHolidayOrSunday = isSunday || Boolean(hkHoliday);
            const lunar = getHkLunarLabel(iso);
            const isStudioOpen = Boolean(studioOpenSchedule.openDates[iso]);

            const pendingCount = dayCourses.filter((c) => {
              const st = resolveApprovalStatus(c);
              return st === 'pending_admin' || st === 'artisan_confirmed' || st === 'pending_artisan_confirm';
            }).length;
            const approvedCount = dayCourses.filter(
              (c) => resolveApprovalStatus(c) === 'approved'
            ).length;

            return (
              <div
                key={iso}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedDate(iso)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedDate(iso);
                  }
                }}
                className={`min-h-[140px] rounded-lg p-2 text-left flex flex-col justify-start gap-1.5 transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-[#fcf9f8] border-[#8c5e43] ring-2 ring-[#8c5e43]/30'
                    : hkHoliday
                    ? 'bg-[#fff5f4] border-[#ba1a1a]/30 hover:border-[#ba1a1a]/60'
                    : isSunday
                    ? 'bg-[#fdf8f7] border-[#e0d8d3] hover:border-[#8c5e43]/60'
                    : 'bg-white border-[#e0d8d3] hover:bg-[#fcf9f8]'
                }`}
              >
                {/* Cell Header: Date + Lunar + Counts */}
                <div className="flex items-start justify-between gap-1 w-full">
                  <div className="flex items-baseline gap-1 min-w-0">
                    <span
                      className={`text-sm font-semibold tabular-nums leading-none ${
                        isHolidayOrSunday ? 'text-[#ba1a1a]' : 'text-[#1b1c1c]'
                      } ${isToday ? 'underline underline-offset-2' : ''}`}
                    >
                      {day}
                    </span>
                    {lunar.shortLabel && (
                      <span
                        className={`text-[10px] leading-none truncate ${
                          isHolidayOrSunday ? 'text-[#ba1a1a]/75' : 'text-[#8a807a]'
                        }`}
                      >
                        {lunar.shortLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0 text-[10px] tabular-nums">
                    {pendingCount > 0 && (
                      <span className="font-medium text-[#93000a]">待{pendingCount}</span>
                    )}
                    {approvedCount > 0 && (
                      <span className="font-medium text-[#285e34]">批{approvedCount}</span>
                    )}
                    {dayCourses.length === 0 && isStudioOpen && (
                      <span className="text-[#8a807a]">可申請</span>
                    )}
                  </div>
                </div>

                {/* Hong Kong Public Holiday Ribbon */}
                {hkHoliday && (
                  <div className="w-full rounded px-1.5 py-0.5 text-[10px] font-medium leading-tight truncate bg-[#ffdad6]/85 text-[#93000a] border border-[#ba1a1a]/30">
                    {hkHoliday.shortName}
                  </div>
                )}

                {/* Direct Course Application Items */}
                <div className="w-full flex-1 space-y-1 overflow-hidden">
                  {dayCourses.length === 0 ? (
                    <p className="text-[10px] text-[#b2a8a2] pt-2">
                      {isStudioOpen ? '尚無申請' : '—'}
                    </p>
                  ) : (
                    dayCourses.map((course) => {
                      const st = resolveApprovalStatus(course);
                      const meta = STATUS_DISPLAY[st];
                      const timeText =
                        course.startTime && course.endTime
                          ? `${course.startTime}-${course.endTime}`
                          : course.duration || '';

                      return (
                        <button
                          key={course.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDate(iso);
                            onReviewCourse(course, st !== 'artisan_confirmed');
                          }}
                          title={`點擊審核／編輯：${course.title}（${course.artisanName} · ${meta.fullLabel}）`}
                          className={`w-full text-left rounded border px-1.5 py-1 transition-colors cursor-pointer space-y-0.5 ${meta.cellItemClass}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-semibold leading-tight shrink-0">
                              [{meta.shortTag}]
                            </span>
                            {timeText && (
                              <span className="text-[9px] tabular-nums opacity-85 truncate">
                                {timeText}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-medium leading-tight truncate">
                            {course.title}
                          </p>
                          <p className="text-[9px] leading-tight opacity-85 truncate">
                            {course.artisanName}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>

      {/* Selected Day Detailed Course Review List */}
      <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e0d8d3] pb-3">
          <div className="space-y-1">
            <p className="text-[11px] text-[#73594c]">已選日期課堂詳情與快捷審批</p>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-lg font-serif text-[#1b1c1c] tabular-nums">
                {formatDateWithWeekday(selectedDate)}
              </h4>
              {selectedDayLunar.fullLabel && (
                <span className="text-xs text-[#73594c]">{selectedDayLunar.fullLabel}</span>
              )}
              {selectedDayHoliday && (
                <span className="px-2 py-0.5 rounded bg-[#ffdad6] border border-[#ba1a1a]/35 text-[11px] font-medium text-[#93000a]">
                  香港公眾假期：{selectedDayHoliday.name}
                </span>
              )}
              <span className="text-xs text-[#70472d]">
                {selectedDayOpenEntry ? '· 工坊已開放開課申請' : '· 工坊未列為開放日'}
              </span>
            </div>
          </div>
          <span className="text-xs font-medium text-[#51443d] tabular-nums">
            當日符合篩選條件共 {selectedDayCourses.length} 堂課
          </span>
        </div>

        {selectedDayCourses.length === 0 ? (
          <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 text-xs text-[#73594c]">
            {selectedDate} 目前沒有符合篩選條件的課堂申請或已批核課程。
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {selectedDayCourses.map((course) => {
              const st = resolveApprovalStatus(course);
              const meta = STATUS_DISPLAY[st];
              const isBusy = busyCourseId === course.id;
              const timeDisplay =
                course.startTime && course.endTime
                  ? `${course.startTime} - ${course.endTime}`
                  : course.duration || '未指定時段';

              return (
                <div
                  key={course.id}
                  className="bg-white border border-[#e0d8d3] rounded-lg p-4 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-[#73594c]">
                          {course.category} · {course.level}
                        </p>
                        <h5 className="text-base font-serif text-[#1b1c1c] truncate">
                          {course.title}
                        </h5>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-medium shrink-0 ${meta.badgeClass}`}
                      >
                        {meta.fullLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-[#51443d] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#8c5e43] shrink-0" />
                        導師：{course.artisanName || '未指派'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#8c5e43] shrink-0" />
                        {timeDisplay}
                      </span>
                      <span>
                        對外學費：HK$ {course.price.toLocaleString()}
                      </span>
                      <span>
                        報名人數：{course.enrolledCount} / {course.maxSeats} 名
                      </span>
                    </div>

                    {course.reviewNote && (
                      <p className="text-[11px] text-[#70472d] bg-[#fcf9f8] border border-[#e0d8d3] rounded px-2.5 py-1.5">
                        審批備註：{course.reviewNote}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[#e0d8d3] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onReviewCourse(course, st !== 'artisan_confirmed')}
                      className="inline-flex items-center gap-1 px-3 h-8 rounded-lg border border-[#e0d8d3] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/40 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {st === 'pending_admin' || st === 'artisan_confirmed'
                        ? '審核 / 編輯方案'
                        : '檢視 / 編輯'}
                    </button>

                    {st === 'pending_admin' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleQuickAction(
                              course,
                              'pending_artisan_confirm',
                              course.reviewNote ||
                                '管理員已批核方案，請職人最後確認時間、日子、課堂成本及內容。',
                              false
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          批核並送交職人確認
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleQuickAction(
                              course,
                              'rejected',
                              course.reviewNote || '管理員暫未批核此申請，請修正後重新提交。',
                              false
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 h-8 rounded-lg border border-[#ba1a1a]/40 text-xs text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          拒絕
                        </button>
                      </>
                    )}

                    {st === 'artisan_confirmed' && (
                      <button
                        type="button"
                        onClick={() => onReviewCourse(course, false)}
                        className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-[#70472d] text-white text-xs font-medium hover:bg-[#5e3b25] cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        立即設價並正式上架
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
