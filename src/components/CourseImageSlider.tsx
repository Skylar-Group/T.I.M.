import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MediaImage } from './MediaImage';

interface CourseImageSliderProps {
  images: string[];
  altTitle: string;
}

export const CourseImageSlider: React.FC<CourseImageSliderProps> = ({
  images,
  altTitle,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setCurrentIndex(0);
  }, [images.join('|')]);

  if (images.length === 0) return null;

  const safeIndex = Math.min(currentIndex, images.length - 1);
  const hasMultiple = images.length > 1;

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % images.length);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!hasMultiple) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    }
  };

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-roledescription="carousel"
      aria-label={`${altTitle} 課程相片集`}
      className="lg:col-span-7 space-y-3 focus:outline-none"
    >
      {/* Main Slide Frame */}
      <div
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null || !hasMultiple) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const diff = endX - touchStartX.current;
          if (Math.abs(diff) > 36) {
            if (diff > 0) handlePrev();
            else handleNext();
          }
          touchStartX.current = null;
        }}
        className="relative rounded-lg overflow-hidden border border-[#e0d8d3] bg-[#fcf9f8] shadow-warm"
      >
        <div
          className="flex transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {images.map((src, idx) => (
            <div
              key={`${src}-${idx}`}
              className="w-full shrink-0 aspect-[4/3] sm:aspect-[16/10] max-h-[620px] bg-[#fcf9f8] flex items-center justify-center overflow-hidden"
            >
              <MediaImage
                src={src}
                alt={`${altTitle} — 相片 ${idx + 1}`}
                className="w-full h-full object-contain block"
              />
            </div>
          ))}
        </div>

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="上一張課程相片"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 border border-[#e0d8d3] text-[#51443d] hover:text-[#1b1c1c] hover:bg-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="下一張課程相片"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 border border-[#e0d8d3] text-[#51443d] hover:text-[#1b1c1c] hover:bg-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded bg-[#1b1c1c]/70 text-white text-xs font-medium tabular-nums">
              {safeIndex + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {/* Clickable Numbered Key & Thumbnail Selector Bar */}
      {hasMultiple && (
        <div className="bg-white border border-[#e0d8d3] rounded-lg p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#73594c]">
              點選下方相片或號碼按鍵即時切換檢視
            </span>
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="相片按鍵切換">
              {images.map((_, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={`key-${idx}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setCurrentIndex(idx)}
                    className={`min-w-8 h-8 px-2.5 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#8c5e43] text-white'
                        : 'bg-[#fcf9f8] border border-[#e0d8d3] text-[#51443d] hover:bg-[#e8ded8]/60'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {images.map((src, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={`thumb-${src}-${idx}`}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`顯示第 ${idx + 1} 張相片`}
                  className={`relative w-20 sm:w-24 aspect-[4/3] rounded-md overflow-hidden border shrink-0 bg-[#fcf9f8] transition-all cursor-pointer ${
                    isActive
                      ? 'border-[#8c5e43] ring-2 ring-[#8c5e43]/30'
                      : 'border-[#e0d8d3] opacity-75 hover:opacity-100'
                  }`}
                >
                  <MediaImage
                    src={src}
                    alt={`${altTitle} 縮圖 ${idx + 1}`}
                    className="w-full h-full object-contain block"
                  />
                  <span
                    className={`absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[10px] font-medium tabular-nums leading-none ${
                      isActive ? 'bg-[#8c5e43] text-white' : 'bg-[#1b1c1c]/65 text-white'
                    }`}
                  >
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
