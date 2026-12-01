export interface TimeRangeResult {
  minutes: number;
  durationLabel: string;
  fullDisplay: string;
  isValid: boolean;
}

export function calculateTimeRangeDisplay(
  startTime?: string,
  endTime?: string
): TimeRangeResult {
  if (!startTime || !endTime) {
    return { minutes: 0, durationLabel: '', fullDisplay: '', isValid: false };
  }
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if (
    Number.isNaN(sh) ||
    Number.isNaN(sm) ||
    Number.isNaN(eh) ||
    Number.isNaN(em)
  ) {
    return { minutes: 0, durationLabel: '', fullDisplay: '', isValid: false };
  }

  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  const diff = endTotal - startTotal;

  if (diff <= 0) {
    return {
      minutes: 0,
      durationLabel: '',
      fullDisplay: `${startTime}-${endTime} (請確認結束時間晚於開始時間)`,
      isValid: false,
    };
  }

  const hours = Math.floor(diff / 60);
  const mins = diff % 60;

  let durationLabel = '';
  if (hours > 0 && mins > 0) {
    durationLabel = `${hours} 小時 ${mins}分鐘`;
  } else if (hours > 0) {
    durationLabel = `${hours} 小時`;
  } else {
    durationLabel = `${mins}分鐘`;
  }

  return {
    minutes: diff,
    durationLabel,
    fullDisplay: `${startTime}-${endTime} (${durationLabel})`,
    isValid: true,
  };
}

const WEEKDAY_ZH = ['日', '一', '二', '三', '四', '五', '六'];

export function formatDateWithWeekday(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const wd = WEEKDAY_ZH[dt.getDay()] ?? '';
  return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}(${wd})`;
}

export function buildScheduleText(params: {
  sessionDates?: string[];
  totalSessions?: number;
  startTime?: string;
  endTime?: string;
  fallbackText?: string;
}): string {
  const dates = [...(params.sessionDates || [])].filter(Boolean).sort();
  const timeInfo = calculateTimeRangeDisplay(params.startTime, params.endTime);
  const count = params.totalSessions && params.totalSessions > 0 ? params.totalSessions : dates.length || 1;

  if (dates.length === 0) {
    if (timeInfo.isValid) {
      return `共 ${count} 堂 · ${timeInfo.fullDisplay}`;
    }
    return params.fallbackText || '';
  }

  const dateText = dates.map((d) => {
    const [, m, day] = d.split('-');
    return `${Number(m)}/${Number(day)}`;
  }).join('、');

  const parts = [`共 ${count} 堂`, `日期：${dateText}`];
  if (timeInfo.isValid) {
    parts.push(timeInfo.fullDisplay);
  }
  return parts.join(' · ').slice(0, 160);
}

export function timeStringToMinutes(timeStr?: string): number | null {
  if (!timeStr || !/^\d{1,2}:\d{2}$/.test(timeStr.trim())) return null;
  const [h, m] = timeStr.trim().split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function minutesToTimeString(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function isTimeRangeWithinSlot(
  startTime: string | undefined,
  endTime: string | undefined,
  slot: { startTime: string; endTime: string }
): boolean {
  const s = timeStringToMinutes(startTime);
  const e = timeStringToMinutes(endTime);
  const slotS = timeStringToMinutes(slot.startTime);
  const slotE = timeStringToMinutes(slot.endTime);
  if (s === null || e === null || slotS === null || slotE === null) return false;
  if (e <= s || slotE <= slotS) return false;
  return s >= slotS && e <= slotE;
}

export function mergeTimeSlots(
  slots: Array<{ startTime: string; endTime: string }>
): Array<{ start: number; end: number }> {
  const intervals = slots
    .map((slot) => ({
      start: timeStringToMinutes(slot.startTime),
      end: timeStringToMinutes(slot.endTime),
    }))
    .filter(
      (item): item is { start: number; end: number } =>
        item.start !== null && item.end !== null && item.end > item.start
    )
    .sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const iv of intervals) {
    const last = merged[merged.length - 1];
    if (!last || iv.start > last.end) {
      merged.push({ ...iv });
    } else {
      last.end = Math.max(last.end, iv.end);
    }
  }
  return merged;
}

export function isTimeRangeValidForDateSlots(
  startTime: string | undefined,
  endTime: string | undefined,
  dateSlots: Array<{ startTime: string; endTime: string }>
): boolean {
  const s = timeStringToMinutes(startTime);
  const e = timeStringToMinutes(endTime);
  if (s === null || e === null || e <= s) return false;
  if (dateSlots.length === 0) return false;
  const merged = mergeTimeSlots(dateSlots);
  return merged.some((iv) => s >= iv.start && e <= iv.end);
}

export function findContainingStudioSlot<
  T extends { id: string; startTime: string; endTime: string }
>(startTime: string | undefined, endTime: string | undefined, slots: T[]): T | undefined {
  const exact = slots.find((s) => s.startTime === startTime && s.endTime === endTime);
  if (exact) return exact;
  const containing = slots.filter((s) => isTimeRangeWithinSlot(startTime, endTime, s));
  if (containing.length === 0) return undefined;
  return [...containing].sort((a, b) => {
    const durA = (timeStringToMinutes(a.endTime) ?? 0) - (timeStringToMinutes(a.startTime) ?? 0);
    const durB = (timeStringToMinutes(b.endTime) ?? 0) - (timeStringToMinutes(b.startTime) ?? 0);
    return durA - durB;
  })[0];
}

