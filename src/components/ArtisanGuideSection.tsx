import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  ImagePlus,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  ARTISAN_GUIDE_STEPS,
  CustomStepScreenshot,
  exportArtisanGuideToDocx,
  fileToCustomStepScreenshot,
  renderArtisanStepMockupDataUrl,
  renderWorkflowOverviewDataUrl,
} from '../utils/artisanGuideDocx';

interface ArtisanGuideSectionProps {
  brandName?: string;
}

export const ArtisanGuideSection: React.FC<ArtisanGuideSectionProps> = ({ brandName }) => {
  const [phaseFilter, setPhaseFilter] = useState<'all' | 'phase1' | 'phase2' | 'phase3'>('all');
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportNotice, setExportNotice] = useState('');
  const [customScreenshots, setCustomScreenshots] = useState<
    Record<number, CustomStepScreenshot>
  >({});

  const overviewDiagramUrl = useMemo(() => renderWorkflowOverviewDataUrl(), []);

  const defaultMockups = useMemo(() => {
    const map: Record<number, string> = {};
    ARTISAN_GUIDE_STEPS.forEach((step) => {
      map[step.stepNumber] = renderArtisanStepMockupDataUrl(step.stepNumber);
    });
    return map;
  }, []);

  const visibleSteps = useMemo(
    () =>
      phaseFilter === 'all'
        ? ARTISAN_GUIDE_STEPS
        : ARTISAN_GUIDE_STEPS.filter((s) => s.phase === phaseFilter),
    [phaseFilter]
  );

  const customCount = Object.keys(customScreenshots).length;

  const handleUploadCustomScreenshot = async (stepNumber: number, file?: File | null) => {
    if (!file) return;
    try {
      const processed = await fileToCustomStepScreenshot(file);
      setCustomScreenshots((prev) => ({
        ...prev,
        [stepNumber]: processed,
      }));
    } catch (err) {
      console.error('Upload step screenshot error:', err);
    }
  };

  const handleDownloadDocx = async () => {
    setExportingDocx(true);
    setExportNotice('');
    try {
      await exportArtisanGuideToDocx({
        brandName,
        customScreenshots,
      });
      setExportNotice(
        customCount > 0
          ? `已下載 Word 圖解手冊（含 ${customCount} 張實機截圖）`
          : '已下載 Word 圖解手冊（.docx）'
      );
    } catch (err) {
      console.error('Failed to export docx:', err);
      setExportNotice('匯出 Word 檔失敗，請稍後再試。');
    } finally {
      setExportingDocx(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact Header + Visual Workflow Banner */}
      <div className="bg-white border border-[#e0d8d3] rounded-lg p-5 md:p-6 shadow-warm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-xl md:text-2xl font-serif text-[#1b1c1c]">
              導師圖解操作手冊（職人登記 → 申請開班）
            </h2>
            <p className="text-xs text-[#73594c]">
              依畫面紅框及 ① ② ③ 標註操作；可隨時上傳實機截圖替換並匯出 Word 檔。
            </p>
          </div>

          <button
            type="button"
            disabled={exportingDocx}
            onClick={() => void handleDownloadDocx()}
            className="inline-flex items-center gap-2 px-5 h-10 rounded-lg bg-[#8c5e43] text-white text-xs font-medium hover:bg-[#73594c] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            {exportingDocx ? '產生 Word 中...' : '下載 Word 圖解檔 (.docx)'}
          </button>
        </div>

        {exportNotice && (
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#fcf9f8] border border-[#8c5e43]/40 text-xs text-[#70472d]">
            <CheckCircle2 className="w-4 h-4 text-[#8c5e43] shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        {/* Overview Visual Banner */}
        <div className="rounded-lg overflow-hidden border border-[#e0d8d3] bg-[#fcf9f8]">
          <img
            src={overviewDiagramUrl}
            alt="導師開班全流程圖解"
            className="w-full h-auto block object-contain"
          />
        </div>

        {/* Phase Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { k: 'all', l: '全部步驟 (8)' },
                { k: 'phase1', l: '階段一：登記職人 (1–3)' },
                { k: 'phase2', l: '階段二：申請開班 (4–7)' },
                { k: 'phase3', l: '階段三：確認上架 (8)' },
              ] as const
            ).map((tabItem) => (
              <button
                key={tabItem.k}
                type="button"
                onClick={() => setPhaseFilter(tabItem.k)}
                className={`px-4 h-9 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  phaseFilter === tabItem.k
                    ? 'bg-[#8c5e43] text-white'
                    : 'bg-[#fcf9f8] border border-[#e0d8d3] text-[#73594c] hover:bg-[#e8ded8]/50'
                }`}
              >
                {tabItem.l}
              </button>
            ))}
          </div>

          {customCount > 0 && (
            <button
              type="button"
              onClick={() => setCustomScreenshots({})}
              className="inline-flex items-center gap-1.5 text-xs text-[#73594c] hover:text-[#70472d] cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              還原全部圖解 ({customCount})
            </button>
          )}
        </div>
      </div>

      {/* Image-First Step Cards */}
      <div className="space-y-6">
        {visibleSteps.map((step) => {
          const customShot = customScreenshots[step.stepNumber];
          const previewSrc = customShot?.dataUrl || defaultMockups[step.stepNumber];

          return (
            <article
              key={step.stepNumber}
              className="bg-white border border-[#e0d8d3] rounded-lg p-5 md:p-6 shadow-warm space-y-4"
            >
              {/* Compact Step Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h3 className="text-lg md:text-xl font-serif text-[#1b1c1c]">{step.title}</h3>
                  <span className="text-xs text-[#73594c]">
                    {step.phaseLabel} · {step.screenLocation}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-[#e0d8d3] bg-[#fcf9f8] text-xs font-medium text-[#70472d] hover:bg-[#e8ded8]/50 cursor-pointer whitespace-nowrap shrink-0">
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{customShot ? '更換截圖' : '上傳實機截圖'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        void handleUploadCustomScreenshot(step.stepNumber, file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {customShot && (
                    <button
                      type="button"
                      onClick={() =>
                        setCustomScreenshots((prev) => {
                          const next = { ...prev };
                          delete next[step.stepNumber];
                          return next;
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-[#e0d8d3] text-xs text-[#51443d] hover:bg-[#f6f3f2] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      還原圖解
                    </button>
                  )}
                </div>
              </div>

              {/* Hero Full-Width Annotated Visual Screenshot */}
              <div className="rounded-lg border border-[#e0d8d3] bg-[#fcf9f8] overflow-hidden">
                <img
                  src={previewSrc}
                  alt={step.title}
                  className="w-full h-auto block object-contain"
                />
              </div>

              {/* Ultra-Short Visual Callout Strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#51443d] pt-1">
                {step.callouts.map((c) => (
                  <span key={c.num} className="inline-flex items-center gap-1.5">
                    <span className="font-bold text-[#ba1a1a]">{c.num}</span>
                    <span>{c.label}</span>
                  </span>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

interface ArtisanGuideModalProps {
  open: boolean;
  onClose: () => void;
  brandName?: string;
}

export const ArtisanGuideModal: React.FC<ArtisanGuideModalProps> = ({
  open,
  onClose,
  brandName,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#1b1c1c]/50 flex items-center justify-center p-4">
      <div className="bg-[#fcf9f8] border border-[#e0d8d3] rounded-lg max-w-5xl w-full max-h-[92vh] flex flex-col shadow-warm">
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#e0d8d3] rounded-t-lg">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#8c5e43]" />
            <h2 className="text-lg font-serif text-[#1b1c1c]">
              導師圖解操作手冊（支援 Word 匯出）
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#f6f3f2] cursor-pointer"
            aria-label="關閉教學手冊"
          >
            <X className="w-5 h-5 text-[#51443d]" />
          </button>
        </div>

        <div className="p-5 md:p-6 overflow-y-auto">
          <ArtisanGuideSection brandName={brandName} />
        </div>
      </div>
    </div>
  );
};
