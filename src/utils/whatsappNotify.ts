import { Artisan, Course } from '../types/atelier';
import { resolveCourseSessionCost } from './costUtils';
import { formatDateWithWeekday } from './scheduleUtils';

export function normalizeWhatsappDigits(rawPhone?: string): string {
  const raw = String(rawPhone || '').trim();
  if (!raw) return '';
  const digitsOnly = raw.replace(/\D/g, '');
  if (digitsOnly.length < 8) return '';
  // Standard Hong Kong 8-digit mobile/landline number
  if (digitsOnly.length === 8) {
    return `852${digitsOnly}`;
  }
  return digitsOnly;
}

export function buildWhatsappLink(rawPhone: string | undefined, message: string): string | null {
  const digits = normalizeWhatsappDigits(rawPhone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildArtisanRegisterWhatsappMsg(
  brandName: string | undefined,
  artisan: Pick<Artisan, 'name' | 'phone' | 'specialty' | 'yearsExperience' | 'defaultSessionPay'>
): string {
  const brand = brandName?.trim() || '存心・傳意 工坊';
  return [
    `【${brand}｜新職人登記通知】`,
    `職人姓名：${artisan.name}`,
    `聯絡電話：${artisan.phone || '未填寫'}`,
    `工藝專長：${artisan.specialty || '未填寫'}`,
    `資歷年數：${artisan.yearsExperience ?? 0} 年`,
    (artisan.defaultSessionPay ?? 0) > 0
      ? `預設課堂成本：HK$ ${(artisan.defaultSessionPay ?? 0).toLocaleString()} / 堂`
      : null,
    '已於系統完成職人登記，請管理員於後台「導師資料管理」審核公開簡介，謝謝！',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildCourseProposalWhatsappMsg(
  brandName: string | undefined,
  artisan: Pick<Artisan, 'name' | 'phone'>,
  course: Partial<Course>,
  isRevision: boolean
): string {
  const brand = brandName?.trim() || '存心・傳意 工坊';
  const sortedDates = [...(course.sessionDates || [])].filter(Boolean).sort();
  const dateDisplay =
    sortedDates.length > 0
      ? sortedDates.map(formatDateWithWeekday).join('、')
      : course.scheduleText || '待定';
  const cost = resolveCourseSessionCost(course);

  return [
    `【${brand}｜${isRevision ? '課程方案更新送審通知' : '新開班申請通知'}】`,
    `授課職人：${artisan.name}（${artisan.phone || '未留電話'}）`,
    `課程名稱：${course.title || '未命名課程'}`,
    `工藝分類：${course.category || '-'} · ${course.level || '-'}`,
    `申請日期：${dateDisplay}（共 ${course.totalSessions || sortedDates.length || 1} 堂）`,
    `上課時段：${course.duration || `${course.startTime || ''}-${course.endTime || ''}`}`,
    `課堂成本：HK$ ${cost.total.toLocaleString()} / 堂 · 名額 ${course.maxSeats ?? 6} 人`,
    '已送交管理員審批，請於後台檢視並批核排期，謝謝！',
  ].join('\n');
}

export function buildCourseConfirmWhatsappMsg(
  brandName: string | undefined,
  artisan: Pick<Artisan, 'name' | 'phone'>,
  course: Course
): string {
  const brand = brandName?.trim() || '存心・傳意 工坊';
  const sortedDates = [...(course.sessionDates || [])].filter(Boolean).sort();
  const dateDisplay =
    sortedDates.length > 0
      ? sortedDates.map(formatDateWithWeekday).join('、')
      : course.scheduleText || '待定';
  const cost = resolveCourseSessionCost(course);

  return [
    `【${brand}｜職人最後確認・待上架通知】`,
    `授課職人：${artisan.name}（${artisan.phone || '未留電話'}）`,
    `課程名稱：${course.title}`,
    `確認日期：${dateDisplay}（共 ${course.totalSessions || sortedDates.length || 1} 堂）`,
    `上課時段：${course.duration}`,
    `課堂成本：HK$ ${cost.total.toLocaleString()} / 堂`,
    '職人已核對無誤並完成最後確認，請管理員設定對外學費並安排正式上架，謝謝！',
  ].join('\n');
}

export function buildGeneralInquiryWhatsappMsg(
  brandName: string | undefined,
  options?: { pageLabel?: string; courseTitle?: string; category?: string }
): string {
  const brand = brandName?.trim() || '存心・傳意 工坊';
  if (options?.courseTitle) {
    return [
      `你好，我想查詢【${brand}】體驗課程：`,
      `課程名稱：${options.courseTitle}${options.category ? `（${options.category}）` : ''}`,
      '請問最新上課日期、餘額或報名詳情如何？謝謝！',
    ].join('\n');
  }
  return [
    `你好，我想查詢【${brand}】的手作體驗課程／預約詳情。`,
    options?.pageLabel ? `目前瀏覽頁面：${options.pageLabel}` : null,
    '請問有什麼課程或時段可以安排？謝謝！',
  ]
    .filter(Boolean)
    .join('\n');
}

