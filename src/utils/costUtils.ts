import { Course } from '../types/atelier';

export interface CourseCostBreakdown {
  total: number;
  instructorFee: number;
  materialCost: number;
  hasSplit: boolean;
  isOverride: boolean;
}

/**
 * Resolves the effective per-session class cost / instructor pay for a course
 * (optionally for a specific session date YYYY-MM-DD), preserving full backward
 * compatibility with legacy records that only specify `instructorPayPerSession`.
 */
export function resolveCourseSessionCost(
  course: Partial<Course> | undefined | null,
  sessionDate?: string,
  fallbackArtisanDefault = 0
): CourseCostBreakdown {
  if (!course) {
    const safeDefault = Math.max(0, Number(fallbackArtisanDefault || 0));
    return {
      total: safeDefault,
      instructorFee: safeDefault,
      materialCost: 0,
      hasSplit: false,
      isOverride: false,
    };
  }

  const hasExplicitFee =
    typeof course.instructorFee === 'number' && Number.isFinite(course.instructorFee);
  const hasExplicitMaterial =
    typeof course.materialCost === 'number' && Number.isFinite(course.materialCost);
  const hasSplit = hasExplicitFee || hasExplicitMaterial;

  const baseFee = hasExplicitFee ? Math.max(0, Number(course.instructorFee)) : 0;
  const baseMaterial = hasExplicitMaterial ? Math.max(0, Number(course.materialCost)) : 0;
  const splitSum = baseFee + baseMaterial;

  const rawTotal =
    typeof course.instructorPayPerSession === 'number' &&
    Number.isFinite(course.instructorPayPerSession)
      ? Math.max(0, Number(course.instructorPayPerSession))
      : hasSplit
      ? splitSum
      : Math.max(0, Number(fallbackArtisanDefault || 0));

  const baseTotal = rawTotal > 0 ? rawTotal : hasSplit ? splitSum : Math.max(0, Number(fallbackArtisanDefault || 0));

  const hasDateOverride = Boolean(
    sessionDate &&
      course.sessionPayOverrides &&
      Object.prototype.hasOwnProperty.call(course.sessionPayOverrides, sessionDate) &&
      typeof course.sessionPayOverrides[sessionDate] === 'number' &&
      Number.isFinite(course.sessionPayOverrides[sessionDate])
  );

  if (hasDateOverride && sessionDate && course.sessionPayOverrides) {
    const overrideTotal = Math.max(0, Number(course.sessionPayOverrides[sessionDate]));
    const mat = hasSplit ? Math.min(baseMaterial, overrideTotal) : 0;
    const fee = Math.max(0, overrideTotal - mat);
    return {
      total: overrideTotal,
      instructorFee: fee,
      materialCost: mat,
      hasSplit,
      isOverride: true,
    };
  }

  return {
    total: baseTotal,
    instructorFee: hasSplit ? baseFee : baseTotal,
    materialCost: hasSplit ? baseMaterial : 0,
    hasSplit,
    isOverride: false,
  };
}

export function sanitizeSessionPayOverrides(
  raw?: Record<string, number> | null
): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [dateKey, amount] of Object.entries(raw).slice(0, 50)) {
    const cleanKey = String(dateKey).trim().slice(0, 20);
    const num = Number(amount);
    if (cleanKey && Number.isFinite(num) && num >= 0) {
      result[cleanKey] = num;
    }
  }
  return result;
}
