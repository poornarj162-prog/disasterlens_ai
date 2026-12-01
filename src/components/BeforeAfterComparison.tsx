import React, { useRef, useState } from 'react';
import { AlertTriangle, GitCompare, Loader2, Upload } from 'lucide-react';
import {
  BeforeAfterComparisonResult,
  ComparisonImageSlot,
} from '../types/assessment';
import { extractImageAndExif, urlToBase64 } from '../utils/exif';

interface BeforeAfterComparisonProps {
  activeImageUrl: string;
  activeFileName: string;
  comparison: BeforeAfterComparisonResult | null;
  onSetComparison: (result: BeforeAfterComparisonResult | null) => void;
  beforeImg?: ComparisonImageSlot | null;
  afterImg?: ComparisonImageSlot | null;
  onSetBeforeImg?: (slot: ComparisonImageSlot | null) => void;
  onSetAfterImg?: (slot: ComparisonImageSlot | null) => void;
}

export const BeforeAfterComparison: React.FC<BeforeAfterComparisonProps> = ({
  activeImageUrl,
  activeFileName,
  comparison,
  onSetComparison,
  beforeImg: controlledBeforeImg,
  afterImg: controlledAfterImg,
  onSetBeforeImg,
  onSetAfterImg,
}) => {
  const beforeInputRef = useRef<HTMLInputElement>(null);
  const afterInputRef = useRef<HTMLInputElement>(null);

  const [internalBeforeImg, setInternalBeforeImg] =
    useState<ComparisonImageSlot | null>(null);
  const [internalAfterImg, setInternalAfterImg] =
    useState<ComparisonImageSlot | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const beforeImg =
    controlledBeforeImg !== undefined ? controlledBeforeImg : internalBeforeImg;
  const afterImg =
    controlledAfterImg !== undefined ? controlledAfterImg : internalAfterImg;

  const setBeforeSlot = (slot: ComparisonImageSlot | null) => {
    if (onSetBeforeImg) {
      onSetBeforeImg(slot);
    } else {
      setInternalBeforeImg(slot);
    }
  };

  const setAfterSlot = (slot: ComparisonImageSlot | null) => {
    if (onSetAfterImg) {
      onSetAfterImg(slot);
    } else {
      setInternalAfterImg(slot);
    }
  };

  const handleSelectFile = async (
    slot: 'before' | 'after',
    file: File | undefined
  ) => {
    if (!file) return;
    setError(null);
    try {
      const extracted = await extractImageAndExif(file);
      const item: ComparisonImageSlot = {
        dataUrl: extracted.dataUrl,
        base64: extracted.base64,
        mimeType: extracted.metadata.mimeType,
        fileName: extracted.metadata.fileName,
      };
      if (slot === 'before') {
        setBeforeSlot(item);
      } else {
        setAfterSlot(item);
      }
      onSetComparison(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load image.');
    }
  };

  const handleUseActiveAsAfter = async () => {
    if (!activeImageUrl) return;
    setError(null);
    try {
      const encoded = await urlToBase64(activeImageUrl);
      setAfterSlot({
        dataUrl: activeImageUrl,
        base64: encoded.base64,
        mimeType: encoded.mimeType,
        fileName: activeFileName,
      });
      onSetComparison(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not use active image.');
    }
  };

  const handleRunComparison = async () => {
    if (!beforeImg || !afterImg) return;
    setIsComparing(true);
    setError(null);
    try {
      const res = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({
          beforeBase64: beforeImg.base64,
          beforeMimeType: beforeImg.mimeType,
          beforeFileName: beforeImg.fileName,
          afterBase64: afterImg.base64,
          afterMimeType: afterImg.mimeType,
          afterFileName: afterImg.fileName,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 429) {
          throw new Error(
            json?.error ||
              'Too many requests in a short period. Please wait a minute and click Retry.'
          );
        }
        throw new Error(
          json?.error || 'Could not complete the before/after image comparison. Please click Retry.'
        );
      }
      onSetComparison(json.comparison as BeforeAfterComparisonResult);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        setError('Comparison timed out after 90 seconds. Please click Retry with smaller images.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Comparison request could not be completed. Please click Retry.'
        );
      }
    } finally {
      setIsComparing(false);
    }
  };

  return (
    <section
      id="before-after"
      aria-label="Before and after change comparison"
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h2 className="text-base font-semibold text-[#0B1F3A]">
            Before / After Change Comparison
          </h2>
          <p className="text-sm text-slate-700 leading-snug">
            Upload pre-event and post-event imagery to detect visual changes with Gemini Vision.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunComparison}
          disabled={!beforeImg || !afterImg || isComparing}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 shadow-xs"
        >
          {isComparing ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <GitCompare className="w-4 h-4" aria-hidden="true" />
          )}
          {isComparing ? 'Analysing image comparison…' : 'Compare Before & After'}
        </button>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {!beforeImg && !afterImg && !comparison && !error && (
          <div className="px-4 py-3 rounded-lg bg-[#F6F8FB] border border-slate-200 text-sm text-slate-700">
            Upload a pre-event and post-event photograph below to compare changes, or upload an image in Analyse first to reuse it as your post-event image.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex flex-wrap items-center justify-between gap-3"
          >
            <span>{error}</span>
            {beforeImg && afterImg && (
              <button
                type="button"
                onClick={handleRunComparison}
                disabled={isComparing}
                className="px-3 py-1.5 text-sm font-semibold rounded-md bg-white border border-red-300 text-red-900 hover:bg-red-100 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Before Slot */}
          <div className="border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5 bg-[#F6F8FB]">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-sm font-semibold text-[#0B1F3A]">
                1. Before Image (Pre-Event)
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={beforeInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    handleSelectFile('before', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => beforeInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Upload Before
                </button>
              </div>
            </div>

            {beforeImg ? (
              <div className="space-y-2">
                <img
                  src={beforeImg.dataUrl}
                  alt={`Before event: ${beforeImg.fileName}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-48 object-cover rounded-lg border border-slate-200"
                />
                <p className="text-sm text-slate-700 truncate">
                  {beforeImg.fileName}
                </p>
              </div>
            ) : (
              <div className="h-48 rounded-lg border border-dashed border-slate-300 bg-white flex items-center justify-center text-sm text-slate-700 p-4 text-center">
                Upload pre-disaster reference image (JPEG, PNG, WebP)
              </div>
            )}
          </div>

          {/* After Slot */}
          <div className="border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5 bg-[#F6F8FB]">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-sm font-semibold text-[#0B1F3A]">
                2. After Image (Post-Event)
              </span>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activeImageUrl && (
                  <button
                    type="button"
                    onClick={handleUseActiveAsAfter}
                    className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 whitespace-nowrap"
                  >
                    Use Current
                  </button>
                )}
                <input
                  ref={afterInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    handleSelectFile('after', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => afterInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Upload After
                </button>
              </div>
            </div>

            {afterImg ? (
              <div className="space-y-2">
                <img
                  src={afterImg.dataUrl}
                  alt={`After event: ${afterImg.fileName}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-48 object-cover rounded-lg border border-slate-200"
                />
                <p className="text-sm text-slate-700 truncate">
                  {afterImg.fileName}
                </p>
              </div>
            ) : (
              <div className="h-48 rounded-lg border border-dashed border-slate-300 bg-white flex items-center justify-center text-sm text-slate-700 p-4 text-center">
                Upload post-disaster image or click &ldquo;Use Current&rdquo;
              </div>
            )}
          </div>
        </div>

        {/* Comparison Results */}
        {comparison && (
          <div className="border border-amber-300 bg-amber-50/70 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#92400E]">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {comparison.label}
              </span>
              <span className="text-sm tabular-nums text-slate-700">
                {comparison.beforeFileName} → {comparison.afterFileName}
              </span>
            </div>

            <p className="text-sm text-[#0B1F3A] leading-relaxed">
              {comparison.summary}
            </p>

            {comparison.changeCategories.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                {comparison.changeCategories.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-white border border-slate-200 rounded-lg text-sm space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#0B1F3A]">
                        {item.areaOrFeature}
                      </span>
                      <span className="tabular-nums font-semibold text-[#92400E]">
                        {item.changeType} · {item.confidence}%
                      </span>
                    </div>
                    <p className="text-slate-700 leading-snug">{item.description}</p>
                  </div>
                ))}
              </div>
            )}

            {comparison.limitations.length > 0 && (
              <div className="text-sm text-slate-700 pt-1 leading-relaxed">
                <strong className="font-semibold text-[#0B1F3A]">Comparison Limitations: </strong>
                {comparison.limitations.join(' · ')}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
