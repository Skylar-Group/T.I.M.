import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  DEFAULT_STUDIO_TIME_SLOTS,
  saveStudioOpenSchedule,
} from '../services/firestoreService';
import {
  Course,
  CourseApprovalStatus,
  OpenDateEntry,
  StudioOpenSchedule,
  StudioTimeSlot,
} from '../types/atelier';
import {
  calculateTimeRangeDisplay,
  formatDateWithWeekday,
} from '../utils/scheduleUtils';
import {
  getHkLunarLabel,
  getHkPublicHoliday,
  getHkPublicHolidaysForMonth,
} from '../utils/hkCalendar';

interface AdminOpenScheduleManagerProps {
  schedule: StudioOpenSchedule;
  adminName: string;
  courses?: Course[];
  onSaved: (updated: StudioOpenSchedule) => void;
}

const APPROVAL_STATUS_META: Record<
  CourseApprovalStatus,
  { label: string; className: string }
> = {
  pending_admin: {
    label: '待管理員審批',
    className: 'bg-[#ffdad6]/70 text-[#93000a] border-[#ba1a1a]/30',
  },
  pending_artisan_confirm: {
    label: '待職人最後確認',
    className: 'bg-[#e8ded8] text-[#70472d] border-[#8c5e43]/30',
  },
  artisan_confirmed: {
    label: '已確認待上架',
    className: 'bg-[#8c5e43]/15 text-[#70472d] border-[#8c5e43]/40',
  },
  approved: {
    label: '已批核上架',
    className: 'bg-[#edf5ee] text-[#285e34] border-[#285e34]/25',
  },
  rejected: {
    label: '已拒絕',
    className: 'bg-[#f6f3f2] text-[#73594c] border-[#e0d8d3]',
  },
};

function resolveCourseApprovalStatus(course: Course): CourseApprovalStatus {
  if (course.approvalStatus) return course.approvalStatus;
  return course.isVisible ? 'approved' : 'pending_admin';
}

interface MultiDateBatchRecord {
  id: string;
  dates: string[];
  slotLabels: string[];
  action: 'apply' | 'remove' | 'close';
  behavior?: 'merge' | 'replace';
  previousSnapshots: Record<string, OpenDateEntry | undefined>;
}

const WEEKDAY_HEADERS = ['日', '一', '二', '三', '四', '五', '六'];

export const AdminOpenScheduleManager: React.FC<AdminOpenScheduleManagerProps> = ({
  schedule,
  adminName,
  courses = [],
  onSaved,
}) => {
  const [draft, setDraft] = useState<StudioOpenSchedule>(schedule);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');

  // Calendar view state
  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [calendarSelectionMode, setCalendarSelectionMode] = useState<'inspect' | 'multi'>('inspect');
  const [multiSelectedDates, setMultiSelectedDates] = useState<string[]>([]);
  const [multiSlotIds, setMultiSlotIds] = useState<string[]>([]);
  const [multiApplyBehavior, setMultiApplyBehavior] = useState<'merge' | 'replace'>('merge');
  const [multiDateNote, setMultiDateNote] = useState('');
  const [multiBatchHistory, setMultiBatchHistory] = useState<MultiDateBatchRecord[]>([]);

  const coursesByDate = useMemo(() => {
    const map: Record<string, Course[]> = {};
    for (const course of courses) {
      for (const dateStr of course.sessionDates || []) {
        if (!map[dateStr]) map[dateStr] = [];
        map[dateStr].push(course);
      }
    }
    return map;
  }, [courses]);

  // New custom time slot form
  const [newSlotLabel, setNewSlotLabel] = useState('');
  const [newSlotStart, setNewSlotStart] = useState('10:00');
  const [newSlotEnd, setNewSlotEnd] = useState('13:00');
  const [newSlotNote, setNewSlotNote] = useState('');
  const [slotError, setSlotError] = useState('');

  useEffect(() => {
    setDraft(schedule);
    setDirty(false);
  }, [schedule]);

  const activeSlots = useMemo(
    () => draft.timeSlots.filter((s) => s.isActive),
    [draft.timeSlots]
  );

  const openDatesCount = useMemo(
    () => Object.keys(draft.openDates).length,
    [draft.openDates]
  );

  const currentMonthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const openInCurrentMonth = useMemo(
    () => Object.keys(draft.openDates).filter((d) => d.startsWith(currentMonthPrefix)).sort(),
    [draft.openDates, currentMonthPrefix]
  );
  const monthHolidays = useMemo(
    () => getHkPublicHolidaysForMonth(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();

  const updateDraft = (updater: (prev: StudioOpenSchedule) => StudioOpenSchedule) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
    setSaveFeedback('');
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

  const handleAddSlot = () => {
    setSlotError('');
    const label = newSlotLabel.trim();
    if (!label) {
      setSlotError('請輸入時段名稱（例如：早課時段、週末午後班）');
      return;
    }
    const calc = calculateTimeRangeDisplay(newSlotStart, newSlotEnd);
    if (!calc.isValid) {
      setSlotError('結束時間必須晚於開始時間');
      return;
    }
    if (draft.timeSlots.length >= 20) {
      setSlotError('最多可設定 20 組預設開課時段');
      return;
    }
    const id = `slot-${Date.now().toString(36)}`;
    const nextSlot: StudioTimeSlot = {
      id,
      label: label.slice(0, 40),
      startTime: newSlotStart,
      endTime: newSlotEnd,
      isActive: true,
      note: newSlotNote.trim().slice(0, 100),
    };
    updateDraft((prev) => ({
      ...prev,
      timeSlots: [...prev.timeSlots, nextSlot],
    }));
    setNewSlotLabel('');
    setNewSlotNote('');
  };

  const handleUpdateSlot = (slotId: string, patch: Partial<StudioTimeSlot>) => {
    updateDraft((prev) => ({
      ...prev,
      timeSlots: prev.timeSlots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
    }));
  };

  const handleRemoveSlot = (slotId: string) => {
    updateDraft((prev) => {
      const nextDates: Record<string, OpenDateEntry> = {};
      for (const [dateKey, entry] of Object.entries(prev.openDates)) {
        nextDates[dateKey] = {
          ...entry,
          slotIds: (entry.slotIds || []).filter((id) => id !== slotId),
        };
      }
      return {
        ...prev,
        timeSlots: prev.timeSlots.filter((s) => s.id !== slotId),
        openDates: nextDates,
      };
    });
  };

  const toggleDateOpen = (iso: string, forceOpen?: boolean) => {
    const defaultIds = activeSlots.map((s) => s.id);
    updateDraft((prev) => {
      const next = { ...prev.openDates };
      const exists = Boolean(next[iso]);
      const shouldOpen = forceOpen !== undefined ? forceOpen : !exists;
      if (shouldOpen) {
        if (!exists) {
          next[iso] = {
            slotIds: defaultIds,
            note: '',
          };
        }
      } else {
        delete next[iso];
      }
      return { ...prev, openDates: next };
    });
  };

  const handleDayClick = (iso: string) => {
    setSelectedDate(iso);
    if (calendarSelectionMode === 'multi') {
      setMultiSelectedDates((prev) =>
        prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso].sort()
      );
    }
  };

  const validMultiSlotIds = useMemo(
    () => multiSlotIds.filter((id) => activeSlots.some((s) => s.id === id)),
    [multiSlotIds, activeSlots]
  );

  const toggleMultiSlotId = (slotId: string) => {
    setMultiSlotIds((prev) =>
      prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId]
    );
  };

  const handleMultiSelectMonthPreset = (
    preset: 'weekends' | 'weekdays' | 'open_in_month' | 'hk_holidays' | 'clear'
  ) => {
    if (preset === 'clear') {
      setMultiSelectedDates([]);
      return;
    }
    const collected = new Set(multiSelectedDates);
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(
        2,
        '0'
      )}`;
      if (preset === 'open_in_month') {
        if (draft.openDates[iso]) collected.add(iso);
        continue;
      }
      if (preset === 'hk_holidays') {
        if (getHkPublicHoliday(iso)) collected.add(iso);
        continue;
      }
      if (iso < todayIso) continue;
      const dow = new Date(viewYear, viewMonth, day).getDay();
      const isWeekend = dow === 0 || dow === 6;
      if ((preset === 'weekends' && isWeekend) || (preset === 'weekdays' && !isWeekend)) {
        collected.add(iso);
      }
    }
    setMultiSelectedDates(Array.from(collected).sort());
  };

  const handleApplySlotToMultiDates = () => {
    if (multiSelectedDates.length === 0 || validMultiSlotIds.length === 0) return;
    const trimmedNote = multiDateNote.trim();
    const allActiveIds = activeSlots.map((s) => s.id);
    const appliedDates = [...multiSelectedDates];
    const previousSnapshots: Record<string, OpenDateEntry | undefined> = {};

    for (const iso of appliedDates) {
      const existing = draft.openDates[iso];
      previousSnapshots[iso] = existing
        ? { slotIds: [...(existing.slotIds || [])], note: existing.note }
        : undefined;
    }

    updateDraft((prev) => {
      const next = { ...prev.openDates };
      for (const iso of appliedDates) {
        const existing = next[iso];
        if (!existing) {
          next[iso] = {
            slotIds: [...validMultiSlotIds],
            note: trimmedNote,
          };
        } else if (multiApplyBehavior === 'replace') {
          next[iso] = {
            slotIds: [...validMultiSlotIds],
            note: trimmedNote || existing.note || '',
          };
        } else {
          const baseIds =
            existing.slotIds && existing.slotIds.length > 0 ? existing.slotIds : allActiveIds;
          const merged = Array.from(new Set([...baseIds, ...validMultiSlotIds]));
          next[iso] = {
            slotIds: merged,
            note: trimmedNote || existing.note || '',
          };
        }
      }
      return { ...prev, openDates: next };
    });

    const slotLabelList = activeSlots
      .filter((s) => validMultiSlotIds.includes(s.id))
      .map((s) => s.label);

    const nextGroupNumber = multiBatchHistory.length + 1;
    setMultiBatchHistory((prev) => [
      ...prev,
      {
        id: `batch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        dates: appliedDates,
        slotLabels: slotLabelList,
        action: 'apply',
        behavior: multiApplyBehavior,
        previousSnapshots,
      },
    ]);

    // Clear selected dates so the admin can immediately pick the next group of dates
    // while keeping the selected time slot(s) checked for repeating the same time slot!
    setMultiSelectedDates([]);

    setSaveFeedback(
      `第 ${nextGroupNumber} 組已套用（${appliedDates.length} 日 · ${slotLabelList.join('、')}）。現在可直接於月曆再選下一組日子以相同時段（或改選其他時段）開放！`
    );
  };

  const handleRemoveSlotFromMultiDates = () => {
    if (multiSelectedDates.length === 0 || validMultiSlotIds.length === 0) return;
    const allActiveIds = activeSlots.map((s) => s.id);
    const removeSet = new Set(validMultiSlotIds);
    const targetDates = [...multiSelectedDates];
    const previousSnapshots: Record<string, OpenDateEntry | undefined> = {};

    for (const iso of targetDates) {
      const existing = draft.openDates[iso];
      previousSnapshots[iso] = existing
        ? { slotIds: [...(existing.slotIds || [])], note: existing.note }
        : undefined;
    }

    updateDraft((prev) => {
      const next = { ...prev.openDates };
      for (const iso of targetDates) {
        const existing = next[iso];
        if (!existing) continue;
        const baseIds =
          existing.slotIds && existing.slotIds.length > 0 ? existing.slotIds : allActiveIds;
        const remaining = baseIds.filter((id) => !removeSet.has(id));
        if (remaining.length === 0) {
          delete next[iso];
        } else {
          next[iso] = {
            ...existing,
            slotIds: remaining,
          };
        }
      }
      return { ...prev, openDates: next };
    });

    const slotLabelList = activeSlots
      .filter((s) => validMultiSlotIds.includes(s.id))
      .map((s) => s.label);

    const nextGroupNumber = multiBatchHistory.length + 1;
    setMultiBatchHistory((prev) => [
      ...prev,
      {
        id: `batch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        dates: targetDates,
        slotLabels: slotLabelList,
        action: 'remove',
        previousSnapshots,
      },
    ]);
    setMultiSelectedDates([]);

    setSaveFeedback(
      `第 ${nextGroupNumber} 組已從 ${targetDates.length} 個日子移除勾選時段，您可繼續選取下一組日子。`
    );
  };

  const handleCloseMultiDates = () => {
    if (multiSelectedDates.length === 0) return;
    const targetDates = [...multiSelectedDates];
    const previousSnapshots: Record<string, OpenDateEntry | undefined> = {};

    for (const iso of targetDates) {
      const existing = draft.openDates[iso];
      previousSnapshots[iso] = existing
        ? { slotIds: [...(existing.slotIds || [])], note: existing.note }
        : undefined;
    }

    updateDraft((prev) => {
      const next = { ...prev.openDates };
      for (const iso of targetDates) {
        delete next[iso];
      }
      return { ...prev, openDates: next };
    });

    const nextGroupNumber = multiBatchHistory.length + 1;
    setMultiBatchHistory((prev) => [
      ...prev,
      {
        id: `batch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        dates: targetDates,
        slotLabels: ['整日關閉'],
        action: 'close',
        previousSnapshots,
      },
    ]);
    setMultiSelectedDates([]);
    setSaveFeedback(`第 ${nextGroupNumber} 組已關閉 ${targetDates.length} 個日子，您可繼續選取下一組日子。`);
  };

  const handleUndoBatchRecord = (batchId: string) => {
    const target = multiBatchHistory.find((b) => b.id === batchId);
    if (!target) return;

    updateDraft((prev) => {
      const next = { ...prev.openDates };
      for (const iso of target.dates) {
        const snapshot = target.previousSnapshots[iso];
        if (snapshot === undefined) {
          delete next[iso];
        } else {
          next[iso] = {
            slotIds: [...snapshot.slotIds],
            note: snapshot.note || '',
          };
        }
      }
      return { ...prev, openDates: next };
    });

    setMultiBatchHistory((prev) => prev.filter((b) => b.id !== batchId));
    setSaveFeedback(`已撤銷該組對 ${target.dates.length} 個日子的設定。`);
  };

  const handleBulkOpenMonth = (mode: 'weekends' | 'weekdays' | 'all_future' | 'clear') => {
    const defaultIds = activeSlots.map((s) => s.id);
    updateDraft((prev) => {
      const next = { ...prev.openDates };
      for (let day = 1; day <= daysInMonth; day++) {
        const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(
          2,
          '0'
        )}`;
        if (mode === 'clear') {
          delete next[iso];
          continue;
        }
        if (iso < todayIso) continue;
        const dow = new Date(viewYear, viewMonth, day).getDay();
        const isWeekend = dow === 0 || dow === 6;
        if (
          (mode === 'weekends' && isWeekend) ||
          (mode === 'weekdays' && !isWeekend) ||
          mode === 'all_future'
        ) {
          if (!next[iso]) {
            next[iso] = { slotIds: defaultIds, note: '' };
          }
        }
      }
      return { ...prev, openDates: next };
    });
  };

  const selectedEntry = draft.openDates[selectedDate];
  const selectedIsOpen = Boolean(selectedEntry);
  const selectedEffectiveSlotIds = useMemo(() => {
    if (!selectedEntry) return [];
    if (!selectedEntry.slotIds || selectedEntry.slotIds.length === 0) {
      return activeSlots.map((s) => s.id);
    }
    return selectedEntry.slotIds;
  }, [selectedEntry, activeSlots]);

  const toggleSlotOnSelectedDate = (slotId: string) => {
    if (!selectedEntry) return;
    const current = new Set(selectedEffectiveSlotIds);
    if (current.has(slotId)) {
      current.delete(slotId);
    } else {
      current.add(slotId);
    }
    updateDraft((prev) => ({
      ...prev,
      openDates: {
        ...prev.openDates,
        [selectedDate]: {
          ...selectedEntry,
          slotIds: Array.from(current),
        },
      },
    }));
  };

  const applySelectedDateConfigToMonth = () => {
    if (!selectedEntry) return;
    updateDraft((prev) => {
      const next = { ...prev.openDates };
      for (const dateKey of Object.keys(next)) {
        if (dateKey.startsWith(currentMonthPrefix)) {
          next[dateKey] = {
            slotIds: [...selectedEffectiveSlotIds],
            note: selectedEntry.note || '',
          };
        }
      }
      return { ...prev, openDates: next };
    });
    setSaveFeedback(`已將 ${selectedDate} 的時段與備註套用至本月所有已開放日期（記得按儲存）`);
  };

  const handleSaveSchedule = async () => {
    setSaving(true);
    setSaveFeedback('');
    try {
      const saved = await saveStudioOpenSchedule(draft, adminName);
      setDraft(saved);
      setDirty(false);
      setMultiBatchHistory([]);
      onSaved(saved);
      setSaveFeedback('已儲存開放開課月曆與時段設置！導師登入申請課程時將即時看到最新開放安排，您亦可繼續選取下一組日子設定。');
    } catch (err) {
      setSaveFeedback(
        `儲存失敗：${err instanceof Error ? err.message : '無法寫入雲端資料庫，請稍後再試'}`
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Save & Mode Strip */}
      <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 shadow-warm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-serif text-[#1b1c1c]">開放開課月曆及時段設置</h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#e8ded8] text-[#70472d] tabular-nums">
              已開放 {openDatesCount} 日 · {activeSlots.length} 組可用時段
            </span>
            {dirty && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#ffdad6] text-[#93000a]">
                尚有未儲存變更
              </span>
            )}
          </div>
          <p className="text-xs text-[#51443d]">
            管理員在此預先設定工坊開放給導師申請開班的日期與上課時段，導師填寫開班申請時即可一目了然並快速選取。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 px-3 h-10 rounded-lg bg-[#fcf9f8] border border-[#e0d8d3] text-xs text-[#51443d] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.restrictArtisanToOpenDates}
              onChange={(e) =>
                updateDraft((prev) => ({
                  ...prev,
                  restrictArtisanToOpenDates: e.target.checked,
                }))
              }
            />
            <span>
              {draft.restrictArtisanToOpenDates ? (
                <span className="inline-flex items-center gap-1 text-[#70472d] font-medium">
                  <Lock className="w-3.5 h-3.5" />
                  僅限導師申請已開放之日子及時段
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#51443d]">
                  <Unlock className="w-3.5 h-3.5" />
                  開放日子作優先指引（仍允許導師自訂）
                </span>
              )}
            </span>
          </label>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveSchedule()}
            className="inline-flex items-center gap-2 px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? '儲存至雲端中...' : '儲存月曆與時段設定'}
          </button>
        </div>
      </div>

      {saveFeedback && (
        <div
          className={`rounded-lg px-4 py-3 text-xs border ${
            saveFeedback.startsWith('儲存失敗')
              ? 'bg-[#ffdad6]/60 border-[#ba1a1a]/30 text-[#93000a]'
              : 'bg-[#e8ded8]/60 border-[#8c5e43]/40 text-[#70472d]'
          }`}
        >
          {saveFeedback}
        </div>
      )}

      {/* Section 1: Studio Open Time Slots Configuration */}
      <div className="bg-white border border-[#e0d8d3] rounded-lg p-6 shadow-warm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0d8d3] pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#8c5e43]" />
            <div>
              <h4 className="text-lg font-serif text-[#1b1c1c]">步驟 1：設置工坊開放開課時段</h4>
              <p className="text-xs text-[#51443d]">
                設定可供導師申請開班的開放時段區間（可設為全日或半日等長時段，導師申請時可於該區間內自訂較短的實際上課時間與時數）；停用後導師將不會看到該時段。
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateDraft((prev) => ({
                ...prev,
                timeSlots: DEFAULT_STUDIO_TIME_SLOTS,
              }))
            }
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e0d8d3] text-xs text-[#73594c] hover:bg-[#fcf9f8] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢復預設三組時段
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {draft.timeSlots.map((slot) => {
            const calc = calculateTimeRangeDisplay(slot.startTime, slot.endTime);
            return (
              <div
                key={slot.id}
                className={`rounded-lg border p-4 space-y-3 transition-colors ${
                  slot.isActive
                    ? 'bg-[#fcf9f8] border-[#8c5e43]/50'
                    : 'bg-[#f6f3f2]/60 border-[#e0d8d3] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={slot.label}
                    onChange={(e) => handleUpdateSlot(slot.id, { label: e.target.value })}
                    className="font-medium text-sm text-[#1b1c1c] bg-white border border-[#e0d8d3] rounded px-2.5 h-8 w-36 focus:outline-none focus:border-[#8c5e43]"
                    placeholder="時段名稱"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleUpdateSlot(slot.id, { isActive: !slot.isActive })}
                      className={`px-2.5 h-7 rounded-full text-[11px] font-medium cursor-pointer ${
                        slot.isActive
                          ? 'bg-[#8c5e43] text-white'
                          : 'bg-white border border-[#e0d8d3] text-[#73594c]'
                      }`}
                    >
                      {slot.isActive ? '開放中' : '已停用'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(slot.id)}
                      className="w-7 h-7 rounded border border-[#e0d8d3] bg-white text-[#ba1a1a] hover:bg-[#ffdad6]/40 flex items-center justify-center cursor-pointer"
                      title="刪除此時段"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#73594c]">開始時間</span>
                    <input
                      type="time"
                      value={slot.startTime}
                      onChange={(e) => handleUpdateSlot(slot.id, { startTime: e.target.value })}
                      className="w-full h-9 px-2.5 rounded bg-white border border-[#e0d8d3] text-xs tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#73594c]">結束時間</span>
                    <input
                      type="time"
                      value={slot.endTime}
                      onChange={(e) => handleUpdateSlot(slot.id, { endTime: e.target.value })}
                      className="w-full h-9 px-2.5 rounded bg-white border border-[#e0d8d3] text-xs tabular-nums"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px] text-[#70472d] tabular-nums">
                  <span>{calc.isValid ? calc.fullDisplay : '請確認結束時間'}</span>
                </div>

                <input
                  type="text"
                  value={slot.note || ''}
                  onChange={(e) => handleUpdateSlot(slot.id, { note: e.target.value })}
                  placeholder="時段說明／教室區域（選填）"
                  className="w-full h-8 px-2.5 rounded bg-white border border-[#e0d8d3] text-xs text-[#51443d]"
                />
              </div>
            );
          })}
        </div>

        {/* Add New Slot Bar */}
        <div className="bg-[#f6f3f2] border border-[#e0d8d3] rounded-lg p-4 space-y-3">
          <p className="text-xs font-medium text-[#51443d]">新增自訂開課時段</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#73594c]">時段名稱 *</span>
              <input
                type="text"
                value={newSlotLabel}
                onChange={(e) => setNewSlotLabel(e.target.value)}
                placeholder="例如：週末加開班"
                className="w-full h-9 px-3 rounded-lg bg-white border border-[#e0d8d3] text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#73594c]">開始時間 *</span>
              <input
                type="time"
                value={newSlotStart}
                onChange={(e) => setNewSlotStart(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-white border border-[#e0d8d3] text-xs tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#73594c]">結束時間 *</span>
              <input
                type="time"
                value={newSlotEnd}
                onChange={(e) => setNewSlotEnd(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-white border border-[#e0d8d3] text-xs tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#73594c]">說明備註（選填）</span>
              <input
                type="text"
                value={newSlotNote}
                onChange={(e) => setNewSlotNote(e.target.value)}
                placeholder="例如：含窯燒準備時間"
                className="w-full h-9 px-3 rounded-lg bg-white border border-[#e0d8d3] text-xs"
              />
            </label>
            <button
              type="button"
              onClick={handleAddSlot}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              加入開放時段
            </button>
          </div>
          {slotError && <p className="text-xs text-[#ba1a1a]">{slotError}</p>}
        </div>
      </div>

      {/* Section 2: Interactive Admin Open Calendar + Date Inspector */}
      <div className="bg-white border border-[#e0d8d3] rounded-lg p-6 shadow-warm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#e0d8d3] pb-3">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-[#8c5e43]" />
            <div>
              <h4 className="text-lg font-serif text-[#1b1c1c]">步驟 2：月曆查閱與開放日子設定</h4>
              <p className="text-xs text-[#51443d]">
                {calendarSelectionMode === 'inspect'
                  ? '點選月曆任意日期即可於右側查閱當日開放時段、備註與已排定課程；不會自動開關時段。'
                  : '多日同開模式：在月曆點選多個不同日期（支援跨月點選），再於右側選擇要同步開放的時段即可一鍵套用。'}
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-[#e0d8d3] bg-[#f6f3f2] p-1 gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setCalendarSelectionMode('inspect')}
              className={`px-3 h-8 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                calendarSelectionMode === 'inspect'
                  ? 'bg-white text-[#70472d] shadow-sm'
                  : 'text-[#51443d] hover:text-[#1b1c1c]'
              }`}
            >
              單日查閱模式
            </button>
            <button
              type="button"
              onClick={() => setCalendarSelectionMode('multi')}
              className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-md text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                calendarSelectionMode === 'multi'
                  ? 'bg-[#8c5e43] text-white shadow-sm'
                  : 'text-[#51443d] hover:text-[#1b1c1c]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              點選多日同開時段
              {multiSelectedDates.length > 0 ? ` (${multiSelectedDates.length})` : ''}
            </button>
          </div>
        </div>

        {/* Batch Month Toolbar */}
        {calendarSelectionMode === 'inspect' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#51443d] tabular-nums">
                {viewYear} 年 {viewMonth + 1} 月快速批量設定（僅套用今日及未來日子）：
              </span>
              <button
                type="button"
                onClick={() => handleBulkOpenMonth('weekends')}
                className="px-3 h-8 rounded-lg bg-white border border-[#e0d8d3] text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer"
              >
                + 開放本月週末（六、日）
              </button>
              <button
                type="button"
                onClick={() => handleBulkOpenMonth('weekdays')}
                className="px-3 h-8 rounded-lg bg-white border border-[#e0d8d3] text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer"
              >
                + 開放本月平日（一至五）
              </button>
              <button
                type="button"
                onClick={() => handleBulkOpenMonth('all_future')}
                className="px-3 h-8 rounded-lg bg-white border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/50 cursor-pointer"
              >
                + 全月開放
              </button>
              <button
                type="button"
                onClick={() => handleBulkOpenMonth('clear')}
                className="px-3 h-8 rounded-lg bg-white border border-[#ba1a1a]/30 text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer"
              >
                清除本月開放
              </button>
            </div>
            <span className="text-xs text-[#70472d] font-medium tabular-nums">
              本月已開放 {openInCurrentMonth.length} 天
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f6f3f2] border border-[#8c5e43]/35 rounded-lg p-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#70472d] tabular-nums">
                多日勾選輔助（{viewYear} 年 {viewMonth + 1} 月）：
              </span>
              <button
                type="button"
                onClick={() => handleMultiSelectMonthPreset('weekends')}
                className="px-3 h-8 rounded-lg bg-white border border-[#e0d8d3] text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer"
              >
                + 勾選本月週末
              </button>
              <button
                type="button"
                onClick={() => handleMultiSelectMonthPreset('weekdays')}
                className="px-3 h-8 rounded-lg bg-white border border-[#e0d8d3] text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer"
              >
                + 勾選本月平日
              </button>
              <button
                type="button"
                onClick={() => handleMultiSelectMonthPreset('open_in_month')}
                className="px-3 h-8 rounded-lg bg-white border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/50 cursor-pointer"
              >
                + 勾選本月已開放日子
              </button>
              {monthHolidays.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleMultiSelectMonthPreset('hk_holidays')}
                  className="px-3 h-8 rounded-lg bg-[#fff5f4] border border-[#ba1a1a]/35 text-[#93000a] hover:bg-[#ffdad6]/50 cursor-pointer"
                >
                  + 勾選本月公眾假期 ({monthHolidays.length})
                </button>
              )}
              {multiSelectedDates.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleMultiSelectMonthPreset('clear')}
                  className="px-3 h-8 rounded-lg bg-white border border-[#ba1a1a]/30 text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer"
                >
                  清空已勾選 ({multiSelectedDates.length})
                </button>
              )}
            </div>
            <span className="text-xs text-[#70472d] font-medium tabular-nums">
              已選 {multiSelectedDates.length} 天 · 本月已開放 {openInCurrentMonth.length} 天
            </span>
          </div>
        )}

        {/* Expanded Full-Width Monthly Grid + HK Holiday Legend */}
        <div className="space-y-6">
          <div className="w-full bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  className="w-9 h-9 rounded-lg bg-white border border-[#e0d8d3] flex items-center justify-center text-[#51443d] hover:bg-[#e8ded8]/50 cursor-pointer"
                  aria-label="上個月"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-lg font-serif font-medium text-[#1b1c1c] tabular-nums px-2">
                  {viewYear} 年 {viewMonth + 1} 月（香港日曆）
                </span>
                <button
                  type="button"
                  onClick={goNextMonth}
                  className="w-9 h-9 rounded-lg bg-white border border-[#e0d8d3] flex items-center justify-center text-[#51443d] hover:bg-[#e8ded8]/50 cursor-pointer"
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
                    className="px-2.5 h-8 rounded-lg bg-white border border-[#e0d8d3] text-xs text-[#70472d] hover:bg-[#e8ded8]/40 cursor-pointer"
                  >
                    回到本月
                  </button>
                )}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#51443d]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#ffdad6] border border-[#ba1a1a]/50 inline-block" />
                  <span className="text-[#93000a] font-medium">香港公眾假期／星期日</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#e8ded8] border border-[#8c5e43] inline-block" />
                  <span>已開放申請（顯示可開課時段）</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#8c5e43] inline-block" />
                  <span>{calendarSelectionMode === 'multi' ? '已勾選批次日期' : '目前查閱日期'}</span>
                </span>
              </div>
            </div>

            {/* Month HK Public Holidays Summary Strip */}
            <div className="bg-white border border-[#e0d8d3] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#93000a] shrink-0">本月香港公眾假期：</span>
              {monthHolidays.length === 0 ? (
                <span className="text-[#73594c]">
                  本月無額外法定節日公眾假期（星期日均為香港公眾假期）
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {monthHolidays.map((h) => (
                    <button
                      key={h.date}
                      type="button"
                      onClick={() => handleDayClick(h.date)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#fff5f4] border border-[#ba1a1a]/30 text-[#93000a] hover:bg-[#ffdad6]/60 cursor-pointer tabular-nums text-[11px]"
                      title={`點擊跳至查閱 ${h.date}（${h.name}）`}
                    >
                      <span className="font-medium">{h.date.slice(5).replace('-', '/')}</span>
                      <span>{h.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <p className="md:hidden text-[11px] text-[#73594c]">
              提示：手機畫面可左右滑動檢視完整週曆，點選日期可於下方設定開放時段。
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
                      : 'text-[#73594c]'
                  }`}
                >
                  {idx === 0 ? '日（公眾假期）' : w}
                </div>
              ))}
              {Array.from({ length: firstDayOffset }).map((_, idx) => (
                <div key={`empty-${idx}`} className="min-h-[120px]" />
              ))}
              {Array.from({ length: daysInMonth }, (_, idx) => {
                const day = idx + 1;
                const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
                  day
                ).padStart(2, '0')}`;
                const entry = draft.openDates[iso];
                const isOpen = Boolean(entry);
                const isFocused = selectedDate === iso;
                const isToday = iso === todayIso;
                const isPast = iso < todayIso;
                const dayOfWeek = new Date(viewYear, viewMonth, day).getDay();
                const isSunday = dayOfWeek === 0;
                const hkHoliday = getHkPublicHoliday(iso);
                const isHolidayOrSunday = isSunday || Boolean(hkHoliday);
                const lunar = getHkLunarLabel(iso);

                const effectiveIds = entry
                  ? entry.slotIds && entry.slotIds.length > 0
                    ? entry.slotIds
                    : activeSlots.map((s) => s.id)
                  : [];
                const slotsOnDay = activeSlots
                  .filter((s) => effectiveIds.includes(s.id))
                  .sort((a, b) => a.startTime.localeCompare(b.startTime));
                const coursesOnDay = coursesByDate[iso] || [];

                const isMultiSelected =
                  calendarSelectionMode === 'multi' && multiSelectedDates.includes(iso);
                const isHighlighted =
                  calendarSelectionMode === 'multi' ? isMultiSelected : isFocused;

                const isDarkFilled = isOpen && (isHighlighted || isMultiSelected);

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => handleDayClick(iso)}
                    title={
                      hkHoliday
                        ? `${iso} · 香港公眾假期：${hkHoliday.name}${lunar.fullLabel ? ` · ${lunar.fullLabel}` : ''}`
                        : `${iso}${lunar.fullLabel ? ` · ${lunar.fullLabel}` : ''}`
                    }
                    className={`min-h-[120px] rounded-lg p-2 text-left flex flex-col justify-start gap-1.5 transition-all cursor-pointer border ${
                      isMultiSelected
                        ? isOpen
                          ? 'bg-[#70472d] text-white border-[#70472d] ring-2 ring-[#8c5e43]/40'
                          : 'bg-[#fcf9f8] text-[#1b1c1c] border-[#8c5e43] ring-2 ring-[#8c5e43]/40'
                        : isOpen
                        ? isHighlighted
                          ? 'bg-[#8c5e43] text-white border-[#70472d] ring-2 ring-[#8c5e43]/30'
                          : hkHoliday
                          ? 'bg-[#f4e4de] text-[#1b1c1c] border-[#ba1a1a]/45 hover:bg-[#ebd5cd]'
                          : 'bg-[#e8ded8]/80 text-[#1b1c1c] border-[#8c5e43]/60 hover:bg-[#e8ded8]'
                        : isHighlighted
                        ? hkHoliday
                          ? 'bg-[#fff5f4] text-[#1b1c1c] border-[#ba1a1a] ring-2 ring-[#ba1a1a]/25'
                          : 'bg-white text-[#1b1c1c] border-[#8c5e43] ring-2 ring-[#8c5e43]/20'
                        : hkHoliday
                        ? isPast
                          ? 'bg-[#fff7f6]/70 text-[#8a6e6c] border-[#ba1a1a]/25 hover:bg-[#fff5f4]'
                          : 'bg-[#fff5f4] text-[#1b1c1c] border-[#ba1a1a]/35 hover:bg-[#ffdad6]/40'
                        : isPast
                        ? 'bg-[#f6f3f2]/70 text-[#8a807a] border-[#e0d8d3]/60 hover:bg-white'
                        : isSunday
                        ? 'bg-[#fdf8f7] text-[#1b1c1c] border-[#e0d8d3] hover:bg-[#fff5f4]'
                        : 'bg-white text-[#1b1c1c] border-[#e0d8d3] hover:bg-[#f6f3f2]'
                    }`}
                  >
                    <div className="flex items-start justify-between w-full gap-1">
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        <span
                          className={`text-sm font-semibold tabular-nums leading-none ${
                            isDarkFilled
                              ? 'text-white'
                              : isHolidayOrSunday
                              ? 'text-[#ba1a1a]'
                              : ''
                          } ${isToday && !isDarkFilled ? 'underline underline-offset-2' : ''}`}
                        >
                          {day}
                        </span>
                        {lunar.shortLabel && (
                          <span
                            className={`text-[10px] leading-none truncate ${
                              isDarkFilled
                                ? 'text-white/80'
                                : isHolidayOrSunday
                                ? 'text-[#ba1a1a]/80'
                                : 'text-[#8a807a]'
                            }`}
                          >
                            {lunar.shortLabel}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {isMultiSelected && (
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center ${
                              isOpen ? 'bg-white text-[#70472d]' : 'bg-[#8c5e43] text-white'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                        {isOpen && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded leading-none tabular-nums ${
                              isDarkFilled
                                ? 'bg-white/20 text-white'
                                : 'bg-white text-[#70472d] border border-[#8c5e43]/30'
                            }`}
                          >
                            開
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Hong Kong Public Holiday Ribbon */}
                    {hkHoliday && (
                      <div
                        className={`w-full rounded px-1.5 py-0.5 text-[10px] font-medium leading-tight truncate ${
                          isDarkFilled
                            ? 'bg-white/20 text-white border border-white/30'
                            : 'bg-[#ffdad6]/85 text-[#93000a] border border-[#ba1a1a]/30'
                        }`}
                      >
                        {hkHoliday.shortName}
                      </div>
                    )}

                    <div className="w-full flex-1 flex flex-col justify-between gap-1 overflow-hidden">
                      {isOpen ? (
                        <>
                          {slotsOnDay.length > 0 ? (
                            <div className="space-y-1 w-full">
                              {slotsOnDay.map((slot) => (
                                <div
                                  key={slot.id}
                                  title={`${slot.label}（${slot.startTime}-${slot.endTime}）`}
                                  className={`w-full rounded px-1.5 py-0.5 text-[10px] leading-tight flex items-center justify-between gap-1.5 overflow-hidden ${
                                    isDarkFilled
                                      ? 'bg-white/15 text-white'
                                      : 'bg-white/95 text-[#70472d] border border-[#8c5e43]/25'
                                  }`}
                                >
                                  <span className="tabular-nums font-medium shrink-0">
                                    {slot.startTime}-{slot.endTime}
                                  </span>
                                  <span className="truncate text-[10px] opacity-90">
                                    {slot.label}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p
                              className={`text-[10px] leading-tight tabular-nums ${
                                isDarkFilled ? 'text-white/90' : 'text-[#70472d]'
                              }`}
                            >
                              未選時段
                            </p>
                          )}
                          {coursesOnDay.length > 0 && (
                            <p
                              className={`text-[10px] leading-tight truncate tabular-nums pt-0.5 ${
                                isDarkFilled ? 'text-white/95' : 'text-[#51443d]'
                              }`}
                            >
                              已排 {coursesOnDay.length} 課
                            </p>
                          )}
                        </>
                      ) : (
                        <div className="mt-auto">
                          <p
                            className={`text-[10px] truncate tabular-nums ${
                              isMultiSelected
                                ? 'text-[#70472d] font-medium'
                                : coursesOnDay.length > 0
                                ? 'text-[#70472d]'
                                : hkHoliday
                                ? 'text-[#93000a]/75'
                                : 'text-[#9b908a]'
                            }`}
                          >
                            {isMultiSelected
                              ? '已勾選待套用'
                              : coursesOnDay.length > 0
                              ? `未開放 · ${coursesOnDay.length} 課`
                              : '未開放'}
                          </p>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
              </div>
            </div>
          </div>

          {/* Below-Calendar Panel: Selected Date Inspector OR Multi-Date Same-Slot Batch Panel */}
          <div className="w-full bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-5">
            {calendarSelectionMode === 'multi' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0d8d3] pb-3">
                    <div>
                      <p className="text-[11px] text-[#73594c] tabular-nums">
                        可連續分組設定 · 正在編輯第 {multiBatchHistory.length + 1} 組
                      </p>
                      <h5 className="text-lg font-serif text-[#1b1c1c] tabular-nums">
                        已點選 {multiSelectedDates.length} 個日子
                      </h5>
                    </div>
                    {multiSelectedDates.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMultiSelectedDates([])}
                        className="px-3 h-8 rounded-lg bg-white border border-[#e0d8d3] text-xs text-[#73594c] hover:bg-[#f6f3f2] cursor-pointer"
                      >
                        清空目前勾選
                      </button>
                    )}
                  </div>

                  {/* Selected Dates Preview */}
                  {multiSelectedDates.length === 0 ? (
                    <div className="bg-white border border-[#e0d8d3] rounded-lg p-4 text-xs text-[#51443d] leading-relaxed">
                      {multiBatchHistory.length > 0
                        ? '剛才該組日子已套用至月曆！請直接在上方月曆點選下一組不同日期，下方已保留您上次勾選的時段，亦可改選其他時段後再次提交。'
                        : '請在上方月曆點選一組想要開放相同時段的日期（點選僅勾選日子，可跨月份選取），接著於下方勾選時段並提交；提交後即可再選下一組日子重複操作。'}
                    </div>
                  ) : (
                    <div className="bg-white border border-[#e0d8d3] rounded-lg p-3 space-y-2">
                      <p className="text-[11px] font-medium text-[#73594c]">本組已選日期清單：</p>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {multiSelectedDates.map((iso) => {
                          const alreadyOpen = Boolean(draft.openDates[iso]);
                          const hol = getHkPublicHoliday(iso);
                          return (
                            <button
                              key={iso}
                              type="button"
                              onClick={() =>
                                setMultiSelectedDates((prev) => prev.filter((d) => d !== iso))
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] tabular-nums border cursor-pointer transition-colors ${
                                hol
                                  ? 'bg-[#fff5f4] border-[#ba1a1a]/35 text-[#93000a] hover:bg-[#ffdad6]/60'
                                  : alreadyOpen
                                  ? 'bg-[#e8ded8]/70 border-[#8c5e43]/40 text-[#70472d] hover:bg-[#e8ded8]'
                                  : 'bg-[#fcf9f8] border-[#e0d8d3] text-[#1b1c1c] hover:bg-[#f6f3f2]'
                              }`}
                              title="點擊移除此日期"
                            >
                              <span>{iso}</span>
                              {hol && <span className="text-[10px] font-medium">{hol.shortName}</span>}
                              <span className="text-[10px] opacity-75">
                                {alreadyOpen ? '已開' : '未開'}
                              </span>
                              <X className="w-3 h-3 opacity-70" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Slot Picker */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[#51443d]">
                        選擇此組日子要開放的時段（提交後將保留方便下一組沿用）：
                      </p>
                      {activeSlots.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setMultiSlotIds(
                              validMultiSlotIds.length === activeSlots.length
                                ? []
                                : activeSlots.map((s) => s.id)
                            )
                          }
                          className="text-[11px] text-[#70472d] hover:underline cursor-pointer shrink-0"
                        >
                          {validMultiSlotIds.length === activeSlots.length ? '取消全選' : '全選時段'}
                        </button>
                      )}
                    </div>

                    {activeSlots.length === 0 ? (
                      <p className="text-xs text-[#ba1a1a]">
                        尚未啟用任何工坊時段，請先於上方步驟 1 新增或啟用開課時段。
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activeSlots.map((slot) => {
                          const checked = validMultiSlotIds.includes(slot.id);
                          const calc = calculateTimeRangeDisplay(slot.startTime, slot.endTime);
                          return (
                            <label
                              key={slot.id}
                              className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-white border-[#8c5e43] text-[#1b1c1c]'
                                  : 'bg-[#f6f3f2]/60 border-[#e0d8d3] text-[#73594c]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleMultiSlotId(slot.id)}
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-medium truncate">{slot.label}</p>
                                  <p className="text-[11px] text-[#73594c] tabular-nums">
                                    {calc.isValid
                                      ? calc.fullDisplay
                                      : `${slot.startTime}-${slot.endTime}`}
                                  </p>
                                </div>
                              </div>
                              {checked && <Check className="w-4 h-4 text-[#8c5e43] shrink-0" />}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Merge vs Replace behavior */}
                  <div className="bg-white border border-[#e0d8d3] rounded-lg p-3 space-y-2">
                    <p className="text-[11px] font-medium text-[#51443d]">套用方式：</p>
                    <label className="flex items-start gap-2 text-xs text-[#1b1c1c] cursor-pointer">
                      <input
                        type="radio"
                        name="multiApplyBehavior"
                        checked={multiApplyBehavior === 'merge'}
                        onChange={() => setMultiApplyBehavior('merge')}
                        className="mt-0.5"
                      />
                      <span>
                        開放上述日子並<strong className="text-[#70472d]">追加</strong>
                        勾選時段（保留已開放日子原有時段，未開放日子僅開勾選時段）
                      </span>
                    </label>
                    <label className="flex items-start gap-2 text-xs text-[#1b1c1c] cursor-pointer">
                      <input
                        type="radio"
                        name="multiApplyBehavior"
                        checked={multiApplyBehavior === 'replace'}
                        onChange={() => setMultiApplyBehavior('replace')}
                        className="mt-0.5"
                      />
                      <span>
                        開啟上述日子並<strong className="text-[#70472d]">統一僅開放</strong>
                        勾選時段（覆蓋該日原有時段）
                      </span>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#51443d]">
                      本組日子備註（選填；留空則保留各日原有備註）
                    </span>
                    <input
                      type="text"
                      value={multiDateNote}
                      onChange={(e) => setMultiDateNote(e.target.value)}
                      placeholder="例如：本月週末加開指定教室時段..."
                      className="w-full h-9 px-3 rounded-lg bg-white border border-[#e0d8d3] text-xs"
                    />
                  </label>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={multiSelectedDates.length === 0 || validMultiSlotIds.length === 0}
                      onClick={handleApplySlotToMultiDates}
                      className="w-full h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed tabular-nums"
                    >
                      提交此組（{multiSelectedDates.length} 日）並繼續選下一組
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={multiSelectedDates.length === 0 || validMultiSlotIds.length === 0}
                        onClick={handleRemoveSlotFromMultiDates}
                        className="h-9 rounded-lg border border-[#e0d8d3] bg-white text-[11px] font-medium text-[#51443d] hover:bg-[#f6f3f2] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        從本組日子移除此時段
                      </button>
                      <button
                        type="button"
                        disabled={multiSelectedDates.length === 0}
                        onClick={handleCloseMultiDates}
                        className="h-9 rounded-lg border border-[#ba1a1a]/30 bg-white text-[11px] font-medium text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        關閉本組 {multiSelectedDates.length} 日
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right side of bottom panel in Multi mode: Batch Log + Selected Date Courses */}
                <div className="lg:col-span-5 space-y-4">
                  {multiBatchHistory.length > 0 && (
                    <div className="bg-white border border-[#8c5e43]/40 rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#70472d] tabular-nums">
                          已提交設定之分組（共 {multiBatchHistory.length} 組）
                        </span>
                        <span className="text-[11px] text-[#73594c]">尚待儲存至雲端</span>
                      </div>

                      <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                        {multiBatchHistory.map((batch, idx) => (
                          <div
                            key={batch.id}
                            className="rounded border border-[#e0d8d3] bg-[#fcf9f8] px-2.5 py-2 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-[#1b1c1c] tabular-nums">
                                第 {idx + 1} 組 · {batch.dates.length} 日 ·{' '}
                                {batch.action === 'apply'
                                  ? batch.behavior === 'replace'
                                    ? '僅開放'
                                    : '追加開放'
                                  : batch.action === 'remove'
                                  ? '移除時段'
                                  : '關閉'}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setMultiSelectedDates([...batch.dates])}
                                  className="text-[11px] text-[#70472d] hover:underline cursor-pointer"
                                >
                                  重選這組日子
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUndoBatchRecord(batch.id)}
                                  className="text-[11px] text-[#ba1a1a] hover:underline cursor-pointer"
                                >
                                  撤銷
                                </button>
                              </div>
                            </div>
                            <p className="text-[11px] text-[#51443d] truncate">
                              時段：{batch.slotLabels.join('、')}
                            </p>
                            <p className="text-[10px] text-[#73594c] tabular-nums truncate">
                              日期：{batch.dates.join('、')}
                            </p>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveSchedule()}
                        className="w-full inline-flex items-center justify-center gap-1.5 h-9 rounded-lg bg-[#70472d] text-white text-xs font-medium hover:bg-[#5e3b25] cursor-pointer disabled:opacity-50 tabular-nums"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {saving
                          ? '儲存至雲端中...'
                          : `立即儲存全部 ${multiBatchHistory.length} 組設定至雲端`}
                      </button>
                    </div>
                  )}

                  {/* Selected Date Scheduled / Pending Courses Inspection Card */}
                  <div className="bg-white border border-[#e0d8d3] rounded-lg p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#51443d] tabular-nums">
                        <BookOpen className="w-3.5 h-3.5 text-[#8c5e43]" />
                        {selectedDate} 課程排程查閱
                      </span>
                      <span className="text-[11px] text-[#73594c] tabular-nums">
                        共 {(coursesByDate[selectedDate] || []).length} 堂
                      </span>
                    </div>

                    {(coursesByDate[selectedDate] || []).length === 0 ? (
                      <p className="text-xs text-[#73594c]">當日尚無已排定或申請中之課程。</p>
                    ) : (
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                        {(coursesByDate[selectedDate] || []).map((course) => {
                          const statusKey = resolveCourseApprovalStatus(course);
                          const statusMeta = APPROVAL_STATUS_META[statusKey];
                          const timeDisplay =
                            course.startTime && course.endTime
                              ? `${course.startTime} - ${course.endTime}`
                              : course.duration || '未指定時段';

                          return (
                            <div
                              key={course.id}
                              className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-[#1b1c1c] truncate">
                                    {course.title}
                                  </p>
                                  <p className="text-[11px] text-[#73594c] truncate">
                                    導師：{course.artisanName}
                                    {course.category ? ` · ${course.category}` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded border text-[10px] font-medium shrink-0 ${statusMeta.className}`}
                                >
                                  {statusMeta.label}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#51443d] tabular-nums">
                                <span>時段：{timeDisplay}</span>
                                <span>
                                  報名：{course.enrolledCount} / {course.maxSeats} 名
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0d8d3] pb-3">
                    <div className="space-y-1">
                      <p className="text-[11px] text-[#73594c]">正在查閱／設定日期</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <h5 className="text-lg font-serif text-[#1b1c1c] tabular-nums">
                          {formatDateWithWeekday(selectedDate)}
                        </h5>
                        {(() => {
                          const selectedHoliday = getHkPublicHoliday(selectedDate);
                          const selectedLunar = getHkLunarLabel(selectedDate);
                          return (
                            <>
                              {selectedLunar.fullLabel && (
                                <span className="text-xs text-[#73594c]">
                                  {selectedLunar.fullLabel}
                                </span>
                              )}
                              {selectedHoliday && (
                                <span className="px-2 py-0.5 rounded bg-[#ffdad6] border border-[#ba1a1a]/35 text-[11px] font-medium text-[#93000a]">
                                  香港公眾假期：{selectedHoliday.name}
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleDateOpen(selectedDate)}
                      className={`px-4 h-9 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        selectedIsOpen
                          ? 'bg-[#8c5e43] text-white hover:bg-[#73594c]'
                          : 'bg-white border border-[#8c5e43] text-[#70472d] hover:bg-[#e8ded8]/50'
                      }`}
                    >
                      {selectedIsOpen ? '已開放（點擊關閉此日）' : '+ 開放此日期申請'}
                    </button>
                  </div>

                  {!selectedIsOpen ? (
                    <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 text-center space-y-3">
                      <p className="text-xs text-[#51443d] leading-relaxed">
                        此日期目前為「未開放申請」狀態。點擊上方按鈕開放後，即可勾選該日可供導師申請的時間段與教室備註。
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleDateOpen(selectedDate, true)}
                        className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        立即開放 {selectedDate}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-[#51443d]">
                          此日開放給導師選用的開課時段：
                        </p>
                        {activeSlots.length === 0 ? (
                          <p className="text-xs text-[#ba1a1a]">
                            尚未啟用任何工坊時段，請先於上方步驟 1 新增或啟用開課時段。
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {activeSlots.map((slot) => {
                              const checked = selectedEffectiveSlotIds.includes(slot.id);
                              const calc = calculateTimeRangeDisplay(slot.startTime, slot.endTime);
                              return (
                                <label
                                  key={slot.id}
                                  className={`flex items-center justify-between gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                                    checked
                                      ? 'bg-white border-[#8c5e43] text-[#1b1c1c]'
                                      : 'bg-[#f6f3f2]/60 border-[#e0d8d3] text-[#73594c]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleSlotOnSelectedDate(slot.id)}
                                    />
                                    <div className="min-w-0">
                                      <p className="text-xs font-medium truncate">{slot.label}</p>
                                      <p className="text-[11px] text-[#73594c] tabular-nums">
                                        {calc.isValid
                                          ? calc.fullDisplay
                                          : `${slot.startTime}-${slot.endTime}`}
                                      </p>
                                    </div>
                                  </div>
                                  {checked && <Check className="w-4 h-4 text-[#8c5e43] shrink-0" />}
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-[#51443d]">
                          該日工坊教室／特別安排備註（導師選擇此日時會顯示，選填）
                        </span>
                        <input
                          type="text"
                          value={selectedEntry?.note || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateDraft((prev) => ({
                              ...prev,
                              openDates: {
                                ...prev.openDates,
                                [selectedDate]: {
                                  ...(prev.openDates[selectedDate] || {
                                    slotIds: activeSlots.map((s) => s.id),
                                  }),
                                  note: val,
                                },
                              },
                            }));
                          }}
                          placeholder="例如：主拉坯教室開放、窯燒日暫不開放晚課..."
                          className="w-full h-10 px-3 rounded-lg bg-white border border-[#e0d8d3] text-xs"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={applySelectedDateConfigToMonth}
                        className="w-full h-9 rounded-lg border border-[#8c5e43] bg-white text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/40 cursor-pointer"
                      >
                        套用此日時段設定至本月其餘已開放日子（{openInCurrentMonth.length} 日）
                      </button>
                    </div>
                  )}
                </div>

                {/* Selected Date Scheduled / Pending Courses Inspection Card */}
                <div className="lg:col-span-5 bg-white border border-[#e0d8d3] rounded-lg p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 border-b border-[#e0d8d3] pb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#51443d]">
                      <BookOpen className="w-3.5 h-3.5 text-[#8c5e43]" />
                      當日課程排程查閱
                    </span>
                    <span className="text-[11px] text-[#73594c] tabular-nums">
                      共 {(coursesByDate[selectedDate] || []).length} 堂
                    </span>
                  </div>

                  {(coursesByDate[selectedDate] || []).length === 0 ? (
                    <div className="py-4 text-xs text-[#73594c]">
                      當日尚無已排定或申請中之課程。
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                      {(coursesByDate[selectedDate] || []).map((course) => {
                        const statusKey = resolveCourseApprovalStatus(course);
                        const statusMeta = APPROVAL_STATUS_META[statusKey];
                        const timeDisplay =
                          course.startTime && course.endTime
                            ? `${course.startTime} - ${course.endTime}`
                            : course.duration || '未指定時段';

                        return (
                          <div
                            key={course.id}
                            className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#1b1c1c] truncate">
                                  {course.title}
                                </p>
                                <p className="text-[11px] text-[#73594c] truncate">
                                  導師：{course.artisanName}
                                  {course.category ? ` · ${course.category}` : ''}
                                </p>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded border text-[10px] font-medium shrink-0 ${statusMeta.className}`}
                              >
                                {statusMeta.label}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#51443d] tabular-nums">
                              <span>時段：{timeDisplay}</span>
                              <span>
                                報名：{course.enrolledCount} / {course.maxSeats} 名
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
