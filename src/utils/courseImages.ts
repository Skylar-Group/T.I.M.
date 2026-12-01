import { Course } from '../types/atelier';

export const MAX_COURSE_PHOTOS = 8;

export function resolveCourseImages(
  course?: Partial<Pick<Course, 'imageUrl' | 'imageUrls'>> | null
): string[] {
  if (!course) return [];
  const seen = new Set<string>();
  const list: string[] = [];

  if (Array.isArray(course.imageUrls)) {
    for (const raw of course.imageUrls) {
      const trimmed = typeof raw === 'string' ? raw.trim().slice(0, 300) : '';
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        list.push(trimmed);
        if (list.length >= MAX_COURSE_PHOTOS) break;
      }
    }
  }

  if (list.length === 0 && typeof course.imageUrl === 'string' && course.imageUrl.trim()) {
    list.push(course.imageUrl.trim().slice(0, 300));
  }

  return list;
}

export function sanitizeCourseImagesForWrite(
  imageUrls?: string[],
  fallbackImageUrl?: string
): { imageUrl: string; imageUrls: string[] } {
  const seen = new Set<string>();
  const clean: string[] = [];

  if (Array.isArray(imageUrls)) {
    for (const raw of imageUrls) {
      const trimmed = typeof raw === 'string' ? raw.trim().slice(0, 300) : '';
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        clean.push(trimmed);
        if (clean.length >= MAX_COURSE_PHOTOS) break;
      }
    }
  }

  if (clean.length === 0 && typeof fallbackImageUrl === 'string' && fallbackImageUrl.trim()) {
    clean.push(fallbackImageUrl.trim().slice(0, 300));
  }

  return {
    imageUrl: clean[0] || '',
    imageUrls: clean,
  };
}
