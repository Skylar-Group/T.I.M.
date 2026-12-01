import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Star,
  Upload,
  X,
} from 'lucide-react';
import { GENERATED_IMAGES } from '../data/defaultSeed';
import { uploadMediaAsset } from '../services/firestoreService';
import { MediaAsset } from '../types/atelier';
import { MAX_COURSE_PHOTOS } from '../utils/courseImages';
import { MediaImage } from './MediaImage';

interface CourseMultiMediaPickerProps {
  values: string[];
  onChange: (nextUrls: string[]) => void;
  mediaAssets: MediaAsset[];
  onUploaded: (asset: MediaAsset) => void;
  maxPhotos?: number;
}

export const CourseMultiMediaPicker: React.FC<CourseMultiMediaPickerProps> = ({
  values,
  onChange,
  mediaAssets,
  onUploaded,
  maxPhotos = MAX_COURSE_PHOTOS,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadingStatus, setUploadingStatus] = useState('');
  const [showLibrary, setShowLibrary] = useState(false);
  const [error, setError] = useState('');

  const builtInPresets = [
    { label: '陶藝手拉坯實景', url: GENERATED_IMAGES.ceramicWheel },
    { label: '木工手鑿工作桌', url: GENERATED_IMAGES.woodTurning },
    { label: '茶道侘寂器皿', url: GENERATED_IMAGES.teaCeremony },
    { label: '工坊全景主視覺', url: GENERATED_IMAGES.heroStudio },
    { label: '駐店職人肖像', url: GENERATED_IMAGES.artisanMaster },
    { label: '藝廊陳列陶器', url: GENERATED_IMAGES.galleryVessels },
  ];

  const handleFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setError('');
    const remainingSlots = Math.max(0, maxPhotos - values.length);
    if (remainingSlots <= 0) {
      setError(`每個課程最多可上載 ${maxPhotos} 張照片，請先移除舊照片再上載。`);
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    const filesToUpload = files.slice(0, remainingSlots);
    const nextUrls = [...values];
    const skippedCount = files.length - filesToUpload.length;

    try {
      for (let i = 0; i < filesToUpload.length; i++) {
        setUploadingStatus(`上載中 (${i + 1}/${filesToUpload.length})...`);
        const asset = await uploadMediaAsset(filesToUpload[i], 'course', true);
        onUploaded(asset);
        const refUrl = `media://${asset.id}`;
        if (!nextUrls.includes(refUrl)) {
          nextUrls.push(refUrl);
        }
      }
      onChange(nextUrls.slice(0, maxPhotos));
      if (skippedCount > 0) {
        setError(`已達每個課程 ${maxPhotos} 張上限，另有 ${skippedCount} 張未加入。`);
      }
    } catch (err) {
      if (nextUrls.length > values.length) {
        onChange(nextUrls.slice(0, maxPhotos));
      }
      setError(err instanceof Error ? err.message : '圖片上載失敗');
    } finally {
      setUploadingStatus('');
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const toggleLibraryUrl = (url: string) => {
    setError('');
    if (values.includes(url)) {
      onChange(values.filter((u) => u !== url));
      return;
    }
    if (values.length >= maxPhotos) {
      setError(`每個課程最多可選取 ${maxPhotos} 張照片。`);
      return;
    }
    onChange([...values, url]);
  };

  const movePhoto = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= values.length) return;
    const next = [...values];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const setAsCover = (index: number) => {
    if (index <= 0 || index >= values.length) return;
    const next = [values[index], ...values.filter((_, i) => i !== index)];
    onChange(next);
  };

  const removePhoto = (index: number) => {
    onChange(values.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3 bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg p-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#1b1c1c]">課程照片集（支援多張上載）</span>
            <span className="text-[11px] font-medium text-[#70472d] tabular-nums">
              {values.length} / {maxPhotos} 張
            </span>
          </div>
          <p className="text-[11px] text-[#73594c]">
            第 1 張為課程封面及列表縮圖；其餘照片將於課程詳細頁以幻燈片滑動及按鍵切換展示。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={Boolean(uploadingStatus) || values.length >= maxPhotos}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            {uploadingStatus || '上載照片（可多選）'}
          </button>
          <button
            type="button"
            onClick={() => setShowLibrary(true)}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[#e0d8d3] bg-white text-[#73594c] text-xs font-medium hover:bg-[#e8ded8]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            從媒體庫挑選
          </button>
        </div>
      </div>

      {values.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#d8cec8] bg-white px-4 py-6 text-center text-xs text-[#73594c]">
          尚未加入課程照片，請點擊右上角「上載照片（可多選）」或「從媒體庫挑選」。
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {values.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className={`rounded-lg border bg-white overflow-hidden flex flex-col ${
                idx === 0 ? 'border-[#8c5e43] ring-1 ring-[#8c5e43]/30' : 'border-[#e0d8d3]'
              }`}
            >
              <div className="relative aspect-[4/3] bg-[#f6f3f2] flex items-center justify-center overflow-hidden">
                <MediaImage
                  src={url}
                  alt={`課程照片 ${idx + 1}`}
                  className="w-full h-full object-contain"
                />
                <span
                  className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium tabular-nums ${
                    idx === 0
                      ? 'bg-[#8c5e43] text-white'
                      : 'bg-[#1b1c1c]/70 text-white'
                  }`}
                >
                  {idx === 0 ? '封面 · #1' : `#${idx + 1}`}
                </span>
                <button
                  type="button"
                  onClick={() => removePhoto(idx)}
                  aria-label={`移除第 ${idx + 1} 張照片`}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/95 border border-[#e0d8d3] text-[#ba1a1a] hover:bg-[#ffdad6] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="px-2 py-1.5 border-t border-[#e0d8d3] flex items-center justify-between gap-1 bg-white">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => movePhoto(idx, -1)}
                    aria-label="向前移動"
                    className="w-6 h-6 rounded border border-[#e0d8d3] text-[#51443d] hover:bg-[#f6f3f2] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === values.length - 1}
                    onClick={() => movePhoto(idx, 1)}
                    aria-label="向後移動"
                    className="w-6 h-6 rounded border border-[#e0d8d3] text-[#51443d] hover:bg-[#f6f3f2] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {idx > 0 ? (
                  <button
                    type="button"
                    onClick={() => setAsCover(idx)}
                    className="inline-flex items-center gap-0.5 px-2 h-6 rounded border border-[#e0d8d3] text-[10px] font-medium text-[#70472d] hover:bg-[#fcf9f8] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Star className="w-3 h-3" />
                    設為封面
                  </button>
                ) : (
                  <span className="text-[10px] text-[#8c5e43] font-medium whitespace-nowrap">
                    預設首圖
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-[#ba1a1a]">{error}</p>}

      {showLibrary && (
        <div className="fixed inset-0 z-[60] bg-[#1b1c1c]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e0d8d3] rounded-lg max-w-3xl w-full max-h-[85vh] flex flex-col shadow-warm">
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#e0d8d3] gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-serif text-[#1b1c1c]">
                  挑選課程照片（點擊可複選 · 已選 {values.length} / {maxPhotos} 張）
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowLibrary(false)}
                  className="px-4 h-9 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] cursor-pointer whitespace-nowrap"
                >
                  完成挑選
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              <div>
                <h4 className="text-sm font-medium text-[#73594c] mb-3">
                  已上傳至資料庫的電腦圖片（{mediaAssets.filter((m) => m.isPublic).length} 張）
                </h4>
                {mediaAssets.filter((m) => m.isPublic).length === 0 ? (
                  <p className="text-xs text-[#51443d] bg-[#f6f3f2] p-4 rounded-lg border border-[#e0d8d3]">
                    尚未上傳過電腦圖片，可先點擊「上載照片（可多選）」將電腦圖片存入資料庫。
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                    {mediaAssets
                      .filter((m) => m.isPublic)
                      .map((asset) => {
                        const refUrl = `media://${asset.id}`;
                        const selectedIdx = values.indexOf(refUrl);
                        const selected = selectedIdx >= 0;
                        return (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => toggleLibraryUrl(refUrl)}
                            className={`text-left rounded-lg border overflow-hidden transition-all cursor-pointer ${
                              selected
                                ? 'border-[#8c5e43] ring-2 ring-[#8c5e43]/25'
                                : 'border-[#e0d8d3] hover:border-[#8c5e43]'
                            }`}
                          >
                            <div className="aspect-[4/3] relative bg-[#fcf9f8] flex items-center justify-center">
                              <img
                                src={asset.dataUrl}
                                alt={asset.title}
                                className="w-full h-full object-contain"
                              />
                              {selected && (
                                <span className="absolute top-2 right-2 px-2 h-6 rounded-full bg-[#8c5e43] text-white text-[11px] font-medium flex items-center gap-1 tabular-nums">
                                  <Check className="w-3 h-3" />#{selectedIdx + 1}
                                </span>
                              )}
                            </div>
                            <div className="p-2.5 bg-white">
                              <p className="text-xs font-medium text-[#1b1c1c] truncate">
                                {asset.title}
                              </p>
                              <p className="text-[11px] text-[#51443d] tabular-nums">
                                {Math.round(asset.sizeBytes / 1024)} KB
                              </p>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-sm font-medium text-[#73594c] mb-3">工坊精選內建攝影素材</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                  {builtInPresets.map((preset) => {
                    const selectedIdx = values.indexOf(preset.url);
                    const selected = selectedIdx >= 0;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => toggleLibraryUrl(preset.url)}
                        className={`text-left rounded-lg border overflow-hidden transition-all cursor-pointer ${
                          selected
                            ? 'border-[#8c5e43] ring-2 ring-[#8c5e43]/25'
                            : 'border-[#e0d8d3] hover:border-[#8c5e43]'
                        }`}
                      >
                        <div className="aspect-[4/3] relative bg-[#fcf9f8] flex items-center justify-center">
                          <img
                            src={preset.url}
                            alt={preset.label}
                            className="w-full h-full object-contain"
                          />
                          {selected && (
                            <span className="absolute top-2 right-2 px-2 h-6 rounded-full bg-[#8c5e43] text-white text-[11px] font-medium flex items-center gap-1 tabular-nums">
                              <Check className="w-3 h-3" />#{selectedIdx + 1}
                            </span>
                          )}
                        </div>
                        <div className="p-2.5 bg-white">
                          <p className="text-xs font-medium text-[#1b1c1c] truncate">
                            {preset.label}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
