export interface HkHolidayInfo {
  date: string; // YYYY-MM-DD
  name: string; // Official gazetted Traditional Chinese name
  shortName: string; // Concise label for calendar cell display
  isSubstitute?: boolean;
}

// Official Hong Kong General Holidays (Gazetted by HKSAR Government) for 2025–2027
const HK_GAZETTED_HOLIDAYS_BY_DATE: Record<string, Omit<HkHolidayInfo, 'date'>> = {
  // 2025
  '2025-01-01': { name: '元旦', shortName: '元旦' },
  '2025-01-29': { name: '農曆年初一', shortName: '年初一' },
  '2025-01-30': { name: '農曆年初二', shortName: '年初二' },
  '2025-01-31': { name: '農曆年初三', shortName: '年初三' },
  '2025-04-04': { name: '清明節', shortName: '清明節' },
  '2025-04-18': { name: '耶穌受難節', shortName: '受難節' },
  '2025-04-19': { name: '耶穌受難節翌日', shortName: '受難節翌日' },
  '2025-04-21': { name: '復活節星期一', shortName: '復活節星期一' },
  '2025-05-01': { name: '勞動節', shortName: '勞動節' },
  '2025-05-05': { name: '佛誕', shortName: '佛誕' },
  '2025-05-31': { name: '端午節', shortName: '端午節' },
  '2025-07-01': { name: '香港特別行政區成立紀念日', shortName: '回歸紀念日' },
  '2025-10-01': { name: '國慶日', shortName: '國慶日' },
  '2025-10-07': { name: '中秋節翌日', shortName: '中秋節翌日' },
  '2025-10-29': { name: '重陽節', shortName: '重陽節' },
  '2025-12-25': { name: '聖誕節', shortName: '聖誕節' },
  '2025-12-26': { name: '聖誕節後第一個周日', shortName: '聖誕節翌日' },

  // 2026
  '2026-01-01': { name: '元旦', shortName: '元旦' },
  '2026-02-17': { name: '農曆年初一', shortName: '年初一' },
  '2026-02-18': { name: '農曆年初二', shortName: '年初二' },
  '2026-02-19': { name: '農曆年初三', shortName: '年初三' },
  '2026-04-03': { name: '耶穌受難節', shortName: '受難節' },
  '2026-04-04': { name: '耶穌受難節翌日', shortName: '受難節翌日' },
  '2026-04-06': { name: '清明節翌日（補假）', shortName: '清明節補假', isSubstitute: true },
  '2026-04-07': { name: '復活節星期一翌日（增補公眾假期）', shortName: '復活節補假', isSubstitute: true },
  '2026-05-01': { name: '勞動節', shortName: '勞動節' },
  '2026-05-25': { name: '佛誕翌日（補假）', shortName: '佛誕補假', isSubstitute: true },
  '2026-06-19': { name: '端午節', shortName: '端午節' },
  '2026-07-01': { name: '香港特別行政區成立紀念日', shortName: '回歸紀念日' },
  '2026-09-26': { name: '中秋節翌日', shortName: '中秋節翌日' },
  '2026-10-01': { name: '國慶日', shortName: '國慶日' },
  '2026-10-19': { name: '重陽節翌日（補假）', shortName: '重陽節補假', isSubstitute: true },
  '2026-12-25': { name: '聖誕節', shortName: '聖誕節' },
  '2026-12-26': { name: '聖誕節後第一個周日', shortName: '聖誕節翌日' },

  // 2027
  '2027-01-01': { name: '元旦', shortName: '元旦' },
  '2027-02-06': { name: '農曆年初一', shortName: '年初一' },
  '2027-02-08': { name: '農曆年初三', shortName: '年初三' },
  '2027-02-09': { name: '農曆年初四（補假）', shortName: '年初四補假', isSubstitute: true },
  '2027-03-26': { name: '耶穌受難節', shortName: '受難節' },
  '2027-03-27': { name: '耶穌受難節翌日', shortName: '受難節翌日' },
  '2027-03-29': { name: '復活節星期一', shortName: '復活節星期一' },
  '2027-04-05': { name: '清明節翌日（補假）', shortName: '清明節補假', isSubstitute: true },
  '2027-05-01': { name: '勞動節', shortName: '勞動節' },
  '2027-05-13': { name: '佛誕', shortName: '佛誕' },
  '2027-06-09': { name: '端午節', shortName: '端午節' },
  '2027-07-01': { name: '香港特別行政區成立紀念日', shortName: '回歸紀念日' },
  '2027-09-16': { name: '中秋節翌日', shortName: '中秋節翌日' },
  '2027-10-01': { name: '國慶日', shortName: '國慶日' },
  '2027-10-08': { name: '重陽節', shortName: '重陽節' },
  '2027-12-25': { name: '聖誕節', shortName: '聖誕節' },
  '2027-12-27': { name: '聖誕節後第一個周日（補假）', shortName: '聖誕節補假', isSubstitute: true },
};

const FIXED_HK_HOLIDAYS_MM_DD: Record<string, Omit<HkHolidayInfo, 'date'>> = {
  '01-01': { name: '元旦', shortName: '元旦' },
  '05-01': { name: '勞動節', shortName: '勞動節' },
  '07-01': { name: '香港特別行政區成立紀念日', shortName: '回歸紀念日' },
  '10-01': { name: '國慶日', shortName: '國慶日' },
  '12-25': { name: '聖誕節', shortName: '聖誕節' },
  '12-26': { name: '聖誕節後第一個周日', shortName: '聖誕節翌日' },
};

export function getHkPublicHoliday(isoDate: string): HkHolidayInfo | null {
  const exact = HK_GAZETTED_HOLIDAYS_BY_DATE[isoDate];
  if (exact) {
    return { date: isoDate, ...exact };
  }
  const year = Number(isoDate.slice(0, 4));
  if (year < 2025 || year > 2027) {
    const mmdd = isoDate.slice(5);
    const fixed = FIXED_HK_HOLIDAYS_MM_DD[mmdd];
    if (fixed) {
      return { date: isoDate, ...fixed };
    }
  }
  return null;
}

export function getHkPublicHolidaysForMonth(year: number, monthIndex: number): HkHolidayInfo[] {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const list: HkHolidayInfo[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${prefix}${String(d).padStart(2, '0')}`;
    const info = getHkPublicHoliday(iso);
    if (info) list.push(info);
  }
  return list;
}

const LUNAR_DAY_NAMES = [
  '',
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];

const lunarCache = new Map<string, { shortLabel: string; fullLabel: string }>();

let chineseCalendarFormatter: Intl.DateTimeFormat | null | undefined;

function getChineseFormatter(): Intl.DateTimeFormat | null {
  if (chineseCalendarFormatter !== undefined) return chineseCalendarFormatter;
  try {
    chineseCalendarFormatter = new Intl.DateTimeFormat('zh-HK-u-ca-chinese', {
      month: 'long',
      day: 'numeric',
    });
  } catch {
    chineseCalendarFormatter = null;
  }
  return chineseCalendarFormatter;
}

export function getHkLunarLabel(isoDate: string): { shortLabel: string; fullLabel: string } {
  const cached = lunarCache.get(isoDate);
  if (cached) return cached;

  const formatter = getChineseFormatter();
  if (!formatter) {
    const fallback = { shortLabel: '', fullLabel: '' };
    lunarCache.set(isoDate, fallback);
    return fallback;
  }

  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d, 12, 0, 0);
    const parts = formatter.formatToParts(dateObj);
    const monthPart = parts.find((p) => p.type === 'month')?.value || '';
    const dayRaw = parts.find((p) => p.type === 'day')?.value || '';
    const dayNum = Number(dayRaw.replace(/\D/g, ''));
    const lunarDay =
      dayNum >= 1 && dayNum <= 30 ? LUNAR_DAY_NAMES[dayNum] : dayRaw;

    // On the 1st of a lunar month, show month name (e.g. "十一月" or "正月") just like traditional HK calendars
    const cleanMonth = monthPart.replace(/^\d+月$/, monthPart);
    const shortLabel = dayNum === 1 && cleanMonth ? cleanMonth : lunarDay;
    const fullLabel = cleanMonth && lunarDay ? `農曆${cleanMonth}${lunarDay}` : lunarDay;

    const result = { shortLabel, fullLabel };
    lunarCache.set(isoDate, result);
    return result;
  } catch {
    const fallback = { shortLabel: '', fullLabel: '' };
    lunarCache.set(isoDate, fallback);
    return fallback;
  }
}
