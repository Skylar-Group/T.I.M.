import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, Lock, X } from 'lucide-react';
import { OpenDateEntry, StudioTimeSlot } from '../types/atelier';
import { formatDateWithWeekday, isTimeRangeValidForDateSlots } from '../utils/scheduleUtils';
import { getHkLunarLabel, getHkPublicHoliday } from '../utils/hkCalendar';

interface CalendarMultiDatePickerProps {
  totalSessions: number;
  selectedDates: string[];
  onTotalSessionsChange: (count: number) => void;
  onDatesChange: (dates: string[]) => void;
  openDatesMap?: Record<string, OpenDateEntry>;
  timeSlots?: StudioTimeSlot[];
  restrictToOpenDates?: boolean;
  selectedSlotId?: string;
  selectedStartTime?: string;
  selectedEndTime?: string;
}

const WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六'];

export const CalendarMultiDatePicker: React.FC<CalendarMultiDatePickerProps> = ({
  totalSessions,
  selectedDates,
  onTotalSessionsChange,
  onDatesChange,
  openDatesMap,
  timeSlots,
  restrictToOpenDates = false,
  selectedSlotId,
  selectedStartTime,
  selectedEndTime,
}) => {
  const activeSlots = useMemo(
    () => (timeSlots || []).filter((s) => s.isActive),
    [timeSlots]
  );

  const openDateKeys = useMemo(
    () => (openDatesMap ? Object.keys(openDatesMap).sort() : []),
    [openDatesMap]
  );
  const hasConfiguredOpenDates = openDateKeys.length > 0;

  const initialDate = useMemo(() => {
    const first = selectedDates[0];
    if (first && /^\d{4}-\d{2}-\d{2}$/.test(first)) {
      const [y, m] = first.split('-').map(Number);
      return new Date(y, m - 1, 1);
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    const nextOpen = openDateKeys.find((d) => d >= todayStr) || openDateKeys[0];
    if (nextOpen && /^\d{4}-\d{2}-\d{2}$/.test(nextOpen)) {
      const [y, m] = nextOpen.split('-').map(Number);
      return new Date(y, m - 1, 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, []);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth()); // 0-indexed
  const [limitHint, setLimitHint] = useState('');

  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();

  const resolveDateSlots = (entry?: OpenDateEntry): StudioTimeSlot[] => {
    if (!entry) return [];
    if (!entry.slotIds || entry.slotIds.length === 0) return activeSlots;
    const idSet = new Set(entry.slotIds);
    return activeSlots.filter((s) => idSet.has(s.id));
  };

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

  const toggleDate = (iso: string) => {
    setLimitHint('');
    if (selectedDates.includes(iso)) {
      onDatesChange(selectedDates.filter((d) => d !== iso));
      return;
    }
    if (restrictToOpenDates && hasConfiguredOpenDates) {
      const entry = openDatesMap?.[iso];
      if (!entry) {
        setLimitHint(`${formatDateWithWeekday(iso)} 尚未由工坊管理員開放申請，請點選標示「開放可選」的日期。`);
        return;
      }
      const dateSlots = resolveDateSlots(entry);
      if (dateSlots.length === 0) {
        setLimitHint(`${formatDateWithWeekday(iso)} 尚未分配可用開課時段，請選擇其他開放日子。`);
        return;
      }
    }
    if (selectedDates.length >= totalSessions) {
      setLimitHint(`已達設定總堂數（${totalSessions} 堂），請先取消已選日期或增加總堂數。`);
      return;
    }
    onDatesChange([...selectedDates, iso].sort());
  };

  const remainingToPick = Math.max(0, totalSessions - selectedDates.length);

  return (
    <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="block space-y-1">
          <span className="block text-xs font-medium text-[#51443d]">課程總堂數 *</span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={30}
              value={totalSessions}
              onChange={(e) => {
                const next = Math.max(1, Math.min(30, Number(e.target.value) || 1));
                setLimitHint('');
                onTotalSessionsChange(next);
              }}
              className="w-24 h-10 px-3 rounded-lg bg-white border border-[#e0d8d3] text-sm tabular-nums focus:outline-none focus:border-[#8c5e43]"
            />
            <span className="text-xs text-[#51443d]">堂（於下方月曆選滿 {totalSessions} 個上課日子）</span>
          </div>
        </label>

        <div
          className={`text-xs font-medium px-3 py-1.5 rounded-lg border tabular-nums ${
            selectedDates.length === totalSessions
              ? 'bg-[#e8ded8]/60 border-[#8c5e43]/40 text-[#70472d]'
              : 'bg-white border-[#e0d8d3] text-[#73594c]'
          }`}
        >
          {selectedDates.length === totalSessions
            ? `已選齊 ${selectedDates.length} / ${totalSessions} 堂上課日子`
            : remainingToPick > 0
            ? `已選 ${selectedDates.length} / ${totalSessions} 堂（尚需選 ${remainingToPick} 天）`
            : `已選 ${selectedDates.length} 天（超出設定堂數 ${totalSessions} 堂）`}
        </div>
      </div>

        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#e0d8d3] rounded-lg px-3.5 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-3">
            {hasConfiguredOpenDates && (
              <span className="inline-flex items-center gap-1.5 text-[#70472d] font-medium">
                <span className="w-3 h-3 rounded bg-[#e8ded8] border border-[#8c5e43] inline-block" />
                管理員開放可申請日
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-[#1b1c1c] font-medium">
              <span className="w-3 h-3 rounded bg-[#8c5e43] inline-block" />
              已選上課日
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#93000a] font-medium">
              <span className="w-3 h-3 rounded bg-[#ffdad6] border border-[#ba1a1a]/50 inline-block" />
              香港公眾假期／星期日
            </span>
            {restrictToOpenDates && hasConfiguredOpenDates && (
              <span className="inline-flex items-center gap-1.5 text-[#73594c]">
                <Lock className="w-3 h-3" />
                未開放日子暫不接受申請
              </span>
            )}
          </div>
          {hasConfiguredOpenDates && (
            <span className="text-[#73594c] tabular-nums">
              共 {openDateKeys.length} 個開放日
            </span>
          )}
        </div>

      {/* Calendar Grid */}
      <div className="bg-white border border-[#e0d8d3] rounded-lg p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={goPrevMonth}
            className="w-8 h-8 rounded-lg border border-[#e0d8d3] flex items-center justify-center text-[#51443d] hover:bg-[#f6f3f2] cursor-pointer"
            aria-label="上個月"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-serif font-medium text-[#1b1c1c] tabular-nums flex items-center gap-1.5">
            <CalendarIcon className="w-4 h-4 text-[#8c5e43]" />
            {viewYear} 年 {viewMonth + 1} 月（香港日曆）
          </span>
          <button
            type="button"
            onClick={goNextMonth}
            className="w-8 h-8 rounded-lg border border-[#e0d8d3] flex items-center justify-center text-[#51443d] hover:bg-[#f6f3f2] cursor-pointer"
            aria-label="下個月"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
          {WEEKDAY_HEADERS.map((w, idx) => (
            <div
              key={w}
              className={`text-[11px] font-medium py-1 ${
                idx === 0 ? 'text-[#ba1a1a]' : 'text-[#73594c]'
              }`}
            >
              {w}
            </div>
          ))}
          {Array.from({ length: firstDayOffset }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-14" />
          ))}
          {Array.from({ length: daysInMonth }, (_, idx) => {
            const day = idx + 1;
            const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
              day
            ).padStart(2, '0')}`;
            const selectedIdx = selectedDates.indexOf(iso);
            const isSelected = selectedIdx >= 0;
            const isToday = iso === todayIso;
            const openEntry = openDatesMap?.[iso];
            const dateSlots = resolveDateSlots(openEntry);
            const isOpenDay = Boolean(openEntry) && dateSlots.length > 0;
            const matchesSelectedSlot = !isOpenDay
              ? true
              : selectedStartTime && selectedEndTime
              ? isTimeRangeValidForDateSlots(selectedStartTime, selectedEndTime, dateSlots)
              : !selectedSlotId || dateSlots.some((s) => s.id === selectedSlotId);
            const isBlocked = restrictToOpenDates && hasConfiguredOpenDates && !isOpenDay;
            const isSunday = new Date(viewYear, viewMonth, day).getDay() === 0;
            const hkHoliday = getHkPublicHoliday(iso);
            const lunar = getHkLunarLabel(iso);

            const tooltipParts: string[] = [];
            if (hkHoliday) {
              tooltipParts.push(`香港公眾假期：${hkHoliday.name}`);
            }
            if (lunar.fullLabel) {
              tooltipParts.push(lunar.fullLabel);
            }
            if (isSelected) {
              tooltipParts.push(`第 ${selectedIdx + 1} 堂 (${iso}) - 點擊取消`);
            } else if (isOpenDay) {
              tooltipParts.push(
                `${iso} 開放申請（${dateSlots.map((s) => `${s.label} ${s.startTime}-${s.endTime}`).join('、')}）`
              );
              if (openEntry?.note) tooltipParts.push(`備註：${openEntry.note}`);
            } else if (isBlocked) {
              tooltipParts.push(`${iso} 尚未開放申請`);
            } else {
              tooltipParts.push(`選擇 ${iso}`);
            }

            return (
              <button
                key={iso}
                type="button"
                onClick={() => toggleDate(iso)}
                className={`h-14 rounded-lg text-xs font-medium tabular-nums relative flex flex-col items-center justify-center px-1 transition-colors ${
                  isSelected
                    ? 'bg-[#8c5e43] text-white cursor-pointer'
                    : isOpenDay
                    ? matchesSelectedSlot
                      ? hkHoliday
                        ? 'bg-[#f4e4de] border border-[#ba1a1a]/45 text-[#93000a] hover:bg-[#ffdad6]/60 cursor-pointer'
                        : 'bg-[#e8ded8]/65 border border-[#8c5e43]/60 text-[#70472d] hover:bg-[#e8ded8] cursor-pointer'
                      : 'bg-[#f6f3f2] border border-dashed border-[#8c5e43]/50 text-[#73594c] hover:bg-[#e8ded8]/60 cursor-pointer'
                    : isBlocked
                    ? hkHoliday
                      ? 'bg-[#fff5f4] text-[#ba1a1a]/55 border border-[#ba1a1a]/20 cursor-not-allowed'
                      : 'bg-[#fcf9f8] text-[#b8afa9] cursor-not-allowed'
                    : hkHoliday
                    ? 'bg-[#fff5f4] border border-[#ba1a1a]/35 text-[#93000a] hover:bg-[#ffdad6]/40 cursor-pointer'
                    : isToday
                    ? 'border border-[#8c5e43] text-[#70472d] bg-[#fcf9f8] hover:bg-[#e8ded8]/60 cursor-pointer'
                    : isSunday
                    ? 'text-[#ba1a1a] hover:bg-[#fff5f4] cursor-pointer'
                    : 'text-[#1b1c1c] hover:bg-[#f6f3f2] cursor-pointer'
                }`}
                title={tooltipParts.join(' · ')}
              >
                <span className="leading-none">{day}</span>
                {hkHoliday ? (
                  <span
                    className={`text-[9px] leading-none mt-1 truncate max-w-full ${
                      isSelected ? 'text-white/95' : 'text-[#93000a]'
                    }`}
                  >
                    {hkHoliday.shortName}
                  </span>
                ) : isOpenDay && !isSelected ? (
                  <span className="text-[9px] leading-none mt-1 opacity-85 truncate max-w-full">
                    {dateSlots.length}時段
                  </span>
                ) : lunar.shortLabel ? (
                  <span
                    className={`text-[9px] leading-none mt-1 truncate max-w-full ${
                      isSelected ? 'text-white/80' : 'opacity-60'
                    }`}
                  >
                    {lunar.shortLabel}
                  </span>
                ) : null}
                {isSelected && (
                  <span className="absolute top-0.5 right-1 text-[9px] leading-none opacity-90">
                    {selectedIdx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {limitHint && <p className="text-xs text-[#ba1a1a]">{limitHint}</p>}

      {/* Selected Dates Summary List */}
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-[#51443d]">
          已選上課日期詳細清單（共 {selectedDates.length} 日）
        </span>
        {selectedDates.length === 0 ? (
          <p className="text-xs text-[#73594c]">
            {hasConfiguredOpenDates
              ? '請於上方月曆點選標示「開放可申請」的上課日子。'
              : '尚未於月曆選取任何上課日子。'}
          </p>
        ) : (
          <div className="space-y-1.5">
            {selectedDates.map((iso, index) => {
              const entry = openDatesMap?.[iso];
              const dateSlots = resolveDateSlots(entry);
              return (
                <div
                  key={iso}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-[#e0d8d3] text-xs text-[#1b1c1c] tabular-nums"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[#8c5e43] font-medium">第 {index + 1} 堂</span>
                    <span className="font-medium">{formatDateWithWeekday(iso)}</span>
                    {entry && dateSlots.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#70472d] bg-[#f6f3f2] px-2 py-0.5 rounded border border-[#e0d8d3]">
                        <Clock className="w-3 h-3" />
                        開放：{dateSlots.map((s) => `${s.label} ${s.startTime}-${s.endTime}`).join(' / ')}
                      </span>
                    )}
                    {entry?.note && (
                      <span className="text-[11px] text-[#73594c]">· {entry.note}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleDate(iso)}
                    className="w-6 h-6 rounded hover:bg-[#ffdad6]/60 text-[#73594c] hover:text-[#93000a] flex items-center justify-center cursor-pointer"
                    aria-label={`移除 ${iso}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

