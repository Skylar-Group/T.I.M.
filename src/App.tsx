/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  DEFAULT_ARTISANS,
  DEFAULT_COURSES,
  DEFAULT_GALLERY,
  DEFAULT_SITE_CONTENT,
} from './data/defaultSeed';
import { auth, SUPER_ADMIN_EMAIL } from './lib/firebase';
import {
  fetchArtisans,
  fetchCourses,
  fetchGalleryWorks,
  fetchSiteContent,
  seedDatabaseIfEmpty,
} from './services/firestoreService';
import {
  Artisan,
  Course,
  GalleryWork,
  isFieldVisible,
  Member,
  PublicPageKey,
  SiteContent,
} from './types/atelier';
import { MessageCircle } from 'lucide-react';
import { buildGeneralInquiryWhatsappMsg, buildWhatsappLink } from './utils/whatsappNotify';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MediaImage } from './components/MediaImage';
import { Navbar } from './components/Navbar';
import { StorefrontPages } from './components/StorefrontPages';
import { EnrollmentModal } from './components/EnrollmentModal';
import { MemberCenter } from './components/MemberCenter';
import { AdminConsole } from './components/AdminConsole';
import { ArtisanPortal } from './components/ArtisanPortal';

const SITE_CONTENT_CACHE_KEY = 'atelier_cached_site_content_v1';

function readCachedSiteContent(): SiteContent | null {
  try {
    const raw = window.localStorage.getItem(SITE_CONTENT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SiteContent>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.brandName !== 'string') {
      return null;
    }
    return {
      ...DEFAULT_SITE_CONTENT,
      ...parsed,
      maxNavItems: Math.min(
        12,
        Math.max(1, Math.round(Number(parsed.maxNavItems ?? DEFAULT_SITE_CONTENT.maxNavItems ?? 5)) || 5)
      ),
      hero: {
        ...DEFAULT_SITE_CONTENT.hero,
        ...(parsed.hero || {}),
      },
      contactSection: {
        ...DEFAULT_SITE_CONTENT.contactSection,
        ...(parsed.contactSection || {}),
        adminNotifyWhatsapp:
          parsed.contactSection?.adminNotifyWhatsapp !== undefined
            ? String(parsed.contactSection.adminNotifyWhatsapp).trim()
            : DEFAULT_SITE_CONTENT.contactSection.adminNotifyWhatsapp,
      },
      footer: {
        ...DEFAULT_SITE_CONTENT.footer,
        ...(parsed.footer || {}),
      },
    };
  } catch {
    return null;
  }
}

function writeCachedSiteContent(content: SiteContent): void {
  try {
    window.localStorage.setItem(SITE_CONTENT_CACHE_KEY, JSON.stringify(content));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function AtelierApp() {
  const [initialCachedContent] = useState<SiteContent | null>(() => readCachedSiteContent());
  const [currentPage, setCurrentPage] = useState<PublicPageKey | 'course-detail' | 'admin' | 'artisan'>('home');
  const [siteContent, setSiteContent] = useState<SiteContent>(
    initialCachedContent || DEFAULT_SITE_CONTENT
  );
  const [courses, setCourses] = useState<Course[]>(
    DEFAULT_COURSES.map((c, idx) => ({ ...c, id: `seed-course-${idx + 1}` }))
  );
  const [artisans, setArtisans] = useState<Artisan[]>(
    DEFAULT_ARTISANS.map((a, idx) => ({ ...a, id: `seed-artisan-${idx + 1}` }))
  );
  const [galleryWorks, setGalleryWorks] = useState<GalleryWork[]>(
    DEFAULT_GALLERY.map((g, idx) => ({ ...g, id: `seed-gallery-${idx + 1}` }))
  );

  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [bookingCourse, setBookingCourse] = useState<Course | null>(null);
  const [activeMember, setActiveMember] = useState<Member | null>(null);
  const [activeArtisan, setActiveArtisan] = useState<Artisan | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [contentHydrated, setContentHydrated] = useState(Boolean(initialCachedContent));

  const loadPublicData = useCallback(async () => {
    try {
      const [content, crs, arts, gal] = await Promise.all([
        fetchSiteContent(),
        fetchCourses(),
        fetchArtisans(),
        fetchGalleryWorks(),
      ]);
      setSiteContent(content);
      writeCachedSiteContent(content);
      if (crs.length > 0) setCourses(crs);
      if (arts.length > 0) setArtisans(arts);
      if (gal.length > 0) setGalleryWorks(gal);
    } catch (err) {
      console.warn('Using default storefront content until Firestore is seeded:', err);
    } finally {
      setContentHydrated(true);
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseReady(Boolean(user));
      if (user && user.email === SUPER_ADMIN_EMAIL && user.emailVerified) {
        await seedDatabaseIfEmpty();
        await loadPublicData();
      }
    });
    return () => unsub();
  }, [loadPublicData]);

  useEffect(() => {
    if (!contentHydrated) return;
    const customTitle = siteContent.footer?.browserTabTitle?.trim();
    const resolvedTitle = customTitle || siteContent.brandName?.trim();
    if (!resolvedTitle) return;
    document.title = resolvedTitle;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', resolvedTitle);
    }
  }, [contentHydrated, siteContent.brandName, siteContent.footer?.browserTabTitle]);

  const handleNavigate = (page: PublicPageKey | 'admin' | 'artisan') => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const PAGE_INQUIRY_LABELS: Record<Exclude<typeof currentPage, 'admin'>, string> = {
    home: '工坊首頁',
    courses: '體驗課程總覽',
    'course-detail': '課程詳細介紹',
    gallery: '作品藝廊',
    artisans: '駐店職人介紹',
    contact: '聯絡與預約頁面',
    member: '會員中心',
    artisan: '職人專區（導師工作台）',
  };

  const globalWhatsappHref = buildWhatsappLink(
    siteContent.contactSection.adminNotifyWhatsapp || '68226630',
    buildGeneralInquiryWhatsappMsg(
      siteContent.brandName,
      currentPage === 'course-detail' && selectedCourse
        ? {
            pageLabel: PAGE_INQUIRY_LABELS['course-detail'],
            courseTitle: selectedCourse.title,
            category: selectedCourse.category,
          }
        : {
            pageLabel:
              currentPage !== 'admin' ? PAGE_INQUIRY_LABELS[currentPage] : '工坊系統',
          }
    )
  );

  if (currentPage === 'admin') {
    return (
      <>
        <AdminConsole
          siteContent={siteContent}
          onSiteContentChange={(updated) => {
            setSiteContent(updated);
            writeCachedSiteContent(updated);
            setContentHydrated(true);
          }}
          onCatalogRefresh={loadPublicData}
          onExitToStorefront={() => handleNavigate('home')}
        />
        {globalWhatsappHref && (
          <a
            href={globalWhatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp 一鍵聯絡查詢"
            className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#fcf9f8]/95 backdrop-blur-sm border border-[#d8cec8] text-[#51443d] text-xs font-medium shadow-warm hover:border-[#8c5e43] hover:text-[#70472d] hover:bg-white transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#8c5e43] shrink-0" />
            <span className="sm:hidden">WhatsApp</span>
            <span className="hidden sm:inline">WhatsApp 查詢</span>
          </a>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#fcf9f8] text-[#1b1c1c]">
      <Navbar
        siteContent={siteContent}
        isBrandHydrated={contentHydrated}
        currentPage={currentPage}
        onNavigate={handleNavigate}
        unreadNotifications={unreadNotifications}
        memberName={activeMember?.name}
      />

      <main className="flex-1">
        {currentPage === 'member' ? (
          <MemberCenter
            activeMember={activeMember}
            siteContent={siteContent}
            firebaseReady={firebaseReady}
            onMemberLogin={(member) => setActiveMember(member)}
            onMemberLogout={() => {
              setActiveMember(null);
              setUnreadNotifications(0);
            }}
            onNotificationsChange={setUnreadNotifications}
            onOpenAdmin={() => handleNavigate('admin')}
            onOpenArtisanPortal={() => handleNavigate('artisan')}
          />
        ) : currentPage === 'artisan' ? (
          <ArtisanPortal
            activeArtisan={activeArtisan}
            brandName={siteContent.brandName}
            adminNotifyWhatsapp={siteContent.contactSection.adminNotifyWhatsapp}
            onArtisanLogin={(art) => setActiveArtisan(art)}
            onArtisanLogout={() => setActiveArtisan(null)}
            onExitToStorefront={() => handleNavigate('home')}
            onCatalogRefresh={loadPublicData}
          />
        ) : (
          <StorefrontPages
            page={currentPage}
            siteContent={siteContent}
            courses={courses}
            artisans={artisans}
            galleryWorks={galleryWorks}
            selectedCourse={selectedCourse}
            onNavigate={handleNavigate}
            onSelectCourse={(course) => {
              setSelectedCourse(course);
              setCurrentPage('course-detail');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onBookCourse={(course) => setBookingCourse(course)}
            onOpenArtisanPortal={() => handleNavigate('artisan')}
            firebaseReady={firebaseReady}
          />
        )}
      </main>

      {siteContent.footer.isVisible && (
        <footer className="bg-[#f6f3f2] border-t border-[#e0d8d3] mt-12">
          <div className="max-w-[1280px] mx-auto px-5 md:px-12 py-12 flex flex-col md:flex-row justify-between gap-8">
            <div className="space-y-2 max-w-md">
              {contentHydrated &&
                (siteContent.brandVisible || (siteContent.brandLogoVisible && siteContent.brandLogoUrl)) && (
                  <div className="flex items-center gap-2.5">
                    {siteContent.brandLogoVisible && siteContent.brandLogoUrl && (
                      <MediaImage
                        src={siteContent.brandLogoUrl}
                        alt={siteContent.brandName || '品牌標誌'}
                        className="h-12 w-auto max-w-[140px] object-contain shrink-0"
                      />
                    )}
                    {siteContent.brandVisible && (
                      <p className="text-lg font-serif text-[#1b1c1c]">{siteContent.brandName}</p>
                    )}
                  </div>
                )}
              {isFieldVisible(siteContent.footer.fieldVisibility, 'tagline') &&
                siteContent.footer.tagline && (
                  <p className="text-sm text-[#51443d] leading-relaxed whitespace-pre-line">
                    {siteContent.footer.tagline}
                  </p>
                )}
              {isFieldVisible(siteContent.footer.fieldVisibility, 'addressLine') &&
                siteContent.footer.addressLine && (
                  <p className="text-xs text-[#73594c] leading-relaxed whitespace-pre-line">
                    {siteContent.footer.addressLine}
                  </p>
                )}
            </div>

            <div className="flex flex-col sm:items-end justify-between gap-4">
              <div className="flex flex-wrap gap-5 text-xs font-medium text-[#73594c]">
                <button
                  type="button"
                  onClick={() => handleNavigate('courses')}
                  className="hover:text-[#70472d] cursor-pointer"
                >
                  體驗課程
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('gallery')}
                  className="hover:text-[#70472d] cursor-pointer"
                >
                  作品藝廊
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('contact')}
                  className="hover:text-[#70472d] cursor-pointer"
                >
                  聯絡預約
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('member')}
                  className="hover:text-[#70472d] cursor-pointer"
                >
                  會員中心
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('artisan')}
                  className="hover:text-[#70472d] cursor-pointer"
                >
                  職人專區（導師登入）
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('admin')}
                  className="hover:text-[#70472d] underline underline-offset-4 cursor-pointer"
                >
                  管理員後台
                </button>
                {globalWhatsappHref && (
                  <a
                    href={globalWhatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#73594c] hover:text-[#70472d] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#8c5e43]" />
                    WhatsApp 查詢
                  </a>
                )}
              </div>
              {isFieldVisible(siteContent.footer.fieldVisibility, 'copyrightText') &&
                siteContent.footer.copyrightText && (
                  <p className="text-xs text-[#51443d] whitespace-pre-line">
                    {siteContent.footer.copyrightText}
                  </p>
                )}
            </div>
          </div>
        </footer>
      )}

      {bookingCourse && (
        <EnrollmentModal
          course={bookingCourse}
          siteContent={siteContent}
          activeMember={activeMember}
          firebaseReady={firebaseReady}
          onMemberAuthenticated={(m) => setActiveMember(m)}
          onClose={() => setBookingCourse(null)}
          onSuccessGoToMemberCenter={() => {
            setBookingCourse(null);
            handleNavigate('member');
          }}
        />
      )}

      {globalWhatsappHref && !bookingCourse && (
        <a
          href={globalWhatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp 一鍵聯絡查詢"
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#fcf9f8]/95 backdrop-blur-sm border border-[#d8cec8] text-[#51443d] text-xs font-medium shadow-warm hover:border-[#8c5e43] hover:text-[#70472d] hover:bg-white transition-colors whitespace-nowrap"
        >
          <MessageCircle className="w-3.5 h-3.5 text-[#8c5e43] shrink-0" />
          <span className="sm:hidden">WhatsApp</span>
          <span className="hidden sm:inline">WhatsApp 查詢</span>
        </a>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AtelierApp />
    </ErrorBoundary>
  );
}
