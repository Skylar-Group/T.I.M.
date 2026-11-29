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

  const handleMultiSelectMonthPreset = (preset: 'weekends' | 'weekdays' | 'open_in_month' | 'clear') => {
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

    updateDraft((prev) => {
      const next = { ...prev.openDates };
      for (const iso of multiSelectedDates) {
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

    const slotNames = activeSlots
      .filter((s) => validMultiSlotIds.includes(s.id))
      .map((s) => s.label)
      .join('、');
    setSaveFeedback(
      `已將「${slotNames}」套用至所選 ${multiSelectedDates.length} 個日子（記得點擊右上角「儲存月曆與時段設定」寫入雲端）`
    );
  };

  const handleRemoveSlotFromMultiDates = () => {
    if (multiSelectedDates.length === 0 || validMultiSlotIds.length === 0) return;
    const allActiveIds = activeSlots.map((s) => s.id);
    const removeSet = new Set(validMultiSlotIds);

    updateDraft((prev) => {
      const next = { ...prev.openDates };
      for (const iso of multiSelectedDates) {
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

    setSaveFeedback(
      `已從所選 ${multiSelectedDates.length} 個日子移除勾選時段（若該日已無開放時段則自動設為未開放；記得按儲存）`
    );
  };

  const handleCloseMultiDates = () => {
    if (multiSelectedDates.length === 0) return;
    updateDraft((prev) => {
      const next = { ...prev.openDates };
      for (const iso of multiSelectedDates) {
        delete next[iso];
      }
      return { ...prev, openDates: next };
    });
    setSaveFeedback(`已關閉所選 ${multiSelectedDates.length} 個日子的開課申請（記得按儲存）`);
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
      onSaved(saved);
      setSaveFeedback('已儲存開放開課月曆與時段設置！導師登入申請課程時將即時看到最新開放安排。');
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
                設定可供導師申請開班的時間區間（例如早課、午課、晚課或自訂教室時段），停用後導師將不會看到該時段。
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

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Monthly Grid */}
          <div className="xl:col-span-7 bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={goPrevMonth}
                className="w-9 h-9 rounded-lg bg-white border border-[#e0d8d3] flex items-center justify-center text-[#51443d] hover:bg-[#e8ded8]/50 cursor-pointer"
                aria-label="上個月"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-base font-serif font-medium text-[#1b1c1c] tabular-nums">
                {viewYear} 年 {viewMonth + 1} 月
              </span>
              <button
                type="button"
                onClick={goNextMonth}
                className="w-9 h-9 rounded-lg bg-white border border-[#e0d8d3] flex items-center justify-center text-[#51443d] hover:bg-[#e8ded8]/50 cursor-pointer"
                aria-label="下個月"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center">
              {WEEKDAY_HEADERS.map((w) => (
                <div key={w} className="text-xs font-medium text-[#73594c] py-1">
                  {w}
                </div>
              ))}
              {Array.from({ length: firstDayOffset }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-16" />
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

                const effectiveIds = entry
                  ? entry.slotIds && entry.slotIds.length > 0
                    ? entry.slotIds
                    : activeSlots.map((s) => s.id)
                  : [];
                const slotsOnDay = activeSlots.filter((s) => effectiveIds.includes(s.id));
                const coursesOnDay = coursesByDate[iso] || [];

                const isMultiSelected =
                  calendarSelectionMode === 'multi' && multiSelectedDates.includes(iso);
                const isHighlighted =
                  calendarSelectionMode === 'multi' ? isMultiSelected : isFocused;

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => handleDayClick(iso)}
                    className={`h-16 rounded-lg p-1.5 text-left flex flex-col justify-between transition-all cursor-pointer border ${
                      isMultiSelected
                        ? isOpen
                          ? 'bg-[#70472d] text-white border-[#70472d] ring-2 ring-[#8c5e43]/40'
                          : 'bg-[#fcf9f8] text-[#1b1c1c] border-[#8c5e43] ring-2 ring-[#8c5e43]/40'
                        : isOpen
                        ? isHighlighted
                          ? 'bg-[#8c5e43] text-white border-[#70472d] ring-2 ring-[#8c5e43]/30'
                          : 'bg-[#e8ded8]/80 text-[#1b1c1c] border-[#8c5e43]/60 hover:bg-[#e8ded8]'
                        : isHighlighted
                        ? 'bg-white text-[#1b1c1c] border-[#8c5e43] ring-2 ring-[#8c5e43]/20'
                        : isPast
                        ? 'bg-[#f6f3f2]/70 text-[#8a807a] border-[#e0d8d3]/60 hover:bg-white'
                        : 'bg-white text-[#1b1c1c] border-[#e0d8d3] hover:bg-[#f6f3f2]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full gap-1">
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          isToday && !(isOpen && isHighlighted) && !(isMultiSelected && isOpen)
                            ? 'text-[#8c5e43] underline underline-offset-2'
                            : ''
                        }`}
                      >
                        {day}
                      </span>
                      <div className="flex items-center gap-1">
                        {isMultiSelected && (
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center ${
                              isOpen
                                ? 'bg-white text-[#70472d]'
                                : 'bg-[#8c5e43] text-white'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                        {isOpen && (
                          <span
                            className={`text-[10px] px-1.5 rounded tabular-nums ${
                              isHighlighted || isMultiSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-white text-[#70472d] border border-[#8c5e43]/30'
                            }`}
                          >
                            開
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="w-full overflow-hidden">
                      {isOpen ? (
                        <p
                          className={`text-[10px] leading-tight truncate tabular-nums ${
                            isHighlighted || isMultiSelected ? 'text-white/95' : 'text-[#70472d]'
                          }`}
                        >
                          {slotsOnDay.length > 0 ? `${slotsOnDay.length} 時段` : '未選時段'}
                          {coursesOnDay.length > 0 ? ` · ${coursesOnDay.length} 課` : ''}
                        </p>
                      ) : (
                        <p
                          className={`text-[10px] truncate tabular-nums ${
                            isMultiSelected
                              ? 'text-[#70472d] font-medium'
                              : coursesOnDay.length > 0
                              ? 'text-[#70472d]'
                              : 'text-[#9b908a]'
                          }`}
                        >
                          {isMultiSelected
                            ? '已勾選待套用'
                            : coursesOnDay.length > 0
                            ? `未開放 · ${coursesOnDay.length} 課`
                            : '未開放'}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Panel: Selected Date Inspector OR Multi-Date Same-Slot Batch Panel */}
          <div className="xl:col-span-5 bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-5 space-y-4">
            {calendarSelectionMode === 'multi' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0d8d3] pb-3">
                  <div>
                    <p className="text-[11px] text-[#73594c]">多日批次開放時段</p>
                    <h5 className="text-lg font-serif text-[#1b1c1c] tabular-nums">
                      已點選 {multiSelectedDates.length} 個不同日子
                    </h5>
                  </div>
                  {multiSelectedDates.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setMultiSelectedDates([])}
                      className="px-3 h-8 rounded-lg bg-white border border-[#e0d8d3] text-xs text-[#73594c] hover:bg-[#f6f3f2] cursor-pointer"
                    >
                      清空已選日子
                    </button>
                  )}
                </div>

                {/* Selected Dates Preview */}
                {multiSelectedDates.length === 0 ? (
                  <div className="bg-white border border-[#e0d8d3] rounded-lg p-4 text-xs text-[#51443d] leading-relaxed">
                    請在左側月曆點選多個想要開放相同時段的日期（點選僅勾選日子，可跨月份選取）。選好日子後，於下方選擇要同步開放的時段即可一次套用。
                  </div>
                ) : (
                  <div className="bg-white border border-[#e0d8d3] rounded-lg p-3 space-y-2">
                    <p className="text-[11px] font-medium text-[#73594c]">已選日期清單：</p>
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                      {multiSelectedDates.map((iso) => {
                        const alreadyOpen = Boolean(draft.openDates[iso]);
                        return (
                          <button
                            key={iso}
                            type="button"
                            onClick={() =>
                              setMultiSelectedDates((prev) => prev.filter((d) => d !== iso))
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] tabular-nums border cursor-pointer transition-colors ${
                              alreadyOpen
                                ? 'bg-[#e8ded8]/70 border-[#8c5e43]/40 text-[#70472d] hover:bg-[#e8ded8]'
                                : 'bg-[#fcf9f8] border-[#e0d8d3] text-[#1b1c1c] hover:bg-[#f6f3f2]'
                            }`}
                            title="點擊移除此日期"
                          >
                            <span>{iso}</span>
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
                      選擇要同步開放的同一個（或多組）時段：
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
                        className="text-[11px] text-[#70472d] hover:underline cursor-pointer"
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
                    <div className="space-y-2">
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
                                  {slot.note ? ` · ${slot.note}` : ''}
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
                    批次套用備註（選填；留空則保留各日原有備註）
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
                    同步開放所選時段至這 {multiSelectedDates.length} 個日子
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={multiSelectedDates.length === 0 || validMultiSlotIds.length === 0}
                      onClick={handleRemoveSlotFromMultiDates}
                      className="h-9 rounded-lg border border-[#e0d8d3] bg-white text-[11px] font-medium text-[#51443d] hover:bg-[#f6f3f2] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      從已選日子移除此時段
                    </button>
                    <button
                      type="button"
                      disabled={multiSelectedDates.length === 0}
                      onClick={handleCloseMultiDates}
                      className="h-9 rounded-lg border border-[#ba1a1a]/30 bg-white text-[11px] font-medium text-[#ba1a1a] hover:bg-[#ffdad6]/40 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      關閉這 {multiSelectedDates.length} 個日子
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0d8d3] pb-3">
                  <div>
                    <p className="text-[11px] text-[#73594c]">正在查閱／設定日期</p>
                    <h5 className="text-lg font-serif text-[#1b1c1c] tabular-nums">
                      {formatDateWithWeekday(selectedDate)}
                    </h5>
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
                        <div className="space-y-2">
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
                                      {slot.note ? ` · ${slot.note}` : ''}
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
              </>
            )}

            {/* Selected Date Scheduled / Pending Courses Inspection Card */}
            <div className="border-t border-[#e0d8d3] pt-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#51443d]">
                  <BookOpen className="w-3.5 h-3.5 text-[#8c5e43]" />
                  當日課程排程查閱
                </span>
                <span className="text-[11px] text-[#73594c] tabular-nums">
                  共 {(coursesByDate[selectedDate] || []).length} 堂
                </span>
              </div>

              {(coursesByDate[selectedDate] || []).length === 0 ? (
                <div className="bg-white border border-[#e0d8d3] rounded-lg px-3.5 py-3 text-xs text-[#73594c]">
                  當日尚無已排定或申請中之課程。
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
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
                        className="bg-white border border-[#e0d8d3] rounded-lg p-3 space-y-1.5"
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
      </div>
    </div>
  );
};
